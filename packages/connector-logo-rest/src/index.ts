import crypto from 'node:crypto';
import { Decimal, Money } from '@panoptesh/kernel';

// =============================================================================
// Types and Constants for Logo Tiger / Netsis / Bordro Plus REST API Connector
// =============================================================================

export type LogoVoucherType =
  | 'GL_VOUCHER'
  | 'SALES_INVOICE'
  | 'PURCHASE_INVOICE_KDV2'
  | 'BANK_WIRE_VOUCHER'
  | 'POS_SETTLEMENT_VOUCHER';

export type LogoOutboxStatus =
  | 'PENDING'
  | 'ACK_CREATED'
  | 'ACK_LOGICALREF_LINKED'
  | 'PRIOR_PERIOD_ADJUSTMENT_ROUTED'
  | 'FAILED_TIMEOUT_504'
  | 'UNCERTAIN'
  | 'REJECTED';

/**
 * Resolves whether Logo Tiger/Netsis auto-numbering (`NUMBER: '~'`) should be emitted.
 * Controlled by explicit option or `PANOPTESH_LOGO_AUTO_NUMBER` (default `true` so Logo
 * assigns legal sequential fiche/document numbers while `DOC_TRACK_NR` carries the
 * deterministic idempotency key; explicit `false` preserves PMS-derived 16-char `NUMBER`).
 */
export function resolveUseLogoAutoNumber(explicit?: boolean): boolean {
  if (typeof explicit === 'boolean') {
    return explicit;
  }
  const raw = (process.env['PANOPTESH_LOGO_AUTO_NUMBER'] ?? '').trim().toLowerCase();
  if (raw === 'false' || raw === '0' || raw === 'no' || raw === 'off') {
    return false;
  }
  return true;
}

export function resolveLogoPayloadNumber(docNumber: string, useLogoAutoNumber?: boolean): string {
  return resolveUseLogoAutoNumber(useLogoAutoNumber) ? '~' : docNumber.slice(0, 16);
}

export interface LogoRestVoucherResponse {
  readonly logicalRef: number;
  readonly docNumber: string | null;
  readonly status: 'CREATED' | 'FOUND_EXISTING' | 'ERROR';
  readonly errorMessage?: string | undefined;
}

export interface LogoDocumentReconciliationStatus {
  readonly logicalRef: number;
  readonly status: 'ISSUED' | 'REJECTED' | 'PENDING';
  readonly gibInvoiceNumber?: string | null | undefined;
  readonly gibEttnUuid?: string | null | undefined;
  readonly rejectionReason?: string | null | undefined;
  readonly evidenceRef?: string | null | undefined;
}

export interface LogoApiClient {
  getVoucherByDocNumber(docNumber: string): Promise<LogoRestVoucherResponse | null>;
  getSalesInvoiceByDocNumber?(docNumber: string): Promise<LogoRestVoucherResponse | null>;
  getPurchaseInvoiceByDocNumber?(docNumber: string): Promise<LogoRestVoucherResponse | null>;
  getSalesInvoiceStatusByLogicalRef?(logicalRef: number): Promise<LogoDocumentReconciliationStatus | null>;
  queryByDocTrackNr?(
    docTrackNr: string,
    resource?: 'glVouchers' | 'salesInvoices' | 'purchaseInvoices',
  ): Promise<LogoRestVoucherResponse | null>;
  postVoucher(endpoint: string, payload: Record<string, unknown>): Promise<LogoRestVoucherResponse>;
}

// =============================================================================
// Single-Source Logo Sales Invoice & e-Adisyon Field Map (W7-02.4)
// =============================================================================

export const LOGO_SALES_INVOICE_FIELD_MAP = {
  TYPE: 'TYPE',
  NUMBER: 'NUMBER',
  DATE: 'DATE',
  DOC_DATE: 'DOC_DATE',
  DOC_NUMBER: 'DOC_NUMBER',
  DOC_TRACK_NR: 'DOC_TRACK_NR',
  ARP_CODE: 'ARP_CODE',
  DOCUMENT_TYPE: 'DOCUMENT_TYPE',
  BUYER_TAX_ID: 'BUYER_TAX_ID',
  BUYER_TITLE: 'BUYER_TITLE',
  TRANSACTIONS: 'TRANSACTIONS',
  ITEMS: 'items',
  LINE_TYPE: 'TYPE',
  MASTER_CODE: 'MASTER_CODE',
  QUANTITY: 'QUANTITY',
  PRICE: 'PRICE',
  TOTAL: 'TOTAL',
  GROSS_TOTAL: 'GROSS_TOTAL',
  VAT_RATE: 'VAT_RATE',
  VAT_AMOUNT: 'VAT_AMOUNT',
  ADD_TAX_CODE: 'ADD_TAX_CODE',
  ADD_TAX_RATE: 'ADD_TAX_RATE',
  ADD_TAX_AMOUNT: 'ADD_TAX_AMOUNT',
  DESCRIPTION: 'DESCRIPTION',
  // e-Adisyon fields
  CHECK_ID: 'CHECK_ID',
  TABLE_NUMBER: 'TABLE_NUMBER',
  ITEM_NAME: 'ITEM_NAME',
} as const;

export interface LogoSalesInvoiceLineInput {
  readonly logoServiceCode: string;
  readonly description: string;
  readonly quantity?: string | number | undefined;
  readonly netTry: string | number;
  readonly kdvRatePct: string | number;
  readonly kdvTry: string | number;
  readonly kvRatePct: string | number;
  readonly kvTry: string | number;
  readonly grossTry: string | number;
}

export interface LogoSalesInvoiceInput {
  readonly docNumber: string;
  readonly invoiceDate: string;
  readonly documentType: string;
  readonly useLogoAutoNumber?: boolean | undefined;
  readonly buyer: {
    readonly arpCode: string;
    readonly taxIdOrTckn: string | null;
    readonly displayName: string | null;
  };
  readonly lines: readonly LogoSalesInvoiceLineInput[];
}

export interface LogoEAdisyonLineInput {
  readonly itemName: string;
  readonly quantity: number;
  readonly unitPriceTry: string | number;
  readonly kdvRatePct: string | number;
  readonly netAmountTry: string | number;
  readonly kdvAmountTry: string | number;
}

export interface LogoEAdisyonInput {
  readonly docNumber: string;
  readonly checkId: string;
  readonly businessDate: string;
  readonly tableNumber: string | null;
  readonly useLogoAutoNumber?: boolean | undefined;
  readonly lines: readonly LogoEAdisyonLineInput[];
}

function parseStrictNumericField(value: unknown, fieldName: string): Decimal {
  if (value === null || value === undefined || value === '') {
    throw new Error(`LOGO_INVOICE_LINE_INVALID: Missing required numeric field '${fieldName}'.`);
  }
  if (typeof value === 'number' && !Number.isFinite(value)) {
    throw new Error(`LOGO_INVOICE_LINE_INVALID: Non-finite numeric field '${fieldName}'.`);
  }
  if (typeof value !== 'number' && typeof value !== 'string') {
    throw new Error(`LOGO_INVOICE_LINE_INVALID: Invalid type for numeric field '${fieldName}'.`);
  }
  const str = typeof value === 'string' ? value.trim() : String(value);
  if (!str || !/^-?\d+(?:\.\d+)?$/.test(str)) {
    throw new Error(`LOGO_INVOICE_LINE_INVALID: Non-numeric value for '${fieldName}'.`);
  }
  const dec = new Decimal(str);
  if (!dec.isFinite()) {
    throw new Error(`LOGO_INVOICE_LINE_INVALID: Non-finite Decimal for '${fieldName}'.`);
  }
  return dec;
}

function decimalToExactJsonNumber(dec: Decimal): number {
  const normalized = dec.toDecimalPlaces(4, Decimal.ROUND_HALF_EVEN).toFixed();
  return Number(normalized);
}

/**
 * Multi-line Logo REST sales invoice payload builder (D7 / W7-02.4).
 * Never invents default tax rates or amounts; every numeric field is validated strictly.
 */
