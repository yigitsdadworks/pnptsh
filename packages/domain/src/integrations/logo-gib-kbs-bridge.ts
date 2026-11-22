import { Decimal, toDecimal, Money } from '@panoptesh/kernel';
import { LogoOutboxStatus, KbsOutboxStatus } from '@panoptesh/contracts';

// =============================================================================
// 1. Bidirectional Logo REST API Dispatch Builder & Deduplication
// =============================================================================

export interface LogoGlTransactionItem {
  readonly glCode: string;
  readonly sign: 0 | 1; // 0 = Debit (Borç), 1 = Credit (Alacak)
  readonly debitAmount: Money;
  readonly creditAmount: Money;
  readonly description: string;
}

export interface LogoSalesInvoiceItem {
  readonly itemType: number; // 4 = Service
  readonly masterCode: string;
  readonly glCode1: string; // Revenue GL (e.g. 600.01.001)
  readonly glCode2: string; // VAT GL (e.g. 391.01.010)
  readonly quantity: number;
  readonly priceAmount: Money;
  readonly vatRatePercent: number;
  readonly addTaxCode?: string; // "0059_KONAKLAMA"
  readonly addTaxRatePercent?: number; // 1% or 2%
  readonly addTaxAmount?: Money;
  readonly addTaxGlCode?: string; // "360.04.001"
  readonly description: string;
}

export interface LogoPurchaseInvoiceItem {
  readonly itemType: number; // 4 = Service
  readonly masterCode: string;
  readonly glCode1: string; // Expense GL (e.g. 760.03.001)
  readonly glCode2: string; // Input VAT GL (e.g. 191.02.020)
  readonly deductionGlCode?: string; // Reverse charge KDV-2 GL (e.g. 360.02.020)
  readonly quantity: number;
  readonly priceAmount: Money;
  readonly vatRatePercent: number;
  readonly canDeduct?: number; // 1 = Yes
  readonly deductionPart1?: number; // 1
  readonly deductionPart2?: number; // 1 (10/10 full withholding for foreign OTA)
  readonly description: string;
}

export interface LogoVoucherBuildInput {
  readonly voucherType: 'GL_VOUCHER' | 'SALES_INVOICE' | 'PURCHASE_INVOICE_KDV2';
  readonly panopteshExtRefUid: string; // UUID or 32-char hex
  readonly date: Date;
  readonly arpCode?: string; // Cari code (e.g. "120.02.ETS001", "320.09.BKG")
  readonly auxilCode?: string; // Max 10 chars (Logo SPECODE)
  readonly notes1: string;
  readonly glTransactions?: readonly LogoGlTransactionItem[];
  readonly salesItems?: readonly LogoSalesInvoiceItem[];
  readonly purchaseItems?: readonly LogoPurchaseInvoiceItem[];
  readonly ettinGuid?: string;
  readonly invoiceNumber?: string;
  readonly currencyCode?: string;
  readonly tcXrate?: Decimal | number;
  readonly companyLockedUntilDate?: Date; // e-Defter locked date
}

export interface LogoVoucherPayload {
  readonly TYPE: number;
  readonly NUMBER: string;
  readonly DATE: string;
  readonly DOC_DATE: string;
  readonly AUXIL_CODE: string;
  readonly DOC_NUMBER: string;
  readonly DOC_TRACK_NR: string;
  readonly GUID?: string | undefined;
  readonly ARP_CODE?: string | undefined;
  readonly EINVOICE?: number | undefined;
  readonly ESTATUS?: number | undefined;
  readonly ALREADY_SENT_TO_GIB?: boolean | undefined;
  readonly CURR_INVOICE?: number | undefined;
  readonly TC_XRATE?: number | undefined;
  readonly NOTES1: string;
  readonly TRANSACTIONS: {
    readonly items: readonly Record<string, unknown>[];
  };
}

export interface LogoDispatchResult {
  readonly status: LogoOutboxStatus | 'PRIOR_PERIOD_ADJUSTMENT_ROUTED';
  readonly docNumber: string;
  readonly payload?: LogoVoucherPayload | undefined;
  readonly internalReference?: number | undefined;
  readonly adjustedPostingDate?: Date | undefined;
  readonly isPeriodLocked: boolean;
  readonly message: string;
}

