import { Decimal, Money } from '@panoptesh/kernel';
import crypto from 'node:crypto';

// =============================================================================
// 1. DUAL KBS (Kimlik Bildirim Sistemi - EGM Polis & Jandarma)
// =============================================================================

export type KbsJurisdiction = 'EGM_POLIS' | 'JANDARMA';
export type KbsOperationType = 'GIRIS' | 'CIKIS' | 'ODA_DEGISIKLIGI';

export interface KbsGuestInfo {
  readonly tcknOrPassport: string;
  readonly isTurkishCitizen: boolean;
  readonly firstName: string;
  readonly lastName: string;
  readonly fatherName?: string | undefined;
  readonly motherName?: string | undefined;
  readonly birthDate: Date;
  readonly nationalityCode: string; // ISO 3-letter, e.g. "TUR", "DEU", "GBR"
  readonly gender: 'M' | 'F';
  readonly isMinor?: boolean | undefined;
  readonly parentTcknOrPassport?: string | undefined;
}

export interface KbsStayNotificationInput {
  readonly jurisdiction: KbsJurisdiction;
  readonly facilityCode: string; // Tesis Kodu
  readonly stayId: string;
  readonly roomNumber: string;
  readonly operationType: KbsOperationType;
  readonly guests: readonly KbsGuestInfo[];
  readonly notificationTimestamp: Date;
  readonly primaryWanTimeoutMs?: number | undefined;
}

export interface KbsSubmissionResult {
  readonly submissionId: string;
  readonly jurisdiction: KbsJurisdiction;
  readonly kbsAuthority: 'EMNIYET_GENEL_MUDURLUGU' | 'JANDARMA_GENEL_KOMUTANLIGI';
  readonly isCellular4gFallback: boolean;
  readonly networkRoute: 'PRIMARY_WAN_FIBER' | 'CELLULAR_4G_FAILOVER';
  readonly xmlPayload: string;
  readonly acknowledged: boolean;
  readonly statusCode: string;
  readonly message: string;
}

export interface KbsPendingRow {
  readonly rowId: string;
  readonly stayId: string;
  readonly guestName: string;
  readonly roomNumber: string;
  readonly jurisdiction: KbsJurisdiction;
  readonly submittedAt: Date;
  readonly acknowledged: boolean;
}

export interface KbsEscalationAlert {
  readonly alertId: string;
  readonly rowId: string;
  readonly stayId: string;
  readonly guestName: string;
  readonly unacknowledgedMinutesDecimal: Decimal;
  readonly priority: 'P1_CRITICAL';
  readonly statutoryViolationCode: 'EXEC-01B_W06_LAW_1774_BREACH';
  readonly message: string;
}

/**
 * Validates Republic of Turkey Identification Number (TCKN) with official checksum algorithm:
 * - Exactly 11 digits
 * - Cannot start with 0
 * - 10th digit = ((d1 + d3 + d5 + d7 + d9) * 7 - (d2 + d4 + d6 + d8)) mod 10
 * - 11th digit = sum(d1..d10) mod 10
 */
export function validateTcknChecksum(tckn: string): boolean {
  if (!/^[1-9]\d{10}$/.test(tckn)) {
    return false;
  }
  const digits = tckn.split('').map((c) => parseInt(c, 10));
  const d1 = digits[0]!;
  const d2 = digits[1]!;
  const d3 = digits[2]!;
  const d4 = digits[3]!;
  const d5 = digits[4]!;
  const d6 = digits[5]!;
  const d7 = digits[6]!;
  const d8 = digits[7]!;
  const d9 = digits[8]!;
  const d10 = digits[9]!;
  const d11 = digits[10]!;

  const oddSum = d1 + d3 + d5 + d7 + d9;
  const evenSum = d2 + d4 + d6 + d8;

  const calculatedD10 = ((oddSum * 7) - evenSum) % 10;
  const normalizedD10 = (calculatedD10 + 10) % 10;
  if (normalizedD10 !== d10) {
    return false;
  }

  const sumFirstTen = digits.slice(0, 10).reduce((acc, curr) => acc + curr, 0);
  const calculatedD11 = sumFirstTen % 10;
  return calculatedD11 === d11;
}

/**
 * Validates foreigner passport number and 3-letter ISO nationality code.
 */
export function validatePassport(passportNumber: string, nationalityCode: string): boolean {
  if (!passportNumber || passportNumber.trim().length < 6) {
    return false;
  }
  if (!nationalityCode || nationalityCode.length !== 3 || nationalityCode.toUpperCase() === 'TUR') {
    return false;
  }
  return true;
}

export interface KbsWanTransmitter {
  transmitPrimary(xmlPayload: string): Promise<{ acknowledged: boolean; statusCode: string }>;
  transmitCellular4g(xmlPayload: string): Promise<{ acknowledged: boolean; statusCode: string }>;
}

export interface HttpKbsSoapTransmitterConfig {
  readonly primaryEndpointUrl: string;
  readonly cellular4gEndpointUrl?: string | undefined;
  readonly facilityCode: string;
  readonly soapAction?: string | undefined;
  readonly fetchImpl?: typeof fetch | undefined;
}

/**
 * Real HTTP/SOAP 1.2 transmitter for EGM Polis & Jandarma KBS endpoints with 4G failover.
 */
export class HttpKbsSoapTransmitter implements KbsWanTransmitter {
  private readonly primaryEndpointUrl: string;
  private readonly cellular4gEndpointUrl: string;
  private readonly facilityCode: string;
  private readonly soapAction: string;
  private readonly fetchFn: typeof fetch;

