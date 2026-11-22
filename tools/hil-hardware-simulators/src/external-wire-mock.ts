/**
 * Non-Production Test & Simulator External Wire Helpers (@panoptesh/hil-hardware-simulators)
 *
 * Strictly for test harnesses and Hardware-in-the-Loop (HIL) simulation.
 * Production code MUST NEVER import from @panoptesh/hil-hardware-simulators.
 */

import crypto from 'node:crypto';
import http from 'node:http';
import type { MockLogoRestServer } from './index.js';

function encodeDerLength(len: number): Buffer {
  if (len < 128) return Buffer.from([len]);
  if (len < 256) return Buffer.from([0x81, len]);
  return Buffer.from([0x82, (len >> 8) & 0xff, len & 0xff]);
}

function wrapDerTag(tag: number, body: Buffer): Buffer {
  return Buffer.concat([Buffer.from([tag]), encodeDerLength(body.length), body]);
}

function wrapDerSequence(body: Buffer): Buffer {
  return wrapDerTag(0x30, body);
}

function wrapDerSet(body: Buffer): Buffer {
  return wrapDerTag(0x31, body);
}

function wrapDerOctetString(body: Buffer): Buffer {
  return wrapDerTag(0x04, body);
}

function wrapDerExplicitContext0(body: Buffer): Buffer {
  return wrapDerTag(0xa0, body);
}

function readDerElementAt(
  buf: Buffer,
  offset: number,
): { readonly tag: number; readonly headerLen: number; readonly contentLen: number; readonly totalLen: number } | null {
  if (offset >= buf.length || offset + 1 >= buf.length) return null;
  const tag = buf[offset]!;
  const firstLenByte = buf[offset + 1]!;
  if ((firstLenByte & 0x80) === 0) {
    const contentLen = firstLenByte;
    const headerLen = 2;
    const totalLen = headerLen + contentLen;
    return offset + totalLen <= buf.length ? { tag, headerLen, contentLen, totalLen } : null;
  }
  const numBytes = firstLenByte & 0x7f;
  if (numBytes === 0 || numBytes > 4 || offset + 2 + numBytes > buf.length) return null;
  let contentLen = 0;
  for (let i = 0; i < numBytes; i += 1) {
    contentLen = (contentLen << 8) | buf[offset + 2 + i]!;
  }
  const headerLen = 2 + numBytes;
  const totalLen = headerLen + contentLen;
  return offset + totalLen <= buf.length ? { tag, headerLen, contentLen, totalLen } : null;
}

const OID_SHA256_BYTES = Buffer.from([0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x01]);
const OID_SHA256_WITH_RSA_BYTES = Buffer.from([
  0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x0b,
]);
const OID_CMS_SIGNED_DATA_BYTES = Buffer.from([
  0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x07, 0x02,
]);
const OID_TST_INFO_BYTES = Buffer.from([
  0x06, 0x0b, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x09, 0x10, 0x01, 0x04,
]);
const OID_TSA_POLICY_BYTES = Buffer.from([0x06, 0x05, 0x2b, 0x06, 0x01, 0x04, 0x01]);

export interface SimulatorRsaX509Material {
  readonly privateKeyPem: string;
  readonly publicKeyPem: string;
  readonly x509CertDer: Buffer;
  readonly x509CertBase64: string;
  readonly x509CertPem: string;
  readonly subjectCn: string;
}

/**
 * Generates an ephemeral runtime RSA-2048 keypair and self-signed X.509 v3 certificate
 * for automated tests and HIL simulators. Zero static private keys live in source.
 */
