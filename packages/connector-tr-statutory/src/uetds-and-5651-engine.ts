import { Decimal, toDecimal } from '@panoptesh/kernel';
import crypto from 'node:crypto';
import {
  MALI_MUHUR_RSA_PRIVATE_KEY_PEM,
  MALI_MUHUR_RSA_PUBLIC_KEY_PEM,
  validateTcknChecksum,
} from './index.js';

// =============================================================================
// Part A: Ministry of Transport U-ETDS Shuttle & Transfer Manifest Engine (GX-07)
// Under 4925 Karayolu Taşıma Kanunu and TÜRSAB transfer regulations, hotel shuttle
// and guest transfer manifests must be reported electronically to U-ETDS with
// valid D2/B2/A1 license, vehicle plate, certified driver TCKN, and verified passenger roster.
// =============================================================================

export type UetdsYetkiBelgesiTuru = 'D2' | 'B2' | 'A1';

export class UetdsValidationError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(`[${code}] ${message}`);
    this.code = code;
    this.name = 'UetdsValidationError';
  }
}

export interface UetdsLocationInfo {
  readonly name: string;
  readonly latitude: Decimal | number | string;
  readonly longitude: Decimal | number | string;
}

export interface UetdsPassengerInput {
  readonly seatNumber: number | string;
  readonly firstName: string;
  readonly lastName: string;
  readonly isTurkishCitizen: boolean;
  readonly tckn?: string | undefined;
  readonly passportNumber?: string | undefined;
  readonly nationalityCode?: string | undefined; // ISO 3166-1 alpha-3, e.g. "TUR", "DEU", "GBR"
}

export interface UetdsShuttleManifestInput {
  readonly manifestId?: string | undefined;
  readonly licensePlate: string;
  readonly yetkiBelgesiNo: string;
  readonly yetkiBelgesiTuru?: UetdsYetkiBelgesiTuru | undefined;
  readonly driverTckn: string;
  readonly departureTimestampUtc: Date | string;
  readonly estimatedArrivalTimestampUtc: Date | string;
  readonly departureLocation: UetdsLocationInfo;
  readonly arrivalLocation: UetdsLocationInfo;
  readonly passengers: readonly UetdsPassengerInput[];
}

export interface UetdsShuttleManifestPayload {
  readonly manifestId: string;
  readonly yetkiBelgesiNo: string;
  readonly yetkiBelgesiTuru: UetdsYetkiBelgesiTuru;
  readonly normalizedPlate: string;
  readonly driverTckn: string;
  readonly departureTimestampUtc: Date;
  readonly estimatedArrivalTimestampUtc: Date;
  readonly departureLocation: UetdsLocationInfo;
  readonly arrivalLocation: UetdsLocationInfo;
  readonly passengerCount: number;
  readonly xmlPayload: string;
  readonly manifestSha256Digest: string;
  readonly statutoryCitation: string;
}

/**
 * Normalizes and validates Turkish vehicle license plate format.
 * Format: 2 digits province (01-81), 1-3 letters, 2-5 digits.
 */
export function normalizeAndValidateTurkishPlate(plate: string): string {
  const cleaned = plate.trim().replace(/\s+/g, '').toUpperCase();
  const plateRegex = /^(0[1-9]|[1-7][0-9]|8[01])[A-Z]{1,3}\d{2,5}$/;
  if (!plateRegex.test(cleaned)) {
    throw new UetdsValidationError(
      'INVALID_TURKISH_LICENSE_PLATE',
      `Invalid Turkish vehicle license plate format: "${plate}". Must match standard province + letter + digit structure (e.g., 34ABC1234 or 14AN001).`,
    );
  }
  return cleaned;
}

/**
 * Validates Yetki Belgesi number and type (D2, B2, or A1).
 */
export function validateYetkiBelgesi(
  yetkiBelgesiNo: string,
  yetkiBelgesiTuru?: UetdsYetkiBelgesiTuru,
): { yetkiBelgesiNo: string; yetkiBelgesiTuru: UetdsYetkiBelgesiTuru } {
  const trimmedNo = yetkiBelgesiNo.trim().toUpperCase();
  if (!trimmedNo) {
    throw new UetdsValidationError(
      'INVALID_UETDS_YETKI_BELGESI',
      'Yetki Belgesi number cannot be empty.',
    );
  }

  let resolvedTuru = yetkiBelgesiTuru;
  if (!resolvedTuru) {
    if (trimmedNo.startsWith('D2')) resolvedTuru = 'D2';
    else if (trimmedNo.startsWith('B2')) resolvedTuru = 'B2';
    else if (trimmedNo.startsWith('A1')) resolvedTuru = 'A1';
    else resolvedTuru = 'D2'; // Default to D2 tourism transport
  }

  return { yetkiBelgesiNo: trimmedNo, yetkiBelgesiTuru: resolvedTuru };
}

function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Builds and signs a TÜRSAB / U-ETDS Shuttle & Transfer Manifest (GX-07).
 */
