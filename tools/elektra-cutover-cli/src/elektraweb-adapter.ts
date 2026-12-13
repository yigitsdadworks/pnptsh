import { z } from 'zod';
import {
  Decimal,
  Money,
  SUPPORTED_CURRENCY_CODES,
  type SupportedCurrency,
} from '@panoptesh/kernel';
import { getSharedPostgresPoolDriver, toDeterministicUuid } from '@panoptesh/db';

export type ElektraExportFormat = 'csv' | 'json';

export class ElektraExportValidationError extends Error {
  public readonly issues: readonly { path: string; message: string; rowIndex?: number }[];

  public constructor(
    message: string,
    issues: readonly { path: string; message: string; rowIndex?: number }[],
  ) {
    super(message);
    this.name = 'ElektraExportValidationError';
    this.issues = issues;
  }
}

// =============================================================================
// Strict Helpers (Zero Hardcoded Defaults)
// =============================================================================

const STRICT_ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const STRICT_DECIMAL_REGEX = /^-?\d+(?:\.\d{1,6})?$/;

function isValidIsoCalendarDate(raw: string): boolean {
  if (!STRICT_ISO_DATE_REGEX.test(raw)) return false;
  const [yStr, mStr, dStr] = raw.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() + 1 === m &&
    dt.getUTCDate() === d
  );
}

const strictNonEmptyString = (fieldLabel: string) =>
  z
    .string({
      required_error: `${fieldLabel} is required (zero defaults allowed)`,
      invalid_type_error: `${fieldLabel} must be a string`,
    })
    .transform((s) => s.trim())
    .refine((s) => s.length > 0, {
      message: `${fieldLabel} must not be blank`,
    });

const strictIsoDateSchema = (fieldLabel: string) =>
  strictNonEmptyString(fieldLabel).refine((s) => isValidIsoCalendarDate(s), {
    message: `${fieldLabel} must be a valid YYYY-MM-DD calendar date`,
  });

const strictCurrencySchema = z
  .string({
    required_error: 'currency is required (zero defaults allowed)',
  })
  .transform((s) => s.trim().toUpperCase())
  .refine(
    (s): s is SupportedCurrency =>
      (SUPPORTED_CURRENCY_CODES as readonly string[]).includes(s),
    {
      message: `currency must be one of ${SUPPORTED_CURRENCY_CODES.join(', ')}`,
    },
  );

function strictNonNegativeMoneyDecimalSchema(fieldLabel: string) {
  return z
    .union([z.string(), z.number()], {
      required_error: `${fieldLabel} is required (zero defaults allowed)`,
      invalid_type_error: `${fieldLabel} must be a decimal string or number`,
    })
    .transform((val, ctx) => {
      const normalized =
        typeof val === 'number'
          ? Number.isFinite(val)
            ? String(val)
            : ''
          : val.trim();
      if (!STRICT_DECIMAL_REGEX.test(normalized)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${fieldLabel} must be a valid finite decimal number (got '${String(val)}')`,
        });
        return z.NEVER;
      }
      const dec = new Decimal(normalized);
      if (dec.isNegative()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${fieldLabel} must be >= 0`,
        });
        return z.NEVER;
      }
      return dec.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN).toFixed(2);
    });
}

function strictPositiveMoneyDecimalSchema(fieldLabel: string) {
  return strictNonNegativeMoneyDecimalSchema(fieldLabel).refine(
    (v) => new Decimal(v).gt(0),
    { message: `${fieldLabel} must be > 0` },
  );
}

// =============================================================================
// RFC 4180 CSV Parser (supports comma `,` and semicolon `;` exports)
// =============================================================================

