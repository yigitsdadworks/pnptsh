import { z } from 'zod';

// =============================================================================
// Canonical Turkish Law 1774 KBS (Kimlik Bildirim Sistemi) Zod Contract & SOAP 1.2
// =============================================================================

export const KbsEventTypeSchema = z.enum(['GIRIS', 'CIKIS', 'ODA_DEGISIKLIGI']);
export type KbsCanonicalEventType = z.infer<typeof KbsEventTypeSchema>;

export const KbsDocumentTypeSchema = z.enum([
  'TC_KIMLIK_KARTI',
  'YABANCI_PASAPORT',
  'TCKK',
  'PASSPORT',
]);
export type KbsCanonicalDocumentType = z.infer<typeof KbsDocumentTypeSchema>;

export const KbsGenderSchema = z.enum(['M', 'F']);
export type KbsCanonicalGender = z.infer<typeof KbsGenderSchema>;

export const KbsJurisdictionSchema = z.enum(['EGM_POLIS', 'JANDARMA']);
export type KbsCanonicalJurisdiction = z.infer<typeof KbsJurisdictionSchema>;

/**
 * Single canonical Zod contract for Law 1774 KBS notifications across all writers
 * (Front Desk check-in/out, Walk-In, Guest SuperApp mobile check-in/express-checkout)
 * and all dispatchers (Outbox worker, Edge RPC gateway).
 *
 * Strictly forbids synthetic defaults ('GIRIS', 'DEU', 'M').
 */
export const KbsGuestInfoSchema = z.object({
  profileId: z.string().trim().optional(),
  stayId: z.string().trim().optional(),
  identityNumber: z.string().trim().min(5, 'identityNumber must be at least 5 characters'),
  tcknOrPassport: z.string().trim().optional(),
  documentType: KbsDocumentTypeSchema,
  firstName: z.string().trim().min(1, 'firstName is required'),
  lastName: z.string().trim().min(1, 'lastName is required'),
  birthDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'birthDate must be YYYY-MM-DD'),
  nationalityIso3: z
    .string()
    .trim()
    .regex(/^[A-Z]{3}$/, 'nationalityIso3 must be a 3-letter ISO 3166-1 alpha-3 code'),
  citizenshipCountry: z.string().trim().optional(),
  gender: KbsGenderSchema,
  fatherName: z.string().trim().optional(),
  motherName: z.string().trim().optional(),
});

export type KbsGuestInfo = z.infer<typeof KbsGuestInfoSchema>;

export const KbsNotificationPayloadSchema = z.object({
  eventType: KbsEventTypeSchema,
  identityNumber: z.string().trim().min(5, 'identityNumber must be at least 5 characters'),
  documentType: KbsDocumentTypeSchema,
  firstName: z.string().trim().min(1, 'firstName is required'),
  lastName: z.string().trim().min(1, 'lastName is required'),
  birthDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'birthDate must be YYYY-MM-DD'),
  nationalityIso3: z
    .string()
    .trim()
    .regex(/^[A-Z]{3}$/, 'nationalityIso3 must be a 3-letter ISO 3166-1 alpha-3 code'),
  gender: KbsGenderSchema,
  roomNumber: z.string().trim().min(1, 'roomNumber is required'),
  eventTimestampIso: z
    .string()
    .trim()
    .min(1, 'eventTimestampIso is required')
    .refine((v) => !Number.isNaN(Date.parse(v)), 'eventTimestampIso must be a valid ISO-8601 timestamp'),
  facilityCode: z.string().trim().min(1, 'facilityCode is required'),
  jurisdiction: KbsJurisdictionSchema.optional(),
  reservationId: z.string().trim().optional(),
  stayId: z.string().trim().optional(),
  pnrCode: z.string().trim().optional(),
  fatherName: z.string().trim().optional(),
  motherName: z.string().trim().optional(),
  arrivalDate: z.string().trim().optional(),
  departureDate: z.string().trim().optional(),
  businessDate: z.string().trim().optional(),
  guests: z.array(KbsGuestInfoSchema).optional(),
});

export type KbsNotificationPayload = z.infer<typeof KbsNotificationPayloadSchema>;

/**
 * Deterministic ISO 3166-1 alpha-2 -> alpha-3 lookup table (zero silent fallbacks).
 */
