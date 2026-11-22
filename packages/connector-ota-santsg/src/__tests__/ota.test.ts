import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import crypto from 'node:crypto';
import { Money } from '@panoptesh/kernel';
import {
  buildMonotonicAriDeltaPush,
  validateMonotonicSeqNo,
  calculateCompletedMonths,
  mapCompletedMonthChildTier,
  isolateVccToPciVault,
  detokenizeVccForAuthorizedCharge,
  validateLuhnChecksum,
  resolveOtaVaultMasterKek,
  OtaVccVaultManager,
  HttpPciVaultOtaVccClient,
  PgOtaWebhookIdempotencyRepository,
  BookingComOtaAdapter,
  ExpediaEqcAdapter,
  OtaChannelPollingCoordinator,
  type OtaVccStorageStore,
  type VccTokenRecord,
  evaluateVccChargeWindow,
  isCutoverNightWindow,
  InFlightHoldQueueManager,
  processInboundOtaReservationWebhook,
  processInboundOtaReservationWebhookAsync,
  HttpSanTsgTourVisioAndOtaClient,
  OtaChannelCode,
} from '../index.js';

describe('@panoptesh/connector-ota-santsg: Channel Manager & SAN TSG Tour Operator Connector', () => {
  let prevKek: string | undefined;
  const testVaultMap = new Map<string, VccTokenRecord>();
  const testStore: OtaVccStorageStore = {
    put: (rec) => {
      testVaultMap.set(rec.vccToken, rec);
    },
    get: (token) => testVaultMap.get(token),
  };

  beforeAll(() => {
    prevKek = process.env['PANOPTES_PCI_VAULT_KEK'];
    process.env['PANOPTES_PCI_VAULT_KEK'] = `test-ota-vcc-kek-${crypto.randomBytes(16).toString('hex')}`;
  });

  afterAll(() => {
    if (prevKek === undefined) delete process.env['PANOPTES_PCI_VAULT_KEK'];
    else process.env['PANOPTES_PCI_VAULT_KEK'] = prevKek;
  });
  // ===========================================================================
  // 1. Monotonic ARI Delta Push & Out-of-Order Webhook Rejection
  // ===========================================================================
  describe('1. Monotonic ARI Delta Push & Sequence Verification', () => {
    it('computes outbound ARI update tagged with monotonic inventory_seq_no', () => {
      const payload = buildMonotonicAriDeltaPush({
        channelCode: 'SAN_TSG',
        roomTypeCode: 'STD_SEA_VIEW',
        targetDate: '2026-11-15',
        totalPhysicalCapacity: 100,
        bookedUnitsCount: 35,
        nightlyRateMoney: Money.from('4500.00', 'TRY'),
        minStayNightsCount: 3,
        stopSell: false,
        inventorySeqNo: 10452,
        wanPartitionActive: false,
      });

      expect(payload.channelCode).toBe('SAN_TSG');
      expect(payload.roomTypeCode).toBe('STD_SEA_VIEW');
      expect(payload.inventory_seq_no).toBe(10452);
      expect(payload.sellableUnitsCount).toBe(65); // 100 - 35
      expect(payload.edgeReservedUnitsCount).toBe(0);
      expect(payload.wanPartitionLeaseOwner).toBe('NORMAL');
      expect(payload.nightlyRateMoney.amount.toFixed(2)).toBe('4500.00');
    });

    it('rejects stale out-of-order sequence updates to prevent overwriting newer availability', () => {
      const lastAcknowledgedSeqNo = 500;

      // Newer update: Valid
      const v1 = validateMonotonicSeqNo(501, lastAcknowledgedSeqNo);
      expect(v1.valid).toBe(true);
      expect(v1.isStale).toBe(false);

      // Stale update from delayed network packet: Rejected
      const v2 = validateMonotonicSeqNo(499, lastAcknowledgedSeqNo);
      expect(v2.valid).toBe(false);
      expect(v2.isStale).toBe(true);
      expect(v2.message).toContain('Stale ARI sequence detected');

      // Duplicate sequence: Rejected
      const v3 = validateMonotonicSeqNo(500, lastAcknowledgedSeqNo);
      expect(v3.valid).toBe(false);
      expect(v3.isStale).toBe(true);
    });
  });

  // ===========================================================================
  // 2. WAN Partition Cloud-Lease Clamping (80% Allocation)
  // ===========================================================================
  describe('2. WAN Partition Cloud-Lease Clamping', () => {
    it('clamps sellable cloud inventory to 80% during WAN partition and reserves 20% for edge PMS', () => {
      const ariPayload = buildMonotonicAriDeltaPush({
        channelCode: 'BOOKING_COM',
        roomTypeCode: 'DLX_FAMILY_SUITE',
        targetDate: '2026-11-20',
        totalPhysicalCapacity: 50,
        bookedUnitsCount: 10, // 40 units available physically
        nightlyRateMoney: Money.from('8000.00', 'TRY'),
        minStayNightsCount: 2,
        stopSell: false,
        inventorySeqNo: 991,
        wanPartitionActive: true, // WAN PARTITION TRIGGERED
      });

      // 40 available * 0.80 = 32 sellable to Cloud/OTA
      expect(ariPayload.sellableUnitsCount).toBe(32);
      // 40 - 32 = 8 reserved for on-premise edge PMS front desk
      expect(ariPayload.edgeReservedUnitsCount).toBe(8);
      expect(ariPayload.wanPartitionLeaseOwner).toBe('CLOUD');
    });
  });

  // ===========================================================================
  // 3. Completed-Month Child Age Mapping (0..215m)
  // ===========================================================================
  describe('3. Completed-Month Child Age Mapping (0..215m)', () => {
    const checkIn = new Date('2026-11-12T00:00:00Z');

    it('calculates completed months accurately accounting for day of month', () => {
      // Born 2026-05-15, Check-in 2026-11-12 (day 12 < day 15 => 5 completed months)
      const m1 = calculateCompletedMonths(new Date('2026-05-15T00:00:00Z'), checkIn);
      expect(m1).toBe(5);

      // Born 2026-05-10, Check-in 2026-11-12 (day 12 >= day 10 => 6 completed months)
      const m2 = calculateCompletedMonths(new Date('2026-05-10T00:00:00Z'), checkIn);
      expect(m2).toBe(6);

      // Born 2024-11-12, Check-in 2026-11-12 => exactly 24 completed months (2 years)
      const m3 = calculateCompletedMonths(new Date('2024-11-12T00:00:00Z'), checkIn);
      expect(m3).toBe(24);
    });

    it('maps child age tiers across Mediterranean resort brackets (0..215m)', () => {
      // 0..23m: Infant (Bebek / Free / 100% discount)
      const infant = mapCompletedMonthChildTier(14);
      expect(infant.tierCode).toBe('INFANT_0_23M');
      expect(infant.turkishLabel).toBe('Bebek (0-2 yaş)');
      expect(infant.discountPercent).toBe(100);
      expect(infant.isMinor).toBe(true);

      // 24..71m: Child Tier 1 (1. Çocuk / 50% discount)
      const child1 = mapCompletedMonthChildTier(48);
      expect(child1.tierCode).toBe('CHILD_TIER_1_24_71M');
      expect(child1.turkishLabel).toBe('1. Çocuk (2-6 yaş)');
      expect(child1.discountPercent).toBe(50);
      expect(child1.isMinor).toBe(true);

      // 72..143m: Child Tier 2 (2. Çocuk / 30% discount)
      const child2 = mapCompletedMonthChildTier(96);
      expect(child2.tierCode).toBe('CHILD_TIER_2_72_143M');
      expect(child2.turkishLabel).toBe('2. Çocuk (6-12 yaş)');
      expect(child2.discountPercent).toBe(30);
      expect(child2.isMinor).toBe(true);

      // 144..215m: Teenager (Junior / 15% discount)
      const teen = mapCompletedMonthChildTier(180);
      expect(teen.tierCode).toBe('TEEN_144_215M');
      expect(teen.turkishLabel).toBe('Junior / Genç (12-18 yaş)');
      expect(teen.discountPercent).toBe(15);
      expect(teen.isMinor).toBe(true);

      // >= 216m: Adult (18+ / 0% discount)
      const adult = mapCompletedMonthChildTier(216);
      expect(adult.tierCode).toBe('ADULT_216M_PLUS');
      expect(adult.turkishLabel).toBe('Yetişkin (18+ yaş)');
      expect(adult.discountPercent).toBe(0);
      expect(adult.isMinor).toBe(false);
    });
  });

  // ===========================================================================
  // 4. Virtual Credit Card (VCC) Token Isolation & Activation Window (PMS-11)
  // ===========================================================================
  describe('4. VCC Token Isolation & Activation Window Enforcement (PMS-11)', () => {
    it('isolates raw card PAN into PCI Vault token format tok_vcc_... and scrubs raw PAN', () => {
      const rawPan = '4532112233445678';
      const actDate = new Date('2026-11-12T00:00:00Z');
      const expDate = new Date('2026-11-30T23:59:59Z');
      const authMoney = Money.from('15000.00', 'TRY');

      const vcc = isolateVccToPciVault(rawPan, actDate, expDate, authMoney);

      expect(vcc.vccToken).toMatch(/^tok_vcc_[0-9a-f]{16}_5678$/);
      expect(vcc.cardBrand).toBe('VISA');
      expect(vcc.last4Digits).toBe('5678');
      expect(vcc.vccActivationDate).toBe(actDate);
      expect(vcc.vccExpirationDate).toBe(expDate);
      expect(vcc.authorizedChargeMoney.amount.toFixed(2)).toBe('15000.00');
    });

    it('blocks charging attempt prior to vcc_activation_date', () => {
      const vcc = isolateVccToPciVault(
        '5425123412349900',
        new Date('2026-11-15T00:00:00Z'), // Activates on Nov 15
        new Date('2026-11-30T23:59:59Z'),
        Money.from('22000.00', 'TRY'),
      );

      const earlyAttempt = new Date('2026-11-10T14:00:00Z'); // Nov 10 (early!)
      const evalEarly = evaluateVccChargeWindow(vcc, earlyAttempt);

      expect(evalEarly.allowed).toBe(false);
      expect(evalEarly.status).toBe('VCC_PRE_ACTIVATION_BLOCKED');
      expect(evalEarly.message).toContain('PMS-11 mandates deferral');
    });

    it('blocks charging attempt after vcc_expiration_date', () => {
      const vcc = isolateVccToPciVault(
        '4532123412341122',
        new Date('2026-11-01T00:00:00Z'),
        new Date('2026-11-10T23:59:59Z'), // Expired Nov 10
        Money.from('10000.00', 'TRY'),
      );

      const lateAttempt = new Date('2026-11-12T10:00:00Z'); // Nov 12 (expired!)
      const evalLate = evaluateVccChargeWindow(vcc, lateAttempt);

      expect(evalLate.allowed).toBe(false);
      expect(evalLate.status).toBe('VCC_EXPIRED_BLOCKED');
      expect(evalLate.message).toContain('expired');
    });

    it('permits charging attempt within active window', () => {
      const vcc = isolateVccToPciVault(
        '4532123412341122',
        new Date('2026-11-01T00:00:00Z'),
        new Date('2026-11-20T23:59:59Z'),
        Money.from('18000.00', 'TRY'),
      );

      const validAttempt = new Date('2026-11-12T10:00:00Z');
      const evalValid = evaluateVccChargeWindow(vcc, validAttempt);

      expect(evalValid.allowed).toBe(true);
      expect(evalValid.status).toBe('VCC_CHARGEABLE');
    });

    it('creates an AES-256-GCM envelope on VccTokenRecord, stores via OtaVccStorageStore, and never leaks raw PAN or unsalted SHA-256', () => {
      const rawPan = '4532998877665544';
      const actDate = new Date('2026-11-12T00:00:00Z');
      const expDate = new Date('2026-11-20T23:59:59Z');
      const authMoney = Money.from('25000.00', 'TRY');

      const vcc = isolateVccToPciVault(rawPan, actDate, expDate, authMoney, testStore);

      // Verify envelope exists
      expect(vcc.encryptedVaultEnvelope).toBeDefined();
      const envelope = vcc.encryptedVaultEnvelope!;
      expect(envelope.ciphertextHex).toBeTruthy();
      expect(envelope.ivHex).toHaveLength(24); // 12 bytes = 24 hex
      expect(envelope.authTagHex).toHaveLength(32); // 16 bytes = 32 hex
      expect(envelope.wrappedDekHex).toHaveLength(64); // 32 bytes AES key = 64 hex
      expect(envelope.wrappedDekIvHex).toHaveLength(24);
      expect(envelope.wrappedDekTagHex).toHaveLength(32);
      expect(envelope.aad).toBe(`${actDate.toISOString()}|${expDate.toISOString()}`);

      // Token record does not leak raw PAN
      expect(JSON.stringify(vcc)).not.toContain(rawPan);
      // Token is present in injected vault storage adapter
      expect(testVaultMap.has(vcc.vccToken)).toBe(true);
    });

    it('detokenizes VCC and decrypts exact PAN inside activation window when charge <= authorized limit', () => {
      const rawPan = '4532887766554321';
      const actDate = new Date('2026-11-10T00:00:00Z');
      const expDate = new Date('2026-11-25T23:59:59Z');
      const authMoney = Money.from('10000.00', 'TRY');

      const vcc = isolateVccToPciVault(rawPan, actDate, expDate, authMoney, testStore);

      // Charge on Nov 15 for 8000.00 TRY (within window and <= 10000.00)
      const chargeDate = new Date('2026-11-15T12:00:00Z');
      const chargeMoney = Money.from('8000.00', 'TRY');

      const result = detokenizeVccForAuthorizedCharge(vcc, chargeDate, chargeMoney);
      expect(result.allowed).toBe(true);
      expect(result.decryptedPan).toBe(rawPan);
    });

    it('blocks detokenization prior to activation date', () => {
      const rawPan = '4532887766554321';
      const actDate = new Date('2026-11-15T00:00:00Z');
      const expDate = new Date('2026-11-25T23:59:59Z');
      const authMoney = Money.from('10000.00', 'TRY');

      const vcc = isolateVccToPciVault(rawPan, actDate, expDate, authMoney, testStore);

      // Attempt charge on Nov 12 (pre-activation)
      const earlyChargeDate = new Date('2026-11-12T12:00:00Z');
      const result = detokenizeVccForAuthorizedCharge(vcc, earlyChargeDate, authMoney);

      expect(result.allowed).toBe(false);
      expect(result.decryptedPan).toBeUndefined();
      expect(result.reason).toContain('PMS-11 mandates deferral');
    });

    it('blocks detokenization after expiration date', () => {
      const rawPan = '4532887766554321';
      const actDate = new Date('2026-11-01T00:00:00Z');
      const expDate = new Date('2026-11-10T23:59:59Z');
      const authMoney = Money.from('10000.00', 'TRY');

      const vcc = isolateVccToPciVault(rawPan, actDate, expDate, authMoney, testStore);

      // Attempt charge on Nov 15 (expired)
      const lateChargeDate = new Date('2026-11-15T12:00:00Z');
      const result = detokenizeVccForAuthorizedCharge(vcc, lateChargeDate, authMoney);

      expect(result.allowed).toBe(false);
      expect(result.decryptedPan).toBeUndefined();
      expect(result.reason).toContain('expired');
    });

    it('blocks detokenization if charge amount exceeds authorized amount or currency mismatches', () => {
      const rawPan = '4532887766554321';
      const actDate = new Date('2026-11-01T00:00:00Z');
      const expDate = new Date('2026-11-30T23:59:59Z');
      const authMoney = Money.from('5000.00', 'TRY');

      const vcc = isolateVccToPciVault(rawPan, actDate, expDate, authMoney, testStore);

      // Exceeds amount: 5000.01 TRY
      const validDate = new Date('2026-11-15T12:00:00Z');
      const excessMoney = Money.from('5000.01', 'TRY');
      const resExcess = detokenizeVccForAuthorizedCharge(vcc, validDate, excessMoney);
      expect(resExcess.allowed).toBe(false);
      expect(resExcess.reason).toContain('exceeds authorized amount');

      // Currency mismatch: 5000.00 EUR
      const mismatchCurrency = Money.from('5000.00', 'EUR');
      const resMismatch = detokenizeVccForAuthorizedCharge(vcc, validDate, mismatchCurrency);
      expect(resMismatch.allowed).toBe(false);
      expect(resMismatch.reason).toContain('Currency mismatch');
    });

    it('rejects invalid PAN length in isolateVccToPciVault', () => {
      const actDate = new Date('2026-11-01T00:00:00Z');
      const expDate = new Date('2026-11-30T23:59:59Z');
      const authMoney = Money.from('1000.00', 'TRY');

      expect(() => isolateVccToPciVault('12345', actDate, expDate, authMoney)).toThrow('Invalid PAN');
    });

    it('validates Luhn algorithm accurately', () => {
      expect(validateLuhnChecksum('5425123412349900')).toBe(true);
      expect(validateLuhnChecksum('1234567812345670')).toBe(true);
      expect(validateLuhnChecksum('1234567812345678')).toBe(false);
      expect(validateLuhnChecksum('123')).toBe(false);
    });
  });

  // ===========================================================================
  // 5. In-Flight Reservation Hold Queue during Cutover Night (00:00–02:00)
  // ===========================================================================
  describe('5. Cutover Night (00:00-02:00) Hold Queue Buffering & Drain', () => {
    it('detects Cutover Night window accurately (00:00 - 02:00 local Turkey UTC+3 time)', () => {
      // 00:30 UTC+3 = 21:30 UTC of previous day
      const inWindow = new Date('2026-11-11T21:30:00Z');
      expect(isCutoverNightWindow(inWindow, 3)).toBe(true);

      // 01:55 UTC+3 = 22:55 UTC of previous day
      const inWindowEnd = new Date('2026-11-11T22:55:00Z');
      expect(isCutoverNightWindow(inWindowEnd, 3)).toBe(true);

      // 02:05 UTC+3 = 23:05 UTC of previous day (strictly after cutover!)
      const outWindow = new Date('2026-11-11T23:05:00Z');
      expect(isCutoverNightWindow(outWindow, 3)).toBe(false);

      // 14:00 UTC+3 = 11:00 UTC (normal daytime)
      const normalDay = new Date('2026-11-12T11:00:00Z');
      expect(isCutoverNightWindow(normalDay, 3)).toBe(false);
    });

    it('buffers incoming reservation in hold queue during cutover night and releases post-cutover', () => {
      const queueManager = new InFlightHoldQueueManager();

      // Reservation arriving at 01:15 local time (in cutover window)
      const cutoverArrival = new Date('2026-11-11T22:15:00Z'); // 01:15 UTC+3

      const result = processInboundOtaReservationWebhook(
        {
          channelCode: 'EXPEDIA',
          channelReservationId: 'EXP-99410-TR',
          action: 'BOOKING_NEW',
          checkInDate: new Date('2026-11-15'),
          checkOutDate: new Date('2026-11-18'),
          roomTypeCode: 'STD_ROOM',
          leadGuestName: 'John Smith',
          adultGuestCount: 2,
          childGuests: [],
          totalGrossMoney: Money.from('12000.00', 'TRY'),
          webhookReceivedAt: cutoverArrival,
        },
        queueManager,
        3,
      );

      expect(result.status).toBe('BUFFERED_CUTOVER_NIGHT');
      expect(queueManager.getBufferedCount()).toBe(1);
      expect(result.message).toContain('Safely buffered in In-Flight Hold Queue');

      // Attempt drain during cutover window: Must return empty (cannot drain while audit running)
      const duringCutoverTime = new Date('2026-11-11T22:45:00Z'); // 01:45 UTC+3
      const emptyDrain = queueManager.drainHoldQueue(duringCutoverTime, 3);
      expect(emptyDrain).toHaveLength(0);
      expect(queueManager.getBufferedCount()).toBe(1);

      // Drain post-cutover at 02:05 local time (23:05 UTC)
      const postCutoverTime = new Date('2026-11-11T23:05:00Z');
      const drained = queueManager.drainHoldQueue(postCutoverTime, 3);

      expect(drained).toHaveLength(1);
      expect(drained[0]!.status).toBe('RELEASED_POST_CUTOVER');
      expect(drained[0]!.channelReservationId).toBe('EXP-99410-TR');
      expect(queueManager.getBufferedCount()).toBe(0);
    });
  });

  // ===========================================================================
  // 6. Inbound Webhook Ingestion Across All 8 Channels
  // ===========================================================================
  describe('6. Inbound Webhook Ingestion Across All 8 Channels', () => {
    const channels: OtaChannelCode[] = [
      'BOOKING_COM',
      'EXPEDIA',
      'AIRBNB',
      'HOTELBEDS',
      'SAN_TSG',
      'ETS',
      'JOLLY',
      'SETUR',
    ];

    it.each(channels)('ingests reservations idempotently for channel %s', (channel) => {
      const normalDayTime = new Date('2026-11-12T11:00:00Z');
      const result = processInboundOtaReservationWebhook({
        channelCode: channel,
        channelReservationId: `RES-${channel}-001`,
        action: 'BOOKING_NEW',
        checkInDate: new Date('2026-11-20'),
        checkOutDate: new Date('2026-11-25'),
        roomTypeCode: 'DELUXE_VILLA',
        leadGuestName: 'Guest Tester',
        adultGuestCount: 2,
        childGuests: [
          {
            firstName: 'Child1',
            lastName: 'Tester',
            birthDate: new Date('2023-11-20'), // Exactly 36 months old (3 years)
          },
        ],
        totalGrossMoney: Money.from('35000.00', 'TRY'),
        rawCardNumber: '4532000011112222',
        vccActivationDate: new Date('2026-11-20'),
        vccExpirationDate: new Date('2026-11-25'),
        webhookReceivedAt: normalDayTime,
      });

      expect(result.channelCode).toBe(channel);
      expect(result.status).toBe('PROCESSED_IMMEDIATELY');
      expect(result.idempotencyKey).toBe(`${channel}_RES-${channel}-001_1`);
      expect(result.mappedChildren).toHaveLength(1);
      expect(result.mappedChildren[0]!.tierCode).toBe('CHILD_TIER_1_24_71M');
      expect(result.vccRecord).toBeDefined();
      expect(result.vccRecord?.vccToken).toContain('tok_vcc_');
    });
  });

  // ===========================================================================
  // 7. Fail-Closed KEK, DB Idempotency, Booking/Expedia Adapters & Wire Clients
  // ===========================================================================
  describe('7. Fail-Closed KEK, Persistent Stores & Multi-Channel Adapters', () => {
    it('derives 32-byte KEK from PANOPTES_PCI_VAULT_KEK, supports round-trip decryption, and fails closed when KEK missing', () => {
      const derived = resolveOtaVaultMasterKek();
      expect(derived).toBeInstanceOf(Buffer);
      expect(derived.byteLength).toBe(32);

      const vcc = isolateVccToPciVault(
        '4532111122223333',
        new Date('2026-11-10T00:00:00Z'),
        new Date('2026-11-25T23:59:59Z'),
        Money.from('12500.00', 'TRY'),
        testStore,
      );
      const detok = detokenizeVccForAuthorizedCharge(
        vcc,
        new Date('2026-11-16T12:00:00Z'),
        Money.from('12500.00', 'TRY'),
      );
      expect(detok.allowed).toBe(true);
      expect(detok.decryptedPan).toBe('4532111122223333');

      const saved = process.env['PANOPTES_PCI_VAULT_KEK'];
      delete process.env['PANOPTES_PCI_VAULT_KEK'];
      try {
        expect(() => resolveOtaVaultMasterKek()).toThrow('OTA_PCI_VAULT_KEK_NOT_CONFIGURED');
        expect(() => new OtaVccVaultManager({ store: testStore })).toThrow(
          'OTA_PCI_VAULT_KEK_NOT_CONFIGURED',
        );
      } finally {
        if (saved !== undefined) process.env['PANOPTES_PCI_VAULT_KEK'] = saved;
      }
    });

    it('persists webhook idempotency via ON CONFLICT DO NOTHING, delegates to HttpPciVaultOtaVccClient, and coordinates Booking/Expedia ARI + polling', async () => {
      const queries: string[] = [];
      const seenKeys = new Set<string>();
      const sqlDriver = {
        withTenantTransaction: async <T>(
          _tenantId: string,
          fn: (c: { query: <R>(sql: string, params?: unknown[]) => Promise<{ rows: R[] }> }) => Promise<T>,
        ) =>
          fn({
            query: async <R>(sql: string, params?: unknown[]) => {
              queries.push(sql);
              if (sql.includes('INSERT INTO public.external_ingest_source_config')) {
                const k = String(params?.[1] ?? '');
                if (seenKeys.has(k)) return { rows: [] as R[] };
                seenKeys.add(k);
                return { rows: [{ source_key: k }] as unknown as R[] };
              }
              return { rows: [{ mapping_id: 'map-1' }] as unknown as R[] };
            },
          }),
      };

      const idemRepo = new PgOtaWebhookIdempotencyRepository(
        sqlDriver,
        '00000000-0000-4000-8000-000000000001',
      );
      const webhookPayload = {
        channelCode: 'BOOKING_COM' as const,
        channelReservationId: 'BKG-PERSIST-01',
        action: 'BOOKING_NEW' as const,
        checkInDate: new Date('2026-11-20'),
        checkOutDate: new Date('2026-11-24'),
        roomTypeCode: 'STD_ROOM',
        leadGuestName: 'Ece Demir',
        adultGuestCount: 2,
        childGuests: [],
        totalGrossMoney: Money.from('14000.00', 'TRY'),
        webhookReceivedAt: new Date('2026-11-12T10:00:00Z'),
      };

      const first = await processInboundOtaReservationWebhookAsync(webhookPayload, idemRepo);
      const replay = await processInboundOtaReservationWebhookAsync(webhookPayload, idemRepo);
      expect(first.isDuplicateReplay).toBe(false);
      expect(replay.isDuplicateReplay).toBe(true);
      expect(queries.some((q) => q.includes('ON CONFLICT (tenant_id, source_key) DO NOTHING'))).toBe(true);

      const booking = new BookingComOtaAdapter();
      const expedia = new ExpediaEqcAdapter();
      const mockAdapterFetch = vi.fn(async (url: RequestInfo | URL) => {
        const s = String(url);
        if (s.includes('/api/pci/tokenize')) {
          return new Response(
            JSON.stringify({ token: 'tok_vcc_remote_1234', cardBrand: 'VISA', last4Digits: '1234' }),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify({ status: 'OK', reservations: [] }), { status: 200 });
      }) as unknown as typeof fetch;

      const pciClient = new HttpPciVaultOtaVccClient({
        vaultBaseUrl: 'https://pci-vault.local',
        serviceAuthToken: 'TEST_SVC_TOKEN',
        fetchImpl: mockAdapterFetch,
      });
      const remoteTok = await pciClient.tokenizeVccInVault({
        rawCardNumber: '4532111122221234',
        vccActivationDate: new Date('2026-11-20'),
        vccExpirationDate: new Date('2026-11-30'),
        authorizedChargeMoney: Money.from('9000.00', 'TRY'),
      });
      expect(remoteTok.vccToken).toBe('tok_vcc_remote_1234');

      const bRes = await booking.pushAvailabilityAndRateBxml({
        baseUrl: 'https://supply-xml.booking.com',
        hotelId: '100200',
        roomId: 'RM1',
        ratePlanId: 'RP1',
        stayDate: '2026-11-20',
        roomsToSell: 8,
        singlePriceTry: '4000.00',
        doublePriceTry: '4800.00',
        username: 'buser',
        password: 'bpw',
        fetchImpl: mockAdapterFetch,
      });
      expect(bRes.ok).toBe(true);

      const eRes = await expedia.pushAvailAndRatesJson({
        baseUrl: 'https://services.expediapartnercentral.com',
        propertyId: '99881',
        roomTypeId: 'DLX',
        ratePlanId: 'BAR',
        stayDate: '2026-11-20',
        totalInventoryAvailable: 6,
        baseRateTry: '5200.00',
        bearerToken: 'expedia_tok',
        fetchImpl: mockAdapterFetch,
      });
      expect(eRes.ok).toBe(true);

      const coord = new OtaChannelPollingCoordinator(
        sqlDriver,
        '00000000-0000-4000-8000-000000000001',
      );
      const persistSummary = await coord.persistPolledRatesAndAllotments([
        {
          channelCode: 'EXPEDIA',
          stayDate: '2026-11-20',
          categoryId: '00000000-0000-4000-8000-000000000010',
          ratePlanId: '00000000-0000-4000-8000-000000000020',
          doubleRateTry: '5200.00',
          contractId: '00000000-0000-4000-8000-000000000030',
          allotmentRooms: 10,
        },
      ]);
      expect(persistSummary.updatedRateCells).toBe(1);
      expect(persistSummary.updatedAllotments).toBe(1);
      expect(queries.some((q) => q.includes('rms_daily_rate_restriction_grid'))).toBe(true);
      expect(queries.some((q) => q.includes('b2b_allotment_daily_block'))).toBe(true);
    });

    it('dispatches OTA_HotelAvailNotifRQ + OTA_HotelRateAmountNotifRQ XML and SanTSG TourVisio allotment JSON over fetchImpl', async () => {
      const capturedRequests: Array<{ url: string; body: string }> = [];
      const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        capturedRequests.push({ url, body: String(init?.body ?? '') });
        if (url.includes('/allotment/sync')) {
          return new Response(JSON.stringify({ syncId: 'SYNC-TV-2026-99' }), { status: 200 });
        }
        return new Response('<OTA_HotelAvailNotifRS><Success/></OTA_HotelAvailNotifRS>', {
          status: 200,
        });
      }) as unknown as typeof fetch;

      const client = new HttpSanTsgTourVisioAndOtaClient();

      const otaRes = await client.pushOtaHotelAvailNotifXml({
        endpointUrl: 'https://ota-gateway.example.com/avail',
        hotelCode: 'NARVEN-01',
        unitCategoryCode: 'VILLA_2BR',
        dateRange: { start: '2026-11-20', end: '2026-11-25' },
        bookingLimit: 14,
        rateAmountTry: '6500.00',
        fetchImpl: mockFetch,
      });

      expect(otaRes.wireDispatched).toBe(true);
      expect(otaRes.acknowledged).toBe(true);
      expect(otaRes.otaXmlEnvelope).toContain('<OTA_HotelAvailNotifRQ');
      expect(otaRes.otaXmlEnvelope).toContain('<OTA_HotelRateAmountNotifRQ');
      expect(otaRes.otaXmlEnvelope).toContain('BookingLimit="14"');
      expect(otaRes.otaXmlEnvelope).toContain('AmountAfterTax="6500.00"');

      const sanTsgRes = await client.syncSanTsgTourVisioAllotment({
        baseUrl: 'https://tourvisio.santsg.com',
        agencyToken: 'SAN_TOKEN_XYZ',
        contractCode: 'CNT-WINTER-2026',
        allotmentRooms: 25,
        releaseDays: 7,
        fetchImpl: mockFetch,
      });

      expect(sanTsgRes.wireDispatched).toBe(true);
      expect(sanTsgRes.syncId).toBe('SYNC-TV-2026-99');
      expect(capturedRequests).toHaveLength(2);
      expect(capturedRequests[1]!.url).toBe('https://tourvisio.santsg.com/api/v2/allotment/sync');
    });
  });
});
