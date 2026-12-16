/**
 * @panoptesh/edge-lan-hardware-service
 *
 * VLAN 10 Active/Active LAN Hardware Daemon (configured via PANOPTESH_EDGE_VIP):
 * - Dual-Node Active/Active Patroni REST orchestrator (handlePatroniVipFailover < 3,000 ms zero-re-pair handoff).
 * - Networked TCP/IP GMP-3 YN ÖKC fiscal dispatcher over node:net STX/TLV/ETX + CRC-16/CCITT + 0x06 ACK / 0x15 NAK.
 * - Online thermal/pool turnstile controller over Modbus TCP / Wiegand relay transport (GX-04 with Fire Alarm Maker-Checker Fail-Open).
 * - Network ESC/POS thermal kitchen printer router (with automatic backup printer failover on paper-out/offline).
 * - Main Gate ANPR license plate matcher (SEC-03).
 * - mTLS + x-hardware-service-token authentication enforced across all HTTP routes.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import type tls from 'node:tls';
import { Money, Decimal, isInsecureDevBypassAllowed, toClientSafeError } from '@panoptesh/kernel';

// ============================================================================
// 0. Hardware Daemon Errors & Auth Helpers
// ============================================================================

export function probeTcpEndpointAsync(
  host: string,
  port: number,
  timeoutMs = 500,
): Promise<{ readonly reachable: boolean; readonly errorDetail: string | null }> {
  return new Promise((resolve) => {
    let settled = false;
    const socket = net.createConnection({ host, port });

    const finish = (reachable: boolean, errorDetail: string | null): void => {
      if (settled) return;
      settled = true;
      socket.removeAllListeners();
      try {
        socket.destroy();
      } catch {
        // ignore close race
      }
      resolve({ reachable, errorDetail });
    };

    socket.setTimeout(timeoutMs);
    socket.once('connect', () => {
      finish(true, null);
    });
    socket.once('timeout', () => {
      finish(false, `TCP_PROBE_TIMEOUT: ${host}:${port} did not respond within ${timeoutMs}ms`);
    });
    socket.once('error', (err) => {
      const code = (err as NodeJS.ErrnoException)?.code ?? 'TCP_ERROR';
      finish(false, `TCP_PROBE_ERROR (${code}): ${host}:${port} — ${err.message}`);
    });
  });
}

export class HardwareControllerOfflineError extends Error {
  readonly code: string;
  readonly statusCode = 503;

  constructor(code: string, message: string) {
    super(message.startsWith(code) ? message : `${code}: ${message}`);
    this.name = 'HardwareControllerOfflineError';
    this.code = code;
  }
}

/**
 * Wave-19 Sprint 02 (P1-9): typed ÖKC device errors. Classification is by type, never by message substring.
 * - OkcUnreachableError: connection / timeout / no ACK / device marked offline -> safe to queue & replay.
 * - OkcRejectedError: the device REFUSED the frame (0x15 NAK) -> never replay; FISCAL_REJECTED.
 */
export class OkcUnreachableError extends HardwareControllerOfflineError {
  constructor(message: string) {
    super('GMP3_DEVICE_OFFLINE', message);
    this.name = 'OkcUnreachableError';
  }
}

export class OkcRejectedError extends Error {
  readonly code = 'GMP3_NAK_REJECTED';
  readonly deviceCode: string | null;
  constructor(message: string, deviceCode: string | null = null) {
    super(message.startsWith('GMP3_NAK_REJECTED') ? message : `GMP3_NAK_REJECTED: ${message}`);
    this.name = 'OkcRejectedError';
    this.deviceCode = deviceCode;
  }
}

export interface DaemonTlsOptions {
  readonly key: string | Buffer;
  readonly cert: string | Buffer;
  readonly ca?: string | Buffer | undefined;
  readonly requestCert?: boolean | undefined;
  readonly rejectUnauthorized?: boolean | undefined;
}

export function resolveDaemonTlsOptionsFromEnv(
  explicit?: DaemonTlsOptions | undefined,
): DaemonTlsOptions | undefined {
  if (explicit) return explicit;
  const keyPath = process.env['PANOPTESH_DAEMON_TLS_KEY_PATH']?.trim();
  const certPath = process.env['PANOPTESH_DAEMON_TLS_CERT_PATH']?.trim();
  const caPath = process.env['PANOPTESH_DAEMON_TLS_CA_PATH']?.trim();
  if (keyPath && certPath) {
    return {
      key: fs.readFileSync(keyPath),
      cert: fs.readFileSync(certPath),
      ...(caPath ? { ca: fs.readFileSync(caPath), requestCert: true, rejectUnauthorized: true } : {}),
    };
  }
  return undefined;
}

function isHardwareServiceCallerAuthorized(
  req: http.IncomingMessage,
  expectedToken: string,
): boolean {
  const maybeTlsSocket = req.socket as Partial<tls.TLSSocket>;
  if (maybeTlsSocket.encrypted && maybeTlsSocket.authorized === true) {
    return true;
  }
  if (!expectedToken) {
    return false;
  }
  const headerToken = req.headers['x-hardware-service-token'];
  const authHeader = req.headers['authorization'];
  const candidate =
    typeof headerToken === 'string' && headerToken.trim().length > 0
      ? headerToken.trim()
      : typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')
        ? authHeader.slice(7).trim()
        : '';
  if (!candidate) {
    return false;
  }
  const a = Buffer.from(candidate, 'utf8');
  const b = Buffer.from(expectedToken, 'utf8');
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

// ============================================================================
// 1. Dual-Node Active/Active Patroni VIP Failover Coordinator
// ============================================================================

export type EdgeNodeId = 'NODE_A' | 'NODE_B';
export type NodeRole = 'PRIMARY' | 'STANDBY' | 'FAILING_OVER';

export interface NodeHealthStatus {
  nodeId: EdgeNodeId;
  role: NodeRole;
  isAlive: boolean;
  pgSyncLagBytes: number;
  lastHeartbeatUtc: string;
}

export interface FailoverResult {
  success: boolean;
  previousPrimary: EdgeNodeId;
  newPrimary: EdgeNodeId;
  vip: string;
  durationMs: number;
  zeroRePairHandoff: boolean;
  activeSocketsRetained: number;
  timestampUtc: string;
  reason: string;
  patroniLeaderVerified: boolean;
}

export interface PatroniClusterEndpoints {
  readonly vip?: string | undefined;
  readonly nodeAUrl?: string | undefined;
  readonly nodeBUrl?: string | undefined;
  readonly patroniToken?: string | undefined;
  readonly fetchFn?: typeof fetch | undefined;
}

export class PatroniFailoverCoordinator {
  readonly vip: string;
  private primaryNode: EdgeNodeId = 'NODE_A';
  private standbyNode: EdgeNodeId = 'NODE_B';
  private isFailingOver = false;
  private failoverHistory: FailoverResult[] = [];
  private activeDeviceSockets: Map<string, { deviceType: string; remoteIp: string; connectedAt: string }> = new Map();
  private nodeAUrl: string | undefined;
  private nodeBUrl: string | undefined;
  private patroniToken: string | undefined;
  private fetchFn: typeof fetch;

  constructor(
    initialPrimary: EdgeNodeId = 'NODE_A',
    endpoints?: PatroniClusterEndpoints | undefined,
  ) {
    this.vip = endpoints?.vip?.trim() || process.env['PANOPTESH_EDGE_VIP']?.trim() || '127.0.0.1';
    this.primaryNode = initialPrimary;
    this.standbyNode = initialPrimary === 'NODE_A' ? 'NODE_B' : 'NODE_A';
    this.nodeAUrl = endpoints?.nodeAUrl ?? process.env['PANOPTESH_PATRONI_NODE_A_URL']?.trim();
    this.nodeBUrl = endpoints?.nodeBUrl ?? process.env['PANOPTESH_PATRONI_NODE_B_URL']?.trim();
    this.patroniToken = endpoints?.patroniToken ?? process.env['PANOPTESH_PATRONI_TOKEN']?.trim();
    this.fetchFn = endpoints?.fetchFn ?? globalThis.fetch;
  }

  configureEndpoints(endpoints: PatroniClusterEndpoints): void {
    if (endpoints.nodeAUrl !== undefined) this.nodeAUrl = endpoints.nodeAUrl;
    if (endpoints.nodeBUrl !== undefined) this.nodeBUrl = endpoints.nodeBUrl;
    if (endpoints.patroniToken !== undefined) this.patroniToken = endpoints.patroniToken;
    if (endpoints.fetchFn !== undefined) this.fetchFn = endpoints.fetchFn;
  }

  getPrimaryNode(): EdgeNodeId {
    return this.primaryNode;
  }

  getStandbyNode(): EdgeNodeId {
    return this.standbyNode;
  }

  registerDeviceSocket(deviceId: string, deviceType: string, remoteIp: string): void {
    this.activeDeviceSockets.set(deviceId, {
      deviceType,
      remoteIp,
      connectedAt: new Date().toISOString(),
    });
  }

  deregisterDeviceSocket(deviceId: string): void {
    this.activeDeviceSockets.delete(deviceId);
  }

  getRegisteredDeviceCount(): number {
    return this.activeDeviceSockets.size;
  }

  private resolveNodeUrl(nodeId: EdgeNodeId): string {
    const raw = nodeId === 'NODE_A' ? this.nodeAUrl : this.nodeBUrl;
    if (!raw || raw.trim().length === 0) {
      throw new HardwareControllerOfflineError(
        'PATRONI_ENDPOINTS_NOT_CONFIGURED',
        `Patroni REST endpoint for ${nodeId} is not configured (set PANOPTESH_PATRONI_NODE_A_URL and PANOPTESH_PATRONI_NODE_B_URL).`,
      );
    }
    return raw.replace(/\/+$/, '');
  }

  /**
   * Queries real Patroni REST API (/patroni, POST /failover) to orchestrate zero-re-pair VIP handoff in < 3,000 ms.
   */
  async handlePatroniVipFailover(
    targetNodeId: EdgeNodeId,
    reason: string,
  ): Promise<FailoverResult> {
    const startTime = Date.now();

    if (this.isFailingOver) {
      throw new Error('Failover already in progress');
    }

    if (targetNodeId === this.primaryNode) {
      return {
        success: true,
        previousPrimary: this.primaryNode,
        newPrimary: this.primaryNode,
        vip: this.vip,
        durationMs: 0,
        zeroRePairHandoff: true,
        activeSocketsRetained: this.activeDeviceSockets.size,
        timestampUtc: new Date().toISOString(),
        reason: 'Target is already primary; no-op.',
        patroniLeaderVerified: true,
      };
    }

    this.isFailingOver = true;
    const previous = this.primaryNode;
    const currentPrimaryUrl = this.resolveNodeUrl(previous);
    const targetUrl = this.resolveNodeUrl(targetNodeId);

    const authHeaders: Record<string, string> = {
      'content-type': 'application/json',
      ...(this.patroniToken ? { authorization: `Bearer ${this.patroniToken}` } : {}),
    };

    try {
      // 1. Inspect current primary Patroni health
      const preRes = await this.fetchFn(`${currentPrimaryUrl}/patroni`, {
        method: 'GET',
        headers: authHeaders,
        signal: AbortSignal.timeout(1500),
      });
      if (!preRes.ok && preRes.status !== 503) {
        throw new HardwareControllerOfflineError(
          'PATRONI_PRIMARY_UNREACHABLE',
          `Patroni health check failed on ${currentPrimaryUrl} with HTTP ${preRes.status}`,
        );
      }

      // 2. Request controlled switchover/failover via Patroni REST API
      const failoverRes = await this.fetchFn(`${currentPrimaryUrl}/failover`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          leader: previous,
          candidate: targetNodeId,
          reason,
        }),
        signal: AbortSignal.timeout(2000),
      });
      if (!failoverRes.ok) {
        throw new HardwareControllerOfflineError(
          'PATRONI_FAILOVER_REJECTED',
          `Patroni /failover returned HTTP ${failoverRes.status} from ${currentPrimaryUrl}`,
        );
      }

      // 3. Verify promoted standby now reports leader/master role
      const postRes = await this.fetchFn(`${targetUrl}/patroni`, {
        method: 'GET',
        headers: authHeaders,
        signal: AbortSignal.timeout(1500),
      });
      if (!postRes.ok) {
        throw new HardwareControllerOfflineError(
          'PATRONI_TARGET_NOT_PRIMARY',
          `Target node ${targetNodeId} (${targetUrl}) did not report HTTP 200 primary after failover (HTTP ${postRes.status})`,
        );
      }
      const postJson = (await postRes.json()) as Record<string, unknown>;
      const role = String(postJson['role'] ?? '').toLowerCase();
      if (role !== 'master' && role !== 'primary' && role !== 'leader') {
        throw new Error(
          `Patroni switchover verification failed: ${targetNodeId} reported role='${role || 'unknown'}'`,
        );
      }

      this.primaryNode = targetNodeId;
      this.standbyNode = previous;

      const elapsedMs = Date.now() - startTime;
      if (elapsedMs > 3000) {
        throw new Error(`Failover exceeded SLA: took ${elapsedMs} ms (must be < 3,000 ms)`);
      }

      const result: FailoverResult = {
        success: true,
        previousPrimary: previous,
        newPrimary: targetNodeId,
        vip: this.vip,
        durationMs: elapsedMs,
        zeroRePairHandoff: true,
        activeSocketsRetained: this.activeDeviceSockets.size,
        timestampUtc: new Date().toISOString(),
        reason,
        patroniLeaderVerified: true,
      };

      this.failoverHistory.push(result);
      return result;
    } catch (err) {
      if (err instanceof HardwareControllerOfflineError) {
        throw err;
      }
      throw new HardwareControllerOfflineError(
        'PATRONI_CLUSTER_ERROR',
        err instanceof Error ? err.message : String(err),
      );
    } finally {
      this.isFailingOver = false;
    }
  }

  getFailoverHistory(): readonly FailoverResult[] {
    return this.failoverHistory;
  }
}

// ============================================================================
// 2. Networked TCP/IP GMP-3 YN ÖKC Fiscal Dispatcher
// ============================================================================

export type Gmp3TenderType = 'CASH' | 'CREDIT_CARD' | 'ROOM_FOLIO_CARI' | 'WRISTBAND';

export interface Gmp3ReceiptItem {
  departmentCode: number; // 1: 1% KDV, 2: 10% KDV, 3: 20% KDV, etc.
  name: string;
  unitAmount: Money;
  unitQty: number;
  kdvPercent: number;
}

export interface Gmp3ReceiptRequest {
  terminalId: string;
  cashierId: string;
  receiptNumber: number;
  stayId?: string;
  folioWindowId?: string;
  items: Gmp3ReceiptItem[];
  tenders: { tenderType: Gmp3TenderType; amount: Money }[];
  readonly tipLiability?: Money | undefined;
}

export interface Gmp3BinaryTlvFields {
  terminalId: string;
  sequenceNo: number;
  matrahKurus: bigint;
  kdvKurus: bigint;
  tipKurus: bigint;
}

export interface Gmp3BinaryTlvFrameResult {
  frameHex: string;
  crc16Hex: string;
  stxByte: 0x02;
  etxByte: 0x03;
  byteLength: number;
}

/**
 * Genuine CRC-16/CCITT (0x1021 polynomial, initial 0xFFFF) over raw Buffer bytes.
 */