export function generateSimulatorRsa2048AndX509Material(
  subjectCn = 'Panoptesh HIL Simulator Authority',
): SimulatorRsaX509Material {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  const spkiDer = crypto.createPublicKey(publicKey).export({ type: 'spki', format: 'der' });
  const sha256WithRsaAlgId = wrapDerSequence(
    Buffer.concat([OID_SHA256_WITH_RSA_BYTES, Buffer.from([0x05, 0x00])]),
  );

  const rdnCountry = wrapDerSet(
    wrapDerSequence(
      Buffer.concat([Buffer.from([0x06, 0x03, 0x55, 0x04, 0x06]), wrapDerTag(0x13, Buffer.from('TR', 'ascii'))]),
    ),
  );
  const rdnOrg = wrapDerSet(
    wrapDerSequence(
      Buffer.concat([
        Buffer.from([0x06, 0x03, 0x55, 0x04, 0x0a]),
        wrapDerTag(0x0c, Buffer.from('Panoptesh Test Simulator Trust', 'utf8')),
      ]),
    ),
  );
  const rdnCommonName = wrapDerSet(
    wrapDerSequence(
      Buffer.concat([
        Buffer.from([0x06, 0x03, 0x55, 0x04, 0x03]),
        wrapDerTag(0x0c, Buffer.from(subjectCn, 'utf8')),
      ]),
    ),
  );
  const distinguishedName = wrapDerSequence(Buffer.concat([rdnCountry, rdnOrg, rdnCommonName]));

  const versionExplicit = Buffer.from([0xa0, 0x03, 0x02, 0x01, 0x02]);
  const serialBytes = crypto.randomBytes(8);
  serialBytes[0] = serialBytes[0]! & 0x7f;
  if (serialBytes[0] === 0) serialBytes[0] = 0x01;
  const serialNumber = wrapDerTag(0x02, serialBytes);
  const validity = wrapDerSequence(
    Buffer.concat([
      wrapDerTag(0x17, Buffer.from('250101000000Z', 'ascii')),
      wrapDerTag(0x17, Buffer.from('350101000000Z', 'ascii')),
    ]),
  );

  const tbsCertificate = wrapDerSequence(
    Buffer.concat([
      versionExplicit,
      serialNumber,
      sha256WithRsaAlgId,
      distinguishedName,
      validity,
      distinguishedName,
      spkiDer,
    ]),
  );

  const certSignature = crypto.sign('sha256', tbsCertificate, privateKey);
  const bitStringSignature = wrapDerTag(0x03, Buffer.concat([Buffer.from([0x00]), certSignature]));
  const fullCertDer = wrapDerSequence(
    Buffer.concat([tbsCertificate, sha256WithRsaAlgId, bitStringSignature]),
  );

  const b64 = fullCertDer.toString('base64');
  const wrappedB64 = b64.match(/.{1,64}/g)?.join('\n') ?? b64;
  const x509CertPem = `-----BEGIN CERTIFICATE-----\n${wrappedB64}\n-----END CERTIFICATE-----`;

  return {
    privateKeyPem: privateKey,
    publicKeyPem: publicKey,
    x509CertDer: fullCertDer,
    x509CertBase64: b64,
    x509CertPem,
    subjectCn,
  };
}

let cachedSimulatorTsaMaterial: SimulatorRsaX509Material | undefined;

export function getSimulatorTsaAuthorityMaterial(): SimulatorRsaX509Material {
  if (!cachedSimulatorTsaMaterial) {
    cachedSimulatorTsaMaterial = generateSimulatorRsa2048AndX509Material(
      'Panoptesh Test Simulator TSA',
    );
  }
  return cachedSimulatorTsaMaterial;
}

/**
 * Extracts the 32-byte SHA-256 hashedMessage from an RFC 3161 TimeStampReq DER buffer.
 */