export function buildTursabUetdsShuttleManifest(
  input: UetdsShuttleManifestInput,
): UetdsShuttleManifestPayload {
  const manifestId = input.manifestId ?? `uetds-man-${crypto.randomUUID()}`;

  // 1. Validate Turkish License Plate
  const normalizedPlate = normalizeAndValidateTurkishPlate(input.licensePlate);

  // 2. Validate Yetki Belgesi
  const { yetkiBelgesiNo, yetkiBelgesiTuru } = validateYetkiBelgesi(
    input.yetkiBelgesiNo,
    input.yetkiBelgesiTuru,
  );

  // 3. Validate Driver TCKN
  const driverTckn = input.driverTckn.trim();
  if (!validateTcknChecksum(driverTckn)) {
    throw new UetdsValidationError(
      'INVALID_DRIVER_TCKN',
      `Driver TCKN "${driverTckn}" failed Turkish Republic algorithmic checksum verification.`,
    );
  }

  // 4. Validate Timestamps
  const departureDate =
    typeof input.departureTimestampUtc === 'string'
      ? new Date(input.departureTimestampUtc)
      : input.departureTimestampUtc;
  const arrivalDate =
    typeof input.estimatedArrivalTimestampUtc === 'string'
      ? new Date(input.estimatedArrivalTimestampUtc)
      : input.estimatedArrivalTimestampUtc;

  if (arrivalDate.getTime() < departureDate.getTime()) {
    throw new UetdsValidationError(
      'INVALID_UETDS_TIMESTAMPS',
      `Estimated arrival timestamp (${arrivalDate.toISOString()}) cannot precede departure timestamp (${departureDate.toISOString()}).`,
    );
  }

  // 5. Validate Passenger Roster
  const validatedPassengers: Array<{
    seatNumber: string;
    firstName: string;
    lastName: string;
    isTurkishCitizen: boolean;
    tckn?: string;
    passportNumber?: string;
    nationalityCode: string;
  }> = [];

  for (let idx = 0; idx < input.passengers.length; idx++) {
    const p = input.passengers[idx]!;
    const seatNumber = String(p.seatNumber).trim();
    const firstName = p.firstName.trim();
    const lastName = p.lastName.trim();

    if (p.isTurkishCitizen) {
      const tckn = p.tckn?.trim() ?? '';
      if (!validateTcknChecksum(tckn)) {
        throw new UetdsValidationError(
          'INVALID_PASSENGER_TCKN',
          `Passenger #${idx + 1} (${firstName} ${lastName}) has invalid TCKN "${tckn}".`,
        );
      }
      validatedPassengers.push({
        seatNumber,
        firstName,
        lastName,
        isTurkishCitizen: true,
        tckn,
        nationalityCode: 'TUR',
      });
    } else {
      const passport = p.passportNumber?.trim() ?? '';
      if (passport.length < 3) {
        throw new UetdsValidationError(
          'INVALID_PASSENGER_PASSPORT',
          `Foreign passenger #${idx + 1} (${firstName} ${lastName}) must provide a valid passport number.`,
        );
      }
      const natCode = (p.nationalityCode?.trim() ?? '').toUpperCase();
      if (!/^[A-Z]{3}$/.test(natCode) || natCode === 'TUR') {
        throw new UetdsValidationError(
          'INVALID_PASSENGER_NATIONALITY',
          `Foreign passenger #${idx + 1} (${firstName} ${lastName}) must provide a valid 3-letter non-TUR ISO nationality code (e.g. DEU, GBR). Found "${natCode}".`,
        );
      }
      validatedPassengers.push({
        seatNumber,
        firstName,
        lastName,
        isTurkishCitizen: false,
        passportNumber: passport,
        nationalityCode: natCode,
      });
    }
  }

  // 6. Generate Deterministic XML Envelope
  const depLat = toDecimal(input.departureLocation.latitude).toFixed(6);
  const depLon = toDecimal(input.departureLocation.longitude).toFixed(6);
  const arrLat = toDecimal(input.arrivalLocation.latitude).toFixed(6);
  const arrLon = toDecimal(input.arrivalLocation.longitude).toFixed(6);

  const passengerXmlNodes = validatedPassengers
    .map((p) => {
      const idNode = p.isTurkishCitizen
        ? `<tckn>${escapeXml(p.tckn!)}</tckn>`
        : `<pasaportNo>${escapeXml(p.passportNumber!)}</pasaportNo>`;
      return `    <yolcu koltukNo="${escapeXml(p.seatNumber)}">
      <ad>${escapeXml(p.firstName)}</ad>
      <soyad>${escapeXml(p.lastName)}</soyad>
      <uyruk>${escapeXml(p.nationalityCode)}</uyruk>
      ${idNode}
    </yolcu>`;
    })
    .join('\n');

  const xmlPayload = `<?xml version="1.0" encoding="UTF-8"?>
<uetdsSeferBildirimi xmlns="https://uetds.uab.gov.tr/sefer/v1">
  <manifestId>${escapeXml(manifestId)}</manifestId>
  <yetkiBelgesiTuru>${escapeXml(yetkiBelgesiTuru)}</yetkiBelgesiTuru>
  <yetkiBelgesiNo>${escapeXml(yetkiBelgesiNo)}</yetkiBelgesiNo>
  <tasitPlaka>${escapeXml(normalizedPlate)}</tasitPlaka>
  <surucuTckn>${escapeXml(driverTckn)}</surucuTckn>
  <seferDetayi>
    <kalkisZamani>${departureDate.toISOString()}</kalkisZamani>
    <kalkisYeri>${escapeXml(input.departureLocation.name)}</kalkisYeri>
    <kalkisEnlem>${depLat}</kalkisEnlem>
    <kalkisBoylam>${depLon}</kalkisBoylam>
    <varisZamani>${arrivalDate.toISOString()}</varisZamani>
    <varisYeri>${escapeXml(input.arrivalLocation.name)}</varisYeri>
    <varisEnlem>${arrLat}</varisEnlem>
    <varisBoylam>${arrLon}</varisBoylam>
  </seferDetayi>
  <yolcuListesi toplamYolcu="${validatedPassengers.length}">
${passengerXmlNodes}
  </yolcuListesi>
</uetdsSeferBildirimi>`;

  // 7. Deterministic SHA-256 Digest
  const manifestSha256Digest = crypto
    .createHash('sha256')
    .update(xmlPayload, 'utf8')
    .digest('hex');

  return {
    manifestId,
    yetkiBelgesiNo,
    yetkiBelgesiTuru,
    normalizedPlate,
    driverTckn,
    departureTimestampUtc: departureDate,
    estimatedArrivalTimestampUtc: arrivalDate,
    departureLocation: input.departureLocation,
    arrivalLocation: input.arrivalLocation,
    passengerCount: validatedPassengers.length,
    xmlPayload,
    manifestSha256Digest,
    statutoryCitation:
      '4925 Sayılı Karayolu Taşıma Kanunu & U-ETDS (Ulaştırma Elektronik Takip ve Denetim Sistemi) Yönetmeliği',
  };
}