/**
 * Normalizes UUID to 32-character lowercase hex string without hyphens.
 */
export function normalizePanopteshDocNumber(refUid: string): string {
  const clean = refUid.replace(/[^0-9a-fA-F]/g, '').toLowerCase();
  if (clean.length === 32) return clean;
  if (clean.length > 32) return clean.slice(0, 32);
  return clean.padStart(32, '0');
}

/**
 * Enforces Logo Tiger strict 10-character AUXIL_CODE (SPECODE) limit.
 */
export function sanitizeLogoAuxilCode(code?: string): string {
  const val = code ?? 'PANOPTESH';
  if (val.length > 10) {
    return val.slice(0, 10);
  }
  return val;
}

/**
 * Builds idempotent Logo REST API voucher payload with Query-Before-Retry
 * and e-Defter period lock handling.
 */
export function buildLogoRestPayloadAndDeduplicate(
  input: LogoVoucherBuildInput,
  existingLogicalRef?: number,
): LogoDispatchResult {
  const docNumber = normalizePanopteshDocNumber(input.panopteshExtRefUid);
  const auxilCode = sanitizeLogoAuxilCode(input.auxilCode);

  // 1. Query-Before-Retry check: If already exists in Logo, return ACK_LOGICALREF_LINKED
  if (existingLogicalRef && existingLogicalRef > 0) {
    return {
      status: 'ACK_LOGICALREF_LINKED',
      docNumber,
      internalReference: existingLogicalRef,
      isPeriodLocked: false,
      message: `Idempotency match: Document ${docNumber} already recorded under LogicalRef ${existingLogicalRef}. Duplicate post skipped.`,
    };
  }

  // 2. e-Defter Closed-Period Lock Verification
  let effectiveDate = input.date;
  let isPeriodLocked = false;
  let adjustedPostingDate: Date | undefined;

  if (input.companyLockedUntilDate) {
    if (input.date.getTime() <= input.companyLockedUntilDate.getTime()) {
      isPeriodLocked = true;
      // Adjust to Day 1 of the next open month
      const locked = input.companyLockedUntilDate;
      adjustedPostingDate = new Date(Date.UTC(locked.getUTCFullYear(), locked.getUTCMonth() + 1, 1));
      effectiveDate = adjustedPostingDate;
    }
  }

  const dateStr = effectiveDate.toISOString().slice(0, 10);

  // 3. Build specific payload by voucherType
  let payload: LogoVoucherPayload;

  if (input.voucherType === 'GL_VOUCHER') {
    const rawItems = (input.glTransactions ?? []).map((t) => ({
      GL_CODE: t.glCode,
      SIGN: t.sign,
      DEBIT: Number(t.debitAmount.amount.toFixed(2)),
      CREDIT: Number(t.creditAmount.amount.toFixed(2)),
      DESCRIPTION: t.description,
    }));

    payload = {
      TYPE: 4, // GL Mahsup Fişi
      NUMBER: '~',
      DATE: dateStr,
      DOC_DATE: dateStr,
      AUXIL_CODE: auxilCode,
      DOC_NUMBER: docNumber,
      DOC_TRACK_NR: docNumber,
      GUID: input.ettinGuid,
      NOTES1: input.notes1,
      TRANSACTIONS: { items: rawItems },
    };
  } else if (input.voucherType === 'SALES_INVOICE') {
    const rawItems = (input.salesItems ?? []).map((s) => ({
      TYPE: s.itemType,
      MASTER_CODE: s.masterCode,
      GL_CODE1: s.glCode1,
      GL_CODE2: s.glCode2,
      QUANTITY: s.quantity,
      PRICE: Number(s.priceAmount.amount.toFixed(2)),
      VAT_RATE: s.vatRatePercent,
      ADD_TAX_CODE: s.addTaxCode ?? '0059_KONAKLAMA',
      ADD_TAX_RATE: s.addTaxRatePercent ?? 1.0,
      ADD_TAX_AMOUNT: s.addTaxAmount ? Number(s.addTaxAmount.amount.toFixed(2)) : 0,
      ADD_TAX_GL_CODE: s.addTaxGlCode ?? '360.04.001',
      DESCRIPTION: s.description,
    }));

    payload = {
      TYPE: 9, // Satış Faturası
      NUMBER: input.invoiceNumber ?? '~',
      DATE: dateStr,
      DOC_DATE: dateStr,
      AUXIL_CODE: auxilCode,
      DOC_NUMBER: docNumber,
      DOC_TRACK_NR: docNumber,
      ARP_CODE: input.arpCode,
      GUID: input.ettinGuid,
      EINVOICE: 1,
      ESTATUS: 10,
      ALREADY_SENT_TO_GIB: true, // Prevents Logo from re-sending to GİB
      CURR_INVOICE: 2,
      TC_XRATE: input.tcXrate ? Number(toDecimal(input.tcXrate).toFixed(4)) : 1.0,
      NOTES1: input.notes1,
      TRANSACTIONS: { items: rawItems },
    };
  } else {
    // PURCHASE_INVOICE_KDV2 (Foreign OTA Reverse-Charge)
    const rawItems = (input.purchaseItems ?? []).map((p) => ({
      TYPE: p.itemType,
      MASTER_CODE: p.masterCode,
      GL_CODE1: p.glCode1,
      GL_CODE2: p.glCode2,
      DEDUCTION_GL_CODE: p.deductionGlCode ?? '360.02.020',
      QUANTITY: p.quantity,
      PRICE: Number(p.priceAmount.amount.toFixed(2)),
      VAT_RATE: p.vatRatePercent,
      CANDEDUCT: p.canDeduct ?? 1,
      DEDUCTION_PART1: p.deductionPart1 ?? 1,
      DEDUCTION_PART2: p.deductionPart2 ?? 1,
      DESCRIPTION: p.description,
    }));

    payload = {
      TYPE: 4, // Alınan Hizmet Faturası
      NUMBER: input.invoiceNumber ?? '~',
      DATE: dateStr,
      DOC_DATE: dateStr,
      ARP_CODE: input.arpCode ?? '320.09.BKG',
      AUXIL_CODE: auxilCode,
      DOC_NUMBER: docNumber,
      DOC_TRACK_NR: docNumber,
      NOTES1: input.notes1,
      TRANSACTIONS: { items: rawItems },
    };
  }

  if (isPeriodLocked) {
    return {
      status: 'PRIOR_PERIOD_ADJUSTMENT_ROUTED',
      docNumber,
      payload,
      isPeriodLocked: true,
      adjustedPostingDate,
      message: `Transaction date falls into sealed e-Defter period. Routed to prior-period adjustment queue on ${adjustedPostingDate?.toISOString().slice(0, 10)}.`,
    };
  }

  return {
    status: 'QUERY_BEFORE_RETRY_CHECK',
    docNumber,
    payload,
    isPeriodLocked: false,
    message: 'Payload successfully constructed and ready for idempotent dispatch.',
  };
}