const ISO2_TO_ISO3: Record<string, string> = {
  AD: 'AND', AE: 'ARE', AF: 'AFG', AG: 'ATG', AI: 'AIA', AL: 'ALB', AM: 'ARM', AO: 'AGO',
  AQ: 'ATA', AR: 'ARG', AS: 'ASM', AT: 'AUT', AU: 'AUS', AW: 'ABW', AX: 'ALA', AZ: 'AZE',
  BA: 'BIH', BB: 'BRB', BD: 'BGD', BE: 'BEL', BF: 'BFA', BG: 'BGR', BH: 'BHR', BI: 'BDI',
  BJ: 'BEN', BL: 'BLM', BM: 'BMU', BN: 'BRN', BO: 'BOL', BQ: 'BES', BR: 'BRA', BS: 'BHS',
  BT: 'BTN', BV: 'BVT', BW: 'BWA', BY: 'BLR', BZ: 'BLZ', CA: 'CAN', CC: 'CCK', CD: 'COD',
  CF: 'CAF', CG: 'COG', CH: 'CHE', CI: 'CIV', CK: 'COK', CL: 'CHL', CM: 'CMR', CN: 'CHN',
  CO: 'COL', CR: 'CRI', CU: 'CUB', CV: 'CPV', CW: 'CUW', CX: 'CXR', CY: 'CYP', CZ: 'CZE',
  DE: 'DEU', DJ: 'DJI', DK: 'DNK', DM: 'DMA', DO: 'DOM', DZ: 'DZA', EC: 'ECU', EE: 'EST',
  EG: 'EGY', EH: 'ESH', ER: 'ERI', ES: 'ESP', ET: 'ETH', FI: 'FIN', FJ: 'FJI', FK: 'FLK',
  FM: 'FSM', FO: 'FRO', FR: 'FRA', GA: 'GAB', GB: 'GBR', GD: 'GRD', GE: 'GEO', GF: 'GUF',
  GG: 'GGY', GH: 'GHA', GI: 'GIB', GL: 'GRL', GM: 'GMB', GN: 'GIN', GP: 'GLP', GQ: 'GNQ',
  GR: 'GRC', GS: 'SGS', GT: 'GTM', GU: 'GUM', GW: 'GNB', GY: 'GUY', HK: 'HKG', HM: 'HMD',
  HN: 'HND', HR: 'HRV', HT: 'HTI', HU: 'HUN', ID: 'IDN', IE: 'IRL', IL: 'ISR', IM: 'IMN',
  IN: 'IND', IO: 'IOT', IQ: 'IRQ', IR: 'IRN', IS: 'ISL', IT: 'ITA', JE: 'JEY', JM: 'JAM',
  JO: 'JOR', JP: 'JPN', KE: 'KEN', KG: 'KGZ', KH: 'KHM', KI: 'KIR', KM: 'COM', KN: 'KNA',
  KP: 'PRK', KR: 'KOR', KW: 'KWT', KY: 'CYM', KZ: 'KAZ', LA: 'LAO', LB: 'LBN', LC: 'LCA',
  LI: 'LIE', LK: 'LKA', LR: 'LBR', LS: 'LSO', LT: 'LTU', LU: 'LUX', LV: 'LVA', LY: 'LBY',
  MA: 'MAR', MC: 'MCO', MD: 'MDA', ME: 'MNE', MF: 'MAF', MG: 'MDG', MH: 'MHL', MK: 'MKD',
  ML: 'MLI', MM: 'MMR', MN: 'MNG', MO: 'MAC', MP: 'MNP', MQ: 'MTQ', MR: 'MRT', MS: 'MSR',
  MT: 'MLT', MU: 'MUS', MV: 'MDV', MW: 'MWI', MX: 'MEX', MY: 'MYS', MZ: 'MOZ', NA: 'NAM',
  NC: 'NCL', NE: 'NER', NF: 'NFK', NG: 'NGA', NI: 'NIC', NL: 'NLD', NO: 'NOR', NP: 'NPL',
  NR: 'NRU', NU: 'NIU', NZ: 'NZL', OM: 'OMN', PA: 'PAN', PE: 'PER', PF: 'PYF', PG: 'PNG',
  PH: 'PHL', PK: 'PAK', PL: 'POL', PM: 'SPM', PN: 'PCN', PR: 'PRI', PS: 'PSE', PT: 'PRT',
  PW: 'PLW', PY: 'PRY', QA: 'QAT', RE: 'REU', RO: 'ROU', RS: 'SRB', RU: 'RUS', RW: 'RWA',
  SA: 'SAU', SB: 'SLB', SC: 'SYC', SD: 'SDN', SE: 'SWE', SG: 'SGP', SH: 'SHN', SI: 'SVN',
  SJ: 'SJM', SK: 'SVK', SL: 'SLE', SM: 'SMR', SN: 'SEN', SO: 'SOM', SR: 'SUR', SS: 'SSD',
  ST: 'STP', SV: 'SLV', SX: 'SXM', SY: 'SYR', SZ: 'SWZ', TC: 'TCA', TD: 'TCD', TF: 'ATF',
  TG: 'TGO', TH: 'THA', TJ: 'TJK', TK: 'TKL', TL: 'TLS', TM: 'TKM', TN: 'TUN', TO: 'TON',
  TR: 'TUR', TT: 'TTO', TV: 'TUV', TW: 'TWN', TZ: 'TZA', UA: 'UKR', UG: 'UGA', UK: 'GBR',
  UM: 'UMI', US: 'USA', UY: 'URY', UZ: 'UZB', VA: 'VAT', VC: 'VCT', VE: 'VEN', VG: 'VGB',
  VI: 'VIR', VN: 'VNM', VU: 'VUT', WF: 'WLF', WS: 'WSM', XK: 'XKX', YE: 'YEM', YT: 'MYT',
  ZA: 'ZAF', ZM: 'ZMB', ZW: 'ZWE',
};

