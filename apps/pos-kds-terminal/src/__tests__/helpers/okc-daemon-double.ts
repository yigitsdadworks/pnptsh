/**
 * Test double for the edge-LAN ÖKC daemon (/api/gmp3/health, /api/gmp3/tahsilat).
 * Production code never defaults a device: tests that settle must provide one explicitly.
 */
import http from 'node:http';
import type { AddressInfo } from 'node:net';

export interface OkcDaemonDouble {
  readonly url: string;
  readonly calls: Array<{ path: string; body: Record<string, unknown> }>;
  close(): Promise<void>;
}

export async function startOkcDaemonDouble(): Promise<OkcDaemonDouble> {
  const calls: Array<{ path: string; body: Record<string, unknown> }> = [];
  let seq = 0;
  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      calls.push({ path: req.url ?? '', body });
      res.setHeader('content-type', 'application/json');
      if (req.url === '/api/gmp3/health') {
        res.end(JSON.stringify({ healthy: true, reason: 'OK' }));
        return;
      }
      if (req.url === '/api/gmp3/tahsilat') {
        seq += 1;
        res.end(
          JSON.stringify({
            fiscalStatus: 'SYNCED',
            okcReceiptNo: `OKC-TEST-${String(seq).padStart(6, '0')}`,
            zReportNo: 1,
            timestampUtc: new Date().toISOString(),
          }),
        );
        return;
      }
      res.statusCode = 404;
      res.end('{}');
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    url,
    calls,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

/** D3-safe card authorization evidence for a CARD tender of `amountTry`. */
export function cardAuthEvidence(amountTry: string, n = Math.floor(Math.random() * 1e9)): Record<string, unknown> {
  return {
    amountTry,
    bankAuthCode: `AUTH${n}`,
    hostRef: `HOST${n}`,
    terminalId: 'BANK-T1',
    batchNo: '0001',
    stan: String(n),
    cardMask: '411111******1111',
    source: 'OKC_TAHSILAT',
  };
}
