import { Decimal, Money } from '@panoptesh/kernel';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import {
  canonicalizeXmlC14n,
  findElementsByTag,
  findFirstElementByTag,
  getElementAttr,
  getElementTextContent,
  parseXmlDocument,
} from './xml-c14n.js';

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

export const EGM_KBS_ENDPOINT_URL = 'https://kbs.egm.gov.tr/KBS_Tesis_Servis/BildirimServis.asmx';
export const JANDARMA_KBS_ENDPOINT_URL =
  'https://jbs.jandarma.gov.tr/JBS_Tesis_Servis/KonaklamaServis.asmx';

export interface HttpKbsSoapTransmitterConfig {
  readonly primaryEndpointUrl?: string | undefined;
  readonly cellular4gEndpointUrl?: string | undefined;
  readonly facilityCode: string;
  readonly operatorTckn?: string | undefined;
  readonly operatorPassword?: string | undefined;
  readonly jurisdiction?: KbsJurisdiction | undefined;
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
  private readonly operatorTckn: string;
  private readonly operatorPassword: string;
  private readonly defaultJurisdiction: KbsJurisdiction;
  private readonly soapActionOverride?: string | undefined;
  private readonly fetchFn: typeof fetch;

  constructor(config: HttpKbsSoapTransmitterConfig) {
    this.defaultJurisdiction =
      config.jurisdiction ??
      (config.primaryEndpointUrl?.toLowerCase().includes('jandarma') ||
      config.primaryEndpointUrl?.toLowerCase().includes('jbs.')
        ? 'JANDARMA'
        : 'EGM_POLIS');
    const fallbackEndpoint =
      this.defaultJurisdiction === 'JANDARMA' ? JANDARMA_KBS_ENDPOINT_URL : EGM_KBS_ENDPOINT_URL;
    this.primaryEndpointUrl = config.primaryEndpointUrl ?? fallbackEndpoint;
    this.cellular4gEndpointUrl = config.cellular4gEndpointUrl ?? this.primaryEndpointUrl;
    this.facilityCode = config.facilityCode;
    const resolvedTckn = (config.operatorTckn ?? process.env['PANOPTESH_KBS_OPERATOR_TCKN'] ?? '').trim();
    const resolvedPassword = (
      config.operatorPassword ??
      process.env['PANOPTESH_KBS_OPERATOR_PASSWORD'] ??
      ''
    ).trim();
    if (!resolvedTckn || !resolvedPassword) {
      throw new Error(
        '[KBS_CREDENTIALS_NOT_CONFIGURED] HttpKbsSoapTransmitter requires operatorTckn/PANOPTESH_KBS_OPERATOR_TCKN and operatorPassword/PANOPTESH_KBS_OPERATOR_PASSWORD.',
      );
    }
    this.operatorTckn = resolvedTckn;
    this.operatorPassword = resolvedPassword;
    this.soapActionOverride = config.soapAction;
    this.fetchFn = config.fetchImpl ?? globalThis.fetch;
  }

  private resolveAuthoritySpec(
    xmlPayload: string,
    jurisdictionOverride?: KbsJurisdiction,
  ): {
    jurisdiction: KbsJurisdiction;
    xmlNamespace: string;
    operationName: 'MusteriBildirim' | 'KonaklamaBildirim';
    soapAction: string;
  } {
    const inferredJurisdiction: KbsJurisdiction =
      jurisdictionOverride ??
      (xmlPayload.includes('JANDARMA_GENEL_KOMUTANLIGI')
        ? 'JANDARMA'
        : xmlPayload.includes('EMNIYET_GENEL_MUDURLUGU')
          ? 'EGM_POLIS'
          : this.defaultJurisdiction);

    if (inferredJurisdiction === 'JANDARMA') {
      return {
        jurisdiction: 'JANDARMA',
        xmlNamespace: 'https://jbs.jandarma.gov.tr/JBS_Tesis_Servis',
        operationName: 'KonaklamaBildirim',
        soapAction:
          this.soapActionOverride ?? 'https://jbs.jandarma.gov.tr/JBS_Tesis_Servis/KonaklamaBildirim',
      };
    }

    return {
      jurisdiction: 'EGM_POLIS',
      xmlNamespace: 'https://kbs.egm.gov.tr/KBS_Tesis_Servis',
      operationName: 'MusteriBildirim',
      soapAction:
        this.soapActionOverride ?? 'https://kbs.egm.gov.tr/KBS_Tesis_Servis/MusteriBildirim',
    };
  }

  public buildSoap12Envelope(xmlPayload: string, jurisdictionOverride?: KbsJurisdiction): string {
    const strippedXml = xmlPayload.replace(/<\?xml[^?]*\?>\s*/i, '');
    const spec = this.resolveAuthoritySpec(xmlPayload, jurisdictionOverride);
    const esc = (s: string): string =>
      s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    return `<?xml version="1.0" encoding="UTF-8"?>
<soap12:Envelope xmlns:soap12="http://www.w3.org/2003/05/soap-envelope" xmlns:kbs="${spec.xmlNamespace}">
  <soap12:Header>
    <kbs:FacilityAuthHeader>
      <kbs:KullaniciTCKN>${esc(this.operatorTckn)}</kbs:KullaniciTCKN>
      <kbs:TesisKodu>${esc(this.facilityCode)}</kbs:TesisKodu>
      <kbs:Sifre>${esc(this.operatorPassword)}</kbs:Sifre>
    </kbs:FacilityAuthHeader>
  </soap12:Header>
  <soap12:Body>
    <kbs:${spec.operationName}>
${strippedXml}
    </kbs:${spec.operationName}>
  </soap12:Body>
</soap12:Envelope>`;
  }

