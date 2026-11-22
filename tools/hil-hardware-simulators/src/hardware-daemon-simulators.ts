/**
 * Non-Production Test & Simulator Hardware Daemon Servers (@panoptesh/hil-hardware-simulators)
 *
 * Strictly for test harnesses and Hardware-in-the-Loop (HIL) verification:
 * - Gmp3SimulatorTcpServer: real node:net TCP server parsing STX/TLV/ETX + CRC-16/CCITT (0x1021) and replying 0x06 ACK / 0x15 NAK.
 * - ModbusTurnstileSimulatorServer: real node:net TCP Modbus server handling FC 0x05 Write Single Coil & Kale sector write-back frames.
 * - MockPatroniClusterServer: dual-node Patroni REST API (/patroni, /failover) for Node A <-> Node B VIP orchestration.
 * - MockVposAcquirerServer: isolated bank VPOS authorization endpoint for PCI vault outbound TLS tests.
 * - MockPcscCardReaderTransport: simulated PC/SC APDU transport returning 90 00 SW1/SW2.
 * - generateSimulatorMtlsBundle(): ephemeral CA + SAN 127.0.0.1/localhost mTLS server & client certs.
 *
 * Production code MUST NEVER import from @panoptesh/hil-hardware-simulators.
 */

import crypto from 'node:crypto';
import http from 'node:http';
import net from 'node:net';