export function buildLogoSalesInvoicePayload(input: LogoSalesInvoiceInput): Record<string, unknown> {
  if (!input.docNumber || !input.docNumber.trim()) {
    throw new Error('LOGO_INVOICE_LINE_INVALID: Missing docNumber.');
  }
  if (!input.invoiceDate || !input.invoiceDate.trim()) {
    throw new Error('LOGO_INVOICE_LINE_INVALID: Missing invoiceDate.');
  }
  if (!input.buyer?.arpCode || !input.buyer.arpCode.trim()) {
    throw new Error('LOGO_INVOICE_LINE_INVALID: Missing buyer.arpCode.');
  }
  if (!Array.isArray(input.lines) || input.lines.length === 0) {
    throw new Error('LOGO_INVOICE_LINE_INVALID: At least one invoice line is required.');
  }

  const F = LOGO_SALES_INVOICE_FIELD_MAP;
  const docNumber = normalizePanopteshDocNumber(input.docNumber);

  const items = input.lines.map((line, idx) => {
    if (!line || typeof line !== 'object') {
      throw new Error(`LOGO_INVOICE_LINE_INVALID: Line ${idx} is not an object.`);
    }
    const serviceCode = typeof line.logoServiceCode === 'string' ? line.logoServiceCode.trim() : '';
    if (!serviceCode) {
      throw new Error(`LOGO_INVOICE_LINE_INVALID: Line ${idx} missing logoServiceCode.`);
    }
    const qtyDec =
      line.quantity !== undefined
        ? parseStrictNumericField(line.quantity, `lines[${idx}].quantity`)
        : new Decimal('1');
    if (qtyDec.lte(0)) {
      throw new Error(`LOGO_INVOICE_LINE_INVALID: Line ${idx} quantity must be positive.`);
    }
    const netDec = parseStrictNumericField(line.netTry, `lines[${idx}].netTry`);
    const unitPriceDec = qtyDec.equals(1) ? netDec : netDec.dividedBy(qtyDec);
    const kdvRateDec = parseStrictNumericField(line.kdvRatePct, `lines[${idx}].kdvRatePct`);
    const kdvDec = parseStrictNumericField(line.kdvTry, `lines[${idx}].kdvTry`);
    const kvRateDec = parseStrictNumericField(line.kvRatePct, `lines[${idx}].kvRatePct`);
    const kvDec = parseStrictNumericField(line.kvTry, `lines[${idx}].kvTry`);
    const grossDec = parseStrictNumericField(line.grossTry, `lines[${idx}].grossTry`);

    const row: Record<string, unknown> = {
      [F.LINE_TYPE]: 4,
      [F.MASTER_CODE]: serviceCode,
      [F.QUANTITY]: decimalToExactJsonNumber(qtyDec),
      [F.PRICE]: unitPriceDec.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN).toFixed(2),
      [F.TOTAL]: netDec.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN).toFixed(2),
      [F.GROSS_TOTAL]: grossDec.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN).toFixed(2),
      [F.VAT_RATE]: decimalToExactJsonNumber(kdvRateDec),
      [F.VAT_AMOUNT]: kdvDec.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN).toFixed(2),
      [F.ADD_TAX_RATE]: decimalToExactJsonNumber(kvRateDec),
      [F.ADD_TAX_AMOUNT]: kvDec.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN).toFixed(2),
      [F.DESCRIPTION]: (line.description || serviceCode).trim(),
    };
    if (kvRateDec.gt(0) || kvDec.gt(0)) {
      row[F.ADD_TAX_CODE] = '0059_KONAKLAMA';
    }
    return row;
  });

  const payload: Record<string, unknown> = {
    [F.TYPE]: 8,
    [F.NUMBER]: resolveLogoPayloadNumber(docNumber, input.useLogoAutoNumber),
    [F.DATE]: input.invoiceDate.slice(0, 10),
    [F.DOC_DATE]: input.invoiceDate.slice(0, 10),
    [F.DOC_NUMBER]: docNumber,
    [F.DOC_TRACK_NR]: docNumber,
    [F.ARP_CODE]: input.buyer.arpCode.trim(),
    [F.DOCUMENT_TYPE]: input.documentType,
    [F.TRANSACTIONS]: {
      [F.ITEMS]: items,
    },
  };
  if (input.buyer.taxIdOrTckn) {
    payload[F.BUYER_TAX_ID] = input.buyer.taxIdOrTckn.trim();
  }
  if (input.buyer.displayName) {
    payload[F.BUYER_TITLE] = input.buyer.displayName.trim();
  }
  return payload;
}

/**
 * Logo REST e-Adisyon payload builder (D7 / W7-02.4 step 7).
 * Uses LOGO_SALES_INVOICE_FIELD_MAP exclusively.
 */
export function buildLogoEAdisyonPayload(input: LogoEAdisyonInput): Record<string, unknown> {
  if (!input.docNumber || !input.docNumber.trim()) {
    throw new Error('LOGO_INVOICE_LINE_INVALID: Missing docNumber.');
  }
  if (!Array.isArray(input.lines) || input.lines.length === 0) {
    throw new Error('LOGO_INVOICE_LINE_INVALID: At least one e-Adisyon line is required.');
  }

  const F = LOGO_SALES_INVOICE_FIELD_MAP;
  const docNumber = normalizePanopteshDocNumber(input.docNumber);

  const items = input.lines.map((line, idx) => {
    const qtyDec = parseStrictNumericField(line.quantity, `lines[${idx}].quantity`);
    const unitDec = parseStrictNumericField(line.unitPriceTry, `lines[${idx}].unitPriceTry`);
    const kdvRateDec = parseStrictNumericField(line.kdvRatePct, `lines[${idx}].kdvRatePct`);
    const netDec = parseStrictNumericField(line.netAmountTry, `lines[${idx}].netAmountTry`);
    const kdvDec = parseStrictNumericField(line.kdvAmountTry, `lines[${idx}].kdvAmountTry`);
    return {
      [F.ITEM_NAME]: line.itemName,
      [F.QUANTITY]: decimalToExactJsonNumber(qtyDec),
      [F.PRICE]: unitDec.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN).toFixed(2),
      [F.TOTAL]: netDec.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN).toFixed(2),
      [F.VAT_RATE]: decimalToExactJsonNumber(kdvRateDec),
      [F.VAT_AMOUNT]: kdvDec.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN).toFixed(2),
    };
  });

  return {
    [F.NUMBER]: resolveLogoPayloadNumber(docNumber, input.useLogoAutoNumber),
    [F.DATE]: input.businessDate.slice(0, 10),
    [F.DOC_NUMBER]: docNumber,
    [F.DOC_TRACK_NR]: docNumber,
    [F.CHECK_ID]: input.checkId,
    [F.TABLE_NUMBER]: input.tableNumber,
    [F.TRANSACTIONS]: {
      [F.ITEMS]: items,
    },
  };
}

export interface LogoGlTransactionLine {
  readonly accountCode: string;
  readonly sign: 0 | 1; // 0 = Debit (Borç), 1 = Credit (Alacak)
  readonly lineMoney: Money;
  readonly lineDescription: string;
}

export interface PushGlMahsupVoucherInput {
  readonly panopteshExtRefUid: string;
  readonly voucherDate: Date;
  readonly journalDescription: string;
  readonly departmentCode?: string | undefined;
  readonly auxilCode?: string | undefined; // Logo SPECODE (Max 10 chars)
  readonly companyLockedUntilDate?: Date | undefined; // e-Defter locked date
  readonly useLogoAutoNumber?: boolean | undefined;
  readonly lines: readonly LogoGlTransactionLine[];
}

export interface PushGlMahsupVoucherResult {
  readonly status: LogoOutboxStatus;
  readonly docNumber: string;
  readonly logicalRef?: number | undefined;
  readonly isPeriodLocked: boolean;
  readonly adjustedPostingDate?: Date | undefined;
  readonly auxilCode: string;
  readonly payload?: Record<string, unknown> | undefined;
  readonly message: string;
}