function detectCsvDelimiter(headerLine: string): ',' | ';' {
  let commaCount = 0;
  let semiCount = 0;
  let inQuotes = false;
  for (let i = 0; i < headerLine.length; i += 1) {
    const ch = headerLine[i];
    if (ch === '"') {
      if (inQuotes && headerLine[i + 1] === '"') {
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes) {
      if (ch === ',') commaCount += 1;
      if (ch === ';') semiCount += 1;
    }
  }
  return semiCount > commaCount ? ';' : ',';
}

export function parseElektraCsvRecords(rawCsv: string): Array<Record<string, string>> {
  const cleaned = rawCsv.replace(/^\uFEFF/, '');
  if (!cleaned.trim()) {
    throw new ElektraExportValidationError('ElektraWeb CSV export is empty.', [
      { path: 'csv', message: 'CSV content must not be empty' },
    ]);
  }

  const firstNewlineIdx = cleaned.search(/\r?\n/);
  const headerProbe = firstNewlineIdx === -1 ? cleaned : cleaned.slice(0, firstNewlineIdx);
  const delimiter = detectCsvDelimiter(headerProbe);

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          currentCell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === delimiter) {
      currentRow.push(currentCell);
      currentCell = '';
      continue;
    }
    if (ch === '\r' && cleaned[i + 1] === '\n') {
      i += 1;
      currentRow.push(currentCell);
      rows.push(currentRow);
      currentRow = [];
      currentCell = '';
      continue;
    }
    if (ch === '\n' || ch === '\r') {
      currentRow.push(currentCell);
      rows.push(currentRow);
      currentRow = [];
      currentCell = '';
      continue;
    }
    currentCell += ch;
  }

  if (inQuotes) {
    throw new ElektraExportValidationError('Malformed CSV: unterminated quoted field.', [
      { path: 'csv', message: 'Unterminated quote in CSV export' },
    ]);
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell);
    rows.push(currentRow);
  }

  const nonEmptyRows = rows.filter((r) => r.some((cell) => cell.trim().length > 0));
  if (nonEmptyRows.length < 2) {
    throw new ElektraExportValidationError(
      'ElektraWeb CSV export must contain a header row and at least one data row.',
      [{ path: 'csv', message: 'Expected header row + data rows' }],
    );
  }

  const headers = nonEmptyRows[0]!.map((h) => h.trim());
  if (headers.some((h) => h.length === 0)) {
    throw new ElektraExportValidationError('ElektraWeb CSV header contains blank column name.', [
      { path: 'csv.header', message: 'Header column names must not be blank' },
    ]);
  }

  const records: Array<Record<string, string>> = [];
  for (let rowIdx = 1; rowIdx < nonEmptyRows.length; rowIdx += 1) {
    const row = nonEmptyRows[rowIdx]!;
    if (row.length !== headers.length) {
      throw new ElektraExportValidationError(
        `CSV row ${rowIdx + 1} column count mismatch: expected ${headers.length}, got ${row.length}.`,
        [
          {
            path: `row[${rowIdx - 1}]`,
            message: `Expected ${headers.length} columns, got ${row.length}`,
            rowIndex: rowIdx - 1,
          },
        ],
      );
    }
    const obj: Record<string, string> = {};
    for (let colIdx = 0; colIdx < headers.length; colIdx += 1) {
      obj[headers[colIdx]!] = row[colIdx]!.trim();
    }
    records.push(obj);
  }

  return records;
}

function normalizeFieldKey(k: string): string {
  return k.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

function buildNormalizedLookup(rawObj: Record<string, unknown>): Map<string, unknown> {
  const map = new Map<string, unknown>();
  for (const [k, v] of Object.entries(rawObj)) {
    if (v === undefined || v === null) continue;
    if (typeof v === 'string' && v.trim() === '') continue;
    map.set(normalizeFieldKey(k), v);
  }
  return map;
}

function pickAlias(lookup: Map<string, unknown>, aliases: readonly string[]): unknown {
  for (const alias of aliases) {
    const norm = normalizeFieldKey(alias);
    if (lookup.has(norm)) {
      return lookup.get(norm);
    }
  }
  return undefined;
}

function decodeRawExportList(rawInput: string | readonly unknown[], format: ElektraExportFormat): unknown[] {
  if (Array.isArray(rawInput)) {
    return [...rawInput];
  }
  if (typeof rawInput !== 'string') {
    throw new ElektraExportValidationError('ElektraWeb export input must be a CSV/JSON string or record array.', [
      { path: 'input', message: 'Unsupported input type' },
    ]);
  }
  if (format === 'csv') {
    return parseElektraCsvRecords(rawInput);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawInput);
  } catch (err) {
    throw new ElektraExportValidationError(
      `Invalid JSON in ElektraWeb export: ${err instanceof Error ? err.message : String(err)}`,
      [{ path: 'json', message: 'Invalid JSON syntax' }],
    );
  }
  if (Array.isArray(parsed)) {
    return parsed;
  }
  if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    const candidateArray = obj['rows'] ?? obj['records'] ?? obj['data'] ?? obj['items'];
    if (Array.isArray(candidateArray)) {
      return candidateArray;
    }
  }
  throw new ElektraExportValidationError(
    'ElektraWeb JSON export must be a top-level array or an object with rows/records/data/items array.',
    [{ path: 'json', message: 'Expected JSON array of records' }],
  );
}

