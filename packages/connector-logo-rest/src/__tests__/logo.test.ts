import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Money, Decimal } from '@panoptesh/kernel';
import {
  MockLogoRestServer,
  createSimulatorLogoApiClient,
} from '../../../../tools/hil-hardware-simulators/src/index.js';
import {
  pushGlMahsupVoucher,
  pushSalesInvoiceWithKonaklamaTax,
  pushForeignOtaKdv2ReverseCharge,
  pushForeignOtaKdv2ReverseChargeAsync,
  pullInboundBankWireAndEftPosBatch,
  sanitizeLogoAuxilCode,
  normalizePanopteshDocNumber,
  HttpLogoRestApiClient,
  LogoApiClient,
  LogoRestVoucherResponse,
} from '../index.js';

describe('@panoptesh/connector-logo-rest: 2-Way Logo Tiger REST API Connector', () => {
  // ===========================================================================
  // 1. 10-Character AUXIL_CODE (SPECODE) Truncation & Validation
  // ===========================================================================
  describe('1. 10-Character AUXIL_CODE (SPECODE) Enforcement', () => {
    it('truncates AUXIL_CODE exceeding 10 characters to exactly 10 characters', () => {
      expect(sanitizeLogoAuxilCode('FRONTDESK_EXTRA')).toBe('FRONTDESK_');
      expect(sanitizeLogoAuxilCode('HOUSEKEEPING')).toBe('HOUSEKEEPI');
      expect(sanitizeLogoAuxilCode('1234567890EXTRA')).toBe('1234567890');
    });

    it('preserves valid AUXIL_CODE of 10 or fewer characters', () => {
      expect(sanitizeLogoAuxilCode('ROOMS')).toBe('ROOMS');
      expect(sanitizeLogoAuxilCode('SPA_WELL')).toBe('SPA_WELL');
      expect(sanitizeLogoAuxilCode('1234567890')).toBe('1234567890');
    });

    it('defaults to PANOPTESH when auxil code is missing or empty', () => {
      expect(sanitizeLogoAuxilCode(undefined)).toBe('PANOPTESH');
      expect(sanitizeLogoAuxilCode('')).toBe('PANOPTESH');
      expect(sanitizeLogoAuxilCode('   ')).toBe('PANOPTESH');
    });
  });

  // ===========================================================================
  // 2. HTTP 504 Query-Before-Retry Idempotency Deduplication
  // ===========================================================================
  describe('2. HTTP 504 Query-Before-Retry Deduplication', () => {
    it('generates deterministic 32-character lowercase hex DOC_NUMBER from UUID', () => {
      const uuid = 'e1a2b3c4-d5e6-4f7a-8b9c-0d1e2f3a4b5c';
      const docNum = normalizePanopteshDocNumber(uuid);
      expect(docNum).toHaveLength(32);
      expect(docNum).toBe('e1a2b3c4d5e64f7a8b9c0d1e2f3a4b5c');
      expect(/^[0-9a-f]{32}$/.test(docNum)).toBe(true);
    });

    it('returns ACK_LOGICALREF_LINKED when document already exists in Logo on pre-flight query', async () => {
      const mockClient: LogoApiClient = {
        getVoucherByDocNumber: vi.fn().mockResolvedValue({
          logicalRef: 99420,
          docNumber: 'e1a2b3c4d5e64f7a8b9c0d1e2f3a4b5c',
          status: 'FOUND_EXISTING',
        } satisfies LogoRestVoucherResponse),
        postVoucher: vi.fn(),
      };

      const result = await pushGlMahsupVoucher(
        {
          panopteshExtRefUid: 'e1a2b3c4-d5e6-4f7a-8b9c-0d1e2f3a4b5c',
          voucherDate: new Date('2026-11-12'),
          journalDescription: 'Daily Night Audit Revenue Journal',
          departmentCode: 'ROOMS',
          lines: [
            {
              accountCode: '100.01.001',
              sign: 0,
              lineMoney: Money.from('5000.00', 'TRY'),
              lineDescription: 'Cash collected',
            },
            {
              accountCode: '600.01.001',
              sign: 1,
              lineMoney: Money.from('5000.00', 'TRY'),
              lineDescription: 'Room revenue',
            },
          ],
        },
        mockClient,
      );

      expect(mockClient.getVoucherByDocNumber).toHaveBeenCalledTimes(1);
      expect(mockClient.postVoucher).not.toHaveBeenCalled();
      expect(result.status).toBe('ACK_LOGICALREF_LINKED');
      expect(result.logicalRef).toBe(99420);
      expect(result.isPeriodLocked).toBe(false);
    });

    it('recovers from HTTP 504 timeout by querying Logo before retrying and links existing logicalRef', async () => {
      let queryCallCount = 0;
      const mockClient: LogoApiClient = {
        getVoucherByDocNumber: vi.fn().mockImplementation(async () => {
          queryCallCount++;
          if (queryCallCount === 1) {
            // First pre-flight query: not yet created
            return null;
          }
          // Post-504 recovery query: was committed on Logo backend despite timeout
          return {
            logicalRef: 88712,
            docNumber: 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4',
            status: 'FOUND_EXISTING',
          };
        }),
        postVoucher: vi.fn().mockRejectedValue(new Error('HTTP 504 Gateway Timeout')),
      };

      const result = await pushGlMahsupVoucher(
        {
          panopteshExtRefUid: 'a1b2c3d4-e5f6-a1b2-c3d4-e5f6a1b2c3d4',
          voucherDate: new Date('2026-11-12'),
          journalDescription: 'F&B Outlet Daily Rollup',
          departmentCode: 'FB_ALLDAY',
          lines: [
            {
              accountCode: '102.01.001',
              sign: 0,
              lineMoney: Money.from('12000.00', 'TRY'),
              lineDescription: 'Credit card POS clearing',
            },
            {
              accountCode: '600.02.001',
              sign: 1,
              lineMoney: Money.from('12000.00', 'TRY'),
              lineDescription: 'F&B restaurant revenue',
            },
          ],
        },
        mockClient,
      );

      expect(mockClient.getVoucherByDocNumber).toHaveBeenCalledTimes(2);
      expect(mockClient.postVoucher).toHaveBeenCalledTimes(1);
      expect(result.status).toBe('ACK_LOGICALREF_LINKED');
      expect(result.logicalRef).toBe(88712);
      expect(result.message).toContain('HTTP 504 recovery');
    });
  });

  // ===========================================================================
  // 3. Law 7194 2% Konaklama Vergisi (0059_KONAKLAMA) Zero-Compounding
  // ===========================================================================
  describe('3. Law 7194 2% Konaklama Vergisi Formatting', () => {
    it('posts 2% Konaklama Vergisi on ADD_TAX_CODE "0059_KONAKLAMA" without compounding into KDV base', () => {
      const baseAccommodation = Money.from('10000.00', 'TRY');
      const invoice = pushSalesInvoiceWithKonaklamaTax({
        invoiceId: 'inv-fol-2026-9901',
        invoiceDate: new Date('2026-11-12'),
        arpCode: '120.01.00042',
        accommodationBaseMoney: baseAccommodation,
        statutoryKvRateDecimal: new Decimal('0.02'), // 2%
        statutoryKdvRateDecimal: new Decimal('0.10'), // 10%
        invoiceDescription: 'Deluxe Sea View Suite 5 Nights',
        auxilCode: 'FRONTDESK',
      });

      // 1. Verify net base
      expect(invoice.accommodationBaseMoney.amount.toFixed(2)).toBe('10000.00');

      // 2. 2% Konaklama Vergisi = 10000 * 0.02 = 200.00 TRY
      expect(invoice.konaklamaTaxMoney.amount.toFixed(2)).toBe('200.00');

      // 3. 10% KDV is calculated on 10000 (NOT on 10200) = 1000.00 TRY
      expect(invoice.kdvTaxMoney.amount.toFixed(2)).toBe('1000.00');

      // 4. Total Gross = 10000 + 200 + 1000 = 11200.00 TRY
      expect(invoice.grossTotalMoney.amount.toFixed(2)).toBe('11200.00');

      // 5. Inspect Logo JSON payload structure
      const payload = invoice.payload;
      expect(payload['TYPE']).toBe(8);
      expect(payload['AUXIL_CODE']).toBe('FRONTDESK');

      const transactions = payload['TRANSACTIONS'] as { items: Record<string, unknown>[] };
      expect(transactions.items).toHaveLength(1);

      const roomLine = transactions.items[0]!;
      expect(roomLine['ADD_TAX_CODE']).toBe('0059_KONAKLAMA');
      expect(roomLine['ADD_TAX_RATE']).toBe(2);
      expect(roomLine['ADD_TAX_AMOUNT']).toBe('200.00');
      expect(roomLine['ADD_TAX_GL_CODE']).toBe('360.04.001');

      expect(roomLine['VAT_RATE']).toBe(10);
      expect(roomLine['VAT_AMOUNT']).toBe('1000.00');
      expect(roomLine['PRICE']).toBe('10000.00');
    });
  });

  // ===========================================================================
  // 4. Foreign OTA Commission KDV-2 Reverse Charge (TYPE=4)
  // ===========================================================================
  describe('4. Foreign OTA KDV-2 Reverse Charge (KDVK Art. 9)', () => {
    it('formats purchaseInvoices (TYPE=4) for Booking.com BV with 20% KDV-2 full reverse charge (10/10)', () => {
      const commissionAmount = Money.from('2000.00', 'EUR');
      const result = pushForeignOtaKdv2ReverseCharge({
        commissionReference: 'BKG-COMM-2026-10-OCT',
        invoiceDate: new Date('2026-11-12'),
        otaPartner: 'BOOKING_COM',
        commissionBaseMoney: commissionAmount,
        statutoryKdv2RateDecimal: new Decimal('0.20'),
        auxilCode: 'OTA_EXPENSE',
      });

      expect(result.otaArpCode).toBe('320.09.BKG_BV');
      expect(result.commissionBaseMoney.amount.toFixed(2)).toBe('2000.00');
      expect(result.reverseChargeKdv2Money.amount.toFixed(2)).toBe('400.00');

      const payload = result.payload;
      expect(payload['TYPE']).toBe(4); // Purchase invoice
      expect(payload['ARP_CODE']).toBe('320.09.BKG_BV');
      expect(payload['AUXIL_CODE']).toBe('OTA_EXPENS'); // Truncated to 10 chars

      const transactions = payload['TRANSACTIONS'] as { items: Record<string, unknown>[] };
      const item = transactions.items[0]!;
      expect(item['GL_CODE1']).toBe('760.03.001'); // Expense
      expect(item['GL_CODE2']).toBe('191.02.020'); // Input VAT under KDV-2
      expect(item['DEDUCTION_GL_CODE']).toBe('360.02.020'); // KDV-2 Withholding liability
      expect(item['VAT_RATE']).toBe(20);
      expect(item['VAT_AMOUNT']).toBe('400.00');
      expect(item['CANDEDUCT']).toBe(1);
      expect(item['CAN_DEDUCT']).toBeUndefined();
      expect(item['DEDUCTION_PART1']).toBe(1);
      expect(item['DEDUCTION_PART2']).toBe(1); // 10/10 withholding
    });

    it('dispatches pushForeignOtaKdv2ReverseChargeAsync with CANDEDUCT=1 over HTTP wire', async () => {
      let postedPurchaseItem: Record<string, unknown> | undefined;
      const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith('/api/v1/token')) {
          return new Response(JSON.stringify({ access_token: 'LOGO_KDV2_TOKEN' }), { status: 200 });
        }
        if ((init?.method ?? 'GET') === 'GET' && url.includes('/api/v1/glVouchers')) {
          return new Response(JSON.stringify({ items: [] }), { status: 200 });
        }
        if ((init?.method ?? 'GET') === 'POST' && url.endsWith('/api/v1/purchaseInvoices')) {
          const body = JSON.parse(String(init?.body ?? '{}')) as {
            TRANSACTIONS?: { items?: Record<string, unknown>[] };
          };
          postedPurchaseItem = body.TRANSACTIONS?.items?.[0];
          expect(postedPurchaseItem?.['CANDEDUCT']).toBe(1);
          return new Response(JSON.stringify({ INTERNAL_REFERENCE: 667788 }), { status: 201 });
        }
        return new Response('Not Found', { status: 404 });
      }) as unknown as typeof fetch;

      const logoClient = new HttpLogoRestApiClient({
        baseUrl: 'https://logo.narven.local',
        username: 'NARVEN_API',
        password: 'SECRET',
        fetchImpl: mockFetch,
      });

      const res = await pushForeignOtaKdv2ReverseChargeAsync(
        {
          commissionReference: 'BKG-COMM-2026-11-HTTP',
          invoiceDate: new Date('2026-11-18'),
          otaPartner: 'BOOKING_COM',
          commissionBaseMoney: Money.from('1500.00', 'EUR'),
        },
        logoClient,
      );

      expect(res.status).toBe('ACK_CREATED');
      expect(res.logicalRef).toBe(667788);
      expect(postedPurchaseItem?.['CANDEDUCT']).toBe(1);
    });

    it('enforces exact integer tax rates and ensures zero .toNumber() occurrences in connector-logo-rest/src/index.ts', () => {
      const currentDir = path.dirname(fileURLToPath(import.meta.url));
      const sourceFile = path.resolve(currentDir, '../index.ts');
      const sourceContent = fs.readFileSync(sourceFile, 'utf8');

      // Assert zero occurrences of .toNumber()
      expect(sourceContent).not.toContain('.toNumber()');

      // Assert invoice generation outputs exact integer numbers (not floats)
      const invoice = pushSalesInvoiceWithKonaklamaTax({
        invoiceId: 'inv-test-tax-rates',
        invoiceDate: new Date('2026-11-12'),
        arpCode: '120.01.00042',
        accommodationBaseMoney: Money.from('1000.00', 'TRY'),
        statutoryKvRateDecimal: new Decimal('0.02'),
        statutoryKdvRateDecimal: new Decimal('0.10'),
        invoiceDescription: 'Tax Rate Test',
      });
      const tx = (invoice.payload['TRANSACTIONS'] as { items: Record<string, unknown>[] }).items[0]!;
      expect(Number.isInteger(tx['VAT_RATE'])).toBe(true);
      expect(Number.isInteger(tx['ADD_TAX_RATE'])).toBe(true);
      expect(tx['VAT_RATE']).toBe(10);
      expect(tx['ADD_TAX_RATE']).toBe(2);
    });
  });

  // ===========================================================================
  // 5. e-Defter Closed-Period Lock Handling
  // ===========================================================================
  describe('5. e-Defter Closed-Period Lock Handling', () => {
    it('routes vouchers with date <= companyLockedUntilDate to prior-period adjustment queue without mutating sealed months', async () => {
      const sealedUntil = new Date('2026-10-31'); // October sealed
      const voucherDate = new Date('2026-10-15'); // Mid-October voucher attempting late post
      const simLogoClient = createSimulatorLogoApiClient(new MockLogoRestServer());

      const result = await pushGlMahsupVoucher(
        {
          panopteshExtRefUid: 'late-october-voucher-001',
          voucherDate,
          journalDescription: 'Late Spa invoice received after month closure',
          departmentCode: 'SPA',
          companyLockedUntilDate: sealedUntil,
          lines: [
            {
              accountCode: '740.01.001',
              sign: 0,
              lineMoney: Money.from('1500.00', 'TRY'),
              lineDescription: 'Late spa supply',
            },
            {
              accountCode: '320.01.001',
              sign: 1,
              lineMoney: Money.from('1500.00', 'TRY'),
              lineDescription: 'Vendor payable',
            },
          ],
        },
        simLogoClient,
      );

      expect(result.status).toBe('PRIOR_PERIOD_ADJUSTMENT_ROUTED');
      expect(result.isPeriodLocked).toBe(true);
      expect(result.adjustedPostingDate).toBeDefined();
      expect(result.adjustedPostingDate?.toISOString().slice(0, 10)).toBe('2026-11-01');
      expect(result.message).toContain('sealed e-Defter period');
    });

    it('permits posting vouchers dated strictly after companyLockedUntilDate and rejects missing client', async () => {
      const sealedUntil = new Date('2026-10-31');
      const openDate = new Date('2026-11-05');
      const simLogoClient = createSimulatorLogoApiClient(new MockLogoRestServer());

      const result = await pushGlMahsupVoucher(
        {
          panopteshExtRefUid: 'current-november-voucher-002',
          voucherDate: openDate,
          journalDescription: 'Standard November Maintenance',
          departmentCode: 'MAINTENANCE',
          companyLockedUntilDate: sealedUntil,
          lines: [
            {
              accountCode: '770.01.001',
              sign: 0,
              lineMoney: Money.from('3200.00', 'TRY'),
              lineDescription: 'HVAC repair',
            },
            {
              accountCode: '100.01.001',
              sign: 1,
              lineMoney: Money.from('3200.00', 'TRY'),
              lineDescription: 'Cash payment',
            },
          ],
        },
        simLogoClient,
      );

      expect(result.status).toBe('ACK_CREATED');
      expect(result.logicalRef).toBeGreaterThan(410200);
      expect(result.isPeriodLocked).toBe(false);
      expect(result.adjustedPostingDate).toBeUndefined();

      await expect(
        pushGlMahsupVoucher(
          {
            panopteshExtRefUid: 'no-client-voucher-003',
            voucherDate: openDate,
            journalDescription: 'Missing client rejection check',
            lines: [
              {
                accountCode: '770.01.001',
                sign: 0,
                lineMoney: Money.from('100.00', 'TRY'),
                lineDescription: 'Test',
              },
            ],
          },
          undefined as unknown as LogoApiClient,
        ),
      ).rejects.toThrow('LOGO_API_CLIENT_REQUIRED');
    });
  });

  // ===========================================================================
  // 6. Inbound Bank Wire (102) & Daily EFT-POS Settlement Batch Ingestion
  // ===========================================================================
  describe('6. Inbound Bank Wire & Daily EFT-POS Batch Ingestion', () => {
    it('ingests bank wire remittances matching B2B Tour Operator & Devremülk Senet receivables', () => {
      const wires = [
        {
          wireId: 'wire-ets-b2b-001',
          bankCode: 'GARANTI',
          senderVknOrTckn: '3810012345',
          senderTitle: 'ETS TUR PAZARLAMA AS',
          iban: 'TR330006200000000001234567',
          wireMoney: Money.from('250000.00', 'TRY'),
          wireDate: new Date('2026-11-12'),
          referenceNumber: 'REF-ETS-202611-BATCH1',
          description: 'Ekim ayı konaklama hakedişi',
          matchingTarget: 'TOUR_OPERATOR_RECEIVABLE' as const,
          openReceivableId: 'INV-ETS-OCT2026',
        },
        {
          wireId: 'wire-devremulk-senet-002',
          bankCode: 'ISBANK',
          senderVknOrTckn: '12345678901',
          senderTitle: 'AHMET YILMAZ',
          iban: 'TR640006400000000009876543',
          wireMoney: Money.from('15000.00', 'TRY'),
          wireDate: new Date('2026-11-12'),
          referenceNumber: 'SNT-V2026-11-042',
          description: 'Devremülk 3. taksit senet ödemesi',
          matchingTarget: 'DEVREMULK_SENET' as const,
          openReceivableId: 'SENET-2026-NO-42',
        },
      ];

      const posBatches = [
        {
          batchId: 'batch-pos-garanti-20261112',
          posTerminalId: 'POS-TERM-01',
          merchantId: 'MERCHANT-7741',
          bankCode: 'GARANTI',
          settlementDate: new Date('2026-11-12'),
          grossMoney: Money.from('50000.00', 'TRY'),
          feeMoney: Money.from('1000.00', 'TRY'),
          netSettlementMoney: Money.from('49000.00', 'TRY'),
          transactionLines: [
            {
              authCode: 'AUTH-1001',
              cardBrand: 'TROY' as const,
              lineMoney: Money.from('20000.00', 'TRY'),
              commissionMoney: Money.from('400.00', 'TRY'),
            },
            {
              authCode: 'AUTH-1002',
              cardBrand: 'VISA' as const,
              lineMoney: Money.from('30000.00', 'TRY'),
              commissionMoney: Money.from('600.00', 'TRY'),
            },
          ],
        },
      ];

      const result = pullInboundBankWireAndEftPosBatch(wires, posBatches);

      expect(result.processedWiresCount).toBe(2);
      expect(result.totalWireMoney.amount.toFixed(2)).toBe('265000.00');
      expect(result.wireVouchersGenerated).toHaveLength(2);

      // Check first wire journal
      const wire1 = result.wireVouchersGenerated[0]!;
      const w1Transactions = wire1['TRANSACTIONS'] as { items: Record<string, unknown>[] };
      expect(w1Transactions.items[0]!['GL_CODE']).toBe('102.GARANTI.001');
      expect(w1Transactions.items[1]!['GL_CODE']).toBe('120.02.999');

      // Check senet wire journal
      const wire2 = result.wireVouchersGenerated[1]!;
      const w2Transactions = wire2['TRANSACTIONS'] as { items: Record<string, unknown>[] };
      expect(w2Transactions.items[1]!['GL_CODE']).toBe('121.01.001');

      // Check POS settlement journal
      expect(result.processedPosBatchesCount).toBe(1);
      expect(result.totalPosGrossMoney.amount.toFixed(2)).toBe('50000.00');
      expect(result.totalPosFeeMoney.amount.toFixed(2)).toBe('1000.00');
      expect(result.totalPosNetMoney.amount.toFixed(2)).toBe('49000.00');

      const posJournal = result.posJournalVouchers[0]!;
      const posTx = posJournal['TRANSACTIONS'] as { items: Record<string, unknown>[] };
      expect(posTx.items[0]!['GL_CODE']).toBe('102.GARANTI.001'); // Bank net
      expect(posTx.items[0]!['AMOUNT']).toBe('49000.00');
      expect(posTx.items[1]!['GL_CODE']).toBe('780.01.001'); // POS commission expense
      expect(posTx.items[1]!['AMOUNT']).toBe('1000.00');
      expect(posTx.items[2]!['GL_CODE']).toBe('108.01.001'); // Credit card clearing
      expect(posTx.items[2]!['AMOUNT']).toBe('50000.00');
    });
  });

  // ===========================================================================
  // 7. Concrete HttpLogoRestApiClient Wire Integration
  // ===========================================================================
  describe('7. Concrete HttpLogoRestApiClient Wire Execution', () => {
    it('acquires OAuth2 token, executes GET Query-Before-Retry on DOC_TRACK_NR, and posts glVouchers via fetchImpl', async () => {
      const requests: Array<{ method: string; url: string }> = [];
      const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? 'GET';
        requests.push({ method, url });

        if (url.endsWith('/api/v1/token')) {
          return new Response(JSON.stringify({ access_token: 'LOGO_OAUTH_TOKEN_777' }), {
            status: 200,
          });
        }
        if (method === 'GET' && url.includes('/api/v1/glVouchers?q=DOC_TRACK_NR=')) {
          return new Response(JSON.stringify({ items: [] }), { status: 200 });
        }
        if (method === 'POST' && url.endsWith('/api/v1/glVouchers')) {
          return new Response(JSON.stringify({ INTERNAL_REFERENCE: 554433 }), { status: 201 });
        }
        return new Response('Not Found', { status: 404 });
      }) as unknown as typeof fetch;

      const logoClient = new HttpLogoRestApiClient({
        baseUrl: 'https://logo.narven.local',
        username: 'NARVEN_API',
        password: 'SECRET',
        firmNr: '001',
        fetchImpl: mockFetch,
      });

      const res = await pushGlMahsupVoucher(
        {
          panopteshExtRefUid: 'f1e2d3c4-b5a6-4987-8123-456789abcdef',
          voucherDate: new Date('2026-11-16'),
          journalDescription: 'Night Audit Room Revenue Rollup',
          departmentCode: 'ROOMS',
          lines: [
            {
              accountCode: '108.01.001',
              sign: 0,
              lineMoney: Money.from('18500.00', 'TRY'),
              lineDescription: 'POS Settlement Receivable',
            },
            {
              accountCode: '600.01.001',
              sign: 1,
              lineMoney: Money.from('18500.00', 'TRY'),
              lineDescription: 'Accommodation Revenue',
            },
          ],
        },
        logoClient,
      );

      expect(res.status).toBe('ACK_CREATED');
      expect(res.logicalRef).toBe(554433);
      expect(requests).toHaveLength(3);
      expect(requests[0]!.url).toBe('https://logo.narven.local/api/v1/token');
      expect(requests[1]!.url).toContain(
        "https://logo.narven.local/api/v1/glVouchers?q=DOC_TRACK_NR='f1e2d3c4b5a649878123456789abcdef'",
      );
      expect(requests[2]!.url).toBe('https://logo.narven.local/api/v1/glVouchers');
    });
  });
});