export function computeCrc16Ccitt(buf: Buffer): number {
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

function encodeTlvField(tag: number, valueBuf: Buffer): Buffer {
  const header = Buffer.alloc(3);
  header.writeUInt16BE(tag & 0xffff, 0);
  header.writeUInt8(valueBuf.length & 0xff, 2);
  return Buffer.concat([header, valueBuf]);
}

/**
 * Encodes TÜBİTAK BİLGEM GMP-3 binary TLV frame:
 * STX (0x02) + Tag-Length-Value binary fields + ETX (0x03) + 2-byte big-endian CRC-16/CCITT.
 */
export function encodeGmp3BinaryTlvFrame(fields: Gmp3BinaryTlvFields): Gmp3BinaryTlvFrameResult {
  const termBuf = Buffer.from(fields.terminalId, 'utf-8');
  const seqBuf = Buffer.alloc(4);
  seqBuf.writeUInt32BE(fields.sequenceNo >>> 0, 0);

  const matrahBuf = Buffer.alloc(8);
  matrahBuf.writeBigInt64BE(fields.matrahKurus, 0);

  const kdvBuf = Buffer.alloc(8);
  kdvBuf.writeBigInt64BE(fields.kdvKurus, 0);

  const tipBuf = Buffer.alloc(8);
  tipBuf.writeBigInt64BE(fields.tipKurus, 0);

  const tlvPayload = Buffer.concat([
    encodeTlvField(0xdf01, termBuf),
    encodeTlvField(0xdf02, seqBuf),
    encodeTlvField(0xdf03, matrahBuf),
    encodeTlvField(0xdf04, kdvBuf),
    encodeTlvField(0xdf05, tipBuf),
  ]);

  const bodyWithFraming = Buffer.concat([
    Buffer.from([0x02]),
    tlvPayload,
    Buffer.from([0x03]),
  ]);

  const crc16 = computeCrc16Ccitt(bodyWithFraming);
  const crcBuf = Buffer.alloc(2);
  crcBuf.writeUInt16BE(crc16, 0);

  const fullFrame = Buffer.concat([bodyWithFraming, crcBuf]);

  return {
    frameHex: fullFrame.toString('hex'),
    crc16Hex: crcBuf.toString('hex'),
    stxByte: 0x02,
    etxByte: 0x03,
    byteLength: fullFrame.length,
  };
}

export function encodeGmp3ZReportTlvFrame(terminalId: string, zNumber: number): Gmp3BinaryTlvFrameResult {
  const termBuf = Buffer.from(terminalId, 'utf-8');
  const zBuf = Buffer.alloc(4);
  zBuf.writeUInt32BE(zNumber >>> 0, 0);

  const tlvPayload = Buffer.concat([
    encodeTlvField(0xdf10, zBuf),
    encodeTlvField(0xdf01, termBuf),
  ]);

  const bodyWithFraming = Buffer.concat([Buffer.from([0x02]), tlvPayload, Buffer.from([0x03])]);
  const crc16 = computeCrc16Ccitt(bodyWithFraming);
  const crcBuf = Buffer.alloc(2);
  crcBuf.writeUInt16BE(crc16, 0);
  const fullFrame = Buffer.concat([bodyWithFraming, crcBuf]);
  return {
    frameHex: fullFrame.toString('hex'),
    crc16Hex: crcBuf.toString('hex'),
    stxByte: 0x02,
    etxByte: 0x03,
    byteLength: fullFrame.length,
  };
}

export interface Gmp3DeviceFiscalFields {
  readonly fiscalReceiptNo: string | null;
  readonly zReportNo: number | null;
  readonly receiptNumber: number | null;
  readonly ekuuHash: string | null;
  readonly gibQrPayload: string | null;
}

export interface Gmp3DeviceAckResult {
  readonly acked: boolean;
  readonly rawResponseHex: string;
  readonly fiscalReceiptNo?: string | null | undefined;
  readonly zReportNo?: number | null | undefined;
  readonly receiptNumber?: number | null | undefined;
  readonly ekuuHash?: string | null | undefined;
  readonly gibQrPayload?: string | null | undefined;
}

export interface Gmp3DeviceTransport {
  sendTlvFrameAndAwaitAck(
    host: string,
    port: number,
    frame: Buffer,
    timeoutMs?: number,
  ): Promise<Gmp3DeviceAckResult>;
}

/**
 * Encodes a GMP-3 device-returned fiscal response TLV payload (prefixed with 0x06 ACK).
 * Tags:
 * - 0xdf21: fiscalReceiptNo (UTF-8)
 * - 0xdf22: zReportNo (UInt32BE)
 * - 0xdf23: ekuuHash (UTF-8)
 * - 0xdf24: gibQrPayload (UTF-8)
 * - 0xdf25: receiptNumber (UInt32BE)
 */
export function encodeGmp3DeviceFiscalResponseTlv(fields: {
  fiscalReceiptNo?: string | null | undefined;
  zReportNo?: number | null | undefined;
  receiptNumber?: number | null | undefined;
  ekuuHash?: string | null | undefined;
  gibQrPayload?: string | null | undefined;
}): Buffer {
  const parts: Buffer[] = [];
  if (fields.fiscalReceiptNo && fields.fiscalReceiptNo.trim().length > 0) {
    parts.push(encodeTlvField(0xdf21, Buffer.from(fields.fiscalReceiptNo.trim(), 'utf-8')));
  }
  if (typeof fields.zReportNo === 'number' && Number.isInteger(fields.zReportNo) && fields.zReportNo > 0) {
    const zBuf = Buffer.alloc(4);
    zBuf.writeUInt32BE(fields.zReportNo >>> 0, 0);
    parts.push(encodeTlvField(0xdf22, zBuf));
  }
  if (fields.ekuuHash && fields.ekuuHash.trim().length > 0) {
    parts.push(encodeTlvField(0xdf23, Buffer.from(fields.ekuuHash.trim(), 'utf-8')));
  }
  if (fields.gibQrPayload && fields.gibQrPayload.trim().length > 0) {
    parts.push(encodeTlvField(0xdf24, Buffer.from(fields.gibQrPayload.trim(), 'utf-8')));
  }
  if (
    typeof fields.receiptNumber === 'number' &&
    Number.isInteger(fields.receiptNumber) &&
    fields.receiptNumber > 0
  ) {
    const rBuf = Buffer.alloc(4);
    rBuf.writeUInt32BE(fields.receiptNumber >>> 0, 0);
    parts.push(encodeTlvField(0xdf25, rBuf));
  }
  const bodyWithFraming = Buffer.concat([
    Buffer.from([0x02]),
    ...parts,
    Buffer.from([0x03]),
  ]);
  const crc16 = computeCrc16Ccitt(bodyWithFraming);
  const crcBuf = Buffer.alloc(2);
  crcBuf.writeUInt16BE(crc16, 0);
  return Buffer.concat([Buffer.from([0x06]), bodyWithFraming, crcBuf]);
}

/**
 * Parses real GMP-3 device-returned fiscal response TLV fields from rawResponseHex.
 * Returns null for every field not explicitly returned by the physical ÖKC device.
 */
export function parseGmp3DeviceFiscalResponse(rawResponseHex: string): Gmp3DeviceFiscalFields {
  const empty: Gmp3DeviceFiscalFields = {
    fiscalReceiptNo: null,
    zReportNo: null,
    receiptNumber: null,
    ekuuHash: null,
    gibQrPayload: null,
  };
  if (!rawResponseHex || rawResponseHex.length < 10) {
    return empty;
  }
  const raw = Buffer.from(rawResponseHex, 'hex');
  const stxOffset = raw[0] === 0x06 ? 1 : 0;
  if (raw.length < stxOffset + 4 || raw[stxOffset] !== 0x02) {
    return empty;
  }
  const etxIdx = raw.length - 3;
  if (etxIdx <= stxOffset || raw[etxIdx] !== 0x03) {
    return empty;
  }
  const expectedCrc = computeCrc16Ccitt(raw.subarray(stxOffset, etxIdx + 1));
  const actualCrc = raw.readUInt16BE(etxIdx + 1);
  if (expectedCrc !== actualCrc) {
    return empty;
  }

  let fiscalReceiptNo: string | null = null;
  let zReportNo: number | null = null;
  let receiptNumber: number | null = null;
  let ekuuHash: string | null = null;
  let gibQrPayload: string | null = null;

  let cursor = stxOffset + 1;
  while (cursor + 3 <= etxIdx) {
    const tag = raw.readUInt16BE(cursor);
    const len = raw.readUInt8(cursor + 2);
    cursor += 3;
    if (cursor + len > etxIdx) break;
    const val = raw.subarray(cursor, cursor + len);
    cursor += len;
    if (tag === 0xdf21) {
      const s = val.toString('utf-8').trim();
      if (s.length > 0) fiscalReceiptNo = s;
    } else if (tag === 0xdf22) {
      const n = val.length === 4 ? val.readUInt32BE(0) : Number.parseInt(val.toString('utf-8').trim(), 10);
      if (Number.isInteger(n) && n > 0) zReportNo = n;
    } else if (tag === 0xdf23) {
      const s = val.toString('utf-8').trim();
      if (s.length > 0) ekuuHash = s;
    } else if (tag === 0xdf24) {
      const s = val.toString('utf-8').trim();
      if (s.length > 0) gibQrPayload = s;
    } else if (tag === 0xdf25) {
      const n = val.length === 4 ? val.readUInt32BE(0) : Number.parseInt(val.toString('utf-8').trim(), 10);
      if (Number.isInteger(n) && n > 0) receiptNumber = n;
    }
  }

  return {
    fiscalReceiptNo,
    zReportNo,
    receiptNumber,
    ekuuHash,
    gibQrPayload,
  };
}

export class TcpGmp3DeviceTransport implements Gmp3DeviceTransport {
  sendTlvFrameAndAwaitAck(
    host: string,
    port: number,
    frame: Buffer,
    timeoutMs = 2000,
  ): Promise<Gmp3DeviceAckResult> {
    return new Promise((resolve, reject) => {
      if (!host || !port || port <= 0) {
        reject(new OkcUnreachableError(`Invalid GMP-3 endpoint ${host}:${port}`));
        return;
      }
      const chunks: Buffer[] = [];
      let settled = false;
      const socket = net.createConnection({ host, port });
      socket.setTimeout(timeoutMs);

      const finishError = (err: Error) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        reject(err);
      };

      const finishAck = (full: Buffer) => {
        if (settled) return;
        settled = true;
        socket.end();
        const rawResponseHex = full.toString('hex');
        const parsed = parseGmp3DeviceFiscalResponse(rawResponseHex);
        resolve({
          acked: true,
          rawResponseHex,
          fiscalReceiptNo: parsed.fiscalReceiptNo,
          zReportNo: parsed.zReportNo,
          receiptNumber: parsed.receiptNumber,
          ekuuHash: parsed.ekuuHash,
          gibQrPayload: parsed.gibQrPayload,
        });
      };

      socket.on('connect', () => {
        socket.write(frame);
      });

      socket.on('data', (chunk: Buffer) => {
        chunks.push(chunk);
        const full = Buffer.concat(chunks);
        const firstByte = full[0];
        if (firstByte === 0x06) {
          if (full.length === 1) {
            finishAck(full);
          } else if (full[1] === 0x02) {
            // Wait until STX..ETX+2-byte CRC frame completes
            if (full.length >= 6 && full[full.length - 3] === 0x03) {
              finishAck(full);
            }
          } else {
            finishAck(full);
          }
        } else if (firstByte === 0x15) {
          finishError(new OkcRejectedError(`Fiscal terminal at ${host}:${port} returned 0x15 NAK`, 'NAK_0x15'));
        }
      });

      socket.on('end', () => {
        if (settled) return;
        const full = Buffer.concat(chunks);
        if (full.length > 0 && full[0] === 0x06) {
          finishAck(full);
        } else if (full.length > 0 && full[0] === 0x15) {
          finishError(new OkcRejectedError(`Fiscal terminal at ${host}:${port} returned 0x15 NAK`, 'NAK_0x15'));
        } else {
          finishError(
            new OkcUnreachableError(`GMP-3 device at ${host}:${port} closed TCP connection without 0x06 ACK`),
          );
        }
      });

      socket.on('timeout', () => {
        finishError(
          new OkcUnreachableError(`GMP-3 device at ${host}:${port} timed out after ${timeoutMs}ms waiting for 0x06 ACK`),
        );
      });

      socket.on('error', (err: Error) => {
        finishError(
          new OkcUnreachableError(`GMP-3 TCP connection failed (${host}:${port}): ${err.message}`),
        );
      });
    });
  }
}

export type Gmp3FiscalStatus = 'SYNCED' | 'FISCAL_PENDING';

export interface Gmp3ReceiptResponse {
  success: boolean;
  fiscalStatus: Gmp3FiscalStatus;
  terminalId: string;
  receiptNumber: number | null;
  zReportNumber: number | null;
  zReportNo: number | null;
  okcReceiptNo: string | null;
  fiscalSlipUid: string | null;
  fiscalTotal: Money;
  kdvTotal: Money;
  qrCodeData: string | null;
  gibQrUrl: string | null;
  ejArchiveHash: string | null;
  ejHash: string | null;
  timestampUtc: string;
  rawFrameHex: string;
  tlvBinaryFrameHex: string;
  crc16CcittHex: string;
  hardwareAckHex: string;
}

export interface Gmp3DailyZReportResponse {
  success: boolean;
  fiscalStatus: Gmp3FiscalStatus;
  terminalId: string;
  zNumber: number | null;
  totalGrossRevenue: Money;
  totalKdv: Money;
  receiptCount: number;
  timestampUtc: string;
  clearedFromAccumulator: boolean;
  hardwareAckHex: string;
}

export class Gmp3FiscalDispatcher {
  private readonly transport: Gmp3DeviceTransport;
  private terminalStates: Map<
    string,
    {
      ip: string;
      port: number;
      currentZNumber: number | null;
      lastReceiptNumber: number | null;
      isOnline: boolean;
      paperStatus: 'OK' | 'LOW' | 'OUT';
      fiscalTotalToday: Money;
      kdvTotalToday: Money;
      receiptCountToday: number;
    }
  > = new Map();

