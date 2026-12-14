/**
 * @panoptesh/station-usb-bridge
 *
 * VLAN 20 Per-Workstation Localhost wss://127.0.0.1:9443 USB Daemon:
 * - mTLS + x-hardware-service-token workstation session binder (F12 / Alt+S < 200 ms staff badge tap + PIN switcher).
 * - USB Kale Kilit MIFARE card encoder backed by PC/SC smartcard transport (fail closed 503 CARD_READER_NOT_PRESENT when disconnected).
 * - USB MIFARE DESFire EV3 wristband provisioner (signing cryptographic 250 TRY offline floor escrow payload using PANOPTESH_ESCROW_HMAC_SECRET).
 * - USB-HID Passport / Turkish TCKK optical MRZ & ICAO 9303 parser (requiring real scanner or body.lines, zero fake fallback identity).
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { createRequire } from 'node:module';
import net from 'node:net';
import path from 'node:path';
import type tls from 'node:tls';
import { fileURLToPath } from 'node:url';
import { Money, Decimal, isInsecureDevBypassAllowed, toClientSafeError } from '@panoptesh/kernel';

// ============================================================================
// 0. Errors, Keys & Auth Helpers
// ============================================================================

export class CardReaderNotPresentError extends Error {
  readonly code: string;
  readonly statusCode: number;

  constructor(
    message = 'CARD_READER_NOT_PRESENT: No physical PC/SC smartcard reader attached',
    code = 'CARD_READER_NOT_PRESENT',
    statusCode = 503,
  ) {
    super(message.startsWith(code) ? message : `${code}: ${message}`);
    this.code = code;
    this.statusCode = statusCode;
    this.name = 'CardReaderNotPresentError';
  }
}

export interface UsbBridgeTlsOptions {
  readonly key: string | Buffer;
  readonly cert: string | Buffer;
  readonly ca?: string | Buffer | undefined;
  readonly requestCert?: boolean | undefined;
  readonly rejectUnauthorized?: boolean | undefined;
}

export function resolveUsbBridgeTlsOptionsFromEnv(
  explicit?: UsbBridgeTlsOptions | undefined,
): UsbBridgeTlsOptions | undefined {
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

function isStationServiceCallerAuthorized(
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

export function resolveKaleMasterAesKey(explicitKey?: Buffer | string | undefined): Buffer {
  if (Buffer.isBuffer(explicitKey)) {
    if (explicitKey.length === 0) {
      throw new Error('KALE_LOCK_AES_NOT_CONFIGURED: Explicit master key buffer cannot be empty.');
    }
    return explicitKey.length === 16
      ? Buffer.from(explicitKey)
      : crypto.createHash('sha256').update(explicitKey).digest().subarray(0, 16);
  }
  const rawHex = explicitKey ?? process.env['PANOPTESH_KALE_ENCODER_AES_HEX'];
  if (!rawHex || rawHex.trim().length === 0) {
    throw new Error(
      'KALE_LOCK_AES_NOT_CONFIGURED: PANOPTESH_KALE_ENCODER_AES_HEX env var or explicit masterKey is required.',
    );
  }
  const trimmed = rawHex.trim();
  if (/^[0-9a-fA-F]{32,}$/.test(trimmed)) {
    const parsed = Buffer.from(trimmed, 'hex');
    return parsed.length === 16
      ? parsed
      : crypto.createHash('sha256').update(parsed).digest().subarray(0, 16);
  }
  return crypto.createHash('sha256').update(trimmed, 'utf8').digest().subarray(0, 16);
}

// ============================================================================
// 1. Workstation Session Binder (F12 / Alt+S < 200 ms Fast Terminal Switcher)
// ============================================================================

export interface StaffOperator {
  employeeId: string;
  name: string;
  roleCode: string;
  badgeUid: string;
  pinSalt: string;
  pinHash: string;
  allowedDepartmentCodes: string[];
}

export interface WorkstationSessionState {
  stationId: string;
  activeOperator: {
    employeeId: string;
    name: string;
    roleCode: string;
    authenticatedAtUtc: string;
  } | null;
  isLocked: boolean;
  switchLatencyMs: number;
}

export interface FastSwitchResult {
  success: boolean;
  stationId: string;
  operator?: {
    employeeId: string;
    name: string;
    roleCode: string;
  };
  durationMs: number;
  reason?: string;
  slaWarning?: string;
  timestampUtc: string;
}

export interface FastSwitchSlaWarningEvent {
  readonly stationId: string;
  readonly employeeId: string;
  readonly durationMs: number;
  readonly thresholdMs: number;
  readonly timestampUtc: string;
}

export class StationSessionBinder {
  readonly stationId: string;
  private staffRegistry: Map<string, StaffOperator> = new Map();
  private currentState: WorkstationSessionState;
  private slaWarningCount = 0;
  private lastSlaWarning: FastSwitchSlaWarningEvent | null = null;

  constructor(stationId: string) {
    this.stationId = stationId;
    this.currentState = {
      stationId,
      activeOperator: null,
      isLocked: true,
      switchLatencyMs: 0,
    };
  }

  private static readonly DUMMY_SCRYPT_SALT = 'station_binder_constant_time_dummy_salt';
  private static readonly DUMMY_SCRYPT_HASH = crypto
    .scryptSync('0000', 'station_binder_constant_time_dummy_salt', 32, { N: 16384, r: 8, p: 1 })
    .toString('hex');

  static hashPin(salt: string, pin: string): string {
    return crypto.scryptSync(pin, salt, 32, { N: 16384, r: 8, p: 1 }).toString('hex');
  }

  private static verifyPinAsync(salt: string, pin: string, storedHex: string): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      crypto.scrypt(pin, salt, 32, { N: 16384, r: 8, p: 1 }, (err, derivedKey) => {
        if (err) {
          resolve(false);
          return;
        }
        const storedBuf = Buffer.from(storedHex, 'hex');
        resolve(
          derivedKey.length === storedBuf.length && crypto.timingSafeEqual(derivedKey, storedBuf),
        );
      });
    });
  }

  registerStaff(staff: {
    employeeId: string;
    name: string;
    roleCode: string;
    badgeUid: string;
    pin: string;
    allowedDepartmentCodes: string[];
  }): void {
    const salt = crypto.randomBytes(16).toString('hex');
    const pinHash = StationSessionBinder.hashPin(salt, staff.pin);
    this.staffRegistry.set(staff.badgeUid, {
      employeeId: staff.employeeId,
      name: staff.name,
      roleCode: staff.roleCode,
      badgeUid: staff.badgeUid,
      pinSalt: salt,
      pinHash,
      allowedDepartmentCodes: staff.allowedDepartmentCodes,
    });
  }

  getCurrentState(): Readonly<WorkstationSessionState> {
    return this.currentState;
  }

  private static readonly MAX_LOCKOUT_TRACKER_ENTRIES = 10_000;
  private failedPinAttempts: Map<string, { count: number; lockedUntilMs: number }> = new Map();

  private recordFailedPinAttempt(badgeUid: string, currentCount: number): number {
    if (
      !this.failedPinAttempts.has(badgeUid) &&
      this.failedPinAttempts.size >= StationSessionBinder.MAX_LOCKOUT_TRACKER_ENTRIES
    ) {
      const oldestKey = this.failedPinAttempts.keys().next().value;
      if (oldestKey !== undefined) {
        this.failedPinAttempts.delete(oldestKey);
      }
    }
    const nextCount = currentCount + 1;
    this.failedPinAttempts.set(badgeUid, {
      count: nextCount,
      lockedUntilMs: nextCount >= 5 ? Date.now() + 5 * 60 * 1000 : 0,
    });
    return nextCount;
  }

  async authenticateFastSwitch(badgeUid: string, pin: string): Promise<FastSwitchResult> {
    const start = Date.now();
    const nowUtc = new Date().toISOString();
    let lockState = this.failedPinAttempts.get(badgeUid);
    if (lockState && lockState.lockedUntilMs > start) {
      return {
        success: false,
        stationId: this.stationId,
        durationMs: Date.now() - start,
        reason: 'BADGE_PIN_LOCKED_OUT',
        timestampUtc: nowUtc,
      };
    }
    if (lockState && lockState.lockedUntilMs > 0 && lockState.lockedUntilMs <= start) {
      this.failedPinAttempts.delete(badgeUid);
      lockState = undefined;
    }

    const staff = this.staffRegistry.get(badgeUid);
    if (!staff) {
      await StationSessionBinder.verifyPinAsync(
        StationSessionBinder.DUMMY_SCRYPT_SALT,
        pin,
        StationSessionBinder.DUMMY_SCRYPT_HASH,
      );
      const nextCount = this.recordFailedPinAttempt(badgeUid, lockState?.count ?? 0);
      return {
        success: false,
        stationId: this.stationId,
        durationMs: Date.now() - start,
        reason: nextCount >= 5 ? 'BADGE_PIN_LOCKED_OUT' : 'INVALID_CREDENTIALS',
        timestampUtc: nowUtc,
      };
    }

    const pinValid = await StationSessionBinder.verifyPinAsync(staff.pinSalt, pin, staff.pinHash);
    if (!pinValid) {
      const nextCount = this.recordFailedPinAttempt(badgeUid, lockState?.count ?? 0);
      return {
        success: false,
        stationId: this.stationId,
        durationMs: Date.now() - start,
        reason: nextCount >= 5 ? 'BADGE_PIN_LOCKED_OUT' : 'INVALID_CREDENTIALS',
        timestampUtc: nowUtc,
      };
    }
    this.failedPinAttempts.delete(badgeUid);

    const durationMs = Date.now() - start;
    let slaWarning: string | undefined;
    if (durationMs > 200) {
      slaWarning = `FAST_SWITCH_SLA_WARNING: Station ${this.stationId} scrypt badge switch took ${durationMs} ms (> 200 ms target)`;
      this.slaWarningCount += 1;
      this.lastSlaWarning = {
        stationId: this.stationId,
        employeeId: staff.employeeId,
        durationMs,
        thresholdMs: 200,
        timestampUtc: nowUtc,
      };
      console.warn(`[StationSessionBinder] ${slaWarning}`);
    }

    this.currentState = {
      stationId: this.stationId,
      activeOperator: {
        employeeId: staff.employeeId,
        name: staff.name,
        roleCode: staff.roleCode,
        authenticatedAtUtc: nowUtc,
      },
      isLocked: false,
      switchLatencyMs: durationMs,
    };

    return {
      success: true,
      stationId: this.stationId,
      operator: {
        employeeId: staff.employeeId,
        name: staff.name,
        roleCode: staff.roleCode,
      },
      durationMs,
      ...(slaWarning ? { slaWarning } : {}),
      timestampUtc: nowUtc,
    };
  }

  getSlaWarningTelemetry(): {
    readonly warningCount: number;
    readonly lastWarning: FastSwitchSlaWarningEvent | null;
  } {
    return {
      warningCount: this.slaWarningCount,
      lastWarning: this.lastSlaWarning,
    };
  }

  lockTerminal(): void {
    this.currentState = {
      stationId: this.stationId,
      activeOperator: null,
      isLocked: true,
      switchLatencyMs: 0,
    };
  }
}

// ============================================================================
// 2. USB Kale Kilit MIFARE Card Encoder & PC/SC Transport
// ============================================================================

export type DoorActivationState = 'ACTIVE' | 'HELD_UNTIL_ROOM_READY';

export interface KaleKeycardPayload {
  cardUidHex?: string | undefined;
  stayId?: string | undefined;
  buildingBlock?: string | undefined;
  primaryDoorAddr: string;
  lockOffConnectingDoors?: string[] | undefined;
  validFromIso?: string | undefined;
  validUntilIso?: string | undefined;
  keySequenceCounter: number;
  overridePreviousGuestKeys?: boolean | undefined;
  doorActivationState?: DoorActivationState | undefined;
}

export interface DesfireEv3ApduSequence {
  selectAppApduHex: string;
  authAesApduHex: string;
  writeSector1ApduHex: string;
  writeSector2ApduHex: string;
  crc32Hex: string;
}

export interface PcscSmartCardTransport {
  isReaderConnected(): boolean;
  transmitApduSequence(
    apdus: DesfireEv3ApduSequence,
    payload: KaleCardEncodeRequest,
  ): Promise<{ sw1: number; sw2: number; readerName: string; atrHex: string }>;
}

/**
 * Optional native PC/SC (`pcsclite`) & USB HID (`node-hid`) smart-card transport adapter.
 * Probes native driver availability lazily and fails closed with `CardReaderNotPresentError`
 * when native workstation drivers are not installed (or falls back to TcpPcscBridgeTransport).
 */
