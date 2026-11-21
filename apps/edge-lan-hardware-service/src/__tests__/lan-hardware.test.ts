import { describe, it, expect, beforeEach } from 'vitest';
import net from 'node:net';
import {
  PatroniFailoverCoordinator,
  Gmp3FiscalDispatcher,
  TurnstileController,
  EscPosPrinterRouter,
  AnprGateMatcher,
  computeCrc16Ccitt,
  encodeGmp3BinaryTlvFrame,
  encodePc857TurkishBuffer,
  startEdgeLanHardwareDaemon,
} from '../index.js';
import { Money } from '@panoptesh/kernel';

describe('apps/edge-lan-hardware-service (VLAN 10 Active/Active LAN Daemon on VIP 10.10.0.10)', () => {
  // ==========================================================================
  // 1. Patroni VIP Failover Coordinator
  // ==========================================================================
  describe('PatroniFailoverCoordinator', () => {
    let coordinator: PatroniFailoverCoordinator;

    beforeEach(() => {
      coordinator = new PatroniFailoverCoordinator('NODE_A');
      coordinator.registerDeviceSocket('TURNSTILE_01', 'GX-04', '10.10.20.101');
      coordinator.registerDeviceSocket('OKC_01', 'GMP-3', '10.10.20.102');
      coordinator.registerDeviceSocket('PRINTER_01', 'ESC-POS', '10.10.20.103');
    });

    it('initializes with VIP 10.10.0.10 on Node A and retains active sockets', () => {
      expect(coordinator.vip).toBe('10.10.0.10');
      expect(coordinator.getPrimaryNode()).toBe('NODE_A');
      expect(coordinator.getStandbyNode()).toBe('NODE_B');
      expect(coordinator.getRegisteredDeviceCount()).toBe(3);
    });

    it('executes zero-re-pair VIP failover from Node A to Node B in < 3,000 ms', async () => {
      const res = await coordinator.handlePatroniVipFailover('NODE_B', 'Node A Scheduled Maintenance');

      expect(res.success).toBe(true);
      expect(res.previousPrimary).toBe('NODE_A');
      expect(res.newPrimary).toBe('NODE_B');
      expect(res.vip).toBe('10.10.0.10');
      expect(res.durationMs).toBeLessThan(3000);
      expect(res.zeroRePairHandoff).toBe(true);
      expect(res.activeSocketsRetained).toBe(3);
      expect(coordinator.getPrimaryNode()).toBe('NODE_B');
      expect(coordinator.getStandbyNode()).toBe('NODE_A');
    });

    it('returns a no-op result when target node is already primary', async () => {
      const res = await coordinator.handlePatroniVipFailover('NODE_A', 'Redundant trigger');
      expect(res.success).toBe(true);
      expect(res.durationMs).toBe(0);
      expect(res.newPrimary).toBe('NODE_A');
    });
  });

  // ==========================================================================
  // 2. Networked TCP/IP GMP-3 YN ÖKC Fiscal Dispatcher
  // ==========================================================================
  describe('Gmp3FiscalDispatcher', () => {
    let dispatcher: Gmp3FiscalDispatcher;

    beforeEach(() => {
      dispatcher = new Gmp3FiscalDispatcher();
      dispatcher.registerTerminal('OKC_FRONT_DESK_01', '10.10.20.50', 4444);
    });

    it('dispatches fiscal receipt and calculates exact line totals and KDV via Money', async () => {
      const receipt = await dispatcher.dispatchFiscalReceipt({
        terminalId: 'OKC_FRONT_DESK_01',
        cashierId: 'STAFF_007',
        receiptNumber: 1,
        items: [
          {
            departmentCode: 2,
            name: 'Oda Kahvaltı Paketi',
            unitAmount: Money.from('1500.00', 'TRY'),
            unitQty: 1,
            kdvPercent: 10,
          },
          {
            departmentCode: 3,
            name: 'Spa Masaj Hizmeti',
            unitAmount: Money.from('2000.00', 'TRY'),
            unitQty: 1,
            kdvPercent: 20,
          },
        ],
        tenders: [
          { tenderType: 'CREDIT_CARD', amount: Money.from('3500.00', 'TRY') },
        ],
      });

      expect(receipt.success).toBe(true);
      expect(receipt.fiscalTotal.amount.toString()).toBe('3500');
      expect(receipt.kdvTotal.amount.greaterThan(0)).toBe(true);
      expect(receipt.fiscalSlipUid).toContain('GMP3-TR-0001-000001');
      expect(receipt.qrCodeData).toContain('gib.gov.tr/okc/qr');
    });

    it('rejects receipt if tender total does not equal fiscal total', async () => {
      await expect(
        dispatcher.dispatchFiscalReceipt({
          terminalId: 'OKC_FRONT_DESK_01',
          cashierId: 'STAFF_007',
          receiptNumber: 2,
          items: [
            {
              departmentCode: 2,
              name: 'Minibar Su',
              unitAmount: Money.from('50.00', 'TRY'),
              unitQty: 1,
              kdvPercent: 10,
            },
          ],
          tenders: [
            { tenderType: 'CASH', amount: Money.from('40.00', 'TRY') }, // Mismatch: 40 != 50
          ],
        }),
      ).rejects.toThrow(/Tender sum/);
    });

    it('rejects when terminal is OFFLINE or PAPER_OUT', async () => {
      dispatcher.setTerminalPaperStatus('OKC_FRONT_DESK_01', 'OUT');

      await expect(
        dispatcher.dispatchFiscalReceipt({
          terminalId: 'OKC_FRONT_DESK_01',
          cashierId: 'STAFF_007',
          receiptNumber: 3,
          items: [
            {
              departmentCode: 2,
              name: 'Room Charge',
              unitAmount: Money.from('100.00', 'TRY'),
              unitQty: 1,
              kdvPercent: 10,
            },
          ],
          tenders: [{ tenderType: 'ROOM_FOLIO_CARI', amount: Money.from('100.00', 'TRY') }],
        }),
      ).rejects.toThrow(/PAPER_OUT/);
    });

    it('triggers daily Z-report and clears accumulator', async () => {
      // First, dispatch a receipt
      await dispatcher.dispatchFiscalReceipt({
        terminalId: 'OKC_FRONT_DESK_01',
        cashierId: 'STAFF_007',
        receiptNumber: 1,
        items: [
          {
            departmentCode: 2,
            name: 'Öğle Yemeği',
            unitAmount: Money.from('600.00', 'TRY'),
            unitQty: 1,
            kdvPercent: 10,
          },
        ],
        tenders: [{ tenderType: 'CREDIT_CARD', amount: Money.from('600.00', 'TRY') }],
      });

      const zRes = await dispatcher.triggerDailyZReport('OKC_FRONT_DESK_01');
      expect(zRes.success).toBe(true);
      expect(zRes.zNumber).toBe(1);
      expect(zRes.receiptCount).toBe(1);
      expect(zRes.totalGrossRevenue.amount.toString()).toBe('600');
      expect(zRes.clearedFromAccumulator).toBe(true);
    });
  });

  // ==========================================================================
  // 3. Online Thermal/Pool Turnstile Controller (GX-04)
  // ==========================================================================
  describe('TurnstileController', () => {
    let controller: TurnstileController;

    beforeEach(() => {
      controller = new TurnstileController();
    });

    it('enforces gender-transition drain sweep when switching between Women and Men schedule', () => {
      // Current schedule for HAMMAM_SHARED is WOMEN_ONLY
      const switchRes = controller.setSchedule('HAMMAM_SHARED', 'MEN_ONLY');
      expect(switchRes.requiresSweep).toBe(true);
      expect(switchRes.schedule).toBe('TRANSITION_SWEEP');

      // Card tap for female guest during transition sweep must be DENIED entry
      const tapRes = controller.evaluateCardTap('HAMMAM_T01', 'HAMMAM_SHARED', {
        cardUid: 'CARD_123',
        stayId: 'STAY_123',
        guestGender: 'FEMALE',
        guestName: 'Ayşe Yılmaz',
        allowedZones: ['HAMMAM_SHARED'],
        doorActivationState: 'ACTIVE',
        roomNumber: 'B-204',
      });
      expect(tapRes.decision).toBe('DENY');
      expect(tapRes.reason).toContain('TRANSITION_SWEEP');

      // Egress during transition sweep is ALLOWED
      const exitRes = controller.evaluateCardTap(
        'HAMMAM_T01',
        'HAMMAM_SHARED',
        {
          cardUid: 'CARD_123',
          stayId: 'STAY_123',
          guestGender: 'FEMALE',
          guestName: 'Ayşe Yılmaz',
          allowedZones: ['HAMMAM_SHARED'],
          doorActivationState: 'ACTIVE',
          roomNumber: 'B-204',
        },
        true,
      );
      expect(exitRes.decision).toBe('ALLOW');

      // Supervisor signs off on facility cleared
      controller.completeTransitionSweep({
        zoneId: 'HAMMAM_SHARED',
        supervisorStaffId: 'SUP_001',
        facilityCleared: true,
        inspectionNotes: 'Hammam visual inspection complete, all guests cleared.',
        targetSchedule: 'MEN_ONLY',
      });

      expect(controller.getZoneSchedule('HAMMAM_SHARED')).toBe('MEN_ONLY');

      // Male guest can now enter
      const maleTap = controller.evaluateCardTap('HAMMAM_T01', 'HAMMAM_SHARED', {
        cardUid: 'CARD_456',
        stayId: 'STAY_456',
        guestGender: 'MALE',
        guestName: 'Mehmet Kaya',
        allowedZones: ['HAMMAM_SHARED'],
        doorActivationState: 'ACTIVE',
        roomNumber: 'B-205',
      });
      expect(maleTap.decision).toBe('ALLOW');
    });

    it('triggers Fire Alarm Fail-Open override in < 50 ms and permits uninhibited egress', () => {
      const { failOpenActive, latencyMs } = controller.triggerFireAlarmFailOpen('FIRE_ZONE_4');
      expect(failOpenActive).toBe(true);
      expect(latencyMs).toBeLessThan(50);

      const tapRes = controller.evaluateCardTap('TURNSTILE_01', 'THERMAL_MAIN', {
        cardUid: 'CARD_UNKNOWN',
        stayId: 'UNKNOWN',
        guestGender: 'UNSPECIFIED',
        guestName: 'Unknown',
        allowedZones: [],
        doorActivationState: 'ACTIVE',
        roomNumber: 'NONE',
      });

      expect(tapRes.decision).toBe('ALLOW');
      expect(tapRes.reason).toContain('FIRE_ALARM_FAIL_OPEN');
    });

    it('handles PMS-07 Queue Room auto-activation write-back when room is ready', () => {
      controller.setRoomReady('B-302', true);

      const tapRes = controller.evaluateCardTap('TURNSTILE_MAIN', 'THERMAL_MAIN', {
        cardUid: 'CARD_EARLY_CHECKIN',
        stayId: 'STAY_999',
        guestGender: 'FEMALE',
        guestName: 'Fatma Demir',
        allowedZones: ['THERMAL_MAIN'],
        doorActivationState: 'HELD_UNTIL_ROOM_READY',
        roomNumber: 'B-302',
      });

      expect(tapRes.decision).toBe('ALLOW');
      expect(tapRes.kaleSectorWriteBack).toBeDefined();
      expect(tapRes.kaleSectorWriteBack?.updatedState).toBe('ACTIVE');
      expect(tapRes.kaleSectorWriteBack?.roomNumber).toBe('B-302');
    });
  });

  // ==========================================================================
  // 4. Network ESC/POS Thermal Kitchen Printer Router
  // ==========================================================================
  describe('EscPosPrinterRouter', () => {
    let router: EscPosPrinterRouter;

    beforeEach(() => {
      router = new EscPosPrinterRouter();
      router.registerPrinter({
        printerId: 'PRINTER_HOT_01',
        ip: '10.10.20.81',
        port: 9100,
        backupPrinterId: 'PRINTER_HOT_02',
        status: 'ONLINE',
      });
      router.registerPrinter({
        printerId: 'PRINTER_HOT_02',
        ip: '10.10.20.82',
        port: 9100,
        backupPrinterId: 'PRINTER_COLD_01',
        status: 'ONLINE',
      });
      router.setCategoryPrimary('HOT_KITCHEN', 'PRINTER_HOT_01');
    });

    it('routes ticket to primary printer when healthy', () => {
      const res = router.routeTicket({
        ticketId: 'TCK_001',
        orderNumber: 'A104',
        tableOrRoom: 'Table 14',
        serverName: 'Ali',
        category: 'HOT_KITCHEN',
        items: [{ name: 'Bolu Köftesi', qty: 2, notes: 'Az pişmiş' }],
        timestampUtc: new Date().toISOString(),
      });

      expect(res.printed).toBe(true);
      expect(res.targetPrinterId).toBe('PRINTER_HOT_01');
      expect(res.isFailover).toBe(false);
      expect(res.rerouteBannerAppended).toBe(false);
      expect(res.escPosBuffer.length).toBeGreaterThan(0);
    });

    it('automatically fails over to backup printer on PAPER_OUT with warning banner and buzzer', () => {
      router.setPrinterStatus('PRINTER_HOT_01', 'PAPER_OUT');

      const res = router.routeTicket({
        ticketId: 'TCK_002',
        orderNumber: 'A105',
        tableOrRoom: 'Table 15',
        serverName: 'Can',
        category: 'HOT_KITCHEN',
        items: [{ name: 'Kuzu Pirzola', qty: 1 }],
        timestampUtc: new Date().toISOString(),
      });

      expect(res.printed).toBe(true);
      expect(res.targetPrinterId).toBe('PRINTER_HOT_02');
      expect(res.isFailover).toBe(true);
      expect(res.rerouteBannerAppended).toBe(true);

      const bufferText = res.escPosBuffer.toString('utf-8');
      expect(bufferText).toContain('REROUTED FROM [PRINTER_HOT_01]: PAPER_OUT');
    });
  });

  // ==========================================================================
  // 5. Main Gate ANPR License Plate Matcher (SEC-03)
  // ==========================================================================
  describe('AnprGateMatcher', () => {
    let matcher: AnprGateMatcher;

    beforeEach(() => {
      matcher = new AnprGateMatcher();
      matcher.registerExpectedArrival({
        plate: '34 ABC 123',
        guestName: 'Ahmet Yılmaz',
        stayId: 'STAY_ARR_1',
        expectedDate: '2026-11-12',
        isVip: false,
      });
      matcher.registerExpectedArrival({
        plate: '06 VIP 99',
        guestName: 'Mustafa Bey (Board Member)',
        stayId: 'STAY_VIP_1',
        expectedDate: '2026-11-12',
        isVip: true,
      });
      matcher.registerInHouseGuest({
        plate: '14 BOLU 01',
        guestName: 'Kemal Ak',
        stayId: 'STAY_IN_1',
        roomNumber: 'A-102',
        isVip: false,
      });
      matcher.registerBlacklist({
        plate: '35 BANNED 99',
        reason: 'Barred ex-employee; court restraining order active',
        enteredBy: 'SECURITY_DIRECTOR',
      });
    });

    it('normalizes plate characters correctly (Turkish characters, spaces, dashes)', () => {
      expect(AnprGateMatcher.normalizePlate('34-abc-123')).toBe('34ABC123');
      expect(AnprGateMatcher.normalizePlate('06_vip_99')).toBe('06VIP99');
      expect(AnprGateMatcher.normalizePlate('14 bolu 01')).toBe('14BOLU01');
    });

    it('matches expected arrival and triggers barrier open', () => {
      const res = matcher.processPlateRead('34-ABC-123');
      expect(res.category).toBe('EXPECTED_ARRIVAL');
      expect(res.action).toBe('OPEN_BARRIER_WELCOME_GUEST');
      expect(res.barrierTriggered).toBe(true);
      expect(res.guestName).toBe('Ahmet Yılmaz');
    });

    it('matches VIP arrival and opens barrier with GM notification alert', () => {
      const res = matcher.processPlateRead('06-vip-99');
      expect(res.category).toBe('VIP');
      expect(res.action).toBe('OPEN_BARRIER_NOTIFY_GM');
      expect(res.barrierTriggered).toBe(true);
      expect(res.alertSummary).toContain('VIP ARRIVAL DETECTED');
    });

    it('matches in-house vehicle and opens barrier', () => {
      const res = matcher.processPlateRead('14 BOLU 01');
      expect(res.category).toBe('IN_HOUSE_GUEST');
      expect(res.action).toBe('OPEN_BARRIER_IN_HOUSE');
      expect(res.barrierTriggered).toBe(true);
      expect(res.roomNumber).toBe('A-102');
    });

    it('identifies blacklisted vehicle: locks barrier and sounds security alarm', () => {
      const res = matcher.processPlateRead('35 banned 99');
      expect(res.category).toBe('BLACKLISTED');
      expect(res.action).toBe('HOLD_BARRIER_ALERT_SECURITY');
      expect(res.barrierTriggered).toBe(false);
      expect(res.securityAlarmTriggered).toBe(true);
      expect(res.blacklistReason).toContain('Barred ex-employee');
    });

    it('holds barrier for unknown visitor for manual guard registration', () => {
      const res = matcher.processPlateRead('07 UNKNOWN 44');
      expect(res.category).toBe('UNKNOWN_VISITOR');
      expect(res.action).toBe('HOLD_BARRIER_MANUAL_REGISTRATION');
      expect(res.barrierTriggered).toBe(false);
      expect(res.securityAlarmTriggered).toBe(false);
    });
  });

  // ==========================================================================
  // 6. Real GMP-3 Binary TLV + CRC-16/CCITT & Live TCP :9100 + HTTP Daemon
  // ==========================================================================
  describe('GMP-3 Binary TLV + CRC-16/CCITT & Live TCP :9100 + HTTP Daemon', () => {
    it('encodes binary STX + TLV + ETX + CRC-16/CCITT (0x1021) frame accurately', () => {
      const frame = encodeGmp3BinaryTlvFrame({
        terminalId: 'OKC_FRONT_DESK_01',
        sequenceNo: 42,
        matrahKurus: 100000n,
        kdvKurus: 10000n,
        tipKurus: 5000n,
      });

      expect(frame.stxByte).toBe(0x02);
      expect(frame.etxByte).toBe(0x03);
      expect(frame.frameHex.startsWith('02df01')).toBe(true);
      expect(frame.crc16Hex.length).toBe(4);

      const fullBuf = Buffer.from(frame.frameHex, 'hex');
      expect(fullBuf[0]).toBe(0x02);
      expect(fullBuf[fullBuf.length - 3]).toBe(0x03);

      const bodyWithoutCrc = fullBuf.subarray(0, fullBuf.length - 2);
      const expectedCrc = computeCrc16Ccitt(bodyWithoutCrc);
      expect(fullBuf.readUInt16BE(fullBuf.length - 2)).toBe(expectedCrc);
    });

    it('runs startEdgeLanHardwareDaemon with live HTTP /api/gmp3/pair-and-print and TCP :9100 ESC/POS spooling', async () => {
      const daemon = await startEdgeLanHardwareDaemon();
      try {
        // 1. Health check
        const healthRes = await fetch(`${daemon.httpUrl}/healthz`);
        expect(healthRes.status).toBe(200);
        const healthJson = (await healthRes.json()) as { status: string; tcpPrinterPort: number };
        expect(healthJson.status).toBe('ok');
        expect(healthJson.tcpPrinterPort).toBe(daemon.tcpPort);

        // 2. HTTP /api/gmp3/pair-and-print with binary TLV + CRC-16 verification
        const gmpRes = await fetch(`${daemon.httpUrl}/api/gmp3/pair-and-print`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            terminalId: 'OKC_FRONT_DESK_01',
            cashierId: 'STAFF_01',
            receiptNumber: 1,
            items: [
              {
                departmentCode: 2,
                name: 'Termal Konaklama',
                unitAmount: '2200.00',
                unitQty: 1,
                kdvPercent: 10,
              },
            ],
          }),
        });
        expect(gmpRes.status).toBe(200);
        const gmpJson = (await gmpRes.json()) as {
          success: boolean;
          tlvBinaryFrameHex: string;
          crc16CcittHex: string;
        };
        expect(gmpJson.success).toBe(true);
        expect(gmpJson.tlvBinaryFrameHex.startsWith('02df01')).toBe(true);
        expect(gmpJson.tlvBinaryFrameHex.endsWith(gmpJson.crc16CcittHex)).toBe(true);

        // 3. HTTP /api/escpos/spool-tcp + direct TCP socket write to :9100 simulator
        const spoolRes = await fetch(`${daemon.httpUrl}/api/escpos/spool-tcp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderNumber: 'K901',
            tableOrRoom: 'Oda B-204',
            serverName: 'Çağrı Şahin',
          }),
        });
        expect(spoolRes.status).toBe(200);
        const spoolJson = (await spoolRes.json()) as {
          spooled: boolean;
          escPosHex: string;
          spooledJobCount: number;
        };
        expect(spoolJson.spooled).toBe(true);
        expect(spoolJson.escPosHex).toContain('1d5600'); // GS V 0 cut command
        expect(spoolJson.spooledJobCount).toBe(1);

        // Also test EscPosPrinterRouter.routeTicket(..., { spoolToTcpPort }) direct TCP spooling
        const routedTcpRes = daemon.escPosRouter.routeTicket(
          {
            ticketId: 'TCK_TCP_9100',
            orderNumber: 'K902',
            tableOrRoom: 'Oda B-205',
            serverName: 'Ayşe Şen',
            category: 'HOT_KITCHEN',
            items: [{ name: 'Adana Kebap', qty: 1 }],
            timestampUtc: new Date().toISOString(),
          },
          { spoolToTcpPort: true },
        );
        expect(routedTcpRes.spooledToTcp).toBe(true);
        expect(routedTcpRes.targetPort).toBe(daemon.tcpPort);
        await routedTcpRes.tcpSpoolPromise;

        // Also test raw TCP socket client directly against daemon.tcpPort
        await new Promise<void>((resolve, reject) => {
          const client = net.createConnection({ host: '127.0.0.1', port: daemon.tcpPort }, () => {
            client.end(
              Buffer.concat([
                Buffer.from([0x1b, 0x40]),
                encodePc857TurkishBuffer('Çay & Şeker\n'),
                Buffer.from([0x1d, 0x56, 0x00]),
              ]),
            );
          });
          client.on('close', () => resolve());
          client.on('error', reject);
        });

        // Wait briefly for server socket 'end' handler
        await new Promise((r) => setTimeout(r, 25));
        const jobs = daemon.getSpooledJobs();
        expect(jobs.length).toBe(3);
        expect(jobs[1]?.decodedPc857Text).toContain('ORDER #K902');
        expect(jobs[2]?.decodedPc857Text).toContain('Çay & Şeker');
        expect(jobs[2]?.hasCutCommand).toBe(true);
      } finally {
        await daemon.stop();
      }
    });
  });
});