  private readonly pgQueryFn?:
    | ((sql: string, params?: readonly unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>)
    | undefined;

  constructor(
    options?:
      | {
          transport?: Gmp3DeviceTransport | undefined;
          pgQueryFn?:
            | ((sql: string, params?: readonly unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>)
            | undefined;
        }
      | undefined,
  ) {
    this.transport = options?.transport ?? new TcpGmp3DeviceTransport();
    this.pgQueryFn = options?.pgQueryFn;
  }

  hasTerminal(terminalId: string): boolean {
    return this.terminalStates.has(terminalId);
  }

  registerTerminal(terminalId: string, ip: string, port = 4444): void {
    const cleanIp = ip.trim();
    if (!cleanIp) {
      throw new Error(`GMP3_TERMINAL_ENDPOINT_REQUIRED: Explicit ÖKC terminal host/IP is required for '${terminalId}'.`);
    }
    this.terminalStates.set(terminalId, {
      ip: cleanIp,
      port,
      currentZNumber: null,
      lastReceiptNumber: null,
      isOnline: true,
      paperStatus: 'OK',
      fiscalTotalToday: Money.zero('TRY'),
      kdvTotalToday: Money.zero('TRY'),
      receiptCountToday: 0,
    });
  }

  setTerminalPaperStatus(terminalId: string, paperStatus: 'OK' | 'LOW' | 'OUT'): void {
    const term = this.terminalStates.get(terminalId);
    if (term) term.paperStatus = paperStatus;
  }

  setTerminalOnline(terminalId: string, isOnline: boolean): void {
    const term = this.terminalStates.get(terminalId);
    if (term) term.isOnline = isOnline;
  }

  async persistTerminalCountersToPostgresAsync(
    queryFn: (sql: string, params?: readonly unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>,
    terminalId: string,
  ): Promise<void> {
    const term = this.terminalStates.get(terminalId);
    if (!term || term.currentZNumber === null || term.lastReceiptNumber === null) return;
    await queryFn(
      `CREATE SCHEMA IF NOT EXISTS panoptesh_runtime;
       CREATE TABLE IF NOT EXISTS panoptesh_runtime.edge_hardware_gmp3_state (
         terminal_id text PRIMARY KEY,
         ip_addr text NOT NULL,
         tcp_port int NOT NULL,
         current_z_number int NOT NULL,
         last_receipt_number int NOT NULL,
         updated_at timestamptz NOT NULL DEFAULT now()
       )`,
    );
    await queryFn(
      `INSERT INTO panoptesh_runtime.edge_hardware_gmp3_state
         (terminal_id, ip_addr, tcp_port, current_z_number, last_receipt_number, updated_at)
       VALUES ($1, $2, $3, $4, $5, now())
       ON CONFLICT (terminal_id) DO UPDATE SET
         current_z_number = EXCLUDED.current_z_number,
         last_receipt_number = EXCLUDED.last_receipt_number,
         updated_at = now()`,
      [terminalId, term.ip, term.port, term.currentZNumber, term.lastReceiptNumber],
    );
  }

  async hydrateTerminalCountersFromPostgresAsync(
    queryFn: (sql: string, params?: readonly unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>,
  ): Promise<number> {
    let res: { rows: Array<Record<string, unknown>> };
    try {
      res = await queryFn(
        `SELECT terminal_id, ip_addr, tcp_port, current_z_number, last_receipt_number
           FROM panoptesh_runtime.edge_hardware_gmp3_state`,
      );
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === '42P01' || code === '3F000') {
        try {
          await queryFn(
            `CREATE SCHEMA IF NOT EXISTS panoptesh_runtime;
             CREATE TABLE IF NOT EXISTS panoptesh_runtime.edge_hardware_gmp3_state (
               terminal_id text PRIMARY KEY,
               ip_addr text NOT NULL,
               tcp_port int NOT NULL,
               current_z_number int NOT NULL,
               last_receipt_number int NOT NULL,
               updated_at timestamptz NOT NULL DEFAULT now()
             )`,
          );
          res = await queryFn(
            `SELECT terminal_id, ip_addr, tcp_port, current_z_number, last_receipt_number
               FROM panoptesh_runtime.edge_hardware_gmp3_state`,
          );
        } catch (ddlErr) {
          const ddlCode = (ddlErr as { code?: string })?.code;
          if (ddlCode === '42501') {
            return 0;
          }
          throw ddlErr;
        }
      } else if (code === '42501') {
        return 0;
      } else {
        throw err;
      }
    }
    let restored = 0;
    for (const r of res.rows) {
      const id = String(r['terminal_id'] ?? '').trim();
      const ipAddr = String(r['ip_addr'] ?? '').trim();
      if (!id || !ipAddr) continue;
      const parsedZ = Number(r['current_z_number']);
      const parsedRec = Number(r['last_receipt_number']);
      const hydratedZ = Number.isInteger(parsedZ) && parsedZ > 0 ? parsedZ : null;
      const hydratedRec = Number.isInteger(parsedRec) && parsedRec > 0 ? parsedRec : null;
      const existing = this.terminalStates.get(id);
      if (existing) {
        if (hydratedZ !== null) existing.currentZNumber = hydratedZ;
        if (hydratedRec !== null) existing.lastReceiptNumber = hydratedRec;
      } else {
        this.terminalStates.set(id, {
          ip: ipAddr,
          port: Number(r['tcp_port'] ?? 4444),
          currentZNumber: hydratedZ,
          lastReceiptNumber: hydratedRec,
          isOnline: true,
          paperStatus: 'OK',
          fiscalTotalToday: Money.zero('TRY'),
          kdvTotalToday: Money.zero('TRY'),
          receiptCountToday: 0,
        });
      }
      restored += 1;
    }
    return restored;
  }

  async dispatchFiscalReceipt(request: Gmp3ReceiptRequest): Promise<Gmp3ReceiptResponse> {
    const term = this.terminalStates.get(request.terminalId);
    if (!term) {
      throw new Error(`GMP-3 Terminal ${request.terminalId} not registered`);
    }
    if (!term.isOnline) {
      throw new OkcUnreachableError(`GMP-3 Terminal ${request.terminalId} is OFFLINE`);
    }
    if (term.paperStatus === 'OUT') {
      throw new Error(`GMP-3 Terminal ${request.terminalId} error: PAPER_OUT`);
    }

    if (request.items.length === 0) {
      throw new Error('Receipt must contain at least one item');
    }

    // Calculate line totals and taxes strictly using Money
    let computedTotal = Money.zero('TRY');
    let computedKdv = Money.zero('TRY');

    for (const item of request.items) {
      const lineTotal = item.unitAmount.multiply(item.unitQty);
      computedTotal = computedTotal.add(lineTotal);

      const kdvRateDecimal = new Decimal(item.kdvPercent).dividedBy(100);
      const divisor = new Decimal(1).plus(kdvRateDecimal);
      const taxBase = lineTotal.amount.dividedBy(divisor);
      const lineTax = lineTotal.amount.minus(taxBase);
      computedKdv = computedKdv.add(Money.from(lineTax, 'TRY'));
    }

    let tenderTotal = Money.zero('TRY');
    for (const tender of request.tenders) {
      tenderTotal = tenderTotal.add(tender.amount);
    }

    if (!computedTotal.equals(tenderTotal)) {
      throw new Error(
        `Tender sum (${tenderTotal.format()}) does not match fiscal total (${computedTotal.format()})`,
      );
    }

    const wireSeqNo =
      typeof request.receiptNumber === 'number' &&
      Number.isInteger(request.receiptNumber) &&
      request.receiptNumber > 0
        ? request.receiptNumber
        : 0;
    const matrahKurus = computedTotal.subtract(computedKdv).toKurus();
    const kdvKurus = computedKdv.toKurus();
    const binaryTlv = encodeGmp3BinaryTlvFrame({
      terminalId: request.terminalId,
      sequenceNo: wireSeqNo,
      matrahKurus,
      kdvKurus,
      tipKurus: (request.tipLiability ?? Money.zero('TRY')).toKurus(),
    });

    // Transmit binary TLV packet over TCP socket and require physical 0x06 ACK
    const hwAck = await this.transport.sendTlvFrameAndAwaitAck(
      term.ip,
      term.port,
      Buffer.from(binaryTlv.frameHex, 'hex'),
    );
    if (!hwAck.acked) {
      throw new OkcUnreachableError(`GMP-3 Terminal ${request.terminalId} at ${term.ip}:${term.port} did not acknowledge frame`);
    }

    return this.buildReceiptResponseFromAck(term, request.terminalId, hwAck, binaryTlv, computedTotal, computedKdv);
  }

  private async buildReceiptResponseFromAck(
    term: { currentZNumber: number | null; lastReceiptNumber: number | null; receiptCountToday: number; fiscalTotalToday: Money; kdvTotalToday: Money },
    terminalId: string,
    hwAck: Gmp3DeviceAckResult,
    binaryTlv: Gmp3BinaryTlvFrameResult,
    computedTotal: Money,
    computedKdv: Money,
  ): Promise<Gmp3ReceiptResponse> {
    // D7/D6: Parse ONLY real device-returned fiscal TLV identifiers.
    // Never fabricate Z numbers, slip IDs, GİB QR URLs, or EJ hashes locally.
    const parsedTlv = parseGmp3DeviceFiscalResponse(hwAck.rawResponseHex);
    const deviceOkcReceiptNo =
      (typeof hwAck.fiscalReceiptNo === 'string' && hwAck.fiscalReceiptNo.trim().length > 0
        ? hwAck.fiscalReceiptNo.trim()
        : parsedTlv.fiscalReceiptNo) ?? null;
    const deviceZReportNo =
      (typeof hwAck.zReportNo === 'number' && Number.isInteger(hwAck.zReportNo) && hwAck.zReportNo > 0
        ? hwAck.zReportNo
        : parsedTlv.zReportNo) ?? null;
    const deviceReceiptNo =
      (typeof hwAck.receiptNumber === 'number' &&
      Number.isInteger(hwAck.receiptNumber) &&
      hwAck.receiptNumber > 0
        ? hwAck.receiptNumber
        : parsedTlv.receiptNumber) ?? null;
    const deviceEjHash =
      (typeof hwAck.ekuuHash === 'string' && hwAck.ekuuHash.trim().length > 0
        ? hwAck.ekuuHash.trim()
        : parsedTlv.ekuuHash) ?? null;
    const deviceGibQrUrl =
      (typeof hwAck.gibQrPayload === 'string' && hwAck.gibQrPayload.trim().length > 0
        ? hwAck.gibQrPayload.trim()
        : parsedTlv.gibQrPayload) ?? null;

    const hasAuthoritativeDeviceFiscalIds =
      deviceOkcReceiptNo !== null && deviceZReportNo !== null && deviceZReportNo > 0;
    const fiscalStatus: Gmp3FiscalStatus = hasAuthoritativeDeviceFiscalIds
      ? 'SYNCED'
      : 'FISCAL_PENDING';

    if (hasAuthoritativeDeviceFiscalIds) {
      term.currentZNumber = deviceZReportNo;
      if (deviceReceiptNo !== null) {
        term.lastReceiptNumber = deviceReceiptNo;
      }
      term.receiptCountToday += 1;
      term.fiscalTotalToday = term.fiscalTotalToday.add(computedTotal);
      term.kdvTotalToday = term.kdvTotalToday.add(computedKdv);
      if (this.pgQueryFn) {
        await this.persistTerminalCountersToPostgresAsync(this.pgQueryFn, terminalId);
      }
    }

    return {
      success: true,
      fiscalStatus,
      terminalId: terminalId,
      receiptNumber: hasAuthoritativeDeviceFiscalIds ? deviceReceiptNo : null,
      zReportNumber: hasAuthoritativeDeviceFiscalIds ? deviceZReportNo : null,
      zReportNo: hasAuthoritativeDeviceFiscalIds ? deviceZReportNo : null,
      okcReceiptNo: hasAuthoritativeDeviceFiscalIds ? deviceOkcReceiptNo : null,
      fiscalSlipUid: hasAuthoritativeDeviceFiscalIds ? deviceOkcReceiptNo : null,
      fiscalTotal: computedTotal,
      kdvTotal: computedKdv,
      qrCodeData: hasAuthoritativeDeviceFiscalIds ? deviceGibQrUrl : null,
      gibQrUrl: hasAuthoritativeDeviceFiscalIds ? deviceGibQrUrl : null,
      ejArchiveHash: hasAuthoritativeDeviceFiscalIds ? deviceEjHash : null,
      ejHash: hasAuthoritativeDeviceFiscalIds ? deviceEjHash : null,
      timestampUtc: new Date().toISOString(),
      rawFrameHex: binaryTlv.frameHex,
      tlvBinaryFrameHex: binaryTlv.frameHex,
      crc16CcittHex: binaryTlv.crc16Hex,
      hardwareAckHex: hwAck.rawResponseHex,
    };
  }

  /**
   * Wave-19 Sprint 02 (P1-9): cheap pre-flight health probe (no frame sent). The caller bounds it with its own timeout.
   */
  checkOkcHealth(terminalId: string): { healthy: boolean; reason: string } {
    const term = this.terminalStates.get(terminalId);
    if (!term) return { healthy: false, reason: 'OKC_TERMINAL_NOT_REGISTERED' };
    if (!term.isOnline) return { healthy: false, reason: 'GMP3_DEVICE_OFFLINE' };
    if (term.paperStatus === 'OUT') return { healthy: false, reason: 'PAPER_OUT' };
    return { healthy: true, reason: 'OK' };
  }

  /**
   * Wave-19 Sprint 02 (P0-3 / L-21, VUK 598): payment-only Tahsilat Belgesi. No items, no departmentCode,
   * no locally invented receipt sequence (the device assigns it). tenders[] must sum to totalTry.
   */
  async dispatchTahsilat(request: {
    terminalId: string;
    externalRef: string;
    totalTry: string;
    tenders: ReadonlyArray<{ tenderType: 'CASH' | 'CARD'; amountTry: string }>;
  }): Promise<Gmp3ReceiptResponse> {
    const term = this.terminalStates.get(request.terminalId);
    if (!term) {
      throw new OkcUnreachableError(`GMP-3 Terminal ${request.terminalId} not registered`);
    }
    if (!term.isOnline) {
      throw new OkcUnreachableError(`GMP-3 Terminal ${request.terminalId} is OFFLINE`);
    }
    if (term.paperStatus === 'OUT') {
      throw new OkcUnreachableError(`GMP-3 Terminal ${request.terminalId} error: PAPER_OUT`);
    }
    if (request.tenders.length === 0) {
      throw new Error('TAHSILAT_TENDERS_REQUIRED');
    }
    const total = Money.from(request.totalTry, 'TRY');
    let tenderTotal = Money.zero('TRY');
    for (const t of request.tenders) tenderTotal = tenderTotal.add(Money.from(t.amountTry, 'TRY'));
    if (!total.equals(tenderTotal) || !total.amount.gt(0)) {
      throw new Error(`Tender sum (${tenderTotal.format()}) does not match Tahsilat total (${total.format()})`);
    }
    const kdvZero = Money.zero('TRY');
    const binaryTlv = encodeGmp3BinaryTlvFrame({
      terminalId: request.terminalId,
      sequenceNo: 0,
      matrahKurus: total.toKurus(),
      kdvKurus: kdvZero.toKurus(),
      tipKurus: Money.zero('TRY').toKurus(),
    });
    const hwAck = await this.transport.sendTlvFrameAndAwaitAck(
      term.ip,
      term.port,
      Buffer.from(binaryTlv.frameHex, 'hex'),
    );
    if (!hwAck.acked) {
      throw new OkcUnreachableError(
        `GMP-3 Terminal ${request.terminalId} at ${term.ip}:${term.port} did not acknowledge Tahsilat frame (externalRef=${request.externalRef})`,
      );
    }
    return this.buildReceiptResponseFromAck(term, request.terminalId, hwAck, binaryTlv, total, kdvZero);
  }

  async triggerDailyZReport(terminalId: string): Promise<Gmp3DailyZReportResponse> {
    const term = this.terminalStates.get(terminalId);
    if (!term) {
      throw new Error(`GMP-3 Terminal ${terminalId} not registered`);
    }
    if (!term.isOnline) {
      throw new HardwareControllerOfflineError(
        'GMP3_DEVICE_OFFLINE',
        `GMP-3 Terminal ${terminalId} is OFFLINE`,
      );
    }

    const zFrame = encodeGmp3ZReportTlvFrame(terminalId, term.currentZNumber ?? 0);
    const hwAck = await this.transport.sendTlvFrameAndAwaitAck(
      term.ip,
      term.port,
      Buffer.from(zFrame.frameHex, 'hex'),
    );
    if (!hwAck.acked) {
      throw new HardwareControllerOfflineError(
        'GMP3_DEVICE_OFFLINE',
        `GMP-3 Terminal ${terminalId} did not ACK Z-report command`,
      );
    }

    const parsedTlv = parseGmp3DeviceFiscalResponse(hwAck.rawResponseHex);
    const deviceZNo =
      (typeof hwAck.zReportNo === 'number' && Number.isInteger(hwAck.zReportNo) && hwAck.zReportNo > 0
        ? hwAck.zReportNo
        : parsedTlv.zReportNo) ?? null;
    const fiscalStatus: Gmp3FiscalStatus = deviceZNo !== null ? 'SYNCED' : 'FISCAL_PENDING';

    const response: Gmp3DailyZReportResponse = {
      success: true,
      fiscalStatus,
      terminalId,
      zNumber: deviceZNo,
      totalGrossRevenue: term.fiscalTotalToday,
      totalKdv: term.kdvTotalToday,
      receiptCount: term.receiptCountToday,
      timestampUtc: new Date().toISOString(),
      clearedFromAccumulator: deviceZNo !== null,
      hardwareAckHex: hwAck.rawResponseHex,
    };

    if (deviceZNo !== null) {
      term.currentZNumber = deviceZNo;
      term.lastReceiptNumber = 0;
      term.receiptCountToday = 0;
      term.fiscalTotalToday = Money.zero('TRY');
      term.kdvTotalToday = Money.zero('TRY');

      if (this.pgQueryFn) {
        await this.persistTerminalCountersToPostgresAsync(this.pgQueryFn, terminalId);
      }
    }

    return response;
  }
}

// ============================================================================
// 3. Online Thermal/Pool Turnstile Controller (GX-04) via Modbus TCP
// ============================================================================

export type GenderScheduleMode = 'WOMEN_ONLY' | 'MEN_ONLY' | 'MIXED_FAMILY' | 'TRANSITION_SWEEP';

export interface TurnstileCardTap {
  cardUid: string;
  stayId: string;
  guestGender: 'FEMALE' | 'MALE' | 'UNSPECIFIED';
  guestName: string;
  allowedZones: string[];
  doorActivationState: 'ACTIVE' | 'HELD_UNTIL_ROOM_READY';
  roomNumber: string;
}

export interface TurnstileTapResult {
  decision: 'ALLOW' | 'DENY';
  reason: string;
  turnstileId: string;
  zoneId: string;
  unlockedDurationMs: number;
  hardwareTxId?: string | undefined;
  kaleSectorWriteBack?: {
    stayId: string;
    roomNumber: string;
    updatedState: 'ACTIVE';
    rawPayloadHex: string;
  } | undefined;
}

export interface TransitionSweepSignOff {
  zoneId: string;
  supervisorStaffId: string;
  facilityCleared: boolean;
  inspectionNotes: string;
  targetSchedule: GenderScheduleMode;
}

export interface TurnstileRelayTransport {
  triggerCoilUnlock(
    turnstileId: string,
    durationMs: number,
  ): Promise<{ acknowledged: boolean; hardwareTxId: string }>;
  triggerFireAlarmAllCoils(alertCode: string): Promise<{ acknowledged: boolean; hardwareTxId: string }>;
  writeSectorWriteBack(
    turnstileId: string,
    cardUid: string,
    sectorWriteApdu: Buffer,
  ): Promise<{ acknowledged: boolean; hardwareTxId: string }>;
}

export class ModbusTcpTurnstileTransport implements TurnstileRelayTransport {
  private readonly host: string;
  private readonly port: number;
  private readonly unitId: number;
  private readonly timeoutMs: number;
  private txCounter = 0;

  constructor(options?: {
    host?: string | undefined;
    port?: number | undefined;
    unitId?: number | undefined;
    timeoutMs?: number | undefined;
  }) {
    this.host = options?.host ?? process.env['PANOPTESH_TURNSTILE_MODBUS_HOST']?.trim() ?? '';
    const envPort = process.env['PANOPTESH_TURNSTILE_MODBUS_PORT']
      ? Number.parseInt(process.env['PANOPTESH_TURNSTILE_MODBUS_PORT'], 10)
      : 0;
    this.port = options?.port ?? envPort;
    this.unitId = options?.unitId ?? 1;
    this.timeoutMs = options?.timeoutMs ?? 1500;
  }

  private sendModbusAdu(fc: number, address: number, valueWord: number): Promise<string> {
    return new Promise((resolve, reject) => {
      if (!this.host || !this.port || this.port <= 0) {
        reject(
          new HardwareControllerOfflineError(
            'TURNSTILE_CONTROLLER_OFFLINE',
            'Modbus TCP turnstile relay endpoint is not configured (set PANOPTESH_TURNSTILE_MODBUS_HOST and PANOPTESH_TURNSTILE_MODBUS_PORT).',
          ),
        );
        return;
      }

      this.txCounter = (this.txCounter + 1) & 0xffff;
      const txId = this.txCounter;
      const reqFrame = Buffer.alloc(12);
      reqFrame.writeUInt16BE(txId, 0);
      reqFrame.writeUInt16BE(0x0000, 2); // Modbus TCP Protocol ID
      reqFrame.writeUInt16BE(6, 4); // Unit + PDU length
      reqFrame.writeUInt8(this.unitId & 0xff, 6);
      reqFrame.writeUInt8(fc & 0xff, 7);
      reqFrame.writeUInt16BE(address & 0xffff, 8);
      reqFrame.writeUInt16BE(valueWord & 0xffff, 10);

      let settled = false;
      const socket = net.createConnection({ host: this.host, port: this.port });
      socket.setTimeout(this.timeoutMs);

      const fail = (err: Error) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        reject(err);
      };

      socket.on('connect', () => {
        socket.write(reqFrame);
      });

      socket.on('data', (resp: Buffer) => {
        if (settled) return;
        if (resp.length >= 12 && resp.readUInt16BE(0) === txId && (resp.readUInt8(7) & 0x7f) === fc) {
          settled = true;
          socket.end();
          resolve(`MB-${txId.toString(16).padStart(4, '0').toUpperCase()}`);
          return;
        }
        fail(
          new HardwareControllerOfflineError(
            'TURNSTILE_CONTROLLER_OFFLINE',
            `Invalid Modbus TCP response from ${this.host}:${this.port}`,
          ),
        );
      });

      socket.on('timeout', () => {
        fail(
          new HardwareControllerOfflineError(
            'TURNSTILE_CONTROLLER_OFFLINE',
            `Modbus TCP timeout waiting on ${this.host}:${this.port}`,
          ),
        );
      });

      socket.on('error', (err: Error) => {
        fail(
          new HardwareControllerOfflineError(
            'TURNSTILE_CONTROLLER_OFFLINE',
            `Modbus TCP error (${this.host}:${this.port}): ${err.message}`,
          ),
        );
      });
    });
  }

  async triggerCoilUnlock(
    turnstileId: string,
    _durationMs: number,
  ): Promise<{ acknowledged: boolean; hardwareTxId: string }> {
    const coilOffset =
      Math.abs(turnstileId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)) % 32;
    const hardwareTxId = await this.sendModbusAdu(0x05, coilOffset + 1, 0xff00);
    return { acknowledged: true, hardwareTxId };
  }

  async triggerFireAlarmAllCoils(
    _alertCode: string,
  ): Promise<{ acknowledged: boolean; hardwareTxId: string }> {
    const hardwareTxId = await this.sendModbusAdu(0x05, 0x00ff, 0xff00);
    return { acknowledged: true, hardwareTxId };
  }

  /**
   * Builds a spec-compliant Modbus TCP FC16 (0x10 Write Multiple Registers) ADU:
   * MBAP (7B: TxId 2B, Proto 0x0000 2B, Length 7+2N 2B, UnitId 1B)
   * + PDU (6+2N B: FC 0x10 1B, StartAddr 2B, RegQty N 2B, ByteCount 2N 1B, Data 2N B).
   */
  public static buildModbusFc16Frame(
    txId: number,
    unitId: number,
    startAddr: number,
    registers: readonly number[],
  ): Buffer {
    const regCount = Math.max(1, registers.length);
    const byteCount = regCount * 2;
    const frame = Buffer.alloc(13 + byteCount);
    frame.writeUInt16BE(txId & 0xffff, 0);
    frame.writeUInt16BE(0x0000, 2);
    frame.writeUInt16BE(7 + byteCount, 4); // UnitID (1) + FC (1) + Start (2) + Qty (2) + ByteCount (1) + Data (2N)
    frame.writeUInt8(unitId & 0xff, 6);
    frame.writeUInt8(0x10, 7);
    frame.writeUInt16BE(startAddr & 0xffff, 8);
    frame.writeUInt16BE(regCount & 0xffff, 10);
    frame.writeUInt8(byteCount & 0xff, 12);
    for (let i = 0; i < regCount; i += 1) {
      frame.writeUInt16BE((registers[i] ?? 0) & 0xffff, 13 + i * 2);
    }
    return frame;
  }

  private sendModbusFc16WriteMultipleRegisters(
    startAddr: number,
    registers: readonly number[],
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      if (!this.host || !this.port || this.port <= 0) {
        reject(
          new HardwareControllerOfflineError(
            'TURNSTILE_CONTROLLER_OFFLINE',
            'Modbus TCP turnstile relay endpoint is not configured (set PANOPTESH_TURNSTILE_MODBUS_HOST and PANOPTESH_TURNSTILE_MODBUS_PORT).',
          ),
        );
        return;
      }

      this.txCounter = (this.txCounter + 1) & 0xffff;
      const txId = this.txCounter;
      const reqFrame = ModbusTcpTurnstileTransport.buildModbusFc16Frame(
        txId,
        this.unitId,
        startAddr,
        registers,
      );

      let settled = false;
      const socket = net.createConnection({ host: this.host, port: this.port });
      socket.setTimeout(this.timeoutMs);

      const fail = (err: Error) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        reject(err);
      };

      socket.on('connect', () => {
        socket.write(reqFrame);
      });

      socket.on('data', (resp: Buffer) => {
        if (settled) return;
        if (
          resp.length >= 12 &&
          resp.readUInt16BE(0) === txId &&
          resp.readUInt8(7) === 0x10 &&
          resp.readUInt16BE(8) === (startAddr & 0xffff) &&
          resp.readUInt16BE(10) === (registers.length & 0xffff)
        ) {
          settled = true;
          socket.end();
          resolve(`MB16-${txId.toString(16).padStart(4, '0').toUpperCase()}`);
          return;
        }
        fail(
          new HardwareControllerOfflineError(
            'TURNSTILE_CONTROLLER_OFFLINE',
            `Invalid Modbus TCP FC16 response frame from ${this.host}:${this.port}`,
          ),
        );
      });

      socket.on('timeout', () => {
        fail(
          new HardwareControllerOfflineError(
            'TURNSTILE_CONTROLLER_OFFLINE',
            `Modbus TCP FC16 timeout after ${this.timeoutMs}ms on ${this.host}:${this.port}`,
          ),
        );
      });

      socket.on('error', (err) => {
        fail(
          new HardwareControllerOfflineError(
            'TURNSTILE_CONTROLLER_OFFLINE',
            `Modbus TCP FC16 error on ${this.host}:${this.port}: ${err.message}`,
          ),
        );
      });
    });
  }

  async writeSectorWriteBack(
    _turnstileId: string,
    _cardUid: string,
    sectorWriteApdu: Buffer,
  ): Promise<{ acknowledged: boolean; hardwareTxId: string; registerCount: number }> {
    const padded =
      sectorWriteApdu.length % 2 === 0
        ? sectorWriteApdu
        : Buffer.concat([sectorWriteApdu, Buffer.from([0x00])]);
    const registerCount = Math.max(1, padded.length / 2);
    const registers: number[] = [];
    for (let i = 0; i < registerCount; i += 1) {
      registers.push(padded.length >= (i + 1) * 2 ? padded.readUInt16BE(i * 2) : 0x903d);
    }
    const hardwareTxId = await this.sendModbusFc16WriteMultipleRegisters(0x0100, registers);
    return { acknowledged: true, hardwareTxId, registerCount };
  }
}