export function extractSha256DigestFromTimeStampReqDerSim(tsqDer: Buffer): Buffer | null {
  try {
    const outer = readDerElementAt(tsqDer, 0);
    if (!outer || outer.tag !== 0x30 || outer.totalLen !== tsqDer.length) return null;
    let cursor = outer.headerLen;
    const versionEl = readDerElementAt(tsqDer, cursor);
    if (!versionEl || versionEl.tag !== 0x02) return null;
    cursor += versionEl.totalLen;
    const msgImprintEl = readDerElementAt(tsqDer, cursor);
    if (!msgImprintEl || msgImprintEl.tag !== 0x30) return null;
    let miCursor = cursor + msgImprintEl.headerLen;
    const algEl = readDerElementAt(tsqDer, miCursor);
    if (!algEl || algEl.tag !== 0x30) return null;
    miCursor += algEl.totalLen;
    const hashOctetEl = readDerElementAt(tsqDer, miCursor);
    if (!hashOctetEl || hashOctetEl.tag !== 0x04 || hashOctetEl.contentLen !== 32) return null;
    return tsqDer.subarray(miCursor + hashOctetEl.headerLen, miCursor + hashOctetEl.totalLen);
  } catch {
    return null;
  }
}

/**
 * Test/Simulator RFC 3161 TimeStampResp CMS SignedData DER builder with embedded X.509 signer cert.
 */
export function buildRfc3161TimeStampRespCmsDer(params: {
  readonly sha256HashHex: string;
  readonly genTime?: Date | undefined;
  readonly serialBytes?: Buffer | undefined;
  readonly signingMaterial?: SimulatorRsaX509Material | undefined;
  readonly signerCn?: string | undefined;
}): Buffer {
  const mat = params.signingMaterial ?? getSimulatorTsaAuthorityMaterial();
  const cleanedHex = params.sha256HashHex.trim();
  const digestBuffer = /^[0-9a-fA-F]{64}$/.test(cleanedHex)
    ? Buffer.from(cleanedHex, 'hex')
    : crypto.createHash('sha256').update(cleanedHex, 'utf8').digest();

  const sha256AlgIdDer = wrapDerSequence(Buffer.concat([OID_SHA256_BYTES, Buffer.from([0x05, 0x00])]));
  const sha256WithRsaAlgIdDer = wrapDerSequence(
    Buffer.concat([OID_SHA256_WITH_RSA_BYTES, Buffer.from([0x05, 0x00])]),
  );
  const messageImprintDer = wrapDerSequence(
    Buffer.concat([sha256AlgIdDer, wrapDerOctetString(digestBuffer)]),
  );

  const rawSerial =
    params.serialBytes && params.serialBytes.length > 0
      ? params.serialBytes
      : digestBuffer.subarray(0, 8);
  const serialPositive =
    (rawSerial[0]! & 0x80) !== 0 ? Buffer.concat([Buffer.from([0x00]), rawSerial]) : rawSerial;
  const serialDer = wrapDerTag(0x02, serialPositive);

  const genDate = params.genTime ?? new Date();
  const genTimeStr =
    genDate.getUTCFullYear().toString().padStart(4, '0') +
    String(genDate.getUTCMonth() + 1).padStart(2, '0') +
    String(genDate.getUTCDate()).padStart(2, '0') +
    String(genDate.getUTCHours()).padStart(2, '0') +
    String(genDate.getUTCMinutes()).padStart(2, '0') +
    String(genDate.getUTCSeconds()).padStart(2, '0') +
    'Z';
  const genTimeDer = wrapDerTag(0x18, Buffer.from(genTimeStr, 'ascii'));

  const tstInfoDer = wrapDerSequence(
    Buffer.concat([
      Buffer.from([0x02, 0x01, 0x01]),
      OID_TSA_POLICY_BYTES,
      messageImprintDer,
      serialDer,
      genTimeDer,
    ]),
  );

  const rsaSignature = crypto.sign('sha256', tstInfoDer, mat.privateKeyPem);

  const encapContentInfoDer = wrapDerSequence(
    Buffer.concat([OID_TST_INFO_BYTES, wrapDerExplicitContext0(wrapDerOctetString(tstInfoDer))]),
  );

  const issuerNameDer = wrapDerSequence(
    wrapDerSet(
      wrapDerSequence(
        Buffer.concat([
          Buffer.from([0x06, 0x03, 0x55, 0x04, 0x03]),
          wrapDerTag(0x0c, Buffer.from(params.signerCn ?? mat.subjectCn, 'utf8')),
        ]),
      ),
    ),
  );
  const issuerAndSerialDer = wrapDerSequence(Buffer.concat([issuerNameDer, serialDer]));

  const signerInfoDer = wrapDerSequence(
    Buffer.concat([
      Buffer.from([0x02, 0x01, 0x01]),
      issuerAndSerialDer,
      sha256AlgIdDer,
      sha256WithRsaAlgIdDer,
      wrapDerOctetString(rsaSignature),
    ]),
  );

  const certificatesSetImplicit0 = wrapDerTag(0xa0, mat.x509CertDer);

  const signedDataDer = wrapDerSequence(
    Buffer.concat([
      Buffer.from([0x02, 0x01, 0x03]),
      wrapDerSet(sha256AlgIdDer),
      encapContentInfoDer,
      certificatesSetImplicit0,
      wrapDerSet(signerInfoDer),
    ]),
  );

  const contentInfoDer = wrapDerSequence(
    Buffer.concat([OID_CMS_SIGNED_DATA_BYTES, wrapDerExplicitContext0(signedDataDer)]),
  );

  const statusGrantedDer = Buffer.from([0x30, 0x03, 0x02, 0x01, 0x00]);
  return wrapDerSequence(Buffer.concat([statusGrantedDer, contentInfoDer]));
}