function computeSimulatorCrc16Ccitt(buf: Buffer): number {
  let crc = 0xffff;
  for (let i = 0; i < buf.length; i++) {
    const byte = buf[i] ?? 0;
    crc ^= (byte << 8) & 0xffff;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc & 0xffff;
}

export interface Gmp3ReceivedFrameRecord {
  readonly rawHex: string;
  readonly crcValid: boolean;
  readonly terminalId?: string | undefined;
  readonly sequenceNo?: number | undefined;
  readonly commandTag: number;
  readonly receivedAtIso: string;
}

export class Gmp3SimulatorTcpServer {
  private server: net.Server | null = null;
  private simulateNak = false;
  private offlineRejectConnections = false;
  public readonly receivedFrames: Gmp3ReceivedFrameRecord[] = [];
  public port = 0;
  public host = '127.0.0.1';

  setSimulateNak(enabled: boolean): void {
    this.simulateNak = enabled;
  }

  setOffline(offline: boolean): void {
    this.offlineRejectConnections = offline;
  }

  async start(host = '127.0.0.1', port = 0): Promise<number> {
    this.host = host;
    this.server = net.createServer((socket) => {
      if (this.offlineRejectConnections) {
        socket.destroy();
        return;
      }
      const chunks: Buffer[] = [];
      let timer: NodeJS.Timeout | null = null;

      const processBuffer = () => {
        if (chunks.length === 0) return;
        const buf = Buffer.concat(chunks);
        chunks.length = 0;
        if (buf.length < 6 || buf[0] !== 0x02) {
          socket.write(Buffer.from([0x15]));
          return;
        }
        const bodyNoCrc = buf.subarray(0, buf.length - 2);
        const expectedCrc = computeSimulatorCrc16Ccitt(bodyNoCrc);
        const actualCrc = buf.readUInt16BE(buf.length - 2);
        const crcValid = expectedCrc === actualCrc && bodyNoCrc[bodyNoCrc.length - 1] === 0x03;

        let offset = 1;
        let terminalId: string | undefined;
        let sequenceNo: number | undefined;
        let firstTag = 0;
        const tlvEnd = bodyNoCrc.length - 1;
        while (offset + 3 <= tlvEnd) {
          const tag = buf.readUInt16BE(offset);
          if (firstTag === 0) firstTag = tag;
          const len = buf.readUInt8(offset + 2);
          offset += 3;
          if (offset + len > tlvEnd) break;
          const val = buf.subarray(offset, offset + len);
          if (tag === 0xdf01) {
            terminalId = val.toString('utf8');
          } else if (tag === 0xdf02 && val.length === 4) {
            sequenceNo = val.readUInt32BE(0);
          }
          offset += len;
        }

        this.receivedFrames.push({
          rawHex: buf.toString('hex'),
          crcValid,
          ...(terminalId ? { terminalId } : {}),
          ...(sequenceNo !== undefined ? { sequenceNo } : {}),
          commandTag: firstTag,
          receivedAtIso: new Date().toISOString(),
        });

        if (!crcValid || this.simulateNak) {
          socket.end(Buffer.from([0x15]));
          return;
        }

        const ackBody = Buffer.from(`ACK|OK|${terminalId ?? 'OKC'}|SEQ:${sequenceNo ?? 0}`, 'utf8');
        socket.end(Buffer.concat([Buffer.from([0x06]), ackBody]));
      };

      socket.on('data', (chunk: Buffer) => {
        chunks.push(chunk);
        if (timer) clearTimeout(timer);
        const combined = Buffer.concat(chunks);
        // Check if STX..ETX+2B appears complete
        if (combined.length >= 6 && combined[0] === 0x02 && combined[combined.length - 3] === 0x03) {
          processBuffer();
        } else {
          timer = setTimeout(processBuffer, 15);
        }
      });
      socket.on('end', () => {
        if (timer) clearTimeout(timer);
        processBuffer();
      });
    });

    await new Promise<void>((resolve, reject) => {
      this.server!.once('error', reject);
      this.server!.listen(port, host, () => resolve());
    });
    const addr = this.server.address();
    this.port = typeof addr === 'object' && addr !== null ? addr.port : port;
    return this.port;
  }

  async stop(): Promise<void> {
    if (!this.server) return;
    await new Promise<void>((resolve) => this.server!.close(() => resolve()));
    this.server = null;
  }
}

export interface ModbusTurnstileCommandRecord {
  readonly transactionId: number;
  readonly unitId: number;
  readonly functionCode: number;
  readonly address: number;
  readonly valueHex: string;
  readonly rawHex: string;
}

export class ModbusTurnstileSimulatorServer {
  private server: net.Server | null = null;
  public port = 0;
  public host = '127.0.0.1';
  public readonly coils = new Map<number, boolean>();
  public readonly commands: ModbusTurnstileCommandRecord[] = [];

  async start(host = '127.0.0.1', port = 0): Promise<number> {
    this.host = host;
    this.server = net.createServer((socket) => {
      socket.on('data', (chunk: Buffer) => {
        if (chunk.length < 12) return;
        const txId = chunk.readUInt16BE(0);
        const unitId = chunk.readUInt8(6);
        const fc = chunk.readUInt8(7);
        const addr = chunk.readUInt16BE(8);
        const val = chunk.subarray(10);

        if (fc === 0x05 && val.length >= 2) {
          this.coils.set(addr, val.readUInt16BE(0) === 0xff00);
        }
        this.commands.push({
          transactionId: txId,
          unitId,
          functionCode: fc,
          address: addr,
          valueHex: val.toString('hex'),
          rawHex: chunk.toString('hex'),
        });

        // Standard Modbus TCP response echoing MBAP + FC + addr/status
        const resp = Buffer.alloc(12);
        resp.writeUInt16BE(txId, 0);
        resp.writeUInt16BE(0x0000, 2);
        resp.writeUInt16BE(6, 4);
        resp.writeUInt8(unitId, 6);
        resp.writeUInt8(fc, 7);
        resp.writeUInt16BE(addr, 8);
        if (val.length >= 2) {
          resp.writeUInt16BE(val.readUInt16BE(0), 10);
        }
        socket.write(resp);
      });
    });

    await new Promise<void>((resolve, reject) => {
      this.server!.once('error', reject);
      this.server!.listen(port, host, () => resolve());
    });
    const addr = this.server.address();
    this.port = typeof addr === 'object' && addr !== null ? addr.port : port;
    return this.port;
  }

  async stop(): Promise<void> {
    if (!this.server) return;
    await new Promise<void>((resolve) => this.server!.close(() => resolve()));
    this.server = null;
  }
}

export class MockPatroniClusterServer {
  private serverA: http.Server | null = null;
  private serverB: http.Server | null = null;
  public nodeAUrl = '';
  public nodeBUrl = '';
  public primaryNode: 'NODE_A' | 'NODE_B' = 'NODE_A';

  private createNodeHandler(nodeId: 'NODE_A' | 'NODE_B'): http.RequestListener {
    return (req, res) => {
      const urlPath = (req.url ?? '/').split('?')[0];
      res.setHeader('content-type', 'application/json');
      if (req.method === 'GET' && urlPath === '/patroni') {
        const isMaster = this.primaryNode === nodeId;
        res.writeHead(isMaster ? 200 : 503);
        res.end(
          JSON.stringify({
            state: 'running',
            role: isMaster ? 'master' : 'replica',
            cluster_name: 'panoptesh-edge-lan',
            scope: nodeId,
            patroni: { version: '4.0.0' },
          }),
        );
        return;
      }
      if (req.method === 'POST' && urlPath === '/failover') {
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', () => {
          let candidate: string | undefined;
          try {
            const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') as Record<
              string,
              unknown
            >;
            candidate = typeof parsed['candidate'] === 'string' ? parsed['candidate'] : undefined;
          } catch {
            candidate = undefined;
          }
          if (candidate === 'NODE_A' || candidate === 'NODE_B') {
            this.primaryNode = candidate;
          } else {
            this.primaryNode = this.primaryNode === 'NODE_A' ? 'NODE_B' : 'NODE_A';
          }
          res.writeHead(200);
          res.end(
            JSON.stringify({
              ok: true,
              status: 'Successfully switched over',
              primaryNode: this.primaryNode,
            }),
          );
        });
        return;
      }
      res.writeHead(404);
      res.end(JSON.stringify({ error: 'Not Found' }));
    };
  }

  async start(host = '127.0.0.1'): Promise<{ nodeAUrl: string; nodeBUrl: string }> {
    this.serverA = http.createServer(this.createNodeHandler('NODE_A'));
    this.serverB = http.createServer(this.createNodeHandler('NODE_B'));

    await Promise.all([
      new Promise<void>((resolve) => this.serverA!.listen(0, host, () => resolve())),
      new Promise<void>((resolve) => this.serverB!.listen(0, host, () => resolve())),
    ]);
    const addrA = this.serverA.address();
    const addrB = this.serverB.address();
    const portA = typeof addrA === 'object' && addrA ? addrA.port : 0;
    const portB = typeof addrB === 'object' && addrB ? addrB.port : 0;
    this.nodeAUrl = `http://${host}:${portA}`;
    this.nodeBUrl = `http://${host}:${portB}`;
    return { nodeAUrl: this.nodeAUrl, nodeBUrl: this.nodeBUrl };
  }

  async stop(): Promise<void> {
    await Promise.all([
      this.serverA ? new Promise<void>((resolve) => this.serverA!.close(() => resolve())) : Promise.resolve(),
      this.serverB ? new Promise<void>((resolve) => this.serverB!.close(() => resolve())) : Promise.resolve(),
    ]);
    this.serverA = null;
    this.serverB = null;
  }
}