function buildDesfireSectorActivationApduHex(stayId: string, roomNumber: string): string {
  const payload = Buffer.from(`STAY:${stayId}|ROOM:${roomNumber}|ACT:1`, 'utf8');
  const header = Buffer.from([0x90, 0x3d, 0x00, 0x00, payload.length & 0xff]);
  return Buffer.concat([header, payload, Buffer.from([0x00])]).toString('hex');
}

export class TurnstileController {
  private zoneSchedules: Map<string, GenderScheduleMode> = new Map();
  private fireAlarmActive = false;
  private lastFireAlertCode: string | null = null;
  private roomReadinessRegistry: Map<string, boolean> = new Map();
  private readonly relayTransport: TurnstileRelayTransport;

  constructor(options?: { relayTransport?: TurnstileRelayTransport | undefined } | undefined) {
    this.zoneSchedules.set('THERMAL_MAIN', 'MIXED_FAMILY');
    this.zoneSchedules.set('HAMMAM_SHARED', 'WOMEN_ONLY');
    this.relayTransport = options?.relayTransport ?? new ModbusTcpTurnstileTransport();
  }

  isFireAlarmActive(): boolean {
    return this.fireAlarmActive;
  }

  getLastFireAlertCode(): string | null {
    return this.lastFireAlertCode;
  }

  getZoneSchedule(zoneId: string): GenderScheduleMode {
    return this.zoneSchedules.get(zoneId) ?? 'MIXED_FAMILY';
  }

  setRoomReady(roomNumber: string, isReady: boolean): void {
    this.roomReadinessRegistry.set(roomNumber, isReady);
  }

  setSchedule(zoneId: string, targetMode: GenderScheduleMode): { schedule: GenderScheduleMode; requiresSweep: boolean } {
    const current = this.getZoneSchedule(zoneId);
    const isGenderSwitch =
      (current === 'WOMEN_ONLY' && targetMode === 'MEN_ONLY') ||
      (current === 'MEN_ONLY' && targetMode === 'WOMEN_ONLY');

    if (isGenderSwitch) {
      this.zoneSchedules.set(zoneId, 'TRANSITION_SWEEP');
      return { schedule: 'TRANSITION_SWEEP', requiresSweep: true };
    }

    this.zoneSchedules.set(zoneId, targetMode);
    return { schedule: targetMode, requiresSweep: false };
  }

  completeTransitionSweep(signOff: TransitionSweepSignOff): void {
    if (!signOff.facilityCleared) {
      throw new Error('Cannot complete sweep: facility is not marked cleared');
    }
    if (signOff.targetSchedule === 'TRANSITION_SWEEP') {
      throw new Error('Target schedule must be an operational mode, not TRANSITION_SWEEP');
    }
    this.zoneSchedules.set(signOff.zoneId, signOff.targetSchedule);
  }

  /**
   * Emergency Fire Alarm Fail-Open override: sends real Modbus coil drop to turnstile controller.
   */
  async triggerFireAlarmFailOpen(alertCode: string): Promise<{ failOpenActive: boolean; latencyMs: number; hardwareTxId: string }> {
    const start = Date.now();
    const hwRes = await this.relayTransport.triggerFireAlarmAllCoils(alertCode);
    if (!hwRes.acknowledged) {
      throw new HardwareControllerOfflineError(
        'TURNSTILE_CONTROLLER_OFFLINE',
        'Turnstile controller did not acknowledge fire-alarm fail-open coil command',
      );
    }
    this.fireAlarmActive = true;
    this.lastFireAlertCode = alertCode;
    const latencyMs = Date.now() - start;
    return { failOpenActive: true, latencyMs, hardwareTxId: hwRes.hardwareTxId };
  }

  resetFireAlarm(authorizedOfficerId: string): void {
    if (!authorizedOfficerId) throw new Error('Authorized officer ID required to reset fire alarm');
    this.fireAlarmActive = false;
    this.lastFireAlertCode = null;
  }

  evaluateCardTapPolicy(
    turnstileId: string,
    zoneId: string,
    card: TurnstileCardTap,
    isExit = false,
  ): TurnstileTapResult {
    if (this.fireAlarmActive) {
      return {
        decision: 'ALLOW',
        reason: 'FIRE_ALARM_FAIL_OPEN_EMERGENCY_EGRESS',
        turnstileId,
        zoneId,
        unlockedDurationMs: 60000,
      };
    }

    if (isExit) {
      return {
        decision: 'ALLOW',
        reason: 'EGRESS_ALLOWED',
        turnstileId,
        zoneId,
        unlockedDurationMs: 5000,
      };
    }

    const currentSchedule = this.getZoneSchedule(zoneId);
    if (currentSchedule === 'TRANSITION_SWEEP') {
      return {
        decision: 'DENY',
        reason: 'DENIED_FACILITY_DRAIN_TRANSITION_SWEEP_IN_PROGRESS',
        turnstileId,
        zoneId,
        unlockedDurationMs: 0,
      };
    }

    if (currentSchedule === 'WOMEN_ONLY' && card.guestGender !== 'FEMALE') {
      return {
        decision: 'DENY',
        reason: 'DENIED_GENDER_RESTRICTION_WOMEN_ONLY',
        turnstileId,
        zoneId,
        unlockedDurationMs: 0,
      };
    }

    if (currentSchedule === 'MEN_ONLY' && card.guestGender !== 'MALE') {
      return {
        decision: 'DENY',
        reason: 'DENIED_GENDER_RESTRICTION_MEN_ONLY',
        turnstileId,
        zoneId,
        unlockedDurationMs: 0,
      };
    }

    if (!card.allowedZones.includes(zoneId) && !card.allowedZones.includes('*')) {
      return {
        decision: 'DENY',
        reason: 'DENIED_ZONE_NOT_PERMITTED_IN_CARD_SCOPES',
        turnstileId,
        zoneId,
        unlockedDurationMs: 0,
      };
    }

    let sectorWriteBack: TurnstileTapResult['kaleSectorWriteBack'];
    if (card.doorActivationState === 'HELD_UNTIL_ROOM_READY') {
      const isRoomReady = this.roomReadinessRegistry.get(card.roomNumber) ?? false;
      if (isRoomReady) {
        sectorWriteBack = {
          stayId: card.stayId,
          roomNumber: card.roomNumber,
          updatedState: 'ACTIVE',
          rawPayloadHex: buildDesfireSectorActivationApduHex(card.stayId, card.roomNumber),
        };
      }
    }

    return {
      decision: 'ALLOW',
      reason: 'PERMITTED',
      turnstileId,
      zoneId,
      unlockedDurationMs: 5000,
      ...(sectorWriteBack ? { kaleSectorWriteBack: sectorWriteBack } : {}),
    };
  }

  /**
   * Evaluates access policy and actuates physical turnstile relay over Modbus TCP.
   */
  async evaluateCardTap(
    turnstileId: string,
    zoneId: string,
    card: TurnstileCardTap,
    isExit = false,
  ): Promise<TurnstileTapResult> {
    const result = this.evaluateCardTapPolicy(turnstileId, zoneId, card, isExit);
    if (result.decision === 'DENY') {
      return result;
    }

    const coilAck = await this.relayTransport.triggerCoilUnlock(turnstileId, result.unlockedDurationMs);
    if (!coilAck.acknowledged) {
      throw new HardwareControllerOfflineError(
        'TURNSTILE_CONTROLLER_OFFLINE',
        `Turnstile ${turnstileId} failed to acknowledge Modbus coil unlock`,
      );
    }

    if (result.kaleSectorWriteBack) {
      const apduAck = await this.relayTransport.writeSectorWriteBack(
        turnstileId,
        card.cardUid,
        Buffer.from(result.kaleSectorWriteBack.rawPayloadHex, 'hex'),
      );
      if (!apduAck.acknowledged) {
        throw new HardwareControllerOfflineError(
          'TURNSTILE_CONTROLLER_OFFLINE',
          `Turnstile ${turnstileId} NFC updater failed to write Kale activation APDU`,
        );
      }
    }

    return {
      ...result,
      hardwareTxId: coilAck.hardwareTxId,
    };
  }
}