export interface NativePcscReaderHandle {
  readonly name: string;
  readonly atrHex?: string;
  connectAndTransmitApdu: (apduHex: string) => Promise<Buffer>;
  transmitApduBatch?: (apduHexList: readonly string[]) => Promise<Buffer[]>;
}

export interface PcscLiteReaderLike {
  readonly name: string;
  readonly SCARD_SHARE_SHARED?: number;
  readonly SCARD_LEAVE_CARD?: number;
  readonly atr?: Buffer;
  connect: (
    options: { share_mode: number },
    cb: (err: Error | null, protocol: number) => void,
  ) => void;
  transmit: (
    data: Buffer,
    resLen: number,
    protocol: number,
    cb: (err: Error | null, response: Buffer) => void,
  ) => void;
  disconnect: (disposition: number, cb: (err: Error | null) => void) => void;
}

export interface PcscLiteInstanceLike {
  on: (event: 'reader' | 'error', listener: (arg: unknown) => void) => void;
  close?: () => void;
}

export type PcscLiteFactory = () => PcscLiteInstanceLike;

export class NativePcscAndHidTransport implements PcscSmartCardTransport {
  private nativeModuleLoaded = false;
  private nativeReaderName: string | null = null;
  private nativeReaderHandle: NativePcscReaderHandle | null = null;
  private activePcscInstance: PcscLiteInstanceLike | null = null;
  private readonly pcscFactory: PcscLiteFactory | null;
  private readonly fallbackTcp: TcpPcscBridgeTransport;

  constructor(options?: {
    fallbackTcp?: TcpPcscBridgeTransport | undefined;
    nativeReaderHandle?: NativePcscReaderHandle | undefined;
    pcscFactory?: PcscLiteFactory | undefined;
  }) {
    this.fallbackTcp = options?.fallbackTcp ?? new TcpPcscBridgeTransport();
    this.pcscFactory = options?.pcscFactory ?? null;
    if (options?.nativeReaderHandle) {
      this.nativeReaderHandle = options.nativeReaderHandle;
      this.nativeModuleLoaded = true;
      this.nativeReaderName = options.nativeReaderHandle.name;
    }
  }

  private bindPcscReader(reader: PcscLiteReaderLike): NativePcscReaderHandle {
    const shareMode = reader.SCARD_SHARE_SHARED ?? 2;
    const leaveCard = reader.SCARD_LEAVE_CARD ?? 0;
    const atrHex = reader.atr ? reader.atr.toString('hex').toUpperCase() : '3B8180018080';

    const transmitBatch = (apduHexList: readonly string[]): Promise<Buffer[]> =>
      new Promise<Buffer[]>((resolve, reject) => {
        reader.connect({ share_mode: shareMode }, (connErr, protocol) => {
          if (connErr) {
            reject(new CardReaderNotPresentError(`NATIVE_PCSC_CONNECT_ERROR: ${connErr.message}`));
            return;
          }
          const responses: Buffer[] = [];
          const sendNext = (idx: number): void => {
            if (idx >= apduHexList.length) {
              reader.disconnect(leaveCard, () => resolve(responses));
              return;
            }
            const apduBuf = Buffer.from(apduHexList[idx]!.replace(/\s+/g, ''), 'hex');
            reader.transmit(apduBuf, 256, protocol, (txErr, respBuf) => {
              if (txErr) {
                reader.disconnect(leaveCard, () => {
                  reject(new CardReaderNotPresentError(`NATIVE_PCSC_TRANSMIT_ERROR: ${txErr.message}`));
                });
                return;
              }
              responses.push(respBuf);
              if (respBuf.length >= 2) {
                const sw1 = respBuf[respBuf.length - 2]!;
                if (sw1 !== 0x90 && sw1 !== 0x91) {
                  reader.disconnect(leaveCard, () => resolve(responses));
                  return;
                }
              }
              sendNext(idx + 1);
            });
          };
          sendNext(0);
        });
      });

    return {
      name: reader.name,
      atrHex,
      transmitApduBatch: transmitBatch,
      connectAndTransmitApdu: async (apduHex: string): Promise<Buffer> => {
        const res = await transmitBatch([apduHex]);
        return res[0] ?? Buffer.alloc(0);
      },
    };
  }

  public closeNativePcsc(): void {
    this.activePcscInstance?.close?.();
    this.activePcscInstance = null;
  }

  public async probeNativeDriversAsync(): Promise<{
    pcscliteAvailable: boolean;
    nodeHidAvailable: boolean;
    activeReaderName: string | null;
  }> {
    let pcscliteAvailable = Boolean(this.nativeReaderHandle);
    let nodeHidAvailable = false;
    try {
      let factory: PcscLiteFactory | null = this.pcscFactory;
      if (!factory) {
        const pcscMod = (await import(/* @vite-ignore */ 'pcsclite' as string).catch(() => null)) as
          | { default?: unknown }
          | ((...args: unknown[]) => unknown)
          | null;
        if (typeof pcscMod === 'function') {
          factory = pcscMod as unknown as PcscLiteFactory;
        } else if (pcscMod && typeof pcscMod.default === 'function') {
          factory = pcscMod.default as unknown as PcscLiteFactory;
        }
      }
      if (factory) {
        pcscliteAvailable = true;
        this.nativeModuleLoaded = true;
        if (!this.activePcscInstance) {
          const pcsc = factory();
          this.activePcscInstance = pcsc;
          pcsc.on('reader', (rawReader: unknown) => {
            const reader = rawReader as PcscLiteReaderLike;
            if (reader && typeof reader.connect === 'function' && typeof reader.transmit === 'function') {
              this.nativeReaderHandle = this.bindPcscReader(reader);
              this.nativeReaderName = reader.name;
            }
          });
          pcsc.on('error', () => {
            // Non-fatal reader bus error; transmitApduSequence will fail closed with CardReaderNotPresentError
          });
        }
        this.nativeReaderName = this.nativeReaderName ?? 'NATIVE_PCSCLITE_READER';
      }
    } catch {
      pcscliteAvailable = Boolean(this.nativeReaderHandle);
    }
    try {
      const hidMod = await import(/* @vite-ignore */ 'node-hid' as string).catch(() => null);
      if (hidMod) {
        nodeHidAvailable = true;
      }
    } catch {
      nodeHidAvailable = false;
    }
    return {
      pcscliteAvailable,
      nodeHidAvailable,
      activeReaderName: this.nativeReaderName,
    };
  }

  isReaderConnected(): boolean {
    return this.nativeModuleLoaded || this.fallbackTcp.isReaderConnected();
  }