export function normalizeIsoCountryToIso3(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const up = raw.trim().toUpperCase();
  if (!up) return null;
  if (/^[A-Z]{3}$/.test(up)) return up;
  if (/^[A-Z]{2}$/.test(up)) {
    return ISO2_TO_ISO3[up] ?? null;
  }
  return null;
}

export function normalizeKbsGender(raw: string | null | undefined): 'M' | 'F' | null {
  if (typeof raw !== 'string') return null;
  const up = raw.trim().toUpperCase();
  if (up === 'M' || up === 'MALE' || up === 'E' || up === 'ERKEK') return 'M';
  if (up === 'F' || up === 'FEMALE' || up === 'K' || up === 'KADIN') return 'F';
  return null;
}

export function normalizeKbsEventType(raw: unknown): 'GIRIS' | 'CIKIS' | 'ODA_DEGISIKLIGI' | null {
  if (typeof raw !== 'string') return null;
  const up = raw.trim().toUpperCase();
  if (
    up === 'GIRIS' ||
    up === 'KBS_GIRIS' ||
    up === 'KBS_1774_ARRIVAL' ||
    up === 'GIRIS_BILDIRIMI'
  ) {
    return 'GIRIS';
  }
  if (up === 'KBS_ODA_DEGISIKLIGI' || up === 'ODA_DEGISIKLIGI' || up === 'ROOM_CHANGE') {
    return 'ODA_DEGISIKLIGI';
  }
  if (up === 'CIKIS' || up === 'KBS_CIKIS' || up === 'KBS_1774_DEPARTURE' || up === 'CIKIS_BILDIRIMI') {
    return 'CIKIS';
  }
  return null;
}

export function normalizeKbsDocumentType(
  rawDocType: unknown,
  identityNumber: string,
  nationalityIso3: string | null,
): KbsCanonicalDocumentType {
  if (typeof rawDocType === 'string') {
    const up = rawDocType.trim().toUpperCase();
    if (up === 'TC_KIMLIK_KARTI' || up === 'YABANCI_PASAPORT' || up === 'TCKK' || up === 'PASSPORT') {
      return up;
    }
    if (up === 'PASAPORT') {
      return 'YABANCI_PASAPORT';
    }
  }
  if (nationalityIso3 === 'TUR' && /^\d{11}$/.test(identityNumber)) {
    return 'TC_KIMLIK_KARTI';
  }
  return 'YABANCI_PASAPORT';
}

export class KbsIncompleteIdentityError extends Error {
  readonly code = 'KBS_INCOMPLETE_IDENTITY_DATA';
  readonly statusCode = 422;
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`KBS_INCOMPLETE_IDENTITY_DATA: ${issues.join('; ')}`);
    this.name = 'KbsIncompleteIdentityError';
    this.issues = issues;
  }
}

/**
 * Validates and normalizes an outbox/gateway KBS payload against KbsNotificationPayloadSchema.
 * Never invents 'GIRIS', 'DEU', or 'M' defaults.
 */