// ============================================================================
// 4. Network ESC/POS Thermal Kitchen Printer Router
// ============================================================================

export interface EscPosTicketItem {
  name: string;
  qty: number;
  modifiers?: string[];
  notes?: string;
}

export interface EscPosTicket {
  ticketId: string;
  orderNumber: string;
  tableOrRoom: string;
  serverName: string;
  category: 'HOT_KITCHEN' | 'COLD_KITCHEN' | 'PASTRY' | 'BAR';
  items: EscPosTicketItem[];
  timestampUtc: string;
}

export interface PrinterDevice {
  printerId: string;
  ip: string;
  port: number;
  backupPrinterId: string;
  status: 'ONLINE' | 'OFFLINE' | 'PAPER_OUT';
}

export interface RoutePrintResult {
  printed: boolean;
  targetPrinterId: string;
  targetIp: string;
  targetPort: number;
  isFailover: boolean;
  originalPrinterId: string;
  escPosBuffer: Buffer;
  rerouteBannerAppended: boolean;
  spooledToTcp: boolean;
  tcpSpoolPromise?: Promise<void> | undefined;
  timestampUtc: string;
}

export interface EscPosRouteOptions {
  /** If true, spools to targetPrinter.port; if a positive integer, spools to that TCP port. */
  spoolToTcpPort?: boolean | number | undefined;
  /** Override destination IP/host when spooling over TCP. Defaults to targetPrinter.ip. */
  targetHost?: string | undefined;
}

export class EscPosPrinterRouter {
  private printers: Map<string, PrinterDevice> = new Map();
  private categoryPrimaryPrinter: Map<string, string> = new Map();

  registerPrinter(printer: PrinterDevice): void {
    this.printers.set(printer.printerId, printer);
  }

  setCategoryPrimary(category: string, printerId: string): void {
    this.categoryPrimaryPrinter.set(category, printerId);
  }

  setPrinterStatus(printerId: string, status: 'ONLINE' | 'OFFLINE' | 'PAPER_OUT'): void {
    const p = this.printers.get(printerId);
    if (p) p.status = status;
  }

  routeTicket(ticket: EscPosTicket, options?: EscPosRouteOptions): RoutePrintResult {
    const primaryId = this.categoryPrimaryPrinter.get(ticket.category);
    if (!primaryId) {
      throw new Error(`No primary printer registered for category: ${ticket.category}`);
    }

    const primaryPrinter = this.printers.get(primaryId);
    if (!primaryPrinter) {
      throw new Error(`Primary printer ${primaryId} not found`);
    }

    let targetPrinter = primaryPrinter;
    let isFailover = false;

    if (primaryPrinter.status !== 'ONLINE') {
      const backupId = primaryPrinter.backupPrinterId;
      const backupPrinter = this.printers.get(backupId);
      if (!backupPrinter || backupPrinter.status !== 'ONLINE') {
        throw new Error(
          `Primary printer ${primaryId} is ${primaryPrinter.status} and backup printer ${backupId} is not available`,
        );
      }
      targetPrinter = backupPrinter;
      isFailover = true;
    }

    const bufferParts: Buffer[] = [];
    bufferParts.push(Buffer.from([0x1b, 0x40]));
    bufferParts.push(Buffer.from([0x1b, 0x74, 0x0d]));

    if (isFailover) {
      bufferParts.push(Buffer.from([0x1b, 0x42, 0x05, 0x02]));
      const banner = `\n****************************************\n*** REROUTED FROM [${primaryId}]: ${primaryPrinter.status} ***\n****************************************\n\n`;
      bufferParts.push(encodePc857TurkishBuffer(banner));
    }

    bufferParts.push(Buffer.from([0x1b, 0x21, 0x30]));
    bufferParts.push(encodePc857TurkishBuffer(`ORDER #${ticket.orderNumber}\n`));
    bufferParts.push(Buffer.from([0x1b, 0x21, 0x00]));
    bufferParts.push(
      encodePc857TurkishBuffer(
        `Location: ${ticket.tableOrRoom} | Server: ${ticket.serverName}\n`,
      ),
    );
    bufferParts.push(encodePc857TurkishBuffer(`Time: ${ticket.timestampUtc}\n`));
    bufferParts.push(encodePc857TurkishBuffer('----------------------------------------\n'));

    for (const item of ticket.items) {
      bufferParts.push(encodePc857TurkishBuffer(`${item.qty}x  ${item.name}\n`));
      if (item.modifiers && item.modifiers.length > 0) {
        for (const mod of item.modifiers) {
          bufferParts.push(encodePc857TurkishBuffer(`    * ${mod}\n`));
        }
      }
      if (item.notes) {
        bufferParts.push(encodePc857TurkishBuffer(`    Note: ${item.notes}\n`));
      }
    }

    bufferParts.push(encodePc857TurkishBuffer('----------------------------------------\n\n\n'));
    bufferParts.push(Buffer.from([0x1d, 0x56, 0x00]));

    const fullBuffer = Buffer.concat(bufferParts);

    const requestedPort =
      typeof options?.spoolToTcpPort === 'number'
        ? options.spoolToTcpPort
        : options?.spoolToTcpPort === true
          ? targetPrinter.port
          : undefined;
    const spoolHost = options?.targetHost ?? targetPrinter.ip;

    let tcpSpoolPromise: Promise<void> | undefined;
    let spooledToTcp = false;
    if (requestedPort !== undefined && requestedPort > 0) {
      spooledToTcp = true;
      tcpSpoolPromise = new Promise<void>((resolve, reject) => {
        const client = net.createConnection({ host: spoolHost, port: requestedPort }, () => {
          client.end(fullBuffer);
        });
        client.on('close', () => resolve());
        client.on('error', reject);
      });
    }

    return {
      printed: true,
      targetPrinterId: targetPrinter.printerId,
      targetIp: spoolHost,
      targetPort: requestedPort ?? targetPrinter.port,
      isFailover,
      originalPrinterId: primaryId,
      escPosBuffer: fullBuffer,
      rerouteBannerAppended: isFailover,
      spooledToTcp,
      ...(tcpSpoolPromise ? { tcpSpoolPromise } : {}),
      timestampUtc: new Date().toISOString(),
    };
  }

  async routeAndSpoolTicket(
    ticket: EscPosTicket,
    options?: EscPosRouteOptions,
  ): Promise<RoutePrintResult> {
    const routed = this.routeTicket(ticket, {
      ...options,
      spoolToTcpPort: options?.spoolToTcpPort ?? true,
    });
    if (routed.tcpSpoolPromise) {
      await routed.tcpSpoolPromise;
    }
    return routed;
  }
}

// ============================================================================
// 5. Main Gate ANPR License Plate Matcher (SEC-03)
// ============================================================================

export type AnprGateAction =
  | 'OPEN_BARRIER_WELCOME_GUEST'
  | 'OPEN_BARRIER_IN_HOUSE'
  | 'OPEN_BARRIER_NOTIFY_GM'
  | 'HOLD_BARRIER_ALERT_SECURITY'
  | 'HOLD_BARRIER_MANUAL_REGISTRATION';

export type AnprMatchCategory = 'EXPECTED_ARRIVAL' | 'IN_HOUSE_GUEST' | 'VIP' | 'BLACKLISTED' | 'UNKNOWN_VISITOR';

export interface AnprGateResult {
  plateNumberNormalized: string;
  category: AnprMatchCategory;
  action: AnprGateAction;
  barrierTriggered: boolean;
  securityAlarmTriggered: boolean;
  guestName?: string;
  stayId?: string;
  roomNumber?: string;
  blacklistReason?: string;
  alertSummary: string;
  timestampUtc: string;
}

export interface ExpectedArrivalRecord {
  plate: string;
  guestName: string;
  stayId: string;
  expectedDate: string;
  isVip: boolean;
}

export interface InHouseGuestRecord {
  plate: string;
  guestName: string;
  stayId: string;
  roomNumber: string;
  isVip: boolean;
}

export interface BlacklistRecord {
  plate: string;
  reason: string;
  enteredBy: string;
}

export class AnprGateMatcher {
  private expectedArrivals: Map<string, ExpectedArrivalRecord> = new Map();
  private inHouseGuests: Map<string, InHouseGuestRecord> = new Map();
  private blacklist: Map<string, BlacklistRecord> = new Map();

  static normalizePlate(plate: string): string {
    return plate
      .toUpperCase()
      .replace(/[\s\-_.]/g, '')
      .replace(/Ğ/g, 'G')
      .replace(/Ü/g, 'U')
      .replace(/Ş/g, 'S')
      .replace(/İ/g, 'I')
      .replace(/Ö/g, 'O')
      .replace(/Ç/g, 'C');
  }

  registerExpectedArrival(record: ExpectedArrivalRecord): void {
    const norm = AnprGateMatcher.normalizePlate(record.plate);
    this.expectedArrivals.set(norm, record);
  }

  registerInHouseGuest(record: InHouseGuestRecord): void {
    const norm = AnprGateMatcher.normalizePlate(record.plate);
    this.inHouseGuests.set(norm, record);
  }

  registerBlacklist(record: BlacklistRecord): void {
    const norm = AnprGateMatcher.normalizePlate(record.plate);
    this.blacklist.set(norm, record);
  }

  /**
   * Hydrates expected arrivals and in-house guest vehicle plates directly from PostgreSQL
   * (`public.valet_vehicle_custody` joined with `public.reservation_stay_occupant`).
   */
  async syncFromPostgresAsync(
    queryFn: (sql: string, params?: readonly unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>,
    tenantUuid: string,
  ): Promise<{ loadedArrivals: number; loadedInHouse: number }> {
    const res = await queryFn(
      `SELECT v.license_plate AS plate,
              COALESCE(rso.stay_id::text, v.valet_ticket_id::text) AS stay_id,
              COALESCE(rso.occupant_status::text, rm.reservation_status::text, 'IN_HOUSE') AS occupant_status,
              COALESCE(pu.unit_number, 'UNASSIGNED') AS room_number,
              TRIM(COALESCE(gp.first_name, '') || ' ' || COALESCE(gp.last_name, '')) AS guest_name,
              UPPER(COALESCE(gp.vip_loyalty_tier, 'CLASSIC')) AS vip_loyalty_tier,
              TO_CHAR(rm.arrival_date, 'YYYY-MM-DD') AS arrival_date
         FROM public.valet_vehicle_custody v
         LEFT JOIN public.reservation_master rm
                ON rm.reservation_id = v.reservation_id AND rm.tenant_id = v.tenant_id
         LEFT JOIN public.reservation_stay_occupant rso
                ON rso.reservation_id = v.reservation_id AND rso.tenant_id = v.tenant_id
         LEFT JOIN public.golden_profile gp
                ON gp.profile_id = COALESCE(rso.profile_id, rm.primary_profile_id) AND gp.tenant_id = v.tenant_id
         LEFT JOIN public.physical_unit pu ON pu.unit_id = COALESCE(rso.unit_id, rm.assigned_unit_id)
        WHERE v.tenant_id = $1::uuid
          AND v.license_plate IS NOT NULL`,
      [tenantUuid],
    );
    let loadedArrivals = 0;
    let loadedInHouse = 0;
    for (const row of res.rows) {
      const plate = String(row['plate'] ?? '').trim();
      if (!plate) continue;
      const status = String(row['occupant_status'] ?? '').toUpperCase();
      const stayId = String(row['stay_id'] ?? '');
      const roomNumber = String(row['room_number'] ?? 'UNASSIGNED');
      const rawGuestName = String(row['guest_name'] ?? '').trim();
      const guestName = rawGuestName.length > 0 ? rawGuestName : `Guest (${stayId})`;
      const vipTier = String(row['vip_loyalty_tier'] ?? 'CLASSIC').trim().toUpperCase();
      const isVip = vipTier.length > 0 && vipTier !== 'CLASSIC' && vipTier !== 'STANDARD' && vipTier !== 'NONE';
      const arrivalDate = String(row['arrival_date'] ?? '').trim();
      if (status === 'DUE_IN' || status === 'CONFIRMED') {
        this.registerExpectedArrival({
          plate,
          guestName,
          stayId,
          expectedDate: arrivalDate || new Date().toISOString().slice(0, 10),
          isVip,
        });
        loadedArrivals += 1;
      } else {
        this.registerInHouseGuest({
          plate,
          guestName,
          stayId,
          roomNumber,
          isVip,
        });
        loadedInHouse += 1;
      }
    }
    return { loadedArrivals, loadedInHouse };
  }

  processPlateRead(rawPlate: string): AnprGateResult {
    const normalized = AnprGateMatcher.normalizePlate(rawPlate);
    const nowUtc = new Date().toISOString();

    const blacklisted = this.blacklist.get(normalized);
    if (blacklisted) {
      return {
        plateNumberNormalized: normalized,
        category: 'BLACKLISTED',
        action: 'HOLD_BARRIER_ALERT_SECURITY',
        barrierTriggered: false,
        securityAlarmTriggered: true,
        blacklistReason: blacklisted.reason,
        alertSummary: `BLACKLIST VEHICLE DETECTED: ${normalized}. Barrier locked. Security notified!`,
        timestampUtc: nowUtc,
      };
    }

    const inHouse = this.inHouseGuests.get(normalized);
    if (inHouse) {
      if (inHouse.isVip) {
        return {
          plateNumberNormalized: normalized,
          category: 'VIP',
          action: 'OPEN_BARRIER_NOTIFY_GM',
          barrierTriggered: true,
          securityAlarmTriggered: false,
          guestName: inHouse.guestName,
          stayId: inHouse.stayId,
          roomNumber: inHouse.roomNumber,
          alertSummary: `IN-HOUSE VIP VEHICLE: ${normalized} (${inHouse.guestName}, Room ${inHouse.roomNumber}). Barrier opened.`,
          timestampUtc: nowUtc,
        };
      }
      return {
        plateNumberNormalized: normalized,
        category: 'IN_HOUSE_GUEST',
        action: 'OPEN_BARRIER_IN_HOUSE',
        barrierTriggered: true,
        securityAlarmTriggered: false,
        guestName: inHouse.guestName,
        stayId: inHouse.stayId,
        roomNumber: inHouse.roomNumber,
        alertSummary: `In-house vehicle verified: ${normalized} (Room ${inHouse.roomNumber}). Barrier opened.`,
        timestampUtc: nowUtc,
      };
    }

    const arrival = this.expectedArrivals.get(normalized);
    if (arrival) {
      if (arrival.isVip) {
        return {
          plateNumberNormalized: normalized,
          category: 'VIP',
          action: 'OPEN_BARRIER_NOTIFY_GM',
          barrierTriggered: true,
          securityAlarmTriggered: false,
          guestName: arrival.guestName,
          stayId: arrival.stayId,
          alertSummary: `VIP ARRIVAL DETECTED: ${normalized} (${arrival.guestName}). Barrier opened. Duty Manager & Bell Desk notified.`,
          timestampUtc: nowUtc,
        };
      }
      return {
        plateNumberNormalized: normalized,
        category: 'EXPECTED_ARRIVAL',
        action: 'OPEN_BARRIER_WELCOME_GUEST',
        barrierTriggered: true,
        securityAlarmTriggered: false,
        guestName: arrival.guestName,
        stayId: arrival.stayId,
        alertSummary: `Expected guest arrival: ${normalized} (${arrival.guestName}). Barrier opened.`,
        timestampUtc: nowUtc,
      };
    }

    return {
      plateNumberNormalized: normalized,
      category: 'UNKNOWN_VISITOR',
      action: 'HOLD_BARRIER_MANUAL_REGISTRATION',
      barrierTriggered: false,
      securityAlarmTriggered: false,
      alertSummary: `Unregistered vehicle: ${normalized}. Security guard must verify visitor ID.`,
      timestampUtc: nowUtc,
    };
  }
}

// ============================================================================
// 6. PC857 Turkish Codepage Translation & Live TCP :9100 + mTLS HTTP Daemon
// ============================================================================

const PC857_CHAR_TO_BYTE: Readonly<Record<string, number>> = {
  Ç: 0x80,
  ü: 0x81,
  ç: 0x87,
  ı: 0x8d,
  ö: 0x94,
  İ: 0x98,
  Ö: 0x99,
  Ü: 0x9a,
  Ş: 0x9e,
  ş: 0x9f,
  Ğ: 0xa6,
  ğ: 0xa7,
};

const PC857_BYTE_TO_CHAR: Readonly<Record<number, string>> = {
  0x80: 'Ç',
  0x81: 'ü',
  0x87: 'ç',
  0x8d: 'ı',
  0x94: 'ö',
  0x98: 'İ',
  0x99: 'Ö',
  0x9a: 'Ü',
  0x9e: 'Ş',
  0x9f: 'ş',
  0xa6: 'Ğ',
  0xa7: 'ğ',
};

export function encodePc857TurkishBuffer(text: string): Buffer {
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    const mapped = PC857_CHAR_TO_BYTE[ch];
    if (mapped !== undefined) {
      bytes.push(mapped);
    } else {
      const code = ch.charCodeAt(0);
      bytes.push(code <= 0x7f ? code : 0x3f);
    }
  }
  return Buffer.from(bytes);
}