// =============================================================================
// 1. Guest Profiles Parser & Strict Zod Schema
// =============================================================================

export const ElektraGuestProfileZodSchema = z
  .object({
    guestExternalId: strictNonEmptyString('guestExternalId').optional(),
    firstName: strictNonEmptyString('firstName'),
    lastName: strictNonEmptyString('lastName'),
    tcknOrPassport: strictNonEmptyString('tcknOrPassport'),
    birthDate: strictIsoDateSchema('birthDate'),
    nationality: strictNonEmptyString('nationality')
      .transform((s) => s.toUpperCase())
      .refine((s) => /^[A-Z]{2,3}$/.test(s), {
        message: 'nationality must be an ISO-3166 alpha-2 or alpha-3 country code',
      }),
    gender: z
      .enum(['M', 'F'])
      .optional(),
    phone: strictNonEmptyString('phone').optional(),
    email: strictNonEmptyString('email')
      .refine((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s), {
        message: 'email must be a valid email address',
      })
      .optional(),
  })
  .superRefine((val, ctx) => {
    const isTurkish = val.nationality === 'TR' || val.nationality === 'TUR';
    if (isTurkish) {
      if (!/^[1-9]\d{10}$/.test(val.tcknOrPassport)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['tcknOrPassport'],
          message: 'Turkish citizen Guest Profile requires an 11-digit TCKN starting with 1-9',
        });
      }
    } else if (!/^[A-Z0-9-]{5,20}$/i.test(val.tcknOrPassport)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['tcknOrPassport'],
        message: 'Foreign Guest Profile requires a valid 5-20 char Passport/ID number',
      });
    }
  });

export type ParsedElektraGuestProfile = z.infer<typeof ElektraGuestProfileZodSchema>;

function mapRawToGuestProfileObject(raw: Record<string, unknown>): Record<string, unknown> {
  const lookup = buildNormalizedLookup(raw);
  const rawGender = pickAlias(lookup, ['Gender', 'gender', 'Cinsiyet']);
  const normalizedGender =
    typeof rawGender === 'string' ? rawGender.trim().toUpperCase() : rawGender;

  return {
    guestExternalId: pickAlias(lookup, ['GuestId', 'guestExternalId', 'MisafirId', 'ExternalId', 'Id']),
    firstName: pickAlias(lookup, ['FirstName', 'firstName', 'Ad', 'Adi']),
    lastName: pickAlias(lookup, ['LastName', 'lastName', 'Soyad', 'Soyadi']),
    tcknOrPassport: pickAlias(lookup, [
      'TCKN_Passport',
      'TCKN/Passport',
      'tcknOrPassport',
      'TCKN',
      'PassportNo',
      'Passport',
      'IdentityNo',
      'KimlikNo',
    ]),
    birthDate: pickAlias(lookup, ['DOB', 'BirthDate', 'birthDate', 'DogumTarihi']),
    nationality: pickAlias(lookup, ['Nationality', 'nationality', 'CitizenshipCountry', 'Uyruk', 'CountryCode']),
    ...(normalizedGender !== undefined ? { gender: normalizedGender } : {}),
    ...(pickAlias(lookup, ['Phone', 'phone', 'Telefon']) !== undefined
      ? { phone: String(pickAlias(lookup, ['Phone', 'phone', 'Telefon'])) }
      : {}),
    ...(pickAlias(lookup, ['Email', 'email', 'Eposta']) !== undefined
      ? { email: String(pickAlias(lookup, ['Email', 'email', 'Eposta'])) }
      : {}),
  };
}

