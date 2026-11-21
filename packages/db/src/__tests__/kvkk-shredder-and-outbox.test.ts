import { describe, it, expect, beforeEach } from 'vitest';
import crypto from 'node:crypto';
import {
  KvkkSubjectCryptoShredder,
  TransactionalOutboxWorker,
  type OutboxEnvelope,
} from '../kvkk-crypto-shredder-and-outbox-worker.js';
import { getSharedPostgresPoolDriver } from '../pg-pool-driver.js';
import { LivePostgresWriteThroughAdapter } from '../live-postgres-write-through-adapter.js';
import {
  OfflineDowntimePackEngine,
} from '../../../../apps/edge-api-server/src/offline/offline-downtime-pack.js';

describe('Wave 35: KVKK Subject Crypto-Shredder & Transactional Outbox Worker', () => {
  // ==========================================================================
  // Section 1: KvkkSubjectCryptoShredder (Law 6698 KVKK Art. 7 & VUK Art. 253)
  // ==========================================================================
  describe('KvkkSubjectCryptoShredder (REM-10)', () => {
    let shredder: KvkkSubjectCryptoShredder;

    beforeEach(() => {
      shredder = new KvkkSubjectCryptoShredder();
    });

    it('1. performs AES-256-GCM encryption and decryption roundtrip for sensitive guest PII', () => {
      const guestSubjectId = 'guest_sub_001';
      const tenantId = 'tenant_hilton_bodrum';

      const piiFields = {
        tcKimlikNo: '12345678901',
        fullName: 'Ahmet Yılmaz',
        email: 'ahmet.yilmaz@example.com',
        phone: '+905321112233',
        creditCardPan: '4543600012345678',
        passportNumber: 'U12345678',
      };

      const encrypted = shredder.registerSubjectAndEncryptPii({
        tenantId,
        guestSubjectId,
        piiFields,
      });

      expect(encrypted.guestSubjectId).toBe(guestSubjectId);
      expect(encrypted.keyVersion).toBe(1);

      // Verify each field is encrypted with valid IV, auth tag, and ciphertext
      for (const field of Object.keys(piiFields)) {
        const payload = encrypted.encryptedPayloads[field];
        expect(payload).toBeDefined();
        expect(payload?.ivHex).toHaveLength(24); // 12 bytes = 24 hex chars
        expect(payload?.authTagHex).toHaveLength(32); // 16 bytes = 32 hex chars
        expect(payload?.ciphertextHex.length).toBeGreaterThan(0);
        // Ciphertext must NOT contain plaintext
        expect(payload?.ciphertextHex).not.toContain(piiFields[field as keyof typeof piiFields]);
      }

      // Decrypt and verify exact match
      const decrypted = shredder.decryptSubjectPii({
        guestSubjectId,
        encryptedPayloads: encrypted.encryptedPayloads,
      });

      expect(decrypted).toEqual(piiFields);
    });

    it('2. blocks right-to-erasure under 213 VUK Art. 253 statutory retention when invoice is < 10 years old', () => {
      const guestSubjectId = 'guest_sub_fiscal_active';
      const tenantId = 'tenant_hilton_bodrum';

      const encrypted = shredder.registerSubjectAndEncryptPii({
        tenantId,
        guestSubjectId,
        piiFields: {
          fullName: 'Ayşe Demir',
          tcKimlikNo: '98765432109',
        },
        latestFiscalInvoiceDate: '2023-06-15', // 3.5 years old
      });

      // Erasure requested today (2026-11-12) - well within 10 calendar years
      const erasureResult = shredder.executeRightToErasureShred({
        tenantId,
        guestSubjectId,
        requestedAtDate: '2026-11-12',
      });

      expect(erasureResult.status).toBe('BLOCKED_STATUTORY_RETENTION');
      expect(erasureResult.retentionReason).toBe('VUK_253_10_YEAR_FISCAL_RETENTION_ACTIVE');
      expect(erasureResult.shreddedKeyBytesZeroized).toBe(false);
      expect(erasureResult.auditHashSha256).toHaveLength(64);

      // PII must still be decryptable because retention gate blocked erasure
      const decrypted = shredder.decryptSubjectPii({
        guestSubjectId,
        encryptedPayloads: encrypted.encryptedPayloads,
      });
      expect(decrypted.fullName).toBe('Ayşe Demir');
      expect(shredder.isSubjectShredded(guestSubjectId)).toBe(false);
    });

    it('3. permits partial non-fiscal shred override even when fiscal retention is active', () => {
      const guestSubjectId = 'guest_sub_partial_override';
      const tenantId = 'tenant_hilton_bodrum';

      const encrypted = shredder.registerSubjectAndEncryptPii({
        tenantId,
        guestSubjectId,
        piiFields: {
          marketingPreferences: 'SPAM_OPT_IN',
          loyaltyNotes: 'Prefers quiet sea-view room',
        },
        latestFiscalInvoiceDate: '2024-01-10',
      });

      const erasureResult = shredder.executeRightToErasureShred({
        tenantId,
        guestSubjectId,
        requestedAtDate: '2026-11-12',
        forceOverrideNonFiscalOnly: true,
      });

      expect(erasureResult.status).toBe('PARTIAL_NON_FISCAL_SHREDDED');
      expect(erasureResult.shreddedKeyBytesZeroized).toBe(true);
      expect(erasureResult.auditHashSha256).toHaveLength(64);

      // Attempting to decrypt must now fail because DEK was zeroized
      expect(() => {
        shredder.decryptSubjectPii({
          guestSubjectId,
          encryptedPayloads: encrypted.encryptedPayloads,
        });
      }).toThrow('KVKK_SUBJECT_KEY_SHREDDED');
    });

    it('4. performs full cryptographic shred after 10-year statutory expiry, zeroizing DEK memory', () => {
      const guestSubjectId = 'guest_sub_expired_10yr';
      const tenantId = 'tenant_hilton_bodrum';

      const encrypted = shredder.registerSubjectAndEncryptPii({
        tenantId,
        guestSubjectId,
        piiFields: {
          fullName: 'Mehmet Kaya',
          passportNumber: 'TR998877',
        },
        latestFiscalInvoiceDate: '2015-04-01', // > 11 years ago
      });

      const erasureResult = shredder.executeRightToErasureShred({
        tenantId,
        guestSubjectId,
        requestedAtDate: '2026-11-12',
      });

      expect(erasureResult.status).toBe('SHREDDED_CRYPTOGRAPHICALLY');
      expect(erasureResult.shreddedKeyBytesZeroized).toBe(true);
      expect(erasureResult.auditHashSha256).toHaveLength(64);
      expect(shredder.isSubjectShredded(guestSubjectId)).toBe(true);

      // Subsequent decryption MUST throw KVKK_SUBJECT_KEY_SHREDDED
      expect(() => {
        shredder.decryptSubjectPii({
          guestSubjectId,
          encryptedPayloads: encrypted.encryptedPayloads,
        });
      }).toThrow('KVKK_SUBJECT_KEY_SHREDDED: Subject DEK has been irreversibly destroyed under KVKK Art. 7');

      // Attempting to re-register a shredded subject must also throw
      expect(() => {
        shredder.registerSubjectAndEncryptPii({
          tenantId,
          guestSubjectId,
          piiFields: { newField: 'value' },
        });
      }).toThrow('KVKK_SUBJECT_KEY_SHREDDED');
    });

    it('5. enforces cryptographic isolation across different subjects and tenants', () => {
      const tenantA = 'tenant_alpha';
      const tenantB = 'tenant_beta';
      const subjectA = 'sub_alice';
      const subjectB = 'sub_bob';

      const encA = shredder.registerSubjectAndEncryptPii({
        tenantId: tenantA,
        guestSubjectId: subjectA,
        piiFields: { secret: 'alice_secret_token' },
      });

      const encB = shredder.registerSubjectAndEncryptPii({
        tenantId: tenantB,
        guestSubjectId: subjectB,
        piiFields: { secret: 'bob_secret_token' },
      });

      // Shred Alice
      shredder.executeRightToErasureShred({
        tenantId: tenantA,
        guestSubjectId: subjectA,
        requestedAtDate: '2026-11-12',
      });

      // Alice is destroyed
      expect(() => {
        shredder.decryptSubjectPii({
          guestSubjectId: subjectA,
          encryptedPayloads: encA.encryptedPayloads,
        });
      }).toThrow('KVKK_SUBJECT_KEY_SHREDDED');

      // Bob remains completely intact
      const decB = shredder.decryptSubjectPii({
        guestSubjectId: subjectB,
        encryptedPayloads: encB.encryptedPayloads,
      });
      expect(decB.secret).toBe('bob_secret_token');
    });
  });

  // ==========================================================================
  // Section 2: TransactionalOutboxWorker (REM-08)
  // ==========================================================================
  describe('TransactionalOutboxWorker (REM-08)', () => {
    let worker: TransactionalOutboxWorker;

    beforeEach(() => {
      worker = new TransactionalOutboxWorker();
    });

    it('6. enqueues an outbox envelope with PENDING status and default attempt counters', () => {
      const envelope = worker.enqueue({
        outboxId: 'outbox_gib_001',
        tenantId: 'tenant_resort_01',
        topic: 'GIB_EFATURA',
        payload: { invoiceUuid: 'inv-uuid-12345', totalKdv: '200.00' },
        maxAttempts: 4,
        nowMs: 1000,
      });

      expect(envelope.outboxId).toBe('outbox_gib_001');
      expect(envelope.status).toBe('PENDING');
      expect(envelope.attemptCount).toBe(0);
      expect(envelope.maxAttempts).toBe(4);
      expect(envelope.nextAttemptAtMs).toBe(1000);
      expect(envelope.publishedAtIso).toBeUndefined();
      expect(envelope.lastError).toBeUndefined();
    });

    it('7. processes a batch successfully and transitions envelopes to PUBLISHED', async () => {
      worker.enqueue({
        outboxId: 'env_1',
        tenantId: 'tenant_01',
        topic: 'LOGO_ERP',
        payload: { ledgerSyncId: 'sync-99' },
        nowMs: 1000,
      });

      worker.enqueue({
        outboxId: 'env_2',
        tenantId: 'tenant_01',
        topic: 'EGM_KBS',
        payload: { kbsGuestId: 'kbs-88' },
        nowMs: 1000,
      });

      const batchResult = await worker.processBatch(async (env) => {
        return { ok: true };
      }, 1500);

      expect(batchResult.processedCount).toBe(2);
      expect(batchResult.publishedIds).toEqual(['env_1', 'env_2']);
      expect(batchResult.retriedIds).toEqual([]);
      expect(batchResult.dlqIds).toEqual([]);

      const env1 = worker.getEnvelope('env_1');
      expect(env1?.status).toBe('PUBLISHED');
      expect(env1?.publishedAtIso).toBeDefined();
    });

    it('8. schedules retries with exponential backoff on delivery failure', async () => {
      // Test computeBackoffDelayMs formula: baseDelayMs * 2^(max(0, attemptCount - 1))
      expect(worker.computeBackoffDelayMs(1, 1000)).toBe(1000);
      expect(worker.computeBackoffDelayMs(2, 1000)).toBe(2000);
      expect(worker.computeBackoffDelayMs(3, 1000)).toBe(4000);
      expect(worker.computeBackoffDelayMs(4, 1000)).toBe(8000);
      // Cap at 300,000ms
      expect(worker.computeBackoffDelayMs(15, 1000)).toBe(300_000);

      worker.enqueue({
        outboxId: 'env_retry',
        tenantId: 'tenant_01',
        topic: 'OTA_ARI',
        payload: { hotelId: 'h-100' },
        maxAttempts: 3,
        nowMs: 1000,
      });

      // Attempt 1 fails
      const res1 = await worker.processBatch(async () => {
        return { ok: false, error: 'OTA gateway 503 Service Unavailable' };
      }, 1000);

      expect(res1.retriedIds).toEqual(['env_retry']);
      const envAfter1 = worker.getEnvelope('env_retry');
      expect(envAfter1?.status).toBe('RETRY_SCHEDULED');
      expect(envAfter1?.attemptCount).toBe(1);
      expect(envAfter1?.nextAttemptAtMs).toBe(1000 + 1000); // 2000
      expect(envAfter1?.lastError).toBe('OTA gateway 503 Service Unavailable');

      // Before nextAttemptAtMs (at t=1500), batch should NOT process it
      const resSkipped = await worker.processBatch(async () => ({ ok: true }), 1500);
      expect(resSkipped.processedCount).toBe(0);

      // At t=2000, batch processes Attempt 2
      const res2 = await worker.processBatch(async () => {
        return { ok: false, error: 'OTA gateway 504 Gateway Timeout' };
      }, 2000);

      expect(res2.retriedIds).toEqual(['env_retry']);
      const envAfter2 = worker.getEnvelope('env_retry');
      expect(envAfter2?.attemptCount).toBe(2);
      expect(envAfter2?.nextAttemptAtMs).toBe(2000 + 2000); // 4000
    });

    it('9. relegates envelope to DEAD_LETTER_QUEUE after exhausting maxAttempts and allows replayFromDlq', async () => {
      worker.enqueue({
        outboxId: 'env_dlq',
        tenantId: 'tenant_01',
        topic: 'UETDS_SHUTTLE',
        payload: { tripId: 'trip-777' },
        maxAttempts: 2,
        nowMs: 1000,
      });

      // Fail attempt 1
      await worker.processBatch(async () => ({ ok: false, error: 'UETDS endpoint unreachable' }), 1000);
      expect(worker.getEnvelope('env_dlq')?.status).toBe('RETRY_SCHEDULED');

      // Fail attempt 2 (max reached)
      const res2 = await worker.processBatch(async () => ({ ok: false, error: 'UETDS soap fault' }), 3000);
      expect(res2.dlqIds).toEqual(['env_dlq']);

      const envDlq = worker.getEnvelope('env_dlq');
      expect(envDlq?.status).toBe('DEAD_LETTER_QUEUE');
      expect(envDlq?.attemptCount).toBe(2);
      expect(envDlq?.lastError).toBe('UETDS soap fault');

      // Verify presence in getDeadLetterQueue()
      const dlqList = worker.getDeadLetterQueue();
      expect(dlqList.map((e) => e.outboxId)).toContain('env_dlq');

      // Replay from DLQ
      const replayed = worker.replayFromDlq('env_dlq', 5000);
      expect(replayed.status).toBe('PENDING');
      expect(replayed.attemptCount).toBe(0);
      expect(replayed.nextAttemptAtMs).toBe(5000);
      expect(replayed.lastError).toBeUndefined();

      // Now process batch successfully
      const replayRes = await worker.processBatch(async () => ({ ok: true }), 5000);
      expect(replayRes.publishedIds).toEqual(['env_dlq']);
      expect(worker.getEnvelope('env_dlq')?.status).toBe('PUBLISHED');
    });

    it('10. backs enqueueAsync, processBatchAsync (SKIP LOCKED), DLQ, and replayFromDlqAsync with PostgreSQL integration_transactional_outbox', async () => {
      const tenantId = `outbox-pg-${Date.now()}`;
      const adapter = new LivePostgresWriteThroughAdapter();
      await adapter.persistTenantSnapshotToPostgresAsync({
        tenantId,
        vknId: '9990001111',
        revision: 1,
        lastMutationProcedure: 'outbox.test.seed',
        savedAtIso: '2026-11-21T12:00:00.000Z',
        rooms: [],
        reservations: [],
        stays: [],
        folios: [],
        posChecks: [],
        kdsTickets: [],
        hkTasks: [],
        spaAppointments: [],
        devremulkContracts: [],
        outboxEvents: [{ eventId: 'SEED-DELIVERED', channel: 'GIB_EFATURA', status: 'DELIVERED' }],
        nightAuditRuns: [],
      });

      const driver = getSharedPostgresPoolDriver();
      const pgWorker = new TransactionalOutboxWorker({ driver, defaultMaxAttempts: 2 });
      const baseNowMs = Date.parse('2026-11-21T12:00:00.000Z');
      const outboxKey = `PG-OUTBOX-${Date.now()}`;

      await pgWorker.enqueueAsync({
        outboxId: outboxKey,
        tenantId,
        topic: 'GIB_EFATURA',
        payload: { invoiceNo: 'PAN2026000000099' },
        maxAttempts: 2,
        nowMs: baseNowMs,
      });

      const attempt1 = await pgWorker.processBatchAsync(
        async () => ({ ok: false, error: 'GIB transient 503' }),
        { tenantId, nowMs: baseNowMs },
      );
      expect(attempt1.retriedIds).toEqual([outboxKey]);

      const attempt2 = await pgWorker.processBatchAsync(
        async () => ({ ok: false, error: 'GIB timeout' }),
        { tenantId, nowMs: baseNowMs + 5000 },
      );
      expect(attempt2.dlqIds).toEqual([outboxKey]);

      const dlqRows = await pgWorker.getDeadLetterQueueAsync(tenantId);
      expect(dlqRows.some((r) => r.outboxId === outboxKey)).toBe(true);

      // Simulate restart with a fresh worker sharing the same PostgreSQL pool driver
      const freshWorker = new TransactionalOutboxWorker({ driver, defaultMaxAttempts: 2 });
      const replayed = await freshWorker.replayFromDlqAsync(outboxKey, baseNowMs + 6000, tenantId);
      expect(replayed.status).toBe('PENDING');

      const published = await freshWorker.processBatchAsync(
        async () => ({ ok: true }),
        { tenantId, nowMs: baseNowMs + 6000 },
      );
      expect(published.publishedIds).toEqual([outboxKey]);
    });
  });

  // ==========================================================================
  // Section 3: OfflineDowntimePackEngine (REM-08)
  // ==========================================================================
  describe('OfflineDowntimePackEngine (REM-08)', () => {
    const testPassphrase = crypto.randomBytes(32).toString('hex');

    it('10. encrypts and decrypts 15-minute downtime operational pack with SHA-256 integrity check', () => {
      const arrivals = [{ reservationId: 'res_001', guestName: 'Ali Demir', roomType: 'VILLA' }];
      const inHouseRooms = [{ roomNumber: '101', status: 'OCCUPIED' }];
      const openFolios = [{ folioId: 'fol_001', balanceStr: '1500.00' }];
      const emergencyMusterRoll = [{ guestId: 'g_1', musterStation: 'ZONE_A' }];

      const pack = OfflineDowntimePackEngine.generateEncryptedDowntimePack({
        tenantId: 'tenant_resort_01',
        businessDate: '2026-11-12',
        passphraseKeyHex: testPassphrase,
        arrivals,
        inHouseRooms,
        openFolios,
        emergencyMusterRoll,
      });

      expect(pack.refreshIntervalSeconds).toBe(900);
      expect(pack.manifestSha256).toHaveLength(64);
      expect(pack.ivHex).toHaveLength(24);
      expect(pack.authTagHex).toHaveLength(32);
      expect(pack.ciphertextHex.length).toBeGreaterThan(0);

      // Decrypt and verify
      const decrypted = OfflineDowntimePackEngine.decryptAndVerifyDowntimePack(pack, testPassphrase);
      expect(decrypted.tenantId).toBe('tenant_resort_01');
      expect(decrypted.businessDate).toBe('2026-11-12');
      expect(decrypted.arrivals).toEqual(arrivals);
      expect(decrypted.inHouseRooms).toEqual(inHouseRooms);
      expect(decrypted.openFolios).toEqual(openFolios);
      expect(decrypted.emergencyMusterRoll).toEqual(emergencyMusterRoll);
    });

    it('11. throws integrity error when downtime pack manifest hash is tampered', () => {
      const pack = OfflineDowntimePackEngine.generateEncryptedDowntimePack({
        tenantId: 'tenant_resort_01',
        businessDate: '2026-11-12',
        passphraseKeyHex: testPassphrase,
        arrivals: [],
        inHouseRooms: [],
        openFolios: [],
        emergencyMusterRoll: [],
      });

      const tamperedPack = {
        ...pack,
        manifestSha256: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      };

      expect(() => {
        OfflineDowntimePackEngine.decryptAndVerifyDowntimePack(tamperedPack, testPassphrase);
      }).toThrow('DOWNTIME_PACK_INTEGRITY_FAILED');
    });

    it('12. reconciles offline mutations using domain-specific HLC strategies', () => {
      // 1. FINANCIAL_POSTING: Both edge and cloud must be appended
      const edgeFin = {
        entityId: 'folio_123',
        hlcTimestamp: '2026-11-12T14:00:00.000Z_0001',
        mutationType: 'FINANCIAL_POSTING' as const,
        payload: { charge: 'MINIBAR', net: '50.00' },
      };
      const cloudFin = {
        entityId: 'folio_123',
        hlcTimestamp: '2026-11-12T14:05:00.000Z_0001',
        mutationType: 'FINANCIAL_POSTING' as const,
        payload: { charge: 'SPA_MASSAGE', net: '120.00' },
      };

      // 2. INVENTORY_LOCK: Edge lease takes precedence over remote cloud lock
      const edgeLock = {
        entityId: 'room_505',
        hlcTimestamp: '2026-11-12T14:10:00.000Z_0001',
        mutationType: 'INVENTORY_LOCK' as const,
        payload: { lockedBy: 'RECEPTION_TERMINAL_01', durationMinutes: 15 },
      };
      const cloudLock = {
        entityId: 'room_505',
        hlcTimestamp: '2026-11-12T14:12:00.000Z_0001',
        mutationType: 'INVENTORY_LOCK' as const,
        payload: { lockedBy: 'ONLINE_BOOKING_ENGINE', durationMinutes: 10 },
      };

      // 3. PROFILE_PREFERENCE: Higher lexicographic HLC wins (LWW)
      const edgePref = {
        entityId: 'profile_999',
        hlcTimestamp: '2026-11-12T14:20:00.000Z_0001',
        mutationType: 'PROFILE_PREFERENCE' as const,
        payload: { pillowType: 'FEATHER' },
      };
      const cloudPref = {
        entityId: 'profile_999',
        hlcTimestamp: '2026-11-12T14:25:00.000Z_0001', // Later HLC wins
        mutationType: 'PROFILE_PREFERENCE' as const,
        payload: { pillowType: 'MEMORY_FOAM' },
      };

      const reconciliation = OfflineDowntimePackEngine.reconcileOfflineMutationsWithHlc(
        [edgeFin, edgeLock, edgePref],
        [cloudFin, cloudLock, cloudPref],
      );

      // Verify FINANCIAL_POSTING resolution:
      const finConflict = reconciliation.conflictsDetected.find((c) => c.entityId === 'folio_123');
      expect(finConflict?.resolution).toBe('APPEND_BOTH_LEDGER_ENTRIES');
      expect(finConflict?.winningHlc).toBe(cloudFin.hlcTimestamp);
      const finMerged = reconciliation.mergedByEntity.get('folio_123');
      expect(finMerged).toHaveLength(2); // Both kept!

      // Verify INVENTORY_LOCK resolution:
      const lockConflict = reconciliation.conflictsDetected.find((c) => c.entityId === 'room_505');
      expect(lockConflict?.resolution).toBe('EDGE_LEASE_WINS_OR_MANUAL_QUEUE');
      expect(lockConflict?.winningHlc).toBe(edgeLock.hlcTimestamp);
      const lockMerged = reconciliation.mergedByEntity.get('room_505');
      expect(lockMerged).toHaveLength(1);
      expect(lockMerged?.[0]?.payload.lockedBy).toBe('RECEPTION_TERMINAL_01'); // Edge lease won!

      // Verify PROFILE_PREFERENCE resolution:
      const prefConflict = reconciliation.conflictsDetected.find((c) => c.entityId === 'profile_999');
      expect(prefConflict?.resolution).toBe('LWW_BY_HLC');
      expect(prefConflict?.winningHlc).toBe(cloudPref.hlcTimestamp);
      const prefMerged = reconciliation.mergedByEntity.get('profile_999');
      expect(prefMerged).toHaveLength(1);
      expect(prefMerged?.[0]?.payload.pillowType).toBe('MEMORY_FOAM'); // Cloud had later HLC!
    });
  });
});