export function parseAndValidateKbsOutboxPayload(
  raw: Record<string, unknown>,
  targetSystemHint?: string,
  fallbackFacilityCode?: string,
): KbsNotificationPayload {
  const guestsRaw = Array.isArray(raw['guests'])
    ? (raw['guests'] as unknown[]).filter(
        (g): g is Record<string, unknown> => Boolean(g && typeof g === 'object'),
      )
    : [];
  const occ =
    (raw['occupant'] && typeof raw['occupant'] === 'object'
      ? (raw['occupant'] as Record<string, unknown>)
      : undefined) ?? guestsRaw[0];

  const eventType =
    normalizeKbsEventType(raw['eventType'] ?? raw['operationType'] ?? raw['voucherType']) ??
    normalizeKbsEventType(targetSystemHint);

  const identityNumber = String(
    raw['identityNumber'] ??
      raw['tcknOrPassport'] ??
      raw['tckn'] ??
      raw['passportNumber'] ??
      occ?.['identityNumber'] ??
      occ?.['tcknOrPassport'] ??
      '',
  ).trim();

  const rawNat =
    raw['nationalityIso3'] ??
    raw['nationalityCode'] ??
    raw['citizenshipCountry'] ??
    occ?.['nationalityIso3'] ??
    occ?.['citizenshipCountry'];
  const nationalityIso3 = normalizeIsoCountryToIso3(
    typeof rawNat === 'string' ? rawNat : null,
  );

  const rawGender = raw['gender'] ?? occ?.['gender'];
  const gender = normalizeKbsGender(typeof rawGender === 'string' ? rawGender : null);

  const documentType = normalizeKbsDocumentType(
    raw['documentType'] ?? raw['identityDocType'] ?? occ?.['documentType'] ?? occ?.['identityDocType'],
    identityNumber,
    nationalityIso3,
  );

  const firstName = String(
    raw['firstName'] ?? raw['guestFirstName'] ?? occ?.['firstName'] ?? '',
  ).trim();
  const lastName = String(
    raw['lastName'] ?? raw['guestLastName'] ?? occ?.['lastName'] ?? '',
  ).trim();

  const rawBirth = String(
    raw['birthDate'] ?? raw['birthDateIso'] ?? occ?.['birthDate'] ?? '',
  ).trim();
  const birthDate = /^\d{4}-\d{2}-\d{2}/.test(rawBirth) ? rawBirth.slice(0, 10) : rawBirth;

  const roomNumber = String(
    raw['roomNumber'] ?? raw['toUnitNumber'] ?? raw['unitNumber'] ?? raw['unitId'] ?? '',
  ).trim();

  const eventTimestampIso = String(
    raw['eventTimestampIso'] ??
      raw['checkInUtc'] ??
      raw['checkedOutAtIso'] ??
      raw['checkedOutAt'] ??
      raw['departureAtIso'] ??
      raw['createdAtIso'] ??
      '',
  ).trim();

  const facilityCode = String(
    raw['facilityCode'] ?? raw['tesisKodu'] ?? fallbackFacilityCode ?? '',
  ).trim();

  const rawJurisdiction = String(raw['jurisdiction'] ?? targetSystemHint ?? '').toUpperCase();
  const jurisdiction: KbsCanonicalJurisdiction | undefined = rawJurisdiction.includes('JANDARMA')
    ? 'JANDARMA'
    : rawJurisdiction.includes('EGM') || rawJurisdiction.includes('POLIS')
      ? 'EGM_POLIS'
      : undefined;

  const candidate = {
    eventType: eventType ?? '',
    identityNumber,
    documentType,
    firstName,
    lastName,
    birthDate,
    nationalityIso3: nationalityIso3 ?? '',
    gender: gender ?? '',
    roomNumber,
    eventTimestampIso,
    facilityCode,
    ...(jurisdiction ? { jurisdiction } : {}),
    ...(typeof raw['reservationId'] === 'string' && raw['reservationId'].trim()
      ? { reservationId: raw['reservationId'].trim() }
      : {}),
    ...(typeof (raw['stayId'] ?? raw['referenceId']) === 'string' &&
    String(raw['stayId'] ?? raw['referenceId']).trim()
      ? { stayId: String(raw['stayId'] ?? raw['referenceId']).trim() }
      : {}),
    ...(typeof raw['pnrCode'] === 'string' && raw['pnrCode'].trim()
      ? { pnrCode: raw['pnrCode'].trim() }
      : {}),
    ...(typeof (raw['fatherName'] ?? occ?.['fatherName']) === 'string' &&
    String(raw['fatherName'] ?? occ?.['fatherName']).trim()
      ? { fatherName: String(raw['fatherName'] ?? occ?.['fatherName']).trim() }
      : {}),
    ...(typeof (raw['motherName'] ?? occ?.['motherName']) === 'string' &&
    String(raw['motherName'] ?? occ?.['motherName']).trim()
      ? { motherName: String(raw['motherName'] ?? occ?.['motherName']).trim() }
      : {}),
    ...(typeof raw['arrivalDate'] === 'string' && raw['arrivalDate'].trim()
      ? { arrivalDate: raw['arrivalDate'].trim() }
      : {}),
    ...(typeof raw['departureDate'] === 'string' && raw['departureDate'].trim()
      ? { departureDate: raw['departureDate'].trim() }
      : {}),
    ...(typeof raw['businessDate'] === 'string' && raw['businessDate'].trim()
      ? { businessDate: raw['businessDate'].trim() }
      : {}),
    ...(guestsRaw.length > 0
      ? {
          guests: guestsRaw.map((g) => {
            const gId = String(g['identityNumber'] ?? g['tcknOrPassport'] ?? '').trim();
            const gNat = normalizeIsoCountryToIso3(
              typeof (g['nationalityIso3'] ?? g['citizenshipCountry']) === 'string'
                ? String(g['nationalityIso3'] ?? g['citizenshipCountry'])
                : null,
            );
            const gGender = normalizeKbsGender(
              typeof g['gender'] === 'string' ? g['gender'] : null,
            );
            const gDocType = normalizeKbsDocumentType(
              g['documentType'] ?? g['identityDocType'],
              gId,
              gNat,
            );
            const gBirthRaw = String(g['birthDate'] ?? g['birthDateIso'] ?? '').trim();
            return {
              ...(typeof g['profileId'] === 'string' && g['profileId'].trim()
                ? { profileId: g['profileId'].trim() }
                : {}),
              ...(typeof g['stayId'] === 'string' && g['stayId'].trim()
                ? { stayId: g['stayId'].trim() }
                : {}),
              identityNumber: gId,
              ...(gId ? { tcknOrPassport: gId } : {}),
              documentType: gDocType,
              firstName: String(g['firstName'] ?? '').trim(),
              lastName: String(g['lastName'] ?? '').trim(),
              birthDate: /^\d{4}-\d{2}-\d{2}/.test(gBirthRaw) ? gBirthRaw.slice(0, 10) : gBirthRaw,
              nationalityIso3: gNat ?? '',
              ...(typeof g['citizenshipCountry'] === 'string' && g['citizenshipCountry'].trim()
                ? { citizenshipCountry: g['citizenshipCountry'].trim() }
                : {}),
              gender: gGender ?? '',
              ...(typeof g['fatherName'] === 'string' && g['fatherName'].trim()
                ? { fatherName: g['fatherName'].trim() }
                : {}),
              ...(typeof g['motherName'] === 'string' && g['motherName'].trim()
                ? { motherName: g['motherName'].trim() }
                : {}),
            };
          }),
        }
      : {}),
  };

  const parsed = KbsNotificationPayloadSchema.safeParse(candidate);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.') || 'payload'}: ${i.message}`);
    throw new KbsIncompleteIdentityError(issues);
  }
  return parsed.data;
}

function escapeKbsXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export type KbsAuthorityDialect = 'EGM_KBS_SOAP' | 'JANDARMA_JBS_SOAP';

export type KbsEndpointSource = 'EXPLICIT_OVERRIDE' | 'ENV_OVERRIDE' | 'UNVERIFIED_WSDL_DEFAULT';

export interface KbsDialectProfile {
  readonly dialect: KbsAuthorityDialect;
  readonly jurisdiction: KbsCanonicalJurisdiction;
  readonly authorityCode: 'EMNIYET_GENEL_MUDURLUGU' | 'JANDARMA_GENEL_KOMUTANLIGI';
  readonly endpointUrl: string;
  readonly xmlNamespace: string;
  readonly soapEnvelopeNamespace: 'http://www.w3.org/2003/05/soap-envelope';
  readonly operationName: 'MusteriBildirim' | 'KonaklamaBildirim';
  readonly defaultSoapAction: string;
  readonly endpointSource: KbsEndpointSource;
  readonly soapActionSource: KbsEndpointSource;
}

/**
 * Default EGM KBS / Jandarma JBS SOAP 1.2 dialect profiles.
 * Default URLs and SOAPAction URIs are flagged `UNVERIFIED_WSDL_DEFAULT` pending
 * `docs/KBS_CERTIFICATION_CHECKLIST.md` sign-off and may be overridden via
 * `system_integration_credential` (`endpointUrlOverride` / `soapActionOverride`) or
 * `PANOPTESH_KBS_EGM_SOAP_URL`, `PANOPTESH_KBS_EGM_SOAP_ACTION`,
 * `PANOPTESH_KBS_JBS_SOAP_URL`, `PANOPTESH_KBS_JBS_SOAP_ACTION`.
 */