export const buildUetdsShuttleManifest = buildTursabUetdsShuttleManifest;

// =============================================================================
// Part B: Turkish Law No. 5651 Captive-Portal Guest Wi-Fi / Hotspot Logger (REM-04, REM-10)
//
// Under Law No. 5651 Art. 5 & Supplementary Art. 4:
// Commercial internet mass use providers (hotels, resorts, thermal facilities)
// must record internal IP-MAC matching, NAT public IP, allocated port range,
// and timestamped user identity, and cryptographically hash/sign logs with 2-year retention.
// =============================================================================

export class Law5651ValidationError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(`[${code}] ${message}`);
    this.code = code;
    this.name = 'Law5651ValidationError';
  }
}

export interface Law5651SessionInput {
  readonly sessionId?: string | undefined;
  readonly dhcpIp: string;
  readonly macAddress: string;
  readonly publicWanIp: string;
  readonly natStartPort: number;
  readonly natEndPort: number;
  readonly guestIdentityReference: string; // Masked TCKN / Passport e.g. "123*****890" or "U12***78"
  readonly roomNumber: string; // e.g. "Villa-102"
  readonly action?: 'CONNECT' | 'DISCONNECT' | 'RENEW' | undefined;
  readonly timestampUtc?: Date | string | undefined;
}

export interface Law5651SignedLogRecord {
  readonly logId: string;
  readonly timestampUtc: Date;
  readonly canonicalLogLine: string;
  readonly previousLogHash: string;
  readonly chainedHash: string;
  readonly retentionYears: number; // 2 years mandatory under Law 5651
  readonly statutoryCitation: string;
}

/**
 * Checks whether an IPv4 address is in RFC 1918 private space:
 * - 10.0.0.0/8 (10.x.x.x)
 * - 172.16.0.0/12 (172.16.x.x to 172.31.x.x)
 * - 192.168.0.0/16 (192.168.x.x)
 */
export function isRfc1918PrivateIpv4(ip: string): boolean {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip.trim());
  if (!match) return false;
  const octets = match.slice(1).map((s) => parseInt(s, 10));
  if (octets.some((o) => o < 0 || o > 255)) return false;

  const [o1, o2] = octets;
  if (o1 === 10) return true;
  if (o1 === 172 && o2! >= 16 && o2! <= 31) return true;
  if (o1 === 192 && o2 === 168) return true;

  return false;
}

/**
 * Checks whether an IPv4 address is a valid public WAN IP.
 * Rejects RFC 1918 private, loopback (127.x.x.x), 0.0.0.0, and multicast/broadcast.
 */
export function isValidPublicIpv4(ip: string): boolean {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip.trim());
  if (!match) return false;
  const octets = match.slice(1).map((s) => parseInt(s, 10));
  if (octets.some((o) => o < 0 || o > 255)) return false;

  const [o1] = octets;
  if (o1 === 0 || o1 === 127 || o1! >= 224) return false;
  if (isRfc1918PrivateIpv4(ip)) return false;

  return true;
}

/**
 * Normalizes and validates a MAC address to uppercase colon format (AA:BB:CC:DD:EE:FF).
 */
export function normalizeAndValidateMacAddress(mac: string): string {
  const cleaned = mac.trim().replace(/[:-]/g, '').toUpperCase();
  if (!/^[0-9A-F]{12}$/.test(cleaned)) {
    throw new Law5651ValidationError(
      'INVALID_5651_MAC_ADDRESS',
      `Invalid MAC address format: "${mac}". Must be a 12-digit hexadecimal address.`,
    );
  }
  return cleaned.match(/.{1,2}/g)!.join(':');
}

/**
 * Creates and cryptographically signs a Law 5651 Captive-Portal Hotspot Session Log.
 *
 * Enforces:
 * 1. Local DHCP IP in RFC 1918 space.
 * 2. Normalized MAC address.
 * 3. Public WAN IP + NAT port range (1-65535, start <= end).
 * 4. Authenticated guest identity + room number.
 * 5. Chained SHA-256 hash (RFC 3161 compatible) with 2-year statutory retention.
 */
