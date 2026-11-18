import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Decimal, Money, toDecimal } from '@panoptesh/kernel';
import {
  // Generator 1
  generateDevremulkNotaryAndCoolingOffPdfPack,
  KmkStatutoryPeriodViolationError,
  DevremulkNotaryAndCoolingOffPdfPackInput,
  compileStructuredPdf14Binary,

  // Generator 2
  generateNamaYaziliSenetAndCaymaGiderPusulasiPack,
  TkhkNamaYaziliViolationError,
  NamaYaziliSenetAndCaymaGiderPusulasiInput,
  formatTurkishLiraToWords,

  // Generator 3
  generateUblTr12InvoiceAndVisualPreview,
  UblTrEttnLockError,
  UblTrStatutoryExemptionError,
  UblTr12InvoiceInput,

  // Generator 4
  generateExec08ExcelWorkbookPayload,
  sanitizeExcelSheetName,
  Exec08ExcelWorkbookInput,
  compileOoxmlXlsxBinary,
  extractZipEntriesFromXlsxBuffer,

  // Generator 5
  generateSixPackOfflineDowntimeReportBundle,
  generateSixPackOfflineDowntimeBundle,
  SixPackOfflineDowntimeReportInput,

  // Generator 6 (Wave 57-A)
  generateEnterpriseStatutoryPdfDocument,
  escapePdfLiteralString,
} from '../reports/statutory-document-generators.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('Wave 19B: Statutory Document, UBL-TR 1.2 XML & .xlsx Generators', () => {
  // ===========================================================================
  // GENERATOR 1: 634 KMK & TKHK Art. 50 Devremülk Notary & Cooling-Off PDF Pack
  // ===========================================================================
  describe('Generator 1: generateDevremulkNotaryAndCoolingOffPdfPack (TS-03 / TS-04)', () => {
    const validBaseInput: DevremulkNotaryAndCoolingOffPdfPackInput = {
      contractId: 'cnt-devremulk-001',
      contractNumber: 'DEV-2026-00042',
      buyer: {
        name: 'Ahmet Yılmaz',
        tcKimlikOrPassport: '12345678901',
        isTurkishResident: true,
        phone: '+905321112233',
        email: 'ahmet@example.com',
        address: 'Atatürk Cad. No:10 D:5 Çankaya/Ankara',
      },
      seller: {
        vkn: '1234567890',
        title: 'Panoptesh Thermal Resort & Spa A.Ş.',
        address: 'Termal Mah. Kaplıcalar Cad. No:1 Bolu',
        mersisNo: '0123456789000001',
        contactPhone: '+903742223344',
      },
      propertyDetails: {
        facilityName: 'Panoptesh Thermal Resort Campus',
        il: 'Bolu',
        ilce: 'Merkez',
        mahalle: 'Demirciler',
        ada: '104',
        parsel: '12',
        blok: 'B Blok',
        bagimsizBolumNo: '204',
        arsaPayiNumerator: 1,
        arsaPayiDenominator: 23400,
        constructionPermitStatus: 'ISSUED',
        constructionPermitNumber: '2024/891',
      },
      timesharePeriod: {
        periodName: 'DÖNEM 24 (15 EYLÜL - 30 EYLÜL)',
        periodDays: 15,
        coOwnerShareFraction: '1/24',
      },
      financials: {
        contractTotalAmount: Money.from('240000.00', 'TRY'),
        depositAmount: Money.from('24000.00', 'TRY'),
        installmentCount: 24,
        currency: 'TRY',
      },
      signDate: '2026-11-12T10:00:00Z',
      allThreeDocumentsDeliveredDate: '2026-11-12T10:30:00Z',
    };

    it('generates a valid pdfmake contract pack with dual rational share display and 14-day escrow lock', () => {
      const result = generateDevremulkNotaryAndCoolingOffPdfPack(validBaseInput);

      expect(result.contractId).toBe('cnt-devremulk-001');
      expect(result.contractNumber).toBe('DEV-2026-00042');
      expect(result.verificationMetadata.isStatutoryValid).toBe(true);
      expect(result.verificationMetadata.statutoryRegime).toBe('634_KMK_DEEDED_DEVREMULK');
      expect(result.verificationMetadata.periodDays).toBe(15);
      expect(result.verificationMetadata.periodCoOwnerShare).toBe('1/24');
      expect(result.verificationMetadata.landRegistryArsaPayi).toBe('1/23400');
      expect(result.verificationMetadata.zeroCollectionDuring14Days).toBe(true);

      // Cooling off date should be exactly 14 calendar days from delivery
      const delivered = new Date('2026-11-12T10:30:00Z');
      const expectedEnd = new Date(delivered.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString();
      expect(result.verificationMetadata.coolingOffEndsDateIso).toBe(expectedEnd);

      // Verification of pdfmake content structure
      expect(result.pdfMakeDocDefinition).toHaveProperty('content');
      expect(result.pdfMakeDocDefinition).toHaveProperty('styles');
      const content = result.pdfMakeDocDefinition.content as readonly unknown[];
      expect(content.length).toBeGreaterThan(10);
    });

    it('dynamically extends cooling-off period to 1 year + 14 days when 3-document delivery proof is missing', () => {
      const inputWithoutDelivery: DevremulkNotaryAndCoolingOffPdfPackInput = {
        ...validBaseInput,
        allThreeDocumentsDeliveredDate: undefined,
      };

      const result = generateDevremulkNotaryAndCoolingOffPdfPack(inputWithoutDelivery);
      const signDate = new Date('2026-11-12T10:00:00Z');
      const expectedExtension = new Date(
        signDate.getTime() + (365 + 14) * 24 * 60 * 60 * 1000,
      ).toISOString();

      expect(result.verificationMetadata.coolingOffEndsDateIso).toBe(expectedExtension);
      expect(result.verificationMetadata.allThreeDocumentsDeliveredDateIso).toBeUndefined();
    });

    it('strictly rejects periods less than 15 calendar days under 634 KMK Art. 59', () => {
      const invalidPeriodInput: DevremulkNotaryAndCoolingOffPdfPackInput = {
        ...validBaseInput,
        timesharePeriod: {
          periodName: 'DÖNEM 7 GÜNLÜK',
          periodDays: 7, // Violates KMK Art. 59
          coOwnerShareFraction: '1/52',
        },
      };

      expect(() => generateDevremulkNotaryAndCoolingOffPdfPack(invalidPeriodInput)).toThrow(
        KmkStatutoryPeriodViolationError,
      );
      expect(() => generateDevremulkNotaryAndCoolingOffPdfPack(invalidPeriodInput)).toThrow(
        /634 KMK Art\. 59 Statutory Period Violation: Deeded devremülk periods must be at least 15 calendar days/,
      );

      // 14 days is also strictly rejected (must be >= 15)
      const input14Days: DevremulkNotaryAndCoolingOffPdfPackInput = {
        ...validBaseInput,
        timesharePeriod: {
          periodName: 'DÖNEM 14 GÜNLÜK',
          periodDays: 14,
        },
      };
      expect(() => generateDevremulkNotaryAndCoolingOffPdfPack(input14Days)).toThrow(
        KmkStatutoryPeriodViolationError,
      );
    });

    it('generates real standards-compliant %PDF-1.4 binary buffer with exact xref, contract number, and handwritten clause', () => {
      const result = generateDevremulkNotaryAndCoolingOffPdfPack(validBaseInput);

      expect(Buffer.isBuffer(result.pdfBinaryBuffer)).toBe(true);
      expect(result.pdfBinaryByteLength).toBe(result.pdfBinaryBuffer.length);
      expect(result.pdfBinarySha256).toMatch(/^[0-9a-f]{64}$/);

      // Header verification: %PDF-1.4
      expect(result.pdfBinaryBuffer.subarray(0, 8).toString('binary')).toBe('%PDF-1.4');

      // Binary marker
      expect(result.pdfBinaryBuffer.subarray(9, 14)).toEqual(Buffer.from([0x25, 0xe2, 0xe3, 0xcf, 0xd3]));

      // Trailer & EOF verification
      const pdfString = result.pdfBinaryBuffer.toString('utf-8');
      expect(pdfString.endsWith('%%EOF\n')).toBe(true);
      expect(pdfString).toContain('startxref');
      expect(pdfString).toContain('xref\n0 6\n0000000000 65535 f \n');

      // Stream content embeds statutory details
      expect(pdfString).toContain(validBaseInput.contractNumber);
      expect(pdfString).toContain(validBaseInput.seller.vkn);
      expect(pdfString).toContain(validBaseInput.buyer.tcKimlikOrPassport);
      expect(pdfString).toContain('1/23400'); // Arsa Payı fraction
      expect(pdfString).toContain('1/24'); // Period share fraction
      expect(pdfString).toContain(result.verificationMetadata.coolingOffEndsDateIso);
      expect(pdfString).toContain(result.verificationMetadata.mandatoryHandwrittenClause);

      // Valid PDF text operators
      expect(pdfString).toContain('BT');
      expect(pdfString).toContain('/F1 10 Tf');
      expect(pdfString).toContain('40 800 Td');
      expect(pdfString).toContain('14 TL');
      expect(pdfString).toContain('ET');
    });
  });

  // ===========================================================================
  // GENERATOR 2: TKHK Art. 4(5) Nama Yazılı Senet & Gider Pusulası Reversal
  // ===========================================================================
  describe('Generator 2: generateNamaYaziliSenetAndCaymaGiderPusulasiPack (TS-05 / TS-04)', () => {
    const debtor = {
      name: 'Mehmet Özkan',
      tcKimlikOrPassport: '98765432109',
      address: 'İnönü Mah. No:12 Kadıköy/İstanbul',
      phone: '+905334445566',
    };

    const creditor = {
      vkn: '1234567890',
      title: 'Panoptesh Thermal Resort & Spa A.Ş.',
      address: 'Termal Mah. No:1 Bolu',
      iban: 'TR330006100123456789012345',
    };

    it('generates 1-note-per-installment Nama Yazılı Senet notes with exact words formatting', () => {
      const input: NamaYaziliSenetAndCaymaGiderPusulasiInput = {
        contractId: 'cnt-senet-001',
        contractNumber: 'DEV-2026-00088',
        debtor,
        creditor,
        contractTotalAmount: Money.from('24000.00', 'TRY'),
        notes: [
          {
            sequenceNumber: 1,
            totalSequence: 2,
            dueDate: '2026-12-15',
            noteAmount: Money.from('12000.00', 'TRY'),
            senetType: 'NAMA_YAZILI',
            isCiroEdilemez: true,
          },
          {
            sequenceNumber: 2,
            totalSequence: 2,
            dueDate: '2027-01-15',
            noteAmount: Money.from('12000.00', 'TRY'),
            senetType: 'NAMA_YAZILI',
            isCiroEdilemez: true,
          },
        ],
      };

      const result = generateNamaYaziliSenetAndCaymaGiderPusulasiPack(input);
      expect(result.totalNotesCount).toBe(2);
      expect(result.totalNotesSumMoney.amount.toFixed(2)).toBe('24000.00');

      const note1 = result.generatedNotes[0]!;
      expect(note1.noteBarcode).toBe('SENET-DEV-2026-00088-01');
      expect(note1.senetType).toBe('NAMA_YAZILI');
      expect(note1.isCiroEdilemez).toBe(true);
      expect(note1.amountInWords).toContain('OnİkiBin Türk Lirası');
      expect(note1.promissoryClause).toContain('NAMININ ZİKRİNE');
      expect(note1.bankCollectionNotice).toContain('Tahsil Vekaleti');
    });

    it('strictly forbids Emre Yazılı notes and notes without Ciro Edilemez clause under TKHK Art. 4(5)', () => {
      const invalidNoteInput: NamaYaziliSenetAndCaymaGiderPusulasiInput = {
        contractId: 'cnt-senet-002',
        contractNumber: 'DEV-2026-00089',
        debtor,
        creditor,
        contractTotalAmount: Money.from('10000.00', 'TRY'),
        notes: [
          {
            sequenceNumber: 1,
            totalSequence: 1,
            dueDate: '2026-12-15',
            noteAmount: Money.from('10000.00', 'TRY'),
            senetType: 'EMRE_YAZILI', // Prohibited!
            isCiroEdilemez: false,
          },
        ],
      };

      expect(() => generateNamaYaziliSenetAndCaymaGiderPusulasiPack(invalidNoteInput)).toThrow(
        TkhkNamaYaziliViolationError,
      );
      expect(() => generateNamaYaziliSenetAndCaymaGiderPusulasiPack(invalidNoteInput)).toThrow(
        /TKHK Art\. 4\(5\) Statutory Violation: Promissory notes in consumer installment contracts must be strictly NAMA YAZILI/,
      );
    });

    it('enforces TKHK Art. 19 two-consecutive-default acceleration guard logic', () => {
      const contractTotal = Money.from('100000.00', 'TRY'); // 10% threshold is 10,000.00 TRY

      // Case A: Only 1 default (even if >= 10%) -> acceleration blocked
      const caseA = generateNamaYaziliSenetAndCaymaGiderPusulasiPack({
        contractId: 'cnt-acc-1',
        contractNumber: 'DEV-2026-00100',
        debtor,
        creditor,
        contractTotalAmount: contractTotal,
        notes: [],
        accelerationContext: {
          defaultedConsecutiveCount: 1,
          defaultedAmount: Money.from('15000.00', 'TRY'),
          warningNoticeSentDate: '2026-09-01T00:00:00Z',
          evaluationDate: '2026-10-15T00:00:00Z',
        },
      });
      expect(caseA.accelerationGuard?.isAccelerationApproved).toBe(false);
      expect(caseA.accelerationGuard?.consecutiveDefaultMet).toBe(false);

      // Case B: 2 consecutive defaults, but total amount < 10% (e.g. 5,000 < 10,000) -> acceleration blocked
      const caseB = generateNamaYaziliSenetAndCaymaGiderPusulasiPack({
        contractId: 'cnt-acc-2',
        contractNumber: 'DEV-2026-00101',
        debtor,
        creditor,
        contractTotalAmount: contractTotal,
        notes: [],
        accelerationContext: {
          defaultedConsecutiveCount: 2,
          defaultedAmount: Money.from('5000.00', 'TRY'),
          warningNoticeSentDate: '2026-09-01T00:00:00Z',
          evaluationDate: '2026-10-15T00:00:00Z',
        },
      });
      expect(caseB.accelerationGuard?.isAccelerationApproved).toBe(false);
      expect(caseB.accelerationGuard?.tenPercentThresholdMet).toBe(false);

      // Case C: 2 defaults, amount >= 10%, but 30-day notice period NOT expired -> acceleration blocked
      const caseC = generateNamaYaziliSenetAndCaymaGiderPusulasiPack({
        contractId: 'cnt-acc-3',
        contractNumber: 'DEV-2026-00102',
        debtor,
        creditor,
        contractTotalAmount: contractTotal,
        notes: [],
        accelerationContext: {
          defaultedConsecutiveCount: 2,
          defaultedAmount: Money.from('20000.00', 'TRY'),
          warningNoticeSentDate: '2026-10-01T00:00:00Z',
          evaluationDate: '2026-10-15T00:00:00Z', // Only 14 days elapsed
        },
      });
      expect(caseC.accelerationGuard?.isAccelerationApproved).toBe(false);
      expect(caseC.accelerationGuard?.thirtyDayNoticeExpired).toBe(false);

      // Case D: 2 defaults, amount >= 10%, AND 30-day notice expired -> acceleration APPROVED!
      const caseD = generateNamaYaziliSenetAndCaymaGiderPusulasiPack({
        contractId: 'cnt-acc-4',
        contractNumber: 'DEV-2026-00103',
        debtor,
        creditor,
        contractTotalAmount: contractTotal,
        notes: [],
        accelerationContext: {
          defaultedConsecutiveCount: 2,
          defaultedAmount: Money.from('20000.00', 'TRY'),
          warningNoticeSentDate: '2026-09-01T00:00:00Z',
          evaluationDate: '2026-10-15T00:00:00Z', // 44 days elapsed (> 30 days)
        },
      });
      expect(caseD.accelerationGuard?.isAccelerationApproved).toBe(true);
      expect(caseD.accelerationGuard?.consecutiveDefaultMet).toBe(true);
      expect(caseD.accelerationGuard?.tenPercentThresholdMet).toBe(true);
      expect(caseD.accelerationGuard?.thirtyDayNoticeExpired).toBe(true);
      expect(caseD.accelerationGuard?.rejectionReason).toBeUndefined();
    });

    it('generates statutory Gider Pusulası for CAYMA_AFTER_UNLOCK reversal with exact Logo REST payload', () => {
      const input: NamaYaziliSenetAndCaymaGiderPusulasiInput = {
        contractId: 'cnt-cayma-001',
        contractNumber: 'DEV-2026-00777',
        debtor,
        creditor,
        contractTotalAmount: Money.from('150000.00', 'TRY'),
        notes: [],
        caymaReversal: {
          rescissionPostmarkDate: '2026-11-20T10:00:00Z',
          rescissionArrivalDate: '2026-11-25T14:00:00Z',
          paidDownPaymentAmount: Money.from('30000.00', 'TRY'),
          refundIban: 'TR550006200000123456789012',
          logoArpCode: '120.02.DEV007',
        },
      };

      const result = generateNamaYaziliSenetAndCaymaGiderPusulasiPack(input);
      expect(result.giderPusulasi).toBeDefined();
      const gp = result.giderPusulasi!;
      expect(gp.contractNumber).toBe('DEV-2026-00777');
      expect(gp.grossRefundAmountMoney.amount.toFixed(2)).toBe('30000.00');
      expect(gp.withholdingTaxMoney.amount.toFixed(2)).toBe('0.00');
      expect(gp.netRefundPayableMoney.amount.toFixed(2)).toBe('30000.00');

      // Refund deadline should be 14 days from arrival
      const arrival = new Date('2026-11-25T14:00:00Z');
      const expectedDeadline = new Date(arrival.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString();
      expect(gp.refundDeadlineIso).toBe(expectedDeadline);

      // Logo REST Reversal Voucher verification
      const logoVoucher = gp.logoRestReversalVoucher;
      expect(logoVoucher.TYPE).toBe(4); // GL Voucher
      expect(logoVoucher.AUXIL_CODE).toBe('CAYMA_REV');
      expect(logoVoucher.TRANSACTIONS.items.length).toBe(2);
      expect(logoVoucher.TRANSACTIONS.items[0]!['glCode']).toBe('610.01.001');
      expect(logoVoucher.TRANSACTIONS.items[0]!['sign']).toBe(0); // Debit
      expect(logoVoucher.TRANSACTIONS.items[1]!['glCode']).toBe('102.01.001');
      expect(logoVoucher.TRANSACTIONS.items[1]!['sign']).toBe(1); // Credit
    });
  });

  // ===========================================================================
  // GENERATOR 3: GİB UBL-TR 1.2.1 Invoice & Visual Preview
  // ===========================================================================
  describe('Generator 3: generateUblTr12InvoiceAndVisualPreview (FIN-03 / EXEC-06A)', () => {
    const validUuid = 'a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d';

    const supplier = {
      vkn: '1234567890',
      title: 'Panoptesh Thermal Resort & Spa A.Ş.',
      address: {
        cityName: 'Bolu',
        countryCode: 'TR',
      },
      taxOffice: 'Bolu Vergi Dairesi',
    };

    const domesticCustomer = {
      identifierType: 'TCKN' as const,
      identifier: '12345678901',
      titleOrName: 'Canberk Demir',
      address: {
        cityName: 'İstanbul',
        countryCode: 'TR',
      },
    };

    it('enforces locked UUID ETTN under Single E-Document Issuer Rule', () => {
      const invalidInput: UblTr12InvoiceInput = {
        invoiceProfile: 'TICARIFATURA',
        invoiceTypeCode: 'SATIS',
        invoiceNumber: 'PAN2026000000001',
        ettnUuid: 'INVALID-NOT-A-UUID',
        issueDate: '2026-11-12',
        supplier,
        customer: domesticCustomer,
        lines: [
          {
            lineId: 1,
            name: 'Konaklama Hizmeti',
            lineQuantity: 1,
            unitPriceAmount: Money.from('5000.00', 'TRY'),
            kdvRatePercent: 10,
          },
        ],
      };

      expect(() => generateUblTr12InvoiceAndVisualPreview(invalidInput)).toThrow(UblTrEttnLockError);
      expect(() => generateUblTr12InvoiceAndVisualPreview(invalidInput)).toThrow(
        /Single E-Document Issuer Rule Violation: Invalid ETTN UUID/,
      );
    });

    it('generates SATIS invoice computing LineExtension, Konaklama Vergisi (0059), and KDV (0015)', () => {
      const input: UblTr12InvoiceInput = {
        invoiceProfile: 'TICARIFATURA',
        invoiceTypeCode: 'SATIS',
        invoiceNumber: 'PAN2026000000001',
        ettnUuid: validUuid,
        issueDate: '2026-11-12',
        supplier,
        customer: domesticCustomer,
        lines: [
          {
            lineId: 1,
            name: 'Termal Deluxe Oda Konaklama (2 Gece)',
            lineQuantity: 2,
            unitPriceAmount: Money.from('5000.00', 'TRY'),
            kdvRatePercent: 10, // 10% KDV = 1,000.00
            kvRatePercent: 2, // 2% Konaklama Vergisi = 200.00
            isKonaklamaVergisiSubject: true,
          },
        ],
      };

      const result = generateUblTr12InvoiceAndVisualPreview(input);

      // Line extension = 2 * 5000 = 10,000.00
      expect(result.lineExtensionTotalMoney.amount.toFixed(2)).toBe('10000.00');
      expect(result.taxExclusiveTotalMoney.amount.toFixed(2)).toBe('10000.00');

      // Konaklama Vergisi (2% on 10,000) = 200.00
      expect(result.totalKonaklamaVergisiMoney.amount.toFixed(2)).toBe('200.00');

      // KDV (10% on 10,000) = 1,000.00
      expect(result.totalKdvMoney.amount.toFixed(2)).toBe('1000.00');

      // Tax inclusive total = 10,000 + 200 + 1,000 = 11,200.00
      expect(result.taxInclusiveTotalMoney.amount.toFixed(2)).toBe('11200.00');
      expect(result.payableAmountMoney.amount.toFixed(2)).toBe('11200.00');

      // UBL-TR XML contains canonical tags
      expect(result.xmlPayload).toContain('<cbc:CustomizationID>TR1.2.1</cbc:CustomizationID>');
      expect(result.xmlPayload).toContain(`<cbc:UUID>${validUuid}</cbc:UUID>`);
      expect(result.xmlPayload).toContain('<cbc:TaxTypeCode>0059</cbc:TaxTypeCode>');
      expect(result.xmlPayload).toContain('<cbc:TaxTypeCode>0015</cbc:TaxTypeCode>');
    });

    it('generates ISTISNA invoice for Health Tourism (Code 325 KDVK 13/l) with 0% KDV and foreign passport', () => {
      const foreignCustomer = {
        identifierType: 'PASAPORTNO' as const,
        identifier: 'C09481920',
        titleOrName: 'Hans Schmidt',
        address: {
          cityName: 'Berlin',
          countryCode: 'DE',
          countryName: 'Almanya',
        },
      };

      const input: UblTr12InvoiceInput = {
        invoiceProfile: 'EARSIVFATURA',
        invoiceTypeCode: 'ISTISNA',
        invoiceNumber: 'PAN2026000000002',
        ettnUuid: validUuid,
        issueDate: '2026-11-12',
        supplier,
        customer: foreignCustomer,
        healthTourismExemption: {
          exemptionReasonCode: '325',
          exemptionReason: '3065 s. KDVK 13/l Yabancilara Verilen Saglik Hizmetleri Istisnasi',
        },
        lines: [
          {
            lineId: 1,
            name: 'Termal Rehabilitasyon & Fizik Tedavi Paketi',
            lineQuantity: 1,
            unitPriceAmount: Money.from('45000.00', 'TRY'),
            kdvRatePercent: 0,
          },
        ],
      };

      const result = generateUblTr12InvoiceAndVisualPreview(input);
      expect(result.totalKdvMoney.amount.toFixed(2)).toBe('0.00');
      expect(result.taxInclusiveTotalMoney.amount.toFixed(2)).toBe('45000.00');

      // UBL-TR XML must contain Exemption Reason Code 325
      expect(result.xmlPayload).toContain('<cbc:TaxExemptionReasonCode>325</cbc:TaxExemptionReasonCode>');
      expect(result.xmlPayload).toContain('3065 s. KDVK 13/l Yabancilara Verilen Saglik Hizmetleri Istisnasi');
      expect(result.xmlPayload).toContain('schemeID="PASAPORTNO"');
    });

    it('strictly rejects ISTISNA Code 325 invoice if customer is Turkish resident or missing exemption details', () => {
      const invalidExemptionInput: UblTr12InvoiceInput = {
        invoiceProfile: 'TICARIFATURA',
        invoiceTypeCode: 'ISTISNA',
        invoiceNumber: 'PAN2026000000003',
        ettnUuid: validUuid,
        issueDate: '2026-11-12',
        supplier,
        customer: domesticCustomer, // TCKN is invalid for 13/l health tourism
        healthTourismExemption: {
          exemptionReasonCode: '325',
          exemptionReason: '3065 s. KDVK 13/l Yabancilara Verilen Saglik Hizmetleri Istisnasi',
        },
        lines: [
          {
            lineId: 1,
            name: 'Sağlık Paketi',
            lineQuantity: 1,
            unitPriceAmount: Money.from('10000.00', 'TRY'),
            kdvRatePercent: 0,
          },
        ],
      };

      expect(() => generateUblTr12InvoiceAndVisualPreview(invalidExemptionInput)).toThrow(
        UblTrStatutoryExemptionError,
      );
      expect(() => generateUblTr12InvoiceAndVisualPreview(invalidExemptionInput)).toThrow(
        /KDVK Art\. 13\/l Health Tourism 0% KDV Exemption \(Code 325\) strictly requires a foreign non-resident passport/,
      );
    });

    it('deducts prior GMP-3 YN ÖKC fiscal receipt totals to eliminate double-taxation at final checkout e-Fatura', () => {
      const inputWithPriorOkc: UblTr12InvoiceInput = {
        invoiceProfile: 'TICARIFATURA',
        invoiceTypeCode: 'SATIS',
        invoiceNumber: 'PAN2026000000004',
        ettnUuid: validUuid,
        issueDate: '2026-11-12',
        supplier,
        customer: domesticCustomer,
        lines: [
          {
            lineId: 1,
            name: 'Konaklama & F&B Toplam Folio',
            lineQuantity: 1,
            unitPriceAmount: Money.from('20000.00', 'TRY'),
            kdvRatePercent: 10, // KDV = 2,000.00
            kvRatePercent: 2, // KV = 400.00
            isKonaklamaVergisiSubject: true,
          },
        ],
        // Prior ÖKC receipts paid during stay at POS terminals
        priorOkcReceiptRefs: [
          {
            receiptNumber: '004521',
            zNumber: '0189',
            fiscalDate: '2026-11-10',
            amount: Money.from('5000.00', 'TRY'),
          },
          {
            receiptNumber: '004612',
            zNumber: '0190',
            fiscalDate: '2026-11-11',
            amount: Money.from('7000.00', 'TRY'),
          },
        ],
      };

      const result = generateUblTr12InvoiceAndVisualPreview(inputWithPriorOkc);

      // Gross Folio Total = 20,000 + 400 (KV) + 2,000 (KDV) = 22,400.00 TRY
      expect(result.taxInclusiveTotalMoney.amount.toFixed(2)).toBe('22400.00');

      // Total prior ÖKC deductions = 5,000 + 7,000 = 12,000.00 TRY
      expect(result.priorOkcTotalDeductionMoney.amount.toFixed(2)).toBe('12000.00');

      // Net Payable Amount = 22,400.00 - 12,000.00 = 10,400.00 TRY
      expect(result.payableAmountMoney.amount.toFixed(2)).toBe('10400.00');

      // XML must contain both PrepaidPayment nodes and AdditionalDocumentReference
      expect(result.xmlPayload).toContain('<cbc:DocumentTypeCode>YN_OKC_FIS</cbc:DocumentTypeCode>');
      expect(result.xmlPayload).toContain('<cac:PrepaidPayment>');
      expect(result.xmlPayload).toContain('<cbc:PaidAmount currencyID="TRY">5000.00</cbc:PaidAmount>');
      expect(result.xmlPayload).toContain('<cbc:PaidAmount currencyID="TRY">7000.00</cbc:PaidAmount>');
      expect(result.xmlPayload).toContain('<cbc:PayableAmount currencyID="TRY">10400.00</cbc:PayableAmount>');

      // Visual preview reflects the deduction
      expect(result.visualPreview.priorOkcReferences.length).toBe(2);
      expect(result.visualPreview.formattedPayableAmount).toBe('10400.00 TRY');
    });
  });

  // ===========================================================================
  // GENERATOR 4: EXEC-08 .xlsx Multi-Worksheet Structured Export Engine
  // ===========================================================================
  describe('Generator 4: generateExec08ExcelWorkbookPayload (EXEC-08)', () => {
    it('builds structured multi-sheet export payload with exact kuruş totals and audit watermark', () => {
      const input: Exec08ExcelWorkbookInput = {
        workbookTitle: 'USALI Departmental Operating Schedules - Period 2026-11',
        tenantId: 'tenant-narven-01',
        sellerVknId: '1234567890',
        generatedByActorId: 'user-cfo-42',
        timestampIso: '2026-11-12T12:00:00Z',
        securityClassification: 'RESTRICTED_FINANCIAL_AUDIT',
        sheets: [
          {
            sheetName: 'USALI_Sched_1_Rooms',
            columns: [
              { header: 'Room Type', key: 'roomType', width: 22 },
              { header: 'Available Rooms', key: 'availRooms', width: 16 },
              { header: 'Sold Nights', key: 'soldNights', width: 14 },
              { header: 'Net Revenue (TRY)', key: 'netRevenueTry', width: 20 },
            ],
            rows: [
              {
                roomType: 'Deluxe Suite',
                availRooms: 50,
                soldNights: 45,
                netRevenueTry: Money.from('225000.00', 'TRY'),
              },
              {
                roomType: 'Thermal Villa',
                availRooms: 20,
                soldNights: 18,
                netRevenueTry: Money.from('180000.00', 'TRY'),
              },
            ],
            totals: {
              netRevenueTry: Money.from('405000.00', 'TRY'),
            },
          },
          {
            sheetName: 'USALI_Sched_2_FnB',
            columns: [
              { header: 'Outlet Name', key: 'outlet', width: 24 },
              { header: 'Covers', key: 'covers', width: 12 },
              { header: 'Total Net Food (TRY)', key: 'foodNetTry', width: 20 },
            ],
            rows: [
              {
                outlet: 'Main Buffet Restaurant',
                covers: 450,
                foodNetTry: Money.from('135000.00', 'TRY'),
              },
            ],
            totals: {
              foodNetTry: Money.from('135000.00', 'TRY'),
            },
          },
        ],
      };

      const result = generateExec08ExcelWorkbookPayload(input);

      expect(result.totalSheetCount).toBe(2);
      expect(result.totalRowCount).toBe(3);
      expect(result.auditWatermark.generatedByActorId).toBe('user-cfo-42');
      expect(result.auditWatermark.sellerVknId).toBe('1234567890');
      expect(result.auditWatermark.securityClassification).toBe('RESTRICTED_FINANCIAL_AUDIT');

      // Check sheet 1
      const s1 = result.sheets[0]!;
      expect(s1.sheetName).toBe('USALI_Sched_1_Rooms');
      expect(s1.formattedRows[0]!['netRevenueTry']).toBe('225000.00');
      expect(s1.kuruşExactTotals['netRevenueTry']).toBe('405000.00');

      // Check SHA-256 checksum
      expect(result.checksumSha256).toMatch(/^[0-9a-f]{64}$/);

      // Verify deterministic property: same input gives exact same hash
      const result2 = generateExec08ExcelWorkbookPayload(input);
      expect(result2.checksumSha256).toBe(result.checksumSha256);
    });

    it('sanitizes forbidden characters and truncates sheet name to 31 chars', () => {
      expect(sanitizeExcelSheetName('Invalid/Sheet:Name*With?Chars[1]')).toBe(
        'Invalid_Sheet_Name_With_Chars_1',
      );
      expect(sanitizeExcelSheetName('A'.repeat(50)).length).toBe(31);
    });

    it('generates real PKZIP OOXML .xlsx binary buffer with [Content_Types].xml, xl/workbook.xml, and sheet1.xml containing exact kuruş totals and SUM formulas', () => {
      const input: Exec08ExcelWorkbookInput = {
        workbookTitle: 'Statutory Revenue Report 2026',
        tenantId: 't-bolu-01',
        sellerVknId: '1234567890',
        generatedByActorId: 'usr-fin-001',
        sheets: [
          {
            sheetName: 'Revenue_Summary',
            columns: [
              { header: 'Account Code', key: 'glCode', width: 15 },
              { header: 'Description', key: 'desc', width: 30 },
              { header: 'Net Amount TRY', key: 'netTry', width: 20, numFmt: '#,##0.00' },
            ],
            rows: [
              { glCode: '600.01.001', desc: 'Room Revenue', netTry: Money.from('125000.50', 'TRY') },
              { glCode: '600.02.001', desc: 'F&B Revenue', netTry: Money.from('45000.25', 'TRY') },
            ],
            totals: {
              netTry: Money.from('170000.75', 'TRY'),
            },
          },
        ],
      };

      const result = generateExec08ExcelWorkbookPayload(input);

      expect(Buffer.isBuffer(result.xlsxBinaryBuffer)).toBe(true);
      expect(result.xlsxBinaryByteLength).toBe(result.xlsxBinaryBuffer.length);
      expect(result.xlsxBinarySha256).toMatch(/^[0-9a-f]{64}$/);

      // PKZIP Header check: 0x50, 0x4b, 0x03, 0x04
      const buf = result.xlsxBinaryBuffer;
      expect(buf[0]).toBe(0x50);
      expect(buf[1]).toBe(0x4b);
      expect(buf[2]).toBe(0x03);
      expect(buf[3]).toBe(0x04);

      // EOCD Signature check: 0x50, 0x4b, 0x05, 0x06 at length - 22
      const eocdSig = buf.subarray(buf.length - 22, buf.length - 18);
      expect(eocdSig).toEqual(Buffer.from([0x50, 0x4b, 0x05, 0x06]));

      // Extract and inspect ZIP entries
      const zipEntries = extractZipEntriesFromXlsxBuffer(buf);
      expect(zipEntries.has('[Content_Types].xml')).toBe(true);
      expect(zipEntries.has('_rels/.rels')).toBe(true);
      expect(zipEntries.has('xl/workbook.xml')).toBe(true);
      expect(zipEntries.has('xl/_rels/workbook.xml.rels')).toBe(true);
      expect(zipEntries.has('xl/worksheets/sheet1.xml')).toBe(true);

      // Inspect [Content_Types].xml
      const contentTypes = zipEntries.get('[Content_Types].xml')!;
      expect(contentTypes).toContain('PartName="/xl/workbook.xml"');
      expect(contentTypes).toContain('PartName="/xl/worksheets/sheet1.xml"');

      // Inspect xl/workbook.xml
      const workbook = zipEntries.get('xl/workbook.xml')!;
      expect(workbook).toContain('name="Revenue_Summary"');
      expect(workbook).toContain('sheetId="1"');
      expect(workbook).toContain('r:id="rId1"');

      // Inspect xl/worksheets/sheet1.xml
      const sheet1 = zipEntries.get('xl/worksheets/sheet1.xml')!;
      // Headers in row 1
      expect(sheet1).toContain('<row r="1">');
      expect(sheet1).toContain('<c r="A1" t="inlineStr"><is><t>Account Code</t></is></c>');
      expect(sheet1).toContain('<c r="B1" t="inlineStr"><is><t>Description</t></is></c>');
      expect(sheet1).toContain('<c r="C1" t="inlineStr"><is><t>Net Amount TRY</t></is></c>');

      // Data rows
      expect(sheet1).toContain('600.01.001');
      expect(sheet1).toContain('Room Revenue');
      expect(sheet1).toContain('125000.50');

      // Exact kuruş totals and SUM formula in totals row
      expect(sheet1).toContain('<f>SUM(C2:C3)</f><v>170000.75</v>');
      expect(sheet1).toContain('<c r="A4" t="inlineStr"><is><t>TOPLAM</t></is></c>');
    });
  });

  // ===========================================================================
  // GENERATOR 5: Step 6 15-Minute Offline Downtime Report Bundle (Six-Pack)
  // ===========================================================================
  describe('Generator 5: generateSixPackOfflineDowntimeReportBundle (Step 6 Emergency Pack)', () => {
    it('generates all 6 mandatory offline emergency sheets with deterministic integrity digest', () => {
      const downtimeInput: SixPackOfflineDowntimeReportInput = {
        facilityId: 'NARVEN-BOLU-01',
        facilityName: 'Panoptesh Thermal Resort & Spa Campus',
        timestampIso: '2026-11-12T14:15:00Z',
        generatedByActorId: 'daemon-edge-cron',
        inHouseGuests: [
          {
            roomNumber: '101',
            block: 'A',
            primaryGuestName: 'Ali Vural',
            tcknOrPassportMasked: '123456***01',
            sharerNames: ['Ayşe Vural', 'Can Vural'],
            adultsCount: 2,
            childrenCount: 1,
            arrivalDateIso: '2026-11-10T14:00:00Z',
            departureDateIso: '2026-11-15T11:00:00Z',
            boardType: 'HALF_BOARD',
            vipTier: 'VIP_1',
            folioBalancesByWindow: {
              W1: Money.from('1250.00', 'TRY'),
            },
            wristbandBalance: Money.from('350.00', 'TRY'),
          },
        ],
        todayArrivals: [
          {
            reservationId: 'RES-88219',
            guestName: 'Zeynep Kaya',
            etaTime: '16:30',
            preAssignedRoomNumber: '204',
            partySize: 2,
            vipTier: 'STD',
            specialRequests: 'High floor, feather pillows',
            paymentStatus: 'CREDIT_CARD_GUARANTEED',
          },
        ],
        todayDepartures: [
          {
            roomNumber: '305',
            guestName: 'Burak Tan',
            departureTime: '11:00',
            openBalanceMoney: Money.from('0.00', 'TRY'),
            wristbandDepositMoney: Money.from('50.00', 'TRY'),
            settlementStatus: 'SETTLED',
          },
        ],
        roomConditions: [
          {
            roomNumber: '101',
            block: 'A',
            foStatus: 'OCCUPIED',
            hkStatus: 'CLEAN',
            oooStatus: 'NONE',
            lockBatteryPercent: 92,
          },
          {
            roomNumber: '102',
            block: 'A',
            foStatus: 'VACANT',
            hkStatus: 'DIRTY',
            oooStatus: 'OOO',
            oooReason: 'Geothermal tub drainage valve gasket leaking',
            lockBatteryPercent: 88,
          },
        ],
        severeAllergies: [
          {
            roomNumber: '101',
            guestOrChildName: 'Can Vural',
            isChild: true,
            age: 6,
            allergyDiagnosis: 'ANAPHYLAXIS_PEANUT_AND_TREE_NUTS',
            hasEpipen: true,
            currentLocation: 'KIDS_CLUB',
          },
        ],
        evacuationMuster: {
          priority1MobilityAndClinic: [
            {
              roomNumber: '112',
              guestName: 'Süreyya Hanım',
              mobilityCondition: 'WHEELCHAIR_BOUND / BEDRIDDEN',
              requiresElevatorAssistance: true,
              assignedAssistantStaffId: 'STAFF-EMERGENCY-04',
            },
          ],
          priority2KidsClubChildren: [
            {
              childName: 'Can Vural',
              age: 6,
              assignedRoomNumber: '101',
              parentNames: 'Ali & Ayşe Vural',
              parentPhone: '+905321112233',
              checkInTimeIso: '2026-11-12T13:30:00Z',
            },
          ],
          priority3OccupiedRoomsByBlock: [
            {
              block: 'A',
              floor: 1,
              roomNumber: '101',
              occupantCount: 3,
            },
          ],
          priority3OnDutyStaffRoster: [
            {
              staffId: 'ST-01',
              name: 'Fatma Şahin',
              department: 'Front Office',
              shift: 'DAY',
              contactPhone: '555-0101',
            },
          ],
        },
      };

      const bundle = generateSixPackOfflineDowntimeReportBundle(downtimeInput);

      expect(bundle.bundleId).toContain('OFFLINE_PACK_NARVEN-BOLU-01');
      expect(bundle.totalCheckedInGuests).toBe(3);
      expect(bundle.totalOccupiedRooms).toBe(1);
      expect(bundle.totalAllergyAlertCount).toBe(1);
      expect(bundle.totalPriority1EvacueeCount).toBe(1);
      expect(bundle.totalKidsInCustodyCount).toBe(1);
      expect(bundle.sha256Digest).toMatch(/^[0-9a-f]{64}$/);

      // Verify all 6 sheets are present
      expect(bundle.sheets.length).toBe(6);
      const sheetIds = bundle.sheets.map((s) => s.sheetId);
      expect(sheetIds).toEqual([
        'SHEET_1_IN_HOUSE_GUEST_ROSTER',
        'SHEET_2_ARRIVALS_AND_VIP_MANIFEST',
        'SHEET_3_DEPARTURES_AND_OPEN_FOLIO_BALANCES',
        'SHEET_4_HOUSEKEEPING_AND_OOO_RACK_STATUS',
        'SHEET_5_SEVERE_ALLERGY_AND_ANAPHYLAXIS_ROSTER',
        'SHEET_6_EMERGENCY_MUSTER_AND_MOBILITY_PRIORITY_LIST',
      ]);

      // Check each sheet has printable HTML
      for (const sheet of bundle.sheets) {
        expect(sheet.printableHtml).toContain('<div class="sheet-downtime"');
        expect(sheet.recordCount).toBeGreaterThan(0);
      }

      // Check Sheet 5 Severe Allergy has anaphylaxis alert
      const allergySheet = bundle.sheets[4]!;
      expect(allergySheet.printableHtml).toContain('ANAPHYLAXIS_PEANUT_AND_TREE_NUTS');
      expect(allergySheet.printableHtml).toContain('EpiPen');

      // Check Sheet 6 Priority 1 has Süreyya Hanım
      const musterSheet = bundle.sheets[5]!;
      expect(musterSheet.printableHtml).toContain('Süreyya Hanım');
      expect(musterSheet.printableHtml).toContain('WHEELCHAIR_BOUND');

      // Verify PDF 1.4 binary buffer generation
      expect(Buffer.isBuffer(bundle.pdfBinaryBuffer)).toBe(true);
      expect(bundle.pdfBinaryBuffer.subarray(0, 8).toString('binary')).toBe('%PDF-1.4');
      expect(bundle.pdfBinaryBuffer.toString('utf-8').endsWith('%%EOF\n')).toBe(true);
      expect(bundle.pdfBinarySha256).toMatch(/^[0-9a-f]{64}$/);

      // Verify alias generateSixPackOfflineDowntimeBundle returns identical valid result
      const bundleAlias = generateSixPackOfflineDowntimeBundle(downtimeInput);
      expect(bundleAlias.bundleId).toBe(bundle.bundleId);
      expect(bundleAlias.pdfBinarySha256).toBe(bundle.pdfBinarySha256);
    });
  });

  // ===========================================================================
  // GENERATOR 6: Wave 57-A True Turkish PDF 1.4 Glyph Encoding & Statutory PDF Builder
  // ===========================================================================
  describe('Generator 6: generateEnterpriseStatutoryPdfDocument & True Turkish PDF 1.4 Glyph Encoding (Wave 57-A)', () => {
    it('includes /BaseEncoding /WinAnsiEncoding and /Differences Turkish glyph dictionary in compileStructuredPdf14Binary and generateEnterpriseStatutoryPdfDocument', () => {
      const res = generateEnterpriseStatutoryPdfDocument({
        documentType: 'FOLIO_INVOICE',
        tenantId: 'TENANT-NARVEN-01',
        entityId: 'FOL-TR-001',
        windowNumber: 1,
        sellerVkn: '9990001111',
        guestName: 'Prof. Dr. İrem Çelik',
        lines: [
          {
            code: 'TRM-01',
            description: 'Şifa Termal A.Ş. - Balneoterapi & Ğ Ü Ö Ç İ ı ş ğ ö ü ç Paketi',
            netTry: '12500.00',
            taxTry: '1500.00',
            totalTry: '14000.00',
          },
        ],
        totalGrossTry: '14000.00',
      });

      expect(Buffer.isBuffer(res.pdfBuffer)).toBe(true);
      expect(res.mimeType).toBe('application/pdf');
      expect(res.glyphEncoding).toBe('WINANSI_TR_ISO8859_9_DIFFERENCES');
      expect(res.sha256Digest).toMatch(/^[0-9a-f]{64}$/);
      expect(res.fileName).toContain('panoptesh-folio-invoice-w1');

      const decodedUtf8 = Buffer.from(res.pdfBase64, 'base64').toString('utf8');
      expect(decodedUtf8.startsWith('%PDF-1.4')).toBe(true);
      expect(decodedUtf8.trimEnd().endsWith('%%EOF')).toBe(true);

      // Formal PDF 1.4 /Encoding dictionary with /BaseEncoding /WinAnsiEncoding and /Differences
      expect(decodedUtf8).toContain('/BaseEncoding /WinAnsiEncoding');
      expect(decodedUtf8).toContain(
        '/Differences [ 208 /Gbreve 221 /Idotaccent 222 /Scedilla 240 /gbreve 253 /dotlessi 254 /scedilla 199 /Ccedilla 231 /ccedilla 214 /Odieresis 246 /odieresis 220 /Udieresis 252 /udieresis ]',
      );

      // Preserves both PostScript octal glyph escapes AND UTF-8 text
      expect(escapePdfLiteralString('Prof. Dr. İrem Çelik')).toContain('\\335rem \\307elik');
      expect(decodedUtf8).toContain('\\335rem \\307elik');
      expect(decodedUtf8).toContain('Prof. Dr. İrem Çelik');
      expect(decodedUtf8).toContain('Şifa Termal A.Ş.');
      expect(decodedUtf8).toContain('Ğ');
      expect(decodedUtf8).toContain('Ü');
      expect(decodedUtf8).toContain('Ö');
      expect(decodedUtf8).toContain('Ç');
      expect(decodedUtf8).toContain('14000.00 TRY');
      expect(decodedUtf8).toContain('/Span << /ActualText (');
      expect(decodedUtf8).not.toContain('UTF8-ACTUALTEXT');
    });

    it('paginates a 120-line PDF into /Count 3 pages (<= 45 lines/page) with ISO 32000-1 /ActualText tagged content and exact xref table', () => {
      const lines120 = Array.from(
        { length: 120 },
        (_, idx) => `Line #${idx + 1}: Şifa Termal A.Ş. Folyo Kalemi - ${idx + 1}00.00 TRY`,
      );
      const pdfBuf = compileStructuredPdf14Binary(
        'MULTI-PAGE FOLIO LEDGER TEST (120 LINES)',
        lines120,
      );

      expect(Buffer.isBuffer(pdfBuf)).toBe(true);
      const pdfText = pdfBuf.toString('utf8');
      expect(pdfText.startsWith('%PDF-1.4')).toBe(true);
      expect(pdfText.endsWith('%%EOF\n')).toBe(true);

      // ceil(120 / 45) === 3 pages -> Page objects 5, 7, 9; total objects = 3 + 2 * 3 = 9 -> xref 0 10
      expect(pdfText).toContain('/Type /Pages /Kids [5 0 R 7 0 R 9 0 R] /Count 3');
      expect(pdfText).toContain('xref\n0 10\n0000000000 65535 f \n');
      expect(pdfText).toContain('trailer\n<< /Size 10 /Root 1 0 R >>');
      expect(pdfText).toContain('Line #1: Şifa Termal A.Ş. Folyo Kalemi');
      expect(pdfText).toContain('Line #45: Şifa Termal A.Ş. Folyo Kalemi');
      expect(pdfText).toContain('Line #46: Şifa Termal A.Ş. Folyo Kalemi');
      expect(pdfText).toContain('Line #120: Şifa Termal A.Ş. Folyo Kalemi');
      expect(pdfText).toContain('/Span << /ActualText (');
      expect(pdfText).not.toContain('UTF8-ACTUALTEXT');

      const filePath = path.resolve(__dirname, '../reports/statutory-document-generators.ts');
      const sourceContent = fs.readFileSync(filePath, 'utf8');
      expect(sourceContent).not.toContain('UTF8-ACTUALTEXT');
    });
  });

  // ===========================================================================
  // REM-11 GOVERNANCE: ZERO .toNumber() FLOATING-POINT VIOLATIONS
  // ===========================================================================
  describe('Float Safety & REM-11 Governance', () => {
    it('strictly ensures zero .toNumber() occurrences in statutory-document-generators.ts', () => {
      const filePath = path.resolve(__dirname, '../reports/statutory-document-generators.ts');
      const sourceContent = fs.readFileSync(filePath, 'utf8');
      expect(sourceContent).not.toContain('.toNumber()');
    });
  });
});