export const KBS_DIALECT_PROFILES: Readonly<Record<KbsAuthorityDialect, KbsDialectProfile>> = {
  EGM_KBS_SOAP: {
    dialect: 'EGM_KBS_SOAP',
    jurisdiction: 'EGM_POLIS',
    authorityCode: 'EMNIYET_GENEL_MUDURLUGU',
    endpointUrl: 'https://kbs.egm.gov.tr/KBS_Tesis_Servis/BildirimServis.asmx',
    xmlNamespace: 'https://kbs.egm.gov.tr/KBS_Tesis_Servis',
    soapEnvelopeNamespace: 'http://www.w3.org/2003/05/soap-envelope',
    operationName: 'MusteriBildirim',
    defaultSoapAction: 'https://kbs.egm.gov.tr/KBS_Tesis_Servis/MusteriBildirim',
    endpointSource: 'UNVERIFIED_WSDL_DEFAULT',
    soapActionSource: 'UNVERIFIED_WSDL_DEFAULT',
  },
  JANDARMA_JBS_SOAP: {
    dialect: 'JANDARMA_JBS_SOAP',
    jurisdiction: 'JANDARMA',
    authorityCode: 'JANDARMA_GENEL_KOMUTANLIGI',
    endpointUrl: 'https://jbs.jandarma.gov.tr/JBS_Tesis_Servis/KonaklamaServis.asmx',
    xmlNamespace: 'https://jbs.jandarma.gov.tr/JBS_Tesis_Servis',
    soapEnvelopeNamespace: 'http://www.w3.org/2003/05/soap-envelope',
    operationName: 'KonaklamaBildirim',
    defaultSoapAction: 'https://jbs.jandarma.gov.tr/JBS_Tesis_Servis/KonaklamaBildirim',
    endpointSource: 'UNVERIFIED_WSDL_DEFAULT',
    soapActionSource: 'UNVERIFIED_WSDL_DEFAULT',
  },
};

export const DEFAULT_KBS_SOAP_TIMEOUT_MS = 15_000;

export function resolveKbsAuthorityDialect(
  jurisdictionOrDialect: KbsCanonicalJurisdiction | KbsAuthorityDialect,
): KbsAuthorityDialect {
  if (jurisdictionOrDialect === 'EGM_KBS_SOAP' || jurisdictionOrDialect === 'JANDARMA_JBS_SOAP') {
    return jurisdictionOrDialect;
  }
  return jurisdictionOrDialect === 'JANDARMA' ? 'JANDARMA_JBS_SOAP' : 'EGM_KBS_SOAP';
}

export interface KbsDialectProfileOverrides {
  readonly endpointUrl?: string | undefined;
  readonly soapAction?: string | undefined;
}

export function getKbsDialectProfile(
  dialectOrJurisdiction: KbsAuthorityDialect | KbsCanonicalJurisdiction,
  overrides?: KbsDialectProfileOverrides,
): KbsDialectProfile {
  const dialect = resolveKbsAuthorityDialect(dialectOrJurisdiction);
  const base = KBS_DIALECT_PROFILES[dialect];
  const envUrlKey =
    dialect === 'JANDARMA_JBS_SOAP' ? 'PANOPTESH_KBS_JBS_SOAP_URL' : 'PANOPTESH_KBS_EGM_SOAP_URL';
  const envActionKey =
    dialect === 'JANDARMA_JBS_SOAP'
      ? 'PANOPTESH_KBS_JBS_SOAP_ACTION'
      : 'PANOPTESH_KBS_EGM_SOAP_ACTION';

  const explicitUrl = overrides?.endpointUrl?.trim() || '';
  const envUrl = process.env[envUrlKey]?.trim() || '';
  const endpointUrl = explicitUrl || envUrl || base.endpointUrl;
  const endpointSource: KbsEndpointSource = explicitUrl
    ? 'EXPLICIT_OVERRIDE'
    : envUrl
      ? 'ENV_OVERRIDE'
      : 'UNVERIFIED_WSDL_DEFAULT';

  const explicitAction = overrides?.soapAction?.trim() || '';
  const envAction = process.env[envActionKey]?.trim() || '';
  const defaultSoapAction = explicitAction || envAction || base.defaultSoapAction;
  const soapActionSource: KbsEndpointSource = explicitAction
    ? 'EXPLICIT_OVERRIDE'
    : envAction
      ? 'ENV_OVERRIDE'
      : 'UNVERIFIED_WSDL_DEFAULT';

  if (
    endpointUrl === base.endpointUrl &&
    endpointSource === base.endpointSource &&
    defaultSoapAction === base.defaultSoapAction &&
    soapActionSource === base.soapActionSource
  ) {
    return base;
  }

  return {
    ...base,
    endpointUrl,
    defaultSoapAction,
    endpointSource,
    soapActionSource,
  };
}

export interface KbsSoap12PreparedRequest {
  readonly dialect: KbsAuthorityDialect;
  readonly jurisdiction: KbsCanonicalJurisdiction;
  readonly endpointUrl: string;
  readonly endpointSource: KbsEndpointSource;
  readonly xmlNamespace: string;
  readonly operationName: string;
  readonly soapAction: string;
  readonly soapActionSource: KbsEndpointSource;
  readonly headers: {
    readonly 'Content-Type': string;
    readonly SOAPAction: string;
  };
  readonly envelopeXml: string;
  readonly timeoutMs: number;
}

/**
 * Canonical KBS SOAP 1.2 credentialed envelope builder shared by
 * `@panoptesh/connector-tr-statutory` and `@panoptesh/db` (`ExternalIntegrationHubRepository`).
 * Supports explicit `EGM_KBS_SOAP` (`kbs.egm.gov.tr`) and `JANDARMA_JBS_SOAP` (`jbs.jandarma.gov.tr`) dialects.
 */