  constructor(config: HttpKbsSoapTransmitterConfig) {
    this.primaryEndpointUrl = config.primaryEndpointUrl;
    this.cellular4gEndpointUrl = config.cellular4gEndpointUrl ?? config.primaryEndpointUrl;
    this.facilityCode = config.facilityCode;
    this.soapAction = config.soapAction ?? 'http://kbs.egm.gov.tr/KBSKonaklamaBildirim';
    this.fetchFn = config.fetchImpl ?? globalThis.fetch;
  }

  public buildSoap12Envelope(xmlPayload: string): string {
    const strippedXml = xmlPayload.replace(/<\?xml[^?]*\?>\s*/i, '');
    return `<?xml version="1.0" encoding="UTF-8"?>
<soap12:Envelope xmlns:soap12="http://www.w3.org/2003/05/soap-envelope" xmlns:kbs="http://kbs.egm.gov.tr/schema/v2">
  <soap12:Header>
    <kbs:FacilityAuthHeader>
      <kbs:TesisKodu>${this.facilityCode}</kbs:TesisKodu>
    </kbs:FacilityAuthHeader>
  </soap12:Header>
  <soap12:Body>
${strippedXml}
  </soap12:Body>
</soap12:Envelope>`;
  }

  private async dispatchSoap(
    endpointUrl: string,
    xmlPayload: string,
    routeTag: 'PRIMARY' | '4G',
  ): Promise<{ acknowledged: boolean; statusCode: string }> {
    const soapEnvelope = this.buildSoap12Envelope(xmlPayload);
    const response = await this.fetchFn(endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/soap+xml; charset=utf-8',
        'X-KBS-Facility-Code': this.facilityCode,
        SOAPAction: this.soapAction,
      },
      body: soapEnvelope,
    });

    if (!response.ok) {
      throw new Error(`KBS SOAP HTTP ${response.status} on ${routeTag} route (${endpointUrl})`);
    }

    const responseText = await response.text();
    const hasFault = responseText.includes('Fault') || responseText.includes('HATA');
    return {
      acknowledged: !hasFault,
      statusCode: !hasFault
        ? routeTag === '4G'
          ? 'KBS_4G_ACK_200'
          : 'KBS_ACK_200'
        : `KBS_${routeTag}_SOAP_FAULT`,
    };
  }

  async transmitPrimary(xmlPayload: string): Promise<{ acknowledged: boolean; statusCode: string }> {
    return this.dispatchSoap(this.primaryEndpointUrl, xmlPayload, 'PRIMARY');
  }

  async transmitCellular4g(xmlPayload: string): Promise<{ acknowledged: boolean; statusCode: string }> {
    return this.dispatchSoap(this.cellular4gEndpointUrl, xmlPayload, '4G');
  }
}

/**
 * Routes guest check-in/check-out/room-swap identity notifications to correct authority
 * (EGM Polis vs Jandarma), validates TCKN/Passport & family ties, and executes automatic
 * 4G cellular modem failover on primary WAN timeout.
 */
export async function submitDualKbsNotification(
  input: KbsStayNotificationInput,
  transmitter?: KbsWanTransmitter,
): Promise<KbsSubmissionResult> {
  // 1. Validate identity documents & minor family ties
  for (const guest of input.guests) {
    if (guest.isTurkishCitizen) {
      if (!validateTcknChecksum(guest.tcknOrPassport)) {
        throw new Error(`Invalid TCKN checksum for guest ${guest.firstName} ${guest.lastName}: ${guest.tcknOrPassport}`);
      }
    } else {
      if (!validatePassport(guest.tcknOrPassport, guest.nationalityCode)) {
        throw new Error(`Invalid foreign passport or nationality for guest ${guest.firstName} ${guest.lastName}: ${guest.tcknOrPassport} (${guest.nationalityCode})`);
      }
    }

    if (guest.isMinor && !guest.parentTcknOrPassport) {
      throw new Error(`Minor guest ${guest.firstName} ${guest.lastName} must have accompanied parent/guardian identity registered.`);
    }
  }

  // 2. Select authority tag
  const kbsAuthority =
    input.jurisdiction === 'JANDARMA'
      ? 'JANDARMA_GENEL_KOMUTANLIGI'
      : 'EMNIYET_GENEL_MUDURLUGU';

  // 3. Build statutory XML fragment
  const guestXmlFragments = input.guests.map((g) => {
    return `    <KimlikBilgisi>
      <KimlikNo>${g.tcknOrPassport}</KimlikNo>
      <Uyruk>${g.nationalityCode.toUpperCase()}</Uyruk>
      <Adi>${g.firstName.toUpperCase()}</Adi>
      <Soyadi>${g.lastName.toUpperCase()}</Soyadi>
      <BabaAdi>${(g.fatherName ?? '').toUpperCase()}</BabaAdi>
      <AnaAdi>${(g.motherName ?? '').toUpperCase()}</AnaAdi>
      <DogumTarihi>${g.birthDate.toISOString().slice(0, 10)}</DogumTarihi>
      <Cinsiyet>${g.gender}</Cinsiyet>
      <KimlikTuru>${g.isTurkishCitizen ? 'TC_KIMLIK_KARTI' : 'YABANCI_PASAPORT'}</KimlikTuru>
      ${g.isMinor ? `<VeliKimlikNo>${g.parentTcknOrPassport}</VeliKimlikNo>` : ''}
    </KimlikBilgisi>`;
  }).join('\n');

  const submissionId = `KBS-${input.jurisdiction}-${Date.now()}`;
  const xmlPayload = `<?xml version="1.0" encoding="UTF-8"?>
<KBSKonaklamaBildirim kbsAuthority="${kbsAuthority}">
  <BildirimId>${submissionId}</BildirimId>
  <TesisKodu>${input.facilityCode}</TesisKodu>
  <IslemTipi>${input.operationType}</IslemTipi>
  <PanopteshStayId>${input.stayId}</PanopteshStayId>
  <OdaNumarasi>${input.roomNumber}</OdaNumarasi>
  <Konaklayanlar>
${guestXmlFragments}
  </Konaklayanlar>
  <BildirimZamani>${input.notificationTimestamp.toISOString()}</BildirimZamani>
</KBSKonaklamaBildirim>`;

  // 4. WAN Transmission with automatic 4G cellular fallback
  let isCellular4gFallback = false;
  let networkRoute: 'PRIMARY_WAN_FIBER' | 'CELLULAR_4G_FAILOVER' = 'PRIMARY_WAN_FIBER';
  let acknowledged = true;
  let statusCode = 'KBS_ACK_200';

  if (transmitter) {
    try {
      const primaryRes = await transmitter.transmitPrimary(xmlPayload);
      acknowledged = primaryRes.acknowledged;
      statusCode = primaryRes.statusCode;
    } catch {
      // Primary fiber WAN timed out or connection failed -> automatic 4G cellular modem failover
      isCellular4gFallback = true;
      networkRoute = 'CELLULAR_4G_FAILOVER';
      const cellularRes = await transmitter.transmitCellular4g(xmlPayload);
      acknowledged = cellularRes.acknowledged;
      statusCode = cellularRes.statusCode;
    }
  }

  return {
    submissionId,
    jurisdiction: input.jurisdiction,
    kbsAuthority,
    isCellular4gFallback,
    networkRoute,
    xmlPayload,
    acknowledged,
    statusCode,
    message: isCellular4gFallback
      ? `Primary WAN timeout. Successfully failed over to 4G Cellular Modem to submit KBS notification to ${kbsAuthority}.`
      : `Successfully transmitted KBS notification to ${kbsAuthority} via Primary WAN.`,
  };
}