export function parseElektraGuestProfilesExport(
  rawInput: string | readonly unknown[],
  format: ElektraExportFormat,
): readonly ParsedElektraGuestProfile[] {
  const rawRows = decodeRawExportList(rawInput, format);
  if (rawRows.length === 0) {
    throw new ElektraExportValidationError('Guest profile export contains 0 records.', [
      { path: 'guests', message: 'At least one guest profile record is required' },
    ]);
  }
  const issues: Array<{ path: string; message: string; rowIndex?: number }> = [];
  const out: ParsedElektraGuestProfile[] = [];

  for (let i = 0; i < rawRows.length; i += 1) {
    const row = rawRows[i];
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      issues.push({ path: `guests[${i}]`, message: 'Record must be an object', rowIndex: i });
      continue;
    }
    const candidate = mapRawToGuestProfileObject(row as Record<string, unknown>);
    const parsed = ElektraGuestProfileZodSchema.safeParse(candidate);
    if (!parsed.success) {
      for (const zErr of parsed.error.issues) {
        issues.push({
          path: `guests[${i}].${zErr.path.join('.')}`,
          message: zErr.message,
          rowIndex: i,
        });
      }
      continue;
    }
    out.push(parsed.data);
  }

  if (issues.length > 0) {
    throw new ElektraExportValidationError(
      `ElektraWeb Guest Profile export failed strict Zod validation (${issues.length} issue(s)).`,
      issues,
    );
  }
  return out;
}

// =============================================================================
// 2. Reservations Parser & Strict Zod Schema
// =============================================================================

export const ELEKTRA_RESERVATION_STATUSES = [
  'CONFIRMED',
  'CHECKED_IN',
  'CHECKED_OUT',
  'CANCELLED',
  'NO_SHOW',
] as const;

export const ElektraReservationZodSchema = z
  .object({
    pnrCode: strictNonEmptyString('pnrCode'),
    guestIdentity: strictNonEmptyString('guestIdentity'),
    agencyCode: strictNonEmptyString('agencyCode').transform((s) => s.toUpperCase()),
    roomTypeCode: strictNonEmptyString('roomTypeCode').transform((s) => s.toUpperCase()),
    boardCode: strictNonEmptyString('boardCode')
      .transform((s) => s.toUpperCase())
      .refine((s) => /^[A-Z0-9_]{2,16}$/.test(s), {
        message: 'boardCode must match /^[A-Z0-9_]{2,16}$/',
      }),
    rateAmount: strictNonNegativeMoneyDecimalSchema('rate'),
    currency: strictCurrencySchema,
    checkInDate: strictIsoDateSchema('checkIn'),
    checkOutDate: strictIsoDateSchema('checkOut'),
    status: strictNonEmptyString('status')
      .transform((s) => s.toUpperCase())
      .refine(
        (s): s is (typeof ELEKTRA_RESERVATION_STATUSES)[number] =>
          (ELEKTRA_RESERVATION_STATUSES as readonly string[]).includes(s),
        {
          message: `status must be one of ${ELEKTRA_RESERVATION_STATUSES.join(', ')}`,
        },
      ),
    roomNumber: strictNonEmptyString('roomNumber').optional(),
  })
  .superRefine((val, ctx) => {
    if (val.checkOutDate <= val.checkInDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['checkOutDate'],
        message: `checkOutDate (${val.checkOutDate}) must be strictly after checkInDate (${val.checkInDate})`,
      });
    }
  })
  .transform((val) => ({
    ...val,
    rateMoney: Money.from(val.rateAmount, val.currency),
  }));

export type ParsedElektraReservation = z.infer<typeof ElektraReservationZodSchema>;

