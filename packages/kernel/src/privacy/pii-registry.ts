import { Decimal } from '../numbers/decimal.js';
import { Money } from '../numbers/money.js';

/**
 * Canonical KVKK PII Registry & Scrubbing Engine
 * Governs per-subject AES-256-GCM crypto-shredding field registry,
 * statutory validators (TCKN, VKN, IBAN, Luhn PAN), and Step 7 Output PII Scrubber.
 */

export interface RegisteredPiiField {
  model: string;
  field: string;
  category: 'direct_identifier' | 'indirect_identifier' | 'financial' | 'health';
  retentionCategory: 'operational' | 'anonymise_on_leave' | 'compliance_hold';
  notes?: string;
}

/**
 * Employee PII retention period in days under KVKK (365 days after termination).
 */
export const EMPLOYEE_PII_RETENTION_DAYS = 365;

/**
 * Canonical Registered PII Fields governed by KVKK per-subject crypto-shredding.
 */
export const REGISTERED_PII_FIELDS: RegisteredPiiField[] = [
  // Guest & Member Golden Profiles
  { model: 'GoldenProfile', field: 'tckn', category: 'direct_identifier', retentionCategory: 'compliance_hold', notes: 'TCKN / YKN' },
  { model: 'GoldenProfile', field: 'passportNumber', category: 'direct_identifier', retentionCategory: 'compliance_hold', notes: 'Foreign passport number' },
  { model: 'GoldenProfile', field: 'fullName', category: 'direct_identifier', retentionCategory: 'operational' },
  { model: 'GoldenProfile', field: 'birthDate', category: 'indirect_identifier', retentionCategory: 'operational' },
  { model: 'GoldenProfile', field: 'phoneE164', category: 'direct_identifier', retentionCategory: 'operational' },
  { model: 'GoldenProfile', field: 'email', category: 'direct_identifier', retentionCategory: 'operational' },
  { model: 'GoldenProfile', field: 'residentialAddress', category: 'indirect_identifier', retentionCategory: 'operational' },

  // Reservation & Front Office
  { model: 'ReservationMaster', field: 'bookerPhone', category: 'direct_identifier', retentionCategory: 'operational' },
  { model: 'ReservationStayOccupant', field: 'occupantTckn', category: 'direct_identifier', retentionCategory: 'compliance_hold' },
  { model: 'ReservationStayOccupant', field: 'occupantName', category: 'direct_identifier', retentionCategory: 'operational' },
  { model: 'FolioWindow', field: 'creditCardPan', category: 'financial', retentionCategory: 'compliance_hold', notes: 'Tokenized PCI reference' },

  // Timeshare & HOA Operations
  { model: 'TimeshareOwnerContract', field: 'buyerTckn', category: 'direct_identifier', retentionCategory: 'compliance_hold' },
  { model: 'TimeshareOwnerContract', field: 'buyerIban', category: 'financial', retentionCategory: 'compliance_hold' },
  { model: 'TimeshareOwnerContract', field: 'promissoryNoteSerial', category: 'financial', retentionCategory: 'compliance_hold' },
  { model: 'HoaMemberLedger', field: 'directDebitIban', category: 'financial', retentionCategory: 'compliance_hold' },

  // Thermal Spa & Balneotherapy Clinic
  { model: 'GuestHealthRecord', field: 'icd10DiagnosisCode', category: 'health', retentionCategory: 'compliance_hold', notes: 'Medical diagnosis code' },
  { model: 'GuestHealthRecord', field: 'clinicalDoctorNotes', category: 'health', retentionCategory: 'compliance_hold' },
  { model: 'GuestHealthRecord', field: 'allergySummary', category: 'health', retentionCategory: 'compliance_hold' },

  // Security, Valet & Staff
  { model: 'VehicleValetTicket', field: 'licensePlate', category: 'indirect_identifier', retentionCategory: 'operational' },
  { model: 'IamStaffUser', field: 'sgkSicilNo', category: 'direct_identifier', retentionCategory: 'anonymise_on_leave' },
  { model: 'IamStaffUser', field: 'personalPhone', category: 'direct_identifier', retentionCategory: 'anonymise_on_leave' },
  { model: 'IamStaffUser', field: 'personalEmail', category: 'direct_identifier', retentionCategory: 'anonymise_on_leave' },
  { model: 'IamStaffUser', field: 'salaryIban', category: 'financial', retentionCategory: 'compliance_hold' },
];

export const EXEMPTED_PII_SHAPED_FIELDS: Record<string, string> = {
  'resort_tenant_campus.vkn': 'Corporate corporate tax number, public corporate identity',
  'cmms_engineering_work_order.asset_code': 'Facility physical asset identifier, non-personal',
  'audit_trail_events.event_sha256': 'Deterministic cryptographic audit chain hash, non-PII',
};