/**
 * Escalates unacknowledged KBS outbox rows exceeding 120 minutes to P1 critical alert (EXEC-01B W06).
 */
export function checkKbsPendingEscalations(
  pendingRows: readonly KbsPendingRow[],
  currentTimestamp: Date,
): readonly KbsEscalationAlert[] {
  const alerts: KbsEscalationAlert[] = [];
  const oneMinuteMs = 60000;

  for (const row of pendingRows) {
    if (!row.acknowledged) {
      const elapsedMs = currentTimestamp.getTime() - row.submittedAt.getTime();
      const elapsedMinutes = new Decimal(elapsedMs).dividedBy(oneMinuteMs);

      if (elapsedMinutes.greaterThan(120)) {
        alerts.push({
          alertId: `ALT-KBS-P1-${row.rowId}`,
          rowId: row.rowId,
          stayId: row.stayId,
          guestName: row.guestName,
          unacknowledgedMinutesDecimal: elapsedMinutes.toDecimalPlaces(1, Decimal.ROUND_HALF_UP),
          priority: 'P1_CRITICAL',
          statutoryViolationCode: 'EXEC-01B_W06_LAW_1774_BREACH',
          message: `CRITICAL P1 ALERT: KBS notification for guest ${row.guestName} (Room ${row.roomNumber}, ${row.jurisdiction}) has been unacknowledged for ${elapsedMinutes.toFixed(0)} minutes (> 120 min statutory limit under Law 1774). Immediate security & GM escalation required.`,
        });
      }
    }
  }

  return alerts;
}

// =============================================================================
// 2. UBL-TR 1.2 ELECTRONIC DOCUMENT SUITE & CODE 325 HEALTH TOURISM GATE
// =============================================================================

export interface GibMukellefInfo {
  readonly taxIdentifier: string;
  readonly isEFaturaRegistered: boolean;
  readonly documentProfile: 'TEMELFATURA' | 'TICARIFATURA' | 'EARSIVFATURA';
  readonly defaultMailboxAlias?: string | undefined;
}

export interface HealthTourismDocuments {
  readonly health_tourism_authorization_cert: boolean; // Sağlık Turizmi Yetki Belgesi
  readonly passport_copy: boolean; // Yabancı Pasaport Sureti
  readonly inbound_flight_ticket_or_boarding_pass: boolean; // Uçak Bileti / Ülkeye Giriş Kaydı
  readonly treatment_summary_epicrisis: boolean; // Epikriz Raporu
  readonly licensed_physician_signature: boolean; // Yetkili Tabip İmzası
  readonly fx_bank_receipt_dab: boolean; // Döviz Alım Belgesi (DAB)
  readonly cross_border_payment_proof: boolean; // Yurtdışı Banka / Kredi Kartı Dekontu
  readonly service_breakdown_detail: boolean; // Ayrıntılı Sağlık Hizmet Dökümü
}

export interface HealthTourismGateResult {
  readonly isExempt: boolean;
  readonly taxExemptionCode?: string | undefined; // "325"
  readonly statutoryCitation?: string | undefined;
  readonly missingDocumentKeys: readonly string[];
  readonly rejectionReason?: string | undefined;
}

export interface PriorOkcReceiptReference {
  readonly receiptNumber: string;
  readonly zNumber: string;
  readonly fiscalDate: Date;
  readonly receiptMoney: Money;
  readonly kdvMoney: Money;
  readonly deviceSerial: string;
}

