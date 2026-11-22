import crypto from 'node:crypto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  TouchPosTerminalController,
  CoursePacedKitchenKdsController,
  type PosPluItem,
  type PosCustomerContext,
  type PosOutletContext,
  type PosKdsTicketItem,
  type SignedOfflineEscrowPayload,
} from '../index.js';
import { Money } from '@panoptesh/kernel';
import { Gmp3SimulatorTcpServer } from '../../../../tools/hil-hardware-simulators/src/index.js';

const TEST_ESCROW_SECRET = 'test-pos-escrow-hmac-secret-2026';

describe('@panoptesh/pos-kds-terminal', () => {
  let posController: TouchPosTerminalController;
  let kdsController: CoursePacedKitchenKdsController;

  const licensedBarOutlet: PosOutletContext = {
    outletId: 'OUTLET_FNB_BAR_01',
    outletName: 'Narven Pide & Lounge Bar',
    sellerVkn: 'VKN_HOTEL_OPCO_01',
    sellerTitle: 'Narven Otelcilik A.Ş.',
    isTapdkAlcoholLicensed: true,
    isProhibitedAlcoholZone: false,
  };

  const unlicensedFamilyThermalOutlet: PosOutletContext = {
    outletId: 'OUTLET_SPA_THERMAL_02',
    outletName: 'Thermal Pool Snack Kiosk',
    sellerVkn: 'VKN_HOTEL_OPCO_01',
    sellerTitle: 'Narven Otelcilik A.Ş.',
    isTapdkAlcoholLicensed: false,
    isProhibitedAlcoholZone: true,
  };

  const adultGuestCustomer: PosCustomerContext = {
    customerType: 'HOTEL_GUEST',
    stayId: 'stay_narven_201',
    guestAgeYears: 34,
    guestCompletedMonths: 408,
    roomNumber: 'B-204',
    wristbandUid: 'DESFIRE_WRISTBAND_99',
    assignedFolioWindowId: 1,
    assignedSellerVkn: 'VKN_HOTEL_OPCO_01',
  };

  const minorGuestCustomer: PosCustomerContext = {
    customerType: 'HOTEL_GUEST',
    stayId: 'stay_narven_202',
    guestAgeYears: 16,
    guestCompletedMonths: 194, // Under 216 months (< 18 yo)
    roomNumber: 'B-205',
    wristbandUid: 'DESFIRE_WRISTBAND_33',
    assignedFolioWindowId: 1,
    assignedSellerVkn: 'VKN_HOTEL_OPCO_01',
  };

  const breadRetailPlu: PosPluItem = {
    pluId: 'PLU_BREAD_01',
    code: 'PLU-001',
    name: 'Trabzon Köy Ekmeği (Staple)',
    unitPrice: Money.from('20.00', 'TRY'),
    taxCategory: 'STAPLE_RETAIL_1',
    kdvPercent: 1,
    isAlcoholic: false,
    sellerVkn: 'VKN_HOTEL_OPCO_01',
    departmentCode: 1,
  };

  const pideFoodPlu: PosPluItem = {
    pluId: 'PLU_PIDE_02',
    code: 'PLU-002',
    name: 'Kıymalı Narven Pidesi',
    unitPrice: Money.from('250.00', 'TRY'),
    taxCategory: 'FOOD_NON_ALCOHOLIC_10',
    kdvPercent: 10,
    isAlcoholic: false,
    sellerVkn: 'VKN_HOTEL_OPCO_01',
    departmentCode: 2,
  };

  const rakıAlcoholPlu: PosPluItem = {
    pluId: 'PLU_RAKI_03',
    code: 'PLU-003',
    name: 'Yeni Rakı 35cl',
    unitPrice: Money.from('650.00', 'TRY'),
    taxCategory: 'ALCOHOLIC_BEVERAGE_20',
    kdvPercent: 20,
    isAlcoholic: true,
    sellerVkn: 'VKN_HOTEL_OPCO_01',
    departmentCode: 3,
  };

  let gmp3Server: Gmp3SimulatorTcpServer;

  beforeEach(async () => {
    gmp3Server = new Gmp3SimulatorTcpServer();
    const gmp3Port = await gmp3Server.start('127.0.0.1', 0);
    posController = new TouchPosTerminalController('POS-TER-FNB-01', {
      hmacSecret: TEST_ESCROW_SECRET,
      gmp3Host: '127.0.0.1',
      gmp3Port,
    });
    kdsController = new CoursePacedKitchenKdsController();
  });

  afterEach(async () => {
    await gmp3Server.stop();
  });

  // ===========================================================================
  // 1. TouchPosTerminalController: KDV, TAPDK Guard, Escrow, Split Tender, Folio
  // ===========================================================================

  describe('TouchPosTerminalController', () => {
    it('executes F12 / Alt+S fast waiter badge switch in < 200 ms SLA', async () => {
      posController.registerWaiter({
        badgeUid: 'BADGE_RFID_WAITER_07',
        employeeId: 'EMP_WAITER_07',
        name: 'Ahmet Yılmaz',
        pin: '4321',
      });

      const res = await posController.switchWaiterFast('BADGE_RFID_WAITER_07', '4321');
      expect(res.success).toBe(true);
      expect(res.employeeId).toBe('EMP_WAITER_07');
      expect(res.durationMs).toBeLessThan(200);

      const invalidPin = await posController.switchWaiterFast('BADGE_RFID_WAITER_07', '0000');
      expect(invalidPin.success).toBe(false);
    });

    it('enforces statutory KDV rates (1% staple, 10% food, 20% alcohol)', () => {
      // 1% Staple retail line
      const lineBread = posController.validatePluOrderLine(
        breadRetailPlu,
        2,
        adultGuestCustomer,
        licensedBarOutlet,
      );
      expect(lineBread.lineGross.amount.toString()).toBe('40');
      expect(lineBread.plu.kdvPercent).toBe(1);

      // 10% Food dining line
      const lineFood = posController.validatePluOrderLine(
        pideFoodPlu,
        1,
        adultGuestCustomer,
        licensedBarOutlet,
      );
      expect(lineFood.lineGross.amount.toString()).toBe('250');
      expect(lineFood.plu.kdvPercent).toBe(10);

      // 20% Alcoholic beverage line
      const lineAlcohol = posController.validatePluOrderLine(
        rakıAlcoholPlu,
        1,
        adultGuestCustomer,
        licensedBarOutlet,
      );
      expect(lineAlcohol.lineGross.amount.toString()).toBe('650');
      expect(lineAlcohol.plu.kdvPercent).toBe(20);
    });

    it('enforces TAPDK Minor Guard (rejects alcohol sale to guest under 18 years / 216 completed months)', () => {
      expect(() => {
        posController.validatePluOrderLine(
          rakıAlcoholPlu,
          1,
          minorGuestCustomer, // 16 yo / 194 months
          licensedBarOutlet,
        );
      }).toThrow('TAPDK_MINOR_ALCOHOL_FORBIDDEN');
    });

    it('enforces TAPDK Zone Restriction Guard (rejects alcohol sale in unlicensed or family/thermal zone)', () => {
      expect(() => {
        posController.validatePluOrderLine(
          rakıAlcoholPlu,
          1,
          adultGuestCustomer, // 34 yo adult
          unlicensedFamilyThermalOutlet, // Unlicensed thermal zone
        );
      }).toThrow('TAPDK_ZONE_RESTRICTION_FORBIDDEN');
    });

    it('executes split-tender GMP-3 fiscal receipt dispatch separating non-taxable TIP_LIABILITY', async () => {
      const lineFood = posController.validatePluOrderLine(
        pideFoodPlu,
        2, // 2 x 250 = 500 TRY
        adultGuestCustomer,
        licensedBarOutlet,
      );

      const tipAmount = Money.from('50.00', 'TRY'); // Non-taxable gratuity
      // Total = 500 + 50 = 550 TRY. Split into CASH (300) + CREDIT_CARD (250)
      const settlement = await posController.settleCheck({
        checkId: 'check_split_001',
        waiterEmployeeId: 'EMP_WAITER_07',
        outlet: licensedBarOutlet,
        customer: adultGuestCustomer,
        lines: [lineFood],
        tipLiabilityAmount: tipAmount,
        tenders: [
          { tenderType: 'CASH', amount: Money.from('300.00', 'TRY') },
          { tenderType: 'CREDIT_CARD', amount: Money.from('250.00', 'TRY') },
        ],
        isNetworkOnline: true,
      });

      expect(settlement.success).toBe(true);
      expect(settlement.settlementMode).toBe('ONLINE_GMP3');
      expect(settlement.totalTaxableGross.amount.toString()).toBe('500');
      expect(settlement.tipLiability.amount.toString()).toBe('50');
      expect(settlement.grandTotalPaid.amount.toString()).toBe('550');
      expect(settlement.fiscalReceipt).toBeDefined();
      expect(settlement.fiscalReceipt?.fiscalTotal.amount.toString()).toBe('550');
    });

    it('handles offline MIFARE DESFire EV3 wristband settlement with 250 TRY floor escrow fallback', async () => {
      const lineBread = posController.validatePluOrderLine(
        breadRetailPlu,
        5, // 5 x 20 = 100 TRY (< 250 TRY cap)
        adultGuestCustomer,
        licensedBarOutlet,
      );

      const masterKey = crypto
        .createHash('sha256')
        .update(TEST_ESCROW_SECRET)
        .digest();

      const nonce = 'abc12345';
      const expiresAtIso = new Date(Date.now() + 86400000).toISOString();
      const dataToSign = `DESFIRE_WRISTBAND_99|stay_narven_201|25000|TRY|${nonce}|${expiresAtIso}`;
      const signatureHex = crypto.createHmac('sha256', masterKey).update(dataToSign).digest('hex');

      const offlinePayload: SignedOfflineEscrowPayload = {
        wristbandUid: 'DESFIRE_WRISTBAND_99',
        stayId: 'stay_narven_201',
        offlinePocketCapKurus: '25000', // 250 TRY
        currency: 'TRY',
        nonce,
        expiresAtIso,
        signatureHex,
      };

      const res = await posController.settleCheck({
        checkId: 'check_offline_001',
        waiterEmployeeId: 'EMP_WAITER_07',
        outlet: licensedBarOutlet,
        customer: adultGuestCustomer,
        lines: [lineBread],
        tenders: [{ tenderType: 'WRISTBAND', amount: Money.from('100.00', 'TRY') }],
        isNetworkOnline: false, // LAN disconnected
        offlineEscrowPayload: offlinePayload,
      });

      expect(res.success).toBe(true);
      expect(res.settlementMode).toBe('OFFLINE_ESCROW_FALLBACK');
      expect(res.grandTotalPaid.amount.toString()).toBe('100');

      // Attempt exceeding 250 TRY offline floor escrow cap must fail
      const linePideExcess = posController.validatePluOrderLine(
        pideFoodPlu,
        2, // 2 x 250 = 500 TRY (> 250 TRY cap)
        adultGuestCustomer,
        licensedBarOutlet,
      );

      await expect(
        posController.settleCheck({
          checkId: 'check_offline_excess',
          waiterEmployeeId: 'EMP_WAITER_07',
          outlet: licensedBarOutlet,
          customer: adultGuestCustomer,
          lines: [linePideExcess],
          tenders: [{ tenderType: 'WRISTBAND', amount: Money.from('500.00', 'TRY') }],
          isNetworkOnline: false,
          offlineEscrowPayload: offlinePayload,
        }),
      ).rejects.toThrow('EXCEEDS_OFFLINE_ESCROW_CAP');
    });

    it('enforces 1 Window = 1 Seller VKN rule and computes 8-step hospitality waterfall on ROOM_CHARGE', async () => {
      const lineFood = posController.validatePluOrderLine(
        pideFoodPlu,
        1, // 250 TRY
        adultGuestCustomer,
        licensedBarOutlet,
      );

      // 1. Mismatched Seller VKN must be blocked!
      const mismatchedCustomer: PosCustomerContext = {
        ...adultGuestCustomer,
        assignedSellerVkn: 'VKN_HOA_DEVREMULK_02', // Different OpCo VKN!
      };

      await expect(
        posController.settleCheck({
          checkId: 'check_room_charge_mismatch',
          waiterEmployeeId: 'EMP_WAITER_07',
          outlet: licensedBarOutlet, // VKN_HOTEL_OPCO_01
          customer: mismatchedCustomer,
          lines: [lineFood],
          tenders: [{ tenderType: 'ROOM_CHARGE', amount: Money.from('250.00', 'TRY') }],
          isNetworkOnline: true,
        }),
      ).rejects.toThrow('1 WINDOW = 1 SELLER VKN RULE VIOLATION');

      // 2. Matching Seller VKN routes and computes 8-step tax waterfall
      const validSettlement = await posController.settleCheck({
        checkId: 'check_room_charge_valid',
        waiterEmployeeId: 'EMP_WAITER_07',
        outlet: licensedBarOutlet,
        customer: adultGuestCustomer,
        lines: [lineFood],
        tenders: [{ tenderType: 'ROOM_CHARGE', amount: Money.from('250.00', 'TRY') }],
        isNetworkOnline: true,
      });

      expect(validSettlement.success).toBe(true);
      expect(validSettlement.roomChargeWaterfall).toBeDefined();
      expect(validSettlement.roomChargeWaterfall?.step1BaseRate.amount.toString()).toBe('250');
      expect(validSettlement.roomChargeWaterfall?.step8GrossFolioTotal).toBeDefined();
    });
  });

  // ===========================================================================
  // 2. CoursePacedKitchenKdsController: KDS Lifecycle, T-451 SLA, Buffet GN Depletion
  // ===========================================================================

  describe('CoursePacedKitchenKdsController', () => {
    it('drives pos_kds_ticket_state transitions and records exact corridor timestamps', () => {
      const items: PosKdsTicketItem[] = [
        {
          checkLineId: 'line_pide_01',
          pluName: 'Kıymalı Narven Pidesi',
          quantity: 2,
          stationCode: 'KDS-OVEN-01',
          courseIndex: 1,
        },
      ];

      // 1. Create Held Ticket
      const ticket = kdsController.createTicket({
        checkId: 'chk_tbl_12',
        tableNumber: 'T-12',
        waiterEmployeeId: 'EMP_WAITER_07',
        items,
        autoFire: false,
      });

      expect(ticket.state).toBe('HOLD_COURSE');
      expect(ticket.firedAt).toBeUndefined();

      // 2. Fire Course
      const fired = kdsController.fireCourse(ticket.ticketId);
      expect(fired.state).toBe('FIRED_TO_STATION');
      expect(fired.firedAt).toBeDefined();

      // 3. Start Prep
      const inPrep = kdsController.startPrep(ticket.ticketId);
      expect(inPrep.state).toBe('PREP_IN_PROGRESS');
      expect(inPrep.prepStartedAt).toBeDefined();

      // 4. Bump to Expo Ready
      const expo = kdsController.bumpToExpoReady(ticket.ticketId, 'EMP_CHEF_EXPO_01');
      expect(expo.state).toBe('EXPO_READY');
      expect(expo.expoReadyAt).toBeDefined();
      expect(expo.expoAcknowledgedBy).toBe('EMP_CHEF_EXPO_01');

      // 5. Table Delivered
      const delivered = kdsController.markTableDelivered(ticket.ticketId);
      expect(delivered.state).toBe('TABLE_DELIVERED');
      expect(delivered.tableDeliveredAt).toBeDefined();
    });

    it('computes T-451 Cycle-Time Corridor SLA Analytics excluding experiments and reconstructed backfills', () => {
      const now = Date.now();

      // Generate 10 standard production tickets with known cycle times (e.g., 300s, 360s, 420s...)
      const baseDurationsSec = [300, 360, 400, 420, 480, 500, 540, 600, 660, 720];

      baseDurationsSec.forEach((dur, i) => {
        const t = kdsController.createTicket({
          checkId: `chk_std_${i}`,
          tableNumber: `T-${i}`,
          waiterEmployeeId: 'EMP_01',
          items: [],
          autoFire: true,
          isExperiment: false,
          isReconstructed: false,
        });
        t.firedAt = new Date(now);
        t.tableDeliveredAt = new Date(now + dur * 1000);
      });

      // Add 1 experiment ticket (extreme duration 120s)
      const expTicket = kdsController.createTicket({
        checkId: 'chk_exp_01',
        tableNumber: 'T-EXP',
        waiterEmployeeId: 'EMP_01',
        items: [],
        autoFire: true,
        isExperiment: true,
      });
      expTicket.firedAt = new Date(now);
      expTicket.tableDeliveredAt = new Date(now + 120 * 1000);

      // Add 1 reconstructed backfill ticket (extreme duration 1800s)
      const reconTicket = kdsController.createTicket({
        checkId: 'chk_recon_01',
        tableNumber: 'T-RECON',
        waiterEmployeeId: 'EMP_01',
        items: [],
        autoFire: true,
        isReconstructed: true,
      });
      reconTicket.firedAt = new Date(now);
      reconTicket.tableDeliveredAt = new Date(now + 1800 * 1000);

      // Compute standard T-451 corridor metrics
      const corridor = kdsController.computeT451CorridorMetrics({
        includeExperiments: false,
        includeReconstructed: false,
      });

      expect(corridor.observationCount).toBe(10); // Excluded experiment & reconstructed
      expect(corridor.best).toBe(300);
      expect(corridor.worst).toBe(720);
      expect(corridor.corridorWidthMaxMin).toBe(420); // 720 - 300
      expect(corridor.interdecileWidthP90P10).toBe(300); // 660 - 360
      expect(corridor.mean).toBe(498);
    });

    it('monitors Open-Buffet turnstile covers vs. GN pan depletion and issues M03 shallow GN 1/2 switch recommendation', () => {
      // Register deep GN 1/1 buffet chafing pans
      kdsController.registerBuffetPan({
        panId: 'PAN_GN_SCRAMBLED_EGGS_01',
        foodItemName: 'Menemen / Scrambled Eggs',
        panStandardType: 'GN_1_1_DEEP',
        tareWeightKg: 1.84,
        currentNetWeightKg: 8.5,
        initialIssuedWeightKg: 10.0,
        replenishmentThresholdKg: 2.0,
      });

      kdsController.registerBuffetPan({
        panId: 'PAN_GN_ROAST_BEEF_02',
        foodItemName: 'Dana Rosto / Roast Beef',
        panStandardType: 'GN_1_1_DEEP',
        tareWeightKg: 1.84,
        currentNetWeightKg: 9.0,
        initialIssuedWeightKg: 12.0,
        replenishmentThresholdKg: 2.5,
      });

      // Track turnstile covers entering main restaurant
      expect(kdsController.recordTurnstileCoverIncrement(50)).toBe(50);
      expect(kdsController.recordTurnstileCoverIncrement(75)).toBe(125);
      expect(kdsController.getTurnstileCumulativeCovers()).toBe(125);

      // Mid-service: 90 minutes remaining in service -> No M03 switch recommendation yet
      const earlyRecs = kdsController.evaluateM03PanSwitchRecommendations(90);
      expect(earlyRecs.length).toBe(0);

      // Final 45 minutes of meal service: 35 minutes remaining -> M03 triggers GN 1/2 shallow switch
      const finalRecs = kdsController.evaluateM03PanSwitchRecommendations(35);
      expect(finalRecs.length).toBe(2);
      expect(finalRecs[0]?.modelId).toBe('M03');
      expect(finalRecs[0]?.actionType).toBe('SWITCH_TO_SHALLOW_GN_1_2');
      expect(finalRecs[0]?.recommendedPanType).toBe('GN_1_2_SHALLOW');
      expect(finalRecs[0]?.estimatedWasteReductionPct).toBe('11%–16%');
      expect(finalRecs[0]?.reason).toContain('Switching from deep GN 1/1 to shallow GN 1/2');
    });
  });
});