export interface PushSalesInvoiceWithKonaklamaTaxInput {
  readonly invoiceId: string;
  readonly invoiceDate: Date;
  readonly arpCode: string; // Cari code e.g. "120.01.0042"
  readonly accommodationBaseMoney: Money;
  readonly statutoryKvRateDecimal: Decimal;
  readonly statutoryKdvRateDecimal: Decimal;
  readonly invoiceDescription: string;
  readonly auxilCode?: string | undefined;
  readonly konaklamaTaxGlCode?: string | undefined;
  readonly useLogoAutoNumber?: boolean | undefined;
}

export interface PushSalesInvoiceResult {
  readonly docNumber: string;
  readonly auxilCode: string;
  readonly accommodationBaseMoney: Money;
  readonly konaklamaTaxMoney: Money;
  readonly kdvTaxMoney: Money;
  readonly grossTotalMoney: Money;
  readonly payload: Record<string, unknown>;
  readonly status?: LogoOutboxStatus | undefined;
  readonly logicalRef?: number | undefined;
}

export interface PushForeignOtaKdv2ReverseChargeInput {
  readonly commissionReference: string;
  readonly invoiceDate: Date;
  readonly otaPartner: 'BOOKING_COM' | 'EXPEDIA' | 'HOTELBEDS_FOREIGN';
  readonly commissionBaseMoney: Money;
  readonly statutoryKdv2RateDecimal: Decimal;
  readonly auxilCode?: string | undefined;
  readonly useLogoAutoNumber?: boolean | undefined;
}

export interface PushForeignOtaKdv2Result {
  readonly docNumber: string;
  readonly otaArpCode: string;
  readonly commissionBaseMoney: Money;
  readonly reverseChargeKdv2Money: Money;
  readonly payload: Record<string, unknown>;
  readonly status?: LogoOutboxStatus | undefined;
  readonly logicalRef?: number | undefined;
}

export interface InboundBankWireItem {
  readonly wireId: string;
  readonly bankCode: string;
  readonly senderVknOrTckn: string;
  readonly senderTitle: string;
  readonly iban: string;
  readonly wireMoney: Money;
  readonly wireDate: Date;
  readonly referenceNumber: string;
  readonly description: string;
  readonly matchingTarget: 'TOUR_OPERATOR_RECEIVABLE' | 'DEVREMULK_SENET' | 'INDIVIDUAL_FOLIO';
  readonly openReceivableId?: string | undefined;
}

export interface EftPosTransactionLine {
  readonly authCode: string;
  readonly cardBrand: 'TROY' | 'VISA' | 'MASTERCARD' | 'AMEX';
  readonly lineMoney: Money;
  readonly commissionMoney: Money;
}

export interface EftPosSettlementBatch {
  readonly batchId: string;
  readonly posTerminalId: string;
  readonly merchantId: string;
  readonly bankCode: string;
  readonly settlementDate: Date;
  readonly grossMoney: Money;
  readonly feeMoney: Money;
  readonly netSettlementMoney: Money;
  readonly transactionLines: readonly EftPosTransactionLine[];
}

export interface BankWireAndPosIngestionResult {
  readonly processedWiresCount: number;
  readonly totalWireMoney: Money;
  readonly wireVouchersGenerated: readonly Record<string, unknown>[];
  readonly processedPosBatchesCount: number;
  readonly totalPosGrossMoney: Money;
  readonly totalPosFeeMoney: Money;
  readonly totalPosNetMoney: Money;
  readonly posJournalVouchers: readonly Record<string, unknown>[];
  readonly dispatchedLogicalRefs?: readonly number[] | undefined;
}

// =============================================================================
// Helper Utilities
// =============================================================================

/**
 * Normalizes UUID or external identifier to deterministic 32-char lowercase hex string.
 * Canonical 32-hex UUIDs (with or without hyphens) preserve their exact 32 hex chars.
 * All other identifiers (e.g. 'INV-2026-0001', composite idempotency keys) are hashed via
 * SHA-256 so docNumber.slice(0, 16) NEVER collides or zero-pads as "0000000000000000".
 */
export function normalizePanopteshDocNumber(refUid: string): string {
  const trimmed = refUid.trim();
  const uuidWithoutHyphens = trimmed.replace(/-/g, '');
  if (/^[0-9a-fA-F]{32}$/.test(uuidWithoutHyphens)) {
    return uuidWithoutHyphens.toLowerCase();
  }
  return crypto.createHash('sha256').update(trimmed).digest('hex').slice(0, 32);
}

export function isLogoUncertainTimeoutError(err: unknown): boolean {
  const errName = err instanceof Error ? err.name : '';
  const errMsg = err instanceof Error ? err.message : String(err);
  const errCode =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  const causeCode =
    typeof err === 'object' &&
    err !== null &&
    'cause' in err &&
    typeof (err as { cause?: unknown }).cause === 'object' &&
    (err as { cause?: unknown }).cause !== null &&
    'code' in ((err as { cause: Record<string, unknown> }).cause)
      ? String((err as { cause: { code?: unknown } }).cause.code ?? '')
      : '';
  const haystack = `${errName} ${errCode} ${causeCode} ${errMsg}`.toUpperCase();
  return (
    haystack.includes('504') ||
    haystack.includes('TIMEOUT') ||
    haystack.includes('ETIMEDOUT') ||
    haystack.includes('ABORTERROR') ||
    haystack.includes('ABORT_ERR') ||
    haystack.includes('SOCKET HANG UP') ||
    haystack.includes('ECONNRESET') ||
    haystack.includes('UND_ERR_SOCKET')
  );
}

/**
 * Strictly enforces Logo Tiger's 10-character AUXIL_CODE (SPECODE) limit.
 * Truncates or formats to at most 10 chars.
 */
export function sanitizeLogoAuxilCode(code?: string): string {
  const val = (code ?? 'PANOPTESH').trim();
  if (val.length > 10) {
    return val.slice(0, 10);
  }
  return val.length === 0 ? 'PANOPTESH' : val;
}

// =============================================================================
// 1. pushGlMahsupVoucher
// =============================================================================

/**
 * Maps USALI departmental journals to Logo glVouchers with:
 * - Strict 10-character AUXIL_CODE truncation/validation
 * - Deterministic 32-char hex DOC_NUMBER / DOC_TRACK_NR Query-Before-Retry idempotency
 * - e-Defter closed-period lock handling (routing to prior-period adjustment queue)
 */