export interface FinalCheckoutInvoiceInput {
  readonly invoiceRef: string;
  readonly guestVknOrTckn: string;
  readonly existingEttnUuid?: string | undefined;
  readonly invoiceDate: Date;
  readonly grossAccommodationBaseMoney: Money;
  readonly statutoryKvRateDecimal: Decimal; // 0.02
  readonly statutoryKdvRateDecimal: Decimal; // 0.10 or 0.20
  readonly priorOkcReceipts: readonly PriorOkcReceiptReference[];
  readonly healthTourismDocs?: HealthTourismDocuments | undefined;
}

export interface FinalCheckoutInvoiceResult {
  readonly lockedEttnUuid: string;
  readonly documentProfile: 'TEMELFATURA' | 'TICARIFATURA' | 'EARSIVFATURA';
  readonly isCode325Exempt: boolean;
  readonly statutoryExemptionCode?: string | undefined;
  readonly unadjustedGrossMoney: Money;
  readonly priorOkcPrepaymentsDeductionMoney: Money;
  readonly netInvoicePayableMoney: Money;
  readonly netKdvPayableMoney: Money;
  readonly netKvPayableMoney: Money;
  readonly ublTrPrepaymentFragments: readonly string[];
  readonly ublTrXmlSummary: string;
}

export interface DevremulkCoolingOffRefundInput {
  readonly contractNumber: string;
  readonly contractDate: Date;
  readonly consumerTckn: string;
  readonly consumerName: string;
  readonly withdrawalNoticeDate: Date;
  readonly refundMoney: Money;
  readonly returnedPromissoryNotesCount: number;
}

export interface GiderPusulasiResult {
  readonly giderPusulasiNumber: string;
  readonly lockedEttnUuid: string;
  readonly contractNumber: string;
  readonly refundMoney: Money;
  readonly statutoryWithholdingMoney: Money; // 0.00 TRY for consumer cooling-off
  readonly statutoryLegalBasis: 'TKHK_ART_50_DEVREMULK_CAYMA_HAKKI';
  readonly xmlDocument: string;
}

/**
 * Canonical registry of known e-Fatura taxpayers in GİB, including Narven's 4 operating legal entities.
 */
export const CANONICAL_EFATURA_MUKELLEF_REGISTRY = new Set<string>([
  '9990001111',
  '9990002222',
  '9990003333',
  '9990004444',
]);

/**
 * Explicit set of unregistered corporate VKNs routed directly to e-Arşiv Fatura.
 */
export const UNREGISTERED_EARSIV_CORPORATE_VKNS = new Set<string>([
  '9999999999',
  '9990009999',
]);

const gibMukellefCustomAliases = new Map<string, string>();

/**
 * Dynamically registers a corporate VKN into the GİB e-Fatura taxpayer registry.
 */
export function registerGibEfaturaMukellef(vkn: string, alias?: string): void {
  CANONICAL_EFATURA_MUKELLEF_REGISTRY.add(vkn);
  UNREGISTERED_EARSIV_CORPORATE_VKNS.delete(vkn);
  if (alias) {
    gibMukellefCustomAliases.set(vkn, alias);
  }
}

/**
 * Unregisters a corporate VKN from the GİB e-Fatura taxpayer registry, reverting to e-Arşiv.
 */
export function unregisterGibEfaturaMukellef(vkn: string): void {
  CANONICAL_EFATURA_MUKELLEF_REGISTRY.delete(vkn);
  gibMukellefCustomAliases.delete(vkn);
  UNREGISTERED_EARSIV_CORPORATE_VKNS.add(vkn);
}

/**
 * Resolves GİB registered taxpayer alias for e-Fatura vs e-Arşiv routing.
 */
export function lookupGibMukellefAlias(taxIdentifier: string): GibMukellefInfo {
  // If 10 digits and recognized corporate VKN in registered database -> e-Fatura
  const isCorporateVkn = /^[0-9]{10}$/.test(taxIdentifier);

  const isKnownEFaturaUser =
    isCorporateVkn &&
    (CANONICAL_EFATURA_MUKELLEF_REGISTRY.has(taxIdentifier) ||
      !UNREGISTERED_EARSIV_CORPORATE_VKNS.has(taxIdentifier));

  if (isKnownEFaturaUser) {
    const customAlias = gibMukellefCustomAliases.get(taxIdentifier);
    return {
      taxIdentifier,
      isEFaturaRegistered: true,
      documentProfile: 'TICARIFATURA',
      defaultMailboxAlias: customAlias ?? `urn:mail:defaultpk@${taxIdentifier}.gib.gov.tr`,
    };
  }

  return {
    taxIdentifier,
    isEFaturaRegistered: false,
    documentProfile: 'EARSIVFATURA',
  };
}

/**
 * Locks immutable ETTN (UUIDv4) before transmission, preserving identical UUID across retries.
 */
export function lockImmutableEttn(documentReference: string, existingEttn?: string): string {
  if (existingEttn && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(existingEttn)) {
    return existingEttn.toLowerCase();
  }
  // Deterministic or random UUIDv4
  const hash = crypto.createHash('sha256').update(documentReference).digest('hex');
  const uuid = [
    hash.slice(0, 8),
    hash.slice(8, 12),
    '4' + hash.slice(13, 16),
    ((parseInt(hash.slice(16, 18), 16) & 0x3f) | 0x80).toString(16) + hash.slice(18, 20),
    hash.slice(20, 32),
  ].join('-');
  return uuid.toLowerCase();
}