export interface MockLogoApiClientAdapter {
  getVoucherByDocNumber(docNumber: string): Promise<{
    logicalRef: number;
    docNumber: string;
    status: 'CREATED' | 'FOUND_EXISTING' | 'ERROR';
  } | null>;
  postVoucher(
    endpoint: string,
    payload: Record<string, unknown>,
  ): Promise<{
    logicalRef: number;
    docNumber: string;
    status: 'CREATED' | 'FOUND_EXISTING' | 'ERROR';
  }>;
}

/**
 * Wraps MockLogoRestServer in a LogoApiClient-compatible async interface for tests/simulators.
 */
export function createSimulatorLogoApiClient(server: MockLogoRestServer): MockLogoApiClientAdapter {
  return {
    async getVoucherByDocNumber(docNumber: string) {
      const q = server.queryGlVouchers({ docNumber });
      const first = q.data?.[0];
      if (first && first.logicalRef > 0) {
        return {
          logicalRef: first.logicalRef,
          docNumber: first.docNumber,
          status: 'FOUND_EXISTING',
        };
      }
      const salesQ = server.querySalesInvoices({ docTrackNr: docNumber });
      const salesFirst = salesQ.data?.[0];
      if (salesFirst && salesFirst.logicalRef > 0) {
        return {
          logicalRef: salesFirst.logicalRef,
          docNumber: salesFirst.docNumber,
          status: 'FOUND_EXISTING',
        };
      }
      const purchaseQ = server.queryPurchaseInvoices({ docNumber });
      const purchaseFirst = purchaseQ.data?.[0];
      if (purchaseFirst && purchaseFirst.logicalRef > 0) {
        return {
          logicalRef: purchaseFirst.logicalRef,
          docNumber: purchaseFirst.docNumber,
          status: 'FOUND_EXISTING',
        };
      }
      return null;
    },
    async postVoucher(endpoint: string, payload: Record<string, unknown>) {
      if (endpoint.includes('salesInvoices')) {
        const res = server.postSalesInvoice(payload as never);
        if (!res.success) throw new Error(res.errorMessage ?? res.errorCode ?? `HTTP ${res.status}`);
        return {
          logicalRef: res.logicalRef ?? 0,
          docNumber: res.docTrackNr ?? String(payload['DOC_NUMBER'] ?? ''),
          status: 'CREATED',
        };
      }
      if (endpoint.includes('purchaseInvoices')) {
        const res = server.postPurchaseInvoice(payload as never);
        if (!res.success) throw new Error(res.errorMessage ?? res.errorCode ?? `HTTP ${res.status}`);
        return {
          logicalRef: res.logicalRef ?? 0,
          docNumber: res.docNumber ?? String(payload['DOC_NUMBER'] ?? ''),
          status: 'CREATED',
        };
      }
      const res = server.postGlVoucher(payload as never);
      if (!res.success) throw new Error(res.errorMessage ?? res.errorCode ?? `HTTP ${res.status}`);
      return {
        logicalRef: res.logicalRef ?? 0,
        docNumber: res.docNumber ?? String(payload['DOC_NUMBER'] ?? ''),
        status: 'CREATED',
      };
    },
  };
}