export async function pushGlMahsupVoucher(
  input: PushGlMahsupVoucherInput,
  client: LogoApiClient,
): Promise<PushGlMahsupVoucherResult> {
  if (!client) {
    throw new Error('[LOGO_API_CLIENT_REQUIRED] Mandatory LogoApiClient instance is required for pushGlMahsupVoucher.');
  }
  const docNumber = normalizePanopteshDocNumber(input.panopteshExtRefUid);
  const auxilCode = sanitizeLogoAuxilCode(input.auxilCode ?? input.departmentCode);

  // 1. e-Defter Closed-Period Lock Verification
  if (input.companyLockedUntilDate && input.voucherDate.getTime() <= input.companyLockedUntilDate.getTime()) {
    // Sealed fiscal month: never mutate sealed e-Defter period!
    // Compute first available open date (day immediately following sealed date)
    const adjustedDate = new Date(input.companyLockedUntilDate.getTime() + 86400000);
    return {
      status: 'PRIOR_PERIOD_ADJUSTMENT_ROUTED',
      docNumber,
      isPeriodLocked: true,
      adjustedPostingDate: adjustedDate,
      auxilCode,
      message: `Voucher date ${input.voucherDate.toISOString().slice(0, 10)} falls within sealed e-Defter period (locked until ${input.companyLockedUntilDate.toISOString().slice(0, 10)}). Routed to Prior Period Adjustment Queue for open date ${adjustedDate.toISOString().slice(0, 10)}.`,
    };
  }

  // 2. Query-Before-Retry Idempotency Gate
  try {
    const existing = await client.getVoucherByDocNumber(docNumber);
    if (existing && existing.logicalRef > 0) {
      return {
        status: 'ACK_LOGICALREF_LINKED',
        docNumber,
        logicalRef: existing.logicalRef,
        isPeriodLocked: false,
        auxilCode,
        message: `Idempotent match: Voucher ${docNumber} already registered in Logo with logicalRef ${existing.logicalRef}.`,
      };
    }
  } catch (qErr: unknown) {
    const qMsg = qErr instanceof Error ? qErr.message : String(qErr);
    const qName = qErr instanceof Error ? qErr.name : '';
    if (qName === 'TimeoutError' || qName === 'AbortError' || /timeout|aborted|504/i.test(qMsg)) {
      return {
        status: 'FAILED_TIMEOUT_504',
        docNumber,
        isPeriodLocked: false,
        auxilCode,
        message: `Logo REST glVouchers pre-query timed out for ${docNumber}: ${qMsg}`,
      };
    }
    // O-P2-2: Zero blind POST after ANY non-404 pre-check failure (network, 5xx, auth, malformed).
    return {
      status: 'UNCERTAIN',
      docNumber,
      isPeriodLocked: false,
      auxilCode,
      message: `Logo REST glVouchers pre-query failed for ${docNumber} (zero blind POST): ${qMsg}`,
    };
  }

  // 3. Assemble Logo glVoucher Payload
  const items = input.lines.map((line) => {
    const isDebit = line.sign === 0;
    const debitVal = isDebit ? line.lineMoney.amount.toFixed(2) : '0.00';
    const creditVal = !isDebit ? line.lineMoney.amount.toFixed(2) : '0.00';
    return {
      GL_CODE: line.accountCode,
      SIGN: line.sign,
      DEBIT: debitVal,
      CREDIT: creditVal,
      DESCRIPTION: line.lineDescription,
    };
  });

  const payload: Record<string, unknown> = {
    TYPE: 1, // Mahsup Fişi (Standard GL Journal Voucher)
    NUMBER: resolveLogoPayloadNumber(docNumber, input.useLogoAutoNumber),
    DATE: input.voucherDate.toISOString().slice(0, 10),
    DOC_DATE: input.voucherDate.toISOString().slice(0, 10),
    DOC_NUMBER: docNumber,
    DOC_TRACK_NR: docNumber,
    AUXIL_CODE: auxilCode,
    NOTES1: input.journalDescription,
    DEPARTMENT: input.departmentCode ?? 'GENEL',
    TRANSACTIONS: {
      items,
    },
  };

  // 4. Dispatch via REST API client
  try {
    const response = await client.postVoucher('/api/v1/glVouchers', payload);
    return {
      status: 'ACK_CREATED',
      docNumber,
      logicalRef: response.logicalRef,
      isPeriodLocked: false,
      auxilCode,
      payload,
      message: `Successfully posted GL voucher ${docNumber} to Logo with logicalRef ${response.logicalRef}.`,
    };
  } catch (err: unknown) {
    if (isLogoUncertainTimeoutError(err)) {
      // HTTP 504 / Network Timeout / AbortError / Socket hangup: Perform Query-Before-Retry recovery
      try {
        const retryCheck = await client.getVoucherByDocNumber(docNumber);
        if (retryCheck && retryCheck.logicalRef > 0) {
          return {
            status: 'ACK_LOGICALREF_LINKED',
            docNumber,
            logicalRef: retryCheck.logicalRef,
            isPeriodLocked: false,
            auxilCode,
            payload,
            message: `HTTP 504 / timeout recovery: Voucher was successfully committed on Logo server with logicalRef ${retryCheck.logicalRef}.`,
          };
        }
      } catch {
        // Fall through to uncertain delivery status
      }
      return {
        status: 'FAILED_TIMEOUT_504',
        docNumber,
        isPeriodLocked: false,
        auxilCode,
        payload,
        message: `Logo API timeout/uncertain delivery on docNumber ${docNumber}. Marked UNCERTAIN_DELIVERY pending Query-Before-Retry reconciliation.`,
      };
    }
    throw err;
  }
}

// =============================================================================
// 2. pushSalesInvoiceWithKonaklamaTax
// =============================================================================

/**
 * Formats Logo sales invoice with ADD_TAX_CODE: "0059_KONAKLAMA" (Law 7194)
 * guaranteeing Konaklama Vergisi is posted on its own statutory tax line
 * and NEVER compounded into the KDV base.
 */
export function pushSalesInvoiceWithKonaklamaTax(
  input: PushSalesInvoiceWithKonaklamaTaxInput,
): PushSalesInvoiceResult {
  const docNumber = normalizePanopteshDocNumber(input.invoiceId);
  const auxilCode = sanitizeLogoAuxilCode(input.auxilCode);
  const kvRate = input.statutoryKvRateDecimal;
  const kdvRate = input.statutoryKdvRateDecimal;

  // Exact kuruş computation:
  // Base accommodation matrah
  const baseMoney = input.accommodationBaseMoney;

  // 2% Konaklama Vergisi calculated strictly on net base
  const kvMoney = baseMoney.multiply(kvRate);

  // KDV calculated strictly on net base (NEVER on base + KV)
  const kdvMoney = baseMoney.multiply(kdvRate);

  // Total Gross = base + KV + KDV
  const grossMoney = baseMoney.add(kvMoney).add(kdvMoney);

  const payload: Record<string, unknown> = {
    TYPE: 8, // Toptan / Perakende Satış Faturası
    NUMBER: resolveLogoPayloadNumber(docNumber, input.useLogoAutoNumber),
    DATE: input.invoiceDate.toISOString().slice(0, 10),
    DOC_DATE: input.invoiceDate.toISOString().slice(0, 10),
    DOC_NUMBER: docNumber,
    DOC_TRACK_NR: docNumber,
    AUXIL_CODE: auxilCode,
    ARP_CODE: input.arpCode,
    NOTES1: input.invoiceDescription,
    TRANSACTIONS: {
      items: [
        {
          TYPE: 4, // Service line (Hizmet)
          MASTER_CODE: 'SRV_ROOM_REV',
          GL_CODE1: '600.01.001', // Accommodation Revenue GL
          GL_CODE2: '391.01.010', // VAT Output GL
          QUANTITY: 1,
          PRICE: baseMoney.amount.toFixed(2),
          TOTAL: baseMoney.amount.toFixed(2),
          VAT_RATE: Number(kdvRate.times(100).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN).toString()),
          VAT_AMOUNT: kdvMoney.amount.toFixed(2),
          ADD_TAX_CODE: '0059_KONAKLAMA',
          ADD_TAX_RATE: Number(kvRate.times(100).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN).toString()),
          ADD_TAX_AMOUNT: kvMoney.amount.toFixed(2),
          ADD_TAX_GL_CODE: input.konaklamaTaxGlCode?.trim() || '360.02.001', // Accommodation Tax Liability GL (unified Tekduzen 360.02.001)
          DESCRIPTION: 'Konaklama Hizmet Bedeli',
        },
      ],
    },
  };

  return {
    docNumber,
    auxilCode,
    accommodationBaseMoney: baseMoney,
    konaklamaTaxMoney: kvMoney,
    kdvTaxMoney: kdvMoney,
    grossTotalMoney: grossMoney,
    payload,
  };
}

/**
 * Async wire-dispatch wrapper for `pushSalesInvoiceWithKonaklamaTax`:
 * Queries `client.getVoucherByDocNumber(docTrackNr)` for idempotency before calling
 * `client.postVoucher('/api/v1/salesInvoices', payload)`.
 */
export async function pushSalesInvoiceWithKonaklamaTaxAsync(
  input: PushSalesInvoiceWithKonaklamaTaxInput,
  client: LogoApiClient,
): Promise<PushSalesInvoiceResult> {
  if (!client) {
    throw new Error('[LOGO_API_CLIENT_REQUIRED] Mandatory LogoApiClient instance is required for pushSalesInvoiceWithKonaklamaTaxAsync.');
  }
  const built = pushSalesInvoiceWithKonaklamaTax(input);

  const existing = client.getSalesInvoiceByDocNumber
    ? await client.getSalesInvoiceByDocNumber(built.docNumber)
    : client.queryByDocTrackNr
      ? await client.queryByDocTrackNr(built.docNumber, 'salesInvoices')
      : await client.getVoucherByDocNumber(built.docNumber);
  if (existing && existing.logicalRef > 0) {
    return {
      ...built,
      status: 'ACK_LOGICALREF_LINKED',
      logicalRef: existing.logicalRef,
    };
  }

  const created = await client.postVoucher('/api/v1/salesInvoices', built.payload);
  return {
    ...built,
    status: 'ACK_CREATED',
    logicalRef: created.logicalRef,
  };
}