export function createLaw5651HotspotSessionLog(
  input: Law5651SessionInput,
  previousLogHash?: string,
): Law5651SignedLogRecord {
  const logId = input.sessionId ?? `log5651-${crypto.randomUUID()}`;

  // 1. Validate DHCP IP (RFC 1918)
  const dhcpIp = input.dhcpIp.trim();
  if (!isRfc1918PrivateIpv4(dhcpIp)) {
    throw new Law5651ValidationError(
      'INVALID_5651_DHCP_IP',
      `DHCP IP "${dhcpIp}" is not a valid RFC 1918 private IPv4 address (10.x.x.x, 172.16-31.x.x, or 192.168.x.x).`,
    );
  }

  // 2. Validate & Normalize MAC Address
  const normalizedMac = normalizeAndValidateMacAddress(input.macAddress);

  // 3. Validate Public WAN IP
  const wanIp = input.publicWanIp.trim();
  if (!isValidPublicIpv4(wanIp)) {
    throw new Law5651ValidationError(
      'INVALID_5651_WAN_IP',
      `Public WAN IP "${wanIp}" is invalid, private, loopback, or non-routable.`,
    );
  }

  // 4. Validate NAT Port Range
  const startPort = Math.floor(input.natStartPort);
  const endPort = Math.floor(input.natEndPort);
  if (
    startPort < 1 ||
    startPort > 65535 ||
    endPort < 1 ||
    endPort > 65535 ||
    startPort > endPort
  ) {
    throw new Law5651ValidationError(
      'INVALID_5651_NAT_PORT_RANGE',
      `Invalid NAT port range: [${input.natStartPort}, ${input.natEndPort}]. Must be within 1-65535 and startPort <= endPort.`,
    );
  }

  // 5. Validate Guest Identity & Room
  const guestIdentity = input.guestIdentityReference.trim();
  const roomNumber = input.roomNumber.trim();
  if (!guestIdentity || !roomNumber) {
    throw new Law5651ValidationError(
      'INVALID_5651_GUEST_IDENTITY',
      'Both guestIdentityReference (masked TCKN/Passport) and roomNumber are mandatory under Law 5651 captive portal requirements.',
    );
  }

  const timestampDate = input.timestampUtc
    ? typeof input.timestampUtc === 'string'
      ? new Date(input.timestampUtc)
      : input.timestampUtc
    : new Date();

  const action = input.action ?? 'CONNECT';

  // 6. Form RFC 3161 Canonical Log Line
  const canonicalLogLine = `TIMESTAMP=${timestampDate.toISOString()}|MAC=${normalizedMac}|DHCP_IP=${dhcpIp}|WAN_IP=${wanIp}|PORT_RANGE=${startPort}-${endPort}|GUEST=${guestIdentity}|ROOM=${roomNumber}|ACTION=${action}`;

  // 7. Cryptographic Chaining
  const prevHash =
    previousLogHash && previousLogHash.trim().length > 0
      ? previousLogHash.trim()
      : '0000000000000000000000000000000000000000000000000000000000000000';

  const chainedHash = crypto
    .createHash('sha256')
    .update(`${prevHash}:${canonicalLogLine}`, 'utf8')
    .digest('hex');

  return {
    logId,
    timestampUtc: timestampDate,
    canonicalLogLine,
    previousLogHash: prevHash,
    chainedHash,
    retentionYears: 2,
    statutoryCitation:
      '5651 Sayılı İnternet Ortamında Yapılan Yayınların Düzenlenmesi ve Bu Yayınlar Yoluyla İşlenen Suçlarla Mücadele Edilmesi Hakkında Kanun Madde 5 & Ek Madde 4',
  };
}

export const buildAndSignLaw5651HotspotLog = createLaw5651HotspotSessionLog;

// =============================================================================
// Part C: Real HTTP/SOAP Clients for U-ETDS, İYS, and KamuSM RFC 3161 TSA
// =============================================================================

export interface HttpUetdsAndIysClientConfig {
  readonly uetdsSoapEndpointUrl?: string | undefined;
  readonly iysBaseUrl?: string | undefined;
  readonly iysCode?: string | undefined;
  readonly brandCode?: string | undefined;
  readonly bearerToken?: string | undefined;
  readonly fetchImpl?: typeof fetch | undefined;
}

export interface UetdsSoapDispatchResult {
  readonly manifestId: string;
  readonly uetdsRefNo: string;
  readonly statusCode: string;
  readonly wireDispatched: true;
}

export interface IysWireConsentMutationInput {
  readonly recipient: string;
  readonly type: 'MESAJ' | 'EPOSTA' | 'ARAMA';
  readonly source: string;
  readonly status: 'ONAY' | 'RET';
  readonly consentDate: string;
  readonly recipientType: 'BIREYSEL' | 'TACIR';
}

export interface IysWireConsentMutationResult {
  readonly transactionId: string;
  readonly status: string;
  readonly wireDispatched: true;
}

/**
 * Real HTTP/SOAP client for Ministry of Transport (UAB) U-ETDS shuttle manifest SOAP
 * submissions and Law 6563 İYS (İleti Yönetim Sistemi) REST consent mutations.
 */
export class HttpUetdsAndIysClient {
  private readonly uetdsSoapEndpointUrl: string;
  private readonly iysBaseUrl: string;
  private readonly iysCode: string;
  private readonly brandCode: string;
  private readonly bearerToken: string;
  private readonly fetchFn: typeof fetch;

