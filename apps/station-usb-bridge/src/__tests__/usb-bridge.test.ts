import { describe, it, expect, beforeEach } from 'vitest';
import crypto from 'node:crypto';
import http from 'node:http';
import https from 'node:https';
import {
  StationSessionBinder,
  KaleCardEncoder,
  MifareWristbandProvisioner,
  MrzDocumentParser,
  CardReaderNotPresentError,
  NativePcscAndHidTransport,
  computeIso14443Crc32,
  deriveDiversifiedDesfireSectorKey,
  buildDesfireEv3ApduSequence,
  startStationUsbBridgeDaemon,
} from '../index.js';
import { Money } from '@panoptesh/kernel';
import {
  MockPcscCardReaderTransport,
  generateSimulatorMtlsBundle,
} from '../../../../tools/hil-hardware-simulators/src/index.js';

const TEST_KALE_MASTER_KEY_HEX = '778899aabbccddeeff00112233445566';
const TEST_ESCROW_HMAC_SECRET = 'test-escrow-hmac-secret-station-usb-2026';
const TEST_HW_SERVICE_TOKEN = 'test-station-usb-hw-token-2026';

describe('apps/station-usb-bridge (VLAN 20 Localhost wss://127.0.0.1:9443 USB Daemon)', () => {
  // ==========================================================================
  // 1. Workstation Session Binder (F12 / Alt+S < 200 ms Fast Terminal Switcher)
  // ==========================================================================
  describe('StationSessionBinder', () => {
    let binder: StationSessionBinder;

    beforeEach(() => {
      binder = new StationSessionBinder('FRONT_DESK_WS_01');
      binder.registerStaff({
        employeeId: 'EMP_101',
        name: 'Zeynep Kaya',
        roleCode: 'RECEPTIONIST',
        badgeUid: 'BADGE_E40291',
        pin: '4819',
        allowedDepartmentCodes: ['DEPT_05_ROOMS'],
      });
      binder.registerStaff({
        employeeId: 'EMP_102',
        name: 'Hakan Demir',
        roleCode: 'SHIFT_LEADER',
        badgeUid: 'BADGE_B88123',
        pin: '9876',
        allowedDepartmentCodes: ['DEPT_05_ROOMS', 'DEPT_09_FNB'],
      });
    });

    it('initializes workstation in locked state', () => {
      const state = binder.getCurrentState();
      expect(state.isLocked).toBe(true);
      expect(state.activeOperator).toBeNull();
      expect(state.stationId).toBe('FRONT_DESK_WS_01');
    });

    it('authenticates fast terminal switch in < 200 ms SLA', async () => {
      const res = await binder.authenticateFastSwitch('BADGE_E40291', '4819');
      expect(res.success).toBe(true);
      expect(res.durationMs).toBeLessThan(200);
      expect(res.operator?.employeeId).toBe('EMP_101');
      expect(res.operator?.name).toBe('Zeynep Kaya');

      const state = binder.getCurrentState();
      expect(state.isLocked).toBe(false);
      expect(state.activeOperator?.name).toBe('Zeynep Kaya');
    });

    it('rejects switch on unknown badge or bad PIN', async () => {
      const badBadge = await binder.authenticateFastSwitch('BADGE_UNKNOWN', '4819');
      expect(badBadge.success).toBe(false);
      expect(badBadge.reason).toBe('INVALID_CREDENTIALS');

      const badPin = await binder.authenticateFastSwitch('BADGE_E40291', '0000');
      expect(badPin.success).toBe(false);
      expect(badPin.reason).toBe('INVALID_CREDENTIALS');
    });

    it('locks terminal on demand', async () => {
      await binder.authenticateFastSwitch('BADGE_E40291', '4819');
      binder.lockTerminal();

      const state = binder.getCurrentState();
      expect(state.isLocked).toBe(true);
      expect(state.activeOperator).toBeNull();
    });
  });

  // ==========================================================================
  // 2. USB Kale Kilit MIFARE Card Encoder (PC/SC Transport Enforced)
  // ==========================================================================
  describe('KaleCardEncoder', () => {
    let pcscTransport: MockPcscCardReaderTransport;
    let encoder: KaleCardEncoder;

    beforeEach(() => {
      pcscTransport = new MockPcscCardReaderTransport();
      encoder = new KaleCardEncoder('USB_HID_KALE_01', {
        masterKeyHex: TEST_KALE_MASTER_KEY_HEX,
        cardReaderTransport: pcscTransport,
      });
    });

    it('encodes coupled Lock-Off parent + connecting doors over PC/SC transport and monotonic counter', async () => {
      const result = await encoder.encodeGuestCard({
        encoderStationId: 'FO_RECEPTION_DESK_02',
        stayId: 'STAY_SUITE_B204',
        folioWindowId: 'FOLIO_W1',
        buildingBlock: 'RES_BLOCK_B',
        primaryDoorAddr: 'B-204',
        lockOffConnectingDoors: ['B-204-CONN-205', 'B-205'],
        validFromIso: '2026-11-12T14:00:00Z',
        validUntilIso: '2026-11-15T12:00:00Z',
        keySequenceCounter: 1,
        overridePreviousGuestKeys: true,
        doorActivationState: 'ACTIVE',
      });

      expect(result.writeSuccess).toBe(true);
      expect(result.swStatus).toBe('9000');
      expect(result.sector1PrimaryDoor).toContain('DOOR:B-204');
      expect(result.sector2LockOffConnecting).toContain('B-204-CONN-205,B-205');
      expect(result.sector3TimestampsAndKeySeq).toContain('SEQ:1|OVR:1');
      expect(result.keySequenceCounter).toBe(1);
      expect(pcscTransport.transmittedApdus).toHaveLength(1);
    });

    it('fails closed with CardReaderNotPresentError (503) when no PC/SC card reader is connected', async () => {
      const detachedEncoder = new KaleCardEncoder('USB_HID_KALE_02', {
        masterKeyHex: TEST_KALE_MASTER_KEY_HEX,
      });
      await expect(
        detachedEncoder.encodeGuestCard({
          encoderStationId: 'FO_RECEPTION_DESK_02',
          stayId: 'STAY_NO_READER',
          folioWindowId: 'FOLIO_W1',
          buildingBlock: 'RES_BLOCK_A',
          primaryDoorAddr: 'A-101',
          validFromIso: '2026-11-12T14:00:00Z',
          validUntilIso: '2026-11-15T12:00:00Z',
          keySequenceCounter: 1,
          overridePreviousGuestKeys: true,
          doorActivationState: 'ACTIVE',
        }),
      ).rejects.toThrow(CardReaderNotPresentError);
    });

    it('enforces monotonic key_sequence_counter increment on lost-card replacement', async () => {
      await encoder.encodeGuestCard({
        encoderStationId: 'FO_RECEPTION_DESK_02',
        stayId: 'STAY_GUEST_A',
        folioWindowId: 'FOLIO_W1',
        buildingBlock: 'RES_BLOCK_A',
        primaryDoorAddr: 'A-101',
        validFromIso: '2026-11-12T14:00:00Z',
        validUntilIso: '2026-11-15T12:00:00Z',
        keySequenceCounter: 1,
        overridePreviousGuestKeys: false,
        doorActivationState: 'ACTIVE',
      });

      const replacement = await encoder.encodeGuestCard({
        encoderStationId: 'FO_RECEPTION_DESK_02',
        stayId: 'STAY_GUEST_A',
        folioWindowId: 'FOLIO_W1',
        buildingBlock: 'RES_BLOCK_A',
        primaryDoorAddr: 'A-101',
        validFromIso: '2026-11-12T14:00:00Z',
        validUntilIso: '2026-11-15T12:00:00Z',
        keySequenceCounter: 2,
        overridePreviousGuestKeys: true,
        doorActivationState: 'ACTIVE',
      });

      expect(replacement.keySequenceCounter).toBe(2);

      await expect(
        encoder.encodeGuestCard({
          encoderStationId: 'FO_RECEPTION_DESK_02',
          stayId: 'STAY_GUEST_A',
          folioWindowId: 'FOLIO_W1',
          buildingBlock: 'RES_BLOCK_A',
          primaryDoorAddr: 'A-101',
          validFromIso: '2026-11-12T14:00:00Z',
          validUntilIso: '2026-11-15T12:00:00Z',
          keySequenceCounter: 2,
          overridePreviousGuestKeys: true,
          doorActivationState: 'ACTIVE',
        }),
      ).rejects.toThrow(/Key sequence counter must be strictly increasing/);
    });

    it('encodes Queue Room HELD_UNTIL_ROOM_READY initial state for early arrival', async () => {
      const result = await encoder.encodeGuestCard({
        encoderStationId: 'FO_RECEPTION_DESK_02',
        stayId: 'STAY_EARLY_B301',
        folioWindowId: 'FOLIO_W1',
        buildingBlock: 'RES_BLOCK_B',
        primaryDoorAddr: 'B-301',
        validFromIso: '2026-11-12T10:00:00Z',
        validUntilIso: '2026-11-14T12:00:00Z',
        keySequenceCounter: 1,
        overridePreviousGuestKeys: true,
        doorActivationState: 'HELD_UNTIL_ROOM_READY',
      });

      expect(result.doorActivationState).toBe('HELD_UNTIL_ROOM_READY');
      expect(result.sector1PrimaryDoor).toContain('ACT:HELD_UNTIL_ROOM_READY');
    });
  });

  // ==========================================================================
  // 3. USB MIFARE DESFire EV3 Wristband Provisioner
  // ==========================================================================
  describe('MifareWristbandProvisioner', () => {
    let provisioner: MifareWristbandProvisioner;

    beforeEach(() => {
      provisioner = new MifareWristbandProvisioner(TEST_ESCROW_HMAC_SECRET);
    });

    it('fails closed when no PANOPTESH_ESCROW_HMAC_SECRET or explicit secret is supplied', () => {
      const prev = process.env['PANOPTESH_ESCROW_HMAC_SECRET'];
      delete process.env['PANOPTESH_ESCROW_HMAC_SECRET'];
      try {
        expect(() => new MifareWristbandProvisioner()).toThrow(
          /PANOPTESH_ESCROW_HMAC_SECRET_NOT_CONFIGURED/,
        );
      } finally {
        if (prev !== undefined) process.env['PANOPTESH_ESCROW_HMAC_SECRET'] = prev;
      }
    });

    it('provisions wristband and signs 250 TRY offline floor escrow payload', () => {
      const result = provisioner.provisionWristband({
        encoderStationId: 'SPA_RECEPTION_DESK_01',
        wristbandUid: 'UID_EV3_048892',
        stayId: 'STAY_SPA_77',
        folioWindowId: 'FOLIO_W2',
        scopes: {
          turnstileZones: ['THERMAL_MEN', 'MIXED_AQUA_PARK'],
          dailySpendCap: Money.from('1500.00', 'TRY'),
          offlineKioskPocketCap: Money.from('250.00', 'TRY'),
          alcoholAllowed: false,
          kidsClubGuardianOfStayIds: [],
          boardEntitlement: 'HB',
        },
        validUntilIso: '2026-11-15T12:00:00Z',
      });

      expect(result.scopesConfigured).toBe(true);
      expect(result.offlineEscrow.offlinePocketCapKurus).toBe('25000');
      expect(result.offlineEscrow.currency).toBe('TRY');
      expect(result.offlineEscrow.signatureHex.length).toBe(64);
      expect(provisioner.verifyOfflineEscrowSignature(result.offlineEscrow)).toBe(true);
    });

    it('rejects wristband provisioning if offline escrow cap is not 250 TRY', () => {
      expect(() =>
        provisioner.provisionWristband({
          encoderStationId: 'SPA_RECEPTION_DESK_01',
          wristbandUid: 'UID_EV3_048893',
          stayId: 'STAY_SPA_78',
          folioWindowId: 'FOLIO_W2',
          scopes: {
            turnstileZones: ['THERMAL_MEN'],
            dailySpendCap: Money.from('1000.00', 'TRY'),
            offlineKioskPocketCap: Money.from('500.00', 'TRY'),
            alcoholAllowed: true,
            kidsClubGuardianOfStayIds: [],
            boardEntitlement: 'AI',
          },
          validUntilIso: '2026-11-15T12:00:00Z',
        }),
      ).toThrow(/Default offline floor escrow pocket cap must be exactly 250 TRY/);
    });
  });

  // ==========================================================================
  // 4. USB-HID Passport / Turkish TCKK Optical MRZ & ICAO 9303 Parser
  // ==========================================================================
  describe('MrzDocumentParser', () => {
    it('calculates ICAO 9303 check digit and parses TD3 & TD1 MRZ lines', () => {
      expect(MrzDocumentParser.calculateIcaoCheckDigit('12345678')).toBe(8);

      const line1 = 'P<TURDEMIR<<FATMA<<<<<<<<<<<<<<<<<<<<<<<<<<<';
      const docNumCheck = MrzDocumentParser.calculateIcaoCheckDigit('U12345678');
      const dobCheck = MrzDocumentParser.calculateIcaoCheckDigit('840519');
      const expCheck = MrzDocumentParser.calculateIcaoCheckDigit('320519');
      const line2 = `U12345678${docNumCheck}TUR840519${dobCheck}F320519${expCheck}<<<<<<<<<<<<<<02`;

      const parsed = MrzDocumentParser.parseMrz([line1, line2]);
      expect(parsed.documentType).toBe('PASSPORT');
      expect(parsed.allCheckDigitsValid).toBe(true);
      expect(parsed.documentNumberMasked).toBe('U1****78');

      const docNum = 'A12B34567';
      const t1 = `I<TUR${docNum}${MrzDocumentParser.calculateIcaoCheckDigit(docNum)}<<<<<<<<<<<<<<<`;
      const t2 = `840519${dobCheck}F320519${expCheck}TUR<<<<<<<<<<<6`;
      const t3 = 'KAYA<<MEHMET<<<<<<<<<<<<<<<<<<';
      const tckk = MrzDocumentParser.parseMrz([t1, t2, t3]);
      expect(tckk.documentType).toBe('TCKK');
      expect(tckk.allCheckDigitsValid).toBe(true);
    });

    it('calculates completed months accurately for Completed-Month Child Pricing', () => {
      const birthDate = new Date('2020-05-15T00:00:00Z');
      const refDate = new Date('2026-11-12T00:00:00Z');
      expect(MrzDocumentParser.calculateCompletedMonths(birthDate, refDate)).toBe(77);
    });
  });

  // ==========================================================================
  // 5. DESFire EV3 APDU + Authenticated HTTP/WSS + mTLS Daemon
  // ==========================================================================
  describe('DESFire EV3 ISO-14443-4 APDU Framing & Live mTLS USB Daemon', () => {
    it('builds ISO-7816-4 DESFire EV3 APDU frames when configured with master key and fails without key', () => {
      const prevKey = process.env['PANOPTESH_KALE_ENCODER_AES_HEX'];
      delete process.env['PANOPTESH_KALE_ENCODER_AES_HEX'];
      try {
        expect(() =>
          buildDesfireEv3ApduSequence({
            primaryDoorAddr: 'B-204',
            keySequenceCounter: 1,
          }),
        ).toThrow(/KALE_LOCK_AES_NOT_CONFIGURED/);
      } finally {
        if (prevKey !== undefined) process.env['PANOPTESH_KALE_ENCODER_AES_HEX'] = prevKey;
      }

      const masterKey = Buffer.from(TEST_KALE_MASTER_KEY_HEX, 'hex');
      const keySec1 = deriveDiversifiedDesfireSectorKey(masterKey, '04AABBCCDD1122', 1);
      const keySec2 = deriveDiversifiedDesfireSectorKey(masterKey, '04AABBCCDD1122', 2);
      expect(keySec1.equals(keySec2)).toBe(false);
      expect(computeIso14443Crc32(Buffer.from('123456789', 'ascii'))).toBe(0xcbf43926);

      const apdu = buildDesfireEv3ApduSequence(
        {
          primaryDoorAddr: 'B-204',
          lockOffConnectingDoors: ['B-205'],
          keySequenceCounter: 3,
        },
        masterKey,
      );
      expect(apdu.selectAppApduHex).toBe('905a000003504e5000');
      expect(apdu.authAesApduHex).toBe('90aa0000010100');
      expect(apdu.writeSector1ApduHex.startsWith('903d0000')).toBe(true);
    });

    it('enforces auth + PC/SC presence + zero fake MRZ fallback on HTTP & RFC 6455 WebSocket', async () => {
      const pcscTransport = new MockPcscCardReaderTransport();
      const daemon = await startStationUsbBridgeDaemon({
        masterKeyHex: TEST_KALE_MASTER_KEY_HEX,
        cardReaderTransport: pcscTransport,
        serviceAuthToken: TEST_HW_SERVICE_TOKEN,
      });

      try {
        // 0. Unauthenticated HTTP & WebSocket upgrade must fail closed with 401
        const unauthRes = await fetch(`${daemon.url}/api/usb/kale-encode`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ stayId: 'UNAUTHORIZED', primaryDoorAddr: 'B-204' }),
        });
        expect(unauthRes.status).toBe(401);

        // 0b. Empty MRZ input without scanner must return 400 HARDWARE_SCANNER_OR_MRZ_INPUT_REQUIRED (never fake FATMA DEMIR)
        const emptyMrzRes = await fetch(`${daemon.url}/api/usb/mrz-scan`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-hardware-service-token': TEST_HW_SERVICE_TOKEN,
          },
          body: JSON.stringify({}),
        });
        expect(emptyMrzRes.status).toBe(400);
        const emptyMrzJson = (await emptyMrzRes.json()) as { error: string };
        expect(emptyMrzJson.error).toBe('HARDWARE_SCANNER_OR_MRZ_INPUT_REQUIRED');

        // Valid MRZ scan with real input succeeds
        const validMrzRes = await fetch(`${daemon.url}/api/usb/mrz-scan`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-hardware-service-token': TEST_HW_SERVICE_TOKEN,
          },
          body: JSON.stringify({
            lines: [
              'P<TURYILMAZ<<DENIZ<<<<<<<<<<<<<<<<<<<<<<<<<<',
              `N98765432${MrzDocumentParser.calculateIcaoCheckDigit('N98765432')}TUR920101${MrzDocumentParser.calculateIcaoCheckDigit('920101')}F320519${MrzDocumentParser.calculateIcaoCheckDigit('320519')}<<<<<<<<<<<<<<02`,
            ],
          }),
        });
        expect(validMrzRes.status).toBe(200);
        const validMrzJson = (await validMrzRes.json()) as { surname: string; givenNames: string };
        expect(validMrzJson.surname).toBe('YILMAZ');
        expect(validMrzJson.givenNames).toBe('DENIZ');

        // 1. Authenticated /api/usb/kale-encode succeeds when reader connected, returns 503 when disconnected
        const encodeRes = await fetch(`${daemon.url}/api/usb/kale-encode`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-hardware-service-token': TEST_HW_SERVICE_TOKEN,
          },
          body: JSON.stringify({
            stayId: 'STAY_WS_TEST_1',
            buildingBlock: 'RES_BLOCK_B',
            primaryDoorAddr: 'B-204',
            lockOffConnectingDoors: ['B-205'],
            keySequenceCounter: 1,
          }),
        });
        expect(encodeRes.status).toBe(200);
        const encodeJson = (await encodeRes.json()) as {
          success: boolean;
          swStatus: string;
          apduFrames: {
            selectAppApduHex: string;
            authAesApduHex: string;
            writeSector1ApduHex: string;
          };
        };
        expect(encodeJson.success).toBe(true);
        expect(encodeJson.swStatus).toBe('9000');
        expect(encodeJson.apduFrames.selectAppApduHex).toBe('905a000003504e5000');

        pcscTransport.setConnected(false);
        const noReaderRes = await fetch(`${daemon.url}/api/usb/kale-encode`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-hardware-service-token': TEST_HW_SERVICE_TOKEN,
          },
          body: JSON.stringify({
            stayId: 'STAY_WS_TEST_2',
            primaryDoorAddr: 'B-205',
            keySequenceCounter: 1,
          }),
        });
        expect(noReaderRes.status).toBe(503);
        const noReaderJson = (await noReaderRes.json()) as { error: string };
        expect(noReaderJson.error).toBe('CARD_READER_NOT_PRESENT');
        pcscTransport.setConnected(true);

        // 2. Unauthenticated WebSocket upgrade must be rejected (non-101)
        const secKey = crypto.randomBytes(16).toString('base64');
        const unauthWsStatus = await new Promise<number>((resolve) => {
          const req = http.request({
            host: '127.0.0.1',
            port: daemon.port,
            path: '/',
            headers: {
              Connection: 'Upgrade',
              Upgrade: 'websocket',
              'Sec-WebSocket-Key': secKey,
              'Sec-WebSocket-Version': '13',
            },
          });
          req.on('response', (res) => resolve(res.statusCode ?? 0));
          req.on('error', () => resolve(401));
          req.end();
        });
        expect(unauthWsStatus).toBe(401);

        // 3. Authenticated RFC 6455 WebSocket upgrade succeeds (101 Switching Protocols)
        const expectedAccept = crypto
          .createHash('sha1')
          .update(`${secKey}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
          .digest('base64');

        const upgradeResult = await new Promise<{ statusCode: number; acceptHeader: string }>((resolve, reject) => {
          const req = http.request({
            host: '127.0.0.1',
            port: daemon.port,
            path: '/',
            headers: {
              Connection: 'Upgrade',
              Upgrade: 'websocket',
              'Sec-WebSocket-Key': secKey,
              'Sec-WebSocket-Version': '13',
              'x-hardware-service-token': TEST_HW_SERVICE_TOKEN,
            },
          });
          req.on('upgrade', (res, socket) => {
            const acceptHeader = String(res.headers['sec-websocket-accept'] ?? '');
            socket.destroy();
            resolve({ statusCode: res.statusCode ?? 101, acceptHeader });
          });
          req.on('error', reject);
          req.end();
        });

        expect(upgradeResult.statusCode).toBe(101);
        expect(upgradeResult.acceptHeader).toBe(expectedAccept);
      } finally {
        await daemon.stop();
      }
    });

    it('supports mTLS HTTPS + wss:// mode authenticating callers purely by client X.509 certificate', async () => {
      const mtls = generateSimulatorMtlsBundle();
      const daemon = await startStationUsbBridgeDaemon({
        masterKeyHex: TEST_KALE_MASTER_KEY_HEX,
        cardReaderTransport: new MockPcscCardReaderTransport(),
        tls: {
          key: mtls.serverKeyPem,
          cert: mtls.serverCertPem,
          ca: mtls.caCertPem,
          requestCert: true,
          rejectUnauthorized: true,
        },
      });
      try {
        expect(daemon.isTls).toBe(true);
        expect(daemon.url.startsWith('https://')).toBe(true);
        expect(daemon.wsUrl.startsWith('wss://')).toBe(true);

        const healthStatus = await new Promise<number>((resolve, reject) => {
          const req = https.request(
            {
              host: '127.0.0.1',
              port: daemon.port,
              path: '/healthz',
              method: 'GET',
              ca: mtls.caCertPem,
              cert: mtls.clientCertPem,
              key: mtls.clientKeyPem,
            },
            (res) => {
              res.resume();
              resolve(res.statusCode ?? 0);
            },
          );
          req.on('error', reject);
          req.end();
        });
        expect(healthStatus).toBe(200);
      } finally {
        await daemon.stop();
      }
    });

    it('NativePcscAndHidTransport probes native bindings and fails closed when neither pcsclite nor TCP bridge is present', async () => {
      const transport = new NativePcscAndHidTransport();
      const probe = await transport.probeNativeDriversAsync();
      expect(typeof probe.pcscliteAvailable).toBe('boolean');
      expect(typeof probe.nodeHidAvailable).toBe('boolean');
      expect(transport.isReaderConnected()).toBe(false);

      const masterKey = Buffer.from(TEST_KALE_MASTER_KEY_HEX, 'hex');
      const apdus = buildDesfireEv3ApduSequence(
        { primaryDoorAddr: 'B-204', keySequenceCounter: 1 },
        masterKey,
      );
      await expect(
        transport.transmitApduSequence(apdus, {
          stayId: 'STAY-NATIVE-01',
          folioWindowId: 'FW-NATIVE-01',
          primaryDoorAddr: 'B-204',
          buildingBlock: 'BLOCK-B',
          validFromIso: '2026-11-12T14:00:00Z',
          validUntilIso: '2026-11-15T12:00:00Z',
          keySequenceCounter: 1,
          overridePreviousGuestKeys: true,
          doorActivationState: 'ACTIVE',
          encoderStationId: 'STN-FO-01',
        }),
      ).rejects.toThrow(CardReaderNotPresentError);

      // When a native PC/SC reader handle is bound, executes full ISO-7816-4 APDU sequence
      const transmittedApdus: string[] = [];
      const connectedTransport = new NativePcscAndHidTransport({
        nativeReaderHandle: {
          name: 'ACS ACR122U PICC Interface',
          atrHex: '3B8F8001804F0CA000000306030001000000006A',
          async connectAndTransmitApdu(apduHex: string): Promise<Buffer> {
            transmittedApdus.push(apduHex);
            return Buffer.from([0x90, 0x00]);
          },
        },
      });
      expect(connectedTransport.isReaderConnected()).toBe(true);
      const txRes = await connectedTransport.transmitApduSequence(apdus, {
        stayId: 'STAY-NATIVE-02',
        folioWindowId: 'FW-NATIVE-02',
        primaryDoorAddr: 'B-204',
        buildingBlock: 'BLOCK-B',
        validFromIso: '2026-11-12T14:00:00Z',
        validUntilIso: '2026-11-15T12:00:00Z',
        keySequenceCounter: 2,
        overridePreviousGuestKeys: true,
        doorActivationState: 'ACTIVE',
        encoderStationId: 'STN-FO-01',
      });
      expect(txRes.sw1).toBe(0x90);
      expect(txRes.sw2).toBe(0x00);
      expect(txRes.readerName).toBe('ACS ACR122U PICC Interface');
      expect(transmittedApdus.length).toBeGreaterThanOrEqual(3);

      // R10-3: Verify real pcsclite factory -> reader event -> connect/transmit/disconnect lifecycle
      const lifecycleEvents: string[] = [];
      let pcscClosed = false;
      const factoryTransport = new NativePcscAndHidTransport({
        pcscFactory: () => ({
          on: (event, listener) => {
            if (event === 'reader') {
              listener({
                name: 'OMNIKEY 5427 CK',
                SCARD_SHARE_SHARED: 2,
                SCARD_LEAVE_CARD: 0,
                atr: Buffer.from('3B8F8001804F0CA0', 'hex'),
                connect: (_opts: { share_mode: number }, cb: (err: Error | null, protocol: number) => void) => {
                  lifecycleEvents.push('connect');
                  cb(null, 2);
                },
                transmit: (
                  data: Buffer,
                  _resLen: number,
                  _protocol: number,
                  cb: (err: Error | null, response: Buffer) => void,
                ) => {
                  lifecycleEvents.push(`transmit:${data.length}`);
                  cb(null, Buffer.from([0x90, 0x00]));
                },
                disconnect: (_disp: number, cb: (err: Error | null) => void) => {
                  lifecycleEvents.push('disconnect');
                  cb(null);
                },
              });
            }
          },
          close: () => {
            pcscClosed = true;
          },
        }),
      });
      const factoryProbe = await factoryTransport.probeNativeDriversAsync();
      expect(factoryProbe.pcscliteAvailable).toBe(true);
      expect(factoryProbe.activeReaderName).toBe('OMNIKEY 5427 CK');
      const factoryTx = await factoryTransport.transmitApduSequence(apdus, {
        stayId: 'STAY-NATIVE-03',
        folioWindowId: 'FW-NATIVE-03',
        primaryDoorAddr: 'B-204',
        buildingBlock: 'BLOCK-B',
        validFromIso: '2026-11-12T14:00:00Z',
        validUntilIso: '2026-11-15T12:00:00Z',
        keySequenceCounter: 3,
        overridePreviousGuestKeys: true,
        doorActivationState: 'ACTIVE',
        encoderStationId: 'STN-FO-01',
      });
      expect(factoryTx.sw1).toBe(0x90);
      expect(factoryTx.sw2).toBe(0x00);
      expect(factoryTx.readerName).toBe('OMNIKEY 5427 CK');
      expect(factoryTx.atrHex).toBe('3B8F8001804F0CA0');
      // R11-3: Single PC/SC card transaction preserves DESFire EV3 auth state across SELECT->AUTH->WRITE
      expect(lifecycleEvents.filter((e) => e === 'connect').length).toBe(1);
      expect(lifecycleEvents.filter((e) => e.startsWith('transmit:')).length).toBeGreaterThanOrEqual(3);
      expect(lifecycleEvents.filter((e) => e === 'disconnect').length).toBe(1);
      factoryTransport.closeNativePcsc();
      expect(pcscClosed).toBe(true);
    });
  });
});