function mapRawToReservationObject(raw: Record<string, unknown>): Record<string, unknown> {
  const lookup = buildNormalizedLookup(raw);
  return {
    pnrCode: pickAlias(lookup, ['PNR', 'pnrCode', 'ReservationNo', 'ResNo', 'VoucherNo']),
    guestIdentity: pickAlias(lookup, [
      'GuestIdentity',
      'TCKN_Passport',
      'TCKN/Passport',
      'tcknOrPassport',
      'GuestExternalId',
      'GuestId',
      'MisafirId',
    ]),
    agencyCode: pickAlias(lookup, ['Agency', 'AgencyCode', 'agencyCode', 'Acenta', 'MarketSegment']),
    roomTypeCode: pickAlias(lookup, ['RoomType', 'RoomTypeCode', 'roomTypeCode', 'OdaTipi', 'CategoryCode']),
    boardCode: pickAlias(lookup, ['Board', 'BoardCode', 'boardCode', 'Pansiyon', 'MealPlan']),
    rateAmount: pickAlias(lookup, ['Rate', 'rate', 'NightlyRate', 'AgreedRate', 'Fiyat']),
    currency: pickAlias(lookup, ['Currency', 'currency', 'Doviz']),
    checkInDate: pickAlias(lookup, ['CheckIn', 'CheckInDate', 'checkInDate', 'ArrivalDate', 'GirisTarihi']),
    checkOutDate: pickAlias(lookup, ['CheckOut', 'CheckOutDate', 'checkOutDate', 'DepartureDate', 'CikisTarihi']),
    status: pickAlias(lookup, ['Status', 'status', 'ReservationStatus', 'Durum']),
    ...(pickAlias(lookup, ['RoomNumber', 'roomNumber', 'OdaNo']) !== undefined
      ? { roomNumber: String(pickAlias(lookup, ['RoomNumber', 'roomNumber', 'OdaNo'])) }
      : {}),
  };
}

export function parseElektraReservationsExport(
  rawInput: string | readonly unknown[],
  format: ElektraExportFormat,
): readonly ParsedElektraReservation[] {
  const rawRows = decodeRawExportList(rawInput, format);
  if (rawRows.length === 0) {
    throw new ElektraExportValidationError('Reservation export contains 0 records.', [
      { path: 'reservations', message: 'At least one reservation record is required' },
    ]);
  }
  const issues: Array<{ path: string; message: string; rowIndex?: number }> = [];
  const out: ParsedElektraReservation[] = [];

  for (let i = 0; i < rawRows.length; i += 1) {
    const row = rawRows[i];
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      issues.push({ path: `reservations[${i}]`, message: 'Record must be an object', rowIndex: i });
      continue;
    }
    const candidate = mapRawToReservationObject(row as Record<string, unknown>);
    const parsed = ElektraReservationZodSchema.safeParse(candidate);
    if (!parsed.success) {
      for (const zErr of parsed.error.issues) {
        issues.push({
          path: `reservations[${i}].${zErr.path.join('.')}`,
          message: zErr.message,
          rowIndex: i,
        });
      }
      continue;
    }
    out.push(parsed.data);
  }

  if (issues.length > 0) {
    throw new ElektraExportValidationError(
      `ElektraWeb Reservation export failed strict Zod validation (${issues.length} issue(s)).`,
      issues,
    );
  }
  return out;
}

// =============================================================================
// 3. Open Folio Balances Parser & Strict Zod Schema
// =============================================================================