export function decodePc857TurkishBuffer(buf: Buffer): string {
  let out = '';
  for (let i = 0; i < buf.length; i++) {
    const b = buf[i] ?? 0;
    const mapped = PC857_BYTE_TO_CHAR[b];
    if (mapped !== undefined) {
      out += mapped;
    } else if (b >= 0x20 && b <= 0x7e) {
      out += String.fromCharCode(b);
    } else if (b === 0x0a) {
      out += '\n';
    }
  }
  return out;
}

export const ESCPOS_MAX_SPOOL_QUEUE_DEPTH = 1000;

export interface HardwareDeviceRegistryRow {
  readonly device_id: string;
  readonly tenant_id: string;
  readonly device_code: string;
  readonly device_kind: 'ESCPOS_PRINTER' | 'KALE_ENCODER' | 'OKC_GMP3' | 'EFT_POS' | 'MRZ_SCANNER' | 'MODBUS_PLC';
  readonly station_code: string;
  readonly transport_kind: 'TCP_RAW' | 'SERIAL_USB' | 'PCSC_NFC' | 'HTTPS_MTLS';
  readonly endpoint_host: string;
  readonly endpoint_port: number | null;
  readonly mtls_cert_fingerprint: string | null;
  readonly is_active: boolean;
  readonly health_status: 'ONLINE' | 'DEGRADED' | 'OFFLINE' | 'UNKNOWN';
  readonly last_heartbeat_at: string | null;
  readonly last_error_detail: string | null;
}

export interface HardwareDeviceOfflineAlarm {
  readonly alarmCode: 'HARDWARE_DEVICE_OFFLINE' | 'HARDWARE_DEVICE_HEARTBEAT_STALE' | 'HARDWARE_DEVICE_DEGRADED';
  readonly severity: 'CRITICAL' | 'WARNING';
  readonly deviceId: string;
  readonly deviceCode: string;
  readonly deviceKind: string;
  readonly stationCode: string;
  readonly endpointHost: string;
  readonly endpointPort: number | null;
  readonly healthStatus: string;
  readonly lastHeartbeatAt: string | null;
  readonly lastErrorDetail: string | null;
}

export class EscPosSpoolQueueFullError extends HardwareControllerOfflineError {
  constructor(maxDepth: number) {
    super(
      'ESCPOS_SPOOL_QUEUE_FULL',
      `ESC/POS spool queue has reached maximum capacity (${maxDepth} jobs); refusing additional print jobs (fail closed).`,
      503,
    );
    this.name = 'EscPosSpoolQueueFullError';
  }
}

export class EscPosPrinterNotRegisteredError extends HardwareControllerOfflineError {
  constructor(requestedDeviceCode?: string) {
    super(
      'ESCPOS_PRINTER_NOT_REGISTERED',
      requestedDeviceCode
        ? `ESC/POS printer '${requestedDeviceCode}' is not registered or inactive in public.hardware_device_registry.`
        : 'No active ESCPOS_PRINTER is registered in public.hardware_device_registry for this tenant.',
      503,
    );
    this.name = 'EscPosPrinterNotRegisteredError';
  }
}

export interface SpooledEscPosJob {
  jobId: number;
  deviceCode: string;
  endpointHost: string;
  endpointPort: number;
  rawHex: string;
  byteLength: number;
  decodedPc857Text: string;
  hasCutCommand: boolean;
  receivedAtUtc: string;
}

export interface EscPosRawTcpTransport {
  send(host: string, port: number, payload: Buffer, timeoutMs?: number): Promise<void>;
}

export class BoundedEscPosSpoolQueue {
  private readonly maxDepth: number;
  private readonly jobs: SpooledEscPosJob[] = [];
  private nextJobId = 1;

  constructor(maxDepth: number = ESCPOS_MAX_SPOOL_QUEUE_DEPTH) {
    if (!Number.isInteger(maxDepth) || maxDepth < 1) {
      throw new Error(`ESCPOS_INVALID_QUEUE_DEPTH: maxDepth must be a positive integer (got ${maxDepth}).`);
    }
    this.maxDepth = maxDepth;
  }

  enqueue(job: Omit<SpooledEscPosJob, 'jobId'>): SpooledEscPosJob {
    if (this.jobs.length >= this.maxDepth) {
      throw new EscPosSpoolQueueFullError(this.maxDepth);
    }
    const assigned: SpooledEscPosJob = {
      ...job,
      jobId: this.nextJobId++,
    };
    this.jobs.push(assigned);
    return assigned;
  }

  dequeue(): SpooledEscPosJob | undefined {
    return this.jobs.shift();
  }

  peek(): SpooledEscPosJob | undefined {
    return this.jobs[0];
  }

  size(): number {
    return this.jobs.length;
  }

  capacity(): number {
    return this.maxDepth;
  }

  snapshot(): readonly SpooledEscPosJob[] {
    return [...this.jobs];
  }
}

export async function loadActiveEscPosPrintersFromRegistryAsync(
  pgQueryFn: (sql: string, params?: readonly unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>,
  tenantUuid: string,
): Promise<readonly HardwareDeviceRegistryRow[]> {
  const res = await pgQueryFn(
    `SELECT device_id::text, tenant_id::text, device_code, device_kind, station_code,
            transport_kind, endpoint_host, endpoint_port, mtls_cert_fingerprint,
            is_active, health_status, last_heartbeat_at::text, last_error_detail
       FROM public.hardware_device_registry
      WHERE tenant_id = $1::uuid
        AND device_kind = 'ESCPOS_PRINTER'
        AND is_active = true
      ORDER BY device_code ASC`,
    [tenantUuid],
  );
  return res.rows.map((r) => ({
    device_id: String(r['device_id'] ?? ''),
    tenant_id: String(r['tenant_id'] ?? ''),
    device_code: String(r['device_code'] ?? ''),
    device_kind: String(r['device_kind'] ?? 'ESCPOS_PRINTER') as HardwareDeviceRegistryRow['device_kind'],
    station_code: String(r['station_code'] ?? ''),
    transport_kind: String(r['transport_kind'] ?? 'TCP_RAW') as HardwareDeviceRegistryRow['transport_kind'],
    endpoint_host: String(r['endpoint_host'] ?? ''),
    endpoint_port: r['endpoint_port'] === null || r['endpoint_port'] === undefined ? null : Number(r['endpoint_port']),
    mtls_cert_fingerprint: r['mtls_cert_fingerprint'] ? String(r['mtls_cert_fingerprint']) : null,
    is_active: Boolean(r['is_active']),
    health_status: String(r['health_status'] ?? 'UNKNOWN') as HardwareDeviceRegistryRow['health_status'],
    last_heartbeat_at: r['last_heartbeat_at'] ? String(r['last_heartbeat_at']) : null,
    last_error_detail: r['last_error_detail'] ? String(r['last_error_detail']) : null,
  }));
}

export async function recordHardwareDeviceHeartbeatAsync(
  pgQueryFn: (sql: string, params?: readonly unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>,
  params: {
    readonly tenantUuid: string;
    readonly deviceCode: string;
    readonly healthStatus: 'ONLINE' | 'DEGRADED' | 'OFFLINE';
    readonly errorDetail?: string | null;
    readonly heartbeatAtIso?: string;
  },
): Promise<{ deviceId: string; deviceCode: string; healthStatus: string; lastHeartbeatAt: string | null } | null> {
  const res = await pgQueryFn(
    `UPDATE public.hardware_device_registry
        SET health_status = $3,
            last_heartbeat_at = COALESCE($4::timestamptz, NOW()),
            last_error_detail = $5,
            updated_at = NOW()
      WHERE tenant_id = $1::uuid
        AND device_code = $2
      RETURNING device_id::text, device_code, health_status, last_heartbeat_at::text`,
    [
      params.tenantUuid,
      params.deviceCode,
      params.healthStatus,
      params.heartbeatAtIso ?? null,
      params.errorDetail ?? null,
    ],
  );
  const row = res.rows[0];
  if (!row) return null;
  return {
    deviceId: String(row['device_id'] ?? ''),
    deviceCode: String(row['device_code'] ?? ''),
    healthStatus: String(row['health_status'] ?? ''),
    lastHeartbeatAt: row['last_heartbeat_at'] ? String(row['last_heartbeat_at']) : null,
  };
}

export async function detectStaleOrOfflineHardwareDevicesAsync(
  pgQueryFn: (sql: string, params?: readonly unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>,
  tenantUuid: string,
  staleThresholdSeconds: number = 90,
): Promise<readonly HardwareDeviceOfflineAlarm[]> {
  const res = await pgQueryFn(
    `SELECT device_id::text, device_code, device_kind, station_code,
            endpoint_host, endpoint_port, health_status,
            last_heartbeat_at::text, last_error_detail,
            (last_heartbeat_at IS NULL OR last_heartbeat_at < NOW() - make_interval(secs => $2::int)) AS is_stale
       FROM public.hardware_device_registry
      WHERE tenant_id = $1::uuid
        AND is_active = true
        AND (
          health_status IN ('OFFLINE', 'DEGRADED', 'UNKNOWN')
          OR last_heartbeat_at IS NULL
          OR last_heartbeat_at < NOW() - make_interval(secs => $2::int)
        )
      ORDER BY device_code ASC`,
    [tenantUuid, Math.max(1, Math.trunc(staleThresholdSeconds))],
  );
  return res.rows.map((r) => {
    const status = String(r['health_status'] ?? 'UNKNOWN');
    const isStale = Boolean(r['is_stale']);
    const alarmCode: HardwareDeviceOfflineAlarm['alarmCode'] =
      status === 'OFFLINE'
        ? 'HARDWARE_DEVICE_OFFLINE'
        : status === 'DEGRADED'
          ? 'HARDWARE_DEVICE_DEGRADED'
          : isStale || status === 'UNKNOWN'
            ? 'HARDWARE_DEVICE_HEARTBEAT_STALE'
            : 'HARDWARE_DEVICE_OFFLINE';
    const severity: 'CRITICAL' | 'WARNING' =
      alarmCode === 'HARDWARE_DEVICE_DEGRADED' ? 'WARNING' : 'CRITICAL';
    return {
      alarmCode,
      severity,
      deviceId: String(r['device_id'] ?? ''),
      deviceCode: String(r['device_code'] ?? ''),
      deviceKind: String(r['device_kind'] ?? ''),
      stationCode: String(r['station_code'] ?? ''),
      endpointHost: String(r['endpoint_host'] ?? ''),
      endpointPort: r['endpoint_port'] === null || r['endpoint_port'] === undefined ? null : Number(r['endpoint_port']),
      healthStatus: status,
      lastHeartbeatAt: r['last_heartbeat_at'] ? String(r['last_heartbeat_at']) : null,
      lastErrorDetail: r['last_error_detail'] ? String(r['last_error_detail']) : null,
    };
  });
}

function sendRawTcpEscPosPayload(
  targetHost: string,
  targetPort: number,
  payload: Buffer,
  timeoutMs: number = 3000,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const client = net.createConnection({ host: targetHost, port: targetPort });
    let settled = false;
    const finish = (err?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) {
        client.destroy();
        reject(err);
      } else {
        resolve();
      }
    };
    const timer = setTimeout(() => {
      finish(
        new HardwareControllerOfflineError(
          'ESCPOS_PRINTER_TIMEOUT',
          `ESC/POS TCP delivery to ${targetHost}:${targetPort} timed out after ${timeoutMs}ms.`,
          503,
        ),
      );
    }, timeoutMs);
    client.once('connect', () => {
      client.end(payload);
    });
    client.once('close', (hadError) => {
      if (!hadError) finish();
    });
    client.once('error', (err) => {
      finish(
        new HardwareControllerOfflineError(
          'ESCPOS_PRINTER_UNREACHABLE',
          `ESC/POS TCP delivery to ${targetHost}:${targetPort} failed: ${err.message}`,
          503,
        ),
      );
    });
  });
}

export interface EdgeLanHardwareDaemonOptions {
  httpPort?: number | undefined;
  tcpPrinterPort?: number | undefined;
  host?: string | undefined;
  gmp3TcpHost?: string | undefined;
  gmp3TcpPort?: number | undefined;
  gmp3Transport?: Gmp3DeviceTransport | undefined;
  escPosTransport?: EscPosRawTcpTransport | undefined;
  maxSpoolQueueDepth?: number | undefined;
  heartbeatIntervalMs?: number | undefined;
  heartbeatDeviceCodes?: readonly string[] | undefined;
  modbusHost?: string | undefined;
  modbusPort?: number | undefined;
  turnstileTransport?: TurnstileRelayTransport | undefined;
  patroniConfig?: PatroniClusterEndpoints | undefined;
  serviceAuthToken?: string | undefined;
  tls?: DaemonTlsOptions | undefined;
  pgQueryFn?:
    | ((sql: string, params?: readonly unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>)
    | undefined;
  pgTenantUuid?: string | undefined;
}

export interface EdgeLanHardwareDaemonHandle {
  httpServer: http.Server | https.Server;
  tcpServer?: net.Server | undefined;
  httpPort: number;
  tcpPort: number;
  httpUrl: string;
  isTls: boolean;
  coordinator: PatroniFailoverCoordinator;
  gmp3Dispatcher: Gmp3FiscalDispatcher;
  escPosRouter: EscPosPrinterRouter;
  spoolQueue: BoundedEscPosSpoolQueue;
  turnstileController: TurnstileController;
  anprMatcher: AnprGateMatcher;
  getSpooledJobs(): readonly SpooledEscPosJob[];
  runHeartbeatOnce(): Promise<number>;
  stop(): Promise<void>;
}

function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf-8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw) as Record<string, unknown>);
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