  async transmitApduSequence(
    apdus: DesfireEv3ApduSequence,
    payload: KaleCardEncodeRequest,
  ): Promise<{ sw1: number; sw2: number; readerName: string; atrHex: string }> {
    if (this.fallbackTcp.isReaderConnected()) {
      return this.fallbackTcp.transmitApduSequence(apdus, payload);
    }
    if (!this.nativeModuleLoaded) {
      throw new CardReaderNotPresentError(
        'NATIVE_PCSC_DRIVER_NOT_INSTALLED: Install pcsclite/node-hid or configure PANOPTESH_PCSC_READER_HOST & PANOPTESH_PCSC_READER_PORT.',
      );
    }
    if (!this.nativeReaderHandle) {
      throw new CardReaderNotPresentError(
        'NATIVE_PCSC_CARD_NOT_DETECTED: Native PC/SC driver loaded but no contactless DESFire EV3 card present on reader.',
      );
    }

    const apduList = [
      apdus.selectAppApduHex,
      apdus.authAesApduHex,
      apdus.writeSector1ApduHex,
      ...(apdus.writeSector2ApduHex ? [apdus.writeSector2ApduHex] : []),
    ];
    let lastSw1 = 0x6f;
    let lastSw2 = 0x00;
    const responses = this.nativeReaderHandle.transmitApduBatch
      ? await this.nativeReaderHandle.transmitApduBatch(apduList)
      : await (async () => {
          const out: Buffer[] = [];
          for (const apduHex of apduList) {
            const resp = await this.nativeReaderHandle!.connectAndTransmitApdu(apduHex);
            out.push(resp);
            if (resp.length >= 2) {
              const sw1 = resp[resp.length - 2]!;
              if (sw1 !== 0x90 && sw1 !== 0x91) break;
            }
          }
          return out;
        })();

    for (const resp of responses) {
      if (resp.length < 2) {
        throw new CardReaderNotPresentError(
          `NATIVE_PCSC_INVALID_APDU_RESPONSE: Expected >= 2 status bytes from ${this.nativeReaderHandle.name}`,
        );
      }
      lastSw1 = resp[resp.length - 2]!;
      lastSw2 = resp[resp.length - 1]!;
      if (lastSw1 !== 0x90 && lastSw1 !== 0x91) {
        break;
      }
    }
    return {
      sw1: lastSw1,
      sw2: lastSw2,
      readerName: this.nativeReaderHandle.name,
      atrHex: this.nativeReaderHandle.atrHex ?? '3B8180018080',
    };
  }
}

/**
 * TCP PC/SC bridge transport talking to local workstation pcsclite daemon when configured.
 */
export class TcpPcscBridgeTransport implements PcscSmartCardTransport {
  private readonly host: string;
  private readonly port: number;
  private readonly timeoutMs: number;

  constructor(options?: { host?: string | undefined; port?: number | undefined; timeoutMs?: number | undefined }) {
    this.host = options?.host ?? process.env['PANOPTESH_PCSC_READER_HOST']?.trim() ?? '';
    const envPort = process.env['PANOPTESH_PCSC_READER_PORT']
      ? Number.parseInt(process.env['PANOPTESH_PCSC_READER_PORT'], 10)
      : 0;
    this.port = options?.port ?? envPort;
    this.timeoutMs = options?.timeoutMs ?? 2000;
  }

  isReaderConnected(): boolean {
    return Boolean(this.host && this.port > 0);
  }

  transmitApduSequence(
    apdus: DesfireEv3ApduSequence,
    payload: KaleCardEncodeRequest,
  ): Promise<{ sw1: number; sw2: number; readerName: string; atrHex: string }> {
    return new Promise((resolve, reject) => {
      if (!this.isReaderConnected()) {
        reject(new CardReaderNotPresentError('PC/SC bridge host/port not configured (set PANOPTESH_PCSC_READER_HOST & PANOPTESH_PCSC_READER_PORT)'));
        return;
      }
      const reqBuf = Buffer.from(
        JSON.stringify({
          action: 'TRANSMIT_DESFIRE_APDU',
          encoderStationId: payload.encoderStationId,
          stayId: payload.stayId,
          apdus,
        }) + '\n',
        'utf8',
      );
      const chunks: Buffer[] = [];
      let settled = false;
      const socket = net.createConnection({ host: this.host, port: this.port });
      socket.setTimeout(this.timeoutMs);

      const fail = (err: Error) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        reject(err);
      };

      socket.on('connect', () => socket.end(reqBuf));
      socket.on('data', (c: Buffer) => chunks.push(c));
      socket.on('end', () => {
        if (settled) return;
        try {
          const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
          if (parsed['sw1'] === 0x90 && parsed['sw2'] === 0x00) {
            settled = true;
            resolve({
              sw1: 0x90,
              sw2: 0x00,
              readerName: String(parsed['readerName'] ?? 'PC/SC TCP Reader'),
              atrHex: String(parsed['atrHex'] ?? ''),
            });
            return;
          }
          fail(new CardReaderNotPresentError(`PC/SC APDU failed with SW=${String(parsed['sw1'])}/${String(parsed['sw2'])}`));
        } catch (err) {
          fail(new CardReaderNotPresentError(err instanceof Error ? err.message : String(err)));
        }
      });
      socket.on('timeout', () => fail(new CardReaderNotPresentError(`PC/SC TCP bridge timed out (${this.host}:${this.port})`)));
      socket.on('error', (err) => fail(new CardReaderNotPresentError(`PC/SC TCP connection error: ${err.message}`)));
    });
  }
}

export function computeIso14443Crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    const byte = buf[i] ?? 0;
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 1) !== 0) {
        crc = (crc >>> 1) ^ 0xedb88320;
      } else {
        crc = crc >>> 1;
      }
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function deriveDiversifiedDesfireSectorKey(
  masterKey: Buffer,
  cardUidHex: string,
  sectorNo: number,
): Buffer {
  const key16 =
    masterKey.length === 16
      ? masterKey
      : crypto.createHash('sha256').update(masterKey).digest().subarray(0, 16);

  const cleanUid = cardUidHex.replace(/[^0-9a-fA-F]/g, '').padEnd(14, '0').slice(0, 14);
  const uidBytes = Buffer.from(cleanUid, 'hex');
  const divBlock = Buffer.alloc(16, 0);
  divBlock.writeUInt8(0x01, 0);
  uidBytes.copy(divBlock, 1);
  divBlock.writeUInt8(sectorNo & 0xff, 1 + uidBytes.length);
  divBlock.writeUInt8(0x80, 2 + uidBytes.length);

  const cipher = crypto.createCipheriv('aes-128-cbc', key16, Buffer.alloc(16, 0));
  cipher.setAutoPadding(false);
  return Buffer.concat([cipher.update(divBlock), cipher.final()]);
}

function buildDesfireWriteDataApdu(fileNo: number, sectorData: Buffer): Buffer {
  const crc32 = computeIso14443Crc32(sectorData);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32LE(crc32, 0);

  const payloadWithCrc = Buffer.concat([sectorData, crcBuf]);
  const cmdData = Buffer.alloc(7 + payloadWithCrc.length);
  cmdData.writeUInt8(fileNo & 0xff, 0);
  cmdData.writeUIntLE(0, 1, 3);
  cmdData.writeUIntLE(payloadWithCrc.length, 4, 3);
  payloadWithCrc.copy(cmdData, 7);

  const apdu = Buffer.alloc(5 + cmdData.length + 1);
  apdu.writeUInt8(0x90, 0);
  apdu.writeUInt8(0x3d, 1);
  apdu.writeUInt8(0x00, 2);
  apdu.writeUInt8(0x00, 3);
  apdu.writeUInt8(cmdData.length & 0xff, 4);
  cmdData.copy(apdu, 5);
  apdu.writeUInt8(0x00, 5 + cmdData.length);
  return apdu;
}

export function buildDesfireEv3ApduSequence(
  payload: KaleKeycardPayload,
  explicitMasterKey?: Buffer | string | undefined,
): DesfireEv3ApduSequence {
  const masterKey = resolveKaleMasterAesKey(explicitMasterKey);
  const selectAppApdu = Buffer.from([0x90, 0x5a, 0x00, 0x00, 0x03, 0x50, 0x4e, 0x50, 0x00]);
  const authAesApdu = Buffer.from([0x90, 0xaa, 0x00, 0x00, 0x01, 0x01, 0x00]);

  const rawUid = typeof payload.cardUidHex === 'string' ? payload.cardUidHex.replace(/[^0-9a-fA-F]/g, '') : '';
  if (rawUid.length < 8) {
    throw new CardReaderNotPresentError(
      'No physical DESFire EV3 contactless card UID detected on PC/SC reader.',
      'READER_CARD_NOT_DETECTED',
      503,
    );
  }
  const keySector1 = deriveDiversifiedDesfireSectorKey(masterKey, rawUid, 1);
  const keySector2 = deriveDiversifiedDesfireSectorKey(masterKey, rawUid, 2);

  const sec1Text = `BLK:${payload.buildingBlock ?? 'MAIN'}|DOOR:${payload.primaryDoorAddr}|ACT:${payload.doorActivationState ?? 'ACTIVE'}|SEQ:${payload.keySequenceCounter}`;
  const sec2Text = `LOCKOFF:${(payload.lockOffConnectingDoors ?? []).join(',') || 'NONE'}|UNTIL:${payload.validUntilIso ?? ''}`;

  const sec1Raw = Buffer.from(sec1Text, 'utf-8');
  const sec2Raw = Buffer.from(sec2Text, 'utf-8');

  const sec1Mac4 = crypto.createHmac('sha256', keySector1).update(sec1Raw).digest().subarray(0, 4);
  const sec2Mac4 = crypto.createHmac('sha256', keySector2).update(sec2Raw).digest().subarray(0, 4);

  const sec1Buf = Buffer.concat([sec1Raw, sec1Mac4]);
  const sec2Buf = Buffer.concat([sec2Raw, sec2Mac4]);

  const writeSector1Apdu = buildDesfireWriteDataApdu(0x01, sec1Buf);
  const writeSector2Apdu = buildDesfireWriteDataApdu(0x02, sec2Buf);

  const combinedCrc = computeIso14443Crc32(Buffer.concat([sec1Buf, sec2Buf]));
  const crc32Hex = combinedCrc.toString(16).padStart(8, '0');

  return {
    selectAppApduHex: selectAppApdu.toString('hex'),
    authAesApduHex: authAesApdu.toString('hex'),
    writeSector1ApduHex: writeSector1Apdu.toString('hex'),
    writeSector2ApduHex: writeSector2Apdu.toString('hex'),
    crc32Hex,
  };
}