export const ElektraOpenFolioBalanceZodSchema = z
  .object({
    folioRef: strictNonEmptyString('folioRef'),
    businessDate: strictIsoDateSchema('businessDate'),
    departmentCode: strictNonEmptyString('departmentCode')
      .transform((s) => s.toUpperCase())
      .refine((s) => /^[A-Z0-9_.-]{2,32}$/.test(s), {
        message: 'departmentCode must match /^[A-Z0-9_.-]{2,32}$/',
      }),
    entryDirection: strictNonEmptyString('entryDirection')
      .transform((s) => s.toUpperCase())
      .refine((s): s is 'D' | 'C' => s === 'D' || s === 'C', {
        message: "entryDirection must be strictly 'D' (Debit) or 'C' (Credit)",
      }),
    currency: strictCurrencySchema,
    grossAmount: strictNonNegativeMoneyDecimalSchema('Gross'),
    vatAmount: strictNonNegativeMoneyDecimalSchema('VAT'),
    accommodationTaxAmount: strictNonNegativeMoneyDecimalSchema('AccommodationTax'),
    exchangeRateToTry: strictPositiveMoneyDecimalSchema('exchangeRateToTry').optional(),
  })
  .superRefine((val, ctx) => {
    const gross = new Decimal(val.grossAmount);
    const vat = new Decimal(val.vatAmount);
    const kv = new Decimal(val.accommodationTaxAmount);
    if (vat.plus(kv).gt(gross)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['grossAmount'],
        message: `Gross (${val.grossAmount}) cannot be less than VAT (${val.vatAmount}) + AccommodationTax (${val.accommodationTaxAmount})`,
      });
    }
    if (val.currency !== 'TRY' && !val.exchangeRateToTry) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['exchangeRateToTry'],
        message: `exchangeRateToTry is required when folio currency is ${val.currency} (zero hardcoded FX fallbacks)`,
      });
    }
  })
  .transform((val) => {
    const fxRate = val.currency === 'TRY' ? new Decimal(1) : new Decimal(val.exchangeRateToTry!);
    const grossTryStr = new Decimal(val.grossAmount)
      .times(fxRate)
      .toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN)
      .toFixed(2);
    const vatTryStr = new Decimal(val.vatAmount)
      .times(fxRate)
      .toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN)
      .toFixed(2);
    const kvTryStr = new Decimal(val.accommodationTaxAmount)
      .times(fxRate)
      .toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN)
      .toFixed(2);

    return {
      ...val,
      grossMoney: Money.from(val.grossAmount, val.currency),
      vatMoney: Money.from(val.vatAmount, val.currency),
      accommodationTaxMoney: Money.from(val.accommodationTaxAmount, val.currency),
      grossTryMoney: Money.from(grossTryStr, 'TRY'),
      vatTryMoney: Money.from(vatTryStr, 'TRY'),
      accommodationTaxTryMoney: Money.from(kvTryStr, 'TRY'),
    };
  });

export type ParsedElektraOpenFolioBalance = z.infer<typeof ElektraOpenFolioBalanceZodSchema>;

function mapRawToOpenFolioBalanceObject(raw: Record<string, unknown>): Record<string, unknown> {
  const lookup = buildNormalizedLookup(raw);
  const rawDir = pickAlias(lookup, ['EntryDirection', 'entryDirection', 'Direction', 'DC', 'BorcAlacak']);
  const dirMapped =
    typeof rawDir === 'string' && rawDir.trim().toUpperCase() === 'DEBIT'
      ? 'D'
      : typeof rawDir === 'string' && rawDir.trim().toUpperCase() === 'CREDIT'
        ? 'C'
        : rawDir;

  return {
    folioRef: pickAlias(lookup, ['FolioRef', 'folioRef', 'FolioId', 'PNR', 'ReservationNo']),
    businessDate: pickAlias(lookup, ['BusinessDate', 'businessDate', 'PostingDate', 'Tarih']),
    departmentCode: pickAlias(lookup, ['DepartmentCode', 'departmentCode', 'DeptCode', 'Departman']),
    entryDirection: dirMapped,
    currency: pickAlias(lookup, ['Currency', 'currency', 'Doviz']),
    grossAmount: pickAlias(lookup, ['Gross', 'GrossAmount', 'grossAmount', 'Tutar', 'GrossTry']),
    vatAmount: pickAlias(lookup, ['VAT', 'vatAmount', 'KDV', 'KdvAmount']),
    accommodationTaxAmount: pickAlias(lookup, [
      'AccommodationTax',
      'accommodationTaxAmount',
      'KonaklamaVergisi',
      'KV',
      'KvAmount',
    ]),
    ...(pickAlias(lookup, ['ExchangeRateToTry', 'exchangeRateToTry', 'FxRate', 'Kur']) !== undefined
      ? {
          exchangeRateToTry: pickAlias(lookup, [
            'ExchangeRateToTry',
            'exchangeRateToTry',
            'FxRate',
            'Kur',
          ]),
        }
      : {}),
  };
}

