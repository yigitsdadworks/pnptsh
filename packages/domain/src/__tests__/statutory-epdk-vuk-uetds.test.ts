import { describe, it, expect } from 'vitest';
import { Decimal, Money } from '@panoptesh/kernel';
import crypto from 'node:crypto';
import {
  computeEpdkSubMeterCostReflection,
  EpdkProfitMarkupForbiddenError,
  EpdkInvalidNegativeMeterReadingError,
  type EpdkSubMeterAllocationInput,
} from '../timeshare/devremulk-timeshare-engine.js';
import {
  evaluateVuk7DayInvoiceAgingDeadline,
  DEFAULT_VUK_353_MINIMUM_PENALTY_KURUS,
} from '../finance/triple-ledger-engine.js';
import {
  buildTursabUetdsShuttleManifest,
  createLaw5651HotspotSessionLog,
  UetdsValidationError,
  Law5651ValidationError,
  normalizeAndValidateTurkishPlate,
  normalizeAndValidateMacAddress,
  isRfc1918PrivateIpv4,
  isValidPublicIpv4,
} from '../../../connector-tr-statutory/src/uetds-and-5651-engine.js';

describe('Wave 27 P0 Statutory Engines: EPDK Sub-Meter, VUK 7-Day Aging, TÜRSAB U-ETDS & Law 5651', () => {
  // ===========================================================================
  // 1. EPDK 1:1 Sub-Meter Utility Billing (TS-09)
  // ===========================================================================
  describe('1. EPDK 1:1 Sub-Meter Utility Cost Reflection Engine (TS-09)', () => {
    it('allocates master utility invoice across metered units + common area Arsa Payı with 0.00 kuruş residual', () => {
      // Master supplier electricity invoice for Bolu Narven Timeshare block
      const input: EpdkSubMeterAllocationInput = {
        utilityType: 'ELECTRICITY_KWH',
        masterSupplierInvoiceId: 'inv-epdk-master-2026-11',
        masterInvoiceNetMoney: Money.fromKurus(2500000n, 'TRY'), // 25,000.00 TRY
        masterInvoiceKdvMoney: Money.fromKurus(500000n, 'TRY'), // 5,000.00 TRY (20% KDV)
        masterTotalConsumptionUnits: new Decimal('1000.0000'), // 1,000 kWh master consumption
        unitReadings: [
          {
            unitId: 'villa-101',
            ownerOrGuestId: 'usr-timeshare-001',
            startIndex: '100.0000',
            endIndex: '350.0000', // 250 kWh
            arsaPayiWeight: '20', // 20%
          },
          {
            unitId: 'villa-102',
            ownerOrGuestId: 'usr-timeshare-002',
            startIndex: '200.0000',
            endIndex: '550.0000', // 350 kWh
            arsaPayiWeight: '30', // 30%
          },
          {
            unitId: 'villa-103',
            ownerOrGuestId: 'usr-timeshare-003',
            startIndex: '0.0000',
            endIndex: '200.0000', // 200 kWh
            arsaPayiWeight: '50', // 50%
          },
        ],
      };

      const result = computeEpdkSubMeterCostReflection(input);

      // Verify sub-meter totals
      // Total metered = 250 + 350 + 200 = 800 kWh
      expect(result.totalSubMeteredConsumption.toFixed(4)).toBe('800.0000');
      // Common area / technical loss = 1000 - 800 = 200 kWh
      expect(result.commonAreaConsumption.toFixed(4)).toBe('200.0000');

      // Common area allocation by Arsa Payı (weights: 20, 30, 50, sum = 100):
      // villa-101: 200 * 20/100 = 40 kWh -> total effective = 250 + 40 = 290 kWh
      // villa-102: 200 * 30/100 = 60 kWh -> total effective = 350 + 60 = 410 kWh
      // villa-103: 200 * 50/100 = 100 kWh -> total effective = 200 + 100 = 300 kWh
      expect(result.allocations[0]!.totalEffectiveConsumption.toFixed(4)).toBe('290.0000');
      expect(result.allocations[1]!.totalEffectiveConsumption.toFixed(4)).toBe('410.0000');
      expect(result.allocations[2]!.totalEffectiveConsumption.toFixed(4)).toBe('300.0000');

      // Strict Zero-Residual Kuruş Law
      expect(result.residualNetKurus).toBe(0n);
      expect(result.residualKdvKurus).toBe(0n);
      expect(result.residualGrossKurus).toBe(0n);

      // Exact sum matching master invoice kuruş
      const sumAllocatedNetKurus = result.allocations.reduce(
        (acc, line) => acc + line.allocatedNetMoney.toKurus(),
        0n,
      );
      const sumAllocatedKdvKurus = result.allocations.reduce(
        (acc, line) => acc + line.allocatedKdvMoney.toKurus(),
        0n,
      );
      const sumAllocatedGrossKurus = result.allocations.reduce(
        (acc, line) => acc + line.allocatedGrossMoney.toKurus(),
        0n,
      );

      expect(sumAllocatedNetKurus).toBe(2500000n);
      expect(sumAllocatedKdvKurus).toBe(500000n);
      expect(sumAllocatedGrossKurus).toBe(3000000n);

      // Verify EPDK Zero-Markup compliance flag
      expect(result.statutoryCompliance.epdkZeroMarkupEnforced).toBe(true);
      expect(result.statutoryCompliance.citation).toContain('EPDK');
    });

    it('preserves exact 0.00 kuruş residual under indivisible repeating odd cent values', () => {
      // 100.01 TRY net + 20.00 TRY KDV split across 3 equal units
      const input: EpdkSubMeterAllocationInput = {
        utilityType: 'WATER_M3',
        masterSupplierInvoiceId: 'inv-water-odd-01',
        masterInvoiceNetMoney: Money.fromKurus(10001n, 'TRY'), // 100.01 TRY
        masterInvoiceKdvMoney: Money.fromKurus(2000n, 'TRY'), // 20.00 TRY
        masterTotalConsumptionUnits: '30.0',
        unitReadings: [
          {
            unitId: 'u-1',
            ownerOrGuestId: 'usr-1',
            startIndex: '0',
            endIndex: '10',
            arsaPayiWeight: '1',
          },
          {
            unitId: 'u-2',
            ownerOrGuestId: 'usr-2',
            startIndex: '0',
            endIndex: '10',
            arsaPayiWeight: '1',
          },
          {
            unitId: 'u-3',
            ownerOrGuestId: 'usr-3',
            startIndex: '0',
            endIndex: '10',
            arsaPayiWeight: '1',
          },
        ],
      };

      const result = computeEpdkSubMeterCostReflection(input);
      expect(result.residualNetKurus).toBe(0n);
      expect(result.residualKdvKurus).toBe(0n);
      expect(result.residualGrossKurus).toBe(0n);

      const netSum = result.allocations.reduce(
        (acc, l) => acc + l.allocatedNetMoney.toKurus(),
        0n,
      );
      expect(netSum).toBe(10001n);
    });

    it('Gate 1: strictly rejects attempted commercial profit markups under EPDK regulations', () => {
      const input: EpdkSubMeterAllocationInput = {
        utilityType: 'THERMAL_GAS_M3',
        masterSupplierInvoiceId: 'inv-gas-002',
        masterInvoiceNetMoney: Money.fromKurus(500000n, 'TRY'),
        masterInvoiceKdvMoney: Money.fromKurus(100000n, 'TRY'),
        masterTotalConsumptionUnits: '500.00',
        attemptedProfitMarkupKurus: 25000n, // Attempted 250.00 TRY markup (forbidden!)
        unitReadings: [
          {
            unitId: 'suite-1',
            ownerOrGuestId: 'usr-10',
            startIndex: '10',
            endIndex: '20',
            arsaPayiWeight: '1',
          },
        ],
      };

      expect(() => computeEpdkSubMeterCostReflection(input)).toThrow(
        EpdkProfitMarkupForbiddenError,
      );
      expect(() => computeEpdkSubMeterCostReflection(input)).toThrow(
        /EPDK_PROFIT_MARKUP_FORBIDDEN/,
      );
    });

    it('Gate 2: rejects negative meter reading deltas (endIndex < startIndex)', () => {
      const input: EpdkSubMeterAllocationInput = {
        utilityType: 'ELECTRICITY_KWH',
        masterSupplierInvoiceId: 'inv-elec-error-01',
        masterInvoiceNetMoney: Money.fromKurus(100000n, 'TRY'),
        masterInvoiceKdvMoney: Money.fromKurus(20000n, 'TRY'),
        masterTotalConsumptionUnits: '100.00',
        unitReadings: [
          {
            unitId: 'u-err',
            ownerOrGuestId: 'usr-err',
            startIndex: '500.00',
            endIndex: '420.00', // Reversed! Negative consumption
            arsaPayiWeight: '1',
          },
        ],
      };

      expect(() => computeEpdkSubMeterCostReflection(input)).toThrow(
        EpdkInvalidNegativeMeterReadingError,
      );
      expect(() => computeEpdkSubMeterCostReflection(input)).toThrow(
        /INVALID_NEGATIVE_METER_READING/,
      );
    });
  });

  // ===========================================================================
  // 2. VUK Art. 231/5 7-Day Invoice Aging & Month-End Boundary Lock
  // ===========================================================================
  describe('2. VUK Art. 231/5 7-Day Invoice Aging & Month-End Boundary Lock Engine', () => {
    it('calculates regular mid-month 7-day statutory deadline without month-end truncation', () => {
      // Checkout completed on Nov 10, 2026 at 11:30 UTC
      const evaluation = evaluateVuk7DayInvoiceAgingDeadline({
        folioId: 'folio-nov-10',
        serviceCompletionTimestampUtc: '2026-11-10T11:30:00.000Z',
        evaluatedAtUtc: '2026-11-12T12:00:00.000Z',
        invoiceGrossMoney: Money.fromKurus(1500000n, 'TRY'), // 15,000.00 TRY
      });

      // 7 days from Nov 10 is Nov 17 at 23:59:59.999 UTC
      expect(evaluation.sevenDayDeadlineUtc.toISOString()).toBe('2026-11-17T23:59:59.999Z');
      expect(evaluation.monthEndDeadlineUtc.toISOString()).toBe('2026-11-30T23:59:59.999Z');
      expect(evaluation.effectiveHardDeadlineUtc.toISOString()).toBe('2026-11-17T23:59:59.999Z');
      expect(evaluation.isMonthEndTruncated).toBe(false);

      // Remaining hours > 24 -> COMPLIANT_OPEN
      expect(evaluation.remainingHours.greaterThan(24)).toBe(true);
      expect(evaluation.status).toBe('COMPLIANT_OPEN');
      expect(evaluation.statutoryPenaltyMoney.toKurus()).toBe(0n);
    });

    it('flags WARNING_UNDER_24H when mid-month deadline is within 24 hours', () => {
      // Evaluated on Nov 17 at 12:00 UTC (11.99 hours before deadline of Nov 17 23:59:59)
      const evaluation = evaluateVuk7DayInvoiceAgingDeadline({
        folioId: 'folio-nov-10-warning',
        serviceCompletionTimestampUtc: '2026-11-10T11:30:00.000Z',
        evaluatedAtUtc: '2026-11-17T12:00:00.000Z',
        invoiceGrossMoney: Money.fromKurus(1500000n, 'TRY'),
      });

      expect(evaluation.isMonthEndTruncated).toBe(false);
      expect(evaluation.remainingHours.lessThanOrEqualTo(24)).toBe(true);
      expect(evaluation.remainingHours.greaterThan(0)).toBe(true);
      expect(evaluation.status).toBe('WARNING_UNDER_24H');
      expect(evaluation.statutoryPenaltyMoney.toKurus()).toBe(0n);
    });

    it('enforces CRITICAL_MONTH_END_LOCK when 7-day window crosses calendar month boundary', () => {
      // Checkout on Nov 27, 2026 (November has 30 days)
      // Service date + 7 days = Dec 4. But under VUK Art. 231/5, invoice CANNOT cross into next month!
      // Therefore, statutory deadline is truncated to Nov 30 at 23:59:59.999 UTC!
      const evaluation = evaluateVuk7DayInvoiceAgingDeadline({
        folioId: 'folio-nov-27-monthend',
        serviceCompletionTimestampUtc: '2026-11-27T14:00:00.000Z',
        evaluatedAtUtc: '2026-11-30T10:00:00.000Z', // 14 hours before month end
        invoiceGrossMoney: Money.fromKurus(5000000n, 'TRY'), // 50,000.00 TRY
      });

      expect(evaluation.sevenDayDeadlineUtc.toISOString()).toBe('2026-12-04T23:59:59.999Z');
      expect(evaluation.monthEndDeadlineUtc.toISOString()).toBe('2026-11-30T23:59:59.999Z');
      expect(evaluation.effectiveHardDeadlineUtc.toISOString()).toBe('2026-11-30T23:59:59.999Z');
      expect(evaluation.isMonthEndTruncated).toBe(true);

      // Evaluated on Nov 30 morning (< 24h before month-end lock)
      expect(evaluation.remainingHours.lessThanOrEqualTo(24)).toBe(true);
      expect(evaluation.status).toBe('CRITICAL_MONTH_END_LOCK');
      expect(evaluation.statutoryPenaltyMoney.toKurus()).toBe(0n);
    });

    it('computes VUK Art. 353/1 10% penalty when deadline is breached (greater than floor)', () => {
      // Checkout on Nov 27, deadline was Nov 30 23:59:59. Evaluated on Dec 1 09:00 (breached!)
      const evaluation = evaluateVuk7DayInvoiceAgingDeadline({
        folioId: 'folio-breached-large',
        serviceCompletionTimestampUtc: '2026-11-27T14:00:00.000Z',
        evaluatedAtUtc: '2026-12-01T09:00:00.000Z',
        invoiceGrossMoney: Money.fromKurus(10000000n, 'TRY'), // 100,000.00 TRY
      });

      expect(evaluation.status).toBe('VUK_ART231_BREACHED_USULSUZLUK');
      expect(evaluation.remainingHours.isNegative()).toBe(true);

      // 10% of 100,000.00 TRY is 10,000.00 TRY (1,000,000 kuruş) > default floor (340,000 kuruş)
      expect(evaluation.statutoryPenaltyMoney.toKurus()).toBe(1000000n);
      expect(evaluation.penaltyCalculationDetail?.appliedRule).toBe('TEN_PERCENT_OF_GROSS');
      expect(evaluation.statutoryCitation).toContain('353/1');
    });

    it('enforces VUK Art. 353/1 statutory floor penalty when 10% is below the minimum floor', () => {
      // Small invoice: 2,000.00 TRY gross (200,000 kuruş)
      // 10% is 200.00 TRY (20,000 kuruş). Default floor is 3,400.00 TRY (340,000 kuruş).
      const evaluation = evaluateVuk7DayInvoiceAgingDeadline({
        folioId: 'folio-breached-small',
        serviceCompletionTimestampUtc: '2026-11-27T14:00:00.000Z',
        evaluatedAtUtc: '2026-12-01T09:00:00.000Z',
        invoiceGrossMoney: Money.fromKurus(200000n, 'TRY'),
      });

      expect(evaluation.status).toBe('VUK_ART231_BREACHED_USULSUZLUK');
      expect(evaluation.statutoryPenaltyMoney.toKurus()).toBe(DEFAULT_VUK_353_MINIMUM_PENALTY_KURUS);
      expect(evaluation.penaltyCalculationDetail?.appliedRule).toBe('STATUTORY_MINIMUM_FLOOR');
    });
  });

  // ===========================================================================
  // 3. Ministry of Transport U-ETDS Shuttle Manifest Engine (GX-07)
  // ===========================================================================
  describe('3. TÜRSAB U-ETDS Shuttle & Transfer Manifest Engine (GX-07)', () => {
    const validDriverTckn = '10000000146'; // Valid Turkish TCKN checksum
    const validPassengerTckn = '20000000282'; // Valid Turkish TCKN checksum

    it('builds deterministic XML manifest and SHA-256 digest for hotel shuttle', () => {
      const payload = buildTursabUetdsShuttleManifest({
        manifestId: 'man-shuttle-001',
        licensePlate: '14 AN 001', // Bolu Narven VIP Shuttle
        yetkiBelgesiNo: 'D2.IB.14.0042',
        yetkiBelgesiTuru: 'D2',
        driverTckn: validDriverTckn,
        departureTimestampUtc: '2026-11-12T08:00:00.000Z',
        estimatedArrivalTimestampUtc: '2026-11-12T11:00:00.000Z',
        departureLocation: {
          name: 'Narven Termal Kasaba Bolu',
          latitude: '40.732500',
          longitude: '31.608200',
        },
        arrivalLocation: {
          name: 'Sabiha Gökçen Havalimanı (SAW)',
          latitude: '40.898600',
          longitude: '29.309200',
        },
        passengers: [
          {
            seatNumber: 1,
            firstName: 'Ahmet',
            lastName: 'Yılmaz',
            isTurkishCitizen: true,
            tckn: validPassengerTckn,
          },
          {
            seatNumber: 2,
            firstName: 'Hans',
            lastName: 'Mueller',
            isTurkishCitizen: false,
            passportNumber: 'C12345678',
            nationalityCode: 'DEU',
          },
        ],
      });

      expect(payload.manifestId).toBe('man-shuttle-001');
      expect(payload.normalizedPlate).toBe('14AN001');
      expect(payload.yetkiBelgesiTuru).toBe('D2');
      expect(payload.passengerCount).toBe(2);

      // Verify XML content
      expect(payload.xmlPayload).toContain('<uetdsSeferBildirimi');
      expect(payload.xmlPayload).toContain('<tasitPlaka>14AN001</tasitPlaka>');
      expect(payload.xmlPayload).toContain(`<surucuTckn>${validDriverTckn}</surucuTckn>`);
      expect(payload.xmlPayload).toContain('<kalkisYeri>Narven Termal Kasaba Bolu</kalkisYeri>');
      expect(payload.xmlPayload).toContain('<varisYeri>Sabiha Gökçen Havalimanı (SAW)</varisYeri>');
      expect(payload.xmlPayload).toContain(`<tckn>${validPassengerTckn}</tckn>`);
      expect(payload.xmlPayload).toContain('<pasaportNo>C12345678</pasaportNo>');
      expect(payload.xmlPayload).toContain('<uyruk>DEU</uyruk>');

      // Verify SHA-256 digest integrity
      const expectedDigest = crypto
        .createHash('sha256')
        .update(payload.xmlPayload, 'utf8')
        .digest('hex');
      expect(payload.manifestSha256Digest).toBe(expectedDigest);
      expect(payload.manifestSha256Digest).toHaveLength(64);
    });

    it('rejects invalid Turkish vehicle license plates', () => {
      expect(() =>
        normalizeAndValidateTurkishPlate('INVALID-PLATE-999'),
      ).toThrow(UetdsValidationError);

      expect(() =>
        normalizeAndValidateTurkishPlate('INVALID-PLATE-999'),
      ).toThrow(/INVALID_TURKISH_LICENSE_PLATE/);
    });

    it('rejects invalid driver TCKN with algorithmic checksum error', () => {
      expect(() =>
        buildTursabUetdsShuttleManifest({
          licensePlate: '14 AN 001',
          yetkiBelgesiNo: 'D2.14.001',
          driverTckn: '10000000147', // Checksum error (d11 should be 6, not 7)
          departureTimestampUtc: '2026-11-12T08:00:00.000Z',
          estimatedArrivalTimestampUtc: '2026-11-12T10:00:00.000Z',
          departureLocation: { name: 'A', latitude: 0, longitude: 0 },
          arrivalLocation: { name: 'B', latitude: 0, longitude: 0 },
          passengers: [],
        }),
      ).toThrow(UetdsValidationError);

      expect(() =>
        buildTursabUetdsShuttleManifest({
          licensePlate: '14 AN 001',
          yetkiBelgesiNo: 'D2.14.001',
          driverTckn: '10000000147',
          departureTimestampUtc: '2026-11-12T08:00:00.000Z',
          estimatedArrivalTimestampUtc: '2026-11-12T10:00:00.000Z',
          departureLocation: { name: 'A', latitude: 0, longitude: 0 },
          arrivalLocation: { name: 'B', latitude: 0, longitude: 0 },
          passengers: [],
        }),
      ).toThrow(/INVALID_DRIVER_TCKN/);
    });

    it('rejects foreign passenger with invalid nationality or missing passport', () => {
      expect(() =>
        buildTursabUetdsShuttleManifest({
          licensePlate: '14 AN 001',
          yetkiBelgesiNo: 'D2.14.001',
          driverTckn: validDriverTckn,
          departureTimestampUtc: '2026-11-12T08:00:00.000Z',
          estimatedArrivalTimestampUtc: '2026-11-12T10:00:00.000Z',
          departureLocation: { name: 'A', latitude: 0, longitude: 0 },
          arrivalLocation: { name: 'B', latitude: 0, longitude: 0 },
          passengers: [
            {
              seatNumber: 1,
              firstName: 'John',
              lastName: 'Doe',
              isTurkishCitizen: false,
              passportNumber: '', // Empty passport!
              nationalityCode: 'USA',
            },
          ],
        }),
      ).toThrow(/INVALID_PASSENGER_PASSPORT/);

      expect(() =>
        buildTursabUetdsShuttleManifest({
          licensePlate: '14 AN 001',
          yetkiBelgesiNo: 'D2.14.001',
          driverTckn: validDriverTckn,
          departureTimestampUtc: '2026-11-12T08:00:00.000Z',
          estimatedArrivalTimestampUtc: '2026-11-12T10:00:00.000Z',
          departureLocation: { name: 'A', latitude: 0, longitude: 0 },
          arrivalLocation: { name: 'B', latitude: 0, longitude: 0 },
          passengers: [
            {
              seatNumber: 1,
              firstName: 'John',
              lastName: 'Doe',
              isTurkishCitizen: false,
              passportNumber: 'PASS12345',
              nationalityCode: 'TUR', // Non-citizen cannot have TUR nationality code!
            },
          ],
        }),
      ).toThrow(/INVALID_PASSENGER_NATIONALITY/);
    });
  });

  // ===========================================================================
  // 4. Turkish Law No. 5651 Hotspot Wi-Fi Session Logger (REM-04, REM-10)
  // ===========================================================================
  describe('4. Law No. 5651 Captive-Portal Hotspot Session Logger (REM-04, REM-10)', () => {
    it('creates RFC 3161 canonical log record and chains cryptographic SHA-256 hashes', () => {
      // Session 1: Initial check-in connection
      const session1 = createLaw5651HotspotSessionLog({
        sessionId: 'sess-wifi-001',
        dhcpIp: '10.14.101.45',
        macAddress: 'd4-6a-6a-11-22-33',
        publicWanIp: '195.175.254.10',
        natStartPort: 10000,
        natEndPort: 10100,
        guestIdentityReference: '100*****146',
        roomNumber: 'Villa-204',
        timestampUtc: '2026-11-12T12:00:00.000Z',
      });

      expect(session1.logId).toBe('sess-wifi-001');
      expect(session1.retentionYears).toBe(2);
      expect(session1.canonicalLogLine).toBe(
        'TIMESTAMP=2026-11-12T12:00:00.000Z|MAC=D4:6A:6A:11:22:33|DHCP_IP=10.14.101.45|WAN_IP=195.175.254.10|PORT_RANGE=10000-10100|GUEST=100*****146|ROOM=Villa-204|ACTION=CONNECT',
      );

      // Verify genesis chaining
      const genesisHash = '0000000000000000000000000000000000000000000000000000000000000000';
      const expectedHash1 = crypto
        .createHash('sha256')
        .update(`${genesisHash}:${session1.canonicalLogLine}`, 'utf8')
        .digest('hex');
      expect(session1.chainedHash).toBe(expectedHash1);

      // Session 2: Second connection chained from Session 1
      const session2 = createLaw5651HotspotSessionLog(
        {
          sessionId: 'sess-wifi-002',
          dhcpIp: '192.168.10.88',
          macAddress: 'AA:BB:CC:DD:EE:FF',
          publicWanIp: '195.175.254.10',
          natStartPort: 10101,
          natEndPort: 10200,
          guestIdentityReference: 'C12***78',
          roomNumber: 'Suite-405',
          timestampUtc: '2026-11-12T12:05:00.000Z',
        },
        session1.chainedHash,
      );

      expect(session2.previousLogHash).toBe(session1.chainedHash);
      const expectedHash2 = crypto
        .createHash('sha256')
        .update(`${session1.chainedHash}:${session2.canonicalLogLine}`, 'utf8')
        .digest('hex');
      expect(session2.chainedHash).toBe(expectedHash2);
      expect(session2.statutoryCitation).toContain('5651');
    });

    it('validates IP classification helpers for RFC 1918 private and public WAN ranges', () => {
      // RFC 1918 Private ranges
      expect(isRfc1918PrivateIpv4('10.0.0.1')).toBe(true);
      expect(isRfc1918PrivateIpv4('172.16.5.10')).toBe(true);
      expect(isRfc1918PrivateIpv4('172.31.255.1')).toBe(true);
      expect(isRfc1918PrivateIpv4('192.168.1.100')).toBe(true);

      // Non-private
      expect(isRfc1918PrivateIpv4('8.8.8.8')).toBe(false);
      expect(isRfc1918PrivateIpv4('172.32.1.1')).toBe(false); // Out of 172.16-31 range
      expect(isRfc1918PrivateIpv4('195.175.254.1')).toBe(false);

      // Public WAN IP validation
      expect(isValidPublicIpv4('195.175.254.10')).toBe(true);
      expect(isValidPublicIpv4('8.8.8.8')).toBe(true);
      expect(isValidPublicIpv4('10.0.0.1')).toBe(false); // Private
      expect(isValidPublicIpv4('127.0.0.1')).toBe(false); // Loopback
      expect(isValidPublicIpv4('0.0.0.0')).toBe(false); // Non-routable
    });

    it('rejects non-RFC 1918 private IP for captive-portal DHCP allocation', () => {
      expect(() =>
        createLaw5651HotspotSessionLog({
          dhcpIp: '8.8.8.8', // Public IP cannot be a local DHCP IP!
          macAddress: 'AA:BB:CC:DD:EE:FF',
          publicWanIp: '195.175.254.10',
          natStartPort: 1000,
          natEndPort: 1100,
          guestIdentityReference: '100*****146',
          roomNumber: 'Villa-101',
        }),
      ).toThrow(Law5651ValidationError);

      expect(() =>
        createLaw5651HotspotSessionLog({
          dhcpIp: '8.8.8.8',
          macAddress: 'AA:BB:CC:DD:EE:FF',
          publicWanIp: '195.175.254.10',
          natStartPort: 1000,
          natEndPort: 1100,
          guestIdentityReference: '100*****146',
          roomNumber: 'Villa-101',
        }),
      ).toThrow(/INVALID_5651_DHCP_IP/);
    });

    it('rejects malformed MAC address', () => {
      expect(() => normalizeAndValidateMacAddress('NOT-A-MAC')).toThrow(
        Law5651ValidationError,
      );
      expect(() => normalizeAndValidateMacAddress('NOT-A-MAC')).toThrow(
        /INVALID_5651_MAC_ADDRESS/,
      );
    });

    it('rejects invalid NAT port range (out of range or inverted)', () => {
      expect(() =>
        createLaw5651HotspotSessionLog({
          dhcpIp: '10.0.0.5',
          macAddress: 'AA:BB:CC:DD:EE:FF',
          publicWanIp: '195.175.254.10',
          natStartPort: 5000,
          natEndPort: 4000, // Inverted!
          guestIdentityReference: '100*****146',
          roomNumber: 'Villa-101',
        }),
      ).toThrow(/INVALID_5651_NAT_PORT_RANGE/);
    });

    it('rejects missing guest identity reference or room number', () => {
      expect(() =>
        createLaw5651HotspotSessionLog({
          dhcpIp: '10.0.0.5',
          macAddress: 'AA:BB:CC:DD:EE:FF',
          publicWanIp: '195.175.254.10',
          natStartPort: 1000,
          natEndPort: 2000,
          guestIdentityReference: '', // Empty guest identity
          roomNumber: 'Villa-101',
        }),
      ).toThrow(/INVALID_5651_GUEST_IDENTITY/);
    });
  });
});