export interface ExternalWireClusterEndpoints {
  readonly baseUrl: string;
  readonly kbsEgmUrl: string;
  readonly kbsJandarmaUrl: string;
  readonly gibIntegratorUrl: string;
  readonly logoRestBaseUrl: string;
  readonly otaSanTsgUrl: string;
  readonly bookingOtaUrl: string;
  readonly expediaEqcUrl: string;
  readonly uetdsSoapUrl: string;
  readonly iysBaseUrl: string;
  readonly tsaEndpointUrl: string;
  readonly tsaAuthorityCertPem: string;
  readonly tsaAuthorityPublicKeyPem: string;
  readonly maliMuhurTestPrivateKeyPem: string;
  readonly maliMuhurTestPublicKeyPem: string;
}

/**
 * Standalone non-production HTTP/SOAP/XML external wire test server for automated test suites.
 * Never loaded inside @panoptesh/edge-api-server production source.
 */
export class MockExternalWireClusterServer {
  private server: http.Server | undefined;
  private boundBaseUrl: string | undefined;
  private logoLogicalRefSeq = 410500;
  public readonly tsaMaterial: SimulatorRsaX509Material = getSimulatorTsaAuthorityMaterial();
  public readonly maliMuhurMaterial: SimulatorRsaX509Material = generateSimulatorRsa2048AndX509Material(
    'Panoptesh Test Simulator Mali Muhur',
  );
  public readonly recordedRequests: Array<{ method: string; path: string }> = [];

  public get endpoints(): ExternalWireClusterEndpoints {
    if (!this.boundBaseUrl) {
      throw new Error('MockExternalWireClusterServer is not started');
    }
    const base = this.boundBaseUrl;
    return {
      baseUrl: base,
      kbsEgmUrl: `${base}/sim-external/kbs-egm`,
      kbsJandarmaUrl: `${base}/sim-external/kbs-jandarma`,
      gibIntegratorUrl: `${base}/sim-external/gib-ubl`,
      logoRestBaseUrl: `${base}/sim-external/logo-rest`,
      otaSanTsgUrl: `${base}/sim-external/santsg`,
      bookingOtaUrl: `${base}/sim-external/booking`,
      expediaEqcUrl: `${base}/sim-external/expedia`,
      uetdsSoapUrl: `${base}/sim-external/uetds`,
      iysBaseUrl: `${base}/sim-external/iys`,
      tsaEndpointUrl: `${base}/sim-external/tsa`,
      tsaAuthorityCertPem: this.tsaMaterial.x509CertPem,
      tsaAuthorityPublicKeyPem: this.tsaMaterial.publicKeyPem,
      maliMuhurTestPrivateKeyPem: this.maliMuhurMaterial.privateKeyPem,
      maliMuhurTestPublicKeyPem: this.maliMuhurMaterial.publicKeyPem,
    };
  }