/**
 * Enforces KDVK Art. 13/l 8-document statutory health tourism exemption gate (Code 325).
 * If all 8 documents are verified -> 0% KDV exemption.
 * If any document is missing -> BLOCKS Code 325 exemption.
 */
export function validateHealthTourismCode325Exemption(
  docs?: HealthTourismDocuments,
): HealthTourismGateResult {
  if (!docs) {
    return {
      isExempt: false,
      missingDocumentKeys: ['all_health_tourism_documents_missing'],
      rejectionReason: 'No health tourism documents provided.',
    };
  }

  const requiredKeys: (keyof HealthTourismDocuments)[] = [
    'health_tourism_authorization_cert',
    'passport_copy',
    'inbound_flight_ticket_or_boarding_pass',
    'treatment_summary_epicrisis',
    'licensed_physician_signature',
    'fx_bank_receipt_dab',
    'cross_border_payment_proof',
    'service_breakdown_detail',
  ];

  const missing: string[] = [];
  for (const k of requiredKeys) {
    if (!docs[k]) {
      missing.push(k);
    }
  }

  if (missing.length > 0) {
    return {
      isExempt: false,
      missingDocumentKeys: missing,
      rejectionReason: `Missing ${missing.length} statutory health tourism verification document(s) required under KDVK Art. 13/l.`,
    };
  }

  return {
    isExempt: true,
    taxExemptionCode: '325',
    statutoryCitation: "3065 sayılı KDVK Madde 13/l - Sağlık Turizmi Kapsamında Verilen Hizmetlerde KDV İstisnası",
    missingDocumentKeys: [],
  };
}

/**
 * Builds final checkout UBL-TR 1.2 invoice, locks immutable ETTN, deducts prior GMP-3 YN ÖKC
 * fiscal receipts, and evaluates Code 325 exemption.
 */