export function parseElektraOpenFolioBalancesExport(
  rawInput: string | readonly unknown[],
  format: ElektraExportFormat,
): readonly ParsedElektraOpenFolioBalance[] {
  const rawRows = decodeRawExportList(rawInput, format);
  if (rawRows.length === 0) {
    throw new ElektraExportValidationError('Open folio balances export contains 0 records.', [
      { path: 'folioBalances', message: 'At least one folio balance record is required' },
    ]);
  }
  const issues: Array<{ path: string; message: string; rowIndex?: number }> = [];
  const out: ParsedElektraOpenFolioBalance[] = [];

  for (let i = 0; i < rawRows.length; i += 1) {
    const row = rawRows[i];
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      issues.push({ path: `folioBalances[${i}]`, message: 'Record must be an object', rowIndex: i });
      continue;
    }
    const candidate = mapRawToOpenFolioBalanceObject(row as Record<string, unknown>);
    const parsed = ElektraOpenFolioBalanceZodSchema.safeParse(candidate);
    if (!parsed.success) {
      for (const zErr of parsed.error.issues) {
        issues.push({
          path: `folioBalances[${i}].${zErr.path.join('.')}`,
          message: zErr.message,
          rowIndex: i,
        });
      }
      continue;
    }
    out.push(parsed.data);
  }

  if (issues.length > 0) {
    throw new ElektraExportValidationError(
      `ElektraWeb Open Folio Balances export failed strict Zod validation (${issues.length} issue(s)).`,
      issues,
    );
  }
  return out;
}

// =============================================================================
// 4. Trial-Balance Parity Verification against Live PG public.folio_ledger_entry
// =============================================================================

export interface ElektraFolioTrialBalanceSummary {
  readonly rowCount: number;
  readonly debitTotalTry: string;
  readonly creditTotalTry: string;
  readonly netBalanceTry: string;
  readonly vatTotalTry: string;
  readonly accommodationTaxTotalTry: string;
  readonly isDebitsEqualCredits: boolean;
  readonly businessDates: readonly string[];
}

export function computeElektraFolioTrialBalanceSummary(
  rows: readonly ParsedElektraOpenFolioBalance[],
): ElektraFolioTrialBalanceSummary {
  let debit = Money.zero('TRY');
  let credit = Money.zero('TRY');
  let vat = Money.zero('TRY');
  let kv = Money.zero('TRY');
  const dates = new Set<string>();

  for (const r of rows) {
    dates.add(r.businessDate);
    if (r.entryDirection === 'D') {
      debit = debit.add(r.grossTryMoney);
    } else {
      credit = credit.add(r.grossTryMoney);
    }
    vat = vat.add(r.vatTryMoney);
    kv = kv.add(r.accommodationTaxTryMoney);
  }

  return {
    rowCount: rows.length,
    debitTotalTry: debit.format(),
    creditTotalTry: credit.format(),
    netBalanceTry: debit.subtract(credit).format(),
    vatTotalTry: vat.format(),
    accommodationTaxTotalTry: kv.format(),
    isDebitsEqualCredits: debit.minorUnits === credit.minorUnits,
    businessDates: Array.from(dates).sort(),
  };
}

export interface ElektraPgTrialBalanceParityReport {
  readonly tenantUuid: string;
  readonly businessDates: readonly string[];
  readonly elektra: ElektraFolioTrialBalanceSummary;
  readonly pg: {
    readonly rowCount: number;
    readonly debitTotalTry: string;
    readonly creditTotalTry: string;
    readonly netBalanceTry: string;
    readonly vatTotalTry: string;
    readonly accommodationTaxTotalTry: string;
  };
  readonly debitVarianceTry: string;
  readonly creditVarianceTry: string;
  readonly netVarianceTry: string;
  readonly vatVarianceTry: string;
  readonly accommodationTaxVarianceTry: string;
  readonly totalVarianceTry: string;
  readonly parityPassed: boolean;
}

