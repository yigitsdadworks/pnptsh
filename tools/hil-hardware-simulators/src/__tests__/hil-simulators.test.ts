import { describe, it, expect } from 'vitest';
import { Money, Quantity } from '@panoptesh/kernel';
import {
  MockLogoRestServer,
  MockKaleLockAndTurnstileHardware,
  MockGmp3YnOkcFiscalTerminal,
  Gmp3CheckLineItem,
  Gmp3Tender,
} from '../index.js';

describe('Tools: Hardware-in-the-Loop (HIL) Digital-Twin Simulators', () => {
  // ===========================================================================
  // 1. MockLogoRestServer (STEP_5 §4.3.1)
  // ===========================================================================
  describe('MockLogoRestServer (STEP_5 §4.3.1)', () => {
    it('enforces Logo Tiger strict 10-character AUXIL_CODE (SPECODE) truncation limit', () => {
      const server = new MockLogoRestServer();

      // Valid: 8 chars ("PANOPTESH")
      const validRes = server.postGlVoucher({
        TYPE: 4,
        DATE: '2026-11-11',
        AUXIL_CODE: 'PANOPTESH',
        DOC_NUMBER: '9b1deb4d3b7d4bad9bdd2b0d7b3dcb6d',
        NOTES1: 'Valid Mahsup',
        TRANSACTIONS: { items: [] },
      });
      expect(validRes.status).toBe(201);
      expect(validRes.success).toBe(true);

      // Invalid: 11 chars ("PANOPTESH_XX")
      const invalidRes = server.postGlVoucher({
        TYPE: 4,
        DATE: '2026-11-11',
        AUXIL_CODE: 'PANOPTESH_XX',
        DOC_NUMBER: '9b1deb4d3b7d4bad9bdd2b0d7b3dcb7e',
        NOTES1: 'Invalid Mahsup with 11-char specode',
        TRANSACTIONS: { items: [] },
      });
      expect(invalidRes.status).toBe(400);
      expect(invalidRes.success).toBe(false);
      expect(invalidRes.errorCode).toBe('SPECODE_EXCEEDS_10_CHARS');
    });

    it('rejects transactions falling into e-Defter sealed periods with HTTP 422', () => {
      const server = new MockLogoRestServer();
      server.setClosedPeriodUntil(new Date('2026-10-31T23:59:59Z'));

      const lockedRes = server.postGlVoucher({
        TYPE: 4,
        DATE: '2026-10-15',
        AUXIL_CODE: 'PANOPTESH',
        DOC_NUMBER: '9b1deb4d3b7d4bad9bdd2b0d7b3dcb8f',
        NOTES1: 'Attempt to post to locked October period',
        TRANSACTIONS: { items: [] },
      });
      expect(lockedRes.status).toBe(422);
      expect(lockedRes.errorCode).toBe('CLOSED_PERIOD_LOCKED');

      const openRes = server.postGlVoucher({
        TYPE: 4,
        DATE: '2026-11-01',
        AUXIL_CODE: 'PANOPTESH',
        DOC_NUMBER: '9b1deb4d3b7d4bad9bdd2b0d7b3dcb9a',
        NOTES1: 'Open November period',
        TRANSACTIONS: { items: [] },
      });
      expect(openRes.status).toBe(201);
      expect(openRes.success).toBe(true);
    });

    it('proves Query-Before-Retry idempotency: handles HTTP 504 gateway timeout without double posting', () => {
      const server = new MockLogoRestServer();
      const docNumber = '9b1deb4d3b7d4bad9bdd2b0d7b3dcbaa';

      // 1. Simulate network drop / timeout right after DB commit
      server.simulateTimeoutOnce(docNumber);

      const firstAttempt = server.postGlVoucher({
        TYPE: 4,
        DATE: '2026-11-11',
        AUXIL_CODE: 'PANOPTESH',
        DOC_NUMBER: docNumber,
        NOTES1: 'Night Audit Mahsup voucher',
        TRANSACTIONS: { items: [] },
      });
      expect(firstAttempt.status).toBe(504);
      expect(firstAttempt.errorCode).toBe('HTTP_504_GATEWAY_TIMEOUT');

      // 2. Panoptesh invokes Query-Before-Retry
      const queryRes = server.queryGlVouchers({ docNumber });
      expect(queryRes.status).toBe(200);
      expect(queryRes.data).toHaveLength(1);
      const logicalRef = queryRes.data?.[0]?.logicalRef;
      expect(logicalRef).toBeGreaterThan(0);

      // 3. Retry postGlVoucher returns HTTP 200 with the exact same LOGICALREF
      const retryAttempt = server.postGlVoucher({
        TYPE: 4,
        DATE: '2026-11-11',
        AUXIL_CODE: 'PANOPTESH',
        DOC_NUMBER: docNumber,
        NOTES1: 'Night Audit Mahsup voucher retry',
        TRANSACTIONS: { items: [] },
      });
      expect(retryAttempt.status).toBe(200);
      expect(retryAttempt.logicalRef).toBe(logicalRef);
    });

    it('validates ADD_TAX_CODE: "0059_KONAKLAMA" on salesInvoices', () => {
      const server = new MockLogoRestServer();

      // Invalid: missing 0059_KONAKLAMA on accommodation item
      const badTaxRes = server.postSalesInvoice({
        TYPE: 9,
        NUMBER: 'EFO2026000001001',
        DATE: '2026-11-11',
        DOC_TRACK_NR: '7c9e6679742540de944be07fc1f90bad',
        AUXIL_CODE: 'PANOPTESH',
        TRANSACTIONS: {
          items: [
            {
              MASTER_CODE: 'SRV.KONAKLAMA.10',
              DESCRIPTION: 'Accommodation Service',
              ADD_TAX_CODE: 'OTHER_TAX',
            },
          ],
        },
      });
      expect(badTaxRes.status).toBe(400);
      expect(badTaxRes.errorCode).toBe('INVALID_ADD_TAX_CODE');

      // Valid: carries 0059_KONAKLAMA
      const validTaxRes = server.postSalesInvoice({
        TYPE: 9,
        NUMBER: 'EFO2026000001002',
        DATE: '2026-11-11',
        DOC_TRACK_NR: '7c9e6679742540de944be07fc1f90bca',
        AUXIL_CODE: 'PANOPTESH',
        TRANSACTIONS: {
          items: [
            {
              MASTER_CODE: 'SRV.KONAKLAMA.10',
              DESCRIPTION: 'Accommodation Service',
              ADD_TAX_CODE: '0059_KONAKLAMA',
              ADD_TAX_RATE: 1.0,
            },
          ],
        },
      });
      expect(validTaxRes.status).toBe(201);
      expect(validTaxRes.success).toBe(true);
    });

    it('validates Foreign-OTA purchaseInvoices (TYPE=4) KDV-2 reverse-charge 10/10 withholding structure', () => {
      const server = new MockLogoRestServer();

      // Invalid TYPE !== 4
      const invalidTypeRes = server.postPurchaseInvoice({
        TYPE: 1, // Purchase invoice goods instead of TYPE=4 service
        NUMBER: 'ALF2026000000001',
        DATE: '2026-11-30',
        DOC_NUMBER: 'f12akdv2202611bookingcom00000001',
        AUXIL_CODE: 'PANOPTESH',
        NOTES1: 'OTA Commission',
        TRANSACTIONS: { items: [] },
      });
      expect(invalidTypeRes.status).toBe(400);
      expect(invalidTypeRes.errorCode).toBe('INVALID_PURCHASE_TYPE');

      // Valid 10/10 full withholding (CANDEDUCT=1, DEDUCTION_PART1=1, DEDUCTION_PART2=1, GL 360.02.020)
      const validKdv2Res = server.postPurchaseInvoice({
        TYPE: 4,
        NUMBER: 'ALF2026000000002',
        DATE: '2026-11-30',
        DOC_NUMBER: 'f12akdv2202611bookingcom00000002',
        ARP_CODE: '320.09.BKG',
        AUXIL_CODE: 'PANOPTESH',
        NOTES1: 'Booking.com Commission & KDV-2',
        TRANSACTIONS: {
          items: [
            {
              MASTER_CODE: 'SRV.OTA.KOMISYON',
              CANDEDUCT: 1,
              DEDUCTION_PART1: 1,
              DEDUCTION_PART2: 1,
              DEDUCTION_GL_CODE: '360.02.020',
            },
          ],
        },
      });
      expect(validKdv2Res.status).toBe(201);
      expect(validKdv2Res.success).toBe(true);

      // Legacy CAN_DEDUCT spelling also accepted for backwards compatibility
      const compatKdv2Res = server.postPurchaseInvoice({
        TYPE: 4,
        NUMBER: 'ALF2026000000003',
        DATE: '2026-11-30',
        DOC_NUMBER: 'f12akdv2202611expedia000000003',
        ARP_CODE: '320.09.EXPEDIA_INC',
        AUXIL_CODE: 'OTA_KDV2',
        NOTES1: 'Expedia Commission & KDV-2',
        TRANSACTIONS: {
          items: [
            {
              MASTER_CODE: 'SRV_OTA_COMM',
              CAN_DEDUCT: 1,
              DEDUCTION_PART1: 1,
              DEDUCTION_PART2: 1,
              DEDUCTION_GL_CODE: '360.02.020',
            },
          ],
        },
      });
      expect(compatKdv2Res.status).toBe(201);
      expect(compatKdv2Res.success).toBe(true);
    });

    it('emits simulated 102 bank wire webhooks and queries by cursor', () => {
      const server = new MockLogoRestServer();
      const received: any[] = [];
      server.subscribeToBankWireWebhooks((e) => received.push(e));

      server.emitBankWireWebhook({
        logoBankVoucherRef: 410286,
        voucherDate: '2026-11-11',
        bankGlCode: '102.01.GARANTI_TRY',
        cariArpCode: '120.05.TS_OWNER_0841',
        senderTcknVkn: '29481029384',
        currency: 'TRY',
        amount: Money.from('18500.00', 'TRY'),
        bankStatementDescription: 'SENET 04/24 ERKEN ODEME',
        panopteshRoutingAction: 'MATCH_TS05_INSTALLMENT_AND_FIRE_URGENT_BANK_SENET_RECALL',
      });

      expect(received).toHaveLength(1);
      expect(received[0]?.amount.format()).toBe('18500.00 TRY');

      const queried = server.getBankVouchers(410200);
      expect(queried).toHaveLength(1);
      expect(queried[0]?.logoBankVoucherRef).toBe(410286);
    });
  });

  // ===========================================================================
  // 2. MockKaleLockAndTurnstileHardware (STEP_5 §4.3.2)
  // ===========================================================================
  describe('MockKaleLockAndTurnstileHardware (STEP_5 §4.3.2)', () => {
    it('verifies PMS-07 Queue Room early-arrival auto-activation flow via turnstile tap after HK inspection', () => {
      const hardware = new MockKaleLockAndTurnstileHardware();
      const cardUid = 'MIF-DESFIRE-00204-01';
      const doorAddr = 'B-204';

      // 1. Initial State: Unit is VACANT_DIRTY, family arrives at 11:00 AM
      hardware.setUnitStatus(doorAddr, 'VACANT_DIRTY');
      hardware.setDoorLockState(doorAddr, { currentKeySequenceCounter: 1, isOnline: false });

      hardware.encodeCard({
        encoderStationId: 'FO_DESK_01',
        cardUid,
        stayId: 'stay-uuid-204',
        folioWindowId: 'win-uuid-204-1',
        mediaType: 'MIFARE_DESFIRE_WRISTBAND_AND_KALE_CARD',
        kaleLockPayload: {
          lockMode: 'HYBRID_DATA_ON_CARD_AND_ONLINE_UPDATER',
          buildingBlock: 'RES_BLOCK_B',
          primaryDoorAddr: doorAddr,
          lockOffConnectingDoors: [],
          validFromLocal: '2026-11-11T11:00:00+03:00',
          validUntilLocal: '2026-11-15T12:00:00+03:00',
          keySequenceCounter: 1,
          overridePreviousGuestKeys: true,
          doorActivationState: 'HELD_UNTIL_ROOM_READY', // Queue Room held state
        },
        panopteshMifareScopes: {
          scope1TurnstileZones: ['THERMAL_MEN', 'MIXED_AQUA_PARK', 'MAIN_BUFFET'],
          scope2Wallet: {
            mode: 'POST_PAID_FOLIO',
            dailySpendCapTry: Money.from('1500.00', 'TRY'),
            offlineKioskPocketCapTry: Money.from('250.00', 'TRY'),
            alcoholAllowed: false,
          },
          scope3KidsClubGuardianOf: [],
          scope4BoardEntitlement: 'HB_HALF_BOARD',
        },
      });

      // 2. Early-arriving guest tries to open the room door: BLOCKED
      const doorAttempt1 = hardware.tapDoorLock(doorAddr, cardUid);
      expect(doorAttempt1.accessGranted).toBe(false);
      expect(doorAttempt1.reason).toBe('DOOR_LOCKED_ROOM_NOT_READY');

      // 3. Guest goes to the thermal pool turnstile: GRANTED
      const turnstileAttempt1 = hardware.tapTurnstile({
        turnstileId: 'GX-04-THERMAL-IN',
        zoneCode: 'THERMAL_MEN',
        cardUid,
      });
      expect(turnstileAttempt1.accessGranted).toBe(true);
      expect(turnstileAttempt1.kaleSectorWriteBack).toBeUndefined(); // Room still not inspected

      // 4. Housekeeping (OPS-02) marks unit VACANT_INSPECTED at 13:20
      hardware.setUnitStatus(doorAddr, 'VACANT_INSPECTED');

      // 5. Guest taps turnstile again: GRANTED + returns kale_sector_write_back frame!
      const turnstileAttempt2 = hardware.tapTurnstile({
        turnstileId: 'GX-04-THERMAL-OUT',
        zoneCode: 'THERMAL_MEN',
        cardUid,
      });
      expect(turnstileAttempt2.accessGranted).toBe(true);
      expect(turnstileAttempt2.kaleSectorWriteBack).toBeDefined();
      expect(turnstileAttempt2.kaleSectorWriteBack?.doorActivationState).toBe('ACTIVE');
      expect(turnstileAttempt2.kaleSectorWriteBack?.writtenInMs).toBe(180);

      // Card sector in-memory is now ACTIVE
      const card = hardware.getCard(cardUid);
      expect(card?.kaleLockPayload.doorActivationState).toBe('ACTIVE');

      // 6. Guest returns to room door: UNLOCKED!
      const doorAttempt2 = hardware.tapDoorLock(doorAddr, cardUid);
      expect(doorAttempt2.accessGranted).toBe(true);
      expect(doorAttempt2.reason).toBe('DOOR_UNLOCKED');
    });

    it('verifies key_seq_counter increment on replacement card immediately invalidates lost card', () => {
      const hardware = new MockKaleLockAndTurnstileHardware();
      const doorAddr = 'B-305';
      hardware.setDoorLockState(doorAddr, { currentKeySequenceCounter: 1, isOnline: false });
      hardware.setUnitStatus(doorAddr, 'VACANT_INSPECTED');

      // Guest Card 1 (Seq Counter 1)
      const cardUid1 = 'CARD-ORIGINAL-01';
      hardware.encodeCard({
        encoderStationId: 'FO_DESK_01',
        cardUid: cardUid1,
        stayId: 'stay-uuid-305',
        folioWindowId: 'win-305-1',
        mediaType: 'KALE_KEYCARD',
        kaleLockPayload: {
          lockMode: 'OFFLINE_DATA_ON_CARD',
          buildingBlock: 'RES_BLOCK_B',
          primaryDoorAddr: doorAddr,
          lockOffConnectingDoors: [],
          validFromLocal: '2026-11-11T14:00:00+03:00',
          validUntilLocal: '2026-11-15T12:00:00+03:00',
          keySequenceCounter: 1,
          overridePreviousGuestKeys: true,
          doorActivationState: 'ACTIVE',
        },
        panopteshMifareScopes: {
          scope1TurnstileZones: [],
          scope2Wallet: {
            mode: 'POST_PAID_FOLIO',
            dailySpendCapTry: Money.zero('TRY'),
            offlineKioskPocketCapTry: Money.zero('TRY'),
            alcoholAllowed: false,
          },
          scope3KidsClubGuardianOf: [],
          scope4BoardEntitlement: 'RO',
        },
      });

      // Card 1 works at door
      expect(hardware.tapDoorLock(doorAddr, cardUid1).accessGranted).toBe(true);

      // Guest reports lost card. Reception encodes Replacement Card 2 with seq counter = 2
      const cardUid2 = 'CARD-REPLACEMENT-02';
      hardware.encodeCard({
        encoderStationId: 'FO_DESK_01',
        cardUid: cardUid2,
        stayId: 'stay-uuid-305',
        folioWindowId: 'win-305-1',
        mediaType: 'KALE_KEYCARD',
        kaleLockPayload: {
          lockMode: 'OFFLINE_DATA_ON_CARD',
          buildingBlock: 'RES_BLOCK_B',
          primaryDoorAddr: doorAddr,
          lockOffConnectingDoors: [],
          validFromLocal: '2026-11-11T14:00:00+03:00',
          validUntilLocal: '2026-11-15T12:00:00+03:00',
          keySequenceCounter: 2,
          overridePreviousGuestKeys: true,
          doorActivationState: 'ACTIVE',
        },
        panopteshMifareScopes: {
          scope1TurnstileZones: [],
          scope2Wallet: {
            mode: 'POST_PAID_FOLIO',
            dailySpendCapTry: Money.zero('TRY'),
            offlineKioskPocketCapTry: Money.zero('TRY'),
            alcoholAllowed: false,
          },
          scope3KidsClubGuardianOf: [],
          scope4BoardEntitlement: 'RO',
        },
      });

      // Tap replacement card at door lock: Advances lock counter from 1 to 2 and unlocks
      const unlockRes = hardware.tapDoorLock(doorAddr, cardUid2);
      expect(unlockRes.accessGranted).toBe(true);
      expect(unlockRes.activeKeySequenceCounter).toBe(2);

      // Previous lost card (counter 1) is now tapped at door lock: REJECTED!
      const rejectedOldCard = hardware.tapDoorLock(doorAddr, cardUid1);
      expect(rejectedOldCard.accessGranted).toBe(false);
      expect(rejectedOldCard.reason).toBe('KEY_COUNTER_OBSOLETE_INVALIDATED');
      expect(rejectedOldCard.activeKeySequenceCounter).toBe(2);
    });

    it('verifies Fire Alarm Fail-Open interlock unconditionally unlocks turnstiles', () => {
      const hardware = new MockKaleLockAndTurnstileHardware();

      // Normal state: unregistered card is blocked
      const normalRes = hardware.tapTurnstile({
        turnstileId: 'GX-04-SPA',
        zoneCode: 'THERMAL_MEN',
        cardUid: 'UNREGISTERED_CARD',
      });
      expect(normalRes.accessGranted).toBe(false);

      // Trigger fire alarm emergency interlock
      hardware.triggerFireAlarmFailOpen();
      expect(hardware.isFireAlarmActive()).toBe(true);

      // In fail-open mode, anyone / any card passes freely
      const fireRes = hardware.tapTurnstile({
        turnstileId: 'GX-04-SPA',
        zoneCode: 'THERMAL_MEN',
        cardUid: 'UNREGISTERED_CARD',
      });
      expect(fireRes.accessGranted).toBe(true);
      expect(fireRes.failOpenOverride).toBe(true);
      expect(fireRes.reason).toBe('FIRE_ALARM_FAIL_OPEN_INTERLOCK_ACTIVE');

      // Reset fire alarm
      hardware.resetFireAlarm();
      expect(hardware.isFireAlarmActive()).toBe(false);

      const postResetRes = hardware.tapTurnstile({
        turnstileId: 'GX-04-SPA',
        zoneCode: 'THERMAL_MEN',
        cardUid: 'UNREGISTERED_CARD',
      });
      expect(postResetRes.accessGranted).toBe(false);
    });
  });

  // ===========================================================================
  // 3. MockGmp3YnOkcFiscalTerminal (STEP_5 §4.3.3)
  // ===========================================================================
  describe('MockGmp3YnOkcFiscalTerminal (STEP_5 §4.3.3)', () => {
    it('executes split-tender settlement, separates non-KDV TIP_LIABILITY, and routes retail 1% vs service 10%/20% KDV', () => {
      const terminal = new MockGmp3YnOkcFiscalTerminal();

      // Line items:
      // 1. Retail staple (Ekmek / Unlu Mamul) - 1% KDV (Dept 1): 20.00 TRY gross
      // 2. Food service (Izgara Köfte) - 10% KDV (Dept 2): 330.00 TRY gross
      // 3. Wine / Alcohol (Kavaklıdere Şarap) - 20% KDV (Dept 3): 600.00 TRY gross
      // Total Items Gross = 950.00 TRY
      // Voluntary Tip = 50.00 TRY (GL 335.09.001 - non-taxable hotel liability)
      // Overall Check Total = 1,000.00 TRY
      const items: Gmp3CheckLineItem[] = [
        {
          pluCode: 'PLU_001',
          name: 'Köy Ekmeği (Retail Staple)',
          quantity: Quantity.from(1, 'PIECE'),
          unitPrice: Money.from('20.00', 'TRY'),
          taxDepartment: 1,
          kdvRatePercent: 1,
          isAlcohol: false,
        },
        {
          pluCode: 'PLU_002',
          name: 'Izgara Köfte Tabağı',
          quantity: Quantity.from(1, 'PORTION'),
          unitPrice: Money.from('330.00', 'TRY'),
          taxDepartment: 2,
          kdvRatePercent: 10,
          isAlcohol: false,
        },
        {
          pluCode: 'PLU_003',
          name: 'Kavaklıdere Klasik Şarap',
          quantity: Quantity.from(1, 'BOTTLE'),
          unitPrice: Money.from('600.00', 'TRY'),
          taxDepartment: 3,
          kdvRatePercent: 20,
          isAlcohol: true,
        },
      ];

      const voluntaryTip = Money.from('50.00', 'TRY');

      // Split tender:
      // Cash: 200.00 TRY
      // Credit Card: 500.00 TRY
      // Wristband Room Folio: 300.00 TRY
      // Sum = 1,000.00 TRY
      const tenders: Gmp3Tender[] = [
        { tenderType: 'CASH', amount: Money.from('200.00', 'TRY') },
        {
          tenderType: 'CREDIT_CARD',
          amount: Money.from('500.00', 'TRY'),
          cardAuthData: { maskedPan: '542119******8821' },
        },
        { tenderType: 'PREPAID_WRISTBAND_WALLET', amount: Money.from('300.00', 'TRY') },
      ];

      const res = terminal.settleCheck({
        checkId: 'check-fnb-10492',
        tableOrOutletId: 'TABLE_A14',
        posTerminalId: 'POS_TERM_01',
        items,
        voluntaryTipAmount: voluntaryTip,
        tenders,
      });

      expect(res.success).toBe(true);
      expect(res.grossFolioCheckTotalMoney.format()).toBe('1000.00 TRY');
      expect(res.tipLiabilityMoney.format()).toBe('50.00 TRY');

      // Verify department tax routing
      const dept1 = res.departmentBreakdown.find((d) => d.department === 1);
      const dept2 = res.departmentBreakdown.find((d) => d.department === 2);
      const dept3 = res.departmentBreakdown.find((d) => d.department === 3);

      expect(dept1?.grossTotalMoney.format()).toBe('20.00 TRY');
      expect(dept1?.kdvRatePercent).toBe(1);

      expect(dept2?.grossTotalMoney.format()).toBe('330.00 TRY');
      expect(dept2?.kdvRatePercent).toBe(10);
      expect(dept2?.netMatrahMoney.format()).toBe('300.00 TRY');
      expect(dept2?.kdvAmountMoney.format()).toBe('30.00 TRY');

      expect(dept3?.grossTotalMoney.format()).toBe('600.00 TRY');
      expect(dept3?.kdvRatePercent).toBe(20);
      expect(dept3?.netMatrahMoney.format()).toBe('500.00 TRY');
      expect(dept3?.kdvAmountMoney.format()).toBe('100.00 TRY');

      // Credit card tender slip has batch, auth code, and rrn
      const ccSlip = res.tenderSlips.find((s) => s.tenderType === 'CREDIT_CARD');
      expect(ccSlip?.authCode).toMatch(/^A82/);
      expect(ccSlip?.rrn).toMatch(/^6120/);
      expect(ccSlip?.batchNo).toBe(101);

      // Verify prior OKC receipt reference format
      expect(res.priorOkcReceiptRef).toMatch(/^ÖKC-\d{5}\/Z-\d{4}$/);
    });

    it('rejects tender settlement when sum of tenders does not bit-exact equal check total', () => {
      const terminal = new MockGmp3YnOkcFiscalTerminal();
      const items: Gmp3CheckLineItem[] = [
        {
          pluCode: 'PLU_001',
          name: 'Su 500ml',
          quantity: Quantity.from(1, 'PIECE'),
          unitPrice: Money.from('25.00', 'TRY'),
          taxDepartment: 2,
          kdvRatePercent: 10,
          isAlcohol: false,
        },
      ];

      // Tender is 20.00 TRY instead of 25.00 TRY
      const tenders: Gmp3Tender[] = [
        { tenderType: 'CASH', amount: Money.from('20.00', 'TRY') },
      ];

      expect(() =>
        terminal.settleCheck({
          checkId: 'check-mismatch',
          tableOrOutletId: 'TABLE_01',
          posTerminalId: 'POS_01',
          items,
          tenders,
        }),
      ).toThrowError(/Split-tender settlement mismatch/);
    });

    it('verifies prior_okc_receipt_ref deduction on final checkout e-Fatura to eliminate duplicate KDV', () => {
      const terminal = new MockGmp3YnOkcFiscalTerminal();

      // Folio checkout: 10,000.00 TRY net accommodation base, 10% KDV (1,000.00 TRY), 1% KV (100.00 TRY)
      // Original Gross Folio = 11,100.00 TRY
      // Prior ÖKC receipts collected at F&B outlet: 2,200.00 TRY (2,000.00 Matrah + 200.00 KDV)
      const baseMatrah = Money.from('10000.00', 'TRY');
      const priorReceipts = [
        {
          receiptNumber: '001481',
          zNumber: '0042',
          fiscalDate: new Date('2026-11-12'),
          amountTry: Money.from('2200.00', 'TRY'),
          kdvTry: Money.from('200.00', 'TRY'),
          outletVknId: 'vkn-outlet-01',
          description: 'A la Carte Restaurant Check Settled at YN OKC',
        },
      ];

      const recon = terminal.deductPriorOkcReceiptOnFinalCheckout({
        folioId: 'folio-uuid-101',
        grossFolioBaseMatrah: baseMatrah,
        statutoryKdvRate: 0.1,
        statutoryKvRate: 0.01,
        priorOkcReceipts: priorReceipts,
      });

      expect(recon.originalGrossFolioTotalMoney.format()).toBe('11100.00 TRY');
      expect(recon.totalPriorOkcDeductionMoney.format()).toBe('2200.00 TRY');

      // Net payable on final invoice is 11,100 - 2,200 = 8,900.00 TRY
      expect(recon.netPayableOnFinalEFaturaMoney.format()).toBe('8900.00 TRY');
      // Net KDV payable is 1,000 - 200 = 800.00 TRY
      expect(recon.netKdvPayableOnFinalEFaturaMoney.format()).toBe('800.00 TRY');
      // Contains UBL-TR Prepayment deduction xml fragment
      expect(recon.ublTrPrepaymentXmlFragment).toContain('ÖKC-001481/Z-0042');
      expect(recon.ublTrPrepaymentXmlFragment).toContain('YN OKC Fis Mahsubu - Tekrarlanan KDV Onleme');
    });
  });
});
