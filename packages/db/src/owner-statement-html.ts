/**
 * @panoptesh/db — Wave-7 Sprint 11 (W7-11.2)
 * Printable HTML renderer for Timeshare Owner Account Statement.
 *
 * Security & Compliance:
 * - Zero external assets, zero <script> tags.
 * - Every interpolated value is escaped via local escapeHtml (& < > " ').
 * - Never renders TCKN, passport, or phone number (not present on OwnerAccountStatement).
 * - Labels come strictly from the fixed LABELS constant (no i18n libraries).
 */

import type { OwnerAccountStatement } from './repositories/timeshare-hoa-repository.js';

function escapeHtml(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? '' : String(value);
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const LABELS = {
  tr: {
    docTitle: 'Devremülk Malik Hesap Ekstresi',
    printHint: 'Yazdırmak veya PDF olarak kaydetmek için tarayıcınızın Yazdır (Ctrl+P / Cmd+P) özelliğini kullanın.',
    property: 'Tesis',
    owner: 'Malik',
    period: 'Dönem',
    generatedAt: 'Oluşturma Zamanı',
    businessDate: 'İşletme Tarihi',
    secContracts: '1. Sözleşmeler',
    contractNo: 'Sözleşme No',
    unit: 'Ünite',
    periodNo: 'Dönem',
    nights: 'Gece',
    tapuShare: 'Tapu Payı',
    currency: 'Para Birimi',
    contractPrice: 'Sözleşme Bedeli',
    status: 'Durum',
    signedAt: 'İmza Tarihi',
    coolingOffEnds: 'Cayma Süresi Sonu',
    secAidat: '2. Aidat Anapara Hareketleri (TRY)',
    openingBalance: 'Açılış Bakiyesi',
    closingBalance: 'Kapanış Bakiyesi',
    periodCharges: 'Dönem Tahakkukları',
    periodPrincipalPaid: 'Dönem Anapara Ödemeleri',
    date: 'Tarih',
    type: 'Tür',
    typeCharge: 'Tahakkuk',
    typePayment: 'Ödeme',
    reference: 'Referans / Yöntem',
    chargeTry: 'Tahakkuk (TRY)',
    principalPaidTry: 'Anapara Ödenen (TRY)',
    delayCompPaidTry: 'Gecikme Tazm. Ödenen (TRY)',
    runningBalanceTry: 'Bakiye (TRY)',
    noAidatLines: 'Bu dönem için aidat hareketi bulunmamaktadır.',
    secDelayComp: '3. Gecikme Tazminatı (TRY)',
    delayCompAccrued: 'Güncel Tahakkuk Eden Gecikme Tazminatı',
    delayCompAccruedNote: 'güncel tahakkuk değeri (tarihli değildir)',
    delayCompPaidInPeriod: 'Dönem İçinde Ödenen Gecikme Tazminatı',
    secUnallocatedCredit: '4. Mahsup Edilmemiş Alacak Bakiyesi (TRY)',
    unallocatedCredit: 'Mahsup Edilmemiş Alacak',
    secSenet: '5. Senetler (TRY)',
    installment: 'Taksit',
    dueDate: 'Vade Tarihi',
    amountTry: 'Tutar (TRY)',
    bucket: 'Grup',
    bucketOpen: 'Açık',
    bucketPaid: 'Ödendi',
    bucketVoid: 'İptal',
    pastDue: 'Vadesi Geçmiş',
    senetOpenTotal: 'Açık Toplam',
    senetOpenPastDueTotal: 'Vadesi Geçmiş Açık Toplam',
    senetPaidTotal: 'Ödenen Toplam',
    senetVoidTotal: 'İptal Toplam',
    noSenets: 'Kayıtlı senet bulunmamaktadır.',
    statusBankCollection: 'Bankada tahsilde',
    statusOverdueProtested: 'Gecikmiş / protestolu',
    statusOpen: 'Açık',
    statusPaid: 'Ödendi',
    statusVoid: 'İptal',
    secRentalPool: '6. Kira Havuzu Dağıtımları (TRY)',
    fiscalYear: 'Mali Yıl',
    grossRevenue: 'Brüt Gelir',
    otaComm: 'OTA Kom.',
    hkFee: 'HK Ücreti',
    mgmtShare: 'İşletme Payı',
    netDistributable: 'Net Dağıtılabilir',
    aidatMahsup: 'Aidat Mahsup',
    gvkStopaj: 'GVK Stopaj',
    kdv2: 'KDV-2',
    netBankPayout: 'Net Banka Ödemesi',
    totals: 'Toplam',
    noRentalPool: 'Bu dönem yılları için kira havuzu kaydı bulunmamaktadır.',
    secPoints: '7. Kulüp Puanları',
    pointsBalance: 'Güncel Puan Bakiyesi',
    pointsNote: 'güncel (ekstre oluşturma anı itibarıyla)',
    secControlCheck: '8. Defter Kontrol Mutabakatı',
    controlDiffLabel: 'Defter kontrol farkı (TRY)',
    controlZeroNote: 'Defter ve tahakkuk bakiyeleri mutabıktır.',
    controlNonZeroNote: 'Defter kontrol farkı tespit edildi ve aşağıda gösterilmektedir.',
    footer:
      'Bu ekstre, belirtilen zamanda işletmeci defterinden oluşturulmuştur. Vergi belgesi değildir.',
  },
  en: {
    docTitle: 'Timeshare Owner Account Statement',
    printHint: 'Use your browser Print / Save as PDF (Ctrl+P / Cmd+P) to print this statement.',
    property: 'Property',
    owner: 'Owner',
    period: 'Period',
    generatedAt: 'Generated At',
    businessDate: 'Business Date',
    secContracts: '1. Contracts',
    contractNo: 'Contract No',
    unit: 'Unit',
    periodNo: 'Period',
    nights: 'Nights',
    tapuShare: 'Tapu Share',
    currency: 'Currency',
    contractPrice: 'Contract Price',
    status: 'Status',
    signedAt: 'Signed At',
    coolingOffEnds: 'Cooling-Off Ends',
    secAidat: '2. Aidat Principal Movements (TRY)',
    openingBalance: 'Opening Balance',
    closingBalance: 'Closing Balance',
    periodCharges: 'Period Charges',
    periodPrincipalPaid: 'Period Principal Paid',
    date: 'Date',
    type: 'Type',
    typeCharge: 'Charge',
    typePayment: 'Payment',
    reference: 'Reference / Method',
    chargeTry: 'Charge (TRY)',
    principalPaidTry: 'Principal Paid (TRY)',
    delayCompPaidTry: 'Delay Comp Paid (TRY)',
    runningBalanceTry: 'Running Balance (TRY)',
    noAidatLines: 'No aidat movements in this period.',
    secDelayComp: '3. Delay Compensation (TRY)',
    delayCompAccrued: 'Delay Compensation Accrued',
    delayCompAccruedNote: 'current accrued value (not dated)',
    delayCompPaidInPeriod: 'Delay Compensation Paid in Period',
    secUnallocatedCredit: '4. Unallocated Credit (TRY)',
    unallocatedCredit: 'Unallocated Credit Balance',
    secSenet: '5. Promissory Notes / Senet (TRY)',
    installment: 'Installment',
    dueDate: 'Due Date',
    amountTry: 'Amount (TRY)',
    bucket: 'Bucket',
    bucketOpen: 'Open',
    bucketPaid: 'Paid',
    bucketVoid: 'Void',
    pastDue: 'Past Due',
    senetOpenTotal: 'Open Total',
    senetOpenPastDueTotal: 'Open Past-Due Total',
    senetPaidTotal: 'Paid Total',
    senetVoidTotal: 'Void Total',
    noSenets: 'No promissory notes on file.',
    statusBankCollection: 'At bank for collection',
    statusOverdueProtested: 'Overdue / protested',
    statusOpen: 'Open',
    statusPaid: 'Paid',
    statusVoid: 'Void',
    secRentalPool: '6. Rental Pool Payouts (TRY)',
    fiscalYear: 'Fiscal Year',
    grossRevenue: 'Gross Revenue',
    otaComm: 'OTA Comm.',
    hkFee: 'HK Fee',
    mgmtShare: 'Mgmt Share',
    netDistributable: 'Net Distributable',
    aidatMahsup: 'Aidat Offset',
    gvkStopaj: 'GVK Withholding',
    kdv2: 'KDV-2',
    netBankPayout: 'Net Bank Payout',
    totals: 'Totals',
    noRentalPool: 'No rental pool payouts for the years in this period.',
    secPoints: '7. Club Points',
    pointsBalance: 'Current Points Balance',
    pointsNote: 'current (as of generation)',
    secControlCheck: '8. Ledger Control Check',
    controlDiffLabel: 'Ledger control difference',
    controlZeroNote: 'Ledger and accrual principal balances reconcile.',
    controlNonZeroNote: 'A ledger control difference was detected and is reported below.',
    footer:
      "This statement is generated from the operator's ledger at the time shown. It is not a tax document.",
  },
} as const;

function localizeSenetStatus(
  custodyStatus: string,
  statusBucket: 'PAID' | 'VOID' | 'OPEN',
  l: (typeof LABELS)['tr'] | (typeof LABELS)['en'],
): string {
  if (statusBucket === 'PAID') return l.statusPaid;
  if (statusBucket === 'VOID') return l.statusVoid;
  if (custodyStatus === 'BANK_COLLECTION_TAHSIL') return l.statusBankCollection;
  if (custodyStatus === 'OVERDUE_DEFAULT' || custodyStatus === 'PROTESTED') {
    return l.statusOverdueProtested;
  }
  return l.statusOpen;
}

export function renderOwnerStatementHtml(
  statement: OwnerAccountStatement,
  opts: { readonly lang: 'tr' | 'en' },
): string {
  const lang: 'tr' | 'en' = opts.lang === 'en' ? 'en' : 'tr';
  const l = LABELS[lang];
  const ownerFullName = `${statement.header.ownerFirstName} ${statement.header.ownerLastName}`.trim();

  const contractsRows = statement.contracts
    .map(
      (c) =>
        `<tr>
          <td>${escapeHtml(c.contractNo)}</td>
          <td>${escapeHtml(c.unitNumber ?? '-')}</td>
          <td class="num">${escapeHtml(c.annualPeriodNo)}</td>
          <td class="num">${escapeHtml(c.periodNights)}</td>
          <td class="num">${escapeHtml(`${c.tapuUnitShareNum}/${c.tapuUnitShareDen}`)}</td>
          <td>${escapeHtml(c.contractCurrency)}</td>
          <td class="num">${escapeHtml(c.totalContractPrice)}</td>
          <td>${escapeHtml(c.contractStatus)}</td>
          <td>${escapeHtml(c.signedAt.slice(0, 10))}</td>
          <td>${escapeHtml(c.coolingOffEndsAt.slice(0, 10))}</td>
        </tr>`,
    )
    .join('\n');

  const aidatMovementRows =
    statement.aidatPrincipal.lines.length > 0
      ? statement.aidatPrincipal.lines
          .map((line) => {
            const typeLabel = line.kind === 'CHARGE' ? l.typeCharge : l.typePayment;
            const refParts = [line.paymentMethod, line.reference].filter(Boolean).join(' · ');
            return `<tr>
              <td>${escapeHtml(line.date)}</td>
              <td>${escapeHtml(line.contractNo)}</td>
              <td>${escapeHtml(typeLabel)}</td>
              <td>${escapeHtml(refParts || '-')}</td>
              <td class="num">${escapeHtml(line.chargeTry)}</td>
              <td class="num">${escapeHtml(line.principalPaidTry)}</td>
              <td class="num">${escapeHtml(line.delayCompPaidTry)}</td>
              <td class="num">${escapeHtml(line.runningPrincipalBalanceTry)}</td>
            </tr>`;
          })
          .join('\n')
      : `<tr><td colspan="8" class="muted">${escapeHtml(l.noAidatLines)}</td></tr>`;

  const senetRows =
    statement.senet.items.length > 0
      ? statement.senet.items
          .map((s) => {
            const bucketLabel =
              s.statusBucket === 'PAID'
                ? l.bucketPaid
                : s.statusBucket === 'VOID'
                  ? l.bucketVoid
                  : l.bucketOpen;
            const statusText = localizeSenetStatus(s.custodyStatus, s.statusBucket, l);
            const pastDueBadge = s.isPastDue ? ` <span class="badge-warn">${escapeHtml(l.pastDue)}</span>` : '';
            return `<tr>
              <td>${escapeHtml(s.contractNo)}</td>
              <td class="num">${escapeHtml(`${s.installmentSeqNo}/${s.totalInstallments}`)}</td>
              <td>${escapeHtml(s.dueDate)}</td>
              <td class="num">${escapeHtml(s.amountTry)}</td>
              <td>${escapeHtml(bucketLabel)}</td>
              <td>${escapeHtml(statusText)}${pastDueBadge}</td>
            </tr>`;
          })
          .join('\n')
      : `<tr><td colspan="6" class="muted">${escapeHtml(l.noSenets)}</td></tr>`;

  const rentalPoolRows =
    statement.rentalPool.items.length > 0
      ? statement.rentalPool.items
          .map(
            (r) =>
              `<tr>
                <td class="num">${escapeHtml(r.fiscalYear)}</td>
                <td>${escapeHtml(r.contractNo ?? '-')}</td>
                <td class="num">${escapeHtml(r.grossRoomRevenueTry)}</td>
                <td class="num">${escapeHtml(r.otaAgencyCommTry)}</td>
                <td class="num">${escapeHtml(r.hkTurnoverFeeTry)}</td>
                <td class="num">${escapeHtml(r.operatorMgmtShareTry)}</td>
                <td class="num">${escapeHtml(r.netDistributableTry)}</td>
                <td class="num">${escapeHtml(r.aidatMahsupOffsetTry)}</td>
                <td class="num">${escapeHtml(r.gvkStopajAmountTry)}</td>
                <td class="num">${escapeHtml(r.kdv2ReverseChargeTry)}</td>
                <td class="num">${escapeHtml(r.netBankPayoutTry)}</td>
              </tr>`,
          )
          .join('\n')
      : `<tr><td colspan="11" class="muted">${escapeHtml(l.noRentalPool)}</td></tr>`;

  const controlCheckSection = statement.controlCheck.applicable
    ? `<section class="section">
        <h2>${escapeHtml(l.secControlCheck)}</h2>
        <p class="${statement.controlCheck.differenceTry === '0.00' ? 'muted' : 'warn-text'}">
          ${escapeHtml(statement.controlCheck.differenceTry === '0.00' ? l.controlZeroNote : l.controlNonZeroNote)}
        </p>
        <table class="kv-table">
          <tbody>
            <tr>
              <th>${escapeHtml(l.controlDiffLabel)}</th>
              <td class="num">${escapeHtml(statement.controlCheck.differenceTry ?? '0.00')}</td>
            </tr>
          </tbody>
        </table>
      </section>`
    : '';

  return `<!DOCTYPE html>
<html lang="${escapeHtml(lang)}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(l.docTitle)} — ${escapeHtml(ownerFullName)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 24px;
      font-size: 13px;
      line-height: 1.45;
    }
    .container { max-width: 1020px; margin: 0 auto; }
    .no-print {
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 10px 14px;
      margin-bottom: 18px;
      font-size: 12px;
      color: #334155;
    }
    header.stmt-header {
      border-bottom: 2px solid #0f172a;
      padding-bottom: 14px;
      margin-bottom: 18px;
    }
    header.stmt-header h1 {
      margin: 0 0 10px 0;
      font-size: 20px;
      letter-spacing: -0.01em;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 8px 16px;
    }
    .meta-item { font-size: 12px; }
    .meta-label { color: #475569; display: block; font-size: 11px; text-transform: uppercase; }
    .meta-value { font-weight: 600; color: #0f172a; }
    .section { margin-bottom: 22px; page-break-inside: avoid; }
    .section h2 {
      font-size: 14px;
      margin: 0 0 8px 0;
      padding-bottom: 4px;
      border-bottom: 1px solid #cbd5e1;
      color: #0f172a;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 6px;
      font-size: 12px;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 6px 8px;
      text-align: left;
      vertical-align: top;
    }
    th { background: #f8fafc; font-weight: 600; color: #1e293b; }
    td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    tr.summary-row td, tr.summary-row th { background: #f1f5f9; font-weight: 600; }
    .kv-table { max-width: 520px; }
    .muted { color: #64748b; }
    .warn-text { color: #b91c1c; font-weight: 600; }
    .badge-warn {
      display: inline-block;
      background: #fee2e2;
      color: #991b1b;
      border: 1px solid #fca5a5;
      border-radius: 4px;
      padding: 1px 5px;
      font-size: 10px;
      font-weight: 600;
      margin-left: 4px;
    }
    footer.stmt-footer {
      margin-top: 28px;
      padding-top: 12px;
      border-top: 1px solid #94a3b8;
      font-size: 11px;
      color: #475569;
    }
    @media print {
      body { padding: 0; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="no-print">${escapeHtml(l.printHint)}</div>

    <header class="stmt-header">
      <h1>${escapeHtml(l.docTitle)}</h1>
      <div class="meta-grid">
        <div class="meta-item">
          <span class="meta-label">${escapeHtml(l.property)}</span>
          <span class="meta-value">${escapeHtml(statement.header.campusName)}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">${escapeHtml(l.owner)}</span>
          <span class="meta-value">${escapeHtml(ownerFullName)}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">${escapeHtml(l.period)}</span>
          <span class="meta-value">${escapeHtml(statement.header.fromDate)} — ${escapeHtml(statement.header.toDate)}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">${escapeHtml(l.businessDate)}</span>
          <span class="meta-value">${escapeHtml(statement.header.businessDate)}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">${escapeHtml(l.generatedAt)}</span>
          <span class="meta-value">${escapeHtml(statement.header.generatedAt)}</span>
        </div>
      </div>
    </header>

    <section class="section">
      <h2>${escapeHtml(l.secContracts)}</h2>
      <table>
        <thead>
          <tr>
            <th>${escapeHtml(l.contractNo)}</th>
            <th>${escapeHtml(l.unit)}</th>
            <th class="num">${escapeHtml(l.periodNo)}</th>
            <th class="num">${escapeHtml(l.nights)}</th>
            <th class="num">${escapeHtml(l.tapuShare)}</th>
            <th>${escapeHtml(l.currency)}</th>
            <th class="num">${escapeHtml(l.contractPrice)}</th>
            <th>${escapeHtml(l.status)}</th>
            <th>${escapeHtml(l.signedAt)}</th>
            <th>${escapeHtml(l.coolingOffEnds)}</th>
          </tr>
        </thead>
        <tbody>
          ${contractsRows}
        </tbody>
      </table>
    </section>

    <section class="section">
      <h2>${escapeHtml(l.secAidat)}</h2>
      <table>
        <thead>
          <tr>
            <th>${escapeHtml(l.date)}</th>
            <th>${escapeHtml(l.contractNo)}</th>
            <th>${escapeHtml(l.type)}</th>
            <th>${escapeHtml(l.reference)}</th>
            <th class="num">${escapeHtml(l.chargeTry)}</th>
            <th class="num">${escapeHtml(l.principalPaidTry)}</th>
            <th class="num">${escapeHtml(l.delayCompPaidTry)}</th>
            <th class="num">${escapeHtml(l.runningBalanceTry)}</th>
          </tr>
        </thead>
        <tbody>
          <tr class="summary-row">
            <td colspan="7">${escapeHtml(l.openingBalance)}</td>
            <td class="num">${escapeHtml(statement.aidatPrincipal.openingPrincipalTry)}</td>
          </tr>
          ${aidatMovementRows}
          <tr class="summary-row">
            <td colspan="4">${escapeHtml(l.closingBalance)} (${escapeHtml(l.periodCharges)}: ${escapeHtml(statement.aidatPrincipal.periodChargesTry)} / ${escapeHtml(l.periodPrincipalPaid)}: ${escapeHtml(statement.aidatPrincipal.periodPrincipalPaidTry)})</td>
            <td class="num">${escapeHtml(statement.aidatPrincipal.periodChargesTry)}</td>
            <td class="num">${escapeHtml(statement.aidatPrincipal.periodPrincipalPaidTry)}</td>
            <td class="num">${escapeHtml(statement.delayCompensation.delayCompPaidInPeriodTry)}</td>
            <td class="num">${escapeHtml(statement.aidatPrincipal.closingPrincipalTry)}</td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="section">
      <h2>${escapeHtml(l.secDelayComp)}</h2>
      <table class="kv-table">
        <tbody>
          <tr>
            <th>${escapeHtml(l.delayCompAccrued)} <span class="muted">(${escapeHtml(l.delayCompAccruedNote)})</span></th>
            <td class="num">${escapeHtml(statement.delayCompensation.delayCompAccruedCurrentTry)}</td>
          </tr>
          <tr>
            <th>${escapeHtml(l.delayCompPaidInPeriod)}</th>
            <td class="num">${escapeHtml(statement.delayCompensation.delayCompPaidInPeriodTry)}</td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="section">
      <h2>${escapeHtml(l.secUnallocatedCredit)}</h2>
      <table class="kv-table">
        <tbody>
          <tr>
            <th>${escapeHtml(l.unallocatedCredit)}</th>
            <td class="num">${escapeHtml(statement.unallocatedCreditTry)}</td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="section">
      <h2>${escapeHtml(l.secSenet)}</h2>
      <table>
        <thead>
          <tr>
            <th>${escapeHtml(l.contractNo)}</th>
            <th class="num">${escapeHtml(l.installment)}</th>
            <th>${escapeHtml(l.dueDate)}</th>
            <th class="num">${escapeHtml(l.amountTry)}</th>
            <th>${escapeHtml(l.bucket)}</th>
            <th>${escapeHtml(l.status)}</th>
          </tr>
        </thead>
        <tbody>
          ${senetRows}
        </tbody>
      </table>
      <table class="kv-table">
        <tbody>
          <tr>
            <th>${escapeHtml(l.senetOpenTotal)}</th>
            <td class="num">${escapeHtml(statement.senet.totals.openTry)}</td>
          </tr>
          <tr>
            <th>${escapeHtml(l.senetOpenPastDueTotal)}</th>
            <td class="num">${escapeHtml(statement.senet.totals.openPastDueTry)}</td>
          </tr>
          <tr>
            <th>${escapeHtml(l.senetPaidTotal)}</th>
            <td class="num">${escapeHtml(statement.senet.totals.paidTry)}</td>
          </tr>
          <tr>
            <th>${escapeHtml(l.senetVoidTotal)}</th>
            <td class="num">${escapeHtml(statement.senet.totals.voidTry)}</td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="section">
      <h2>${escapeHtml(l.secRentalPool)}</h2>
      <table>
        <thead>
          <tr>
            <th class="num">${escapeHtml(l.fiscalYear)}</th>
            <th>${escapeHtml(l.contractNo)}</th>
            <th class="num">${escapeHtml(l.grossRevenue)}</th>
            <th class="num">${escapeHtml(l.otaComm)}</th>
            <th class="num">${escapeHtml(l.hkFee)}</th>
            <th class="num">${escapeHtml(l.mgmtShare)}</th>
            <th class="num">${escapeHtml(l.netDistributable)}</th>
            <th class="num">${escapeHtml(l.aidatMahsup)}</th>
            <th class="num">${escapeHtml(l.gvkStopaj)}</th>
            <th class="num">${escapeHtml(l.kdv2)}</th>
            <th class="num">${escapeHtml(l.netBankPayout)}</th>
          </tr>
        </thead>
        <tbody>
          ${rentalPoolRows}
          <tr class="summary-row">
            <td colspan="2">${escapeHtml(l.totals)}</td>
            <td class="num">${escapeHtml(statement.rentalPool.totals.grossRoomRevenueTry)}</td>
            <td class="num">${escapeHtml(statement.rentalPool.totals.otaAgencyCommTry)}</td>
            <td class="num">${escapeHtml(statement.rentalPool.totals.hkTurnoverFeeTry)}</td>
            <td class="num">${escapeHtml(statement.rentalPool.totals.operatorMgmtShareTry)}</td>
            <td class="num">${escapeHtml(statement.rentalPool.totals.netDistributableTry)}</td>
            <td class="num">${escapeHtml(statement.rentalPool.totals.aidatMahsupOffsetTry)}</td>
            <td class="num">${escapeHtml(statement.rentalPool.totals.gvkStopajAmountTry)}</td>
            <td class="num">${escapeHtml(statement.rentalPool.totals.kdv2ReverseChargeTry)}</td>
            <td class="num">${escapeHtml(statement.rentalPool.totals.netBankPayoutTry)}</td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="section">
      <h2>${escapeHtml(l.secPoints)}</h2>
      <table class="kv-table">
        <tbody>
          <tr>
            <th>${escapeHtml(l.pointsBalance)} <span class="muted">(${escapeHtml(l.pointsNote)})</span></th>
            <td class="num">${escapeHtml(statement.points.currentPointsBalance)}</td>
          </tr>
        </tbody>
      </table>
    </section>

    ${controlCheckSection}

    <footer class="stmt-footer">
      ${escapeHtml(l.footer)}
    </footer>
  </div>
</body>
</html>`;
}