export async function verifyElektraFolioTrialBalanceParityAsync(
  driver: ReturnType<typeof getSharedPostgresPoolDriver>,
  tenantId: string,
  folioBalances: readonly ParsedElektraOpenFolioBalance[],
): Promise<ElektraPgTrialBalanceParityReport> {
  const elektraSummary = computeElektraFolioTrialBalanceSummary(folioBalances);
  const tenantUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    tenantId,
  )
    ? tenantId
    : toDeterministicUuid('tenant', tenantId);

  const pgRes = await driver.withTenantTransaction(tenantUuid, async (tx) => {
    return tx.query<{
      row_count: string;
      debit_total: string;
      credit_total: string;
      vat_total: string;
      kv_total: string;
    }>(
      `SELECT COUNT(*)::text AS row_count,
              COALESCE(SUM(gross_amount_try) FILTER (WHERE entry_direction = 'D'), 0)::numeric(18,2)::text AS debit_total,
              COALESCE(SUM(gross_amount_try) FILTER (WHERE entry_direction = 'C'), 0)::numeric(18,2)::text AS credit_total,
              COALESCE(SUM(kdv_amount_try), 0)::numeric(18,2)::text AS vat_total,
              COALESCE(SUM(konaklama_tax_amt_try), 0)::numeric(18,2)::text AS kv_total
         FROM public.folio_ledger_entry
        WHERE tenant_id = $1::uuid
          AND business_date = ANY($2::date[])`,
      [tenantUuid, elektraSummary.businessDates],
    );
  });

  const pgRow = pgRes.rows[0] ?? {
    row_count: '0',
    debit_total: '0.00',
    credit_total: '0.00',
    vat_total: '0.00',
    kv_total: '0.00',
  };

  let elektraDebit = Money.zero('TRY');
  let elektraCredit = Money.zero('TRY');
  let elektraVat = Money.zero('TRY');
  let elektraKv = Money.zero('TRY');
  for (const r of folioBalances) {
    if (r.entryDirection === 'D') {
      elektraDebit = elektraDebit.add(r.grossTryMoney);
    } else {
      elektraCredit = elektraCredit.add(r.grossTryMoney);
    }
    elektraVat = elektraVat.add(r.vatTryMoney);
    elektraKv = elektraKv.add(r.accommodationTaxTryMoney);
  }

  const pgDebit = Money.from(pgRow.debit_total, 'TRY');
  const pgCredit = Money.from(pgRow.credit_total, 'TRY');
  const pgVat = Money.from(pgRow.vat_total, 'TRY');
  const pgKv = Money.from(pgRow.kv_total, 'TRY');

  const absDiff = (a: Money, b: Money): Money => {
    const diff = a.subtract(b);
    return diff.minorUnits < 0n ? Money.zero('TRY').subtract(diff) : diff;
  };

  const debitVariance = absDiff(elektraDebit, pgDebit);
  const creditVariance = absDiff(elektraCredit, pgCredit);
  const netVariance = absDiff(elektraDebit.subtract(elektraCredit), pgDebit.subtract(pgCredit));
  const vatVariance = absDiff(elektraVat, pgVat);
  const kvVariance = absDiff(elektraKv, pgKv);
  const totalVariance = debitVariance
    .add(creditVariance)
    .add(vatVariance)
    .add(kvVariance);

  const parityPassed =
    Number(pgRow.row_count) > 0 &&
    elektraSummary.isDebitsEqualCredits &&
    totalVariance.minorUnits === 0n &&
    netVariance.minorUnits === 0n;

  return {
    tenantUuid,
    businessDates: elektraSummary.businessDates,
    elektra: elektraSummary,
    pg: {
      rowCount: Number(pgRow.row_count),
      debitTotalTry: pgDebit.format(),
      creditTotalTry: pgCredit.format(),
      netBalanceTry: pgDebit.subtract(pgCredit).format(),
      vatTotalTry: pgVat.format(),
      accommodationTaxTotalTry: pgKv.format(),
    },
    debitVarianceTry: debitVariance.format(),
    creditVarianceTry: creditVariance.format(),
    netVarianceTry: netVariance.format(),
    vatVarianceTry: vatVariance.format(),
    accommodationTaxVarianceTry: kvVariance.format(),
    totalVarianceTry: totalVariance.format(),
    parityPassed,
  };
}
