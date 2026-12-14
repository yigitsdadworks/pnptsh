import { Decimal, Money } from '@panoptesh/kernel';
import crypto from 'node:crypto';
import {
  buildKbsSoap12EnvelopeXml,
  buildMaliMuhurRsa2048AndX509Material,
  buildSignedGibInvoiceXml,
  canonicalizeXmlC14n,
  canonicalizeXmlExcC14n,
  extractPublicKeyFromX509CertBase64,
  KbsIncompleteIdentityError,
  KbsNotificationPayloadSchema,
  type KbsNotificationPayload,
  type MaliMuhurSigner,
  MaliMuhurSignerError,
  normalizeIsoCountryToIso3,
  normalizeKbsGender,
  parseAndValidateKbsOutboxPayload,
  parseXmlDocument,
  PemMaliMuhurSigner,
  Pkcs11MaliMuhurSigner,
  type Pkcs11BindingLike,
  type Pkcs11MaliMuhurSignerConfig,
  resolveMaliMuhurSigner,
  signGibEAdisyonTicketXml,
  signUblDocumentWithXadesBes,
  type UblTrXadesVerificationResult,
  validateGibEnvelopeAckResponse,
  validateKbsSoapAckResponse,
  validateLogoLogicalRefAckResponse,
  verifyUblTrXadesBesSignature,
  verifyUblTrXadesSignature,
} from '@panoptesh/contracts';