export function isRegisteredPiiField(model: string, field: string): boolean {
  return REGISTERED_PII_FIELDS.some((p) => p.model === model && p.field === field);
}

// =============================================================================
// STATUTORY TURKISH & INTERNATIONAL VALIDATORS
// =============================================================================

/**
 * Validates Turkish Republic Identity Number (TC Kimlik Numarası - TCKN / YKN).
 * Enforces the exact statutory 10th and 11th digit mod-10/11 algorithm:
 * 1. Must be exactly 11 numeric digits.
 * 2. First digit cannot be 0.
 * 3. 10th digit: ((d1 + d3 + d5 + d7 + d9) * 7 - (d2 + d4 + d6 + d8)) % 10.
 * 4. 11th digit: (d1 + d2 + ... + d10) % 10.
 */
export function isValidTckn(tckn: string): boolean {
  if (typeof tckn !== 'string' || !/^[1-9]\d{10}$/.test(tckn)) {
    return false;
  }
  const digits = tckn.split('').map(Number);

  const sOdd = digits[0]! + digits[2]! + digits[4]! + digits[6]! + digits[8]!;
  const sEven = digits[1]! + digits[3]! + digits[5]! + digits[7]!;

  const d10Calc = ((sOdd * 7 - sEven) % 10 + 10) % 10;
  if (d10Calc !== digits[9]) {
    return false;
  }

  const sumFirst10 = digits.slice(0, 10).reduce((acc, d) => acc + d, 0);
  const d11Calc = sumFirst10 % 10;

  return d11Calc === digits[10];
}

/**
 * Validates Turkish Corporate Tax Identification Number (Vergi Kimlik Numarası - VKN).
 * Enforces the statutory 10-digit mod-10 algorithm:
 * 1. Must be exactly 10 numeric digits.
 * 2. For each of the first 9 digits:
 *      c_i = (d_i + (9 - i)) % 10
 *      if c_i != 0: v_i = (c_i * 2^(9 - i)) % 9; if v_i == 0 then v_i = 9
 *      else: v_i = 0
 * 3. 10th digit: (10 - (sum(v_i) % 10)) % 10.
 */
export function isValidVkn(vkn: string): boolean {
  if (typeof vkn !== 'string' || !/^\d{10}$/.test(vkn)) {
    return false;
  }
  const digits = vkn.split('').map(Number);

  let sum = 0;
  for (let i = 0; i < 9; i++) {
    const d = digits[i]!;
    const c = (d + (9 - i)) % 10;
    if (c !== 0) {
      let v = (c * Math.pow(2, 9 - i)) % 9;
      if (v === 0) v = 9;
      sum += v;
    }
  }

  const expectedD10 = (10 - (sum % 10)) % 10;
  return expectedD10 === digits[9];
}

/**
 * Validates International Bank Account Number (IBAN) per ISO 13616 mod-97 check.
 * Supports Turkish (TR - 26 chars) and international standard IBANs.
 */
export function isValidIban(iban: string): boolean {
  if (typeof iban !== 'string') return false;
  const clean = iban.replace(/\s+/g, '').toUpperCase();

  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{4,30}$/.test(clean)) {
    return false;
  }

  // TR specific length check: 26 chars
  if (clean.startsWith('TR') && clean.length !== 26) {
    return false;
  }

  // Move first 4 characters to the end
  const rearranged = clean.slice(4) + clean.slice(0, 4);

  // Replace each letter with its two-digit numerical code (A=10, ..., Z=35)
  let numStr = '';
  for (let i = 0; i < rearranged.length; i++) {
    const ch = rearranged[i]!;
    const code = ch.charCodeAt(0);
    if (code >= 65 && code <= 90) {
      numStr += (code - 55).toString();
    } else {
      numStr += ch;
    }
  }

  // Large-integer mod-97 check using BigInt
  try {
    return BigInt(numStr) % 97n === 1n;
  } catch {
    return false;
  }
}

/**
 * Validates Credit Card Primary Account Number (PAN) using the ISO/IEC 7812 Luhn algorithm.
 * Accepts 13–19 numeric digits, ignoring spaces and hyphens.
 */
export function isValidLuhnPan(pan: string): boolean {
  if (typeof pan !== 'string') return false;
  const clean = pan.replace(/[\s-]+/g, '');

  if (!/^\d{13,19}$/.test(clean)) {
    return false;
  }

  let sum = 0;
  let alternate = false;
  for (let i = clean.length - 1; i >= 0; i--) {
    let n = parseInt(clean[i]!, 10);
    if (alternate) {
      n *= 2;
      if (n > 9) {
        n -= 9;
      }
    }
    sum += n;
    alternate = !alternate;
  }

  return sum % 10 === 0;
}