// =============================================================================
// 2. Dual KBS (EGM Polis / Jandarma) Dispatch & GMP-3 YN ÖKC Final Reconciliation
// =============================================================================

export interface KbsGuestIdentity {
  readonly tcknOrPassport: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly fatherName?: string | undefined;
  readonly motherName?: string | undefined;
  readonly birthDate: Date;
  readonly nationalityCode: string; // ISO 3166-1 alpha-3, e.g. "TUR", "DEU"
}

export interface KbsDispatchInput {
  readonly stayId: string;
  readonly roomNumber: string;
  readonly buildingBlockId: string;
  readonly jurisdiction: 'EGM_POLIS' | 'JANDARMA';
  readonly islemTipi: 'GIRIS_BILDIRIMI' | 'CIKIS_BILDIRIMI';
  readonly guests: readonly KbsGuestIdentity[];
  readonly accommodationType: string; // e.g. "HOTEL_GUEST", "DEVREMULK_MISAFIR_KULLANDIRIM"
  readonly tesisKodu: string;
  readonly primaryWanHealthy: boolean;
}

export interface KbsDispatchResult {
  readonly outboxStatus: KbsOutboxStatus;
  readonly jurisdiction: 'EGM_POLIS' | 'JANDARMA';
  readonly xmlPayload: string;
  readonly isCellular4gFallback: boolean;
}

