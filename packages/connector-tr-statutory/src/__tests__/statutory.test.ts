import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import crypto from 'node:crypto';
import { Money, Decimal } from '@panoptesh/kernel';
import {
  generateSimulatorRsa2048AndX509Material,
  buildRfc3161TimeStampRespCmsDer,
} from '../../../../tools/hil-hardware-simulators/src/index.js';
import {
  validateTcknChecksum,
  validatePassport,
  submitDualKbsNotification,
  checkKbsPendingEscalations,
  lookupGibMukellefAlias,
  CANONICAL_EFATURA_MUKELLEF_REGISTRY,
  UNREGISTERED_EARSIV_CORPORATE_VKNS,
  registerGibEfaturaMukellef,
  registerGibMukellefVkn,
  unregisterGibEfaturaMukellef,
  lockImmutableEttn,
  validateHealthTourismCode325Exemption,
  buildFinalCheckoutInvoice,
  verifyUblTrXadesBesSignature,
  verifyUblTrXadesSignature,
  generateDevremulkCoolingOffGiderPusulasi,
  IysConsentManager,
  KbsWanTransmitter,
  HealthTourismDocuments,
  HttpKbsSoapTransmitter,
  HttpGibSpecialIntegratorClient,
  buildTursabUetdsShuttleManifest,
  createLaw5651HotspotSessionLog,
  HttpUetdsAndIysClient,
  KamuSmTsaClient,
  KamuSmTsaError,
  encodeRfc3161TimeStampReqDer,
  extractSha256DigestFromTimeStampReqDer,
  verifyRfc3161TimestampTokenDer,
  buildMaliMuhurRsa2048AndX509Material,
  Pkcs11MaliMuhurSigner,
  MaliMuhurSignerError,
} from '../index.js';