export function buildKbsSoap12EnvelopeXml(params: {
  readonly innerXmlPayload: string;
  readonly dialect?: KbsAuthorityDialect;
  readonly jurisdiction?: KbsCanonicalJurisdiction;
  readonly facilityCode: string;
  readonly operatorTckn: string;
  readonly operatorPassword: string;
}): string {
  const strippedXml = params.innerXmlPayload.replace(/<\?xml[^?]*\?>\s*/i, '');
  const profile = getKbsDialectProfile(params.dialect ?? params.jurisdiction ?? 'EGM_POLIS');

  return `<?xml version="1.0" encoding="UTF-8"?>
<soap12:Envelope xmlns:soap12="${profile.soapEnvelopeNamespace}" xmlns:kbs="${profile.xmlNamespace}">
  <soap12:Header>
    <kbs:FacilityAuthHeader>
      <kbs:KullaniciTCKN>${escapeKbsXml(params.operatorTckn)}</kbs:KullaniciTCKN>
      <kbs:TesisKodu>${escapeKbsXml(params.facilityCode)}</kbs:TesisKodu>
      <kbs:Sifre>${escapeKbsXml(params.operatorPassword)}</kbs:Sifre>
    </kbs:FacilityAuthHeader>
  </soap12:Header>
  <soap12:Body>
    <kbs:${profile.operationName}>
${strippedXml}
    </kbs:${profile.operationName}>
  </soap12:Body>
</soap12:Envelope>`;
}

/**
 * Builds a complete WSDL-aligned SOAP 1.2 HTTP request (URL, SOAPAction header, Content-Type
 * with action binding, escaped XML envelope, and explicit timeout) for EGM KBS or Jandarma JBS.
 */
export function buildKbsSoap12Request(params: {
  readonly innerXmlPayload: string;
  readonly dialect?: KbsAuthorityDialect;
  readonly jurisdiction?: KbsCanonicalJurisdiction;
  readonly eventType?: 'GIRIS' | 'CIKIS' | 'ODA_DEGISIKLIGI';
  readonly facilityCode: string;
  readonly operatorTckn: string;
  readonly operatorPassword: string;
  readonly endpointUrlOverride?: string;
  readonly soapActionOverride?: string;
  readonly timeoutMs?: number;
}): KbsSoap12PreparedRequest {
  const profile = getKbsDialectProfile(params.dialect ?? params.jurisdiction ?? 'EGM_POLIS', {
    endpointUrl: params.endpointUrlOverride,
    soapAction: params.soapActionOverride,
  });
  const soapAction =
    profile.soapActionSource === 'UNVERIFIED_WSDL_DEFAULT' && params.eventType
      ? `${profile.defaultSoapAction}/${params.eventType}`
      : profile.defaultSoapAction;
  const timeoutMs =
    typeof params.timeoutMs === 'number' && Number.isFinite(params.timeoutMs) && params.timeoutMs > 0
      ? Math.trunc(params.timeoutMs)
      : DEFAULT_KBS_SOAP_TIMEOUT_MS;

  const envelopeXml = buildKbsSoap12EnvelopeXml({
    innerXmlPayload: params.innerXmlPayload,
    dialect: profile.dialect,
    facilityCode: params.facilityCode,
    operatorTckn: params.operatorTckn,
    operatorPassword: params.operatorPassword,
  });

  return {
    dialect: profile.dialect,
    jurisdiction: profile.jurisdiction,
    endpointUrl: profile.endpointUrl,
    endpointSource: profile.endpointSource,
    xmlNamespace: profile.xmlNamespace,
    operationName: profile.operationName,
    soapAction,
    soapActionSource: profile.soapActionSource,
    headers: {
      'Content-Type': `application/soap+xml; charset=utf-8; action="${soapAction}"`,
      SOAPAction: `"${soapAction}"`,
    },
    envelopeXml,
    timeoutMs,
  };
}

/**
 * Builds the canonical Law 1774 inner XML payload from a validated `KbsNotificationPayload`.
 */
