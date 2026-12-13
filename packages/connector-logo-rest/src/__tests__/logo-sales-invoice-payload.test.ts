import { describe, expect, it } from 'vitest';
import {
  buildLogoSalesInvoicePayload,
  HttpLogoRestApiClient,
  LOGO_SALES_INVOICE_FIELD_MAP,
} from '../index.js';

describe('Wave-7 Sprint 02: Logo Sales Invoice Payload & HttpLogoRestApiClient', () => {
  it('builds a multi-line sales invoice payload with exact amounts and rates', () => {
    const payload = buildLogoSalesInvoicePayload({
      docNumber: 'a1b2c3d4-e5f6-4789-abcd-0123456789ef',
      invoiceDate: '2026-07-15',
      documentType: 'E_ARSIV',
      buyer: {
        arpCode: '120.01.RETAIL',
        taxIdOrTckn: '10000000146',
        displayName: 'Selin Kaya',
      },
      lines: [
        {
          logoServiceCode: 'SRV_ROOM_STD',
          description: 'Room Accommodation Night 1',
          netTry: '10000.00',
          kdvRatePct: 10,
          kdvTry: '1000.00',
          kvRatePct: 1,
          kvTry: '100.00',
          grossTry: '11100.00',
        },
        {
          logoServiceCode: 'SRV_FNB_REST',
          description: 'Restaurant Dinner',
          netTry: '500.00',
          kdvRatePct: 10,
          kdvTry: '50.00',
          kvRatePct: 0,
          kvTry: '0.00',
          grossTry: '550.00',
        },
      ],
    });

    const F = LOGO_SALES_INVOICE_FIELD_MAP;
    expect(payload[F.ARP_CODE]).toBe('120.01.RETAIL');
    expect(payload[F.BUYER_TAX_ID]).toBe('10000000146');
    expect(payload[F.BUYER_TITLE]).toBe('Selin Kaya');
    expect(payload[F.DATE]).toBe('2026-07-15');
    expect(payload[F.DOC_NUMBER]).toBe('a1b2c3d4e5f64789abcd0123456789ef');

    const tx = payload[F.TRANSACTIONS] as Record<string, unknown>;
    const items = tx[F.ITEMS] as Array<Record<string, unknown>>;
    expect(items).toHaveLength(2);

    expect(items[0]![F.MASTER_CODE]).toBe('SRV_ROOM_STD');
    expect(items[0]![F.PRICE]).toBe('10000.00');
    expect(items[0]![F.TOTAL]).toBe('10000.00');
    expect(items[0]![F.VAT_RATE]).toBe(10);
    expect(items[0]![F.VAT_AMOUNT]).toBe('1000.00');
    expect(items[0]![F.ADD_TAX_CODE]).toBe('0059_KONAKLAMA');
    expect(items[0]![F.ADD_TAX_RATE]).toBe(1);
    expect(items[0]![F.ADD_TAX_AMOUNT]).toBe('100.00');

    expect(items[1]![F.MASTER_CODE]).toBe('SRV_FNB_REST');
    expect(items[1]![F.PRICE]).toBe('500.00');
    expect(items[1]![F.VAT_RATE]).toBe(10);
    expect(items[1]![F.VAT_AMOUNT]).toBe('50.00');
    expect(items[1]![F.ADD_TAX_RATE]).toBe(0);
    expect(items[1]![F.ADD_TAX_AMOUNT]).toBe('0.00');
  });

  it('throws LOGO_INVOICE_LINE_INVALID when kdvRatePct is missing', () => {
    expect(() =>
      buildLogoSalesInvoicePayload({
        docNumber: 'a1b2c3d4-e5f6-4789-abcd-0123456789ef',
        invoiceDate: '2026-07-15',
        documentType: 'E_ARSIV',
        buyer: {
          arpCode: '120.01.RETAIL',
          taxIdOrTckn: '10000000146',
          displayName: 'Selin Kaya',
        },
        lines: [
          {
            logoServiceCode: 'SRV_ROOM_STD',
            description: 'Room',
            netTry: '1000.00',
            kdvRatePct: undefined as unknown as number,
            kdvTry: '100.00',
            kvRatePct: 1,
            kvTry: '10.00',
            grossTry: '1110.00',
          },
        ],
      }),
    ).toThrow(/LOGO_INVOICE_LINE_INVALID/);
  });

  it('queryByDocTrackNr escapes single quotes, encodes q, and targets salesInvoices', async () => {
    const recordedUrls: string[] = [];
    const fetchStub: typeof fetch = async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      recordedUrls.push(url);
      return new Response(
        JSON.stringify({ items: [{ INTERNAL_REFERENCE: 4242, DOC_NUMBER: "a'b" }] }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    };

    const client = new HttpLogoRestApiClient({
      baseUrl: 'https://logo.example.test',
      firmNr: '042',
      staticAccessToken: 'tok-test',
      fetchImpl: fetchStub,
    });

    const found = await client.queryByDocTrackNr("a'b", 'salesInvoices');
    expect(found?.logicalRef).toBe(4242);
    expect(recordedUrls).toHaveLength(1);
    expect(recordedUrls[0]).toContain('/api/v1/salesInvoices?q=');
    expect(recordedUrls[0]).toContain(encodeURIComponent("DOC_TRACK_NR='a''b'"));
  });

  it('throws LOGO_FIRM_NR_NOT_CONFIGURED when firmNr and PANOPTESH_LOGO_FIRM_NR are unset', () => {
    const prevFirmNr = process.env['PANOPTESH_LOGO_FIRM_NR'];
    delete process.env['PANOPTESH_LOGO_FIRM_NR'];
    try {
      expect(
        () =>
          new HttpLogoRestApiClient({
            baseUrl: 'https://logo.example.test',
            staticAccessToken: 'tok-test',
          }),
      ).toThrow(/LOGO_FIRM_NR_NOT_CONFIGURED/);
    } finally {
      if (prevFirmNr !== undefined) {
        process.env['PANOPTESH_LOGO_FIRM_NR'] = prevFirmNr;
      }
    }
  });
});