// =============================================================================
// STEP 7 OUTPUT PII SCRUBBER
// =============================================================================

/**
 * Regex patterns for the PII categories to scrub from Copilot outputs:
 */
const TCKN_REGEX = /\b[1-9]\d{10}\b/g;
const VKN_REGEX = /\b\d{10}\b/g;
const IBAN_REGEX = /\b[A-Z]{2}\d{2}(?:\s*[A-Z0-9]{4}){3,7}(?:\s*[A-Z0-9]{1,4})?\b/gi;
const LUHN_PAN_REGEX = /\b(?:\d{4}[ -]?){3}\d{4}\b|\b\d{13,19}\b/g;
const PASSPORT_MRZ_REGEX =
  /P<[A-Z]{3}[A-Z0-9<]{5,45}(?:\r?\n[A-Z0-9<]{9}\d[A-Z]{3}\d{6}\d[MF<]\d{6}\d[A-Z0-9<]{0,20})?|[A-Z0-9<]{9}\d[A-Z]{3}\d{6}\d[MF<]\d{6}\d[A-Z0-9<]{0,20}|[IAC][A-Z0-9<][A-Z]{3}[A-Z0-9<]{9}\d[A-Z0-9<]{14,20}(?:\r?\n\d{6}\d[MF<]\d{6}\d[A-Z]{3}[A-Z0-9<]{11}\d)?|\d{6}\d[MF<]\d{6}\d[A-Z]{3}[A-Z0-9<]{11}\d/g;