describe('@panoptesh/connector-tr-statutory: KBS, UBL-TR 1.2 & İYS Connector', () => {
  let testMaliMuhurMaterial: {
    privateKeyPem: string;
    publicKeyPem: string;
    x509CertBase64: string;
  };
  let prevMaliMuhurPriv: string | undefined;
  let prevMaliMuhurPub: string | undefined;
  let prevMaliMuhurCert: string | undefined;

  beforeAll(() => {
    prevMaliMuhurPriv = process.env['PANOPTESH_MALI_MUHUR_PRIVATE_KEY_PEM'];
    prevMaliMuhurPub = process.env['PANOPTESH_MALI_MUHUR_PUBLIC_KEY_PEM'];
    prevMaliMuhurCert = process.env['PANOPTESH_MALI_MUHUR_CERT_BASE64'];
    const simKeys = generateSimulatorRsa2048AndX509Material('Narven Test Mali Muhur');
    process.env['PANOPTESH_MALI_MUHUR_PRIVATE_KEY_PEM'] = simKeys.privateKeyPem;
    process.env['PANOPTESH_MALI_MUHUR_PUBLIC_KEY_PEM'] = simKeys.publicKeyPem;
    process.env['PANOPTESH_MALI_MUHUR_CERT_BASE64'] = simKeys.x509CertBase64;
    testMaliMuhurMaterial = buildMaliMuhurRsa2048AndX509Material();
  });

  afterAll(() => {
    if (prevMaliMuhurPriv === undefined) delete process.env['PANOPTESH_MALI_MUHUR_PRIVATE_KEY_PEM'];
    else process.env['PANOPTESH_MALI_MUHUR_PRIVATE_KEY_PEM'] = prevMaliMuhurPriv;
    if (prevMaliMuhurPub === undefined) delete process.env['PANOPTESH_MALI_MUHUR_PUBLIC_KEY_PEM'];
    else process.env['PANOPTESH_MALI_MUHUR_PUBLIC_KEY_PEM'] = prevMaliMuhurPub;
    if (prevMaliMuhurCert === undefined) delete process.env['PANOPTESH_MALI_MUHUR_CERT_BASE64'];
    else process.env['PANOPTESH_MALI_MUHUR_CERT_BASE64'] = prevMaliMuhurCert;
  });

  const makeMockKbsTransmitter = (): KbsWanTransmitter => ({
    transmitPrimary: vi.fn().mockResolvedValue({ acknowledged: true, statusCode: 'KBS_ACK_200' }),
    transmitCellular4g: vi.fn().mockResolvedValue({ acknowledged: true, statusCode: 'KBS_4G_ACK_200' }),
  });
  // ===========================================================================
  // 1. Dual KBS Routing, TCKN Checksum & Passport Validation
  // ===========================================================================
  describe('1. Dual KBS Jurisdiction Routing & Identity Validation', () => {
    it('validates Turkish Republic TCKN official checksum algorithm accurately', () => {
      // Valid algorithmic TCKNs
      // Let's test standard algorithmic valid TCKNs:
      // E.g. 10000000146: d1..d9 = 1,0,0,0,0,0,0,0,1. oddSum=2, evenSum=0. d10=((2*7)-0)%10 = 4. sum10=1+0+0+0+0+0+0+0+1+4=6. d11=6.
      expect(validateTcknChecksum('10000000146')).toBe(true);

      // Invalid TCKNs:
      expect(validateTcknChecksum('00000000146')).toBe(false); // Starts with 0
      expect(validateTcknChecksum('10000000147')).toBe(false); // Wrong d11
      expect(validateTcknChecksum('10000000156')).toBe(false); // Wrong d10
      expect(validateTcknChecksum('12345')).toBe(false); // Too short
      expect(validateTcknChecksum('ABCDEFGHIJK')).toBe(false); // Non-digit
    });

    it('validates foreigner passport and 3-letter nationality code', () => {
      expect(validatePassport('C12345678', 'DEU')).toBe(true);
      expect(validatePassport('GB98765432', 'GBR')).toBe(true);
      expect(validatePassport('123', 'DEU')).toBe(false); // Too short
      expect(validatePassport('C12345678', 'TUR')).toBe(false); // Turkish citizens cannot use passport in KBS
      expect(validatePassport('C12345678', 'DE')).toBe(false); // Must be 3-letter ISO
    });

    it('routes guest notification to EGM Polis with EMNIYET_GENEL_MUDURLUGU tag', async () => {
      const transmitter = makeMockKbsTransmitter();
      const result = await submitDualKbsNotification(
        {
          jurisdiction: 'EGM_POLIS',
          facilityCode: 'FAC-ANTALYA-01',
          stayId: 'stay-egm-771',
          roomNumber: '1042',
          operationType: 'GIRIS',
          notificationTimestamp: new Date('2026-11-12T14:30:00Z'),
          guests: [
            {
              tcknOrPassport: '10000000146',
              isTurkishCitizen: true,
              firstName: 'Ahmet',
              lastName: 'Yilmaz',
              birthDate: new Date('1985-05-20'),
              nationalityCode: 'TUR',
              gender: 'M',
            },
          ],
        },
        transmitter,
      );

      expect(transmitter.transmitPrimary).toHaveBeenCalledTimes(1);
      expect(result.jurisdiction).toBe('EGM_POLIS');
      expect(result.kbsAuthority).toBe('EMNIYET_GENEL_MUDURLUGU');
      expect(result.xmlPayload).toContain('kbsAuthority="EMNIYET_GENEL_MUDURLUGU"');
      expect(result.xmlPayload).toContain('<KimlikTuru>TC_KIMLIK_KARTI</KimlikTuru>');
      expect(result.isCellular4gFallback).toBe(false);
      expect(result.networkRoute).toBe('PRIMARY_WAN_FIBER');
    });

    it('routes guest notification to Jandarma with JANDARMA_GENEL_KOMUTANLIGI tag', async () => {
      const transmitter = makeMockKbsTransmitter();
      const result = await submitDualKbsNotification(
        {
          jurisdiction: 'JANDARMA',
          facilityCode: 'FAC-BODRUM-J02',
          stayId: 'stay-jan-882',
          roomNumber: 'Villa-7',
          operationType: 'GIRIS',
          notificationTimestamp: new Date('2026-11-12T15:00:00Z'),
          guests: [
            {
              tcknOrPassport: 'P98765432',
              isTurkishCitizen: false,
              firstName: 'Hans',
              lastName: 'Mueller',
              birthDate: new Date('1978-08-14'),
              nationalityCode: 'DEU',
              gender: 'M',
            },
          ],
        },
        transmitter,
      );

      expect(transmitter.transmitPrimary).toHaveBeenCalledTimes(1);
      expect(result.jurisdiction).toBe('JANDARMA');
      expect(result.kbsAuthority).toBe('JANDARMA_GENEL_KOMUTANLIGI');
      expect(result.xmlPayload).toContain('kbsAuthority="JANDARMA_GENEL_KOMUTANLIGI"');
      expect(result.xmlPayload).toContain('<KimlikTuru>YABANCI_PASAPORT</KimlikTuru>');
    });

    it('enforces accompanied parent/guardian identity registration for minor guests and rejects omitted transmitter', async () => {
      await expect(
        submitDualKbsNotification(
          {
            jurisdiction: 'EGM_POLIS',
            facilityCode: 'FAC-01',
            stayId: 'stay-minor-err',
            roomNumber: '201',
            operationType: 'GIRIS',
            notificationTimestamp: new Date(),
            guests: [
              {
                tcknOrPassport: '10000000146',
                isTurkishCitizen: true,
                firstName: 'Can',
                lastName: 'Yilmaz',
                birthDate: new Date('2018-06-15'),
                nationalityCode: 'TUR',
                gender: 'M',
                isMinor: true,
                // Missing parentTcknOrPassport
              },
            ],
          },
          makeMockKbsTransmitter(),
        ),
      ).rejects.toThrow('Minor guest Can Yilmaz must have accompanied parent/guardian identity registered.');

      await expect(
        submitDualKbsNotification(
          {
            jurisdiction: 'EGM_POLIS',
            facilityCode: 'FAC-01',
            stayId: 'stay-no-tx',
            roomNumber: '201',
            operationType: 'GIRIS',
            notificationTimestamp: new Date(),
            guests: [
              {
                tcknOrPassport: '10000000146',
                isTurkishCitizen: true,
                firstName: 'Ahmet',
                lastName: 'Yilmaz',
                birthDate: new Date('1985-05-20'),
                nationalityCode: 'TUR',
                gender: 'M',
              },
            ],
          },
          undefined as unknown as KbsWanTransmitter,
        ),
      ).rejects.toThrow('KBS_TRANSMITTER_REQUIRED');
    });
  });

  // ===========================================================================
  // 2. Automatic Secondary 4G Cellular Modem Failover
  // ===========================================================================
  describe('2. Automatic 4G Cellular Modem Failover on Primary WAN Timeout', () => {
    it('automatically switches transmission route to 4G cellular modem on primary timeout', async () => {
      const mockTransmitter: KbsWanTransmitter = {
        transmitPrimary: vi.fn().mockRejectedValue(new Error('ETIMEDOUT: Primary Fiber WAN unreachable')),
        transmitCellular4g: vi.fn().mockResolvedValue({ acknowledged: true, statusCode: 'KBS_4G_ACK_200' }),
      };

      const result = await submitDualKbsNotification(
        {
          jurisdiction: 'JANDARMA',
          facilityCode: 'FAC-RURAL-03',
          stayId: 'stay-4g-failover-01',
          roomNumber: 'Bungalow-3',
          operationType: 'GIRIS',
          notificationTimestamp: new Date('2026-11-12T16:00:00Z'),
          guests: [
            {
              tcknOrPassport: '10000000146',
              isTurkishCitizen: true,
              firstName: 'Mehmet',
              lastName: 'Demir',
              birthDate: new Date('1990-01-01'),
              nationalityCode: 'TUR',
              gender: 'M',
            },
          ],
        },
        mockTransmitter,
      );

      expect(mockTransmitter.transmitPrimary).toHaveBeenCalledTimes(1);
      expect(mockTransmitter.transmitCellular4g).toHaveBeenCalledTimes(1);
      expect(result.isCellular4gFallback).toBe(true);
      expect(result.networkRoute).toBe('CELLULAR_4G_FAILOVER');
      expect(result.statusCode).toBe('KBS_4G_ACK_200');
      expect(result.message).toContain('Successfully failed over to 4G Cellular Modem');
    });
  });

  // ===========================================================================
  // 3. Unacknowledged Rows > 120 Minutes Escalation to P1 Alert (EXEC-01B W06)
  // ===========================================================================
  describe('3. KBS Unacknowledged > 120 Minutes Escalation (EXEC-01B W06)', () => {
    it('escalates unacknowledged rows older than 120 minutes to P1 critical alert under Law 1774', () => {
      const now = new Date('2026-11-12T18:00:00Z');
      const pendingRows = [
        {
          rowId: 'row-fresh-30m',
          stayId: 'stay-001',
          guestName: 'Ali Vural',
          roomNumber: '101',
          jurisdiction: 'EGM_POLIS' as const,
          submittedAt: new Date('2026-11-12T17:30:00Z'), // 30 mins ago
          acknowledged: false,
        },
        {
          rowId: 'row-stale-135m',
          stayId: 'stay-002',
          guestName: 'Serkan Kaya',
          roomNumber: '202',
          jurisdiction: 'JANDARMA' as const,
          submittedAt: new Date('2026-11-12T15:45:00Z'), // 135 mins ago (> 120m)
          acknowledged: false,
        },
        {
          rowId: 'row-acked-150m',
          stayId: 'stay-003',
          guestName: 'Burak Ozturk',
          roomNumber: '303',
          jurisdiction: 'EGM_POLIS' as const,
          submittedAt: new Date('2026-11-12T15:30:00Z'),
          acknowledged: true, // Acknowledged, no alert
        },
      ];

      const alerts = checkKbsPendingEscalations(pendingRows, now);

      expect(alerts).toHaveLength(1);
      const alert = alerts[0]!;
      expect(alert.rowId).toBe('row-stale-135m');
      expect(alert.guestName).toBe('Serkan Kaya');
      expect(alert.priority).toBe('P1_CRITICAL');
      expect(alert.statutoryViolationCode).toBe('EXEC-01B_W06_LAW_1774_BREACH');
      expect(alert.unacknowledgedMinutesDecimal.toNumber()).toBe(135);
      expect(alert.message).toContain('CRITICAL P1 ALERT');
      expect(alert.message).toContain('135 minutes');
    });
  });

  // ===========================================================================
  // 4. GİB Mükellef Lookup & Immutable ETTN Locking
  // ===========================================================================
  describe('4. GİB Mükellef Alias Resolution & Immutable ETTN Locking', () => {
    it('resolves corporate VKN to TICARIFATURA and individual TCKN to EARSIVFATURA', () => {
      const corporate = lookupGibMukellefAlias('3810012345');
      expect(corporate.isEFaturaRegistered).toBe(true);
      expect(corporate.documentProfile).toBe('TICARIFATURA');
      expect(corporate.defaultMailboxAlias).toBe('urn:mail:defaultpk@3810012345.gib.gov.tr');

      const retailGuest = lookupGibMukellefAlias('10000000146');
      expect(retailGuest.isEFaturaRegistered).toBe(false);
      expect(retailGuest.documentProfile).toBe('EARSIVFATURA');
    });

    it('locks immutable ETTN UUIDv4 preserving identical UUID on subsequent calls', () => {
      const ettn1 = lockImmutableEttn('INV-2026-0001');
      expect(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ettn1)).toBe(true);

      // Re-invoking with existing ETTN locks and returns identical UUID
      const ettn2 = lockImmutableEttn('INV-2026-0001', ettn1);
      expect(ettn2).toBe(ettn1);
    });

    it('resolves all 4 canonical Narven operating VKNs to isEFaturaRegistered: true (TICARIFATURA)', () => {
      const narvenVkns = ['9990001111', '9990002222', '9990003333', '9990004444'];
      for (const vkn of narvenVkns) {
        expect(CANONICAL_EFATURA_MUKELLEF_REGISTRY.has(vkn)).toBe(true);
        const result = lookupGibMukellefAlias(vkn);
        expect(result.taxIdentifier).toBe(vkn);
        expect(result.isEFaturaRegistered).toBe(true);
        expect(result.documentProfile).toBe('TICARIFATURA');
        expect(result.defaultMailboxAlias).toBe(`urn:mail:defaultpk@${vkn}.gib.gov.tr`);
      }
    });

    it('resolves unregistered corporate VKNs to isEFaturaRegistered: false (EARSIVFATURA)', () => {
      for (const unregVkn of UNREGISTERED_EARSIV_CORPORATE_VKNS) {
        const result = lookupGibMukellefAlias(unregVkn);
        expect(result.taxIdentifier).toBe(unregVkn);
        expect(result.isEFaturaRegistered).toBe(false);
        expect(result.documentProfile).toBe('EARSIVFATURA');
        expect(result.defaultMailboxAlias).toBeUndefined();
      }
    });

    it('supports dynamic registration and unregistration of e-Fatura taxpayers', () => {
      const customVkn = '9990008888';
      const customAlias = 'urn:mail:accounting@narventhermal.com.tr';

      // Initially not in canonical registry and starts with 999 -> unregistered if in set or not in canonical
      registerGibEfaturaMukellef(customVkn, customAlias);
      const regResult = lookupGibMukellefAlias(customVkn);
      expect(regResult.isEFaturaRegistered).toBe(true);
      expect(regResult.documentProfile).toBe('TICARIFATURA');
      expect(regResult.defaultMailboxAlias).toBe(customAlias);

      // Unregister
      unregisterGibEfaturaMukellef(customVkn);
      const unregResult = lookupGibMukellefAlias(customVkn);
      expect(unregResult.isEFaturaRegistered).toBe(false);
      expect(unregResult.documentProfile).toBe('EARSIVFATURA');
    });
  });

  // ===========================================================================
  // 5. Code 325 Health Tourism 8-Document Exemption Gate (KDVK Art. 13/l)
  // ===========================================================================
  describe('5. Code 325 (KDVK Art. 13/l) Health Tourism Gate', () => {
    const valid8Docs: HealthTourismDocuments = {
      health_tourism_authorization_cert: true,
      passport_copy: true,
      inbound_flight_ticket_or_boarding_pass: true,
      treatment_summary_epicrisis: true,
      licensed_physician_signature: true,
      fx_bank_receipt_dab: true,
      cross_border_payment_proof: true,
      service_breakdown_detail: true,
    };

    it('approves Code 325 0% KDV exemption when all 8 statutory documents are present', () => {
      const result = validateHealthTourismCode325Exemption(valid8Docs);
      expect(result.isExempt).toBe(true);
      expect(result.taxExemptionCode).toBe('325');
      expect(result.statutoryCitation).toContain('3065 sayılı KDVK Madde 13/l');
      expect(result.missingDocumentKeys).toHaveLength(0);
    });

    it('blocks Code 325 exemption when even 1 document is missing', () => {
      const incompleteDocs: HealthTourismDocuments = {
        ...valid8Docs,
        fx_bank_receipt_dab: false, // Missing DAB
      };

      const result = validateHealthTourismCode325Exemption(incompleteDocs);
      expect(result.isExempt).toBe(false);
      expect(result.taxExemptionCode).toBeUndefined();
      expect(result.missingDocumentKeys).toContain('fx_bank_receipt_dab');
      expect(result.rejectionReason).toContain('Missing 1 statutory health tourism');
    });
  });

  // ===========================================================================
  // 6. Final Checkout Invoice with Prior GMP-3 YN ÖKC Receipt Deduction
  // ===========================================================================
  describe('6. Final Checkout Invoice with Prior ÖKC Deduction', () => {
    it('deducts prior ÖKC cash register receipts on final e-Fatura to eliminate double-taxation', () => {
      const baseAccommodation = Money.from('20000.00', 'TRY');
      const priorOkcReceipts = [
        {
          receiptNumber: '0042',
          zNumber: '0189',
          fiscalDate: new Date('2026-11-10'),
          receiptMoney: Money.from('3000.00', 'TRY'),
          kdvMoney: Money.from('300.00', 'TRY'),
          deviceSerial: 'PAX-A910-001',
        },
        {
          receiptNumber: '0043',
          zNumber: '0189',
          fiscalDate: new Date('2026-11-11'),
          receiptMoney: Money.from('2000.00', 'TRY'),
          kdvMoney: Money.from('200.00', 'TRY'),
          deviceSerial: 'PAX-A910-001',
        },
      ];

      const invoice = buildFinalCheckoutInvoice({
        invoiceRef: 'INV-CHECKOUT-7701',
        guestVknOrTckn: '3810012345',
        invoiceDate: new Date('2026-11-12'),
        grossAccommodationBaseMoney: baseAccommodation,
        statutoryKvRateDecimal: new Decimal('0.02'), // 2% KV
        statutoryKdvRateDecimal: new Decimal('0.10'), // 10% KDV
        priorOkcReceipts,
      });

      // 1. Unadjusted: Base: 20000. KV (2%): 400. KDV (10%): 2000. Total Gross: 22400.
      expect(invoice.unadjustedGrossMoney.amount.toFixed(2)).toBe('22400.00');

      // 2. Prior ÖKC: 3000 + 2000 = 5000.00 TRY
      expect(invoice.priorOkcPrepaymentsDeductionMoney.amount.toFixed(2)).toBe('5000.00');

      // 3. Net Payable on final e-Fatura: 22400 - 5000 = 17400.00 TRY
      expect(invoice.netInvoicePayableMoney.amount.toFixed(2)).toBe('17400.00');

      // 4. Prepayment XML tags generated
      expect(invoice.ublTrPrepaymentFragments).toHaveLength(2);
      expect(invoice.ublTrPrepaymentFragments[0]).toContain('<cbc:ID>ÖKC-0042/Z-0189</cbc:ID>');
      expect(invoice.ublTrPrepaymentFragments[0]).toContain('<cbc:PaidAmount currencyID="TRY">3000.00</cbc:PaidAmount>');
      expect(invoice.ublTrXmlSummary).toContain('<cbc:PrepaidAmount currencyID="TRY">5000.00</cbc:PrepaidAmount>');
      expect(invoice.ublTrXmlSummary).toContain('<cbc:PayableAmount currencyID="TRY">17400.00</cbc:PayableAmount>');
    });
  });

  // ===========================================================================
  // 7. Statutory Gider Pusulası for TKHK Art. 50 Devremülk Cooling-Off Refund
  // ===========================================================================
  describe('7. Statutory Gider Pusulası for Devremülk Cooling-Off Refund', () => {
    it('generates statutory Gider Pusulası with 0% withholding for 14-day timeshare withdrawal', () => {
      const refund = Money.from('75000.00', 'TRY');
      const gp = generateDevremulkCoolingOffGiderPusulasi({
        contractNumber: 'DVR-2026-W34-012',
        contractDate: new Date('2026-11-01'),
        consumerTckn: '10000000146',
        consumerName: 'Ahmet Yilmaz',
        withdrawalNoticeDate: new Date('2026-11-10'), // Day 9 (within 14-day statutory period)
        refundMoney: refund,
        returnedPromissoryNotesCount: 12,
      });

      expect(gp.contractNumber).toBe('DVR-2026-W34-012');
      expect(gp.refundMoney.amount.toFixed(2)).toBe('75000.00');
      expect(gp.statutoryWithholdingMoney.amount.toFixed(2)).toBe('0.00');
      expect(gp.statutoryLegalBasis).toBe('TKHK_ART_50_DEVREMULK_CAYMA_HAKKI');
      expect(gp.xmlDocument).toContain('6502 sayili TKHK Madde 50 Devremulk Cayma Hakki Iadesi');
      expect(gp.xmlDocument).toContain('<cbc:PayableAmount currencyID="TRY">75000.00</cbc:PayableAmount>');
    });
  });

  // ===========================================================================
  // 8. Law 6563 İYS (İleti Yönetim Sistemi) Pre-Send Marketing Block
  // ===========================================================================
  describe('8. Law 6563 İYS Client & Pre-Send Marketing Block', () => {
    it('blocks marketing dispatch when recipient has revoked consent (RET) or not found', () => {
      const iys = new IysConsentManager();

      // Recipient 1 has explicit RET
      iys.syncConsent({
        recipientIdentifier: '+905321112233',
        recipientType: 'BIREYSEL',
        channel: 'SMS',
        status: 'RET',
        consentDate: new Date('2026-11-01'),
        source: 'RECEPTION',
      });

      // Recipient 2 has active ONAY
      iys.syncConsent({
        recipientIdentifier: '+905329998877',
        recipientType: 'BIREYSEL',
        channel: 'SMS',
        status: 'ONAY',
        consentDate: new Date('2026-11-05'),
        source: 'WEB',
      });

      // Check recipient 1: Must be BLOCKED
      const query1 = iys.validateMarketingDispatchConsent({
        recipientIdentifier: '+905321112233',
        channel: 'SMS',
        campaignCode: 'BLACK_FRIDAY_EARLY_BIRD',
      });
      expect(query1.permitted).toBe(false);
      expect(query1.status).toBe('RET');
      expect(query1.restrictionReason).toContain('BLOCKED_BY_IYS_CONSENT');

      // Check recipient 2: Must be PERMITTED
      const query2 = iys.validateMarketingDispatchConsent({
        recipientIdentifier: '+905329998877',
        channel: 'SMS',
        campaignCode: 'BLACK_FRIDAY_EARLY_BIRD',
      });
      expect(query2.permitted).toBe(true);
      expect(query2.status).toBe('ONAY');

      // Check unverified recipient 3: Must be BLOCKED by default
      const query3 = iys.validateMarketingDispatchConsent({
        recipientIdentifier: '+905550001122',
        channel: 'SMS',
        campaignCode: 'BLACK_FRIDAY_EARLY_BIRD',
      });
      expect(query3.permitted).toBe(false);
      expect(query3.restrictionReason).toContain('BLOCKED_BY_IYS_CONSENT');
    });
  });

  // ===========================================================================
  // 9. Full UBL-TR 1.2.1 + XAdES-BES XML & Real Fetch HTTP/SOAP Clients
  // ===========================================================================
  describe('9. Schema-Complete UBL-TR 1.2.1 XML + XAdES-BES & Wire Transports', () => {
    it('generates full UBL-TR 1.2.1 XML with XAdES-BES signature, supplier/customer parties, TaxTotal (0015 & 0059), and InvoiceLine', () => {
      const invoice = buildFinalCheckoutInvoice({
        invoiceRef: 'INV-UBL-FULL-2026-01',
        guestVknOrTckn: '9990001111',
        invoiceDate: new Date('2026-11-16T10:00:00Z'),
        grossAccommodationBaseMoney: Money.from('10000.00', 'TRY'),
        statutoryKvRateDecimal: new Decimal('0.02'),
        statutoryKdvRateDecimal: new Decimal('0.10'),
        priorOkcReceipts: [],
      });

      const xml = invoice.ublTrXmlSummary;
      expect(xml).toContain('<ds:Signature Id="Signature_INV-UBL-FULL-2026-01">');
      expect(xml).toContain('<ds:SignatureMethod Algorithm="http://www.w3.org/2001/04/xmldsig-more#rsa-sha256"></ds:SignatureMethod>');
      expect(xml).toContain('<ds:DigestValue>');
      expect(xml).toContain('<xades:QualifyingProperties');
      expect(xml).toContain('<cac:Signature>');
      expect(xml).toContain('<cac:AccountingSupplierParty>');
      expect(xml).toContain('<cbc:ID schemeID="VKN">9990001111</cbc:ID>');
      expect(xml).toContain('<cac:AccountingCustomerParty>');
      expect(xml).toContain('<cbc:ID schemeID="VKN_OR_TCKN">9990001111</cbc:ID>');
      expect(xml).toContain('<cac:TaxTotal>');
      expect(xml).toContain('<cbc:TaxTypeCode>0015</cbc:TaxTypeCode>');
      expect(xml).toContain('<cbc:TaxTypeCode>0059</cbc:TaxTypeCode>');
      expect(xml).toContain('<cac:InvoiceLine>');
      expect(xml).toContain('<cbc:InvoicedQuantity unitCode="DAY">1</cbc:InvoicedQuantity>');
    });

    it('dispatches SOAP 1.2 KBS notifications via HttpKbsSoapTransmitter and fails over to 4G endpoint', async () => {
      const fetchCalls: Array<{ url: string; headers: Record<string, string>; body: string }> = [];
      const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        fetchCalls.push({
          url,
          headers: (init?.headers ?? {}) as Record<string, string>,
          body: String(init?.body ?? ''),
        });
        if (url.includes('primary')) {
          return new Response('Service Unavailable', { status: 503 });
        }
        return new Response('<soap12:Envelope><Status>OK</Status></soap12:Envelope>', { status: 200 });
      }) as unknown as typeof fetch;

      const soapTransmitter = new HttpKbsSoapTransmitter({
        primaryEndpointUrl: 'https://kbs-primary.egm.gov.tr/soap',
        cellular4gEndpointUrl: 'https://kbs-4g.egm.gov.tr/soap',
        facilityCode: 'NARVEN-BOLU-01',
        operatorTckn: '10000000146',
        operatorPassword: 'TEST_KBS_SOAP_PASSWORD',
        fetchImpl: mockFetch,
      });

      const res = await submitDualKbsNotification(
        {
          jurisdiction: 'JANDARMA',
          facilityCode: 'NARVEN-BOLU-01',
          stayId: 'stay-soap-01',
          roomNumber: 'B-204',
          operationType: 'GIRIS',
          notificationTimestamp: new Date('2026-11-16T12:00:00Z'),
          guests: [
            {
              tcknOrPassport: '10000000146',
              isTurkishCitizen: true,
              firstName: 'Zeynep',
              lastName: 'Kaya',
              birthDate: new Date('1992-04-10'),
              nationalityCode: 'TUR',
              gender: 'F',
            },
          ],
        },
        soapTransmitter,
      );

      expect(res.isCellular4gFallback).toBe(true);
      expect(res.statusCode).toBe('KBS_4G_ACK_200');
      expect(fetchCalls).toHaveLength(2);
      expect(fetchCalls[0]!.headers['Content-Type']).toContain('application/soap+xml');
      expect(fetchCalls[0]!.headers['X-KBS-Facility-Code']).toBe('NARVEN-BOLU-01');
      expect(fetchCalls[1]!.body).toContain('<soap12:Envelope');
    });

    it('dispatches UBL-TR 1.2.1 invoices and queries MukellefListesi via HttpGibSpecialIntegratorClient', async () => {
      const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/ubl/send')) {
          return new Response(
            JSON.stringify({ statusCode: 'GIB_1200_ZARF_ISLENDI', integratorAckId: 'ACK-991122' }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({
            taxIdentifier: '9990001111',
            isEFaturaRegistered: true,
            documentProfile: 'TICARIFATURA',
          }),
          { status: 200 },
        );
      }) as unknown as typeof fetch;

      const gibClient = new HttpGibSpecialIntegratorClient({
        integratorBaseUrl: 'https://gib-integrator.example.com',
        bearerToken: 'TEST_TOKEN_123',
        fetchImpl: mockFetch,
      });

      const sendRes = await gibClient.sendUblInvoice({
        ettn: 'e1a2b3c4-d5e6-4f7a-8b9c-0d1e2f3a4b5c',
        documentProfile: 'TICARIFATURA',
        receiverVknOrTckn: '9990001111',
        ublXml: '<Invoice/>',
      });
      expect(sendRes.wireDispatched).toBe(true);
      expect(sendRes.integratorAckId).toBe('ACK-991122');

      const mukellef = await gibClient.queryMukellefListesi('9990001111');
      expect(mukellef.isEFaturaRegistered).toBe(true);
      expect(mukellef.documentProfile).toBe('TICARIFATURA');
    });

    it('dispatches U-ETDS SOAP manifests, İYS consents, and KamuSM RFC 3161 Law 5651 timestamps over fetchImpl', async () => {
      const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('uetds')) {
          return new Response('<soapenv:Envelope><uetdsSeferReferansNo>UETDS-2026-7788</uetdsSeferReferansNo></soapenv:Envelope>', {
            status: 200,
          });
        }
        if (url.includes('/consents')) {
          return new Response(JSON.stringify({ transactionId: 'IYS-TX-8899', status: 'ONAY' }), {
            status: 200,
          });
        }
        const rawTsq =
          init?.body instanceof Uint8Array
            ? Buffer.from(init.body)
            : typeof init?.body === 'string'
              ? Buffer.from(init.body, 'binary')
              : Buffer.alloc(0);
        const extractedDigest = extractSha256DigestFromTimeStampReqDer(rawTsq);
        const respCmsDer = buildRfc3161TimeStampRespCmsDer({
          sha256HashHex: extractedDigest
            ? extractedDigest.toString('hex')
            : 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        });
        return new Response(new Uint8Array(respCmsDer), {
          status: 200,
          headers: { 'content-type': 'application/timestamp-reply' },
        });
      }) as unknown as typeof fetch;

      const uetdsIysClient = new HttpUetdsAndIysClient({
        iysCode: '112233',
        brandCode: '445566',
        bearerToken: 'test-iys-bearer-token',
        fetchImpl: mockFetch,
      });

      const manifest = buildTursabUetdsShuttleManifest({
        licensePlate: '14ABC123',
        yetkiBelgesiNo: 'D2.14.0099',
        driverTckn: '10000000146',
        departureTimestampUtc: '2026-11-16T08:00:00Z',
        estimatedArrivalTimestampUtc: '2026-11-16T10:30:00Z',
        departureLocation: { name: 'Narven Resort', latitude: '40.712345', longitude: '31.581234' },
        arrivalLocation: { name: 'Esenboga Airport', latitude: '40.128056', longitude: '32.995000' },
        passengers: [
          {
            seatNumber: 1,
            firstName: 'Ahmet',
            lastName: 'Yilmaz',
            isTurkishCitizen: true,
            tckn: '10000000146',
          },
        ],
      });

      const soapRes = await uetdsIysClient.submitUetdsShuttleManifestSoap(manifest);
      expect(soapRes.wireDispatched).toBe(true);
      expect(soapRes.uetdsRefNo).toBe('UETDS-2026-7788');

      const iysRes = await uetdsIysClient.pushIysConsentMutation({
        recipient: '+905321112233',
        type: 'MESAJ',
        source: 'HS_WEB',
        status: 'ONAY',
        consentDate: '2026-11-16 10:00:00',
        recipientType: 'BIREYSEL',
      });
      expect(iysRes.wireDispatched).toBe(true);
      expect(iysRes.transactionId).toBe('IYS-TX-8899');

      const log5651 = createLaw5651HotspotSessionLog({
        dhcpIp: '192.168.10.45',
        macAddress: 'AA:BB:CC:DD:EE:FF',
        publicWanIp: '212.156.10.20',
        natStartPort: 10000,
        natEndPort: 10500,
        guestIdentityReference: '100*****146',
        roomNumber: 'Villa-12',
      });
      const tsaClient = new KamuSmTsaClient({ fetchImpl: mockFetch });
      const tsaRes = await tsaClient.timestampLaw5651Log(log5651);
      expect(tsaRes.wireDispatched).toBe(true);
      expect(tsaRes.rfc3161TokenBase64).toBeTruthy();
      expect(tsaRes.tsqDerHex.startsWith('30')).toBe(true);
      expect(tsaRes.tsqDerHex).toContain('0609608648016503040201');
    });

    it('verifies real RSA-2048 XAdES-BES signatures and rejects tampered invoice XML or SignatureValue', () => {
      const invoice = buildFinalCheckoutInvoice({
        invoiceRef: 'INV-RSA-XADES-2026-99',
        guestVknOrTckn: '3810012345',
        invoiceDate: new Date('2026-11-18T10:00:00Z'),
        grossAccommodationBaseMoney: Money.from('15000.00', 'TRY'),
        statutoryKvRateDecimal: new Decimal('0.02'),
        statutoryKdvRateDecimal: new Decimal('0.10'),
        priorOkcReceipts: [],
      });

      const verification = verifyUblTrXadesBesSignature(invoice.xmlPayload);
      expect(verification.valid).toBe(true);
      expect(verification.algorithm).toBe('RSA-SHA256');
      expect(verification.x509CertPresent).toBe(true);
      expect(verification.digestVerified).toBe(true);
      expect(
        verifyUblTrXadesSignature(invoice.xmlPayload, testMaliMuhurMaterial.publicKeyPem),
      ).toBe(true);
      expect(invoice.xmlPayload).toContain(testMaliMuhurMaterial.x509CertBase64);

      // Tampering with <cbc:PayableAmount> must invalidate digestVerified and valid
      const tamperedPayableXml = invoice.xmlPayload.replace(
        '<cbc:PayableAmount currencyID="TRY">16800.00</cbc:PayableAmount>',
        '<cbc:PayableAmount currencyID="TRY">99999.00</cbc:PayableAmount>',
      );
      const tamperedPayableVerification = verifyUblTrXadesBesSignature(tamperedPayableXml);
      expect(tamperedPayableVerification.valid).toBe(false);
      expect(tamperedPayableVerification.digestVerified).toBe(false);

      // Tampering with <ds:SignatureValue> must invalidate RSA signature verification
      const tamperedSigXml = invoice.xmlPayload.replace(
        /<ds:SignatureValue>([^<]{4})/,
        '<ds:SignatureValue>AAAA',
      );
      const tamperedSigVerification = verifyUblTrXadesBesSignature(tamperedSigXml);
      expect(tamperedSigVerification.valid).toBe(false);
    });

    it('routes registered corporate VKNs to EFATURA and unknown 10-digit VKNs strictly to EARSIVFATURA', () => {
      const registered = lookupGibMukellefAlias('3810012345');
      expect(registered.isEFaturaRegistered).toBe(true);
      expect(registered.documentProfile).toBe('TICARIFATURA');

      const unregistered10Digit = lookupGibMukellefAlias('7770001111');
      expect(unregistered10Digit.isEFaturaRegistered).toBe(false);
      expect(unregistered10Digit.documentProfile).toBe('EARSIVFATURA');

      registerGibMukellefVkn('7770001111');
      expect(lookupGibMukellefAlias('7770001111').isEFaturaRegistered).toBe(true);
      unregisterGibEfaturaMukellef('7770001111');
      expect(lookupGibMukellefAlias('7770001111').isEFaturaRegistered).toBe(false);
    });

    it('encodes RFC 3161 TimeStampReq in binary ASN.1 DER starting with 0x30 and SHA-256 OID', () => {
      const sampleHashHex = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
      const derBuf = encodeRfc3161TimeStampReqDer(sampleHashHex);

      expect(derBuf[0]).toBe(0x30);
      const derHex = derBuf.toString('hex');
      expect(derHex).toContain('020101'); // version INTEGER 1
      expect(derHex).toContain('0609608648016503040201'); // SHA-256 OID 2.16.840.1.101.3.4.2.1
      expect(derHex).toContain(`0420${sampleHashHex}`); // OCTET STRING 32-byte digest
      expect(derHex.endsWith('0101ff')).toBe(true); // certReq BOOLEAN TRUE
    });

    it('7.2 & 7.3 builds verifiable CMS SignedData/TSTInfo RFC 3161 tokens, forbids 0-byte silent TSA fallback, separates EGM vs Jandarma SOAP headers with credentials, and enforces prod Mali Muhur guard', async () => {
      const log5651 = createLaw5651HotspotSessionLog({
        dhcpIp: '192.168.10.45',
        macAddress: 'AA:BB:CC:DD:EE:FF',
        publicWanIp: '212.156.10.20',
        natStartPort: 10000,
        natEndPort: 10500,
        guestIdentityReference: '100*****146',
        roomNumber: 'Villa-12',
      });

      const tsaSim = generateSimulatorRsa2048AndX509Material('Test Authority TSA');
      const cmsRespDer = buildRfc3161TimeStampRespCmsDer({
        sha256HashHex: log5651.chainedHash,
        genTime: log5651.timestampUtc,
        signingMaterial: tsaSim,
      });
      const cmsHex = cmsRespDer.toString('hex');
      // Verify CMS SignedData OID 1.2.840.113549.1.7.2 & id-ct-TSTInfo OID 1.2.840.113549.1.9.16.1.4
      expect(cmsHex).toContain('06092a864886f70d010702');
      expect(cmsHex).toContain('060b2a864886f70d0109100104');
      const tokenB64 = cmsRespDer.toString('base64');
      expect(
        verifyRfc3161TimestampTokenDer(tokenB64, log5651.chainedHash, tsaSim.x509CertPem),
      ).toBe(true);
      expect(
        verifyRfc3161TimestampTokenDer(tokenB64, '0'.repeat(64), tsaSim.x509CertPem),
      ).toBe(false);

      // Untrusted root cert or mismatched CN MUST reject
      const rogueTsa = generateSimulatorRsa2048AndX509Material('Rogue Self-Signed TSA');
      const rogueTokenB64 = buildRfc3161TimeStampRespCmsDer({
        sha256HashHex: log5651.chainedHash,
        signingMaterial: rogueTsa,
      }).toString('base64');
      expect(
        verifyRfc3161TimestampTokenDer(rogueTokenB64, log5651.chainedHash, tsaSim.x509CertPem),
      ).toBe(false);
      expect(
        verifyRfc3161TimestampTokenDer(rogueTokenB64, log5651.chainedHash, rogueTsa.x509CertPem, {
          expectedTsaSubjectCn: 'TÜBİTAK',
        }),
      ).toBe(false);

      // Default unreachable endpoint MUST throw (NEVER silently return wireDispatched: false self-signed fallback)
      const failingDefaultTsaClient = new KamuSmTsaClient({
        fetchImpl: vi.fn(async () => {
          throw new Error('ECONNREFUSED zd.kamusm.gov.tr');
        }) as unknown as typeof fetch,
      });
      await expect(failingDefaultTsaClient.timestampLaw5651Log(log5651)).rejects.toThrow(
        'ECONNREFUSED',
      );

      // 0-byte response MUST throw KamuSmTsaError (never silent fallback)
      const emptyTsaClient = new KamuSmTsaClient({
        tsaEndpointUrl: 'http://127.0.0.1:19999/tsa',
        fetchImpl: vi.fn(async () => new Response(new Uint8Array(0), { status: 200 })) as unknown as typeof fetch,
      });
      await expect(emptyTsaClient.timestampLaw5651Log(log5651)).rejects.toThrow(KamuSmTsaError);

      // Invalid bytes MUST throw KamuSmTsaError
      const badTsaClient = new KamuSmTsaClient({
        tsaEndpointUrl: 'http://127.0.0.1:19999/tsa',
        fetchImpl: vi.fn(async () => new Response('NOT_DER', { status: 200 })) as unknown as typeof fetch,
      });
      await expect(badTsaClient.timestampLaw5651Log(log5651)).rejects.toThrow(KamuSmTsaError);

      // EGM vs Jandarma SOAP envelope separation with operator TCKN & password
      const egmTx = new HttpKbsSoapTransmitter({
        facilityCode: '14001',
        operatorTckn: '22222222220',
        operatorPassword: 'EGM_SECRET_PASSWORD',
        jurisdiction: 'EGM_POLIS',
      });
      const egmEnvelope = egmTx.buildSoap12Envelope('<KBSKonaklamaBildirim kbsAuthority="EMNIYET_GENEL_MUDURLUGU"/>');
      expect(egmEnvelope).toContain('<kbs:KullaniciTCKN>22222222220</kbs:KullaniciTCKN>');
      expect(egmEnvelope).toContain('<kbs:TesisKodu>14001</kbs:TesisKodu>');
      expect(egmEnvelope).toContain('<kbs:Sifre>EGM_SECRET_PASSWORD</kbs:Sifre>');
      expect(egmEnvelope).toContain('https://kbs.egm.gov.tr/KBS_Tesis_Servis');
      expect(egmEnvelope).toContain('<kbs:MusteriBildirim>');

      const jandarmaTx = new HttpKbsSoapTransmitter({
        facilityCode: '14002',
        operatorTckn: '33333333330',
        operatorPassword: 'JBS_SECRET_PASSWORD',
        jurisdiction: 'JANDARMA',
      });
      const jbsEnvelope = jandarmaTx.buildSoap12Envelope('<KBSKonaklamaBildirim kbsAuthority="JANDARMA_GENEL_KOMUTANLIGI"/>');
      expect(jbsEnvelope).toContain('<kbs:KullaniciTCKN>33333333330</kbs:KullaniciTCKN>');
      expect(jbsEnvelope).toContain('<kbs:TesisKodu>14002</kbs:TesisKodu>');
      expect(jbsEnvelope).toContain('<kbs:Sifre>JBS_SECRET_PASSWORD</kbs:Sifre>');
      expect(jbsEnvelope).toContain('https://jbs.jandarma.gov.tr/JBS_Tesis_Servis');
      expect(jbsEnvelope).toContain('<kbs:KonaklamaBildirim>');

      // Pkcs11MaliMuhurSigner HSM delegation test
      const hsmKeys = generateSimulatorRsa2048AndX509Material('HSM Slot Signer');
      const pkcs11Calls: string[] = [];
      const hsmSigner = new Pkcs11MaliMuhurSigner({
        modulePath: '/usr/lib/softhsm/libsofthsm2.so',
        pin: '998877',
        x509CertBase64: hsmKeys.x509CertBase64,
        pkcs11ModuleFactory: () => ({
          load: (m) => pkcs11Calls.push(`load:${m}`),
          C_Initialize: () => pkcs11Calls.push('C_Initialize'),
          C_Finalize: () => pkcs11Calls.push('C_Finalize'),
          C_GetSlotList: () => ['slot0'],
          C_OpenSession: () => 'sess0',
          C_Login: (_s, _u, pin) => pkcs11Calls.push(`C_Login:${pin}`),
          C_FindObjectsInit: () => {},
          C_FindObjects: () => ['key0'],
          C_FindObjectsFinal: () => {},
          C_SignInit: () => pkcs11Calls.push('C_SignInit'),
          C_Sign: (_s, input) => crypto.sign('sha256', input, hsmKeys.privateKeyPem),
          C_Logout: () => pkcs11Calls.push('C_Logout'),
          C_CloseSession: () => pkcs11Calls.push('C_CloseSession'),
        }),
      });
      const hsmInvoice = buildFinalCheckoutInvoice({
        invoiceRef: 'INV-PKCS11-HSM-01',
        guestVknOrTckn: '3810012345',
        invoiceDate: new Date('2026-11-18T10:00:00Z'),
        grossAccommodationBaseMoney: Money.from('10000.00', 'TRY'),
        statutoryKvRateDecimal: new Decimal('0.01'),
        statutoryKdvRateDecimal: new Decimal('0.10'),
        priorOkcReceipts: [],
        signer: hsmSigner,
      });
      expect(verifyUblTrXadesBesSignature(hsmInvoice.xmlPayload).valid).toBe(true);
      expect(pkcs11Calls).toContain('C_Login:998877');
      expect(pkcs11Calls).toContain('C_SignInit');

      // Always fail-closed with MALI_MUHUR_SIGNER_NOT_CONFIGURED (non-prod & prod alike) when key env missing
      const prevEnv = process.env['NODE_ENV'];
      const prevKey = process.env['PANOPTESH_MALI_MUHUR_PRIVATE_KEY_PEM'];
      delete process.env['PANOPTESH_MALI_MUHUR_PRIVATE_KEY_PEM'];
      try {
        expect(() => buildMaliMuhurRsa2048AndX509Material()).toThrow(MaliMuhurSignerError);
        process.env['NODE_ENV'] = 'production';
        expect(() => buildMaliMuhurRsa2048AndX509Material()).toThrow(
          'MALI_MUHUR_SIGNER_NOT_CONFIGURED',
        );
      } finally {
        if (prevEnv === undefined) delete process.env['NODE_ENV'];
        else process.env['NODE_ENV'] = prevEnv;
        if (prevKey !== undefined) process.env['PANOPTESH_MALI_MUHUR_PRIVATE_KEY_PEM'] = prevKey;
      }
    });
  });
});