export function escapeXml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Builds dual-jurisdiction KBS (EGM Polis vs. Jandarma) XML payload with 4G failover.
 */
export function buildDualJurisdictionKbsPayload(input: KbsDispatchInput): KbsDispatchResult {
  const isCellular4gFallback = !input.primaryWanHealthy;
  const outboxStatus: KbsOutboxStatus = isCellular4gFallback
    ? 'RETRY_4G_FALLBACK'
    : 'TRANSMITTING_PRIMARY';

  const guestXmlFragments = input.guests.map((g) => {
    const isTurkish = g.nationalityCode === 'TUR';
    return `    <KimlikBilgisi>
      <KimlikNo>${escapeXml(g.tcknOrPassport)}</KimlikNo>
      <Uyruk>${escapeXml(g.nationalityCode)}</Uyruk>
      <Adi>${escapeXml((g.firstName ?? '').toUpperCase())}</Adi>
      <Soyadi>${escapeXml((g.lastName ?? '').toUpperCase())}</Soyadi>
      <BabaAdi>${escapeXml((g.fatherName ?? '').toUpperCase())}</BabaAdi>
      <AnaAdi>${escapeXml((g.motherName ?? '').toUpperCase())}</AnaAdi>
      <DogumTarihi>${escapeXml(g.birthDate.toISOString().slice(0, 10))}</DogumTarihi>
      <KimlikTuru>${isTurkish ? 'TC_KIMLIK_KARTI' : 'YABANCI_PASAPORT'}</KimlikTuru>
    </KimlikBilgisi>`;
  }).join('\n');

  const authorityTag =
    input.jurisdiction === 'JANDARMA'
      ? 'JANDARMA_GENEL_KOMUTANLIGI'
      : 'EMNIYET_GENEL_MUDURLUGU';

  const xmlPayload = `<?xml version="1.0" encoding="UTF-8"?>
<KBSKonaklamaBildirim kbsAuthority="${authorityTag}">
  <TesisKodu>${escapeXml(input.tesisKodu)}</TesisKodu>
  <IslemTipi>${escapeXml(input.islemTipi)}</IslemTipi>
  <PanopteshStayId>${escapeXml(input.stayId)}</PanopteshStayId>
  <OdaNumarasi>${escapeXml(input.roomNumber)}</OdaNumarasi>
  <Konaklayanlar>
${guestXmlFragments}
  </Konaklayanlar>
  <KonaklamaTuru>${escapeXml(input.accommodationType)}</KonaklamaTuru>
  <BildirimZamani>${new Date().toISOString()}</BildirimZamani>
</KBSKonaklamaBildirim>`;

  return {
    outboxStatus,
    jurisdiction: input.jurisdiction,
    xmlPayload,
    isCellular4gFallback,
  };
}

export interface PriorOkcReceipt {
  readonly receiptNumber: string;
  readonly zNumber: string;
  readonly fiscalDate: Date;
  readonly amountTry: Money;
  readonly kdvTry: Money;
  readonly outletVknId: string;
  readonly description: string;
}

export interface OkcFinalReconciliationInput {
  readonly folioId: string;
  readonly invoiceSellerVknId?: string | undefined;
  readonly strictVknMatch?: boolean | undefined;
  readonly grossFolioBaseMatrah: Money;
  readonly statutoryKdvRate: Decimal | number;
  readonly statutoryKvRate: Decimal | number;
  readonly priorOkcReceipts: readonly PriorOkcReceipt[];
}

export interface OkcFinalReconciliationResult {
  readonly originalGrossFolioTotalMoney: Money;
  readonly totalPriorOkcDeductionMoney: Money;
  readonly netPayableOnFinalEFaturaMoney: Money;
  readonly netKdvPayableOnFinalEFaturaMoney: Money;
  readonly netKvPayableOnFinalEFaturaMoney: Money;
  readonly priorOkcReceiptReferences: readonly string[];
  readonly excludedCrossVknReceiptsCount?: number | undefined;
  readonly ublTrPrepaymentXmlFragment: string;
}