const PASSPORT_NO_REGEX =
  /\b[A-PR-WY][0-9]{8}\b|\b[Uu][0-9]{8}\b|\b(?:PASSPORT|PASAPORT|DOC(?:_NO)?)[\s:=#-]+(?=[A-Z0-9]{6,12}\b)[A-Z0-9]*\d[A-Z0-9]*\b/gi;
const INTL_E164_PHONE_REGEX =
  /\+[1-9]\d{0,2}(?:[\s.-]+\(?\d{1,10}\)?){1,5}\b|\+[1-9]\d{6,14}\b/g;
const PHONE_TR_E164_REGEX =
  /(?:\+90\s*|0)\s*5\d{2}[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}\b|\b5\d{2}[\s.-]\d{3}[\s.-]\d{2}[\s.-]\d{2}\b|\b5\d{9}\b/g;
const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const UUID_SURROGATE_REGEX =
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const TR_PLATE_REGEX =
  /(?<!(?:BLOCK|BLOK|ROOM|ODA|UNIT|FLOOR|KAT)\s*)\b(?:0[1-9]|[1-7][0-9]|8[01])(?:\s+[A-Z]{2,3}\s+\d{2,4}|\s+[A-Z]\s+\d{4}|[A-Z]{2,3}\d{2,4}|[A-Z]\d{4})\b/gi;
const ICD10_REGEX =
  /(?:\b[A-TV-Z][0-9][0-9AB]\.[0-9A-TV-Z]{1,4}\b|(?<=ICD(?:-?10)?\s*[:=-]?\s*)\b[A-TV-Z][0-9][0-9AB]\b)/gi;

function isValidE164PhoneMatch(match: string): boolean {
  const digits = match.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function containsRawPii(text: string): boolean {
  if (!text || typeof text !== 'string') return false;
  if (text.startsWith('coh_')) return false;

  const scanText = text.replace(UUID_SURROGATE_REGEX, ' ');

  const ibanMatches = scanText.match(IBAN_REGEX);
  if (ibanMatches) {
    for (const m of ibanMatches) {
      if (isValidIban(m.replace(/\s+/g, ''))) return true;
    }
  }

  const panMatches = scanText.match(LUHN_PAN_REGEX);
  if (panMatches) {
    for (const m of panMatches) {
      if (isValidLuhnPan(m.replace(/[\s-]+/g, ''))) return true;
    }
  }

  const tcknMatches = scanText.match(TCKN_REGEX);
  if (tcknMatches) {
    for (const m of tcknMatches) {
      if (isValidTckn(m)) return true;
    }
  }

  const vknMatches = scanText.match(VKN_REGEX);
  if (vknMatches) {
    for (const m of vknMatches) {
      if (isValidVkn(m)) return true;
    }
  }

  if (new RegExp(PASSPORT_MRZ_REGEX.source, 'g').test(scanText)) return true;
  if (new RegExp(PASSPORT_NO_REGEX.source, 'gi').test(scanText)) return true;
  const intlPhoneMatches = scanText.match(INTL_E164_PHONE_REGEX);
  if (intlPhoneMatches?.some((m) => isValidE164PhoneMatch(m))) return true;
  if (new RegExp(PHONE_TR_E164_REGEX.source, 'g').test(scanText)) return true;
  if (new RegExp(EMAIL_REGEX.source, 'g').test(scanText)) return true;
  if (new RegExp(TR_PLATE_REGEX.source, 'gi').test(scanText)) return true;
  if (new RegExp(ICD10_REGEX.source, 'gi').test(scanText)) return true;

  return false;
}

/**
 * Scrubs a single text string by substituting all PII categories with redaction tokens.
 * Guarantee: `containsRawPii(scrubTextPii(x)) === false`.
 */
export function scrubTextPii(text: string): string {
  if (!text || typeof text !== 'string') return text;

  const preservedUuids: string[] = [];
  let result = text.replace(UUID_SURROGATE_REGEX, (uuid) => {
    const idx = preservedUuids.push(uuid) - 1;
    return `\uE000UUID_${idx}\uE001`;
  });

  // 1. Email Addresses (must run before number/ICD10 scrubbers to avoid partial local-part artifacts)
  result = result.replace(EMAIL_REGEX, '[REDACTED_EMAIL]');

  // 2. Passport ICAO TD3/TD1 MRZ (must run before TCKN/VKN/passport-no so MRZ digits do not fragment)
  result = result.replace(PASSPORT_MRZ_REGEX, '[REDACTED_PASSPORT_MRZ]');

  // 3. IBAN (check before generic numbers)
  result = result.replace(IBAN_REGEX, (match) => {
    const clean = match.replace(/\s+/g, '');
    if (isValidIban(clean)) {
      return '[REDACTED_IBAN]';
    }
    return match;
  });

  // 4. Credit Card / VCC Luhn PAN
  result = result.replace(LUHN_PAN_REGEX, (match) => {
    const clean = match.replace(/[\s-]+/g, '');
    if (isValidLuhnPan(clean)) {
      return '[REDACTED_PAN]';
    }
    return match;
  });

  // 5. International +E.164 Phone Numbers (before TCKN/VKN so 10-digit foreign subscriber numbers are not misclassified)
  result = result.replace(INTL_E164_PHONE_REGEX, (match) =>
    isValidE164PhoneMatch(match) ? '[REDACTED_PHONE]' : match,
  );

  // 6. TCKN / YKN
  result = result.replace(TCKN_REGEX, (match) => {
    if (isValidTckn(match)) {
      return '[REDACTED_TCKN]';
    }
    return match;
  });

  // 7. VKN
  result = result.replace(VKN_REGEX, (match) => {
    if (isValidVkn(match)) {
      return '[REDACTED_VKN]';
    }
    return match;
  });

  // 8. Passport Numbers & Labeled Document Numbers
  result = result.replace(PASSPORT_NO_REGEX, '[REDACTED_PASSPORT]');

  // 9. Domestic TR Phone Numbers
  result = result.replace(PHONE_TR_E164_REGEX, '[REDACTED_PHONE]');

  // 10. TR License Plates
  result = result.replace(TR_PLATE_REGEX, '[REDACTED_PLATE]');

  // 11. ICD-10 Medical Diagnosis Codes
  result = result.replace(ICD10_REGEX, (match) => {
    // Avoid false positives for common short uppercase acronyms like PM, AM, OK
    if (/^[A-Z]{2,4}$/.test(match)) return match;
    return '[REDACTED_ICD10]';
  });

  if (preservedUuids.length > 0) {
    result = result.replace(/\uE000UUID_(\d+)\uE001/g, (_, idxStr: string) => {
      return preservedUuids[Number(idxStr)] ?? '';
    });
  }

  return result;
}

/**
 * Recursively traverses unknown object, array, or string and scrubs all 8 PII categories.
 */
export function scrubCopilotOutputPii<T>(value: T): T {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === 'string') {
    return scrubTextPii(value) as unknown as T;
  }

  if (Array.isArray(value)) {
    return value.map((item) => scrubCopilotOutputPii(item)) as unknown as T;
  }

  if (typeof value === 'object') {
    // Leave Dates, Money, Decimals, Buffers as-is
    if (
      value instanceof Date ||
      value instanceof Money ||
      value instanceof Decimal ||
      typeof (value as { toKurus?: unknown }).toKurus === 'function' ||
      typeof (value as { toDecimalPlaces?: unknown }).toDecimalPlaces === 'function'
    ) {
      return value;
    }

    const scrubbedObj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      scrubbedObj[k] = scrubCopilotOutputPii(v);
    }
    return scrubbedObj as T;
  }

  return value;
}