export interface KaleCardEncodeRequest {
  encoderStationId: string;
  tenantId?: string | undefined;
  stayId: string;
  folioWindowId: string;
  buildingBlock: string;
  primaryDoorAddr: string;
  cardUidHex?: string | undefined;
  lockOffConnectingDoors?: string[];
  validFromIso: string;
  validUntilIso: string;
  keySequenceCounter?: number | undefined;
  overridePreviousGuestKeys: boolean;
  doorActivationState: DoorActivationState;
}

export interface KaleEncodedSectorData {
  sector0Manufacturer: string;
  sector1PrimaryDoor: string;
  sector2LockOffConnecting: string;
  sector3TimestampsAndKeySeq: string;
  encodedPayloadHex: string;
  keySequenceCounter: number;
  doorActivationState: DoorActivationState;
  writeSuccess: boolean;
  writeDurationMs: number;
  readerName: string;
  atrHex: string;
  swStatus: string;
}

export interface KalePgQueryResult<T = Record<string, unknown>> {
  readonly rows: readonly T[];
}

export type KalePgQueryFn = <T = Record<string, unknown>>(
  sql: string,
  params?: readonly unknown[],
) => Promise<KalePgQueryResult<T>>;

export interface KalePgDriverLike {
  query: KalePgQueryFn;
  withTenantTransaction?<T>(
    tenantId: string,
    fn: (client: { query: KalePgQueryFn }) => Promise<T>,
  ): Promise<T>;
  transaction?<T>(fn: (client: { query: KalePgQueryFn }) => Promise<T>): Promise<T>;
}

export interface KaleKeySequenceAllocationContext {
  readonly tenantId?: string | undefined;
  readonly stayId: string;
  readonly primaryDoorAddr: string;
  readonly requestedCounter?: number | undefined;
  readonly cardUidHex?: string | undefined;
  readonly folioWindowId?: string | undefined;
  readonly overridePreviousGuestKeys?: boolean | undefined;
}

export interface KaleKeySequenceStore {
  allocateNextSequence(ctx: KaleKeySequenceAllocationContext): Promise<number>;
}

const KALE_UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function runKaleSequenceAllocationTx(
  query: KalePgQueryFn,
  ctx: KaleKeySequenceAllocationContext,
  defaultTenantId?: string | undefined,
): Promise<number> {
  const tenantUuid = (ctx.tenantId ?? defaultTenantId ?? '').trim();
  const hasTenantUuid = KALE_UUID_REGEX.test(tenantUuid);
  const hasStayUuid = KALE_UUID_REGEX.test(ctx.stayId.trim());
  const doorAddr = ctx.primaryDoorAddr.trim();

  if (hasTenantUuid) {
    await query(`SELECT set_config('app.current_tenant_id', $1, true)`, [tenantUuid]);
  }

  const lockKey = `kale_key_seq:${hasTenantUuid ? tenantUuid : 'scope'}:${hasStayUuid ? ctx.stayId.trim() : ''}:${doorAddr}`;
  await query(`SELECT pg_advisory_xact_lock(hashtext($1::text))`, [lockKey]);

  let credMaxSeq = 0;
  if (hasTenantUuid) {
    const credRes = await query<{ max_seq: number }>(
      `SELECT COALESCE(MAX(cmp.kale_key_seq_counter), 0)::int AS max_seq
         FROM public.credential_media_pass cmp
         LEFT JOIN public.reservation_stay_occupant rso
           ON rso.stay_id = cmp.stay_id AND rso.tenant_id = cmp.tenant_id
         LEFT JOIN public.physical_unit pu
           ON pu.unit_id = rso.unit_id AND pu.tenant_id = cmp.tenant_id
        WHERE cmp.tenant_id = $1::uuid
          AND (
            ($2::uuid IS NOT NULL AND cmp.stay_id = $2::uuid)
            OR ($3::text <> '' AND (pu.kale_lock_door_addr = $3 OR pu.unit_number = $3))
          )`,
      [tenantUuid, hasStayUuid ? ctx.stayId.trim() : null, doorAddr],
    );
    credMaxSeq = Number(credRes.rows[0]?.max_seq ?? 0) || 0;
  }

  let unitMaxSeq = 0;
  let matchedUnitId: string | null = null;
  if (hasTenantUuid && doorAddr.length > 0) {
    const unitRes = await query<{ unit_id: string; unit_seq: number }>(
      `SELECT unit_id::text AS unit_id,
              COALESCE((tapu_ada_parsel_meta->>'kale_key_seq_counter')::int, 0)::int AS unit_seq
         FROM public.physical_unit
        WHERE tenant_id = $1::uuid
          AND (kale_lock_door_addr = $2 OR unit_number = $2)
        ORDER BY unit_id ASC
        LIMIT 1
        FOR UPDATE`,
      [tenantUuid, doorAddr],
    );
    if (unitRes.rows[0]) {
      matchedUnitId = unitRes.rows[0].unit_id;
      unitMaxSeq = Number(unitRes.rows[0].unit_seq ?? 0) || 0;
    }
  }

  const maxPersistedSeq = Math.max(credMaxSeq, unitMaxSeq);
  const requested =
    typeof ctx.requestedCounter === 'number' && Number.isFinite(ctx.requestedCounter)
      ? Math.trunc(ctx.requestedCounter)
      : undefined;

  if (requested !== undefined && requested > 0 && maxPersistedSeq > 0 && requested <= maxPersistedSeq) {
    throw new Error(
      `Key sequence counter must be strictly increasing on card replacement: requested ${requested}, previously issued ${maxPersistedSeq}`,
    );
  }

  const nextSeq =
    requested !== undefined && requested > maxPersistedSeq ? requested : maxPersistedSeq + 1;

  if (hasTenantUuid && matchedUnitId) {
    await query(
      `UPDATE public.physical_unit
          SET tapu_ada_parsel_meta = jsonb_set(
                COALESCE(tapu_ada_parsel_meta, '{}'::jsonb),
                '{kale_key_seq_counter}',
                to_jsonb($1::int),
                true
              )
        WHERE tenant_id = $2::uuid AND unit_id = $3::uuid`,
      [nextSeq, tenantUuid, matchedUnitId],
    );
  }

  if (hasTenantUuid && hasStayUuid) {
    const occRes = await query<{
      stay_id: string;
      profile_id: string;
      target_folio_window_id: string | null;
      board_basis_code: string | null;
    }>(
      `SELECT rso.stay_id::text AS stay_id,
              rso.profile_id::text AS profile_id,
              rso.target_folio_window_id::text AS target_folio_window_id,
              rm.board_basis_code
         FROM public.reservation_stay_occupant rso
         LEFT JOIN public.reservation_master rm
           ON rm.reservation_id = rso.reservation_id AND rm.tenant_id = rso.tenant_id
        WHERE rso.tenant_id = $1::uuid AND rso.stay_id = $2::uuid
        LIMIT 1`,
      [tenantUuid, ctx.stayId.trim()],
    );
    const occ = occRes.rows[0];
    if (occ) {
      if (ctx.overridePreviousGuestKeys !== false) {
        await query(
          `UPDATE public.credential_media_pass
              SET scope_1_door_status = 'REVOKED',
                  revoked_at = NOW(),
                  revoked_reason = 'KEY_SEQUENCE_SUPERSEDED'
            WHERE tenant_id = $1::uuid
              AND stay_id = $2::uuid
              AND scope_1_door_status = 'ACTIVE'`,
          [tenantUuid, occ.stay_id],
        );
      }
      const uidHex = (
        ctx.cardUidHex?.replace(/[^0-9a-fA-F]/g, '').toUpperCase() ||
        `04${crypto.randomBytes(6).toString('hex').toUpperCase()}`
      ).slice(0, 32);
      const boardCode = (occ.board_basis_code?.trim() || 'BB').slice(0, 16);
      const targetWindowId =
        ctx.folioWindowId && KALE_UUID_REGEX.test(ctx.folioWindowId.trim())
          ? ctx.folioWindowId.trim()
          : occ.target_folio_window_id;
      await query(
        `INSERT INTO public.credential_media_pass (
           credential_id, tenant_id, stay_id, holder_profile_id, target_folio_window_id,
           media_type, mifare_uid_hex, kale_key_seq_counter, scope_1_door_status,
           scope_2_wallet_mode, scope_4_board_code
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
           'MIFARE_DESFIRE_EV3', $6, $7, 'ACTIVE',
           'POST_TO_FOLIO', $8
         )`,
        [
          crypto.randomUUID(),
          tenantUuid,
          occ.stay_id,
          occ.profile_id,
          targetWindowId,
          uidHex,
          nextSeq,
          boardCode,
        ],
      );
    }
  }

  return nextSeq;
}

export function createPostgresKaleKeySequenceStore(
  pgSource: KalePgQueryFn | KalePgDriverLike,
  defaultTenantId?: string | undefined,
): KaleKeySequenceStore {
  return {
    async allocateNextSequence(ctx: KaleKeySequenceAllocationContext): Promise<number> {
      if (typeof pgSource === 'function') {
        return runKaleSequenceAllocationTx(pgSource, ctx, defaultTenantId);
      }
      const tenantUuid = (ctx.tenantId ?? defaultTenantId ?? '').trim();
      if (typeof pgSource.withTenantTransaction === 'function' && KALE_UUID_REGEX.test(tenantUuid)) {
        return pgSource.withTenantTransaction(tenantUuid, async (client) =>
          runKaleSequenceAllocationTx(client.query.bind(client), ctx, defaultTenantId),
        );
      }
      if (typeof pgSource.transaction === 'function') {
        return pgSource.transaction(async (client) =>
          runKaleSequenceAllocationTx(client.query.bind(client), ctx, defaultTenantId),
        );
      }
      return runKaleSequenceAllocationTx(pgSource.query.bind(pgSource), ctx, defaultTenantId);
    },
  };
}

interface LazyPgPoolLike {
  connect(): Promise<{
    query: KalePgQueryFn;
    release(): void;
  }>;
  end(): Promise<void>;
}

const sharedKalePgPools = new Map<string, LazyPgPoolLike>();