// =============================================================================
// 3. pushForeignOtaKdv2ReverseCharge
// =============================================================================

/**
 * Formats Logo purchaseInvoice (TYPE=4) for foreign OTA commissions (Booking.com BV, Expedia)
 * calculating 20% KDV-2 (Sorumlu Sıfatıyla KDV / KDVK Art. 9) with 10/10 full withholding.
 */
export function pushForeignOtaKdv2ReverseCharge(
  input: PushForeignOtaKdv2ReverseChargeInput,
): PushForeignOtaKdv2Result {
  const docNumber = normalizePanopteshDocNumber(input.commissionReference);
  const auxilCode = sanitizeLogoAuxilCode(input.auxilCode ?? 'OTA_KDV2');
  if (input.statutoryKdv2RateDecimal == null) {
    throw new Error(
      'LOGO_KDV2_RATE_REQUIRED: statutoryKdv2RateDecimal must be provided from statutory_tax_rate_schedule.',
    );
  }
  const kdv2Rate = input.statutoryKdv2RateDecimal;

  const arpCodeMap: Record<PushForeignOtaKdv2ReverseChargeInput['otaPartner'], string> = {
    BOOKING_COM: '320.09.BKG_BV',
    EXPEDIA: '320.09.EXPEDIA_INC',
    HOTELBEDS_FOREIGN: '320.09.HBEDS_SL',
  };
  const otaArpCode = arpCodeMap[input.otaPartner];

  const baseMoney = input.commissionBaseMoney;
  const kdv2Money = baseMoney.multiply(kdv2Rate);

  const payload: Record<string, unknown> = {
    TYPE: 4, // Hizmet Alış Faturası (Service Purchase Invoice)
    NUMBER: resolveLogoPayloadNumber(docNumber, input.useLogoAutoNumber),
    DATE: input.invoiceDate.toISOString().slice(0, 10),
    DOC_DATE: input.invoiceDate.toISOString().slice(0, 10),
    DOC_NUMBER: docNumber,
    DOC_TRACK_NR: docNumber,
    AUXIL_CODE: auxilCode,
    ARP_CODE: otaArpCode,
    NOTES1: `Foreign OTA Commission KDV-2 Reverse Charge: ${input.commissionReference}`,
    TRANSACTIONS: {
      items: [
        {
          TYPE: 4, // Service line
          MASTER_CODE: 'SRV_OTA_COMM',
          GL_CODE1: '760.03.001', // Marketing & Sales OTA Commission Expense
          GL_CODE2: '191.02.020', // Deductible Input VAT under KDV-2
          DEDUCTION_GL_CODE: '360.02.020', // Payable KDV-2 Reverse Charge Liability
          QUANTITY: 1,
          PRICE: baseMoney.amount.toFixed(2),
          TOTAL: baseMoney.amount.toFixed(2),
          VAT_RATE: Number(kdv2Rate.times(100).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN).toString()),
          VAT_AMOUNT: kdv2Money.amount.toFixed(2),
          CANDEDUCT: 1,
          DEDUCTION_PART1: 1, // Full 10/10 withholding
          DEDUCTION_PART2: 1,
          DESCRIPTION: 'Foreign OTA Intermediation Commission - KDV-2 Tevkifat',
        },
      ],
    },
  };

  return {
    docNumber,
    otaArpCode,
    commissionBaseMoney: baseMoney,
    reverseChargeKdv2Money: kdv2Money,
    payload,
  };
}

/**
 * Async wire-dispatch wrapper for `pushForeignOtaKdv2ReverseCharge`:
 * Queries `client.getVoucherByDocNumber(docTrackNr)` for idempotency before calling
 * `client.postVoucher('/api/v1/purchaseInvoices', payload)`.
 */
export async function pushForeignOtaKdv2ReverseChargeAsync(
  input: PushForeignOtaKdv2ReverseChargeInput,
  client: LogoApiClient,
): Promise<PushForeignOtaKdv2Result> {
  if (!client) {
    throw new Error('[LOGO_API_CLIENT_REQUIRED] Mandatory LogoApiClient instance is required for pushForeignOtaKdv2ReverseChargeAsync.');
  }
  const built = pushForeignOtaKdv2ReverseCharge(input);

  const existing = client.getPurchaseInvoiceByDocNumber
    ? await client.getPurchaseInvoiceByDocNumber(built.docNumber)
    : client.queryByDocTrackNr
      ? await client.queryByDocTrackNr(built.docNumber, 'purchaseInvoices')
      : await client.getVoucherByDocNumber(built.docNumber);
  if (existing && existing.logicalRef > 0) {
    return {
      ...built,
      status: 'ACK_LOGICALREF_LINKED',
      logicalRef: existing.logicalRef,
    };
  }

  const created = await client.postVoucher('/api/v1/purchaseInvoices', built.payload);
  return {
    ...built,
    status: 'ACK_CREATED',
    logicalRef: created.logicalRef,
  };
}

// =============================================================================
// 4. pullInboundBankWireAndEftPosBatch
// =============================================================================

/**
 * Ingests inbound 102 bank wire webhooks (matching B2B Tour Operator / Devremülk Senet receivables)
 * and daily EFT-POS settlement batches.
 */
export function pullInboundBankWireAndEftPosBatch(
  bankWires: readonly InboundBankWireItem[],
  posBatches: readonly EftPosSettlementBatch[],
): BankWireAndPosIngestionResult {
  const currency = bankWires.length > 0 ? bankWires[0]!.wireMoney.currency : 'TRY';

  let totalWireMoney = Money.zero(currency);
  const wireVouchers: Record<string, unknown>[] = [];

  for (const wire of bankWires) {
    totalWireMoney = totalWireMoney.add(wire.wireMoney);
    const docNumber = normalizePanopteshDocNumber(wire.wireId);

    // Target credit account mapping:
    let creditAccountCode = '120.02.999';
    let targetDesc = 'Tour Operator B2B Receivable';
    if (wire.matchingTarget === 'DEVREMULK_SENET') {
      creditAccountCode = '121.01.001';
      targetDesc = 'Devremülk Promissory Note (Senet) Collection';
    } else if (wire.matchingTarget === 'INDIVIDUAL_FOLIO') {
      creditAccountCode = '120.01.001';
      targetDesc = 'Individual Guest Prepayment / Folio Settlement';
    }

    const voucher: Record<string, unknown> = {
      TYPE: 1, // Mahsup / Banka Fişi
      DOC_NUMBER: docNumber,
      DATE: wire.wireDate.toISOString().slice(0, 10),
      AUXIL_CODE: 'BANK_102',
      NOTES1: `Inbound Wire: ${wire.bankCode} / Ref: ${wire.referenceNumber} - ${targetDesc}`,
      TRANSACTIONS: {
        items: [
          {
            GL_CODE: `102.${wire.bankCode}.001`, // Bank Account Debit
            SIGN: 0, // Debit
            AMOUNT: wire.wireMoney.amount.toFixed(2),
            DESCRIPTION: `Tahsilat - ${wire.senderTitle} - ${wire.iban}`,
          },
          {
            GL_CODE: creditAccountCode, // Receivable Credit
            SIGN: 1, // Credit
            AMOUNT: wire.wireMoney.amount.toFixed(2),
            DESCRIPTION: `Alacak Kapama - Ref: ${wire.openReceivableId ?? wire.referenceNumber}`,
          },
        ],
      },
    };
    wireVouchers.push(voucher);
  }

  let totalPosGrossMoney = Money.zero(currency);
  let totalPosFeeMoney = Money.zero(currency);
  let totalPosNetMoney = Money.zero(currency);
  const posJournals: Record<string, unknown>[] = [];

  for (const batch of posBatches) {
    totalPosGrossMoney = totalPosGrossMoney.add(batch.grossMoney);
    totalPosFeeMoney = totalPosFeeMoney.add(batch.feeMoney);
    totalPosNetMoney = totalPosNetMoney.add(batch.netSettlementMoney);

    const docNumber = normalizePanopteshDocNumber(batch.batchId);

    const journal: Record<string, unknown> = {
      TYPE: 1, // Mahsup Fişi
      DOC_NUMBER: docNumber,
      DATE: batch.settlementDate.toISOString().slice(0, 10),
      AUXIL_CODE: 'POS_EFT',
      NOTES1: `EFT-POS Gün Sonu Takas: ${batch.bankCode} Term: ${batch.posTerminalId}`,
      TRANSACTIONS: {
        items: [
          {
            GL_CODE: `102.${batch.bankCode}.001`, // Net settlement to Bank
            SIGN: 0,
            AMOUNT: batch.netSettlementMoney.amount.toFixed(2),
            DESCRIPTION: 'EFT-POS Net Takas Girişi',
          },
          {
            GL_CODE: '780.01.001', // POS Commission Financing Expense
            SIGN: 0,
            AMOUNT: batch.feeMoney.amount.toFixed(2),
            DESCRIPTION: 'EFT-POS Banka Komisyon Kesintisi',
          },
          {
            GL_CODE: '108.01.001', // Credit Card Receivables Clearance
            SIGN: 1,
            AMOUNT: batch.grossMoney.amount.toFixed(2),
            DESCRIPTION: 'EFT-POS Günlük Ciro Mahsubu',
          },
        ],
      },
    };
    posJournals.push(journal);
  }

  return {
    processedWiresCount: bankWires.length,
    totalWireMoney,
    wireVouchersGenerated: wireVouchers,
    processedPosBatchesCount: posBatches.length,
    totalPosGrossMoney,
    totalPosFeeMoney,
    totalPosNetMoney,
    posJournalVouchers: posJournals,
  };
}