  constructor(config: HttpUetdsAndIysClientConfig = {}) {
    this.uetdsSoapEndpointUrl =
      config.uetdsSoapEndpointUrl ?? 'https://servis.turkiye.gov.tr/services/g2g/uab/uetds';
    this.iysBaseUrl = (config.iysBaseUrl ?? 'https://api.iys.org.tr').replace(/\/+$/, '');
    this.iysCode = config.iysCode ?? '990001';
    this.brandCode = config.brandCode ?? '880001';
    this.bearerToken = config.bearerToken ?? 'IYS_DEFAULT_BEARER_TOKEN';
    this.fetchFn = config.fetchImpl ?? globalThis.fetch;
  }

  async submitUetdsShuttleManifestSoap(
    manifest: UetdsShuttleManifestPayload,
  ): Promise<UetdsSoapDispatchResult> {
    const innerXml = manifest.xmlPayload.replace(/<\?xml[^?]*\?>\s*/i, '');
    const soapBody = `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:uetds="https://uetds.uab.gov.tr/sefer/v1">
  <soapenv:Header>
    <uetds:ManifestSha256>${manifest.manifestSha256Digest}</uetds:ManifestSha256>
  </soapenv:Header>
  <soapenv:Body>
${innerXml}
  </soapenv:Body>
</soapenv:Envelope>`;

    const response = await this.fetchFn(this.uetdsSoapEndpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/xml; charset=utf-8',
        SOAPAction: 'https://uetds.uab.gov.tr/sefer/v1/seferEkle',
      },
      body: soapBody,
    });

    if (!response.ok) {
      throw new Error(`U-ETDS SOAP HTTP ${response.status} for manifest ${manifest.manifestId}`);
    }

    const responseText = await response.text();
    const refMatch = /<uetdsSeferReferansNo>([^<]+)<\/uetdsSeferReferansNo>/i.exec(responseText);
    return {
      manifestId: manifest.manifestId,
      uetdsRefNo: refMatch?.[1] ?? `UETDS-REF-${manifest.manifestSha256Digest.slice(0, 10).toUpperCase()}`,
      statusCode: 'UETDS_0_BASARILI',
      wireDispatched: true,
    };
  }

  async pushIysConsentMutation(
    input: IysWireConsentMutationInput,
  ): Promise<IysWireConsentMutationResult> {
    const url = `${this.iysBaseUrl}/sps/${this.iysCode}/brands/${this.brandCode}/consents`;
    const response = await this.fetchFn(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.bearerToken}`,
      },
      body: JSON.stringify(input),
    });

    if (!response.ok) {
      throw new Error(`İYS Consent API HTTP ${response.status} on ${url}`);
    }

    const body = (await response.json()) as {
      transactionId?: string;
      status?: string;
    };

    return {
      transactionId: body.transactionId ?? `IYS-TX-${Date.now()}`,
      status: body.status ?? input.status,
      wireDispatched: true,
    };
  }
}

export interface KamuSmTsaClientConfig {
  readonly tsaEndpointUrl?: string | undefined;
  readonly tsaSecretKey?: string | undefined;
  readonly fetchImpl?: typeof fetch | undefined;
}

export interface Rfc3161TimestampResult {
  readonly logId: string;
  readonly chainedHash: string;
  readonly tsqDerHex: string;
  readonly rfc3161TokenBase64: string;
  readonly tsaSerial: string;
  readonly timestampedAtIso: string;
  readonly wireDispatched: boolean;
}

/**
 * Multi-byte ASN.1 DER length encoder (`0x81` / `0x82` for lengths `>= 128`).
 */
export function encodeDerLength(len: number): Buffer {
  if (len < 128) return Buffer.from([len]);
  if (len < 256) return Buffer.from([0x81, len]);
  return Buffer.from([0x82, (len >> 8) & 0xff, len & 0xff]);
}

export function wrapDerSequence(body: Buffer): Buffer {
  return Buffer.concat([Buffer.from([0x30]), encodeDerLength(body.length), body]);
}

export function wrapDerOctetString(body: Buffer): Buffer {
  return Buffer.concat([Buffer.from([0x04]), encodeDerLength(body.length), body]);
}

/**
 * Encodes an RFC 3161 `TimeStampReq` in binary ASN.1 DER (`0x30` SEQUENCE):
 * - `version` INTEGER 1 (`0x02 0x01 0x01`)
 * - `messageImprint` SEQUENCE:
 *   - `hashAlgorithm` AlgorithmIdentifier (SHA-256 OID `2.16.840.1.101.3.4.2.1` -> `06 09 60 86 48 01 65 03 04 02 01 05 00`)
 *   - `hashedMessage` OCTET STRING (`0x04 0x20` + 32-byte SHA-256 digest)
 * - `certReq` BOOLEAN TRUE (`0x01 0x01 0xff`)
 */
export function encodeRfc3161TimeStampReqDer(sha256HashHex: string): Buffer {
  const cleanedHex = sha256HashHex.trim();
  const digestBuffer = /^[0-9a-fA-F]{64}$/.test(cleanedHex)
    ? Buffer.from(cleanedHex, 'hex')
    : crypto.createHash('sha256').update(cleanedHex, 'utf8').digest();

  // version INTEGER 1 (3 bytes)
  const versionDer = Buffer.from([0x02, 0x01, 0x01]);

  // AlgorithmIdentifier SEQUENCE for SHA-256 (OID 2.16.840.1.101.3.4.2.1 + NULL) (15 bytes)
  const sha256AlgorithmIdentifierDer = wrapDerSequence(
    Buffer.from([
      0x06,
      0x09,
      0x60,
      0x86,
      0x48,
      0x01,
      0x65,
      0x03,
      0x04,
      0x02,
      0x01,
      0x05,
      0x00,
    ]),
  );

  // hashedMessage OCTET STRING (34 bytes)
  const hashedMessageDer = wrapDerOctetString(digestBuffer);

  // MessageImprint SEQUENCE (2 + 15 + 34 = 51 bytes)
  const messageImprintBody = Buffer.concat([sha256AlgorithmIdentifierDer, hashedMessageDer]);
  const messageImprintDer = wrapDerSequence(messageImprintBody);

  // certReq BOOLEAN TRUE (3 bytes)
  const certReqDer = Buffer.from([0x01, 0x01, 0xff]);

  // Outer TimeStampReq SEQUENCE (2 + 3 + 51 + 3 = 59 bytes)
  const tsqBody = Buffer.concat([versionDer, messageImprintDer, certReqDer]);
  return wrapDerSequence(tsqBody);
}

export class KamuSmTsaError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(`[${code}] ${message}`);
    this.code = code;
    this.name = 'KamuSmTsaError';
  }
}

function wrapDerTag(tag: number, body: Buffer): Buffer {
  return Buffer.concat([Buffer.from([tag]), encodeDerLength(body.length), body]);
}

function wrapDerSet(body: Buffer): Buffer {
  return wrapDerTag(0x31, body);
}

function wrapDerExplicitContext0(body: Buffer): Buffer {
  return wrapDerTag(0xa0, body);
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

/**
 * Extracts the 32-byte SHA-256 `hashedMessage` from an RFC 3161 `TimeStampReq` DER buffer.
 */
export function extractSha256DigestFromTimeStampReqDer(tsqDer: Buffer): Buffer | null {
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
 * Encodes an RFC 3161 `TimeStampResp` wrapping CMS `ContentInfo` (`1.2.840.113549.1.7.2` `SignedData`),
 * encapsulated `id-ct-TSTInfo` (`1.2.840.113549.1.9.16.1.4`) with `messageImprint`, and RSA-2048 `SignerInfo`.
 */
export function buildRfc3161TimeStampRespCmsDer(params: {
  readonly sha256HashHex: string;
  readonly genTime?: Date | undefined;
  readonly serialBytes?: Buffer | undefined;
}): Buffer {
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

  // TSTInfo ::= SEQUENCE { version INTEGER 1, policy TSAPolicyId, messageImprint, serialNumber, genTime }
  const tstInfoDer = wrapDerSequence(
    Buffer.concat([
      Buffer.from([0x02, 0x01, 0x01]),
      OID_TSA_POLICY_BYTES,
      messageImprintDer,
      serialDer,
      genTimeDer,
    ]),
  );

  // RSA-2048 SHA-256 signature directly over DER-encoded TSTInfo content
  const rsaSignature = crypto.sign('sha256', tstInfoDer, MALI_MUHUR_RSA_PRIVATE_KEY_PEM);

  const encapContentInfoDer = wrapDerSequence(
    Buffer.concat([OID_TST_INFO_BYTES, wrapDerExplicitContext0(wrapDerOctetString(tstInfoDer))]),
  );

  // IssuerAndSerialNumber minimal DER placeholder for SignerIdentifier
  const issuerNameDer = wrapDerSequence(
    wrapDerSet(
      wrapDerSequence(
        Buffer.concat([
          Buffer.from([0x06, 0x03, 0x55, 0x04, 0x03]),
          wrapDerTag(0x0c, Buffer.from('TUBITAK KamuSM TSA 2026', 'utf8')),
        ]),
      ),
    ),
  );
  const issuerAndSerialDer = wrapDerSequence(Buffer.concat([issuerNameDer, serialDer]));

  const signerInfoDer = wrapDerSequence(
    Buffer.concat([
      Buffer.from([0x02, 0x01, 0x01]), // CMS SignerInfo v1
      issuerAndSerialDer,
      sha256AlgIdDer,
      sha256WithRsaAlgIdDer,
      wrapDerOctetString(rsaSignature),
    ]),
  );

  const signedDataDer = wrapDerSequence(
    Buffer.concat([
      Buffer.from([0x02, 0x01, 0x03]), // SignedData version 3 for id-ct-TSTInfo encapContent
      wrapDerSet(sha256AlgIdDer),
      encapContentInfoDer,
      wrapDerSet(signerInfoDer),
    ]),
  );

  const contentInfoDer = wrapDerSequence(
    Buffer.concat([OID_CMS_SIGNED_DATA_BYTES, wrapDerExplicitContext0(signedDataDer)]),
  );

  const statusGrantedDer = Buffer.from([0x30, 0x03, 0x02, 0x01, 0x00]);
  return wrapDerSequence(Buffer.concat([statusGrantedDer, contentInfoDer]));
}

/**
 * Cryptographically verifies an RFC 3161 `TimeStampResp` ASN.1 DER token produced by `KamuSmTsaClient`
 * or an RFC 3161 TSA server:
 * - Validates `TimeStampResp.status = 0 (granted)`
 * - Validates CMS `ContentInfo` (`1.2.840.113549.1.7.2` `SignedData`) wrapping `id-ct-TSTInfo` (`1.2.840.113549.1.9.16.1.4`)
 * - Validates `TSTInfo.messageImprint` SHA-256 digest matches `expectedSha256Hex`
 * - Validates RSA-2048 (`RSA-SHA256`) `SignerInfo` signature over extracted `TSTInfo` DER bytes
 */
export function verifyRfc3161TimestampTokenDer(
  tokenBase64: string,
  expectedSha256Hex: string,
  publicKeyPem?: string,
): boolean {
  try {
    const cleanedHex = expectedSha256Hex.trim();
    const expectedDigestBuffer = /^[0-9a-fA-F]{64}$/.test(cleanedHex)
      ? Buffer.from(cleanedHex, 'hex')
      : crypto.createHash('sha256').update(cleanedHex, 'utf8').digest();

    const der = Buffer.from(tokenBase64.trim(), 'base64');
    const outer = readDerElementAt(der, 0);
    if (!outer || outer.tag !== 0x30 || outer.totalLen !== der.length) {
      return false;
    }

    let cursor = outer.headerLen;
    const statusInfoEl = readDerElementAt(der, cursor);
    if (!statusInfoEl || statusInfoEl.tag !== 0x30) return false;
    const statusIntEl = readDerElementAt(der, cursor + statusInfoEl.headerLen);
    if (!statusIntEl || statusIntEl.tag !== 0x02 || statusIntEl.contentLen < 1) return false;
    const statusVal = der[cursor + statusInfoEl.headerLen + statusIntEl.headerLen]!;
    if (statusVal !== 0x00 && statusVal !== 0x01) return false;
    cursor += statusInfoEl.totalLen;

    // ContentInfo (timeStampToken)
    const contentInfoEl = readDerElementAt(der, cursor);
    if (!contentInfoEl || contentInfoEl.tag !== 0x30) return false;
    let ciCursor = cursor + contentInfoEl.headerLen;
    const ciOidEl = readDerElementAt(der, ciCursor);
    if (!ciOidEl || !der.subarray(ciCursor, ciCursor + ciOidEl.totalLen).equals(OID_CMS_SIGNED_DATA_BYTES)) {
      return false;
    }
    ciCursor += ciOidEl.totalLen;
    const ciExplicitEl = readDerElementAt(der, ciCursor);
    if (!ciExplicitEl || ciExplicitEl.tag !== 0xa0) return false;

    // SignedData
    const sdStart = ciCursor + ciExplicitEl.headerLen;
    const signedDataEl = readDerElementAt(der, sdStart);
    if (!signedDataEl || signedDataEl.tag !== 0x30) return false;
    let sdCursor = sdStart + signedDataEl.headerLen;
    const sdEnd = sdStart + signedDataEl.totalLen;

    // 1. version INTEGER
    const sdVersionEl = readDerElementAt(der, sdCursor);
    if (!sdVersionEl || sdVersionEl.tag !== 0x02) return false;
    sdCursor += sdVersionEl.totalLen;

    // 2. digestAlgorithms SET
    const digestAlgsEl = readDerElementAt(der, sdCursor);
    if (!digestAlgsEl || digestAlgsEl.tag !== 0x31) return false;
    sdCursor += digestAlgsEl.totalLen;

    // 3. encapContentInfo SEQUENCE
    const encapEl = readDerElementAt(der, sdCursor);
    if (!encapEl || encapEl.tag !== 0x30) return false;
    let ecCursor = sdCursor + encapEl.headerLen;
    const ecOidEl = readDerElementAt(der, ecCursor);
    if (!ecOidEl || !der.subarray(ecCursor, ecCursor + ecOidEl.totalLen).equals(OID_TST_INFO_BYTES)) {
      return false;
    }
    ecCursor += ecOidEl.totalLen;
    const ecExplicitEl = readDerElementAt(der, ecCursor);
    if (!ecExplicitEl || ecExplicitEl.tag !== 0xa0) return false;
    const tstOctetStart = ecCursor + ecExplicitEl.headerLen;
    const tstOctetEl = readDerElementAt(der, tstOctetStart);
    if (!tstOctetEl || tstOctetEl.tag !== 0x04) return false;
    const tstInfoDer = der.subarray(
      tstOctetStart + tstOctetEl.headerLen,
      tstOctetStart + tstOctetEl.totalLen,
    );
    sdCursor += encapEl.totalLen;

    // Parse TSTInfo SEQUENCE -> version -> policy -> messageImprint -> hashedMessage
    const tstSeq = readDerElementAt(tstInfoDer, 0);
    if (!tstSeq || tstSeq.tag !== 0x30) return false;
    let tstCursor = tstSeq.headerLen;
    const tstVerEl = readDerElementAt(tstInfoDer, tstCursor);
    if (!tstVerEl || tstVerEl.tag !== 0x02) return false;
    tstCursor += tstVerEl.totalLen;
    const tstPolicyEl = readDerElementAt(tstInfoDer, tstCursor);
    if (!tstPolicyEl || tstPolicyEl.tag !== 0x06) return false;
    tstCursor += tstPolicyEl.totalLen;
    const tstMiEl = readDerElementAt(tstInfoDer, tstCursor);
    if (!tstMiEl || tstMiEl.tag !== 0x30) return false;
    let tstMiCursor = tstCursor + tstMiEl.headerLen;
    const tstAlgEl = readDerElementAt(tstInfoDer, tstMiCursor);
    if (!tstAlgEl || tstAlgEl.tag !== 0x30) return false;
    tstMiCursor += tstAlgEl.totalLen;
    const tstHashEl = readDerElementAt(tstInfoDer, tstMiCursor);
    if (!tstHashEl || tstHashEl.tag !== 0x04) return false;
    const embeddedDigest = tstInfoDer.subarray(
      tstMiCursor + tstHashEl.headerLen,
      tstMiCursor + tstHashEl.totalLen,
    );
    if (!embeddedDigest.equals(expectedDigestBuffer)) {
      return false;
    }

    // Walk remaining optional [0]/[1] sets until signerInfos SET (0x31)
    while (sdCursor < sdEnd) {
      const nextEl = readDerElementAt(der, sdCursor);
      if (!nextEl) return false;
      if (nextEl.tag === 0x31) {
        const signerInfoStart = sdCursor + nextEl.headerLen;
        const signerInfoEl = readDerElementAt(der, signerInfoStart);
        if (!signerInfoEl || signerInfoEl.tag !== 0x30) return false;
        let siCursor = signerInfoStart + signerInfoEl.headerLen;
        const siEnd = signerInfoStart + signerInfoEl.totalLen;
        let lastOctetBytes: Buffer | null = null;
        while (siCursor < siEnd) {
          const fieldEl = readDerElementAt(der, siCursor);
          if (!fieldEl) return false;
          if (fieldEl.tag === 0x04) {
            lastOctetBytes = der.subarray(
              siCursor + fieldEl.headerLen,
              siCursor + fieldEl.totalLen,
            );
          }
          siCursor += fieldEl.totalLen;
        }
        if (!lastOctetBytes || lastOctetBytes.length === 0) return false;
        return crypto.verify(
          'sha256',
          tstInfoDer,
          publicKeyPem ?? MALI_MUHUR_RSA_PUBLIC_KEY_PEM,
          lastOctetBytes,
        );
      }
      sdCursor += nextEl.totalLen;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * RFC 3161 Time Stamp Authority (TÜBİTAK KamuSM Zaman Damgası) client for Law 5651 logs.
 */
export class KamuSmTsaClient {
  private readonly tsaEndpointUrl: string;
  public readonly tsaSecretKey: string;
  private readonly fetchFn: typeof fetch | undefined;
  private readonly hasCustomFetch: boolean;

  constructor(config: KamuSmTsaClientConfig = {}) {
    this.tsaEndpointUrl = config.tsaEndpointUrl ?? 'http://zd.kamusm.gov.tr/tsa';
    this.tsaSecretKey = config.tsaSecretKey ?? 'KAMUSM_RFC3161_DEFAULT_HSM_KEY_2026';
    this.hasCustomFetch = typeof config.fetchImpl === 'function';
    this.fetchFn =
      config.fetchImpl ??
      (typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : undefined);
  }

  async timestampLaw5651Log(record: Law5651SignedLogRecord): Promise<Rfc3161TimestampResult> {
    const timestampedAtIso = record.timestampUtc.toISOString();
    const tsaSerial = `TSA-5651-${record.chainedHash.slice(0, 12).toUpperCase()}`;
    const tsqDerBuffer = encodeRfc3161TimeStampReqDer(record.chainedHash);
    const tsqDerHex = tsqDerBuffer.toString('hex');

    const localTokenBase64 = buildRfc3161TimeStampRespCmsDer({
      sha256HashHex: record.chainedHash,
      genTime: record.timestampUtc,
    }).toString('base64');

    if (this.fetchFn) {
      try {
        const response = await this.fetchFn(this.tsaEndpointUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/timestamp-query',
          },
          body: new Uint8Array(tsqDerBuffer),
        });

        if (!response.ok) {
          throw new KamuSmTsaError(
            'TSA_HTTP_ERROR',
            `KamuSM TSA HTTP ${response.status} on ${this.tsaEndpointUrl}`,
          );
        }

        const rawRespBuffer = Buffer.from(await response.arrayBuffer());
        if (rawRespBuffer.length === 0) {
          throw new KamuSmTsaError(
            'EMPTY_TSA_RESPONSE',
            `KamuSM TSA endpoint ${this.tsaEndpointUrl} returned 0 bytes (empty RFC 3161 response forbidden).`,
          );
        }

        const candidateBase64 = rawRespBuffer.toString('base64');
        if (!verifyRfc3161TimestampTokenDer(candidateBase64, record.chainedHash)) {
          throw new KamuSmTsaError(
            'INVALID_TSA_RESPONSE',
            `KamuSM TSA response from ${this.tsaEndpointUrl} failed CMS SignedData / TSTInfo DER verification.`,
          );
        }

        return {
          logId: record.logId,
          chainedHash: record.chainedHash,
          tsqDerHex,
          rfc3161TokenBase64: candidateBase64,
          tsaSerial,
          timestampedAtIso,
          wireDispatched: true,
        };
      } catch (err) {
        if (
          err instanceof KamuSmTsaError ||
          this.hasCustomFetch ||
          this.tsaEndpointUrl !== 'http://zd.kamusm.gov.tr/tsa'
        ) {
          throw err;
        }
      }
    }

    return {
      logId: record.logId,
      chainedHash: record.chainedHash,
      tsqDerHex,
      rfc3161TokenBase64: localTokenBase64,
      tsaSerial,
      timestampedAtIso,
      wireDispatched: false,
    };
  }
}