export function buildKbsInnerXmlFromPayload(
  payload: KbsNotificationPayload,
  idempotencyKey?: string,
): string {
  const kbsAuthority =
    payload.jurisdiction === 'JANDARMA'
      ? 'JANDARMA_GENEL_KOMUTANLIGI'
      : 'EMNIYET_GENEL_MUDURLUGU';
  const rootTag = payload.eventType === 'CIKIS' ? 'KbsCikisBildirim' : 'KbsKonaklamaBildirim';
  const guestsToEmit: readonly KbsGuestInfo[] =
    payload.guests && payload.guests.length > 0
      ? payload.guests
      : [
          {
            identityNumber: payload.identityNumber,
            documentType: payload.documentType,
            firstName: payload.firstName,
            lastName: payload.lastName,
            birthDate: payload.birthDate,
            nationalityIso3: payload.nationalityIso3,
            gender: payload.gender,
            fatherName: payload.fatherName,
            motherName: payload.motherName,
          },
        ];

  const guestXmlBlocks = guestsToEmit
    .map((g) => {
      const gKimlikTuru =
        g.documentType === 'TCKK' || g.documentType === 'TC_KIMLIK_KARTI'
          ? 'TC_KIMLIK_KARTI'
          : 'YABANCI_PASAPORT';
      return `    <KimlikBilgisi>
      <KimlikNo>${escapeKbsXml(g.identityNumber)}</KimlikNo>
      <Uyruk>${escapeKbsXml(g.nationalityIso3)}</Uyruk>
      <Adi>${escapeKbsXml(g.firstName.toUpperCase())}</Adi>
      <Soyadi>${escapeKbsXml(g.lastName.toUpperCase())}</Soyadi>
      <BabaAdi>${escapeKbsXml((g.fatherName ?? '').toUpperCase())}</BabaAdi>
      <AnaAdi>${escapeKbsXml((g.motherName ?? '').toUpperCase())}</AnaAdi>
      <DogumTarihi>${escapeKbsXml(g.birthDate)}</DogumTarihi>
      <Cinsiyet>${escapeKbsXml(g.gender)}</Cinsiyet>
      <KimlikTuru>${gKimlikTuru}</KimlikTuru>
    </KimlikBilgisi>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<${rootTag} kanun="1774" kbsAuthority="${kbsAuthority}">
  ${idempotencyKey ? `<IdempotencyKey>${escapeKbsXml(idempotencyKey)}</IdempotencyKey>` : ''}
  <TesisKodu>${escapeKbsXml(payload.facilityCode)}</TesisKodu>
  <IslemTipi>${escapeKbsXml(payload.eventType)}</IslemTipi>
  ${payload.stayId ? `<PanopteshStayId>${escapeKbsXml(payload.stayId)}</PanopteshStayId>` : ''}
  ${payload.pnrCode ? `<PnrKodu>${escapeKbsXml(payload.pnrCode)}</PnrKodu>` : ''}
  <OdaNumarasi>${escapeKbsXml(payload.roomNumber)}</OdaNumarasi>
  ${payload.arrivalDate ? `<GirisTarihi>${escapeKbsXml(payload.arrivalDate)}</GirisTarihi>` : ''}
  ${payload.departureDate ? `<CikisTarihi>${escapeKbsXml(payload.departureDate)}</CikisTarihi>` : ''}
  <BildirimZamani>${escapeKbsXml(payload.eventTimestampIso)}</BildirimZamani>
  <Konaklayanlar>
${guestXmlBlocks}
  </Konaklayanlar>
</${rootTag}>`;
}

/**
 * Validates protocol-level KBS SOAP ACK response strictly requiring `<ResultCode>0</ResultCode>`
 * and zero SOAP Fault / HATA elements.
 */
export function validateKbsSoapAckResponse(
  responseText: string,
  headerAckRef?: string | null,
): { readonly ok: true; readonly ackRef: string | null } | { readonly ok: false; readonly error: string } {
  const trimmed = responseText.trim();
  if (!trimmed) {
    return { ok: false, error: 'KBS_EMPTY_SOAP_RESPONSE' };
  }
  if (/Fault\b/i.test(trimmed) || /<HATA\b/i.test(trimmed)) {
    return { ok: false, error: `KBS_SOAP_FAULT: ${trimmed.slice(0, 200)}` };
  }
  const resultCodeMatch = trimmed.match(/<(?:\w+:)?ResultCode[^>]*>\s*([^<\s]+)\s*<\/(?:\w+:)?ResultCode>/i);
  if (!resultCodeMatch) {
    return {
      ok: false,
      error: `KBS_PROTOCOL_ACK_MISSING: Expected <ResultCode>0</ResultCode> in SOAP response`,
    };
  }
  const code = resultCodeMatch[1]!.trim();
  if (code !== '0') {
    return {
      ok: false,
      error: `KBS_PROTOCOL_ERROR_CODE_${code}`,
    };
  }

  const ackTagMatch = trimmed.match(
    /<(?:\w+:)?(?:AckRef|BildirimId|ReferenceId|TransactionId)[^>]*>\s*([^<\s]+)\s*<\/(?:\w+:)?(?:AckRef|BildirimId|ReferenceId|TransactionId)>/i,
  );
  const ackRef = headerAckRef?.trim() || ackTagMatch?.[1]?.trim() || null;
  return { ok: true, ackRef };
}
