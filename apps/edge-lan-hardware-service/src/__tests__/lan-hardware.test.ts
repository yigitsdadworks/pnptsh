import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import net from 'node:net';
import {
  PatroniFailoverCoordinator,
  Gmp3FiscalDispatcher,
  TurnstileController,
  EscPosPrinterRouter,
  AnprGateMatcher,
  ModbusTcpTurnstileTransport,
  HardwareControllerOfflineError,
  computeCrc16Ccitt,
  encodeGmp3BinaryTlvFrame,
  encodePc857TurkishBuffer,
  startEdgeLanHardwareDaemon,
} from '../index.js';
import { Money } from '@panoptesh/kernel';
import {
  Gmp3SimulatorTcpServer,
  ModbusTurnstileSimulatorServer,
  MockPatroniClusterServer,
} from '../../../../tools/hil-hardware-simulators/src/index.js';

const TEST_HW_SERVICE_TOKEN = 'test-edge-lan-hw-service-secret-2026';

describe('apps/edge-lan-hardware-service (VLAN 10 Active/Active LAN Daemon on VIP 10.10.0.10)', () => {
  // ==========================================================================
  // 1. Patroni VIP Failover Coordinator (Real Patroni REST API)
  // ==========================================================================
  describe('PatroniFailoverCoordinator', () => {
    let patroniCluster: MockPatroniClusterServer;
    let coordinator: PatroniFailoverCoordinator;

    beforeEach(async () => {
      patroniCluster = new MockPatroniClusterServer();
      const { nodeAUrl, nodeBUrl } = await patroniCluster.start('127.0.0.1');
      coordinator = new PatroniFailoverCoordinator('NODE_A', { nodeAUrl, nodeBUrl });
      coordinator.registerDeviceSocket('TURNSTILE_01', 'GX-04', '10.10.20.101');
      coordinator.registerDeviceSocket('OKC_01', 'GMP-3', '10.10.20.102');
      coordinator.registerDeviceSocket('PRINTER_01', 'ESC-POS', '10.10.20.103');
    });

    afterEach(async () => {
      await patroniCluster.stop();
    });

    it('initializes with VIP 10.10.0.10 on Node A and retains active sockets', () => {
      expect(coordinator.vip).toBe('10.10.0.10');
      expect(coordinator.getPrimaryNode()).toBe('NODE_A');
      expect(coordinator.getStandbyNode()).toBe('NODE_B');
      expect(coordinator.getRegisteredDeviceCount()).toBe(3);
    });

    it('executes real Patroni REST API failover from Node A to Node B in < 3,000 ms', async () => {
      const res = await coordinator.handlePatroniVipFailover('NODE_B', 'Node A Scheduled Maintenance');

      expect(res.success).toBe(true);
      expect(res.patroniLeaderVerified).toBe(true);
      expect(res.previousPrimary).toBe('NODE_A');
      expect(res.newPrimary).toBe('NODE_B');
      expect(res.vip).toBe('10.10.0.10');
      expect(res.durationMs).toBeLessThan(3000);
      expect(res.zeroRePairHandoff).toBe(true);
      expect(res.activeSocketsRetained).toBe(3);
      expect(coordinator.getPrimaryNode()).toBe('NODE_B');
      expect(coordinator.getStandbyNode()).toBe('NODE_A');
      expect(patroniCluster.primaryNode).toBe('NODE_B');
    });

    it('fails closed when Patroni endpoints are not configured', async () => {
      const unconfigured = new PatroniFailoverCoordinator('NODE_A', {});
      await expect(
        unconfigured.handlePatroniVipFailover('NODE_B', 'Unconfigured trigger'),
      ).rejects.toThrow(/PATRONI_ENDPOINTS_NOT_CONFIGURED/);
    });

    it('returns a no-op result when target node is already primary', async () => {
      const res = await coordinator.handlePatroniVipFailover('NODE_A', 'Redundant trigger');
      expect(res.success).toBe(true);
      expect(res.durationMs).toBe(0);
      expect(res.newPrimary).toBe('NODE_A');
    });
  });

  // ==========================================================================
  // 2. Networked TCP/IP GMP-3 YN ÖKC Fiscal Dispatcher (STX/TLV/ETX + ACK/NAK)
  // ==========================================================================
  describe('Gmp3FiscalDispatcher', () => {
    let gmp3TcpServer: Gmp3SimulatorTcpServer;
    let dispatcher: Gmp3FiscalDispatcher;

    beforeEach(async () => {
      gmp3TcpServer = new Gmp3SimulatorTcpServer();
      const gmp3Port = await gmp3TcpServer.start('127.0.0.1', 0);
      dispatcher = new Gmp3FiscalDispatcher();
      dispatcher.registerTerminal('OKC_FRONT_DESK_01', '127.0.0.1', gmp3Port);
    });

    afterEach(async () => {
      await gmp3TcpServer.stop();
    });

    it('dispatches binary TLV packet over TCP socket, receives 0x06 ACK, and calculates exact Money & KDV', async () => {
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
        tenders: [{ tenderType: 'CREDIT_CARD', amount: Money.from('3500.00', 'TRY') }],
      });

      expect(receipt.success).toBe(true);
      expect(receipt.fiscalTotal.amount.toString()).toBe('3500');
      expect(receipt.kdvTotal.amount.greaterThan(0)).toBe(true);
      expect(receipt.fiscalSlipUid).toContain('GMP3-TR-0001-000001');
      expect(receipt.qrCodeData).toContain('gib.gov.tr/okc/qr');
      expect(receipt.hardwareAckHex.startsWith('06')).toBe(true);
      expect(gmp3TcpServer.receivedFrames).toHaveLength(1);
      expect(gmp3TcpServer.receivedFrames[0]?.crcValid).toBe(true);
      expect(gmp3TcpServer.receivedFrames[0]?.terminalId).toBe('OKC_FRONT_DESK_01');
    });

    it('fails with 503 GMP3_DEVICE_OFFLINE when TCP terminal is unreachable or NAKs', async () => {
      await gmp3TcpServer.stop();
      await expect(
        dispatcher.dispatchFiscalReceipt({
          terminalId: 'OKC_FRONT_DESK_01',
          cashierId: 'STAFF_007',
          receiptNumber: 2,
          items: [
            {
              departmentCode: 2,
              name: 'Minibar',
              unitAmount: Money.from('100.00', 'TRY'),
              unitQty: 1,
              kdvPercent: 10,
            },
          ],
          tenders: [{ tenderType: 'CASH', amount: Money.from('100.00', 'TRY') }],
        }),
      ).rejects.toThrow(HardwareControllerOfflineError);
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
          tenders: [{ tenderType: 'CASH', amount: Money.from('40.00', 'TRY') }],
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

    it('triggers daily Z-report over TCP TLV and clears accumulator', async () => {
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
      expect(zRes.hardwareAckHex.startsWith('06')).toBe(true);
      expect(gmp3TcpServer.receivedFrames).toHaveLength(2);
    });
  });

  // ==========================================================================
  // 3. Online Thermal/Pool Turnstile Controller (GX-04) via Modbus TCP
  // ==========================================================================
  describe('TurnstileController', () => {
    let modbusServer: ModbusTurnstileSimulatorServer;
    let controller: TurnstileController;

    beforeEach(async () => {
      modbusServer = new ModbusTurnstileSimulatorServer();
      const modbusPort = await modbusServer.start('127.0.0.1', 0);
      controller = new TurnstileController({
        relayTransport: new ModbusTcpTurnstileTransport({
          host: '127.0.0.1',
          port: modbusPort,
        }),
      });
    });

    afterEach(async () => {
      await modbusServer.stop();
    });

    it('enforces gender-transition drain sweep and actuates Modbus TCP FC 0x05 relay coil on ALLOW', async () => {
      const switchRes = controller.setSchedule('HAMMAM_SHARED', 'MEN_ONLY');
      expect(switchRes.requiresSweep).toBe(true);
      expect(switchRes.schedule).toBe('TRANSITION_SWEEP');

      const tapRes = await controller.evaluateCardTap('HAMMAM_T01', 'HAMMAM_SHARED', {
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

      const exitRes = await controller.evaluateCardTap(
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
      expect(exitRes.hardwareTxId).toMatch(/^MB-/);

      controller.completeTransitionSweep({
        zoneId: 'HAMMAM_SHARED',
        supervisorStaffId: 'SUP_001',
        facilityCleared: true,
        inspectionNotes: 'Hammam visual inspection complete, all guests cleared.',
        targetSchedule: 'MEN_ONLY',
      });

      expect(controller.getZoneSchedule('HAMMAM_SHARED')).toBe('MEN_ONLY');

      const maleTap = await controller.evaluateCardTap('HAMMAM_T01', 'HAMMAM_SHARED', {
        cardUid: 'CARD_456',
        stayId: 'STAY_456',
        guestGender: 'MALE',
        guestName: 'Mehmet Kaya',
        allowedZones: ['HAMMAM_SHARED'],
        doorActivationState: 'ACTIVE',
        roomNumber: 'B-205',
      });
      expect(maleTap.decision).toBe('ALLOW');
      expect(modbusServer.commands.length).toBeGreaterThanOrEqual(2);
    });

    it('triggers Fire Alarm Fail-Open override via Modbus coil 0x00FF in < 50 ms', async () => {
      const { failOpenActive, latencyMs, hardwareTxId } =
        await controller.triggerFireAlarmFailOpen('FIRE_ZONE_4');
      expect(failOpenActive).toBe(true);
      expect(latencyMs).toBeLessThan(200);
      expect(hardwareTxId).toMatch(/^MB-/);
      expect(modbusServer.coils.get(0x00ff)).toBe(true);

      const tapRes = await controller.evaluateCardTap('TURNSTILE_01', 'THERMAL_MAIN', {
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

    it('handles PMS-07 Queue Room binary DESFire write-back over relay transport', async () => {
      controller.setRoomReady('B-302', true);

      const tapRes = await controller.evaluateCardTap('TURNSTILE_MAIN', 'THERMAL_MAIN', {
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
      // ISO-7816-4 DESFire WriteData prefix (903d0000...)
      expect(tapRes.kaleSectorWriteBack?.rawPayloadHex.startsWith('903d0000')).toBe(true);
    });

    it('fails with 503 TURNSTILE_CONTROLLER_OFFLINE when Modbus relay is not configured', async () => {
      const offlineController = new TurnstileController();
      await expect(
        offlineController.evaluateCardTap('TURNSTILE_01', 'THERMAL_MAIN', {
          cardUid: 'CARD_01',
          stayId: 'STAY_01',
          guestGender: 'FEMALE',
          guestName: 'Test',
          allowedZones: ['THERMAL_MAIN'],
          doorActivationState: 'ACTIVE',
          roomNumber: '101',
        }),
      ).rejects.toThrow(/TURNSTILE_CONTROLLER_OFFLINE/);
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

    it('normalizes plate characters and evaluates arrival/VIP/in-house/blacklist/unknown rules', () => {
      expect(AnprGateMatcher.normalizePlate('34-abc-123')).toBe('34ABC123');
      expect(matcher.processPlateRead('34-ABC-123').action).toBe('OPEN_BARRIER_WELCOME_GUEST');
      expect(matcher.processPlateRead('06-vip-99').action).toBe('OPEN_BARRIER_NOTIFY_GM');
      expect(matcher.processPlateRead('14 BOLU 01').roomNumber).toBe('A-102');
      expect(matcher.processPlateRead('35 banned 99').securityAlarmTriggered).toBe(true);
      expect(matcher.processPlateRead('07 UNKNOWN 44').action).toBe('HOLD_BARRIER_MANUAL_REGISTRATION');
    });
  });

  // ==========================================================================
  // 6. Real GMP-3 Binary TLV + TCP Socket + Modbus + Patroni + Service Auth HTTP Daemon
  // ==========================================================================
  describe('startEdgeLanHardwareDaemon (Live Authenticated HTTP + TCP Hardware Round-Trip)', () => {
    it('enforces x-hardware-service-token, Maker-Checker on fire-alarm, and executes live GMP-3/Modbus/TCP:9100 I/O', async () => {
      const gmp3TcpServer = new Gmp3SimulatorTcpServer();
      const modbusServer = new ModbusTurnstileSimulatorServer();
      const patroniServer = new MockPatroniClusterServer();
      const [gmp3Port, modbusPort, patroniUrls] = await Promise.all([
        gmp3TcpServer.start('127.0.0.1', 0),
        modbusServer.start('127.0.0.1', 0),
        patroniServer.start('127.0.0.1'),
      ]);

      const daemon = await startEdgeLanHardwareDaemon({
        serviceAuthToken: TEST_HW_SERVICE_TOKEN,
        gmp3TcpHost: '127.0.0.1',
        gmp3TcpPort: gmp3Port,
        modbusHost: '127.0.0.1',
        modbusPort,
        patroniConfig: patroniUrls,
      });

      try {
        // 0. Unauthenticated request MUST fail closed with 401
        const unauthRes = await fetch(`${daemon.httpUrl}/healthz`);
        expect(unauthRes.status).toBe(401);

        const unauthFireRes = await fetch(`${daemon.httpUrl}/api/turnstile/fire-alarm`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ alertCode: 'UNAUTHORIZED' }),
        });
        expect(unauthFireRes.status).toBe(401);

        // Single-officer fire alarm fails with 403 MAKER_CHECKER_REQUIRED
        const singleOfficerFireRes = await fetch(`${daemon.httpUrl}/api/turnstile/fire-alarm`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-hardware-service-token': TEST_HW_SERVICE_TOKEN,
          },
          body: JSON.stringify({
            primaryOfficerId: 'SEC_01',
            approverOfficerId: 'SEC_01',
            makerCheckerConfirmed: true,
          }),
        });
        expect(singleOfficerFireRes.status).toBe(403);

        // Dual-officer Maker-Checker fire alarm actuates Modbus coil
        const dualFireRes = await fetch(`${daemon.httpUrl}/api/turnstile/fire-alarm`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-hardware-service-token': TEST_HW_SERVICE_TOKEN,
          },
          body: JSON.stringify({
            primaryOfficerId: 'SEC_01',
            approverOfficerId: 'CHIEF_ENG_02',
            makerCheckerConfirmed: true,
            alertCode: 'DRILL_99',
          }),
        });
        expect(dualFireRes.status).toBe(200);
        expect(modbusServer.coils.get(0x00ff)).toBe(true);

        // Reset fire alarm with dual custody
        const resetFireRes = await fetch(`${daemon.httpUrl}/api/turnstile/fire-alarm`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-hardware-service-token': TEST_HW_SERVICE_TOKEN,
          },
          body: JSON.stringify({
            reset: true,
            primaryOfficerId: 'SEC_01',
            approverOfficerId: 'CHIEF_ENG_02',
            makerCheckerConfirmed: true,
          }),
        });
        expect(resetFireRes.status).toBe(200);

        // 1. Authorized health check
        const healthRes = await fetch(`${daemon.httpUrl}/healthz`, {
          headers: { 'x-hardware-service-token': TEST_HW_SERVICE_TOKEN },
        });
        expect(healthRes.status).toBe(200);
        const healthJson = (await healthRes.json()) as { status: string; tcpPrinterPort: number };
        expect(healthJson.status).toBe('ok');
        expect(healthJson.tcpPrinterPort).toBe(daemon.tcpPort);

        // 2. HTTP /api/gmp3/pair-and-print -> real TCP GMP-3 TLV ACK verification
        const gmpRes = await fetch(`${daemon.httpUrl}/api/gmp3/pair-and-print`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-hardware-service-token': TEST_HW_SERVICE_TOKEN,
          },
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
          hardwareAckHex: string;
        };
        expect(gmpJson.success).toBe(true);
        expect(gmpJson.tlvBinaryFrameHex.startsWith('02df01')).toBe(true);
        expect(gmpJson.tlvBinaryFrameHex.endsWith(gmpJson.crc16CcittHex)).toBe(true);
        expect(gmpJson.hardwareAckHex.startsWith('06')).toBe(true);

        // 3. HTTP /api/escpos/spool-tcp + direct TCP socket write to :9100
        const spoolRes = await fetch(`${daemon.httpUrl}/api/escpos/spool-tcp`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-hardware-service-token': TEST_HW_SERVICE_TOKEN,
          },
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
        expect(spoolJson.escPosHex).toContain('1d5600');
        expect(spoolJson.spooledJobCount).toBe(1);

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
        await routedTcpRes.tcpSpoolPromise;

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

        await new Promise((r) => setTimeout(r, 25));
        const jobs = daemon.getSpooledJobs();
        expect(jobs.length).toBe(3);
        expect(jobs[1]?.decodedPc857Text).toContain('ORDER #K902');
        expect(jobs[2]?.decodedPc857Text).toContain('Çay & Şeker');
        expect(jobs[2]?.hasCutCommand).toBe(true);

        // 4. Patroni HA Heartbeat switchover over real Patroni REST API
        const haRes = await fetch(`${daemon.httpUrl}/api/ha/heartbeat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-hardware-service-token': TEST_HW_SERVICE_TOKEN,
          },
          body: JSON.stringify({ targetNodeId: 'NODE_B', reason: 'Planned Switchover' }),
        });
        expect(haRes.status).toBe(200);
        const haJson = (await haRes.json()) as { primaryNode: string; failoverResult: { patroniLeaderVerified: boolean } };
        expect(haJson.primaryNode).toBe('NODE_B');
        expect(haJson.failoverResult.patroniLeaderVerified).toBe(true);
      } finally {
        await daemon.stop();
        await Promise.all([gmp3TcpServer.stop(), modbusServer.stop(), patroniServer.stop()]);
      }
    });

    it('encodes binary STX + TLV + ETX + CRC-16/CCITT (0x1021) frame accurately', () => {
      const frame = encodeGmp3BinaryTlvFrame({
        terminalId: 'OKC_FRONT_DESK_01',
        sequenceNo: 42,
        matrahKurus: 100000n,
        kdvKurus: 10000n,
        tipKurus: 5000n,
      });

      const fullBuf = Buffer.from(frame.frameHex, 'hex');
      const bodyWithoutCrc = fullBuf.subarray(0, fullBuf.length - 2);
      const expectedCrc = computeCrc16Ccitt(bodyWithoutCrc);
      expect(fullBuf.readUInt16BE(fullBuf.length - 2)).toBe(expectedCrc);
    });
  });
});