export interface VposReceivedAuthRequest {
  readonly panLast4: string;
  readonly panLength: number;
  readonly expiryMonth: number;
  readonly expiryYear: number;
  readonly amount?: string | undefined;
  readonly currency?: string | undefined;
  readonly merchantTransactionRef?: string | undefined;
  readonly authCode: string;
}

export class MockVposAcquirerServer {
  private server: http.Server | null = null;
  private forceDeclineReason: string | null = null;
  private seq = 1000;
  public url = '';
  public readonly authorizedRequests: VposReceivedAuthRequest[] = [];

  setForceDecline(reason: string | null): void {
    this.forceDeclineReason = reason;
  }

  async start(host = '127.0.0.1', port = 0): Promise<string> {
    this.server = http.createServer((req, res) => {
      const urlPath = (req.url ?? '/').split('?')[0];
      res.setHeader('content-type', 'application/json');
      if (req.method === 'POST' && (urlPath === '/vpos/authorize' || urlPath === '/authorize')) {
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', () => {
          try {
            const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') as Record<
              string,
              unknown
            >;
            const pan = typeof parsed['pan'] === 'string' ? parsed['pan'].replace(/[\s-]/g, '') : '';
            if (!pan || pan.length < 13) {
              res.writeHead(400);
              res.end(JSON.stringify({ approved: false, error: 'INVALID_PAN_FROM_VAULT' }));
              return;
            }
            if (this.forceDeclineReason) {
              res.writeHead(402);
              res.end(
                JSON.stringify({
                  approved: false,
                  error: 'VPOS_DECLINED',
                  declineReason: this.forceDeclineReason,
                }),
              );
              return;
            }
            this.seq += 1;
            const authCode = `AUTH-${this.seq}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
            const rrn = `612000${String(this.seq).padStart(6, '0')}`;
            this.authorizedRequests.push({
              panLast4: pan.slice(-4),
              panLength: pan.length,
              expiryMonth: Number(parsed['expiryMonth'] ?? 0),
              expiryYear: Number(parsed['expiryYear'] ?? 0),
              ...(typeof parsed['amount'] === 'string' ? { amount: parsed['amount'] } : {}),
              ...(typeof parsed['currency'] === 'string' ? { currency: parsed['currency'] } : {}),
              ...(typeof parsed['merchantTransactionRef'] === 'string'
                ? { merchantTransactionRef: parsed['merchantTransactionRef'] }
                : {}),
              authCode,
            });
            res.writeHead(200);
            res.end(
              JSON.stringify({
                approved: true,
                authCode,
                rrn,
                hostRef: `BANK-POS-${this.seq}`,
              }),
            );
          } catch (err) {
            res.writeHead(400);
            res.end(JSON.stringify({ approved: false, error: String(err) }));
          }
        });
        return;
      }
      res.writeHead(404);
      res.end(JSON.stringify({ error: 'Not Found' }));
    });

    await new Promise<void>((resolve, reject) => {
      this.server!.once('error', reject);
      this.server!.listen(port, host, () => resolve());
    });
    const addr = this.server.address();
    const boundPort = typeof addr === 'object' && addr ? addr.port : port;
    this.url = `http://${host}:${boundPort}/vpos/authorize`;
    return this.url;
  }

  async stop(): Promise<void> {
    if (!this.server) return;
    await new Promise<void>((resolve) => this.server!.close(() => resolve()));
    this.server = null;
  }
}

export class MockPcscCardReaderTransport {
  private connected = true;
  public readonly transmittedApdus: Array<Record<string, unknown>> = [];

  setConnected(connected: boolean): void {
    this.connected = connected;
  }

  isReaderConnected(): boolean {
    return this.connected;
  }

  async transmitApduSequence(
    apdus: {
      selectAppApduHex: string;
      authAesApduHex: string;
      writeSector1ApduHex: string;
      writeSector2ApduHex: string;
      crc32Hex: string;
    },
    payload: { stayId: string; primaryDoorAddr: string },
  ): Promise<{ sw1: number; sw2: number; readerName: string; atrHex: string }> {
    if (!this.connected) {
      throw new Error('CARD_READER_NOT_PRESENT: Simulated PC/SC reader disconnected');
    }
    this.transmittedApdus.push({
      stayId: payload.stayId,
      primaryDoorAddr: payload.primaryDoorAddr,
      ...apdus,
    });
    return {
      sw1: 0x90,
      sw2: 0x00,
      readerName: 'ACS ACR122U PICC Interface (HIL)',
      atrHex: '3B8F8001804F0CA000000306030001000000006A',
    };
  }
}

function derLen(len: number): Buffer {
  if (len < 128) return Buffer.from([len]);
  if (len < 256) return Buffer.from([0x81, len]);
  return Buffer.from([0x82, (len >> 8) & 0xff, len & 0xff]);
}

function derTag(tag: number, body: Buffer): Buffer {
  return Buffer.concat([Buffer.from([tag]), derLen(body.length), body]);
}

function derSeq(body: Buffer): Buffer {
  return derTag(0x30, body);
}

function derRdn(oid: number[], val: string, strTag = 0x0c): Buffer {
  return derTag(0x31, derSeq(Buffer.concat([derTag(0x06, Buffer.from(oid)), derTag(strTag, Buffer.from(val, 'utf8'))])));
}

function signX509CertPem(params: {
  subjectCn: string;
  issuerCn: string;
  issuerPrivateKeyPem: string;
  subjectPublicKeyPem: string;
  isCa: boolean;
  sanDns?: string;
  sanIp?: string;
}): string {
  const spkiDer = crypto.createPublicKey(params.subjectPublicKeyPem).export({ type: 'spki', format: 'der' });
  const algId = derSeq(
    Buffer.concat([
      Buffer.from([0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x0b]),
      Buffer.from([0x05, 0x00]),
    ]),
  );
  const issuerDn = derSeq(
    Buffer.concat([derRdn([0x55, 0x04, 0x06], 'TR', 0x13), derRdn([0x55, 0x04, 0x03], params.issuerCn)]),
  );
  const subjectDn = derSeq(
    Buffer.concat([derRdn([0x55, 0x04, 0x06], 'TR', 0x13), derRdn([0x55, 0x04, 0x03], params.subjectCn)]),
  );
  const serialBytes = crypto.randomBytes(8);
  serialBytes[0] = (serialBytes[0]! & 0x7f) || 1;
  const serial = derTag(0x02, serialBytes);
  const validity = derSeq(
    Buffer.concat([
      derTag(0x17, Buffer.from('250101000000Z', 'ascii')),
      derTag(0x17, Buffer.from('350101000000Z', 'ascii')),
    ]),
  );

  const extensionsList: Buffer[] = [];
  // BasicConstraints OID 2.5.29.19
  const basicConstraintsVal = params.isCa
    ? derSeq(Buffer.from([0x01, 0x01, 0xff]))
    : derSeq(Buffer.alloc(0));
  extensionsList.push(
    derSeq(
      Buffer.concat([
        Buffer.from([0x06, 0x03, 0x55, 0x1d, 0x13]),
        Buffer.from([0x01, 0x01, 0xff]), // critical = TRUE
        derTag(0x04, basicConstraintsVal),
      ]),
    ),
  );
  if (params.sanDns || params.sanIp) {
    const sanItems: Buffer[] = [];
    if (params.sanDns) {
      sanItems.push(derTag(0x82, Buffer.from(params.sanDns, 'ascii')));
    }
    if (params.sanIp) {
      const octets = params.sanIp.split('.').map((n) => Number.parseInt(n, 10));
      sanItems.push(derTag(0x87, Buffer.from(octets)));
    }
    extensionsList.push(
      derSeq(
        Buffer.concat([
          Buffer.from([0x06, 0x03, 0x55, 0x1d, 0x11]), // subjectAltName
          derTag(0x04, derSeq(Buffer.concat(sanItems))),
        ]),
      ),
    );
  }
  const extensionsExplicit = derTag(0xa3, derSeq(Buffer.concat(extensionsList)));

  const tbs = derSeq(
    Buffer.concat([
      Buffer.from([0xa0, 0x03, 0x02, 0x01, 0x02]),
      serial,
      algId,
      issuerDn,
      validity,
      subjectDn,
      spkiDer,
      extensionsExplicit,
    ]),
  );
  const sig = crypto.sign('sha256', tbs, params.issuerPrivateKeyPem);
  const certDer = derSeq(Buffer.concat([tbs, algId, derTag(0x03, Buffer.concat([Buffer.from([0x00]), sig]))]));
  const b64 = certDer.toString('base64').replace(/(.{64})/g, '$1\n');
  return `-----BEGIN CERTIFICATE-----\n${b64.trimEnd()}\n-----END CERTIFICATE-----\n`;
}

export interface SimulatorMtlsBundle {
  readonly caCertPem: string;
  readonly serverKeyPem: string;
  readonly serverCertPem: string;
  readonly clientKeyPem: string;
  readonly clientCertPem: string;
}

export function generateSimulatorMtlsBundle(): SimulatorMtlsBundle {
  const caKeys = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const srvKeys = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const cliKeys = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  const caCertPem = signX509CertPem({
    subjectCn: 'Panoptesh HIL Internal Root CA',
    issuerCn: 'Panoptesh HIL Internal Root CA',
    issuerPrivateKeyPem: caKeys.privateKey,
    subjectPublicKeyPem: caKeys.publicKey,
    isCa: true,
  });
  const serverCertPem = signX509CertPem({
    subjectCn: 'localhost',
    issuerCn: 'Panoptesh HIL Internal Root CA',
    issuerPrivateKeyPem: caKeys.privateKey,
    subjectPublicKeyPem: srvKeys.publicKey,
    isCa: false,
    sanDns: 'localhost',
    sanIp: '127.0.0.1',
  });
  const clientCertPem = signX509CertPem({
    subjectCn: 'panoptesh-edge-client',
    issuerCn: 'Panoptesh HIL Internal Root CA',
    issuerPrivateKeyPem: caKeys.privateKey,
    subjectPublicKeyPem: cliKeys.publicKey,
    isCa: false,
    sanDns: 'panoptesh-edge-client',
  });

  return {
    caCertPem,
    serverKeyPem: srvKeys.privateKey,
    serverCertPem,
    clientKeyPem: cliKeys.privateKey,
    clientCertPem,
  };
}