  public applyEnvOverrides(): Record<string, string | undefined> {
    const ep = this.endpoints;
    const overrides: Record<string, string> = {
      PANOPTESH_KBS_WAN_ENDPOINT: ep.kbsEgmUrl,
      PANOPTESH_KBS_4G_ENDPOINT: ep.kbsJandarmaUrl,
      PANOPTESH_KBS_FACILITY_CODE: '14001',
      PANOPTESH_KBS_OPERATOR_TCKN: '10000000146',
      PANOPTESH_KBS_OPERATOR_PASSWORD: 'SIM_KBS_TEST_PASSWORD',
      PANOPTESH_GIB_INTEGRATOR_URL: ep.gibIntegratorUrl,
      PANOPTESH_GIB_BEARER_TOKEN: 'SIM_GIB_TEST_TOKEN',
      PANOPTESH_LOGO_REST_BASE_URL: ep.logoRestBaseUrl,
      PANOPTESH_LOGO_USERNAME: 'SIM_LOGO_USER',
      PANOPTESH_LOGO_PASSWORD: 'SIM_LOGO_PASSWORD',
      PANOPTESH_LOGO_FIRM_NR: '001',
      PANOPTESH_OTA_SANTSG_URL: ep.otaSanTsgUrl,
      PANOPTESH_OTA_SANTSG_TOKEN: 'SIM_SANTSG_TEST_TOKEN',
      PANOPTESH_UETDS_SOAP_URL: ep.uetdsSoapUrl,
      PANOPTESH_IYS_BASE_URL: ep.iysBaseUrl,
      PANOPTESH_IYS_BEARER_TOKEN: 'SIM_IYS_TEST_TOKEN',
      PANOPTESH_KAMUSM_TSA_URL: ep.tsaEndpointUrl,
      PANOPTESH_KAMUSM_TSA_ROOT_CERT_PEM: ep.tsaAuthorityCertPem,
      PANOPTESH_MALI_MUHUR_PRIVATE_KEY_PEM: ep.maliMuhurTestPrivateKeyPem,
      PANOPTESH_MALI_MUHUR_PUBLIC_KEY_PEM: ep.maliMuhurTestPublicKeyPem,
    };
    const prev: Record<string, string | undefined> = {};
    for (const [k, v] of Object.entries(overrides)) {
      prev[k] = process.env[k];
      process.env[k] = v;
    }
    return prev;
  }

  public static restoreEnvOverrides(prev: Record<string, string | undefined>): void {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }

  async start(port = 0, host = '127.0.0.1'): Promise<ExternalWireClusterEndpoints> {
    if (this.boundBaseUrl) {
      return this.endpoints;
    }

    const srv = http.createServer(async (nodeReq, nodeRes) => {
      const reqChunks: Buffer[] = [];
      for await (const chunk of nodeReq) {
        reqChunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
      }
      const rawBuf = Buffer.concat(reqChunks);
      const reqPath = (nodeReq.url ?? '/').split('?')[0] ?? '/';
      const method = (nodeReq.method ?? 'GET').toUpperCase();
      this.recordedRequests.push({ method, path: reqPath });

      let parsedBody: unknown = rawBuf.toString('utf8');
      const ct = String(nodeReq.headers['content-type'] ?? '').toLowerCase();
      if (ct.includes('application/json') && rawBuf.length > 0) {
        try {
          parsedBody = JSON.parse(rawBuf.toString('utf8'));
        } catch {
          parsedBody = {};
        }
      }

      const routeRes = this.handleRoute(reqPath, method, parsedBody, rawBuf);
      nodeRes.writeHead(routeRes.status, routeRes.headers);
      if (routeRes.rawBuffer) {
        nodeRes.end(routeRes.rawBuffer);
      } else if (typeof routeRes.body === 'string') {
        nodeRes.end(routeRes.body);
      } else {
        nodeRes.end(JSON.stringify(routeRes.body));
      }
    });

    await new Promise<void>((resolve, reject) => {
      srv.once('error', reject);
      srv.listen(port, host, () => {
        srv.unref();
        const addr = srv.address();
        if (addr && typeof addr === 'object') {
          this.server = srv;
          this.boundBaseUrl = `http://${host}:${addr.port}`;
          resolve();
        } else {
          reject(new Error('Failed to bind MockExternalWireClusterServer'));
        }
      });
    });

    return this.endpoints;
  }