export {
  buildKbsSoap12EnvelopeXml,
  buildMaliMuhurRsa2048AndX509Material,
  canonicalizeXmlC14n,
  canonicalizeXmlExcC14n,
  extractPublicKeyFromX509CertBase64,
  KbsIncompleteIdentityError,
  KbsNotificationPayloadSchema,
  type KbsNotificationPayload,
  type MaliMuhurSigner,
  MaliMuhurSignerError,
  normalizeIsoCountryToIso3,
  normalizeKbsGender,
  parseAndValidateKbsOutboxPayload,
  parseXmlDocument,
  PemMaliMuhurSigner,
  type Pkcs11BindingLike,
  Pkcs11MaliMuhurSigner,
  type Pkcs11MaliMuhurSignerConfig,
  resolveMaliMuhurSigner,
  signGibEAdisyonTicketXml,
  signUblDocumentWithXadesBes,
  type UblTrXadesVerificationResult,
  validateGibEnvelopeAckResponse,
  validateKbsSoapAckResponse,
  validateLogoLogicalRefAckResponse,
  verifyUblTrXadesBesSignature,
  verifyUblTrXadesSignature,
};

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
    const spec = this.resolveAuthoritySpec(xmlPayload, jurisdictionOverride);
    return buildKbsSoap12EnvelopeXml({
      innerXmlPayload: xmlPayload,
      jurisdiction: spec.jurisdiction,
      facilityCode: this.facilityCode,
      operatorTckn: this.operatorTckn,
      operatorPassword: this.operatorPassword,
    });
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
    const ackValidation = validateKbsSoapAckResponse(
      responseText,
      response.headers.get('x-provider-ack-ref'),
    );
    return {
      acknowledged: ackValidation.ok,
      statusCode: ackValidation.ok
        ? routeTag === '4G'
          ? 'KBS_4G_ACK_200'
          : 'KBS_ACK_200'
        : `KBS_${routeTag}_${ackValidation.error}`,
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

function escapeXml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

  // 3. Build statutory XML fragment (Wave-13 P0-08: strict XML escaping on all interpolated fields)
  const guestXmlFragments = input.guests.map((g) => {
    return `    <KimlikBilgisi>
      <KimlikNo>${escapeXml(g.tcknOrPassport)}</KimlikNo>
      <Uyruk>${escapeXml(g.nationalityCode.toUpperCase())}</Uyruk>
      <Adi>${escapeXml(g.firstName.toUpperCase())}</Adi>
      <Soyadi>${escapeXml(g.lastName.toUpperCase())}</Soyadi>
      <BabaAdi>${escapeXml((g.fatherName ?? '').toUpperCase())}</BabaAdi>
      <AnaAdi>${escapeXml((g.motherName ?? '').toUpperCase())}</AnaAdi>
      <DogumTarihi>${escapeXml(g.birthDate.toISOString().slice(0, 10))}</DogumTarihi>
      <Cinsiyet>${escapeXml(g.gender)}</Cinsiyet>
      <KimlikTuru>${g.isTurkishCitizen ? 'TC_KIMLIK_KARTI' : 'YABANCI_PASAPORT'}</KimlikTuru>
      ${g.isMinor ? `<VeliKimlikNo>${escapeXml(g.parentTcknOrPassport ?? '')}</VeliKimlikNo>` : ''}
    </KimlikBilgisi>`;
  }).join('\n');

  const submissionId = `KBS-${input.jurisdiction}-${Date.now()}`;
  const xmlPayload = `<?xml version="1.0" encoding="UTF-8"?>
<KBSKonaklamaBildirim kbsAuthority="${escapeXml(kbsAuthority)}">
  <BildirimId>${escapeXml(submissionId)}</BildirimId>
  <TesisKodu>${escapeXml(input.facilityCode)}</TesisKodu>
  <IslemTipi>${escapeXml(input.operationType)}</IslemTipi>
  <PanopteshStayId>${escapeXml(input.stayId)}</PanopteshStayId>
  <OdaNumarasi>${escapeXml(input.roomNumber)}</OdaNumarasi>
  <Konaklayanlar>
${guestXmlFragments}
  </Konaklayanlar>
  <BildirimZamani>${escapeXml(input.notificationTimestamp.toISOString())}</BildirimZamani>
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
  readonly sellerVkn: string;
  readonly sellerPartyName?: string | undefined;
  readonly sellerTaxOffice?: string | undefined;
  readonly customerPartyName?: string | undefined;
  readonly gibMukellefInfo?: GibMukellefInfo | undefined;
  readonly documentProfile?: 'TEMELFATURA' | 'TICARIFATURA' | 'EARSIVFATURA' | undefined;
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

export class GibTaxpayerLookupError extends Error {
  readonly code = 'GIB_TAXPAYER_LOOKUP_UNAVAILABLE';
  readonly statusCode = 503;

  constructor(message: string) {
    super(`[GIB_TAXPAYER_LOOKUP_UNAVAILABLE] ${message}`);
    this.name = 'GibTaxpayerLookupError';
  }
}

export class GibIntegratorClientError extends Error {
  readonly code: string;
  readonly statusCode: number;
  readonly retryable: boolean;

  constructor(
    code: string,
    message: string,
    opts?: { readonly statusCode?: number; readonly retryable?: boolean },
  ) {
    super(`[${code}] ${message}`);
    this.name = 'GibIntegratorClientError';
    this.code = code;
    this.statusCode = opts?.statusCode ?? 502;
    this.retryable = opts?.retryable ?? true;
  }
}

/**
 * Dynamic runtime taxpayer cache populated exclusively from PostgreSQL `public.gib_taxpayer_registry`
 * or verified live GİB integrator queries (zero hardcoded VKN lists).
 */
const syncedGibTaxpayerCache = new Map<string, GibMukellefInfo>();

export function registerGibEfaturaMukellef(vkn: string, alias?: string): void {
  const clean = vkn.trim();
  if (!/^[0-9]{10,11}$/.test(clean)) return;
  syncedGibTaxpayerCache.set(clean, {
    taxIdentifier: clean,
    isEFaturaRegistered: true,
    documentProfile: 'TICARIFATURA',
    defaultMailboxAlias: alias ?? `urn:mail:defaultpk@${clean}.gib.gov.tr`,
  });
}

export function registerGibMukellefVkn(vkn: string, alias?: string): void {
  registerGibEfaturaMukellef(vkn, alias);
}

export function unregisterGibEfaturaMukellef(vkn: string): void {
  const clean = vkn.trim();
  syncedGibTaxpayerCache.set(clean, {
    taxIdentifier: clean,
    isEFaturaRegistered: false,
    documentProfile: 'EARSIVFATURA',
  });
}

/**
 * Resolves taxpayer routing from the PG-synced runtime cache (or natural person TCKN rule).
 * Never falls back to a hardcoded 10-VKN corporate allowlist.
 */
export function lookupGibMukellefAlias(taxIdentifier: string): GibMukellefInfo {
  const clean = taxIdentifier.trim();
  const cached = syncedGibTaxpayerCache.get(clean);
  if (cached) return cached;

  return {
    taxIdentifier: clean,
    isEFaturaRegistered: false,
    documentProfile: 'EARSIVFATURA',
  };
}

export interface GibTaxpayerPgDriverLike {
  withTenantTransaction<R>(
    tenantUuid: string,
    fn: (client: {
      query<T extends Record<string, unknown>>(
        sql: string,
        params?: readonly unknown[],
      ): Promise<{ rows: T[] }>;
    }) => Promise<R>,
  ): Promise<R>;
}

/**
 * Queries tenant-cached `public.gib_taxpayer_registry` in PostgreSQL first, falling back
 * to the live GİB/integrator HTTP endpoint and caching the live result back into PG.
 * Fails closed (`503 GIB_TAXPAYER_LOOKUP_UNAVAILABLE`) when unavailable.
 */
export async function lookupGibTaxpayerInPostgresOrLive(params: {
  readonly driver: GibTaxpayerPgDriverLike;
  readonly tenantUuid: string;
  readonly taxIdentifier: string;
  readonly integratorClient?: HttpGibSpecialIntegratorClient | undefined;
}): Promise<GibMukellefInfo> {
  const cleanId = params.taxIdentifier.trim();
  if (!/^[0-9]{10,11}$/.test(cleanId)) {
    throw new GibTaxpayerLookupError(`Invalid VKN/TCKN tax identifier '${cleanId}'.`);
  }

  const cachedRow = await params.driver.withTenantTransaction(params.tenantUuid, async (client) => {
    const res = await client.query<{
      vkn_or_tckn: string;
      is_efatura_registered: boolean;
      document_profile: string;
      mailbox_alias: string | null;
    }>(
      `SELECT vkn_or_tckn, is_efatura_registered, document_profile, mailbox_alias
       FROM public.gib_taxpayer_registry
       WHERE tenant_id = $1::uuid AND vkn_or_tckn = $2
       LIMIT 1`,
      [params.tenantUuid, cleanId],
    );
    return res.rows[0] ?? null;
  });

  if (cachedRow) {
    const profile: GibMukellefInfo['documentProfile'] =
      cachedRow.document_profile === 'TICARIFATURA' || cachedRow.document_profile === 'TEMELFATURA'
        ? cachedRow.document_profile
        : 'EARSIVFATURA';
    const info: GibMukellefInfo = {
      taxIdentifier: cachedRow.vkn_or_tckn,
      isEFaturaRegistered: Boolean(cachedRow.is_efatura_registered),
      documentProfile: profile,
      ...(cachedRow.mailbox_alias ? { defaultMailboxAlias: cachedRow.mailbox_alias } : {}),
    };
    syncedGibTaxpayerCache.set(cleanId, info);
    return info;
  }

  if (!params.integratorClient) {
    throw new GibTaxpayerLookupError(
      `Taxpayer '${cleanId}' is not cached in public.gib_taxpayer_registry and no live GİB integrator client is configured.`,
    );
  }

  const liveInfo = await params.integratorClient.queryMukellefListesi(cleanId);
  await params.driver.withTenantTransaction(params.tenantUuid, async (client) => {
    await client.query(
      `INSERT INTO public.gib_taxpayer_registry (
         tenant_id, vkn_or_tckn, is_efatura_registered, document_profile, mailbox_alias, source_integrator, synced_at
       ) VALUES (
         $1::uuid, $2, $3, $4, $5, $6, NOW()
       )
       ON CONFLICT (tenant_id, vkn_or_tckn) DO UPDATE SET
         is_efatura_registered = EXCLUDED.is_efatura_registered,
         document_profile = EXCLUDED.document_profile,
         mailbox_alias = EXCLUDED.mailbox_alias,
         source_integrator = EXCLUDED.source_integrator,
         synced_at = NOW()`,
      [
        params.tenantUuid,
        cleanId,
        liveInfo.isEFaturaRegistered,
        liveInfo.documentProfile,
        liveInfo.defaultMailboxAlias ?? null,
        params.integratorClient?.integratorProfile ?? 'GENERIC_SOAP',
      ],
    );
  });
  syncedGibTaxpayerCache.set(cleanId, liveInfo);
  return liveInfo;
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
  const gibInfo =
    input.gibMukellefInfo ??
    (input.documentProfile
      ? {
          taxIdentifier: input.guestVknOrTckn,
          isEFaturaRegistered: input.documentProfile !== 'EARSIVFATURA',
          documentProfile: input.documentProfile,
        }
      : lookupGibMukellefAlias(input.guestVknOrTckn));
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
  const kdvPercentStr = effectiveKdvRate.times(100).toFixed(0);
  const kvPercentStr = input.statutoryKvRateDecimal.times(100).toFixed(0);

  if (!input.sellerVkn || !input.sellerVkn.trim()) {
    throw new Error('GIB_SELLER_VKN_REQUIRED: sellerVkn is required for UBL-TR invoice generation.');
  }
  const resolvedSellerVkn = input.sellerVkn.trim();
  const resolvedSellerPartyName = input.sellerPartyName?.trim() || 'Hotel Operator Entity';
  const resolvedCustomerPartyName = input.customerPartyName?.trim() || 'KONAKLAMA MISAFIR / CARI';

  const resolvedInvoiceLines =
    input.invoiceLines && input.invoiceLines.length > 0
      ? input.invoiceLines.map((line, idx) => ({
          id: line.id || String(idx + 1),
          name: line.name,
          qty: line.quantity > 0 ? line.quantity : 1,
          unitCode: line.unitCode ?? 'DAY',
          netMoney: line.netAmountMoney,
        }))
      : [
          {
            id: '1',
            name: 'Otel Konaklama Hizmeti',
            qty: 1,
            unitCode: 'DAY',
            netMoney: baseMoney,
          },
        ];

  const ublTrXmlSummary = buildSignedGibInvoiceXml({
    invoiceRef: input.invoiceRef,
    ettnUuid: lockedEttnUuid,
    documentProfile: gibInfo.documentProfile,
    issueDateIso: input.invoiceDate.toISOString().slice(0, 10),
    signingTimeIso: input.invoiceDate.toISOString(),
    invoiceTypeCode: isCode325Exempt ? 'ISTISNA' : 'SATIS',
    currencyCode: currency,
    sellerVkn: resolvedSellerVkn,
    sellerPartyName: resolvedSellerPartyName,
    sellerTaxOffice: input.sellerTaxOffice,
    buyerIdentifier: input.guestVknOrTckn,
    buyerPartyName: resolvedCustomerPartyName,
    baseMoney,
    kdvMoney: unadjustedKdvMoney,
    kvMoney,
    kdvPercentStr,
    kvPercentStr,
    priorOkcPrepaidMoney: totalPriorOkcMoney,
    netPayableMoney: netInvoicePayableMoney,
    unadjustedGrossMoney,
    isCode325Exempt,
    prepaymentFragmentsXml: prepaymentFragments,
    lines: resolvedInvoiceLines,
    signer: input.signer ?? resolveMaliMuhurSigner(),
    requireSignature: true,
  });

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

  const escXml = (val: string): string =>
    String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

  const xmlDocument = `<?xml version="1.0" encoding="UTF-8"?>
<GiderPusulasi xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2">
  <cbc:UUID>${escXml(lockedEttnUuid)}</cbc:UUID>
  <cbc:ID>${escXml(giderPusulasiNumber)}</cbc:ID>
  <cbc:IssueDate>${escXml(input.withdrawalNoticeDate.toISOString().slice(0, 10))}</cbc:IssueDate>
  <cbc:InvoiceTypeCode>GIDER_PUSULASI</cbc:InvoiceTypeCode>
  <cbc:Note>6502 sayili TKHK Madde 50 Devremulk Cayma Hakki Iadesi</cbc:Note>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PartyIdentification>
        <cbc:ID schemeID="TCKN">${escXml(input.consumerTckn)}</cbc:ID>
      </cac:PartyIdentification>
      <cac:Person>
        <cbc:FirstName>${escXml(input.consumerName)}</cbc:FirstName>
      </cac:Person>
    </cac:Party>
  </cac:AccountingCustomerParty>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="${escXml(currency)}">${escXml(input.refundMoney.amount.toFixed(2))}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="${escXml(currency)}">${escXml(input.refundMoney.amount.toFixed(2))}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="${escXml(currency)}">${escXml(input.refundMoney.amount.toFixed(2))}</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="${escXml(currency)}">${escXml(input.refundMoney.amount.toFixed(2))}</cbc:PayableAmount>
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

export type GibIntegratorProfile = 'UYUMSOFT' | 'LOGO_ELOGO' | 'IZIBIZ' | 'GENERIC_SOAP';

export function resolveGibIntegratorProfileFromCredential(
  providerName?: string | null,
  metadata?: Record<string, unknown> | null,
): GibIntegratorProfile {
  const raw = String(
    metadata?.['integratorProfile'] ??
      metadata?.['profile'] ??
      metadata?.['gibIntegrator'] ??
      providerName ??
      '',
  )
    .toUpperCase()
    .trim();
  if (raw.includes('UYUMSOFT')) return 'UYUMSOFT';
  if (raw.includes('ELOGO') || raw.includes('LOGO_ELOGO') || raw.includes('LOGO-ELOGO')) {
    return 'LOGO_ELOGO';
  }
  if (raw.includes('IZIBIZ') || raw.includes('İZİBİZ')) return 'IZIBIZ';
  return 'GENERIC_SOAP';
}

export interface HttpGibSpecialIntegratorClientConfig {
  readonly integratorBaseUrl: string;
  readonly integratorProfile?: GibIntegratorProfile | undefined;
  readonly sendPath?: string | undefined;
  readonly taxpayerPath?: string | undefined;
  readonly timeoutMs?: number | undefined;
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
  readonly integratorProfile: GibIntegratorProfile;
}

interface GibProfileDescriptor {
  readonly defaultSendPath: string;
  readonly defaultTaxpayerPath: string;
  readonly wireFormat: 'SOAP_XML' | 'REST_JSON';
  readonly soapAction?: string;
  buildSoapBody(input: GibIntegratorSendInvoiceInput, base64Xml: string): string;
}

const GIB_INTEGRATOR_PROFILE_DESCRIPTORS: Record<GibIntegratorProfile, GibProfileDescriptor> = {
  UYUMSOFT: {
    defaultSendPath: '/Integration/SendInvoice',
    defaultTaxpayerPath: '/Integration/IsEInvoiceUser',
    wireFormat: 'SOAP_XML',
    soapAction: '"http://tempuri.org/IIntegration/SendInvoice"',
    buildSoapBody: (input, base64Xml) =>
      `<?xml version="1.0" encoding="utf-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tem="http://tempuri.org/">
  <soapenv:Header/>
  <soapenv:Body>
    <tem:SendInvoice>
      <tem:invoices>
        <tem:InvoiceInfo>
          <tem:LocalDocumentId>${escapeXmlChars(input.ettn)}</tem:LocalDocumentId>
          <tem:TargetCustomerVknTckn>${escapeXmlChars(input.receiverVknOrTckn)}</tem:TargetCustomerVknTckn>
          <tem:TargetAlias>${escapeXmlChars(input.receiverAlias ?? '')}</tem:TargetAlias>
          <tem:Scenario>${input.documentProfile}</tem:Scenario>
          <tem:BinaryData>${base64Xml}</tem:BinaryData>
        </tem:InvoiceInfo>
      </tem:invoices>
    </tem:SendInvoice>
  </soapenv:Body>
</soapenv:Envelope>`,
  },
  LOGO_ELOGO: {
    defaultSendPath: '/PostboxService.svc',
    defaultTaxpayerPath: '/PostboxService.svc/ValidateGIBUser',
    wireFormat: 'SOAP_XML',
    soapAction: '"http://schemas.logo.com.tr/elogo/IPostBoxService/SendDocument"',
    buildSoapBody: (input, base64Xml) =>
      `<?xml version="1.0" encoding="utf-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:elog="http://schemas.logo.com.tr/elogo">
  <soapenv:Header/>
  <soapenv:Body>
    <elog:SendDocument>
      <elog:documentType>${input.documentProfile === 'EARSIVFATURA' ? 'EARCHIVE' : 'EINVOICE'}</elog:documentType>
      <elog:uuid>${escapeXmlChars(input.ettn)}</elog:uuid>
      <elog:alias>${escapeXmlChars(input.receiverAlias ?? '')}</elog:alias>
      <elog:binaryData>${base64Xml}</elog:binaryData>
    </elog:SendDocument>
  </soapenv:Body>
</soapenv:Envelope>`,
  },
  IZIBIZ: {
    defaultSendPath: '/EFaturaOIB',
    defaultTaxpayerPath: '/EFaturaOIB/CheckUser',
    wireFormat: 'SOAP_XML',
    soapAction: '"http://schemas.izibiz.com.tr/ei/SendInvoice"',
    buildSoapBody: (input, base64Xml) =>
      `<?xml version="1.0" encoding="utf-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ei="http://schemas.izibiz.com.tr/ei">
  <soapenv:Header/>
  <soapenv:Body>
    <ei:SendInvoiceRequest>
      <ei:RECEIVER vkn="${escapeXmlChars(input.receiverVknOrTckn)}" alias="${escapeXmlChars(input.receiverAlias ?? '')}"/>
      <ei:INVOICE UUID="${escapeXmlChars(input.ettn)}" PROFILE="${input.documentProfile}">
        <ei:CONTENT>${base64Xml}</ei:CONTENT>
      </ei:INVOICE>
    </ei:SendInvoiceRequest>
  </soapenv:Body>
</soapenv:Envelope>`,
  },
  GENERIC_SOAP: {
    defaultSendPath: '/ubl/send',
    defaultTaxpayerPath: '/MukellefListesi',
    wireFormat: 'REST_JSON',
    buildSoapBody: (_input, _base64Xml) => '',
  },
};

/**
 * Real HTTP Special Integrator (Özel Entegratör) client for GİB UBL-TR 1.2.1 e-Fatura / e-Arşiv
 * supporting Uyumsoft, Logo e-Logo, İzibiz, and generic JSON/SOAP endpoints with strict protocol ACK validation.
 */
export class HttpGibSpecialIntegratorClient {
  private readonly baseUrl: string;
  readonly integratorProfile: GibIntegratorProfile;
  private readonly sendPath: string;
  private readonly taxpayerPath: string;
  private readonly timeoutMs: number;
  private readonly authHeader: string;
  private readonly fetchFn: typeof fetch;

  constructor(config: HttpGibSpecialIntegratorClientConfig) {
    this.baseUrl = config.integratorBaseUrl.replace(/\/+$/, '');
    this.integratorProfile = config.integratorProfile ?? 'GENERIC_SOAP';
    const descriptor = GIB_INTEGRATOR_PROFILE_DESCRIPTORS[this.integratorProfile];
    this.sendPath = config.sendPath ?? descriptor.defaultSendPath;
    this.taxpayerPath = config.taxpayerPath ?? descriptor.defaultTaxpayerPath;
    this.timeoutMs = config.timeoutMs ?? 20_000;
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
    const descriptor = GIB_INTEGRATOR_PROFILE_DESCRIPTORS[this.integratorProfile];
    const ublXmlBase64 = Buffer.from(input.ublXml, 'utf8').toString('base64');
    const headers: Record<string, string> = {
      Authorization: this.authHeader,
      'X-GIB-ETTN': input.ettn,
      'X-GIB-INTEGRATOR-PROFILE': this.integratorProfile,
    };

    let bodyStr: string;
    if (descriptor.wireFormat === 'SOAP_XML') {
      headers['Content-Type'] = 'text/xml; charset=utf-8';
      if (descriptor.soapAction) {
        headers['SOAPAction'] = descriptor.soapAction;
      }
      bodyStr = descriptor.buildSoapBody(input, ublXmlBase64);
    } else {
      headers['Content-Type'] = 'application/json';
      bodyStr = JSON.stringify({
        integratorProfile: this.integratorProfile,
        ettn: input.ettn,
        documentProfile: input.documentProfile,
        receiverVknOrTckn: input.receiverVknOrTckn,
        receiverAlias: input.receiverAlias,
        ublXmlBase64,
        ublXml: input.ublXml,
      });
    }

    const response = await this.fetchFn(`${this.baseUrl}${this.sendPath}`, {
      method: 'POST',
      headers,
      body: bodyStr,
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    const rawText = await response.text();
    if (!response.ok) {
      throw new GibIntegratorClientError(
        'GIB_INTEGRATOR_HTTP_ERROR',
        `GİB Special Integrator (${this.integratorProfile}) HTTP ${response.status} on ${this.sendPath} for ETTN ${input.ettn}: ${rawText.slice(0, 200)}`,
        {
          statusCode: response.status,
          retryable: response.status >= 500 || response.status === 429 || response.status === 408,
        },
      );
    }

    const ackCheck = validateGibEnvelopeAckResponse(
      rawText,
      response.headers.get('x-provider-ack-ref'),
    );
    if (!ackCheck.ok) {
      const code = ackCheck.error.startsWith('GIB_EMPTY_INTEGRATOR_RESPONSE')
        ? 'GIB_EMPTY_INTEGRATOR_RESPONSE'
        : 'GIB_PROTOCOL_ACK_REJECTED';
      throw new GibIntegratorClientError(code, ackCheck.error, {
        statusCode: 502,
        retryable: ackCheck.retryable,
      });
    }

    return {
      ettn: input.ettn,
      statusCode: ackCheck.statusCode,
      integratorAckId: ackCheck.ackRef,
      wireDispatched: true,
      integratorProfile: this.integratorProfile,
    };
  }

  async submitSignedUblDocument(
    input: GibIntegratorSendInvoiceInput,
  ): Promise<GibIntegratorSendInvoiceResult> {
    return this.sendUblInvoice(input);
  }

  async queryMukellefListesi(taxIdentifier: string): Promise<GibMukellefInfo> {
    const cleanId = taxIdentifier.trim();
    const sep = this.taxpayerPath.includes('?') ? '&' : '?';
    let response: Response;
    try {
      response = await this.fetchFn(
        `${this.baseUrl}${this.taxpayerPath}${sep}taxIdentifier=${encodeURIComponent(cleanId)}`,
        {
          method: 'GET',
          headers: {
            Accept: 'application/json, text/xml',
            Authorization: this.authHeader,
            'X-GIB-INTEGRATOR-PROFILE': this.integratorProfile,
          },
          signal: AbortSignal.timeout(this.timeoutMs),
        },
      );
    } catch (err) {
      throw new GibTaxpayerLookupError(
        `GİB taxpayer lookup network error (${this.integratorProfile}): ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    if (!response.ok) {
      throw new GibTaxpayerLookupError(
        `GİB taxpayer lookup HTTP ${response.status} from ${this.integratorProfile} for taxIdentifier '${cleanId}'.`,
      );
    }

    const rawText = await response.text();
    const trimmed = rawText.trim();
    if (!trimmed) {
      throw new GibTaxpayerLookupError(
        `Empty taxpayer lookup response from ${this.integratorProfile} for '${cleanId}'.`,
      );
    }

    if (trimmed.startsWith('{')) {
      let data: Partial<GibMukellefInfo>;
      try {
        data = JSON.parse(trimmed) as Partial<GibMukellefInfo>;
      } catch {
        throw new GibTaxpayerLookupError(
          `Malformed JSON taxpayer lookup response from ${this.integratorProfile}.`,
        );
      }
      const isEFatura = Boolean(data.isEFaturaRegistered);
      return {
        taxIdentifier: cleanId,
        isEFaturaRegistered: isEFatura,
        documentProfile: data.documentProfile ?? (isEFatura ? 'TICARIFATURA' : 'EARSIVFATURA'),
        defaultMailboxAlias:
          data.defaultMailboxAlias ??
          (isEFatura ? `urn:mail:defaultpk@${cleanId}.gib.gov.tr` : undefined),
      };
    }

    const regMatch = trimmed.match(/<(?:\w+:)?IsEFaturaRegistered[^>]*>\s*(true|false|1|0)\s*<\/(?:\w+:)?IsEFaturaRegistered>/i);
    if (!regMatch) {
      throw new GibTaxpayerLookupError(
        `Malformed XML taxpayer lookup response from ${this.integratorProfile}.`,
      );
    }
    const isEFatura = regMatch[1]!.toLowerCase() === 'true' || regMatch[1] === '1';
    const aliasMatch = trimmed.match(/<(?:\w+:)?(?:Alias|DefaultMailboxAlias)[^>]*>\s*([^<\s]+)\s*<\/(?:\w+:)?(?:Alias|DefaultMailboxAlias)>/i);
    return {
      taxIdentifier: cleanId,
      isEFaturaRegistered: isEFatura,
      documentProfile: isEFatura ? 'TICARIFATURA' : 'EARSIVFATURA',
      defaultMailboxAlias:
        aliasMatch?.[1]?.trim() ??
        (isEFatura ? `urn:mail:defaultpk@${cleanId}.gib.gov.tr` : undefined),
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
  readonly netAmountTry?: string | undefined;
  readonly kdvAmountTry?: string | undefined;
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
  readonly signer?: MaliMuhurSigner | undefined;
  readonly signingTimeIso?: string | undefined;
  readonly requireSignature?: boolean | undefined;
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
    const lineNet = line.netAmountTry != null ? new Decimal(line.netAmountTry) : qty.times(unitPrice);
    const kdvRate = new Decimal(String(line.kdvRatePct));
    const lineKdv =
      line.kdvAmountTry != null
        ? new Decimal(line.kdvAmountTry)
        : lineNet.times(kdvRate).dividedBy(new Decimal('100'));
    const effectiveUnitPrice =
      line.netAmountTry != null && qty.greaterThan(0) ? lineNet.dividedBy(qty) : unitPrice;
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
    <cac:Price><cbc:PriceAmount currencyID="TRY">${effectiveUnitPrice.toFixed(2)}</cbc:PriceAmount></cac:Price>
  </cac:TicketLine>`;
  });

  const totalGross = totalNet.plus(totalKdv);
  const rawTicketXml = `<?xml version="1.0" encoding="UTF-8"?>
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

  const xml =
    input.signer || input.requireSignature
      ? signGibEAdisyonTicketXml({
          rawTicketXml,
          adisyonNumber: input.adisyonNumber,
          signingTimeIso: input.signingTimeIso ?? `${input.issueDateIso}T${input.issueTimeIso}Z`,
          signer: input.signer,
        })
      : rawTicketXml;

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