/**
 * Async wire-dispatch wrapper for `pullInboundBankWireAndEftPosBatch`:
 * Checks `client.getVoucherByDocNumber(docTrackNr)` for idempotency before calling
 * `client.postVoucher('/api/v1/glVouchers', voucher)` for each wire and EFT-POS voucher.
 */
export async function pullInboundBankWireAndEftPosBatchAsync(
  bankWires: readonly InboundBankWireItem[],
  posBatches: readonly EftPosSettlementBatch[],
  client: LogoApiClient,
): Promise<BankWireAndPosIngestionResult> {
  if (!client) {
    throw new Error('[LOGO_API_CLIENT_REQUIRED] Mandatory LogoApiClient instance is required for pullInboundBankWireAndEftPosBatchAsync.');
  }
  const built = pullInboundBankWireAndEftPosBatch(bankWires, posBatches);

  const dispatchedLogicalRefs: number[] = [];
  const allVouchers = [...built.wireVouchersGenerated, ...built.posJournalVouchers];

  for (const voucher of allVouchers) {
    const docTrackNr = String(voucher['DOC_NUMBER'] ?? voucher['DOC_TRACK_NR'] ?? '');
    const existing = docTrackNr ? await client.getVoucherByDocNumber(docTrackNr) : null;
    if (existing && existing.logicalRef > 0) {
      dispatchedLogicalRefs.push(existing.logicalRef);
    } else {
      const created = await client.postVoucher('/api/v1/glVouchers', voucher);
      dispatchedLogicalRefs.push(created.logicalRef);
    }
  }

  return {
    ...built,
    dispatchedLogicalRefs,
  };
}

// =============================================================================
// 5. Concrete HttpLogoRestApiClient (OAuth2 + Query-Before-Retry + REST POST)
// =============================================================================

export interface HttpLogoRestApiClientConfig {
  readonly baseUrl: string;
  readonly username?: string | undefined;
  readonly password?: string | undefined;
  readonly firmNr?: string | undefined;
  readonly periodNr?: string | undefined;
  readonly staticAccessToken?: string | undefined;
  readonly fetchImpl?: typeof fetch | undefined;
  /** Per-request HTTP timeout in milliseconds (default 15_000). Enforced via AbortSignal.timeout(). */
  readonly timeoutMs?: number | undefined;
  /** When true (e.g. endpoint loaded from DB credential row), never fall back to PANOPTESH_LOGO_USERNAME/PASSWORD env vars. */
  readonly disableEnvCredentialFallback?: boolean | undefined;
}

export interface LogoGiderPusulasiInput {
  readonly docTrackNr: string;
  readonly businessDate: string;
  readonly documentType: string;
  readonly statutoryBasis?: string | undefined;
  readonly muhtasarCode?: string | undefined;
  readonly contractNumber?: string | undefined;
  readonly recipientArpCode?: string | undefined;
  readonly recipientTitle?: string | undefined;
  readonly recipientTaxOrTckn?: string | undefined;
  readonly grossAmountTry: string | number;
  readonly withholdingTaxTry: string | number;
  readonly netPayableTry: string | number;
  readonly description?: string | undefined;
  readonly useLogoAutoNumber?: boolean | undefined;
}

export interface LogoGiderPusulasiPushResult {
  readonly status: 'ACK_CREATED' | 'ACK_LOGICALREF_LINKED' | 'FAILED_TIMEOUT_504' | 'UNCERTAIN' | 'REJECTED';
  readonly docTrackNr: string;
  readonly logicalRef?: number | undefined;
  readonly giderPusulasiNumber?: string | null | undefined;
  readonly payload: Record<string, unknown>;
  readonly message: string;
}

export function buildLogoGiderPusulasiPayload(
  input: LogoGiderPusulasiInput,
): Record<string, unknown> {
  const docTrackNr = String(input.docTrackNr ?? '').trim();
  if (!docTrackNr) {
    throw new Error('LOGO_GIDER_PUSULASI_DOC_TRACK_NR_REQUIRED');
  }
  const businessDate = String(input.businessDate ?? '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(businessDate)) {
    throw new Error(`LOGO_GIDER_PUSULASI_INVALID_DATE: '${input.businessDate}'`);
  }
  const grossDec = parseStrictNumericField(input.grossAmountTry, 'grossAmountTry');
  const withholdingDec = parseStrictNumericField(input.withholdingTaxTry, 'withholdingTaxTry');
  const netDec = parseStrictNumericField(input.netPayableTry, 'netPayableTry');
  if (grossDec.lte(0) || netDec.lte(0) || withholdingDec.lt(0)) {
    throw new Error(
      `LOGO_GIDER_PUSULASI_INVALID_AMOUNTS: gross=${grossDec.toFixed(2)}, withholding=${withholdingDec.toFixed(2)}, net=${netDec.toFixed(2)}`,
    );
  }
  const normalizedDoc = normalizePanopteshDocNumber(docTrackNr);
  const desc = (
    input.description?.trim() ||
    `Gider Pusulası (${input.documentType}${input.contractNumber ? ` / ${input.contractNumber}` : ''})`
  ).slice(0, 200);

  return {
    TYPE: 4, // Logo Tiger / Netsis Purchase Invoice Type 4 — Gider Pusulası (VUK Art. 234)
    NUMBER: resolveLogoPayloadNumber(normalizedDoc, input.useLogoAutoNumber),
    DATE: businessDate,
    DOC_DATE: businessDate,
    DOC_NUMBER: docTrackNr.slice(0, 32),
    DOC_TRACK_NR: docTrackNr.slice(0, 32),
    DOCUMENT_TYPE: input.documentType || 'GIDER_PUSULASI',
    ...(input.statutoryBasis ? { STATUTORY_BASIS: input.statutoryBasis } : {}),
    ...(input.muhtasarCode ? { MUHTASAR_CODE: input.muhtasarCode } : {}),
    ...(input.recipientArpCode ? { ARP_CODE: input.recipientArpCode } : {}),
    ...(input.recipientTitle ? { ARP_TITLE: input.recipientTitle } : {}),
    ...(input.recipientTaxOrTckn ? { TAX_ID: input.recipientTaxOrTckn } : {}),
    GROSS_TOTAL: Number(grossDec.toFixed(2)),
    WITHHOLDING_TAX_TOTAL: Number(withholdingDec.toFixed(2)),
    NET_TOTAL: Number(netDec.toFixed(2)),
    NOTES1: desc,
    TRANSACTIONS: {
      items: [
        {
          TYPE: 4, // Service / Expense line
          MASTER_CODE: input.muhtasarCode === '041' ? 'GP_RENTAL_041' : 'GP_CAYMA_REFUND',
          QUANTITY: 1,
          PRICE: Number(grossDec.toFixed(2)),
          TOTAL: Number(grossDec.toFixed(2)),
          GROSS_TOTAL: Number(grossDec.toFixed(2)),
          WITHHOLDING_TAX_AMOUNT: Number(withholdingDec.toFixed(2)),
          NET_TOTAL: Number(netDec.toFixed(2)),
          DESCRIPTION: desc,
        },
      ],
    },
  };
}