  async close(): Promise<void> {
    if (this.server) {
      const s = this.server;
      this.server = undefined;
      this.boundBaseUrl = undefined;
      await new Promise<void>((resolve) => s.close(() => resolve()));
    }
  }

  private handleRoute(
    reqPath: string,
    method: string,
    bodyRaw: unknown,
    rawBuf: Buffer,
  ): {
    status: number;
    headers: Record<string, string>;
    body?: unknown;
    rawBuffer?: Buffer;
  } {
    const cleanRoute = reqPath.replace(/^\/+/, '').replace(/^sim-external\//, '');

    if (cleanRoute === 'tsa' || cleanRoute.startsWith('tsa/')) {
      const extractedDigest = extractSha256DigestFromTimeStampReqDerSim(rawBuf);
      const sha256HashHex = extractedDigest
        ? extractedDigest.toString('hex')
        : crypto.createHash('sha256').update(rawBuf).digest('hex');
      const cmsRespDer = buildRfc3161TimeStampRespCmsDer({
        sha256HashHex,
        signingMaterial: this.tsaMaterial,
      });
      return {
        status: 200,
        headers: { 'content-type': 'application/timestamp-reply' },
        rawBuffer: cmsRespDer,
      };
    }

    if (cleanRoute.startsWith('kbs-egm')) {
      return {
        status: 200,
        headers: { 'content-type': 'application/soap+xml; charset=utf-8' },
        body: '<?xml version="1.0" encoding="UTF-8"?><soap12:Envelope xmlns:soap12="http://www.w3.org/2003/05/soap-envelope"><soap12:Body><MusteriBildirimResponse><SonucKodu>200</SonucKodu><Mesaj>BASARILI</Mesaj></MusteriBildirimResponse></soap12:Body></soap12:Envelope>',
      };
    }

    if (cleanRoute.startsWith('kbs-jandarma')) {
      return {
        status: 200,
        headers: { 'content-type': 'application/soap+xml; charset=utf-8' },
        body: '<?xml version="1.0" encoding="UTF-8"?><soap12:Envelope xmlns:soap12="http://www.w3.org/2003/05/soap-envelope"><soap12:Body><KonaklamaBildirimResponse><SonucKodu>200</SonucKodu><Mesaj>BASARILI</Mesaj></KonaklamaBildirimResponse></soap12:Body></soap12:Envelope>',
      };
    }

    if (cleanRoute.includes('gib-ubl') && cleanRoute.includes('ubl/send')) {
      return {
        status: 200,
        headers: { 'content-type': 'application/json' },
        body: {
          statusCode: 'GIB_1200_ZARF_ISLENDI',
          integratorAckId: `ACK-GIB-SIM-${Date.now()}`,
        },
      };
    }

    if (cleanRoute.includes('gib-ubl') && cleanRoute.includes('MukellefListesi')) {
      return {
        status: 200,
        headers: { 'content-type': 'application/json' },
        body: {
          isEFaturaRegistered: true,
          documentProfile: 'TICARIFATURA',
          defaultMailboxAlias: 'urn:mail:defaultpk@9990001111.gib.gov.tr',
        },
      };
    }

    if (cleanRoute.includes('logo-rest') && cleanRoute.includes('/api/v1/token')) {
      return {
        status: 200,
        headers: { 'content-type': 'application/json' },
        body: {
          access_token: `LOGO_SIM_TOKEN_${crypto.randomBytes(6).toString('hex')}`,
          token_type: 'bearer',
          expires_in: 3600,
        },
      };
    }

    if (cleanRoute.includes('logo-rest') && cleanRoute.includes('/api/v1/glVouchers')) {
      if (method === 'GET') {
        return {
          status: 200,
          headers: { 'content-type': 'application/json' },
          body: { items: [] },
        };
      }
      this.logoLogicalRefSeq += 1;
      return {
        status: 200,
        headers: { 'content-type': 'application/json' },
        body: {
          INTERNAL_REFERENCE: this.logoLogicalRefSeq,
          LOGICALREF: this.logoLogicalRefSeq,
          status: 'CREATED',
        },
      };
    }

    if (cleanRoute.includes('logo-rest') && cleanRoute.includes('/api/v1/purchaseInvoices')) {
      const payload =
        bodyRaw && typeof bodyRaw === 'object' ? (bodyRaw as Record<string, unknown>) : {};
      const txs = (payload['TRANSACTIONS'] as Record<string, unknown> | undefined)?.['items'];
      const firstItem = Array.isArray(txs) ? (txs[0] as Record<string, unknown> | undefined) : undefined;
      if (firstItem && firstItem['CANDEDUCT'] !== 1 && firstItem['CAN_DEDUCT'] !== 1) {
        return {
          status: 400,
          headers: { 'content-type': 'application/json' },
          body: { error: 'INVALID_KDV2_DEDUCTION', message: 'CANDEDUCT=1 is required.' },
        };
      }
      this.logoLogicalRefSeq += 1;
      return {
        status: 200,
        headers: { 'content-type': 'application/json' },
        body: {
          INTERNAL_REFERENCE: this.logoLogicalRefSeq,
          LOGICALREF: this.logoLogicalRefSeq,
          status: 'CREATED',
        },
      };
    }

    if (cleanRoute.includes('santsg') && cleanRoute.includes('allotment/sync')) {
      return {
        status: 200,
        headers: { 'content-type': 'application/json' },
        body: {
          syncId: `SANTSG-SIM-SYNC-${Date.now()}`,
          status: 'SYNCED',
        },
      };
    }

    if (cleanRoute.includes('santsg') && cleanRoute.includes('avail')) {
      return {
        status: 200,
        headers: { 'content-type': 'application/xml; charset=utf-8' },
        body: '<?xml version="1.0" encoding="UTF-8"?><OTA_HotelAvailNotifRS Version="1.006"><Success/></OTA_HotelAvailNotifRS>',
      };
    }

    if (cleanRoute.startsWith('booking')) {
      if (method === 'GET' && cleanRoute.includes('reservations')) {
        return {
          status: 200,
          headers: { 'content-type': 'application/xml; charset=utf-8' },
          body: '<?xml version="1.0" encoding="UTF-8"?><reservations/>',
        };
      }
      return {
        status: 200,
        headers: { 'content-type': 'application/xml; charset=utf-8' },
        body: '<?xml version="1.0" encoding="UTF-8"?><ok/>',
      };
    }

    if (cleanRoute.startsWith('expedia')) {
      if (method === 'GET' && cleanRoute.includes('reservations')) {
        return {
          status: 200,
          headers: { 'content-type': 'application/json' },
          body: { reservations: [] },
        };
      }
      return {
        status: 200,
        headers: { 'content-type': 'application/json' },
        body: { status: 'OK' },
      };
    }

    if (cleanRoute.startsWith('uetds')) {
      return {
        status: 200,
        headers: { 'content-type': 'text/xml; charset=utf-8' },
        body: '<?xml version="1.0" encoding="UTF-8"?><soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"><soapenv:Body><uetdsSeferEkleSonuc><sonucKodu>0</sonucKodu><uetdsSeferReferansNo>UETDS-SIM-REF-2026</uetdsSeferReferansNo></uetdsSeferEkleSonuc></soapenv:Body></soapenv:Envelope>',
      };
    }

    if (cleanRoute.startsWith('iys')) {
      return {
        status: 200,
        headers: { 'content-type': 'application/json' },
        body: {
          transactionId: `IYS-SIM-TX-${Date.now()}`,
          status: 'ONAY',
        },
      };
    }

    return {
      status: 404,
      headers: { 'content-type': 'application/json' },
      body: { error: 'SIM_EXTERNAL_ROUTE_NOT_FOUND', route: cleanRoute },
    };
  }
}