/**
 * Reconciles prior interim GMP-3 YN ÖKC fiscal cash register receipts
 * against the final checkout UBL-TR 1.2 e-Fatura to eliminate double-taxation and revenue inflation.
 */
export function reconcileOkcReceiptsOnFinalEFatura(
  input: OkcFinalReconciliationInput,
): OkcFinalReconciliationResult {
  const currency = input.grossFolioBaseMatrah.currency;
  const kdvRate = toDecimal(input.statutoryKdvRate);
  const kvRate = toDecimal(input.statutoryKvRate);

  // 1. Calculate unadjusted folio totals
  const baseMatrah = input.grossFolioBaseMatrah;
  const unadjustedKv = baseMatrah.multiply(kvRate);
  const unadjustedKdv = baseMatrah.multiply(kdvRate);
  const originalGrossTotal = baseMatrah.add(unadjustedKv).add(unadjustedKdv);

  // 2. Filter and sum prior ÖKC receipts matching invoiceSellerVknId (when specified)
  let totalPriorOkcAmount = Money.zero(currency);
  let totalPriorOkcKdv = Money.zero(currency);
  const refs: string[] = [];
  const matchedReceipts: PriorOkcReceipt[] = [];
  let excludedCrossVknReceiptsCount = 0;

  for (const r of input.priorOkcReceipts) {
    if (input.invoiceSellerVknId && r.outletVknId !== input.invoiceSellerVknId) {
      if (input.strictVknMatch) {
        throw new Error(
          `Cross-VKN ÖKC receipt deduction forbidden: receipt ${r.receiptNumber} belongs to outlet VKN ${r.outletVknId}, but invoice seller VKN is ${input.invoiceSellerVknId}`,
        );
      }
      excludedCrossVknReceiptsCount++;
      continue;
    }
    matchedReceipts.push(r);
    totalPriorOkcAmount = totalPriorOkcAmount.add(r.amountTry);
    totalPriorOkcKdv = totalPriorOkcKdv.add(r.kdvTry);
    refs.push(`ÖKC-${r.receiptNumber}/Z-${r.zNumber}`);
  }

  // 3. Compute Net Payable on Final e-Fatura
  // If prior ÖKC covers all or part of the folio, deduct it from final invoice payable
  const netPayable = originalGrossTotal.amount.greaterThan(totalPriorOkcAmount.amount)
    ? originalGrossTotal.subtract(totalPriorOkcAmount)
    : Money.zero(currency);

  const netKdv = unadjustedKdv.amount.greaterThan(totalPriorOkcKdv.amount)
    ? unadjustedKdv.subtract(totalPriorOkcKdv)
    : Money.zero(currency);

  // Konaklama Vergisi applies strictly to accommodation base net of prepaid receipts
  const netKv = unadjustedKv;

  // 4. Generate UBL-TR 1.2 Prepayment Deduction Fragment
  const ublTrPrepaymentXmlFragment = refs.map((ref, idx) => {
    const rcpt = matchedReceipts[idx]!;
    return `  <cac:PrepaidPayment>
    <cbc:ID>${escapeXml(ref)}</cbc:ID>
    <cbc:PaidAmount currencyID="${currency}">${rcpt.amountTry.amount.toFixed(2)}</cbc:PaidAmount>
    <cbc:ReceivedDate>${rcpt.fiscalDate.toISOString().slice(0, 10)}</cbc:ReceivedDate>
    <cbc:InstructionNote>YN OKC Fis Mahsubu - Tekrarlanan KDV Onleme</cbc:InstructionNote>
  </cac:PrepaidPayment>`;
  }).join('\n');

  return {
    originalGrossFolioTotalMoney: originalGrossTotal,
    totalPriorOkcDeductionMoney: totalPriorOkcAmount,
    netPayableOnFinalEFaturaMoney: netPayable,
    netKdvPayableOnFinalEFaturaMoney: netKdv,
    netKvPayableOnFinalEFaturaMoney: netKv,
    priorOkcReceiptReferences: refs,
    excludedCrossVknReceiptsCount,
    ublTrPrepaymentXmlFragment,
  };
}