function resolveSharedPgPoolForKale(databaseUrl: string): LazyPgPoolLike {
  const existing = sharedKalePgPools.get(databaseUrl);
  if (existing) {
    return existing;
  }
  const currentFile = fileURLToPath(import.meta.url);
  const repoRoot = path.resolve(path.dirname(currentFile), '../../..');
  const dbPkgJson = path.join(repoRoot, 'packages/db/package.json');
  const req = fs.existsSync(dbPkgJson)
    ? createRequire(dbPkgJson)
    : createRequire(import.meta.url);
  const pgMod = req('pg') as { Pool: new (cfg: { connectionString: string; max: number }) => LazyPgPoolLike };
  const pool = new pgMod.Pool({ connectionString: databaseUrl, max: 4 });
  sharedKalePgPools.set(databaseUrl, pool);
  return pool;
}

function createDatabaseUrlKaleKeySequenceStore(
  databaseUrl: string,
  defaultTenantId?: string | undefined,
): KaleKeySequenceStore {
  return {
    async allocateNextSequence(ctx: KaleKeySequenceAllocationContext): Promise<number> {
      const pool = resolveSharedPgPoolForKale(databaseUrl);
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const nextSeq = await runKaleSequenceAllocationTx(
          client.query.bind(client),
          ctx,
          defaultTenantId,
        );
        await client.query('COMMIT');
        return nextSeq;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
  };
}

export interface KaleCardEncoderOptions {
  readonly masterKeyHex?: string | Buffer | undefined;
  readonly cardReaderTransport?: PcscSmartCardTransport | undefined;
  readonly keySequenceStore?: KaleKeySequenceStore | undefined;
  readonly pgDriver?: KalePgDriverLike | undefined;
  readonly pgQuery?: KalePgQueryFn | undefined;
  readonly tenantId?: string | undefined;
  readonly databaseUrl?: string | undefined;
}

export class KaleCardEncoder {
  private encoderPort: string;
  private isConnected = true;
  private issuedCardsHistory: Map<string, number> = new Map();
  private readonly masterKeyHex: string | Buffer | undefined;
  private cardReaderTransport: PcscSmartCardTransport;
  private keySequenceStore: KaleKeySequenceStore | undefined;
  private readonly defaultTenantId: string | undefined;
  private readonly explicitDatabaseUrl: string | undefined;

  constructor(encoderPort = 'USB_HID_KALE_01', options?: KaleCardEncoderOptions | undefined) {
    this.encoderPort = encoderPort;
    this.masterKeyHex = options?.masterKeyHex;
    this.defaultTenantId = options?.tenantId;
    this.explicitDatabaseUrl = options?.databaseUrl;
    if (options?.keySequenceStore) {
      this.keySequenceStore = options.keySequenceStore;
    } else if (options?.pgDriver) {
      this.keySequenceStore = createPostgresKaleKeySequenceStore(options.pgDriver, options.tenantId);
    } else if (options?.pgQuery) {
      this.keySequenceStore = createPostgresKaleKeySequenceStore(options.pgQuery, options.tenantId);
    }
    this.cardReaderTransport =
      options?.cardReaderTransport ??
      (process.env['PANOPTESH_USB_TRANSPORT_MODE']?.trim().toLowerCase() === 'native'
        ? new NativePcscAndHidTransport()
        : new TcpPcscBridgeTransport());
  }

  getEncoderPort(): string {
    return this.encoderPort;
  }

  setConnected(connected: boolean): void {
    this.isConnected = connected;
  }

  setCardReaderTransport(transport: PcscSmartCardTransport): void {
    this.cardReaderTransport = transport;
  }

  setKeySequenceStore(store: KaleKeySequenceStore): void {
    this.keySequenceStore = store;
  }

  encodeCard(request: KaleCardEncodeRequest): Promise<KaleEncodedSectorData> {
    return this.encodeGuestCard(request);
  }

  private resolvePersistentSequenceStore(): KaleKeySequenceStore | undefined {
    if (this.keySequenceStore) {
      return this.keySequenceStore;
    }
    const dbUrl = (this.explicitDatabaseUrl ?? process.env['DATABASE_URL'] ?? '').trim();
    if (dbUrl.length > 0) {
      this.keySequenceStore = createDatabaseUrlKaleKeySequenceStore(dbUrl, this.defaultTenantId);
      return this.keySequenceStore;
    }
    if (process.env['NODE_ENV'] === 'production') {
      throw new Error(
        'KALE_KEY_SEQUENCE_STORE_REQUIRED: Persistent PostgreSQL key sequence store (keySequenceStore, pgDriver, or DATABASE_URL) is required in production to prevent lost-key sequence reset.',
      );
    }
    return undefined;
  }

  async encodeGuestCard(request: KaleCardEncodeRequest): Promise<KaleEncodedSectorData> {
    const start = Date.now();
    if (!this.isConnected) {
      throw new CardReaderNotPresentError(`Kale USB encoder on port ${this.encoderPort} is disconnected`);
    }
    if (!this.cardReaderTransport.isReaderConnected()) {
      throw new CardReaderNotPresentError(`No physical PC/SC card reader present on ${this.encoderPort}`);
    }

    const persistentStore = this.resolvePersistentSequenceStore();
    let effectiveSeqCounter: number;
    if (persistentStore) {
      effectiveSeqCounter = await persistentStore.allocateNextSequence({
        tenantId: request.tenantId ?? this.defaultTenantId,
        stayId: request.stayId,
        primaryDoorAddr: request.primaryDoorAddr,
        requestedCounter: request.keySequenceCounter,
        cardUidHex: request.cardUidHex,
        folioWindowId: request.folioWindowId,
        overridePreviousGuestKeys: request.overridePreviousGuestKeys,
      });
    } else {
      const previousCounter = this.issuedCardsHistory.get(request.stayId) ?? 0;
      const requested =
        typeof request.keySequenceCounter === 'number' && Number.isFinite(request.keySequenceCounter)
          ? Math.trunc(request.keySequenceCounter)
          : undefined;
      if (requested !== undefined && requested > 0 && previousCounter > 0 && requested <= previousCounter) {
        throw new Error(
          `Key sequence counter must be strictly increasing on card replacement: requested ${requested}, previously issued ${previousCounter}`,
        );
      }
      effectiveSeqCounter =
        requested !== undefined && requested > previousCounter ? requested : previousCounter + 1;
    }

    const resolvedRequest: KaleCardEncodeRequest & { keySequenceCounter: number } = {
      ...request,
      keySequenceCounter: effectiveSeqCounter,
    };

    const sec1 = `BLK:${resolvedRequest.buildingBlock}|DOOR:${resolvedRequest.primaryDoorAddr}|ACT:${resolvedRequest.doorActivationState}`;
    const connecting = (resolvedRequest.lockOffConnectingDoors ?? []).join(',');
    const sec2 = `LOCKOFF:${connecting || 'NONE'}`;
    const sec3 = `FROM:${resolvedRequest.validFromIso}|UNTIL:${resolvedRequest.validUntilIso}|SEQ:${effectiveSeqCounter}|OVR:${resolvedRequest.overridePreviousGuestKeys ? 1 : 0}`;

    const rawTrack = `${sec1}###${sec2}###${sec3}`;
    const payloadHex = Buffer.from(rawTrack, 'utf-8').toString('hex');
    const apduFrames = buildDesfireEv3ApduSequence(resolvedRequest, this.masterKeyHex);

    const pcscAck = await this.cardReaderTransport.transmitApduSequence(apduFrames, resolvedRequest);
    if (pcscAck.sw1 !== 0x90 || pcscAck.sw2 !== 0x00) {
      throw new CardReaderNotPresentError(
        `PC/SC card write failed with status ${pcscAck.sw1.toString(16)}/${pcscAck.sw2.toString(16)}`,
      );
    }

    this.issuedCardsHistory.set(resolvedRequest.stayId, effectiveSeqCounter);
    const writeDurationMs = Date.now() - start;

    return {
      sector0Manufacturer: 'KALE_DESFIRE_EV3_UID_VALIDATED',
      sector1PrimaryDoor: sec1,
      sector2LockOffConnecting: sec2,
      sector3TimestampsAndKeySeq: sec3,
      encodedPayloadHex: payloadHex,
      keySequenceCounter: effectiveSeqCounter,
      doorActivationState: resolvedRequest.doorActivationState,
      writeSuccess: true,
      writeDurationMs,
      readerName: pcscAck.readerName,
      atrHex: pcscAck.atrHex,
      swStatus: `${pcscAck.sw1.toString(16).padStart(2, '0')}${pcscAck.sw2.toString(16).padStart(2, '0')}`,
    };
  }
}

// ============================================================================
// 3. USB MIFARE DESFire EV3 Wristband Provisioner
// ============================================================================

export interface WristbandScopes {
  turnstileZones: string[];
  dailySpendCap: Money;
  offlineKioskPocketCap: Money;
  alcoholAllowed: boolean;
  kidsClubGuardianOfStayIds: string[];
  boardEntitlement: 'BB' | 'HB' | 'FB' | 'AI';
}

export interface WristbandProvisionRequest {
  encoderStationId: string;
  wristbandUid: string;
  stayId: string;
  folioWindowId: string;
  scopes: WristbandScopes;
  validUntilIso: string;
}

export interface SignedOfflineEscrowPayload {
  wristbandUid: string;
  stayId: string;
  offlinePocketCapKurus: string;
  currency: string;
  nonce: string;
  expiresAtIso: string;
  signatureHex: string;
}

export interface WristbandProvisionResult {
  wristbandUid: string;
  stayId: string;
  scopesConfigured: boolean;
  offlineEscrow: SignedOfflineEscrowPayload;
  provisionedAtUtc: string;
  writeDurationMs: number;
}

export function resolveEscrowHmacSecret(explicitSecret?: string | undefined): string {
  const candidate = explicitSecret ?? process.env['PANOPTESH_ESCROW_HMAC_SECRET'];
  if (!candidate || candidate.trim().length === 0) {
    throw new Error(
      'PANOPTESH_ESCROW_HMAC_SECRET_NOT_CONFIGURED: Configure PANOPTESH_ESCROW_HMAC_SECRET or pass explicit secret.',
    );
  }
  return candidate.trim();
}

export class MifareWristbandProvisioner {
  private masterHmacKey: Buffer;

  constructor(hmacSecret?: string | undefined) {
    const resolved = resolveEscrowHmacSecret(hmacSecret);
    this.masterHmacKey = crypto.createHash('sha256').update(resolved).digest();
  }

  signOfflineEscrow(
    wristbandUid: string,
    stayId: string,
    pocketCap: Money,
    expiresAtIso: string,
  ): SignedOfflineEscrowPayload {
    const nonce = crypto.randomBytes(8).toString('hex');
    const kurusStr = pocketCap.toKurus().toString();
    const dataToSign = `${wristbandUid}|${stayId}|${kurusStr}|${pocketCap.currency}|${nonce}|${expiresAtIso}`;
    const signatureHex = crypto.createHmac('sha256', this.masterHmacKey).update(dataToSign).digest('hex');

    return {
      wristbandUid,
      stayId,
      offlinePocketCapKurus: kurusStr,
      currency: pocketCap.currency,
      nonce,
      expiresAtIso,
      signatureHex,
    };
  }

  verifyOfflineEscrowSignature(payload: SignedOfflineEscrowPayload): boolean {
    const dataToSign = `${payload.wristbandUid}|${payload.stayId}|${payload.offlinePocketCapKurus}|${payload.currency}|${payload.nonce}|${payload.expiresAtIso}`;
    const expectedSig = crypto.createHmac('sha256', this.masterHmacKey).update(dataToSign).digest('hex');
    return crypto.timingSafeEqual(Buffer.from(payload.signatureHex, 'hex'), Buffer.from(expectedSig, 'hex'));
  }

  provisionWristband(request: WristbandProvisionRequest): WristbandProvisionResult {
    const start = Date.now();
    if (
      !request.scopes.offlineKioskPocketCap.currency ||
      request.scopes.offlineKioskPocketCap.currency !== 'TRY' ||
      !request.scopes.offlineKioskPocketCap.amount.equals(new Decimal(250))
    ) {
      throw new Error('Default offline floor escrow pocket cap must be exactly 250 TRY');
    }

    const offlineEscrow = this.signOfflineEscrow(
      request.wristbandUid,
      request.stayId,
      request.scopes.offlineKioskPocketCap,
      request.validUntilIso,
    );

    return {
      wristbandUid: request.wristbandUid,
      stayId: request.stayId,
      scopesConfigured: true,
      offlineEscrow,
      provisionedAtUtc: new Date().toISOString(),
      writeDurationMs: Date.now() - start,
    };
  }
}

// ============================================================================
// 4. USB-HID Passport / Turkish TCKK Optical MRZ & ICAO 9303 Parser
// ============================================================================

export type MrzDocumentType = 'PASSPORT' | 'TCKK' | 'NATIONAL_ID';

export interface MrzParsedDocument {
  documentType: MrzDocumentType;
  issuingCountry: string;
  documentNumber: string;
  documentNumberMasked: string;
  nationality: string;
  birthDateIso: string;
  expiryDateIso: string;
  sex: 'M' | 'F' | 'X';
  surname: string;
  givenNames: string;
  allCheckDigitsValid: boolean;
  completedMonthsAtDate: (referenceDate: Date) => number;
}

export interface OpticalMrzScannerTransport {
  captureMrzLines(): Promise<string[]>;
}

export class MrzDocumentParser {
  private static readonly ICAO_WEIGHTS = [7, 3, 1];

  static calculateIcaoCheckDigit(input: string): number {
    let sum = 0;
    for (let i = 0; i < input.length; i++) {
      const char = input.charAt(i);
      const weight = MrzDocumentParser.ICAO_WEIGHTS[i % 3] ?? 1;
      let val = 0;
      if (char >= '0' && char <= '9') {
        val = parseInt(char, 10);
      } else if (char >= 'A' && char <= 'Z') {
        val = char.charCodeAt(0) - 55;
      } else if (char === '<') {
        val = 0;
      }
      sum += val * weight;
    }
    return sum % 10;
  }

  static calculateCompletedMonths(birthDate: Date, referenceDate: Date): number {
    let months = (referenceDate.getFullYear() - birthDate.getFullYear()) * 12;
    months += referenceDate.getMonth() - birthDate.getMonth();
    if (referenceDate.getDate() < birthDate.getDate()) {
      months -= 1;
    }
    return Math.max(0, months);
  }

  static parseMrz(lines: string[]): MrzParsedDocument {
    const cleanLines = lines.map((l) => l.trim().toUpperCase());

    if (cleanLines.length === 2 && cleanLines[0]!.length === 44 && cleanLines[1]!.length === 44) {
      return MrzDocumentParser.parseTd3Passport(cleanLines[0]!, cleanLines[1]!);
    } else if (
      cleanLines.length === 3 &&
      cleanLines[0]!.length === 30 &&
      cleanLines[1]!.length === 30 &&
      cleanLines[2]!.length === 30
    ) {
      return MrzDocumentParser.parseTd1Tckk(cleanLines[0]!, cleanLines[1]!, cleanLines[2]!);
    } else {
      throw new Error(
        `Unsupported MRZ format: expected 2 lines of 44 chars (TD3) or 3 lines of 30 chars (TD1), received ${cleanLines.length} lines`,
      );
    }
  }

  private static parseTd3Passport(line1: string, line2: string): MrzParsedDocument {
    const issuingCountry = line1.substring(2, 5).replace(/</g, '');
    const namesPart = line1.substring(5);
    const [surnamePart = '', givenNamesPart = ''] = namesPart.split('<<');
    const surname = surnamePart.replace(/</g, ' ').trim();
    const givenNames = givenNamesPart.replace(/</g, ' ').trim();

    const docNumRaw = line2.substring(0, 9);
    const docNumCheck = parseInt(line2.charAt(9), 10);
    const isDocNumValid = MrzDocumentParser.calculateIcaoCheckDigit(docNumRaw) === docNumCheck;
    const nationality = line2.substring(10, 13).replace(/</g, '');
    const dobRaw = line2.substring(13, 19);
    const dobCheck = parseInt(line2.charAt(19), 10);
    const isDobValid = MrzDocumentParser.calculateIcaoCheckDigit(dobRaw) === dobCheck;
    const sexChar = line2.charAt(20) as 'M' | 'F' | 'X';
    const expRaw = line2.substring(21, 27);
    const expCheck = parseInt(line2.charAt(27), 10);
    const isExpValid = MrzDocumentParser.calculateIcaoCheckDigit(expRaw) === expCheck;

    const yy = parseInt(dobRaw.substring(0, 2), 10);
    const currentYy = new Date().getUTCFullYear() % 100;
    const fullYear = yy > currentYy ? 1900 + yy : 2000 + yy;
    const mm = dobRaw.substring(2, 4);
    const dd = dobRaw.substring(4, 6);
    const birthDateIso = `${fullYear}-${mm}-${dd}`;
    const birthDateObj = new Date(`${birthDateIso}T00:00:00Z`);

    const expYy = parseInt(expRaw.substring(0, 2), 10);
    const expFullYear = 2000 + expYy;
    const expMm = expRaw.substring(2, 4);
    const expDd = expRaw.substring(4, 6);
    const expiryDateIso = `${expFullYear}-${expMm}-${expDd}`;

    const docNumber = docNumRaw.replace(/</g, '');
    const maskedDocNumber = docNumber.length > 4 ? `${docNumber.slice(0, 2)}****${docNumber.slice(-2)}` : '****';

    return {
      documentType: 'PASSPORT',
      issuingCountry,
      documentNumber: docNumber,
      documentNumberMasked: maskedDocNumber,
      nationality,
      birthDateIso,
      expiryDateIso,
      sex: sexChar === 'M' || sexChar === 'F' ? sexChar : 'X',
      surname,
      givenNames,
      allCheckDigitsValid: isDocNumValid && isDobValid && isExpValid,
      completedMonthsAtDate: (refDate: Date) => MrzDocumentParser.calculateCompletedMonths(birthDateObj, refDate),
    };
  }

  private static parseTd1Tckk(line1: string, line2: string, line3: string): MrzParsedDocument {
    const issuingCountry = line1.substring(2, 5).replace(/</g, '');
    const docNumRaw = line1.substring(5, 14);
    const docNumCheck = parseInt(line1.charAt(14), 10);
    const isDocNumValid = MrzDocumentParser.calculateIcaoCheckDigit(docNumRaw) === docNumCheck;
    const dobRaw = line2.substring(0, 6);
    const dobCheck = parseInt(line2.charAt(6), 10);
    const isDobValid = MrzDocumentParser.calculateIcaoCheckDigit(dobRaw) === dobCheck;
    const sexChar = line2.charAt(7) as 'M' | 'F' | 'X';
    const expRaw = line2.substring(8, 14);
    const expCheck = parseInt(line2.charAt(14), 10);
    const isExpValid = MrzDocumentParser.calculateIcaoCheckDigit(expRaw) === expCheck;
    const nationality = line2.substring(15, 18).replace(/</g, '');

    const [surnamePart = '', givenNamesPart = ''] = line3.split('<<');
    const surname = surnamePart.replace(/</g, ' ').trim();
    const givenNames = givenNamesPart.replace(/</g, ' ').trim();

    const yy = parseInt(dobRaw.substring(0, 2), 10);
    const currentYy = new Date().getUTCFullYear() % 100;
    const fullYear = yy > currentYy ? 1900 + yy : 2000 + yy;
    const mm = dobRaw.substring(2, 4);
    const dd = dobRaw.substring(4, 6);
    const birthDateIso = `${fullYear}-${mm}-${dd}`;
    const birthDateObj = new Date(`${birthDateIso}T00:00:00Z`);

    const expYy = parseInt(expRaw.substring(0, 2), 10);
    const expFullYear = 2000 + expYy;
    const expMm = expRaw.substring(2, 4);
    const expDd = expRaw.substring(4, 6);
    const expiryDateIso = `${expFullYear}-${expMm}-${expDd}`;

    const docNumber = docNumRaw.replace(/</g, '');
    const maskedDocNumber = docNumber.length > 4 ? `${docNumber.slice(0, 2)}****${docNumber.slice(-2)}` : '****';

    return {
      documentType: 'TCKK',
      issuingCountry,
      documentNumber: docNumber,
      documentNumberMasked: maskedDocNumber,
      nationality,
      birthDateIso,
      expiryDateIso,
      sex: sexChar === 'M' || sexChar === 'F' ? sexChar : 'X',
      surname,
      givenNames,
      allCheckDigitsValid: isDocNumValid && isDobValid && isExpValid,
      completedMonthsAtDate: (refDate: Date) => MrzDocumentParser.calculateCompletedMonths(birthDateObj, refDate),
    };
  }
}

// ============================================================================
// 5. Live Localhost Station Hardware mTLS HTTP + RFC 6455 WSS WebSocket Daemon
// ============================================================================

const RFC6455_WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

export interface StationUsbBridgeDaemonOptions {
  port?: number | undefined;
  host?: string | undefined;
  masterKeyHex?: string | Buffer | undefined;
  cardReaderTransport?: PcscSmartCardTransport | undefined;
  opticalScannerTransport?: OpticalMrzScannerTransport | undefined;
  serviceAuthToken?: string | undefined;
  tls?: UsbBridgeTlsOptions | undefined;
  keySequenceStore?: KaleKeySequenceStore | undefined;
  pgDriver?: KalePgDriverLike | undefined;
  pgQuery?: KalePgQueryFn | undefined;
  tenantId?: string | undefined;
  databaseUrl?: string | undefined;
}

export interface StationUsbBridgeDaemonHandle {
  server: http.Server | https.Server;
  port: number;
  url: string;
  wsUrl: string;
  isTls: boolean;
  sessionBinder: StationSessionBinder;
  kaleEncoder: KaleCardEncoder;
  stop(): Promise<void>;
}

function readStationJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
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

function encodeWsTextFrame(text: string): Buffer {
  const payload = Buffer.from(text, 'utf-8');
  if (payload.length < 126) {
    const header = Buffer.from([0x81, payload.length]);
    return Buffer.concat([header, payload]);
  }
  const header = Buffer.alloc(4);
  header.writeUInt8(0x81, 0);
  header.writeUInt8(126, 1);
  header.writeUInt16BE(payload.length, 2);
  return Buffer.concat([header, payload]);
}

function decodeWsClientFrame(buf: Buffer): { opcode: number; payload: Buffer; text: string } | null {
  if (buf.length < 2) {
    return null;
  }
  const opcode = (buf[0] ?? 0) & 0x0f;
  const secondByte = buf[1] ?? 0;
  const isMasked = (secondByte & 0x80) !== 0;
  let payloadLen = secondByte & 0x7f;
  let offset = 2;

  if (payloadLen === 126) {
    if (buf.length < 4) return null;
    payloadLen = buf.readUInt16BE(2);
    offset = 4;
  } else if (payloadLen === 127) {
    if (buf.length < 10) return null;
    payloadLen = Number(buf.readBigUInt64BE(2));
    offset = 10;
  }

  let maskKey: Buffer = Buffer.alloc(0);
  if (isMasked) {
    if (buf.length < offset + 4) return null;
    maskKey = buf.subarray(offset, offset + 4);
    offset += 4;
  }

  if (buf.length < offset + payloadLen) {
    return null;
  }

  const payload = Buffer.from(buf.subarray(offset, offset + payloadLen));
  if (isMasked && maskKey.length === 4) {
    for (let i = 0; i < payload.length; i++) {
      payload[i] = (payload[i] ?? 0) ^ (maskKey[i % 4] ?? 0);
    }
  }

  return {
    opcode,
    payload,
    text: payload.toString('utf-8'),
  };
}

export async function startStationUsbBridgeDaemon(
  options?: StationUsbBridgeDaemonOptions | number,
): Promise<StationUsbBridgeDaemonHandle> {
  const normalizedOptions: StationUsbBridgeDaemonOptions =
    typeof options === 'number' ? { port: options } : (options ?? {});
  const host = normalizedOptions.host ?? '127.0.0.1';
  const requestedPort = normalizedOptions.port ?? 0;

  const tlsOptions = resolveUsbBridgeTlsOptionsFromEnv(normalizedOptions.tls);
  if (!isInsecureDevBypassAllowed() && !tlsOptions) {
    throw new Error(
      'DAEMON_MTLS_REQUIRED: station-usb-bridge requires mTLS / wss:// TLS certificates (PANOPTESH_DAEMON_TLS_KEY_PATH / CERT_PATH / CA_PATH) unless PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT=true in non-production.',
    );
  }

  const serviceAuthToken =
    normalizedOptions.serviceAuthToken ?? process.env['PANOPTESH_HARDWARE_SERVICE_TOKEN'] ?? '';

  const sessionBinder = new StationSessionBinder('FRONT_DESK_WS_01');
  const kaleEncoder = new KaleCardEncoder('USB_HID_KALE_01', {
    masterKeyHex: normalizedOptions.masterKeyHex,
    cardReaderTransport: normalizedOptions.cardReaderTransport,
    keySequenceStore: normalizedOptions.keySequenceStore,
    pgDriver: normalizedOptions.pgDriver,
    pgQuery: normalizedOptions.pgQuery,
    tenantId: normalizedOptions.tenantId,
    databaseUrl: normalizedOptions.databaseUrl,
  });
  const opticalScannerTransport = normalizedOptions.opticalScannerTransport;
  const upgradedSockets = new Set<import('node:stream').Duplex>();

  const broadcastWsEvent = (eventPayload: Record<string, unknown>): void => {
    const frame = encodeWsTextFrame(JSON.stringify(eventPayload));
    for (const sock of upgradedSockets) {
      if (!sock.destroyed) {
        sock.write(frame);
      }
    }
  };

  const requestListener: http.RequestListener = async (req, res) => {
    const method = req.method ?? 'GET';
    const urlPath = (req.url ?? '/').split('?')[0];

    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    if (!isStationServiceCallerAuthorized(req, serviceAuthToken)) {
      res.writeHead(401);
      res.end(
        JSON.stringify({
          ok: false,
          error: 'UNAUTHORIZED_HARDWARE_SERVICE',
          message:
            'Valid x-hardware-service-token, Authorization Bearer, or verified mTLS client certificate is required.',
        }),
      );
      return;
    }

    try {
      if (method === 'GET' && urlPath === '/healthz') {
        const readerAttached = Boolean(normalizedOptions.cardReaderTransport) || Boolean(process.env['PANOPTESH_PCSC_READER_HOST']?.trim());
        res.writeHead(200);
        res.end(
          JSON.stringify({
            status: 'ok',
            stationId: sessionBinder.stationId,
            encoderPort: kaleEncoder.getEncoderPort(),
            sessionState: sessionBinder.getCurrentState(),
            desfireApduReady: readerAttached,
            apduStepCount: 5,
            mtlsEnabled: Boolean(tlsOptions),
          }),
        );
        return;
      }

      if (method === 'POST' && urlPath === '/api/usb/badge-switch') {
        const body = await readStationJsonBody(req);
        const badgeUid = typeof body.badgeUid === 'string' ? body.badgeUid : '';
        const pin = typeof body.pin === 'string' ? body.pin : '';
        const switchRes = await sessionBinder.authenticateFastSwitch(badgeUid, pin);
        res.writeHead(switchRes.success ? 200 : 401);
        res.end(JSON.stringify(switchRes));
        return;
      }

      if (method === 'POST' && urlPath === '/api/usb/wristband-provision') {
        const body = await readStationJsonBody(req);
        const wristbandUid = typeof body.wristbandUid === 'string' ? body.wristbandUid : '';
        const stayId = typeof body.stayId === 'string' ? body.stayId : '';
        const pocketCapTry = typeof body.pocketCapTry === 'string' ? body.pocketCapTry : '250.00';
        const expiresAtIso =
          typeof body.expiresAtIso === 'string'
            ? body.expiresAtIso
            : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        if (!wristbandUid || !stayId) {
          res.writeHead(400);
          res.end(JSON.stringify({ ok: false, error: 'WRISTBAND_UID_AND_STAY_ID_REQUIRED' }));
          return;
        }
        const provisioner = new MifareWristbandProvisioner();
        const signedEscrow = provisioner.signOfflineEscrow(
          wristbandUid,
          stayId,
          Money.from(pocketCapTry, 'TRY'),
          expiresAtIso,
        );
        res.writeHead(200);
        res.end(JSON.stringify({ ok: true, signedEscrow }));
        return;
      }

      if (method === 'POST' && urlPath === '/api/usb/mrz-scan') {
        const body = await readStationJsonBody(req);
        let lines: string[] | null =
          Array.isArray(body.lines) && body.lines.length >= 2
            ? body.lines.map((l) => String(l))
            : null;
        if (!lines && opticalScannerTransport) {
          lines = await opticalScannerTransport.captureMrzLines();
        }
        if (!lines || lines.length < 2) {
          res.writeHead(400);
          res.end(
            JSON.stringify({
              ok: false,
              error: 'HARDWARE_SCANNER_OR_MRZ_INPUT_REQUIRED',
              message:
                'No physical USB-HID optical MRZ scanner attached and request body omitted valid MRZ lines.',
            }),
          );
          return;
        }
        const parsed = MrzDocumentParser.parseMrz(lines);
        const refDate =
          typeof body.referenceDateIso === 'string' && body.referenceDateIso.trim().length > 0
            ? new Date(`${body.referenceDateIso.trim()}T00:00:00Z`)
            : new Date();

        const mrzPayload = {
          success: true,
          documentType: parsed.documentType,
          issuingCountry: parsed.issuingCountry,
          documentNumberMasked: parsed.documentNumberMasked,
          nationality: parsed.nationality,
          birthDateIso: parsed.birthDateIso,
          expiryDateIso: parsed.expiryDateIso,
          sex: parsed.sex,
          surname: parsed.surname,
          givenNames: parsed.givenNames,
          allCheckDigitsValid: parsed.allCheckDigitsValid,
          completedMonths: parsed.completedMonthsAtDate(refDate),
        };
        broadcastWsEvent({
          type: 'MRZ_DOCUMENT_SCANNED',
          stationId: sessionBinder.stationId,
          ...mrzPayload,
        });

        res.writeHead(200);
        res.end(JSON.stringify(mrzPayload));
        return;
      }

      if (method === 'POST' && urlPath === '/api/usb/kale-encode') {
        const body = await readStationJsonBody(req);
        const encodeReq: KaleCardEncodeRequest = {
          encoderStationId:
            typeof body.encoderStationId === 'string' ? body.encoderStationId : 'FO_RECEPTION_DESK_01',
          ...(typeof body.tenantId === 'string' && body.tenantId.trim()
            ? { tenantId: body.tenantId.trim() }
            : {}),
          stayId: typeof body.stayId === 'string' ? body.stayId : `STAY_${Date.now()}`,
          folioWindowId: typeof body.folioWindowId === 'string' ? body.folioWindowId : 'FOLIO_W1',
          buildingBlock: typeof body.buildingBlock === 'string' ? body.buildingBlock : 'RES_BLOCK_A',
          primaryDoorAddr: typeof body.primaryDoorAddr === 'string' ? body.primaryDoorAddr : 'A-101',
          ...(typeof body.cardUidHex === 'string' && body.cardUidHex.trim()
            ? { cardUidHex: body.cardUidHex.trim() }
            : {}),
          lockOffConnectingDoors: Array.isArray(body.lockOffConnectingDoors)
            ? body.lockOffConnectingDoors.map((d) => String(d))
            : [],
          validFromIso:
            typeof body.validFromIso === 'string' ? body.validFromIso : new Date().toISOString(),
          validUntilIso:
            typeof body.validUntilIso === 'string' ? body.validUntilIso : new Date(Date.now() + 3 * 86400000).toISOString(),
          ...(typeof body.keySequenceCounter === 'number' && body.keySequenceCounter > 0
            ? { keySequenceCounter: body.keySequenceCounter }
            : {}),
          overridePreviousGuestKeys:
            typeof body.overridePreviousGuestKeys === 'boolean' ? body.overridePreviousGuestKeys : true,
          doorActivationState:
            body.doorActivationState === 'HELD_UNTIL_ROOM_READY' ? 'HELD_UNTIL_ROOM_READY' : 'ACTIVE',
        };

        const encoded = await kaleEncoder.encodeCard(encodeReq);
        broadcastWsEvent({
          type: 'KALE_KEYCARD_ENCODED',
          stationId: sessionBinder.stationId,
          stayId: encodeReq.stayId,
          primaryDoorAddr: encodeReq.primaryDoorAddr,
          ...encoded,
        });

        res.writeHead(200);
        res.end(
          JSON.stringify({
            success: true,
            ...encoded,
          }),
        );
        return;
      }

      res.writeHead(404);
      res.end(JSON.stringify({ error: 'Not Found' }));
    } catch (err) {
      if (err instanceof CardReaderNotPresentError) {
        const safe = toClientSafeError(err, err.code);
        res.writeHead(err.statusCode);
        res.end(JSON.stringify({ ok: false, error: err.code, message: safe.message }));
        return;
      }
      const safe = toClientSafeError(err, 'STATION_USB_BRIDGE_ERROR');
      if (safe.internal) console.error('[station-usb-bridge]', err);
      res.writeHead(400);
      res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
    }
  };

  const server: http.Server | https.Server = tlsOptions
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

  server.on('upgrade', (req, socket) => {
    if (!isStationServiceCallerAuthorized(req, serviceAuthToken)) {
      socket.write('HTTP/1.1 401 Unauthorized\r\nContent-Type: text/plain\r\n\r\nUNAUTHORIZED_HARDWARE_SERVICE');
      socket.destroy();
      return;
    }

    const upgradeHeader = req.headers.upgrade;
    const wsKey = req.headers['sec-websocket-key'];
    if (!upgradeHeader || upgradeHeader.toLowerCase() !== 'websocket' || typeof wsKey !== 'string') {
      socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
      socket.destroy();
      return;
    }

    const acceptKey = crypto
      .createHash('sha1')
      .update(`${wsKey.trim()}${RFC6455_WS_GUID}`)
      .digest('base64');

    const responseHeaders = [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${acceptKey}`,
      '\r\n',
    ].join('\r\n');

    socket.write(responseHeaders);
    upgradedSockets.add(socket);
    socket.on('close', () => upgradedSockets.delete(socket));
    socket.on('error', () => upgradedSockets.delete(socket));

    socket.on('data', async (chunk: Buffer) => {
      const frame = decodeWsClientFrame(chunk);
      if (!frame) return;

      if (frame.opcode === 0x08) {
        upgradedSockets.delete(socket);
        socket.end();
        return;
      }

      if (frame.opcode === 0x09) {
        const pongPayload = frame.payload.subarray(0, Math.min(frame.payload.length, 125));
        socket.write(Buffer.concat([Buffer.from([0x8a, pongPayload.length]), pongPayload]));
        socket.write(
          encodeWsTextFrame(
            JSON.stringify({
              type: 'PONG',
              stationId: sessionBinder.stationId,
              timestampUtc: new Date().toISOString(),
            }),
          ),
        );
        return;
      }

      if (frame.opcode === 0x01) {
        let parsedCmd: Record<string, unknown> | null = null;
        try {
          parsedCmd = JSON.parse(frame.text) as Record<string, unknown>;
        } catch {
          parsedCmd = null;
        }
        const action =
          typeof parsedCmd?.action === 'string'
            ? parsedCmd.action
            : typeof parsedCmd?.type === 'string'
              ? parsedCmd.type
              : frame.text.trim();
        if (action === 'ENCODE_KEYCARD') {
          try {
            const tenantIdFromCmd =
              typeof parsedCmd?.tenantId === 'string' && parsedCmd.tenantId.trim()
                ? parsedCmd.tenantId.trim()
                : undefined;
            const explicitSeq =
              typeof parsedCmd?.keySequenceCounter === 'number' &&
              Number.isFinite(parsedCmd.keySequenceCounter) &&
              parsedCmd.keySequenceCounter > 0
                ? Math.trunc(parsedCmd.keySequenceCounter)
                : undefined;
            const encoded = await kaleEncoder.encodeCard({
              ...(tenantIdFromCmd ? { tenantId: tenantIdFromCmd } : {}),
              encoderStationId: 'FO_RECEPTION_DESK_01',
              stayId:
                typeof parsedCmd?.stayId === 'string' ? parsedCmd.stayId : `STAY_WS_${Date.now()}`,
              folioWindowId: 'FOLIO_W1',
              buildingBlock:
                typeof parsedCmd?.buildingBlock === 'string' ? parsedCmd.buildingBlock : 'RES_BLOCK_A',
              primaryDoorAddr:
                typeof parsedCmd?.primaryDoorAddr === 'string' ? parsedCmd.primaryDoorAddr : 'A-101',
              ...(typeof parsedCmd?.cardUidHex === 'string' && parsedCmd.cardUidHex.trim()
                ? { cardUidHex: parsedCmd.cardUidHex.trim() }
                : {}),
              lockOffConnectingDoors: Array.isArray(parsedCmd?.lockOffConnectingDoors)
                ? parsedCmd.lockOffConnectingDoors.map((d) => String(d))
                : [],
              validFromIso: new Date().toISOString(),
              validUntilIso: new Date(Date.now() + 3 * 86400000).toISOString(),
              ...(explicitSeq !== undefined ? { keySequenceCounter: explicitSeq } : {}),
              overridePreviousGuestKeys: true,
              doorActivationState: 'ACTIVE',
            });
            socket.write(
              encodeWsTextFrame(
                JSON.stringify({
                  type: 'KALE_KEYCARD_ENCODED',
                  stationId: sessionBinder.stationId,
                  ...encoded,
                }),
              ),
            );
          } catch (err) {
            const safe = toClientSafeError(
              err,
              err instanceof CardReaderNotPresentError ? err.code : 'ENCODE_FAILED',
            );
            if (safe.internal) console.error('[station-usb-bridge:ws:ENCODE_KEYCARD]', err);
            socket.write(
              encodeWsTextFrame(
                JSON.stringify({
                  type: 'ENCODE_ERROR',
                  error: safe.code,
                  message: safe.message,
                }),
              ),
            );
          }
          return;
        }

        socket.write(
          encodeWsTextFrame(
            JSON.stringify({
              type: 'PONG',
              stationId: sessionBinder.stationId,
              echo: parsedCmd ?? frame.text,
              timestampUtc: new Date().toISOString(),
            }),
          ),
        );
      }
    });

    const greeting = JSON.stringify({
      type: 'STATION_USB_BRIDGE_READY',
      stationId: sessionBinder.stationId,
      encoderPort: kaleEncoder.getEncoderPort(),
    });
    socket.write(encodeWsTextFrame(greeting));
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(requestedPort, host, () => resolve());
  });

  const addr = server.address();
  const port = typeof addr === 'object' && addr !== null ? addr.port : requestedPort;
  const httpScheme = tlsOptions ? 'https' : 'http';
  const wsScheme = tlsOptions ? 'wss' : 'ws';
  const url = `${httpScheme}://${host}:${port}`;
  const wsUrl = `${wsScheme}://${host}:${port}`;

  return {
    server,
    port,
    url,
    wsUrl,
    isTls: Boolean(tlsOptions),
    sessionBinder,
    kaleEncoder,
    stop: async () => {
      for (const s of upgradedSockets) {
        s.destroy();
      }
      upgradedSockets.clear();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}
