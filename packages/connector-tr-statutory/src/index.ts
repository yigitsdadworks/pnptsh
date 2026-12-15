import { Decimal, Money } from '@panoptesh/kernel';
import crypto from 'node:crypto';
import {
  buildKbsInnerXmlFromPayload,
  buildKbsSoap12EnvelopeXml,
  buildKbsSoap12Request,
  buildMaliMuhurRsa2048AndX509Material,
  buildSignedGibInvoiceXml,
  canonicalizeXmlC14n,
  canonicalizeXmlExcC14n,
  DEFAULT_KBS_SOAP_TIMEOUT_MS,
  extractPublicKeyFromX509CertBase64,
  getKbsDialectProfile,
  KBS_DIALECT_PROFILES,
  type KbsAuthorityDialect,
  type KbsDialectProfile,
  KbsIncompleteIdentityError,
  KbsNotificationPayloadSchema,
  type KbsNotificationPayload,
  type KbsSoap12PreparedRequest,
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
  resolveKbsAuthorityDialect,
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
  buildKbsInnerXmlFromPayload,
  buildKbsSoap12EnvelopeXml,
  buildKbsSoap12Request,
  buildMaliMuhurRsa2048AndX509Material,
  canonicalizeXmlC14n,
  canonicalizeXmlExcC14n,
  DEFAULT_KBS_SOAP_TIMEOUT_MS,
  extractPublicKeyFromX509CertBase64,
  getKbsDialectProfile,
  KBS_DIALECT_PROFILES,
  type KbsAuthorityDialect,
  type KbsDialectProfile,
  KbsIncompleteIdentityError,
  KbsNotificationPayloadSchema,
  type KbsNotificationPayload,
  type KbsSoap12PreparedRequest,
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
  resolveKbsAuthorityDialect,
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

export const EGM_KBS_ENDPOINT_URL = KBS_DIALECT_PROFILES.EGM_KBS_SOAP.endpointUrl;
export const JANDARMA_KBS_ENDPOINT_URL = KBS_DIALECT_PROFILES.JANDARMA_JBS_SOAP.endpointUrl;

export interface KbsSoapDispatchResult {
  readonly dialect: KbsAuthorityDialect;
  readonly endpointUrl: string;
  readonly httpStatus: number;
  readonly acknowledged: boolean;
  readonly ackRef: string | null;
  readonly error: string | null;
  readonly responseBody: string;
}

/**
 * Executes a prepared WSDL-aligned EGM KBS or Jandarma JBS SOAP 1.2 request with
 * explicit `AbortSignal.timeout(prepared.timeoutMs)` and strict protocol ACK validation.
 */
export async function dispatchKbsSoap12Request(
  prepared: KbsSoap12PreparedRequest,
  fetchFn: typeof fetch = globalThis.fetch,
): Promise<KbsSoapDispatchResult> {
  const response = await fetchFn(prepared.endpointUrl, {
    method: 'POST',
    headers: prepared.headers,
    body: prepared.envelopeXml,
    signal: AbortSignal.timeout(prepared.timeoutMs),
  });
  const responseBody = await response.text();
  if (!response.ok) {
    return {
      dialect: prepared.dialect,
      endpointUrl: prepared.endpointUrl,
      httpStatus: response.status,
      acknowledged: false,
      ackRef: null,
      error: `KBS_HTTP_${response.status}: ${responseBody.slice(0, 200)}`,
      responseBody,
    };
  }
  const ack = validateKbsSoapAckResponse(responseBody, response.headers.get('x-kbs-ack-ref'));
  if (!ack.ok) {
    return {
      dialect: prepared.dialect,
      endpointUrl: prepared.endpointUrl,
      httpStatus: response.status,
      acknowledged: false,
      ackRef: null,
      error: ack.error,
      responseBody,
    };
  }
  return {
    dialect: prepared.dialect,
    endpointUrl: prepared.endpointUrl,
    httpStatus: response.status,
    acknowledged: true,
    ackRef: ack.ackRef,
    error: null,
    responseBody,
  };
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
  readonly integratorClient?: {
    readonly integratorProfile?: string;
    queryMukellefListesi(taxIdentifier: string): Promise<GibMukellefInfo>;
  } | undefined;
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

// Wave-16 Sprint 03 (O-P2-8 / D7): lockImmutableEttn deleted — Logo ERP is the sole fiscal issuer.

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

// Wave-16 Sprint 03 (O-P2-8 / D7): Self-ETTN buildFinalCheckoutInvoice &
// generateDevremulkCoolingOffGiderPusulasi deleted — Logo ERP is the sole fiscal issuer.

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

// Wave-16 Sprint 03 (O-P2-8 / D7): HttpGibSpecialIntegratorClient deleted —
// Direct GİB e-Fatura/e-Arşiv submission is retired; Logo ERP is the sole fiscal issuer.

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

// Decision D7 (Wave-15 Sprint 03, O-P0-6):
// Direct GİB e-Adisyon and e-İrsaliye self-ETTN XML builders have been deleted.
// Logo ERP is the sole legal issuer of all GİB e-Belgeler (e-Fatura, e-Arşiv, e-Adisyon, e-İrsaliye).
