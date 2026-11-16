import { describe, it, expect, beforeEach } from 'vitest';
import crypto from 'node:crypto';
import http from 'node:http';
import {
  StationSessionBinder,
  KaleCardEncoder,
  MifareWristbandProvisioner,
  MrzDocumentParser,
  computeIso14443Crc32,
  deriveDiversifiedDesfireSectorKey,
  buildDesfireEv3ApduSequence,
  startStationUsbBridgeDaemon,
} from '../index.js';
import { Money } from '@panoptesh/kernel';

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
        pin: '1234',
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
      const res = await binder.authenticateFastSwitch('BADGE_E40291', '1234');
      expect(res.success).toBe(true);
      expect(res.durationMs).toBeLessThan(200);
      expect(res.operator?.employeeId).toBe('EMP_101');
      expect(res.operator?.name).toBe('Zeynep Kaya');

      const state = binder.getCurrentState();
      expect(state.isLocked).toBe(false);
      expect(state.activeOperator?.name).toBe('Zeynep Kaya');
    });

    it('rejects switch on unknown badge or bad PIN', async () => {
      const badBadge = await binder.authenticateFastSwitch('BADGE_UNKNOWN', '1234');
      expect(badBadge.success).toBe(false);
      expect(badBadge.reason).toBe('BADGE_NOT_RECOGNIZED');

      const badPin = await binder.authenticateFastSwitch('BADGE_E40291', '0000');
      expect(badPin.success).toBe(false);
      expect(badPin.reason).toBe('INVALID_PIN');
    });

    it('locks terminal on demand', async () => {
      await binder.authenticateFastSwitch('BADGE_E40291', '1234');
      binder.lockTerminal();

      const state = binder.getCurrentState();
      expect(state.isLocked).toBe(true);
      expect(state.activeOperator).toBeNull();
    });
  });

  // ==========================================================================
  // 2. USB Kale Kilit MIFARE Card Encoder
  // ==========================================================================
  describe('KaleCardEncoder', () => {
    let encoder: KaleCardEncoder;

    beforeEach(() => {
      encoder = new KaleCardEncoder('USB_HID_KALE_01');
    });

    it('encodes coupled Lock-Off parent + connecting doors and monotonic key sequence counter', () => {
      const result = encoder.encodeGuestCard({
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
      expect(result.sector1PrimaryDoor).toContain('DOOR:B-204');
      expect(result.sector2LockOffConnecting).toContain('B-204-CONN-205,B-205');
      expect(result.sector3TimestampsAndKeySeq).toContain('SEQ:1|OVR:1');
      expect(result.keySequenceCounter).toBe(1);
    });

    it('enforces monotonic key_sequence_counter increment on lost-card replacement', () => {
      // First issue: counter = 1
      encoder.encodeGuestCard({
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

      // Replacement issue: counter must be > 1
      const replacement = encoder.encodeGuestCard({
        encoderStationId: 'FO_RECEPTION_DESK_02',
        stayId: 'STAY_GUEST_A',
        folioWindowId: 'FOLIO_W1',
        buildingBlock: 'RES_BLOCK_A',
        primaryDoorAddr: 'A-101',
        validFromIso: '2026-11-12T14:00:00Z',
        validUntilIso: '2026-11-15T12:00:00Z',
        keySequenceCounter: 2, // Incremented
        overridePreviousGuestKeys: true,
        doorActivationState: 'ACTIVE',
      });

      expect(replacement.keySequenceCounter).toBe(2);

      // Re-issuing with lower or equal counter must fail
      expect(() =>
        encoder.encodeGuestCard({
          encoderStationId: 'FO_RECEPTION_DESK_02',
          stayId: 'STAY_GUEST_A',
          folioWindowId: 'FOLIO_W1',
          buildingBlock: 'RES_BLOCK_A',
          primaryDoorAddr: 'A-101',
          validFromIso: '2026-11-12T14:00:00Z',
          validUntilIso: '2026-11-15T12:00:00Z',
          keySequenceCounter: 2, // Non-increasing!
          overridePreviousGuestKeys: true,
          doorActivationState: 'ACTIVE',
        }),
      ).toThrow(/Key sequence counter must be strictly increasing/);
    });

    it('encodes Queue Room HELD_UNTIL_ROOM_READY initial state for early arrival', () => {
      const result = encoder.encodeGuestCard({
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
      provisioner = new MifareWristbandProvisioner();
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
          offlineKioskPocketCap: Money.from('250.00', 'TRY'), // 250 TRY floor escrow
          alcoholAllowed: false,
          kidsClubGuardianOfStayIds: [],
          boardEntitlement: 'HB',
        },
        validUntilIso: '2026-11-15T12:00:00Z',
      });

      expect(result.scopesConfigured).toBe(true);
      expect(result.offlineEscrow.offlinePocketCapKurus).toBe('25000'); // 250.00 TRY = 25000 kuruş
      expect(result.offlineEscrow.currency).toBe('TRY');
      expect(result.offlineEscrow.signatureHex.length).toBe(64); // SHA-256 HMAC hex

      // Verify that offline kiosk can validate the signature
      const isValid = provisioner.verifyOfflineEscrowSignature(result.offlineEscrow);
      expect(isValid).toBe(true);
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
            offlineKioskPocketCap: Money.from('500.00', 'TRY'), // Non-compliant: must be 250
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
    it('calculates ICAO 9303 check digit with 7-3-1 weights accurately', () => {
      // Test known check digit: e.g., '12345678' -> (1*7 + 2*3 + 3*1 + 4*7 + 5*3 + 6*1 + 7*7 + 8*3) = 7+6+3+28+15+6+49+24 = 138 % 10 = 8
      expect(MrzDocumentParser.calculateIcaoCheckDigit('12345678')).toBe(8);
    });

    it('parses TD3 international passport MRZ and masks document number (Zero-Raw-Scan)', () => {
      // International Passport (Turkish citizen sample)
      const line1 = 'P<TURDEMIR<<FATMA<<<<<<<<<<<<<<<<<<<<<<<<<<<';
      // Calculate valid check digits for line 2:
      // Doc num: U12345678
      const docNumCheck = MrzDocumentParser.calculateIcaoCheckDigit('U12345678');
      // DOB: 840519
      const dobCheck = MrzDocumentParser.calculateIcaoCheckDigit('840519');
      // EXP: 320519
      const expCheck = MrzDocumentParser.calculateIcaoCheckDigit('320519');

      const line2 = `U12345678${docNumCheck}TUR840519${dobCheck}F320519${expCheck}<<<<<<<<<<<<<<02`;

      const parsed = MrzDocumentParser.parseMrz([line1, line2]);

      expect(parsed.documentType).toBe('PASSPORT');
      expect(parsed.nationality).toBe('TUR');
      expect(parsed.surname).toBe('DEMIR');
      expect(parsed.givenNames).toBe('FATMA');
      expect(parsed.sex).toBe('F');
      expect(parsed.birthDateIso).toBe('1984-05-19');
      expect(parsed.expiryDateIso).toBe('2032-05-19');
      expect(parsed.allCheckDigitsValid).toBe(true);

      // Verify zero raw scan / document masking
      expect(parsed.documentNumberMasked).toBe('U1****78');
    });

    it('parses TD1 Turkish TCKK ID card MRZ lines correctly', () => {
      const docNum = 'A12B34567';
      const docCheck = MrzDocumentParser.calculateIcaoCheckDigit(docNum);
      const dob = '840519';
      const dobCheck = MrzDocumentParser.calculateIcaoCheckDigit(dob);
      const exp = '320519';
      const expCheck = MrzDocumentParser.calculateIcaoCheckDigit(exp);

      const line1 = `I<TUR${docNum}${docCheck}<<<<<<<<<<<<<<<`;
      const line2 = `${dob}${dobCheck}F${exp}${expCheck}TUR<<<<<<<<<<<6`;
      const line3 = 'KAYA<<MEHMET<<<<<<<<<<<<<<<<<<';

      const parsed = MrzDocumentParser.parseMrz([line1, line2, line3]);

      expect(parsed.documentType).toBe('TCKK');
      expect(parsed.issuingCountry).toBe('TUR');
      expect(parsed.surname).toBe('KAYA');
      expect(parsed.givenNames).toBe('MEHMET');
      expect(parsed.birthDateIso).toBe('1984-05-19');
      expect(parsed.allCheckDigitsValid).toBe(true);
      expect(parsed.documentNumberMasked).toBe('A1****67');
    });

    it('calculates completed months accurately for Completed-Month Child Pricing', () => {
      // Child born 2020-05-15
      const birthDate = new Date('2020-05-15T00:00:00Z');

      // Reference date: 2026-11-12
      // 2020-05-15 to 2026-05-15 = 72 months.
      // 2026-05-15 to 2026-10-15 = +5 months = 77 months.
      // 2026-11-12 is before 2026-11-15, so 77 completed months!
      const refDate = new Date('2026-11-12T00:00:00Z');
      const months = MrzDocumentParser.calculateCompletedMonths(birthDate, refDate);

      expect(months).toBe(77);
    });
  });

  // ==========================================================================
  // 5. ISO-14443-4 DESFire EV3 APDU + CRC-32 & Live HTTP/WebSocket Daemon
  // ==========================================================================
  describe('DESFire EV3 ISO-14443-4 APDU Framing & Live Station USB Daemon', () => {
    it('builds genuine ISO-7816-4 / DESFire EV3 APDU frames, CRC-32, and AES-128-CBC diversified sector keys', () => {
      const masterKey = Buffer.from('00112233445566778899aabbccddeeff', 'hex');
      const keySec1 = deriveDiversifiedDesfireSectorKey(masterKey, '04AABBCCDD1122', 1);
      const keySec2 = deriveDiversifiedDesfireSectorKey(masterKey, '04AABBCCDD1122', 2);
      expect(keySec1.length).toBe(16);
      expect(keySec2.length).toBe(16);
      expect(keySec1.equals(keySec2)).toBe(false);

      const crc = computeIso14443Crc32(Buffer.from('123456789', 'ascii'));
      expect(crc).toBe(0xcbf43926);

      const apdu = buildDesfireEv3ApduSequence({
        primaryDoorAddr: 'B-204',
        lockOffConnectingDoors: ['B-205'],
        keySequenceCounter: 3,
      });
      expect(apdu.selectAppApduHex).toBe('905a000003504e5000');
      expect(apdu.authAesApduHex).toBe('90aa0000010100');
      expect(apdu.writeSector1ApduHex.startsWith('903d0000')).toBe(true);
      expect(apdu.writeSector2ApduHex.startsWith('903d0000')).toBe(true);
      expect(apdu.crc32Hex.length).toBe(8);
    });

    it('runs startStationUsbBridgeDaemon supporting RFC 6455 WebSocket 101 upgrade and HTTP /api/usb/kale-encode', async () => {
      const daemon = await startStationUsbBridgeDaemon();
      try {
        // 1. HTTP /api/usb/kale-encode
        const encodeRes = await fetch(`${daemon.url}/api/usb/kale-encode`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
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
          apduFrames: {
            selectAppApduHex: string;
            authAesApduHex: string;
            writeSector1ApduHex: string;
          };
        };
        expect(encodeJson.success).toBe(true);
        expect(encodeJson.apduFrames.selectAppApduHex).toBe('905a000003504e5000');
        expect(encodeJson.apduFrames.authAesApduHex).toBe('90aa0000010100');
        expect(encodeJson.apduFrames.writeSector1ApduHex.startsWith('903d0000')).toBe(true);

        // 2. RFC 6455 WebSocket Upgrade (101 Switching Protocols)
        const secKey = crypto.randomBytes(16).toString('base64');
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
  });
});