/**
 * Dispatches a VUK Art. 234 Gider Pusulası voucher to Logo REST `/api/v1/purchaseInvoices`
 * (TYPE: 4) with `DOC_TRACK_NR` query-before-post idempotency and timeout classification.
 */
export async function pushGiderPusulasiVoucher(
  input: LogoGiderPusulasiInput,
  client: LogoApiClient,
): Promise<LogoGiderPusulasiPushResult> {
  if (!client) {
    throw new Error('[LOGO_API_CLIENT_REQUIRED] Mandatory LogoApiClient instance is required for pushGiderPusulasiVoucher.');
  }
  const payload = buildLogoGiderPusulasiPayload(input);
  const docTrackNr = String(payload['DOC_TRACK_NR']);
  const normalizeLogoAssignedDocNumber = (raw: string | null | undefined): string | null => {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    return trimmed.length > 0 && trimmed !== docTrackNr ? trimmed : null;
  };

  // 1. Query-before-post idempotency on purchaseInvoices by DOC_TRACK_NR
  try {
    const existing = client.getPurchaseInvoiceByDocNumber
      ? await client.getPurchaseInvoiceByDocNumber(docTrackNr)
      : client.queryByDocTrackNr
        ? await client.queryByDocTrackNr(docTrackNr, 'purchaseInvoices')
        : null;
    if (existing && existing.logicalRef > 0) {
      return {
        status: 'ACK_LOGICALREF_LINKED',
        docTrackNr,
        logicalRef: existing.logicalRef,
        giderPusulasiNumber: normalizeLogoAssignedDocNumber(existing.docNumber),
        payload,
        message: `Idempotent match: Gider Pusulası ${docTrackNr} already exists in Logo purchaseInvoices with logicalRef ${existing.logicalRef}.`,
      };
    }
  } catch (qErr) {
    const qMsg = qErr instanceof Error ? qErr.message : String(qErr);
    const qName = qErr instanceof Error ? qErr.name : '';
    if (qName === 'TimeoutError' || qName === 'AbortError' || /timeout|aborted|504/i.test(qMsg)) {
      return {
        status: 'FAILED_TIMEOUT_504',
        docTrackNr,
        payload,
        message: `Logo REST purchaseInvoices pre-query timed out for ${docTrackNr}: ${qMsg}`,
      };
    }
    // O-P2-2: Zero blind POST after ANY non-404 pre-check failure (network, 5xx, auth, malformed).
    // Return UNCERTAIN so the outbox transitions to UNCERTAIN_DELIVERY for manual reconciliation.
    return {
      status: 'UNCERTAIN',
      docTrackNr,
      payload,
      message: `Logo REST purchaseInvoices pre-query failed for ${docTrackNr} (zero blind POST): ${qMsg}`,
    };
  }

  // 2. POST to /api/v1/purchaseInvoices
  try {
    const created = await client.postVoucher('/api/v1/purchaseInvoices', payload);
    return {
      status: 'ACK_CREATED',
      docTrackNr,
      logicalRef: created.logicalRef,
      giderPusulasiNumber: normalizeLogoAssignedDocNumber(created.docNumber),
      payload,
      message: `Created Gider Pusulası voucher in Logo purchaseInvoices (logicalRef=${created.logicalRef}).`,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    const errName = err instanceof Error ? err.name : '';
    if (errName === 'TimeoutError' || errName === 'AbortError' || /timeout|aborted|504/i.test(errMsg)) {
      return {
        status: 'FAILED_TIMEOUT_504',
        docTrackNr,
        payload,
        message: `Logo REST POST /api/v1/purchaseInvoices timed out for ${docTrackNr}: ${errMsg}`,
      };
    }
    return {
      status: 'REJECTED',
      docTrackNr,
      payload,
      message: errMsg,
    };
  }
}

/**
 * Concrete HTTP REST client for Logo Tiger / Netsis REST Services (`/api/v1/token`,
 * `/api/v1/glVouchers`, `/api/v1/salesInvoices`, `/api/v1/purchaseInvoices`).
 */
export class HttpLogoRestApiClient implements LogoApiClient {
  private readonly baseUrl: string;
  private readonly username: string;
  private readonly password: string;
  private readonly firmNr: string;
  private readonly periodNr: string | undefined;
  private readonly timeoutMs: number;
  private accessToken: string | undefined;
  private tokenExpiresAtMs = 0;
  private readonly fetchFn: typeof fetch;

  constructor(config: HttpLogoRestApiClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
    this.username =
      config.username !== undefined
        ? config.username
        : config.disableEnvCredentialFallback
          ? ''
          : (process.env['PANOPTESH_LOGO_USERNAME'] ?? '');
    this.password =
      config.password !== undefined
        ? config.password
        : config.disableEnvCredentialFallback
          ? ''
          : (process.env['PANOPTESH_LOGO_PASSWORD'] ?? '');
    const resolvedFirmNr = (
      config.firmNr !== undefined
        ? config.firmNr
        : config.disableEnvCredentialFallback
          ? ''
          : (process.env['PANOPTESH_LOGO_FIRM_NR'] ?? '')
    ).trim();
    if (!resolvedFirmNr) {
      throw new Error('LOGO_FIRM_NR_NOT_CONFIGURED');
    }
    this.firmNr = resolvedFirmNr;
    const resolvedPeriodNr = (
      config.periodNr !== undefined
        ? config.periodNr
        : config.disableEnvCredentialFallback
          ? ''
          : (process.env['PANOPTESH_LOGO_PERIOD_NR'] ?? '')
    ).trim();
    this.periodNr = resolvedPeriodNr || undefined;
    const parsedTimeout = Number(config.timeoutMs ?? 15_000);
    this.timeoutMs =
      Number.isFinite(parsedTimeout) && parsedTimeout > 0 ? Math.floor(parsedTimeout) : 15_000;
    this.accessToken = config.staticAccessToken;
    if (config.staticAccessToken) {
      this.tokenExpiresAtMs = Date.now() + 3600 * 1000;
    }
    this.fetchFn = config.fetchImpl ?? globalThis.fetch;
  }

  async acquireOAuth2Token(): Promise<string> {
    if (this.accessToken && Date.now() < this.tokenExpiresAtMs) {
      return this.accessToken;
    }

    if (!this.username || !this.password) {
      throw new Error(
        '[LOGO_OAUTH_CREDENTIALS_REQUIRED] HttpLogoRestApiClient requires username/password or staticAccessToken.',
      );
    }

    const periodParam = this.periodNr ? `&periodno=${encodeURIComponent(this.periodNr)}` : '';
    const response = await this.fetchFn(`${this.baseUrl}/api/v1/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: `grant_type=password&username=${encodeURIComponent(this.username)}&password=${encodeURIComponent(this.password)}&firmno=${encodeURIComponent(this.firmNr)}${periodParam}`,
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (!response.ok) {
      throw new Error(`Logo REST OAuth2 token acquisition failed with HTTP ${response.status}`);
    }

    const data = (await response.json()) as { access_token?: string; expires_in?: number };
    const token = data.access_token?.trim();
    if (!token) {
      throw new Error('[LOGO_OAUTH_TOKEN_MISSING] Logo REST /api/v1/token response omitted access_token.');
    }
    this.accessToken = token;
    this.tokenExpiresAtMs = Date.now() + Math.max(10, Number(data.expires_in ?? 3600) - 30) * 1000;
    return token;
  }

  async queryByDocTrackNr(
    docTrackNr: string,
    resource: 'glVouchers' | 'salesInvoices' | 'purchaseInvoices' = 'glVouchers',
  ): Promise<LogoRestVoucherResponse | null> {
    let token = await this.acquireOAuth2Token();
    const escaped = docTrackNr.replace(/'/g, "''");
    const qExpr = `DOC_TRACK_NR='${escaped}'`;
    const url = `${this.baseUrl}/api/v1/${resource}?q=${encodeURIComponent(qExpr)}`;

    let response = await this.fetchFn(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (response.status === 401) {
      this.accessToken = undefined;
      this.tokenExpiresAtMs = 0;
      token = await this.acquireOAuth2Token();
      response = await this.fetchFn(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    }

    if (!response.ok) {
      if (response.status === 404) {
        return null;
      }
      throw new Error(`Logo REST GET ${resource} failed with HTTP ${response.status}`);
    }

    const body = (await response.json()) as {
      items?: Array<{ INTERNAL_REFERENCE?: number; LOGICALREF?: number; DOC_NUMBER?: string; docNumber?: string }>;
      INTERNAL_REFERENCE?: number;
      LOGICALREF?: number;
      logicalRef?: number;
      DOC_NUMBER?: string;
      docNumber?: string;
    };

    if (Array.isArray(body.items) && body.items.length > 0) {
      const first = body.items[0]!;
      const ref = first.INTERNAL_REFERENCE ?? first.LOGICALREF ?? 0;
      if (ref > 0) {
        const rawFirstDoc =
          typeof first.DOC_NUMBER === 'string'
            ? first.DOC_NUMBER.trim()
            : typeof first.docNumber === 'string'
              ? first.docNumber.trim()
              : '';
        return {
          logicalRef: ref,
          docNumber: rawFirstDoc.length > 0 && rawFirstDoc !== docTrackNr ? rawFirstDoc : null,
          status: 'FOUND_EXISTING',
        };
      }
      return null;
    }

    const directRef = body.logicalRef ?? body.INTERNAL_REFERENCE ?? body.LOGICALREF ?? 0;
    if (directRef > 0) {
      const rawDirectDoc =
        typeof body.DOC_NUMBER === 'string'
          ? body.DOC_NUMBER.trim()
          : typeof body.docNumber === 'string'
            ? body.docNumber.trim()
            : '';
      return {
        logicalRef: directRef,
        docNumber: rawDirectDoc.length > 0 && rawDirectDoc !== docTrackNr ? rawDirectDoc : null,
        status: 'FOUND_EXISTING',
      };
    }

    return null;
  }

  async getVoucherByDocNumber(docNumber: string): Promise<LogoRestVoucherResponse | null> {
    return this.queryByDocTrackNr(docNumber, 'glVouchers');
  }

  async getSalesInvoiceByDocNumber(docNumber: string): Promise<LogoRestVoucherResponse | null> {
    return this.queryByDocTrackNr(docNumber, 'salesInvoices');
  }

  async getPurchaseInvoiceByDocNumber(docNumber: string): Promise<LogoRestVoucherResponse | null> {
    return this.queryByDocTrackNr(docNumber, 'purchaseInvoices');
  }

  async getSalesInvoiceStatusByLogicalRef(
    logicalRef: number,
  ): Promise<LogoDocumentReconciliationStatus | null> {
    if (!Number.isInteger(logicalRef) || logicalRef <= 0) {
      return null;
    }
    let token = await this.acquireOAuth2Token();
    const url = `${this.baseUrl}/api/v1/salesInvoices/${logicalRef}`;
    let response = await this.fetchFn(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (response.status === 401) {
      this.accessToken = undefined;
      this.tokenExpiresAtMs = 0;
      token = await this.acquireOAuth2Token();
      response = await this.fetchFn(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    }
    if (response.status === 404) return null;
    if (!response.ok) {
      throw new Error(`Logo REST GET salesInvoices/${logicalRef} failed with HTTP ${response.status}`);
    }
    const body = (await response.json()) as Record<string, unknown>;
    const rawStatus = String(
      body['EDOC_STATUS'] ?? body['EINVOICE_STATUS'] ?? body['GIB_STATUS'] ?? body['status'] ?? '',
    )
      .trim()
      .toUpperCase();
    const gibInvoiceNumber =
      typeof body['GIB_INVOICE_NUMBER'] === 'string'
        ? body['GIB_INVOICE_NUMBER'].trim()
        : typeof body['FICHENO'] === 'string' && /^[A-Z0-9]{3}20[0-9]{2}[0-9]{9}$/.test(body['FICHENO'].trim())
          ? body['FICHENO'].trim()
          : typeof body['gibInvoiceNumber'] === 'string'
            ? body['gibInvoiceNumber'].trim()
            : null;
    const gibEttnUuid =
      typeof body['GUID'] === 'string'
        ? body['GUID'].trim()
        : typeof body['ETTN'] === 'string'
          ? body['ETTN'].trim()
          : typeof body['gibEttnUuid'] === 'string'
            ? body['gibEttnUuid'].trim()
            : null;
    const rejectionReason =
      typeof body['REJECTION_REASON'] === 'string'
        ? body['REJECTION_REASON'].trim()
        : typeof body['rejectionReason'] === 'string'
          ? body['rejectionReason'].trim()
          : null;

    const status: 'ISSUED' | 'REJECTED' | 'PENDING' =
      rawStatus === 'REJECTED' || rawStatus === 'ERROR' || Boolean(rejectionReason)
        ? 'REJECTED'
        : rawStatus === 'ISSUED' || rawStatus === 'APPROVED' || (Boolean(gibInvoiceNumber) && Boolean(gibEttnUuid))
          ? 'ISSUED'
          : 'PENDING';

    return {
      logicalRef,
      status,
      gibInvoiceNumber,
      gibEttnUuid,
      rejectionReason,
      evidenceRef: `LOGO_POLL:${logicalRef}`,
    };
  }

  async postVoucher(
    endpoint: string,
    payload: Record<string, unknown>,
  ): Promise<LogoRestVoucherResponse> {
    let token = await this.acquireOAuth2Token();
    const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const url = `${this.baseUrl}${normalizedEndpoint}`;

    let response = await this.fetchFn(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (response.status === 401) {
      this.accessToken = undefined;
      this.tokenExpiresAtMs = 0;
      token = await this.acquireOAuth2Token();
      response = await this.fetchFn(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    }

    if (response.status === 504) {
      throw new Error('HTTP 504 Gateway Timeout');
    }

    if (!response.ok) {
      throw new Error(`Logo REST POST ${normalizedEndpoint} failed with HTTP ${response.status}`);
    }

    const body = (await response.json()) as {
      INTERNAL_REFERENCE?: number;
      LOGICALREF?: number;
      logicalRef?: number;
      DOC_NUMBER?: string;
      docNumber?: string;
    };

    const logicalRef = body.logicalRef ?? body.INTERNAL_REFERENCE ?? body.LOGICALREF;
    if (typeof logicalRef !== 'number' || !Number.isFinite(logicalRef) || logicalRef <= 0) {
      throw new Error(
        `[LOGO_MISSING_LOGICAL_REF] Logo REST POST ${normalizedEndpoint} response missing positive logicalRef / INTERNAL_REFERENCE.`,
      );
    }
    const rawDocNum =
      typeof body.docNumber === 'string' && body.docNumber.trim().length > 0
        ? body.docNumber.trim()
        : typeof body.DOC_NUMBER === 'string' && body.DOC_NUMBER.trim().length > 0
          ? body.DOC_NUMBER.trim()
          : null;
    const payloadTrackNr = typeof payload['DOC_TRACK_NR'] === 'string' ? payload['DOC_TRACK_NR'].trim() : '';
    const docNumber = rawDocNum && rawDocNum !== payloadTrackNr ? rawDocNum : null;

    return {
      logicalRef,
      docNumber,
      status: 'CREATED',
    };
  }

  async pushGiderPusulasiVoucher(
    input: LogoGiderPusulasiInput,
  ): Promise<LogoGiderPusulasiPushResult> {
    return pushGiderPusulasiVoucher(input, this);
  }
}
