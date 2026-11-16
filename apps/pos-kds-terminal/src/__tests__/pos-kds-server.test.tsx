import type { AddressInfo } from 'node:net';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  createPosKdsTerminalServer,
  resetLivePosKdsStore,
  type PosKdsTerminalServer,
} from '../index.js';

describe('Wave 60 — POS Interactive Floorplan, Zero-Residual Split-Check & Fiscal Adisyon PDF', () => {
  let posServer: PosKdsTerminalServer;
  let posBaseUrl: string;
  const emittedBridgeEvents: Array<{ eventType: string; payload: Record<string, unknown> }> = [];

  beforeAll(async () => {
    resetLivePosKdsStore('wave60-pos-test');
    posServer = createPosKdsTerminalServer({
      tenantId: 'wave60-pos-test',
      onCrossAppMutation: (evt) => {
        emittedBridgeEvents.push({ eventType: evt.eventType, payload: evt.payload });
      },
    });
    await new Promise<void>((resolve) => {
      posServer.listen(0, '127.0.0.1', () => {
        const addr = posServer.address() as AddressInfo;
        posBaseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      posServer.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('renders interactive floorplan, split-by-seat, split-equal, and split-check preview panel on GET /pos', async () => {
    const res = await fetch(`${posBaseUrl}/pos`);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('data-testid="pos-interactive-floorplan"');
    expect(html).toContain('data-table-select="TBL-12"');
    expect(html).toContain('data-testid="pos-split-by-seat-btn"');
    expect(html).toContain('data-testid="pos-split-equal-btn"');
    expect(html).toContain('data-testid="pos-split-check-panel"');
    expect(html).toContain('data-testid="pos-download-adisyon-pdf-btn"');
  });

  it('splits 100.00 TRY 3-ways into 33.34, 33.33, 33.33 with zero kuruş residual via POST /api/pos/split-check', async () => {
    const res = await fetch(`${posBaseUrl}/api/pos/split-check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        checkId: 'CHK-100-WATERFALL',
        splitMode: 'EQUAL_N_WAYS',
        splitCount: 3,
        totalTry: '100.00',
      }),
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      checkId: string;
      splitMode: string;
      originalTotalTry: string;
      zeroResidualVerified: boolean;
      subChecks: Array<{ subCheckId: string; shareIndex: number; amountTry: string }>;
    };

    expect(body.ok).toBe(true);
    expect(body.checkId).toBe('CHK-100-WATERFALL');
    expect(body.splitMode).toBe('EQUAL_N_WAYS');
    expect(body.originalTotalTry).toBe('100.00');
    expect(body.zeroResidualVerified).toBe(true);
    expect(body.subChecks).toEqual([
      expect.objectContaining({
        subCheckId: 'CHK-100-WATERFALL-S1',
        shareIndex: 1,
        amountTry: '33.34',
      }),
      expect.objectContaining({
        subCheckId: 'CHK-100-WATERFALL-S2',
        shareIndex: 2,
        amountTry: '33.33',
      }),
      expect.objectContaining({
        subCheckId: 'CHK-100-WATERFALL-S3',
        shareIndex: 3,
        amountTry: '33.33',
      }),
    ]);

    expect(emittedBridgeEvents.some((e) => e.eventType === 'POS_CHECK_SPLIT')).toBe(true);
  });

  it('streams binary Fiscal Adisyon PDF with %PDF-1.4 and WINANSI_TR_ISO8859_9_DIFFERENCES on GET /api/pos/adisyon-pdf', async () => {
    const res = await fetch(`${posBaseUrl}/api/pos/adisyon-pdf?checkId=CHK-100-WATERFALL`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/pdf');
    expect(res.headers.get('x-panoptesh-pdf-encoding')).toBe('WINANSI_TR_ISO8859_9_DIFFERENCES');

    const text = await res.text();
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('WINANSI_TR_ISO8859_9_DIFFERENCES');
    expect(text).toContain('/Differences [ 208 /Gbreve 221 /Idotaccent');
    expect(text).toContain('CHK-100-WATERFALL');
  });
});