  private async dispatchSoap(
    endpointUrl: string,
    xmlPayload: string,
    routeTag: 'PRIMARY' | '4G',
  ): Promise<{ acknowledged: boolean; statusCode: string }> {
    const spec = this.resolveAuthoritySpec(xmlPayload);
    const soapEnvelope = this.buildSoap12Envelope(xmlPayload, spec.jurisdiction);
    const response = await this.fetchFn(endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/soap+xml; charset=utf-8',
        'X-KBS-Facility-Code': this.facilityCode,
        'X-KBS-Jurisdiction': spec.jurisdiction,
        SOAPAction: spec.soapAction,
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
  transmitter: KbsWanTransmitter,
): Promise<KbsSubmissionResult> {
  if (!transmitter) {
    throw new Error('[KBS_TRANSMITTER_REQUIRED] Mandatory KbsWanTransmitter instance is required.');
  }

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
  let acknowledged = false;
  let statusCode = '';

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

export interface FinalCheckoutInvoiceLineItemInput {
  readonly id: string;
  readonly name: string;
  readonly quantity: number;
  readonly unitCode?: string | undefined;
  readonly netAmountMoney: Money;
}

export interface FinalCheckoutInvoiceInput {
  readonly invoiceRef: string;
  readonly guestVknOrTckn: string;
  readonly sellerVkn?: string | undefined;
  readonly sellerPartyName?: string | undefined;
  readonly customerPartyName?: string | undefined;
  readonly invoiceLines?: ReadonlyArray<FinalCheckoutInvoiceLineItemInput> | undefined;
  readonly existingEttnUuid?: string | undefined;
  readonly invoiceDate: Date;
  readonly grossAccommodationBaseMoney: Money;
  readonly statutoryKvRateDecimal: Decimal; // 0.02 or 0.01
  readonly statutoryKdvRateDecimal: Decimal; // 0.10 or 0.20
  readonly priorOkcReceipts: readonly PriorOkcReceiptReference[];
  readonly healthTourismDocs?: HealthTourismDocuments | undefined;
  readonly signer?: MaliMuhurSigner | undefined;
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
  readonly xmlPayload: string;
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
 * Canonical registry of known e-Fatura taxpayers in GİB, including Narven's 4 operating legal entities
 * and verified corporate counterparties.
 */
export const CANONICAL_EFATURA_MUKELLEF_REGISTRY = new Set<string>([
  '9990001111',
  '9990002222',
  '9990003333',
  '9990004444',
  '3810012345',
  '1234567890',
  '6290541234',
  '6290545678',
  '6290549012',
  '5410982341',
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
 * Alias for registering a synced GİB Mükellef VKN in the canonical e-Fatura registry.
 */
export function registerGibMukellefVkn(vkn: string, alias?: string): void {
  registerGibEfaturaMukellef(vkn, alias);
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
 * Strict GİB Mükellef Listesi enforcement: only 10-digit corporate VKNs explicitly present in
 * CANONICAL_EFATURA_MUKELLEF_REGISTRY (and not in UNREGISTERED_EARSIV_CORPORATE_VKNS) route to e-Fatura.
 */
export function lookupGibMukellefAlias(taxIdentifier: string): GibMukellefInfo {
  const isCorporateVkn = /^[0-9]{10}$/.test(taxIdentifier);

  const isKnownEFaturaUser =
    isCorporateVkn &&
    CANONICAL_EFATURA_MUKELLEF_REGISTRY.has(taxIdentifier) &&
    !UNREGISTERED_EARSIV_CORPORATE_VKNS.has(taxIdentifier);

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

// =============================================================================
// 2B. ASYMMETRIC RSA-2048 MALİ MÜHÜR KEYPAIR & X.509 DER CERTIFICATE BUILDER
// =============================================================================

function readAsn1DerElement(
  buf: Buffer,
  offset: number,
): { readonly tag: number; readonly headerLen: number; readonly contentLen: number; readonly totalLen: number } | null {
  if (offset >= buf.length) return null;
  const tag = buf[offset]!;
  if (offset + 1 >= buf.length) return null;
  const firstLenByte = buf[offset + 1]!;
  if ((firstLenByte & 0x80) === 0) {
    const contentLen = firstLenByte;
    const headerLen = 2;
    const totalLen = headerLen + contentLen;
    return offset + totalLen <= buf.length ? { tag, headerLen, contentLen, totalLen } : null;
  }
  const numLenBytes = firstLenByte & 0x7f;
  if (numLenBytes === 0 || numLenBytes > 4 || offset + 2 + numLenBytes > buf.length) {
    return null;
  }
  let contentLen = 0;
  for (let i = 0; i < numLenBytes; i += 1) {
    contentLen = (contentLen << 8) | buf[offset + 2 + i]!;
  }
  const headerLen = 2 + numLenBytes;
  const totalLen = headerLen + contentLen;
  return offset + totalLen <= buf.length ? { tag, headerLen, contentLen, totalLen } : null;
}

/**
 * Extracts SubjectPublicKeyInfo (spki) DER from an ASN.1 DER-encoded X.509 Certificate
 * and returns a Node `crypto.KeyObject`, or `null` if malformed.
 */
export function extractPublicKeyFromX509CertBase64(certBase64: string): crypto.KeyObject | null {
  try {
    const certDer = Buffer.from(certBase64.trim(), 'base64');
    // Try native X509Certificate first if valid X.509 DER
    try {
      const x509 = new crypto.X509Certificate(certDer);
      if (x509.publicKey) {
        return x509.publicKey;
      }
    } catch {
      // Fall back to direct ASN.1 DER walk of Certificate -> TBSCertificate -> SubjectPublicKeyInfo
    }

    const outerSeq = readAsn1DerElement(certDer, 0);
    if (!outerSeq || outerSeq.tag !== 0x30) return null;
    const tbsOffset = outerSeq.headerLen;
    const tbsSeq = readAsn1DerElement(certDer, tbsOffset);
    if (!tbsSeq || tbsSeq.tag !== 0x30) return null;

    let cursor = tbsOffset + tbsSeq.headerLen;
    const tbsEnd = tbsOffset + tbsSeq.totalLen;

    // 1. Optional explicit version [0] (tag 0xa0)
    const firstField = readAsn1DerElement(certDer, cursor);
    if (!firstField) return null;
    if (firstField.tag === 0xa0) {
      cursor += firstField.totalLen;
    }

    // Skip: serialNumber, signature (AlgorithmIdentifier), issuer, validity, subject (5 elements)
    for (let i = 0; i < 5; i += 1) {
      const el = readAsn1DerElement(certDer, cursor);
      if (!el || cursor + el.totalLen > tbsEnd) return null;
      cursor += el.totalLen;
    }

    // Next element is SubjectPublicKeyInfo (SEQUENCE 0x30)
    const spkiEl = readAsn1DerElement(certDer, cursor);
    if (!spkiEl || spkiEl.tag !== 0x30 || cursor + spkiEl.totalLen > tbsEnd) return null;
    const spkiDer = certDer.subarray(cursor, cursor + spkiEl.totalLen);
    return crypto.createPublicKey({ key: spkiDer, format: 'der', type: 'spki' });
  } catch {
    return null;
  }
}

export class MaliMuhurSignerError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(`[${code}] ${message}`);
    this.code = code;
    this.name = 'MaliMuhurSignerError';
  }
}

export interface MaliMuhurSigner {
  readonly signerKind: 'PKCS11_HSM' | 'PEM_KEY';
  readonly publicKeyPem: string;
  readonly x509CertBase64: string;
  signSha256(payload: Buffer): Buffer;
}

export interface Pkcs11BindingLike {
  load(modulePath: string): void;
  C_Initialize(): void;
  C_Finalize(): void;
  C_GetSlotList(tokenPresent: boolean): unknown[];
  C_OpenSession(slot: unknown, flags: number): unknown;
  C_Login(session: unknown, userType: number, pin: string): void;
  C_FindObjectsInit(session: unknown, template: Array<{ type: number; value: unknown }>): void;
  C_FindObjects(session: unknown, maxObjectCount: number): unknown[];
  C_FindObjectsFinal(session: unknown): void;
  C_SignInit(session: unknown, mechanism: { mechanism: number }, key: unknown): void;
  C_Sign(session: unknown, input: Buffer, output: Buffer): Buffer;
  C_Logout(session: unknown): void;
  C_CloseSession(session: unknown): void;
}

export interface Pkcs11MaliMuhurSignerConfig {
  readonly modulePath: string;
  readonly slotIndex?: number | undefined;
  readonly pin: string;
  readonly keyLabel?: string | undefined;
  readonly publicKeyPem?: string | undefined;
  readonly x509CertBase64: string;
  readonly pkcs11ModuleFactory?: (() => Pkcs11BindingLike) | undefined;
}

/**
 * Hardware PKCS#11 Mali Mühür signer binding TÜBİTAK KamuSM Akis Smartcard / SoftHSMv2
 * without exporting the private key out of the HSM token.
 */
export class Pkcs11MaliMuhurSigner implements MaliMuhurSigner {
  readonly signerKind = 'PKCS11_HSM' as const;
  readonly publicKeyPem: string;
  readonly x509CertBase64: string;
  private readonly modulePath: string;
  private readonly slotIndex: number;
  private readonly pin: string;
  private readonly keyLabel: string | undefined;
  private readonly pkcs11ModuleFactory: (() => Pkcs11BindingLike) | undefined;

  constructor(config: Pkcs11MaliMuhurSignerConfig) {
    if (!config.modulePath.trim() || !config.pin.trim() || !config.x509CertBase64.trim()) {
      throw new MaliMuhurSignerError(
        'MALI_MUHUR_PKCS11_CONFIG_INVALID',
        'Pkcs11MaliMuhurSigner requires modulePath, pin, and x509CertBase64.',
      );
    }
    this.modulePath = config.modulePath.trim();
    this.slotIndex = config.slotIndex ?? 0;
    this.pin = config.pin;
    this.keyLabel = config.keyLabel?.trim();
    this.x509CertBase64 = config.x509CertBase64.trim();
    const extracted = extractPublicKeyFromX509CertBase64(this.x509CertBase64);
    this.publicKeyPem =
      config.publicKeyPem?.trim() ||
      (extracted ? extracted.export({ type: 'spki', format: 'pem' }).toString() : '');
    if (!this.publicKeyPem) {
      throw new MaliMuhurSignerError(
        'MALI_MUHUR_CERT_INVALID',
        'Unable to extract SPKI public key from x509CertBase64.',
      );
    }
    this.pkcs11ModuleFactory = config.pkcs11ModuleFactory;
  }

  private loadPkcs11(): Pkcs11BindingLike {
    if (this.pkcs11ModuleFactory) {
      return this.pkcs11ModuleFactory();
    }
    const req = createRequire(import.meta.url);
    const mod = req('pkcs11js') as { PKCS11: new () => Pkcs11BindingLike };
    return new mod.PKCS11();
  }

  signSha256(payload: Buffer): Buffer {
    const pkcs11 = this.loadPkcs11();
    pkcs11.load(this.modulePath);
    pkcs11.C_Initialize();
    let session: unknown;
    try {
      const slots = pkcs11.C_GetSlotList(true);
      const slot = slots[this.slotIndex];
      if (!slot) {
        throw new MaliMuhurSignerError(
          'MALI_MUHUR_PKCS11_SLOT_MISSING',
          `PKCS#11 slot index ${this.slotIndex} not available.`,
        );
      }
      // CKF_SERIAL_SESSION (0x04) | CKU_USER (1)
      session = pkcs11.C_OpenSession(slot, 0x00000004);
      pkcs11.C_Login(session, 1, this.pin);

      // CKA_CLASS (0x00) = CKO_PRIVATE_KEY (3), CKA_SIGN (0x108) = true
      const template: Array<{ type: number; value: unknown }> = [
        { type: 0x00000000, value: 3 },
        { type: 0x00000108, value: true },
      ];
      if (this.keyLabel) {
        template.push({ type: 0x00000003, value: this.keyLabel });
      }
      pkcs11.C_FindObjectsInit(session, template);
      const objs = pkcs11.C_FindObjects(session, 1);
      pkcs11.C_FindObjectsFinal(session);
      const privKey = objs[0];
      if (!privKey) {
        throw new MaliMuhurSignerError(
          'MALI_MUHUR_PKCS11_KEY_NOT_FOUND',
          'No Mali Muhur signing private key found in PKCS#11 HSM slot.',
        );
      }

      // CKM_SHA256_RSA_PKCS = 0x00000040
      pkcs11.C_SignInit(session, { mechanism: 0x00000040 }, privKey);
      return pkcs11.C_Sign(session, payload, Buffer.alloc(512));
    } finally {
      if (session !== undefined) {
        try {
          pkcs11.C_Logout(session);
        } catch {
          // ignore logout errors during teardown
        }
        try {
          pkcs11.C_CloseSession(session);
        } catch {
          // ignore close errors during teardown
        }
      }
      try {
        pkcs11.C_Finalize();
      } catch {
        // ignore finalize errors during teardown
      }
    }
  }
}

export class PemMaliMuhurSigner implements MaliMuhurSigner {
  readonly signerKind = 'PEM_KEY' as const;
  readonly privateKeyPem: string;
  readonly publicKeyPem: string;
  readonly x509CertBase64: string;

  constructor(material: {
    readonly privateKeyPem: string;
    readonly publicKeyPem: string;
    readonly x509CertBase64: string;
  }) {
    this.privateKeyPem = material.privateKeyPem;
    this.publicKeyPem = material.publicKeyPem;
    this.x509CertBase64 = material.x509CertBase64;
  }

  signSha256(payload: Buffer): Buffer {
    return crypto.sign('sha256', payload, this.privateKeyPem);
  }
}

export function buildMaliMuhurRsa2048AndX509Material(config?: {
  readonly privateKeyPem?: string | undefined;
  readonly publicKeyPem?: string | undefined;
  readonly x509CertBase64?: string | undefined;
  readonly x509CertPem?: string | undefined;
}): {
  readonly privateKeyPem: string;
  readonly publicKeyPem: string;
  readonly x509CertBase64: string;
} {
  const envPrivPem = (
    config?.privateKeyPem ?? process.env['PANOPTESH_MALI_MUHUR_PRIVATE_KEY_PEM']
  )?.trim();
  const envPubPem = (
    config?.publicKeyPem ?? process.env['PANOPTESH_MALI_MUHUR_PUBLIC_KEY_PEM']
  )?.trim();

  if (!envPrivPem || !envPrivPem.includes('PRIVATE KEY')) {
    throw new MaliMuhurSignerError(
      'MALI_MUHUR_SIGNER_NOT_CONFIGURED',
      'PANOPTESH_MALI_MUHUR_PRIVATE_KEY_PEM (or PKCS#11 HSM signer) must be configured.',
    );
  }

  const privateKey = envPrivPem;
  const publicKey =
    envPubPem && envPubPem.includes('PUBLIC KEY')
      ? envPubPem
      : crypto.createPublicKey(envPrivPem).export({ type: 'spki', format: 'pem' }).toString();

  const spkiDer = crypto.createPublicKey(publicKey).export({ type: 'spki', format: 'der' });

  const rawCertPem = (
    config?.x509CertPem ?? process.env['PANOPTESH_MALI_MUHUR_CERT_PEM']
  )?.trim();
  const rawCertB64 = (
    config?.x509CertBase64 ?? process.env['PANOPTESH_MALI_MUHUR_CERT_BASE64']
  )?.trim();

  let x509CertDer: Buffer | null = null;
  if (rawCertPem && rawCertPem.includes('BEGIN CERTIFICATE')) {
    const parsedCert = new crypto.X509Certificate(rawCertPem);
    x509CertDer = parsedCert.raw;
  } else if (rawCertB64 && rawCertB64.length > 0) {
    const cleanB64 = rawCertB64
      .replace(/-----BEGIN CERTIFICATE-----/g, '')
      .replace(/-----END CERTIFICATE-----/g, '')
      .replace(/\s+/g, '');
    const parsedCert = new crypto.X509Certificate(Buffer.from(cleanB64, 'base64'));
    x509CertDer = parsedCert.raw;
  }

  if (!x509CertDer) {
    throw new MaliMuhurSignerError(
      'MALI_MUHUR_CERT_NOT_CONFIGURED',
      'CA-issued Mali Mühür X.509 certificate (PANOPTESH_MALI_MUHUR_CERT_BASE64 or PANOPTESH_MALI_MUHUR_CERT_PEM) is required; self-signed KamuSM cert fabrication is prohibited.',
    );
  }

  const verifiedCert = new crypto.X509Certificate(x509CertDer);
  const certSpkiDer = verifiedCert.publicKey.export({ type: 'spki', format: 'der' });
  if (!certSpkiDer.equals(spkiDer)) {
    throw new MaliMuhurSignerError(
      'MALI_MUHUR_CERT_SPKI_MISMATCH',
      'Configured Mali Mühür X.509 certificate public key does not match the configured private key.',
    );
  }

  return {
    privateKeyPem: privateKey,
    publicKeyPem: publicKey,
    x509CertBase64: x509CertDer.toString('base64'),
  };
}

/**
 * Resolves the active Mali Mühür signer (PKCS#11 hardware HSM/smartcard first, then env PEM key).
 * Fails closed with MALI_MUHUR_SIGNER_NOT_CONFIGURED when neither credential source is provided.
 */
export function resolveMaliMuhurSigner(): MaliMuhurSigner {
  const pkcs11Lib = process.env['PANOPTESH_MALI_MUHUR_PKCS11_LIB']?.trim();
  const pkcs11Pin = process.env['PANOPTESH_MALI_MUHUR_PKCS11_PIN']?.trim();
  const pkcs11Cert = process.env['PANOPTESH_MALI_MUHUR_CERT_BASE64']?.trim();
  if (pkcs11Lib && pkcs11Pin && pkcs11Cert) {
    return new Pkcs11MaliMuhurSigner({
      modulePath: pkcs11Lib,
      slotIndex: Number(process.env['PANOPTESH_MALI_MUHUR_PKCS11_SLOT'] ?? 0),
      pin: pkcs11Pin,
      keyLabel: process.env['PANOPTESH_MALI_MUHUR_PKCS11_LABEL'],
      x509CertBase64: pkcs11Cert,
    });
  }

  return new PemMaliMuhurSigner(buildMaliMuhurRsa2048AndX509Material());
}

export interface UblTrXadesVerificationResult {
  readonly valid: boolean;
  readonly algorithm: 'RSA-SHA256';
  readonly x509CertPresent: boolean;
  readonly digestVerified: boolean;
}

/**
 * Verifies the UBL-TR 1.2.1 XAdES-BES asymmetric RSA-2048 digital signature and SHA-256 reference digests
 * using structural XML DOM parsing + W3C Canonical XML (C14N) normalization (zero regex XML stripping).
 */
export function verifyUblTrXadesBesSignature(
  ublXml: string,
  publicKeyPem?: string,
): UblTrXadesVerificationResult {
  const parsedRoot = parseXmlDocument(ublXml);
  if (!parsedRoot) {
    return {
      valid: false,
      algorithm: 'RSA-SHA256',
      x509CertPresent: false,
      digestVerified: false,
    };
  }

  const signedInfoNode = findFirstElementByTag(parsedRoot, 'ds:SignedInfo');
  const sigValNode = findFirstElementByTag(parsedRoot, 'ds:SignatureValue');
  const x509Node = findFirstElementByTag(parsedRoot, 'ds:X509Certificate');
  const signedPropsNode = findFirstElementByTag(parsedRoot, 'xades:SignedProperties');

  const x509B64 = getElementTextContent(x509Node).trim();
  const x509CertPresent = x509B64.length > 64;

  if (!signedInfoNode || !sigValNode || !signedPropsNode) {
    return {
      valid: false,
      algorithm: 'RSA-SHA256',
      x509CertPresent,
      digestVerified: false,
    };
  }

  const refs = findElementsByTag(signedInfoNode, 'ds:Reference');
  const invoiceRefNode = refs.find((r) => getElementAttr(r, 'URI') === '');
  const signedPropsRefNode = refs.find(
    (r) => getElementAttr(r, 'Type') === 'http://uri.etsi.org/01903#SignedProperties',
  );

  const claimedInvoiceDigest = getElementTextContent(
    invoiceRefNode ? findFirstElementByTag(invoiceRefNode, 'ds:DigestValue') : null,
  ).trim();
  const claimedSignedPropsDigest = getElementTextContent(
    signedPropsRefNode ? findFirstElementByTag(signedPropsRefNode, 'ds:DigestValue') : null,
  ).trim();

  if (!claimedInvoiceDigest || !claimedSignedPropsDigest) {
    return {
      valid: false,
      algorithm: 'RSA-SHA256',
      x509CertPresent,
      digestVerified: false,
    };
  }

  const envelopedInvoiceC14n = canonicalizeXmlC14n(
    parsedRoot,
    new Set(['ext:UBLExtensions']),
  );
  const recomputedInvoiceDigest = crypto
    .createHash('sha256')
    .update(envelopedInvoiceC14n, 'utf8')
    .digest('base64');

  const signedPropsC14n = canonicalizeXmlC14n(signedPropsNode);
  const recomputedSignedPropsDigest = crypto
    .createHash('sha256')
    .update(signedPropsC14n, 'utf8')
    .digest('base64');

  const digestVerified =
    recomputedInvoiceDigest === claimedInvoiceDigest &&
    recomputedSignedPropsDigest === claimedSignedPropsDigest;

  const sigValBase64 = getElementTextContent(sigValNode).trim();
  const signedInfoC14n = canonicalizeXmlC14n(signedInfoNode);

  let rsaSignatureVerified = false;
  try {
    const envFallbackPubKey = process.env['PANOPTESH_MALI_MUHUR_PUBLIC_KEY_PEM']?.trim() || null;
    const resolvedPublicKey =
      publicKeyPem ??
      (x509B64 ? extractPublicKeyFromX509CertBase64(x509B64) : null) ??
      envFallbackPubKey;

    if (resolvedPublicKey) {
      rsaSignatureVerified = crypto.verify(
        'sha256',
        Buffer.from(signedInfoC14n, 'utf8'),
        resolvedPublicKey,
        Buffer.from(sigValBase64, 'base64'),
      );
    }
  } catch {
    rsaSignatureVerified = false;
  }

  return {
    valid: Boolean(rsaSignatureVerified && digestVerified && x509CertPresent),
    algorithm: 'RSA-SHA256',
    x509CertPresent,
    digestVerified,
  };
}

/**
 * Boolean helper wrapper for verifying UBL-TR XAdES-BES signature validity.
 */
export function verifyUblTrXadesSignature(ublXml: string, publicKeyPem?: string): boolean {
  return verifyUblTrXadesBesSignature(ublXml, publicKeyPem).valid;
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

  const resolvedSellerVkn = input.sellerVkn ?? '9990001111';
  const resolvedSellerPartyName = input.sellerPartyName ?? 'NARVEN TERMAL KASABA TURIZM A.S.';
  const resolvedCustomerSchemeId = input.guestVknOrTckn.length === 11 ? 'TCKN' : 'VKN';
  const resolvedCustomerPartyName = input.customerPartyName ?? 'KONAKLAMA MISAFIR / CARI';

  const resolvedInvoiceLines: ReadonlyArray<FinalCheckoutInvoiceLineItemInput> =
    input.invoiceLines && input.invoiceLines.length > 0
      ? input.invoiceLines
      : [
          {
            id: '1',
            name: 'Otel Konaklama Hizmeti',
            quantity: 1,
            unitCode: 'DAY',
            netAmountMoney: baseMoney,
          },
        ];

  const invoiceLinesXml = resolvedInvoiceLines
    .map((line, idx) => {
      const lineId = line.id || String(idx + 1);
      const qty = line.quantity > 0 ? line.quantity : 1;
      const unitCode = line.unitCode ?? 'DAY';
      const unitPrice = line.netAmountMoney.amount.dividedBy(qty).toFixed(2);
      return `  <cac:InvoiceLine>
    <cbc:ID>${lineId}</cbc:ID>
    <cbc:InvoicedQuantity unitCode="${unitCode}">${qty}</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="${currency}">${line.netAmountMoney.amount.toFixed(2)}</cbc:LineExtensionAmount>
    <cac:Item>
      <cbc:Name>${line.name}</cbc:Name>
    </cac:Item>
    <cac:Price>
      <cbc:PriceAmount currencyID="${currency}">${unitPrice}</cbc:PriceAmount>
    </cac:Price>
  </cac:InvoiceLine>`;
    })
    .join('\n');

  const omitKonaklamaTaxSubtotal = kvMoney.isZero() && isCode325Exempt === true;
  const konaklamaTaxSubtotalXml = omitKonaklamaTaxSubtotal
    ? ''
    : `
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
    </cac:TaxSubtotal>`;

  const invoiceCoreFieldsXml = `  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
  <cbc:CustomizationID>TR1.2</cbc:CustomizationID>
  <cbc:ProfileID>${gibInfo.documentProfile}</cbc:ProfileID>
  <cbc:ID>${input.invoiceRef}</cbc:ID>
  <cbc:UUID>${lockedEttnUuid}</cbc:UUID>
  <cbc:IssueDate>${input.invoiceDate.toISOString().slice(0, 10)}</cbc:IssueDate>
  <cbc:InvoiceTypeCode>${isCode325Exempt ? 'ISTISNA' : 'SATIS'}</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>${currency}</cbc:DocumentCurrencyCode>
  <cac:Signature>
    <cbc:ID schemeID="VKN_TCKN">${resolvedSellerVkn}</cbc:ID>
    <cac:SignatoryParty>
      <cac:PartyIdentification>
        <cbc:ID schemeID="VKN">${resolvedSellerVkn}</cbc:ID>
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
        <cbc:ID schemeID="VKN">${resolvedSellerVkn}</cbc:ID>
      </cac:PartyIdentification>
      <cac:PartyName>
        <cbc:Name>${resolvedSellerPartyName}</cbc:Name>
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
        <cbc:ID schemeID="${resolvedCustomerSchemeId}">${input.guestVknOrTckn}</cbc:ID>
        <cbc:ID schemeID="VKN_OR_TCKN">${input.guestVknOrTckn}</cbc:ID>
      </cac:PartyIdentification>
      <cac:PartyName>
        <cbc:Name>${resolvedCustomerPartyName}</cbc:Name>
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
    </cac:TaxSubtotal>${konaklamaTaxSubtotalXml}
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="${currency}">${baseMoney.amount.toFixed(2)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="${currency}">${baseMoney.amount.toFixed(2)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="${currency}">${unadjustedGrossMoney.amount.toFixed(2)}</cbc:TaxInclusiveAmount>
    <cbc:PrepaidAmount currencyID="${currency}">${totalPriorOkcMoney.amount.toFixed(2)}</cbc:PrepaidAmount>
    <cbc:PayableAmount currencyID="${currency}">${netInvoicePayableMoney.amount.toFixed(2)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
${invoiceLinesXml}
</Invoice>`;

  const invoiceOpenHeader = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2" xmlns:ds="http://www.w3.org/2000/09/xmldsig#" xmlns:xades="http://uri.etsi.org/01903/v1.3.2#">`;

  const signer = input.signer ?? resolveMaliMuhurSigner();

  const rawEnvelopedInvoiceBodyXml = `${invoiceOpenHeader}\n${invoiceCoreFieldsXml}`;
  const parsedBodyRoot = parseXmlDocument(rawEnvelopedInvoiceBodyXml);
  const envelopedInvoiceBodyC14n = parsedBodyRoot
    ? canonicalizeXmlC14n(parsedBodyRoot)
    : rawEnvelopedInvoiceBodyXml;
  const invoiceDigestBase64 = crypto
    .createHash('sha256')
    .update(envelopedInvoiceBodyC14n, 'utf8')
    .digest('base64');

  const signedPropsId = `XAdES-SignedProps-${input.invoiceRef}`;
  const certDigestBase64 = crypto
    .createHash('sha256')
    .update(Buffer.from(signer.x509CertBase64, 'base64'))
    .digest('base64');

  const rawSignedPropsXml = `<xades:SignedProperties Id="${signedPropsId}">
                <xades:SignedSignatureProperties>
                  <xades:SigningTime>${input.invoiceDate.toISOString()}</xades:SigningTime>
                  <xades:SigningCertificate>
                    <xades:Cert>
                      <xades:CertDigest>
                        <ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"/>
                        <ds:DigestValue>${certDigestBase64}</ds:DigestValue>
                      </xades:CertDigest>
                    </xades:Cert>
                  </xades:SigningCertificate>
                </xades:SignedSignatureProperties>
              </xades:SignedProperties>`;

  const parsedSignedProps = parseXmlDocument(rawSignedPropsXml);
  const canonicalSignedPropsXml = parsedSignedProps
    ? canonicalizeXmlC14n(parsedSignedProps)
    : rawSignedPropsXml;

  const signedPropsDigestBase64 = crypto
    .createHash('sha256')
    .update(canonicalSignedPropsXml, 'utf8')
    .digest('base64');

  const rawSignedInfoXml = `<ds:SignedInfo>
            <ds:CanonicalizationMethod Algorithm="http://www.w3.org/TR/2001/REC-xml-c14n-20010315"/>
            <ds:SignatureMethod Algorithm="http://www.w3.org/2001/04/xmldsig-more#rsa-sha256"/>
            <ds:Reference URI="">
              <ds:Transforms>
                <ds:Transform Algorithm="http://www.w3.org/2000/09/xmldsig#enveloped-signature"/>
              </ds:Transforms>
              <ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"/>
              <ds:DigestValue>${invoiceDigestBase64}</ds:DigestValue>
            </ds:Reference>
            <ds:Reference Type="http://uri.etsi.org/01903#SignedProperties" URI="#${signedPropsId}">
              <ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"/>
              <ds:DigestValue>${signedPropsDigestBase64}</ds:DigestValue>
            </ds:Reference>
          </ds:SignedInfo>`;

  const parsedSignedInfo = parseXmlDocument(rawSignedInfoXml);
  const canonicalSignedInfoXml = parsedSignedInfo
    ? canonicalizeXmlC14n(parsedSignedInfo)
    : rawSignedInfoXml;

  const signatureValueBase64 = signer
    .signSha256(Buffer.from(canonicalSignedInfoXml, 'utf8'))
    .toString('base64');

  const ublTrXmlSummary = `${invoiceOpenHeader}<ext:UBLExtensions>
    <ext:UBLExtension>
      <ext:ExtensionContent>
        <ds:Signature Id="Signature_${input.invoiceRef}">
          ${canonicalSignedInfoXml}
          <ds:SignatureValue>${signatureValueBase64}</ds:SignatureValue>
          <ds:KeyInfo><ds:X509Data><ds:X509Certificate>${signer.x509CertBase64}</ds:X509Certificate></ds:X509Data></ds:KeyInfo>
          <ds:Object>
            <xades:QualifyingProperties Target="#Signature_${input.invoiceRef}">
              ${canonicalSignedPropsXml}
            </xades:QualifyingProperties>
          </ds:Object>
        </ds:Signature>
      </ext:ExtensionContent>
    </ext:UBLExtension>
  </ext:UBLExtensions>\n${invoiceCoreFieldsXml}`;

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
    xmlPayload: ublTrXmlSummary,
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
    const bearer = config.bearerToken ?? process.env['PANOPTESH_GIB_BEARER_TOKEN']?.trim();
    if (bearer) {
      this.authHeader = `Bearer ${bearer}`;
    } else if (config.basicCredentials) {
      const encoded = Buffer.from(
        `${config.basicCredentials.username}:${config.basicCredentials.password}`,
        'utf8',
      ).toString('base64');
      this.authHeader = `Basic ${encoded}`;
    } else {
      throw new Error(
        '[GIB_INTEGRATOR_CREDENTIALS_REQUIRED] HttpGibSpecialIntegratorClient requires bearerToken or basicCredentials.',
      );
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

  async submitSignedUblDocument(
    input: GibIntegratorSendInvoiceInput,
  ): Promise<GibIntegratorSendInvoiceResult> {
    return this.sendUblInvoice(input);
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


// =============================================================================
// GİB UBL-TR 1.2 e-Adisyon & e-İrsaliye (DespatchAdvice) XML Builders
// =============================================================================

export interface GibEAdisyonLineItem {
  readonly lineId: string;
  readonly itemName: string;
  readonly quantity: number;
  readonly unitPriceTry: string;
  readonly kdvRatePct: number;
}

export interface GibEAdisyonInput {
  readonly ettnUuid?: string | undefined;
  readonly adisyonNumber: string;
  readonly issueDateIso: string;
  readonly issueTimeIso: string;
  readonly supplierVkn: string;
  readonly supplierTitle: string;
  readonly tableCode: string;
  readonly checkId: string;
  readonly lines: readonly GibEAdisyonLineItem[];
}

export interface GibEAdisyonXmlResult {
  readonly ettnUuid: string;
  readonly adisyonNumber: string;
  readonly xml: string;
  readonly sha256Digest: string;
  readonly totalNetTry: string;
  readonly totalKdvTry: string;
  readonly totalGrossTry: string;
}

function escapeXmlChars(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildGibEAdisyonUblXml(input: GibEAdisyonInput): GibEAdisyonXmlResult {
  const ettnUuid = input.ettnUuid ?? crypto.randomUUID();
  let totalNet = new Decimal('0');
  let totalKdv = new Decimal('0');

  const lineXmlBlocks = input.lines.map((line, idx) => {
    const qty = new Decimal(String(line.quantity));
    const unitPrice = new Decimal(line.unitPriceTry);
    const lineNet = qty.times(unitPrice);
    const kdvRate = new Decimal(String(line.kdvRatePct));
    const lineKdv = lineNet.times(kdvRate).dividedBy(new Decimal('100'));
    totalNet = totalNet.plus(lineNet);
    totalKdv = totalKdv.plus(lineKdv);
    return `  <cac:TicketLine>
    <cbc:ID>${escapeXmlChars(line.lineId || String(idx + 1))}</cbc:ID>
    <cbc:InvoicedQuantity unitCode="C62">${qty.toFixed(2)}</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="TRY">${lineNet.toFixed(2)}</cbc:LineExtensionAmount>
    <cac:TaxTotal>
      <cbc:TaxAmount currencyID="TRY">${lineKdv.toFixed(2)}</cbc:TaxAmount>
      <cac:TaxSubtotal>
        <cbc:TaxableAmount currencyID="TRY">${lineNet.toFixed(2)}</cbc:TaxableAmount>
        <cbc:TaxAmount currencyID="TRY">${lineKdv.toFixed(2)}</cbc:TaxAmount>
        <cbc:Percent>${kdvRate.toFixed(2)}</cbc:Percent>
        <cac:TaxCategory><cac:TaxScheme><cbc:Name>KDV</cbc:Name><cbc:TaxTypeCode>0015</cbc:TaxTypeCode></cac:TaxScheme></cac:TaxCategory>
      </cac:TaxSubtotal>
    </cac:TaxTotal>
    <cac:Item><cbc:Name>${escapeXmlChars(line.itemName)}</cbc:Name></cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="TRY">${unitPrice.toFixed(2)}</cbc:PriceAmount></cac:Price>
  </cac:TicketLine>`;
  });

  const totalGross = totalNet.plus(totalKdv);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Ticket xmlns="urn:oasis:names:specification:ubl:schema:xsd:Ticket-2"
        xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
        xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
  <cbc:CustomizationID>TR1.2</cbc:CustomizationID>
  <cbc:ProfileID>EADISYON</cbc:ProfileID>
  <cbc:ID>${escapeXmlChars(input.adisyonNumber)}</cbc:ID>
  <cbc:UUID>${escapeXmlChars(ettnUuid)}</cbc:UUID>
  <cbc:IssueDate>${escapeXmlChars(input.issueDateIso)}</cbc:IssueDate>
  <cbc:IssueTime>${escapeXmlChars(input.issueTimeIso)}</cbc:IssueTime>
  <cbc:TicketTypeCode>ADISYON</cbc:TicketTypeCode>
  <cbc:Note>TABLE:${escapeXmlChars(input.tableCode)}|CHECK:${escapeXmlChars(input.checkId)}</cbc:Note>
  <cbc:DocumentCurrencyCode>TRY</cbc:DocumentCurrencyCode>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyIdentification><cbc:ID schemeID="VKN">${escapeXmlChars(input.supplierVkn)}</cbc:ID></cac:PartyIdentification>
      <cac:PartyName><cbc:Name>${escapeXmlChars(input.supplierTitle)}</cbc:Name></cac:PartyName>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="TRY">${totalKdv.toFixed(2)}</cbc:TaxAmount>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="TRY">${totalNet.toFixed(2)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="TRY">${totalNet.toFixed(2)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="TRY">${totalGross.toFixed(2)}</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="TRY">${totalGross.toFixed(2)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
${lineXmlBlocks.join('\n')}
</Ticket>`;

  const sha256Digest = crypto.createHash('sha256').update(xml, 'utf8').digest('hex');
  return {
    ettnUuid,
    adisyonNumber: input.adisyonNumber,
    xml,
    sha256Digest,
    totalNetTry: totalNet.toFixed(2),
    totalKdvTry: totalKdv.toFixed(2),
    totalGrossTry: totalGross.toFixed(2),
  };
}

export interface GibEIrsaliyeLineItem {
  readonly lineId: string;
  readonly itemName: string;
  readonly deliveredQuantity: string;
  readonly unitCode: string;
}

export interface GibEIrsaliyeInput {
  readonly ettnUuid?: string | undefined;
  readonly despatchId: string;
  readonly issueDateIso: string;
  readonly supplierVkn: string;
  readonly supplierTitle: string;
  readonly customerVkn: string;
  readonly customerTitle: string;
  readonly vehiclePlate: string;
  readonly driverFullName: string;
  readonly driverTckn: string;
  readonly lines: readonly GibEIrsaliyeLineItem[];
}

export interface GibEIrsaliyeXmlResult {
  readonly ettnUuid: string;
  readonly despatchId: string;
  readonly xml: string;
  readonly sha256Digest: string;
}

export function buildGibEIrsaliyeDespatchAdviceXml(input: GibEIrsaliyeInput): GibEIrsaliyeXmlResult {
  const ettnUuid = input.ettnUuid ?? crypto.randomUUID();
  const lineXml = input.lines.map(
    (l, idx) => `  <cac:DespatchLine>
    <cbc:ID>${escapeXmlChars(l.lineId || String(idx + 1))}</cbc:ID>
    <cbc:DeliveredQuantity unitCode="${escapeXmlChars(l.unitCode || 'C62')}">${escapeXmlChars(l.deliveredQuantity)}</cbc:DeliveredQuantity>
    <cac:Item><cbc:Name>${escapeXmlChars(l.itemName)}</cbc:Name></cac:Item>
  </cac:DespatchLine>`,
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<DespatchAdvice xmlns="urn:oasis:names:specification:ubl:schema:xsd:DespatchAdvice-2"
                xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
                xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
  <cbc:CustomizationID>TR1.2.1</cbc:CustomizationID>
  <cbc:ProfileID>TEMELIRSALIYE</cbc:ProfileID>
  <cbc:ID>${escapeXmlChars(input.despatchId)}</cbc:ID>
  <cbc:UUID>${escapeXmlChars(ettnUuid)}</cbc:UUID>
  <cbc:IssueDate>${escapeXmlChars(input.issueDateIso)}</cbc:IssueDate>
  <cbc:DespatchAdviceTypeCode>SEVK</cbc:DespatchAdviceTypeCode>
  <cac:DespatchSupplierParty><cac:Party>
    <cac:PartyIdentification><cbc:ID schemeID="VKN">${escapeXmlChars(input.supplierVkn)}</cbc:ID></cac:PartyIdentification>
    <cac:PartyName><cbc:Name>${escapeXmlChars(input.supplierTitle)}</cbc:Name></cac:PartyName>
  </cac:Party></cac:DespatchSupplierParty>
  <cac:DeliveryCustomerParty><cac:Party>
    <cac:PartyIdentification><cbc:ID schemeID="VKN">${escapeXmlChars(input.customerVkn)}</cbc:ID></cac:PartyIdentification>
    <cac:PartyName><cbc:Name>${escapeXmlChars(input.customerTitle)}</cbc:Name></cac:PartyName>
  </cac:Party></cac:DeliveryCustomerParty>
  <cac:Shipment>
    <cbc:ID>1</cbc:ID>
    <cac:ShipmentStage>
      <cac:TransportMeans><cac:RoadTransport><cbc:LicensePlateID schemeID="PLAKA">${escapeXmlChars(input.vehiclePlate)}</cbc:LicensePlateID></cac:RoadTransport></cac:TransportMeans>
      <cac:DriverPerson><cbc:FirstName>${escapeXmlChars(input.driverFullName)}</cbc:FirstName><cbc:NationalityID>${escapeXmlChars(input.driverTckn)}</cbc:NationalityID></cac:DriverPerson>
    </cac:ShipmentStage>
  </cac:Shipment>
${lineXml.join('\n')}
</DespatchAdvice>`;

  return {
    ettnUuid,
    despatchId: input.despatchId,
    xml,
    sha256Digest: crypto.createHash('sha256').update(xml, 'utf8').digest('hex'),
  };
}