export async function startEdgeLanHardwareDaemon(
  options?: EdgeLanHardwareDaemonOptions | number,
  tcpPrinterPortArg?: number,
): Promise<EdgeLanHardwareDaemonHandle> {
  const normalizedOptions: EdgeLanHardwareDaemonOptions =
    typeof options === 'number'
      ? {
          httpPort: options,
          ...(tcpPrinterPortArg !== undefined ? { tcpPrinterPort: tcpPrinterPortArg } : {}),
        }
      : (options ?? {});
  const host = normalizedOptions.host ?? '127.0.0.1';
  const requestedHttpPort = normalizedOptions.httpPort ?? 0;
  const requestedTcpPort = normalizedOptions.tcpPrinterPort ?? 0;

  const tlsOptions = resolveDaemonTlsOptionsFromEnv(normalizedOptions.tls);
  if (!isInsecureDevBypassAllowed() && !tlsOptions) {
    throw new Error(
      'DAEMON_MTLS_REQUIRED: edge-lan-hardware-service requires mTLS TLS certificates (PANOPTESH_DAEMON_TLS_KEY_PATH / CERT_PATH / CA_PATH) unless PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT=true in non-production.',
    );
  }

  const serviceAuthToken =
    normalizedOptions.serviceAuthToken ?? process.env['PANOPTESH_HARDWARE_SERVICE_TOKEN'] ?? '';

  const coordinator = new PatroniFailoverCoordinator('NODE_A', normalizedOptions.patroniConfig);
  const gmp3Host =
    normalizedOptions.gmp3TcpHost?.trim() ||
    process.env['PANOPTESH_GMP3_TCP_HOST']?.trim() ||
    (normalizedOptions.gmp3Transport ? 'transport-bound' : '');
  const envGmp3Port = process.env['PANOPTESH_GMP3_TCP_PORT']
    ? Number.parseInt(process.env['PANOPTESH_GMP3_TCP_PORT'], 10)
    : 0;
  const gmp3Port = normalizedOptions.gmp3TcpPort ?? (envGmp3Port > 0 ? envGmp3Port : 4444);

  const gmp3Dispatcher = new Gmp3FiscalDispatcher({
    transport: normalizedOptions.gmp3Transport,
    pgQueryFn: normalizedOptions.pgQueryFn,
  });
  if (gmp3Host) {
    gmp3Dispatcher.registerTerminal('OKC_FRONT_DESK_01', gmp3Host, gmp3Port);
  }
  if (normalizedOptions.pgQueryFn) {
    await gmp3Dispatcher.hydrateTerminalCountersFromPostgresAsync(normalizedOptions.pgQueryFn);
  }

  const escPosRouter = new EscPosPrinterRouter();
  const turnstileController = new TurnstileController({
    relayTransport:
      normalizedOptions.turnstileTransport ??
      new ModbusTcpTurnstileTransport({
        host: normalizedOptions.modbusHost,
        port: normalizedOptions.modbusPort,
      }),
  });
  const anprMatcher = new AnprGateMatcher();
  const spoolQueue = new BoundedEscPosSpoolQueue(
    normalizedOptions.maxSpoolQueueDepth ?? ESCPOS_MAX_SPOOL_QUEUE_DEPTH,
  );
  const escPosTransport: EscPosRawTcpTransport = normalizedOptions.escPosTransport ?? {
    send: sendRawTcpEscPosPayload,
  };
  const registeredPrinterMap = new Map<string, { deviceCode: string; host: string; port: number }>();

  const hydratePrintersFromRegistryAsync = async (): Promise<void> => {
    if (!normalizedOptions.pgQueryFn || !normalizedOptions.pgTenantUuid) {
      return;
    }
    const rows = await loadActiveEscPosPrintersFromRegistryAsync(
      normalizedOptions.pgQueryFn,
      normalizedOptions.pgTenantUuid,
    );
    registeredPrinterMap.clear();
    for (let idx = 0; idx < rows.length; idx++) {
      const row = rows[idx]!;
      const port = row.endpoint_port ?? 9100;
      const backupRow = rows[(idx + 1) % rows.length];
      registeredPrinterMap.set(row.device_code, {
        deviceCode: row.device_code,
        host: row.endpoint_host,
        port,
      });
      escPosRouter.registerPrinter({
        printerId: row.device_code,
        ip: row.endpoint_host,
        port,
        backupPrinterId: backupRow && backupRow.device_code !== row.device_code ? backupRow.device_code : undefined,
        status: row.health_status === 'OFFLINE' ? 'OFFLINE' : 'ONLINE',
      });
      if (idx === 0) {
        escPosRouter.setCategoryPrimary('HOT_KITCHEN', row.device_code);
      }
    }
  };

  // Hydrate ANPR allowlist and DB-registered ESC/POS printers from live PostgreSQL on daemon boot
  if (normalizedOptions.pgQueryFn && normalizedOptions.pgTenantUuid) {
    await anprMatcher.syncFromPostgresAsync(
      normalizedOptions.pgQueryFn,
      normalizedOptions.pgTenantUuid,
    );
    await hydratePrintersFromRegistryAsync();
  }

  const firstPrinter = registeredPrinterMap.values().next().value;
  const tcpPort = firstPrinter?.port ?? requestedTcpPort;

  const runHeartbeatOnce = async (): Promise<number> => {
    if (!normalizedOptions.pgQueryFn || !normalizedOptions.pgTenantUuid) {
      return 0;
    }
    const explicitCodes = normalizedOptions.heartbeatDeviceCodes ?? [];
    const targetCodes = Array.from(
      new Set([...explicitCodes, ...Array.from(registeredPrinterMap.keys())]),
    );
    let updated = 0;
    for (const deviceCode of targetCodes) {
      const printer = registeredPrinterMap.get(deviceCode);
      let healthStatus: 'ONLINE' | 'OFFLINE' = 'ONLINE';
      let errorDetail: string | null = null;
      if (printer) {
        const probe = await probeTcpEndpointAsync(printer.host, printer.port, 500);
        healthStatus = probe.reachable ? 'ONLINE' : 'OFFLINE';
        errorDetail = probe.errorDetail;
      }
      const row = await recordHardwareDeviceHeartbeatAsync(normalizedOptions.pgQueryFn, {
        tenantUuid: normalizedOptions.pgTenantUuid,
        deviceCode,
        healthStatus,
        errorDetail,
      });
      if (row) updated++;
    }
    return updated;
  };

  const heartbeatIntervalMs = normalizedOptions.heartbeatIntervalMs ?? 30_000;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  if (normalizedOptions.pgQueryFn && normalizedOptions.pgTenantUuid && heartbeatIntervalMs > 0) {
    heartbeatTimer = setInterval(() => {
      void runHeartbeatOnce().catch((err) => {
        console.error('[edge-lan-hardware-service] periodic heartbeat failed:', err);
      });
    }, heartbeatIntervalMs);
    heartbeatTimer.unref();
  }

  // 2. HTTP/HTTPS Request Listener (mTLS + Service Auth Token enforced on every route)
  const requestListener: http.RequestListener = async (req, res) => {
    const method = req.method ?? 'GET';
    const urlPath = (req.url ?? '/').split('?')[0];

    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    if (!isHardwareServiceCallerAuthorized(req, serviceAuthToken)) {
      res.writeHead(401);
      res.end(
        JSON.stringify({
          ok: false,
          error: 'UNAUTHORIZED_HARDWARE_SERVICE',
          message: 'Valid x-hardware-service-token, Authorization Bearer, or verified mTLS client certificate is required.',
        }),
      );
      return;
    }

    try {
      if (method === 'GET' && urlPath === '/healthz') {
        const gmp3Reachable = await new Promise<boolean>((resolve) => {
          if (normalizedOptions.gmp3Transport) {
            resolve(true);
            return;
          }
          if (!gmp3Host) {
            resolve(false);
            return;
          }
          const sock = net.createConnection({ host: gmp3Host, port: gmp3Port });
          const timer = setTimeout(() => {
            sock.destroy();
            resolve(false);
          }, 300);
          sock.once('connect', () => {
            clearTimeout(timer);
            sock.destroy();
            resolve(true);
          });
          sock.once('error', () => {
            clearTimeout(timer);
            sock.destroy();
            resolve(false);
          });
        });
        res.writeHead(200);
        res.end(
          JSON.stringify({
            status: 'ok',
            vip: coordinator.vip,
            primaryNode: coordinator.getPrimaryNode(),
            standbyNode: coordinator.getStandbyNode(),
            tcpPrinterPort: tcpPort,
            gmp3TcpPort: gmp3Port,
            gmp3TlvReady: gmp3Reachable,
            spooledJobCount: spoolQueue.size(),
            spoolQueueCapacity: spoolQueue.capacity(),
            registeredPrinterCount: registeredPrinterMap.size,
            mtlsEnabled: Boolean(tlsOptions),
          }),
        );
        return;
      }

      if (method === 'POST' && urlPath === '/api/gmp3/pair-and-print') {
        const body = await readJsonBody(req);
        const terminalId = typeof body.terminalId === 'string' && body.terminalId.trim() ? body.terminalId.trim() : 'OKC_FRONT_DESK_01';
        const cashierId = typeof body.cashierId === 'string' && body.cashierId.trim() ? body.cashierId.trim() : 'STAFF_01';
        const receiptNumber = typeof body.receiptNumber === 'number' ? body.receiptNumber : 0;
        const requestedHost =
          typeof body.terminalHost === 'string' && body.terminalHost.trim().length > 0
            ? body.terminalHost.trim()
            : gmp3Host;

        if (!gmp3Dispatcher.hasTerminal(terminalId)) {
          if (!requestedHost) {
            res.writeHead(400);
            res.end(
              JSON.stringify({
                ok: false,
                error: 'GMP3_DEVICE_ENDPOINT_REQUIRED',
                message: 'A registered ÖKC terminal endpoint (PANOPTESH_GMP3_TCP_HOST or terminalHost) is required.',
              }),
            );
            return;
          }
          gmp3Dispatcher.registerTerminal(terminalId, requestedHost, gmp3Port);
        }

        const rawItems = Array.isArray(body.items) ? body.items : null;
        let items: Gmp3ReceiptItem[];
        if (rawItems && rawItems.length > 0) {
          try {
            items = rawItems.map((it: Record<string, unknown>, idx: number) => {
              if (typeof it.unitAmount !== 'string' && typeof it.unitAmount !== 'number') {
                throw new Error(`RECEIPT_ITEM_AMOUNT_REQUIRED: items[${idx}].unitAmount is required.`);
              }
              if (typeof it.kdvPercent !== 'number' || !Number.isFinite(it.kdvPercent) || it.kdvPercent < 0) {
                throw new Error(`RECEIPT_ITEM_KDV_REQUIRED: items[${idx}].kdvPercent is required.`);
              }
              return {
                departmentCode: typeof it.departmentCode === 'number' ? it.departmentCode : 2,
                name: typeof it.name === 'string' && it.name.trim() ? it.name.trim() : `Item ${idx + 1}`,
                unitAmount: Money.from(String(it.unitAmount), 'TRY'),
                unitQty: typeof it.unitQty === 'number' ? it.unitQty : 1,
                kdvPercent: it.kdvPercent,
              };
            });
          } catch (itemErr) {
            res.writeHead(400);
            res.end(
              JSON.stringify({
                ok: false,
                error: 'RECEIPT_ITEM_INVALID',
                message: itemErr instanceof Error ? itemErr.message : String(itemErr),
              }),
            );
            return;
          }
        } else if (typeof body.amountTry === 'string' && body.amountTry.trim().length > 0) {
          if (typeof body.kdvPercent !== 'number' || !Number.isFinite(body.kdvPercent) || body.kdvPercent < 0) {
            res.writeHead(400);
            res.end(
              JSON.stringify({
                ok: false,
                error: 'RECEIPT_KDV_PERCENT_REQUIRED',
                message: 'Explicit numeric kdvPercent is required when printing with amountTry.',
              }),
            );
            return;
          }
          items = [
            {
              departmentCode: typeof body.departmentCode === 'number' ? body.departmentCode : 2,
              name: typeof body.description === 'string' && body.description.trim() ? body.description.trim() : 'Konaklama Bedeli',
              unitAmount: Money.from(body.amountTry.trim(), 'TRY'),
              unitQty: 1,
              kdvPercent: body.kdvPercent,
            },
          ];
        } else {
          res.writeHead(400);
          res.end(
            JSON.stringify({
              ok: false,
              error: 'RECEIPT_ITEMS_OR_AMOUNT_REQUIRED',
              message: 'Either non-empty items[] or explicit amountTry is required for GMP-3 fiscal receipt printing.',
            }),
          );
          return;
        }

        let totalMoney = Money.zero('TRY');
        for (const item of items) {
          totalMoney = totalMoney.add(item.unitAmount.multiply(item.unitQty));
        }

        const isValidGmp3TenderType = (v: unknown): v is Gmp3TenderType =>
          v === 'CASH' || v === 'CREDIT_CARD' || v === 'ROOM_FOLIO_CARI' || v === 'WRISTBAND';

        const rawTenders = Array.isArray(body.tenders) ? body.tenders : null;
        let tenders: { tenderType: Gmp3TenderType; amount: Money }[];
        if (rawTenders && rawTenders.length > 0) {
          try {
            tenders = rawTenders.map((t: Record<string, unknown>, idx: number) => {
              if (!isValidGmp3TenderType(t.tenderType)) {
                throw new Error(
                  `RECEIPT_TENDER_TYPE_REQUIRED: tenders[${idx}].tenderType must be one of CASH, CREDIT_CARD, ROOM_FOLIO_CARI, WRISTBAND.`,
                );
              }
              const rawAmt =
                typeof t.amount === 'string' || typeof t.amount === 'number'
                  ? String(t.amount)
                  : typeof t.amountTry === 'string' || typeof t.amountTry === 'number'
                    ? String(t.amountTry)
                    : totalMoney.amount.toFixed(2);
              return {
                tenderType: t.tenderType,
                amount: Money.from(rawAmt, 'TRY'),
              };
            });
          } catch (tenderErr) {
            res.writeHead(400);
            res.end(
              JSON.stringify({
                ok: false,
                error: 'RECEIPT_TENDER_TYPE_REQUIRED',
                message: tenderErr instanceof Error ? tenderErr.message : String(tenderErr),
              }),
            );
            return;
          }
        } else if (isValidGmp3TenderType(body.tenderType)) {
          tenders = [{ tenderType: body.tenderType, amount: totalMoney }];
        } else {
          res.writeHead(400);
          res.end(
            JSON.stringify({
              ok: false,
              error: 'RECEIPT_TENDER_TYPE_REQUIRED',
              message: 'Explicit tenders[] or tenderType (CASH, CREDIT_CARD, ROOM_FOLIO_CARI, WRISTBAND) is required.',
            }),
          );
          return;
        }

        const tipLiability =
          typeof body.tipTry === 'string' || typeof body.tipTry === 'number'
            ? Money.from(String(body.tipTry), 'TRY')
            : undefined;

        const receiptRes = await gmp3Dispatcher.dispatchFiscalReceipt({
          terminalId,
          cashierId,
          receiptNumber,
          items,
          tenders,
          ...(tipLiability ? { tipLiability } : {}),
        });

        res.writeHead(200);
        res.end(
          JSON.stringify({
            success: receiptRes.success,
            fiscalStatus: receiptRes.fiscalStatus,
            terminalId: receiptRes.terminalId,
            receiptNumber: receiptRes.receiptNumber,
            zReportNumber: receiptRes.zReportNumber,
            zReportNo: receiptRes.zReportNo,
            okcReceiptNo: receiptRes.okcReceiptNo,
            fiscalSlipUid: receiptRes.fiscalSlipUid,
            fiscalTotal: receiptRes.fiscalTotal.format(),
            kdvTotal: receiptRes.kdvTotal.format(),
            qrCodeData: receiptRes.qrCodeData,
            gibQrUrl: receiptRes.gibQrUrl,
            ejArchiveHash: receiptRes.ejArchiveHash,
            ejHash: receiptRes.ejHash,
            tlvBinaryFrameHex: receiptRes.tlvBinaryFrameHex,
            crc16CcittHex: receiptRes.crc16CcittHex,
            rawFrameHex: receiptRes.rawFrameHex,
            hardwareAckHex: receiptRes.hardwareAckHex,
            timestampUtc: receiptRes.timestampUtc,
          }),
        );
        return;
      }

      // Wave-19 Sprint 02 (P1-9): ÖKC pre-flight health probe (no frame sent, zero defaults).
      if (method === 'POST' && urlPath === '/api/gmp3/health') {
        const body = await readJsonBody(req);
        const terminalId = typeof body.terminalId === 'string' ? body.terminalId.trim() : '';
        if (!terminalId) {
          res.writeHead(400);
          res.end(JSON.stringify({ ok: false, error: 'GMP3_TERMINAL_ID_REQUIRED' }));
          return;
        }
        const requestedHost =
          typeof body.terminalHost === 'string' && body.terminalHost.trim().length > 0
            ? body.terminalHost.trim()
            : gmp3Host;
        if (!gmp3Dispatcher.hasTerminal(terminalId) && requestedHost) {
          gmp3Dispatcher.registerTerminal(terminalId, requestedHost, gmp3Port);
        }
        const health = gmp3Dispatcher.checkOkcHealth(terminalId);
        res.writeHead(200);
        res.end(JSON.stringify({ ok: true, healthy: health.healthy, reason: health.reason, terminalId }));
        return;
      }

      // Wave-19 Sprint 02 (P0-3 / L-21): VUK 598 payment-only Tahsilat Belgesi (no items, no departmentCode).
      if (method === 'POST' && urlPath === '/api/gmp3/tahsilat') {
        const body = await readJsonBody(req);
        const terminalId = typeof body.terminalId === 'string' ? body.terminalId.trim() : '';
        const externalRef = typeof body.externalRef === 'string' ? body.externalRef.trim() : '';
        const totalTry = typeof body.totalTry === 'string' ? body.totalTry.trim() : '';
        const rawTenders = Array.isArray(body.tenders) ? (body.tenders as Array<Record<string, unknown>>) : [];
        const tendersOk =
          rawTenders.length > 0 &&
          rawTenders.every(
            (t) => (t.tenderType === 'CASH' || t.tenderType === 'CARD') && typeof t.amountTry === 'string',
          );
        if (!terminalId || !externalRef || !totalTry || !tendersOk || body.tahsilatBelgesi !== true || 'items' in body) {
          res.writeHead(400);
          res.end(
            JSON.stringify({
              ok: false,
              error: 'TAHSILAT_REQUEST_INVALID',
              message: 'terminalId, externalRef, totalTry, tenders[] (CASH|CARD) and tahsilatBelgesi:true are required; items are forbidden (VUK 598).',
            }),
          );
          return;
        }
        const requestedHost =
          typeof body.terminalHost === 'string' && body.terminalHost.trim().length > 0
            ? body.terminalHost.trim()
            : gmp3Host;
        if (!gmp3Dispatcher.hasTerminal(terminalId)) {
          if (!requestedHost) {
            res.writeHead(503);
            res.end(JSON.stringify({ ok: false, error: 'OKC_UNREACHABLE', message: 'No ÖKC terminal endpoint configured.' }));
            return;
          }
          gmp3Dispatcher.registerTerminal(terminalId, requestedHost, gmp3Port);
        }
        try {
          const r = await gmp3Dispatcher.dispatchTahsilat({
            terminalId,
            externalRef,
            totalTry,
            tenders: rawTenders.map((t) => ({
              tenderType: t.tenderType as 'CASH' | 'CARD',
              amountTry: String(t.amountTry),
            })),
          });
          res.writeHead(200);
          res.end(
            JSON.stringify({
              success: r.success,
              fiscalStatus: r.fiscalStatus,
              terminalId: r.terminalId,
              receiptNumber: r.receiptNumber,
              zReportNumber: r.zReportNumber,
              zReportNo: r.zReportNo,
              okcReceiptNo: r.okcReceiptNo,
              fiscalSlipUid: r.fiscalSlipUid,
              timestampUtc: r.timestampUtc,
              hardwareAckHex: r.hardwareAckHex,
            }),
          );
        } catch (tahsilatErr) {
          if (tahsilatErr instanceof OkcRejectedError) {
            res.writeHead(422);
            res.end(
              JSON.stringify({ ok: false, error: 'OKC_REJECTED', deviceCode: tahsilatErr.deviceCode, message: tahsilatErr.message }),
            );
          } else if (tahsilatErr instanceof HardwareControllerOfflineError) {
            res.writeHead(503);
            res.end(JSON.stringify({ ok: false, error: 'OKC_UNREACHABLE', message: tahsilatErr.message }));
          } else {
            throw tahsilatErr;
          }
        }
        return;
      }

      if (method === 'POST' && urlPath === '/api/gmp3/z-report') {
        const body = await readJsonBody(req);
        const terminalId =
          typeof body.terminalId === 'string' && body.terminalId.trim() ? body.terminalId.trim() : 'OKC_FRONT_DESK_01';
        const requestedHost =
          typeof body.terminalHost === 'string' && body.terminalHost.trim().length > 0
            ? body.terminalHost.trim()
            : gmp3Host;
        if (!gmp3Dispatcher.hasTerminal(terminalId)) {
          if (!requestedHost) {
            res.writeHead(400);
            res.end(
              JSON.stringify({
                ok: false,
                error: 'GMP3_DEVICE_ENDPOINT_REQUIRED',
                message: 'A registered ÖKC terminal endpoint (PANOPTESH_GMP3_TCP_HOST or terminalHost) is required.',
              }),
            );
            return;
          }
          gmp3Dispatcher.registerTerminal(terminalId, requestedHost, gmp3Port);
        }
        const zRes = await gmp3Dispatcher.triggerDailyZReport(terminalId);
        res.writeHead(200);
        res.end(
          JSON.stringify({
            success: zRes.success,
            fiscalStatus: zRes.fiscalStatus,
            terminalId: zRes.terminalId,
            zNumber: zRes.zNumber,
            totalGrossRevenue: zRes.totalGrossRevenue.format(),
            totalKdv: zRes.totalKdv.format(),
            receiptCount: zRes.receiptCount,
            timestampUtc: zRes.timestampUtc,
            clearedFromAccumulator: zRes.clearedFromAccumulator,
            hardwareAckHex: zRes.hardwareAckHex,
          }),
        );
        return;
      }

      if (method === 'POST' && urlPath === '/api/turnstile/tap') {
        const body = await readJsonBody(req);
        const turnstileId =
          typeof body.turnstileId === 'string' ? body.turnstileId : 'TURNSTILE_THERMAL_01';
        const zoneId = typeof body.zoneId === 'string' ? body.zoneId : 'THERMAL_MAIN';
        const isExit = Boolean(body.isExit);
        if (
          body.scheduleMode === 'WOMEN_ONLY' ||
          body.scheduleMode === 'MEN_ONLY' ||
          body.scheduleMode === 'MIXED_FAMILY' ||
          body.scheduleMode === 'TRANSITION_SWEEP'
        ) {
          turnstileController.setSchedule(zoneId, body.scheduleMode);
        }
        const rawCard =
          body.card && typeof body.card === 'object'
            ? (body.card as Record<string, unknown>)
            : body;
        const roomNumber =
          typeof rawCard.roomNumber === 'string' ? rawCard.roomNumber : '101';
        if (typeof body.roomReady === 'boolean') {
          turnstileController.setRoomReady(roomNumber, body.roomReady);
        }
        const cardTap: TurnstileCardTap = {
          cardUid: typeof rawCard.cardUid === 'string' ? rawCard.cardUid : '04A1B2C3D4E5F6',
          stayId: typeof rawCard.stayId === 'string' ? rawCard.stayId : 'STAY-101',
          guestGender:
            rawCard.guestGender === 'FEMALE' ||
            rawCard.guestGender === 'MALE' ||
            rawCard.guestGender === 'UNSPECIFIED'
              ? rawCard.guestGender
              : 'FEMALE',
          guestName: typeof rawCard.guestName === 'string' ? rawCard.guestName : 'Misafir',
          allowedZones: Array.isArray(rawCard.allowedZones)
            ? rawCard.allowedZones.map((z) => String(z))
            : [zoneId],
          doorActivationState:
            rawCard.doorActivationState === 'HELD_UNTIL_ROOM_READY'
              ? 'HELD_UNTIL_ROOM_READY'
              : 'ACTIVE',
          roomNumber,
        };
        const tapResult = await turnstileController.evaluateCardTap(
          turnstileId,
          zoneId,
          cardTap,
          isExit,
        );
        res.writeHead(200);
        res.end(
          JSON.stringify({
            success: true,
            ...tapResult,
          }),
        );
        return;
      }

      if (method === 'POST' && urlPath === '/api/turnstile/fire-alarm') {
        const body = await readJsonBody(req);
        const primaryOfficerId =
          typeof body.primaryOfficerId === 'string' ? body.primaryOfficerId.trim() : '';
        const approverOfficerId =
          typeof body.approverOfficerId === 'string' ? body.approverOfficerId.trim() : '';
        const makerCheckerConfirmed = body.makerCheckerConfirmed === true;

        if (
          !primaryOfficerId ||
          !approverOfficerId ||
          primaryOfficerId === approverOfficerId ||
          !makerCheckerConfirmed
        ) {
          res.writeHead(403);
          res.end(
            JSON.stringify({
              ok: false,
              error: 'MAKER_CHECKER_REQUIRED',
              message:
                'Emergency Fire Alarm Fail-Open override and reset require dual-custody Maker-Checker confirmation from two distinct officers (primaryOfficerId != approverOfficerId, makerCheckerConfirmed=true).',
            }),
          );
          return;
        }

        if (body.reset === true) {
          turnstileController.resetFireAlarm(approverOfficerId);
          res.writeHead(200);
          res.end(
            JSON.stringify({
              success: true,
              fireAlarmActive: turnstileController.isFireAlarmActive(),
              alertCode: turnstileController.getLastFireAlertCode(),
            }),
          );
          return;
        }
        const alertCode =
          typeof body.alertCode === 'string' ? body.alertCode : 'FIRE_ALARM_EMERGENCY_01';
        const alarmRes = await turnstileController.triggerFireAlarmFailOpen(alertCode);
        res.writeHead(200);
        res.end(
          JSON.stringify({
            success: true,
            ...alarmRes,
            fireAlarmActive: turnstileController.isFireAlarmActive(),
            alertCode: turnstileController.getLastFireAlertCode(),
          }),
        );
        return;
      }

      if (method === 'POST' && urlPath === '/api/anpr/plate-read') {
        const body = await readJsonBody(req);
        const rawPlate =
          typeof body.plate === 'string' && body.plate.trim().length > 0
            ? body.plate.trim()
            : typeof body.rawPlate === 'string' && body.rawPlate.trim().length > 0
              ? body.rawPlate.trim()
              : '';
        if (!rawPlate) {
          res.writeHead(400);
          res.end(
            JSON.stringify({
              ok: false,
              error: 'ANPR_PLATE_REQUIRED',
              message: 'A non-empty plate or rawPlate is required for ANPR plate matching.',
            }),
          );
          return;
        }
        if (body.registerBlacklist && typeof body.registerBlacklist === 'object') {
          const bl = body.registerBlacklist as Record<string, unknown>;
          anprMatcher.registerBlacklist({
            plate: typeof bl.plate === 'string' ? bl.plate : rawPlate,
            reason: typeof bl.reason === 'string' ? bl.reason : 'Security Alert',
            enteredBy: typeof bl.enteredBy === 'string' ? bl.enteredBy : 'SEC_01',
          });
        }
        if (body.registerInHouse && typeof body.registerInHouse === 'object') {
          const ih = body.registerInHouse as Record<string, unknown>;
          anprMatcher.registerInHouseGuest({
            plate: typeof ih.plate === 'string' ? ih.plate : rawPlate,
            guestName: typeof ih.guestName === 'string' ? ih.guestName : 'VIP Misafir',
            stayId: typeof ih.stayId === 'string' ? ih.stayId : 'STAY-101',
            roomNumber: typeof ih.roomNumber === 'string' ? ih.roomNumber : '101',
            isVip: Boolean(ih.isVip),
          });
        }
        if (body.registerExpectedArrival && typeof body.registerExpectedArrival === 'object') {
          const ea = body.registerExpectedArrival as Record<string, unknown>;
          anprMatcher.registerExpectedArrival({
            plate: typeof ea.plate === 'string' ? ea.plate : rawPlate,
            guestName: typeof ea.guestName === 'string' ? ea.guestName : 'Beklenen Misafir',
            stayId: typeof ea.stayId === 'string' ? ea.stayId : 'STAY-102',
            expectedDate: typeof ea.expectedDate === 'string' ? ea.expectedDate : new Date().toISOString().slice(0, 10),
            isVip: Boolean(ea.isVip),
          });
        }
        const plateResult = anprMatcher.processPlateRead(rawPlate);
        res.writeHead(200);
        res.end(
          JSON.stringify({
            success: true,
            ...plateResult,
          }),
        );
        return;
      }

      if (method === 'POST' && urlPath === '/api/escpos/spool-tcp') {
        const body = await readJsonBody(req);
        if (normalizedOptions.pgQueryFn && normalizedOptions.pgTenantUuid && registeredPrinterMap.size === 0) {
          await hydratePrintersFromRegistryAsync();
        }
        const requestedDeviceCode =
          typeof body.deviceCode === 'string' && body.deviceCode.trim().length > 0
            ? body.deviceCode.trim()
            : typeof body.printerId === 'string' && body.printerId.trim().length > 0
              ? body.printerId.trim()
              : undefined;

        const targetPrinter = requestedDeviceCode
          ? registeredPrinterMap.get(requestedDeviceCode)
          : registeredPrinterMap.values().next().value;

        if (!targetPrinter) {
          throw new EscPosPrinterNotRegisteredError(requestedDeviceCode);
        }

        const orderNumber = typeof body.orderNumber === 'string' ? body.orderNumber : 'A101';
        const tableOrRoom = typeof body.tableOrRoom === 'string' ? body.tableOrRoom : 'Masa 12';
        const serverName = typeof body.serverName === 'string' ? body.serverName : 'Garson Çağrı';
        const textLine =
          typeof body.text === 'string'
            ? body.text
            : `SİPARİŞ #${orderNumber} - ${tableOrRoom} (${serverName})\n2x İskender Kebap & Şalgam\n`;

        const escPosPayload = Buffer.concat([
          Buffer.from([0x1b, 0x40]),
          Buffer.from([0x1b, 0x74, 0x0d]),
          encodePc857TurkishBuffer(textLine),
          Buffer.from([0x1d, 0x56, 0x00]),
        ]);

        const hex = escPosPayload.toString('hex');
        const queuedJob = spoolQueue.enqueue({
          deviceCode: targetPrinter.deviceCode,
          endpointHost: targetPrinter.host,
          endpointPort: targetPrinter.port,
          rawHex: hex,
          byteLength: escPosPayload.length,
          decodedPc857Text: decodePc857TurkishBuffer(escPosPayload),
          hasCutCommand: hex.includes('1d5600') || hex.includes('1d5642'),
          receivedAtUtc: new Date().toISOString(),
        });

        try {
          await escPosTransport.send(targetPrinter.host, targetPrinter.port, escPosPayload);
          if (normalizedOptions.pgQueryFn && normalizedOptions.pgTenantUuid) {
            await recordHardwareDeviceHeartbeatAsync(normalizedOptions.pgQueryFn, {
              tenantUuid: normalizedOptions.pgTenantUuid,
              deviceCode: targetPrinter.deviceCode,
              healthStatus: 'ONLINE',
              errorDetail: null,
            });
          }
        } catch (dispatchErr) {
          if (normalizedOptions.pgQueryFn && normalizedOptions.pgTenantUuid) {
            await recordHardwareDeviceHeartbeatAsync(normalizedOptions.pgQueryFn, {
              tenantUuid: normalizedOptions.pgTenantUuid,
              deviceCode: targetPrinter.deviceCode,
              healthStatus: 'OFFLINE',
              errorDetail: dispatchErr instanceof Error ? dispatchErr.message : String(dispatchErr),
            });
          }
          throw dispatchErr;
        }

        res.writeHead(200);
        res.end(
          JSON.stringify({
            success: true,
            spooled: true,
            jobId: queuedJob.jobId,
            deviceCode: targetPrinter.deviceCode,
            endpointHost: targetPrinter.host,
            endpointPort: targetPrinter.port,
            byteLength: escPosPayload.length,
            escPosHex: hex,
            spooledJobCount: spoolQueue.size(),
            spoolQueueCapacity: spoolQueue.capacity(),
          }),
        );
        return;
      }

      if (method === 'POST' && urlPath === '/api/ha/heartbeat') {
        const body = await readJsonBody(req);
        const targetNodeId =
          body.targetNodeId === 'NODE_A' || body.targetNodeId === 'NODE_B'
            ? body.targetNodeId
            : undefined;
        const reason = typeof body.reason === 'string' ? body.reason : 'HA Heartbeat Switchover';

        let failoverResult: FailoverResult | undefined;
        if (targetNodeId) {
          failoverResult = await coordinator.handlePatroniVipFailover(targetNodeId, reason);
        }

        res.writeHead(200);
        res.end(
          JSON.stringify({
            success: true,
            vip: coordinator.vip,
            primaryNode: coordinator.getPrimaryNode(),
            standbyNode: coordinator.getStandbyNode(),
            failoverResult,
          }),
        );
        return;
      }

      res.writeHead(404);
      res.end(JSON.stringify({ error: 'Not Found' }));
    } catch (err) {
      if (err instanceof HardwareControllerOfflineError) {
        const safe = toClientSafeError(err, err.code);
        res.writeHead(err.statusCode);
        res.end(JSON.stringify({ ok: false, error: err.code, message: safe.message }));
        return;
      }
      const safe = toClientSafeError(err, 'HARDWARE_SERVICE_ERROR');
      if (safe.internal) console.error('[edge-lan-hardware-service]', err);
      res.writeHead(400);
      res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
    }
  };

  const httpServer: http.Server | https.Server = tlsOptions
    ? https.createServer(
        {
          key: tlsOptions.key,
          cert: tlsOptions.cert,
          ...(tlsOptions.ca ? { ca: tlsOptions.ca } : {}),
          requestCert: tlsOptions.requestCert ?? Boolean(tlsOptions.ca),
          rejectUnauthorized: tlsOptions.rejectUnauthorized ?? Boolean(tlsOptions.ca),
        },
        requestListener,
      )
    : http.createServer(requestListener);

  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(requestedHttpPort, host, () => resolve());
  });

  const httpAddr = httpServer.address();
  const httpPort = typeof httpAddr === 'object' && httpAddr !== null ? httpAddr.port : requestedHttpPort;
  const scheme = tlsOptions ? 'https' : 'http';
  const httpUrl = `${scheme}://${host}:${httpPort}`;

  return {
    httpServer,
    httpPort,
    tcpPort,
    httpUrl,
    isTls: Boolean(tlsOptions),
    coordinator,
    gmp3Dispatcher,
    escPosRouter,
    spoolQueue,
    turnstileController,
    anprMatcher,
    getSpooledJobs: () => spoolQueue.snapshot(),
    runHeartbeatOnce,
    stop: async () => {
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    },
  };
}