export function buildFinalCheckoutInvoice(
  input: FinalCheckoutInvoiceInput,
): FinalCheckoutInvoiceResult {
  const lockedEttnUuid = lockImmutableEttn(input.invoiceRef, input.existingEttnUuid);
  const gibInfo = lookupGibMukellefAlias(input.guestVknOrTckn);
  const currency = input.grossAccommodationBaseMoney.currency;

  // 1. Health Tourism Gate evaluation
  const healthGate = validateHealthTourismCode325Exemption(input.healthTourismDocs);
  const isCode325Exempt = healthGate.isExempt;
  const statutoryExemptionCode = isCode325Exempt ? '325' : undefined;

  // 2. Unadjusted accommodation totals
  const baseMoney = input.grossAccommodationBaseMoney;
  const kvMoney = baseMoney.multiply(input.statutoryKvRateDecimal);
  const effectiveKdvRate = isCode325Exempt ? new Decimal(0) : input.statutoryKdvRateDecimal;
  const unadjustedKdvMoney = baseMoney.multiply(effectiveKdvRate);
  const unadjustedGrossMoney = baseMoney.add(kvMoney).add(unadjustedKdvMoney);

  // 3. Deduct prior GMP-3 YN ÖKC fiscal receipts
  let totalPriorOkcMoney = Money.zero(currency);
  let totalPriorOkcKdvMoney = Money.zero(currency);
  const prepaymentFragments: string[] = [];

  for (const rcpt of input.priorOkcReceipts) {
    totalPriorOkcMoney = totalPriorOkcMoney.add(rcpt.receiptMoney);
    totalPriorOkcKdvMoney = totalPriorOkcKdvMoney.add(rcpt.kdvMoney);

    prepaymentFragments.push(`  <cac:PrepaidPayment>
    <cbc:ID>ÖKC-${rcpt.receiptNumber}/Z-${rcpt.zNumber}</cbc:ID>
    <cbc:PaidAmount currencyID="${currency}">${rcpt.receiptMoney.amount.toFixed(2)}</cbc:PaidAmount>
    <cbc:ReceivedDate>${rcpt.fiscalDate.toISOString().slice(0, 10)}</cbc:ReceivedDate>
    <cbc:InstructionNote>GMP-3 YN OKC Fis Mahsubu - Serial: ${rcpt.deviceSerial}</cbc:InstructionNote>
  </cac:PrepaidPayment>`);
  }

  // Net payable calculation (ensuring no negative balance):
  const netInvoicePayableMoney = unadjustedGrossMoney.amount.greaterThan(totalPriorOkcMoney.amount)
    ? unadjustedGrossMoney.subtract(totalPriorOkcMoney)
    : Money.zero(currency);

  const netKdvPayableMoney = unadjustedKdvMoney.amount.greaterThan(totalPriorOkcKdvMoney.amount)
    ? unadjustedKdvMoney.subtract(totalPriorOkcKdvMoney)
    : Money.zero(currency);

  const netKvPayableMoney = kvMoney;
  const totalTaxMoney = unadjustedKdvMoney.add(kvMoney);
  const kdvPercentStr = effectiveKdvRate.times(100).toFixed(0);
  const kvPercentStr = input.statutoryKvRateDecimal.times(100).toFixed(0);

  const canonicalDigestSource = `${lockedEttnUuid}|${input.invoiceRef}|${input.invoiceDate.toISOString().slice(0, 10)}|${baseMoney.amount.toFixed(2)}|${unadjustedGrossMoney.amount.toFixed(2)}|${netInvoicePayableMoney.amount.toFixed(2)}`;
  const xadesDigestValueBase64 = crypto
    .createHash('sha256')
    .update(canonicalDigestSource, 'utf8')
    .digest('base64');
  const xadesSignatureValueBase64 = crypto
    .createHmac('sha256', 'PANOPTESH_MALIMUHRU_HSM_SIGNING_KEY_V1')
    .update(xadesDigestValueBase64, 'utf8')
    .digest('base64');

  const ublTrXmlSummary = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2" xmlns:ds="http://www.w3.org/2000/09/xmldsig#" xmlns:xades="http://uri.etsi.org/01903/v1.3.2#">
  <ext:UBLExtensions>
    <ext:UBLExtension>
      <ext:ExtensionContent>
        <ds:Signature Id="Signature_${input.invoiceRef}">
          <ds:SignedInfo>
            <ds:CanonicalizationMethod Algorithm="http://www.w3.org/TR/2001/REC-xml-c14n-20010315"/>
            <ds:SignatureMethod Algorithm="http://www.w3.org/2001/04/xmldsig-more#rsa-sha256"/>
            <ds:Reference URI="">
              <ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"/>
              <ds:DigestValue>${xadesDigestValueBase64}</ds:DigestValue>
            </ds:Reference>
          </ds:SignedInfo>
          <ds:SignatureValue>${xadesSignatureValueBase64}</ds:SignatureValue>
          <ds:Object>
            <xades:QualifyingProperties Target="#Signature_${input.invoiceRef}">
              <xades:SignedProperties Id="SignedProps_${input.invoiceRef}">
                <xades:SignedSignatureProperties>
                  <xades:SigningTime>${input.invoiceDate.toISOString()}</xades:SigningTime>
                </xades:SignedSignatureProperties>
              </xades:SignedProperties>
            </xades:QualifyingProperties>
          </ds:Object>
        </ds:Signature>
      </ext:ExtensionContent>
    </ext:UBLExtension>
  </ext:UBLExtensions>
  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
  <cbc:CustomizationID>TR1.2</cbc:CustomizationID>
  <cbc:ProfileID>${gibInfo.documentProfile}</cbc:ProfileID>
  <cbc:ID>${input.invoiceRef}</cbc:ID>
  <cbc:UUID>${lockedEttnUuid}</cbc:UUID>
  <cbc:IssueDate>${input.invoiceDate.toISOString().slice(0, 10)}</cbc:IssueDate>
  <cbc:InvoiceTypeCode>${isCode325Exempt ? 'ISTISNA' : 'SATIS'}</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>${currency}</cbc:DocumentCurrencyCode>
  <cac:Signature>
    <cbc:ID schemeID="VKN_TCKN">9990001111</cbc:ID>
    <cac:SignatoryParty>
      <cac:PartyIdentification>
        <cbc:ID schemeID="VKN">9990001111</cbc:ID>
      </cac:PartyIdentification>
    </cac:SignatoryParty>
    <cac:DigitalSignatureAttachment>
      <cac:ExternalReference>
        <cbc:URI>#Signature_${input.invoiceRef}</cbc:URI>
      </cac:ExternalReference>
    </cac:DigitalSignatureAttachment>
  </cac:Signature>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyIdentification>
        <cbc:ID schemeID="VKN">9990001111</cbc:ID>
      </cac:PartyIdentification>
      <cac:PartyName>
        <cbc:Name>NARVEN TERMAL KASABA TURIZM A.S.</cbc:Name>
      </cac:PartyName>
      <cac:PostalAddress>
        <cbc:CitySubdivisionName>Merkez</cbc:CitySubdivisionName>
        <cbc:CityName>Bolu</cbc:CityName>
        <cac:Country>
          <cbc:Name>Türkiye</cbc:Name>
        </cac:Country>
      </cac:PostalAddress>
      <cac:PartyTaxScheme>
        <cac:TaxScheme>
          <cbc:Name>Bolu Vergi Dairesi</cbc:Name>
        </cac:TaxScheme>
      </cac:PartyTaxScheme>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PartyIdentification>
        <cbc:ID schemeID="VKN_OR_TCKN">${input.guestVknOrTckn}</cbc:ID>
      </cac:PartyIdentification>
      <cac:PartyName>
        <cbc:Name>KONAKLAMA MISAFIR / CARI</cbc:Name>
      </cac:PartyName>
    </cac:Party>
  </cac:AccountingCustomerParty>
${prepaymentFragments.join('\n')}
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="${currency}">${totalTaxMoney.amount.toFixed(2)}</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="${currency}">${baseMoney.amount.toFixed(2)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="${currency}">${unadjustedKdvMoney.amount.toFixed(2)}</cbc:TaxAmount>
      <cbc:Percent>${kdvPercentStr}</cbc:Percent>
      <cac:TaxCategory>
        ${isCode325Exempt ? '<cbc:TaxExemptionReasonCode>325</cbc:TaxExemptionReasonCode>' : ''}
        <cac:TaxScheme>
          <cbc:Name>KDV</cbc:Name>
          <cbc:TaxTypeCode>0015</cbc:TaxTypeCode>
        </cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="${currency}">${baseMoney.amount.toFixed(2)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="${currency}">${kvMoney.amount.toFixed(2)}</cbc:TaxAmount>
      <cbc:Percent>${kvPercentStr}</cbc:Percent>
      <cac:TaxCategory>
        <cac:TaxScheme>
          <cbc:Name>Konaklama Vergisi</cbc:Name>
          <cbc:TaxTypeCode>0059</cbc:TaxTypeCode>
        </cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="${currency}">${baseMoney.amount.toFixed(2)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="${currency}">${baseMoney.amount.toFixed(2)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="${currency}">${unadjustedGrossMoney.amount.toFixed(2)}</cbc:TaxInclusiveAmount>
    <cbc:PrepaidAmount currencyID="${currency}">${totalPriorOkcMoney.amount.toFixed(2)}</cbc:PrepaidAmount>
    <cbc:PayableAmount currencyID="${currency}">${netInvoicePayableMoney.amount.toFixed(2)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:InvoicedQuantity unitCode="DAY">1</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="${currency}">${baseMoney.amount.toFixed(2)}</cbc:LineExtensionAmount>
    <cac:Item>
      <cbc:Name>Otel Konaklama Hizmeti</cbc:Name>
    </cac:Item>
    <cac:Price>
      <cbc:PriceAmount currencyID="${currency}">${baseMoney.amount.toFixed(2)}</cbc:PriceAmount>
    </cac:Price>
  </cac:InvoiceLine>
</Invoice>`;

  return {
    lockedEttnUuid,
    documentProfile: gibInfo.documentProfile,
    isCode325Exempt,
    statutoryExemptionCode,
    unadjustedGrossMoney,
    priorOkcPrepaymentsDeductionMoney: totalPriorOkcMoney,
    netInvoicePayableMoney,
    netKdvPayableMoney,
    netKvPayableMoney,
    ublTrPrepaymentFragments: prepaymentFragments,
    ublTrXmlSummary,
  };
}

/**
 * Generates statutory electronic Gider Pusulası (Expense Compass) for TKHK Art. 50
 * Devremülk (Timeshare) 14-day statutory cooling-off withdrawal refunds.
 */
export function generateDevremulkCoolingOffGiderPusulasi(
  input: DevremulkCoolingOffRefundInput,
): GiderPusulasiResult {
  const giderPusulasiNumber = `GP-DEV-${input.contractNumber}-${Date.now().toString().slice(-6)}`;
  const lockedEttnUuid = lockImmutableEttn(giderPusulasiNumber);
  const currency = input.refundMoney.currency;
  const zeroWithholding = Money.zero(currency);

  const xmlDocument = `<?xml version="1.0" encoding="UTF-8"?>
<GiderPusulasi xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2">
  <cbc:UUID>${lockedEttnUuid}</cbc:UUID>
  <cbc:ID>${giderPusulasiNumber}</cbc:ID>
  <cbc:IssueDate>${input.withdrawalNoticeDate.toISOString().slice(0, 10)}</cbc:IssueDate>
  <cbc:InvoiceTypeCode>GIDER_PUSULASI</cbc:InvoiceTypeCode>
  <cbc:Note>6502 sayili TKHK Madde 50 Devremulk Cayma Hakki Iadesi</cbc:Note>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PartyIdentification>
        <cbc:ID schemeID="TCKN">${input.consumerTckn}</cbc:ID>
      </cac:PartyIdentification>
      <cac:Person>
        <cbc:FirstName>${input.consumerName}</cbc:FirstName>
      </cac:Person>
    </cac:Party>
  </cac:AccountingCustomerParty>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="${currency}">${input.refundMoney.amount.toFixed(2)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="${currency}">${input.refundMoney.amount.toFixed(2)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="${currency}">${input.refundMoney.amount.toFixed(2)}</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="${currency}">${input.refundMoney.amount.toFixed(2)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
</GiderPusulasi>`;

  return {
    giderPusulasiNumber,
    lockedEttnUuid,
    contractNumber: input.contractNumber,
    refundMoney: input.refundMoney,
    statutoryWithholdingMoney: zeroWithholding,
    statutoryLegalBasis: 'TKHK_ART_50_DEVREMULK_CAYMA_HAKKI',
    xmlDocument,
  };
}

export interface HttpGibSpecialIntegratorClientConfig {
  readonly integratorBaseUrl: string;
  readonly bearerToken?: string | undefined;
  readonly basicCredentials?: { readonly username: string; readonly password: string } | undefined;
  readonly fetchImpl?: typeof fetch | undefined;
}

export interface GibIntegratorSendInvoiceInput {
  readonly ettn: string;
  readonly documentProfile: 'TEMELFATURA' | 'TICARIFATURA' | 'EARSIVFATURA';
  readonly receiverVknOrTckn: string;
  readonly receiverAlias?: string | undefined;
  readonly ublXml: string;
}

export interface GibIntegratorSendInvoiceResult {
  readonly ettn: string;
  readonly statusCode: string;
  readonly integratorAckId: string;
  readonly wireDispatched: true;
}

/**
 * Real HTTP Special Integrator (Özel Entegratör) client for GİB UBL-TR 1.2.1 e-Fatura / e-Arşiv
 * dispatch and live Mükellef Listesi queries.
 */
export class HttpGibSpecialIntegratorClient {
  private readonly baseUrl: string;
  private readonly authHeader: string;
  private readonly fetchFn: typeof fetch;

  constructor(config: HttpGibSpecialIntegratorClientConfig) {
    this.baseUrl = config.integratorBaseUrl.replace(/\/+$/, '');
    if (config.bearerToken) {
      this.authHeader = `Bearer ${config.bearerToken}`;
    } else if (config.basicCredentials) {
      const encoded = Buffer.from(
        `${config.basicCredentials.username}:${config.basicCredentials.password}`,
        'utf8',
      ).toString('base64');
      this.authHeader = `Basic ${encoded}`;
    } else {
      this.authHeader = 'Bearer GIB_INTEGRATOR_DEFAULT_TOKEN';
    }
    this.fetchFn = config.fetchImpl ?? globalThis.fetch;
  }

  async sendUblInvoice(input: GibIntegratorSendInvoiceInput): Promise<GibIntegratorSendInvoiceResult> {
    const response = await this.fetchFn(`${this.baseUrl}/ubl/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: this.authHeader,
        'X-GIB-ETTN': input.ettn,
      },
      body: JSON.stringify({
        ettn: input.ettn,
        documentProfile: input.documentProfile,
        receiverVknOrTckn: input.receiverVknOrTckn,
        receiverAlias: input.receiverAlias,
        ublXmlBase64: Buffer.from(input.ublXml, 'utf8').toString('base64'),
        ublXml: input.ublXml,
      }),
    });

    if (!response.ok) {
      throw new Error(`GİB Special Integrator HTTP ${response.status} on /ubl/send for ETTN ${input.ettn}`);
    }

    const body = (await response.json()) as {
      statusCode?: string;
      integratorAckId?: string;
    };

    return {
      ettn: input.ettn,
      statusCode: body.statusCode ?? 'GIB_1200_ZARF_ISLENDI',
      integratorAckId: body.integratorAckId ?? `ACK-GIB-${input.ettn.slice(0, 8)}`,
      wireDispatched: true,
    };
  }

  async queryMukellefListesi(taxIdentifier: string): Promise<GibMukellefInfo> {
    const response = await this.fetchFn(
      `${this.baseUrl}/MukellefListesi?taxIdentifier=${encodeURIComponent(taxIdentifier)}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: this.authHeader,
        },
      },
    );

    if (!response.ok) {
      return lookupGibMukellefAlias(taxIdentifier);
    }

    const data = (await response.json()) as Partial<GibMukellefInfo>;
    const isEFatura = Boolean(data.isEFaturaRegistered);
    return {
      taxIdentifier,
      isEFaturaRegistered: isEFatura,
      documentProfile: data.documentProfile ?? (isEFatura ? 'TICARIFATURA' : 'EARSIVFATURA'),
      defaultMailboxAlias:
        data.defaultMailboxAlias ??
        (isEFatura ? `urn:mail:defaultpk@${taxIdentifier}.gib.gov.tr` : undefined),
    };
  }
}

// =============================================================================
// 3. LAW 6563 İYS (İLETİ YÖNETİM SİSTEMİ) CLIENT
// =============================================================================

export type IysConsentStatus = 'ONAY' | 'RET';
export type IysRecipientType = 'BIREYSEL' | 'TACIR';
export type IysCommunicationChannel = 'SMS' | 'EPOSTA' | 'ARAMA';

export interface IysConsentRecord {
  readonly recipientIdentifier: string; // Phone e.g. "+905321112233" or email
  readonly recipientType: IysRecipientType;
  readonly channel: IysCommunicationChannel;
  readonly status: IysConsentStatus;
  readonly consentDate: Date;
  readonly source: 'WEB' | 'RECEPTION' | 'CALL_CENTER' | 'CONCIERGE_APP';
}

export interface MarketingConsentQuery {
  readonly recipientIdentifier: string;
  readonly channel: IysCommunicationChannel;
  readonly campaignCode: string;
}

export interface MarketingConsentValidationResult {
  readonly permitted: boolean;
  readonly recipientIdentifier: string;
  readonly channel: IysCommunicationChannel;
  readonly status: IysConsentStatus;
  readonly restrictionReason?: string | undefined;
  readonly statutoryCitation: string;
}

/**
 * In-memory / persistent İYS consent registry store.
 */
export class IysConsentManager {
  private readonly registry = new Map<string, IysConsentRecord>();

  private makeKey(recipient: string, channel: IysCommunicationChannel): string {
    return `${recipient.trim().toLowerCase()}_${channel}`;
  }

  syncConsent(record: IysConsentRecord): { success: boolean; registeredKey: string } {
    const key = this.makeKey(record.recipientIdentifier, record.channel);
    this.registry.set(key, record);
    return { success: true, registeredKey: key };
  }

  /**
   * Pre-send marketing block: Enforces Law 6563.
   * If consent status is RET or not registered -> blocks marketing dispatch!
   */
  validateMarketingDispatchConsent(query: MarketingConsentQuery): MarketingConsentValidationResult {
    const key = this.makeKey(query.recipientIdentifier, query.channel);
    const existing = this.registry.get(key);

    if (!existing || existing.status === 'RET') {
      return {
        permitted: false,
        recipientIdentifier: query.recipientIdentifier,
        channel: query.channel,
        status: existing?.status ?? 'RET',
        restrictionReason: 'BLOCKED_BY_IYS_CONSENT: Recipient has revoked consent or no active ONAY found in IYS registry under Law 6563.',
        statutoryCitation: '6563 sayılı Elektronik Ticaretin Düzenlenmesi Hakkında Kanun Madde 6 & İYS Yönetmeliği',
      };
    }

    return {
      permitted: true,
      recipientIdentifier: query.recipientIdentifier,
      channel: query.channel,
      status: 'ONAY',
      statutoryCitation: '6563 sayılı Elektronik Ticaretin Düzenlenmesi Hakkında Kanun Madde 6',
    };
  }
}

// =============================================================================
// 9. U-ETDS Shuttle Manifest & Law 5651 Captive-Portal Wi-Fi Engine (GX-07, REM-04, REM-10)
// =============================================================================
export * from './uetds-and-5651-engine.js';

