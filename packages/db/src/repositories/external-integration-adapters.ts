/**
 * @panoptesh/db — External Integration Adapter Base, AES-256-GCM Secret Vault,
 * Cancellation Policy Evaluator & Guest Registration Card Repository
 *
 * Lays the complete internal foundation so live external wires (OTA XML/REST,
 * KBS Jandarma/Polis, GİB UBL-TR e-Fatura/e-Arşiv, Turkish Bank VPOS, SMTP/SMS,
 * and TCMB FX XML) can be plugged in without any schema or core-PMS rewrites.
 */

import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { SqlQueryDriver } from '../pg-pool-driver.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';

export interface MaskedIntegrationCredentialRow {
  readonly credential_id: string;
  readonly integration_code: string;
  readonly provider_name: string;
  readonly environment_mode: string;
  readonly endpoint_url: string | null;
  readonly account_or_merchant_id: string | null;
  readonly connection_status: string;
  readonly has_encrypted_secret: boolean;
  readonly secret_preview: string;
  readonly last_tested_at: string | null;
  readonly updated_at: string;
}

export interface CancellationPenaltyEvaluation {
  readonly reservationId: string;
  readonly pnrCode: string;
  readonly daysUntilArrival: number;
  readonly policyCode: string | null;
  readonly isFreeCancel: boolean;
  readonly computedPenaltyTry: string;
  readonly reasonSummary: string;
}

export interface GuestRegistrationCardData {
  readonly reservationId: string;
  readonly pnrCode: string;
  readonly campusName: string;
  readonly propertyAddress: string | null;
  readonly city: string | null;
  readonly phone: string | null;
  readonly email: string | null;
  readonly defaultCheckinTime: string;
  readonly defaultCheckoutTime: string;
  readonly guestFirstName: string;
  readonly guestLastName: string;
  readonly citizenshipCountry: string;
  readonly tcknOrPassport: string | null;
  readonly birthDate: string | null;
  readonly mobilePhone: string | null;
  readonly guestEmail: string | null;
  readonly blockName: string | null;
  readonly unitNumber: string | null;
  readonly arrivalDate: string;
  readonly departureDate: string;
  readonly adultCount: number;
  readonly childCount: number;
  readonly boardBasisCode: string;
  readonly agreedTotalTry: string;
  readonly paymentGuaranteeMethod: string;
  readonly specialRequests: string | null;
}

export interface ExternalMessageTransport {
  send(msg: {
    readonly messageId: string;
    readonly channelType: string;
    readonly recipientEmail: string | null;
    readonly recipientPhone: string | null;
    readonly subject: string;
    readonly body: string;
  }): Promise<{ readonly ok: boolean; readonly providerRef?: string; readonly error?: string }>;
}

export interface StatutoryOutboxTransport {
  dispatch(req: {
    readonly outboxId: string;
    readonly targetSystem: string;
    readonly idempotencyKey: string;
    readonly contentType: 'application/xml' | 'application/json';
    readonly payloadText: string;
    readonly endpointUrl: string | null;
    readonly environmentMode: 'SANDBOX' | 'PRODUCTION';
  }): Promise<{
    readonly ok: boolean;
    readonly ackRef?: string;
    readonly error?: string;
    readonly retryable?: boolean;
  }>;
}

export interface StatutoryOutboxDispatchItemResult {
  readonly outboxId: string;
  readonly targetSystem: string;
  readonly deliveryStatus:
    | 'ACK_CONFIRMED'
    | 'SANDBOX_DISPATCHED'
    | 'PENDING_TRANSPORT'
    | 'FAILED_RETRY'
    | 'DEAD_LETTER';
  readonly transportMode: 'LIVE_HTTP' | 'SANDBOX' | 'PENDING_EXTERNAL_TRANSPORT';
  readonly retryCount: number;
  readonly providerAckRef: string | null;
  readonly errorDetail: string | null;
}

export interface StatutoryOutboxDispatchBatchResult {
  readonly processed: number;
  readonly ackConfirmed: number;
  readonly sandboxDispatched: number;
  readonly pendingExternalTransport: number;
  readonly failedRetry: number;
  readonly deadLetter: number;
  readonly items: readonly StatutoryOutboxDispatchItemResult[];
}

export interface OutboxQueueStatusSummary {
  readonly stagedCount: number;
  readonly dispatchedCount: number;
  readonly ackLinkedCount: number;
  readonly failedPendingRetryCount: number;
  readonly deadLetterCount: number;
  readonly pendingExternalTransportCount: number;
  readonly sandboxDispatchedCount: number;
  readonly totalCount: number;
}

export interface StatutoryOutboxItemRow {
  readonly outbox_id: string;
  readonly target_system: string;
  readonly idempotency_key: string;
  readonly delivery_status: string;
  readonly transport_mode: string;
  readonly retry_count: number;
  readonly max_retries: number;
  readonly next_retry_at: string;
  readonly dispatched_at: string | null;
  readonly provider_ack_ref: string | null;
  readonly last_error_detail: string | null;
  readonly generated_payload_text: string | null;
  readonly payload_jsonb: Record<string, unknown>;
  readonly created_at: string;
}

function normalizeTenantUuid(tenantId: string): string {
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (uuidRe.test(tenantId)) return tenantId.toLowerCase();
  return toDeterministicUuid('tenant', tenantId);
}

function deriveAes256Key(kekOverride?: string): Buffer {
  const configuredKek = kekOverride || process.env['PANOPTES_PCI_VAULT_KEK'];
  if (configuredKek && configuredKek.trim().length > 0) {
    return crypto.createHash('sha256').update(configuredKek, 'utf8').digest();
  }
  if (process.env['NODE_ENV'] === 'production') {
    throw new Error(
      'PANOPTES_PCI_VAULT_KEK_REQUIRED: PANOPTES_PCI_VAULT_KEK must be configured when NODE_ENV=production.',
    );
  }
  // Dev/test-only fallback explicitly gated on NODE_ENV !== 'production'
  const devFallback =
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] || 'panoptesh-dev-local-kek-do-not-use-in-prod';
  return crypto.createHash('sha256').update(devFallback, 'utf8').digest();
}

export function encryptIntegrationSecret(plaintext: string, kekOverride?: string): string {
  const key = deriveAes256Key(kekOverride);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptIntegrationSecret(encoded: string, kekOverride?: string): string {
  if (!encoded.startsWith('enc:v1:')) {
    throw new Error('INVALID_ENCRYPTED_SECRET_FORMAT');
  }
  const parts = encoded.split(':');
  if (parts.length !== 5) throw new Error('MALFORMED_ENCRYPTED_SECRET');
  const iv = Buffer.from(parts[2]!, 'hex');
  const tag = Buffer.from(parts[3]!, 'hex');
  const cipherText = Buffer.from(parts[4]!, 'hex');
  const key = deriveAes256Key(kekOverride);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(cipherText), decipher.final()]).toString('utf8');
}

export function isLiveHttpEndpointUrl(raw: string | null | undefined): boolean {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (!host) return false;
    // RFC 2606 reserved unroutable placeholder domains (e.g. *.invalid)
    if (host.endsWith('.invalid') || host === 'invalid') return false;
    return true;
  } catch {
    return false;
  }
}

export function maskIntegrationSecret(encoded: string | null | undefined): string {
  if (!encoded) return 'UNSET';
  if (encoded.startsWith('enc:v1:')) return 'AES-256-GCM (ENCRYPTED)';
  return 'SET (MASKED)';
}

export function verifyOtaWebhookHmac(
  rawBody: string,
  signatureHeaderHex: string,
  encryptedSecret: string,
  kekOverride?: string,
): boolean {
  try {
    const secret = encryptedSecret.startsWith('enc:v1:')
      ? decryptIntegrationSecret(encryptedSecret, kekOverride)
      : encryptedSecret;
    const expected = crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
    const provided = signatureHeaderHex.replace(/^sha256=/i, '').trim().toLowerCase();
    if (expected.length !== provided.length) return false;
    return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(provided, 'hex'));
  } catch {
    return false;
  }
}

function escapeXml(raw: string | null | undefined): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export class ExternalIntegrationHubRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async upsertEncryptedCredential(
    tenantId: string,
    input: {
      readonly integrationCode: string;
      readonly providerName: string;
      readonly environmentMode?: 'SANDBOX' | 'PRODUCTION';
      readonly endpointUrl?: string | null;
      readonly accountOrMerchantId?: string | null;
      readonly secretPlaintext?: string | null;
      readonly connectionStatus?: 'UNCONFIGURED' | 'CONFIGURED' | 'VERIFIED' | 'ERROR';
    },
  ): Promise<MaskedIntegrationCredentialRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const code = input.integrationCode.trim().toUpperCase().slice(0, 32);
    const provider = input.providerName.trim() || code;
    const mode = (input.environmentMode || 'SANDBOX').toUpperCase().slice(0, 16);
    const status = (input.connectionStatus || (input.secretPlaintext ? 'CONFIGURED' : 'UNCONFIGURED')).toUpperCase().slice(0, 24);
    const encrypted = input.secretPlaintext?.trim() ? encryptIntegrationSecret(input.secretPlaintext.trim()) : null;

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{
        credential_id: string;
        integration_code: string;
        provider_name: string;
        environment_mode: string;
        endpoint_url: string | null;
        account_or_merchant_id: string | null;
        connection_status: string;
        secret_encrypted: string | null;
        last_tested_at: string | null;
        updated_at: string;
      }>(
        `INSERT INTO public.system_integration_credential (
           credential_id, tenant_id, integration_code, provider_name, environment_mode,
           endpoint_url, account_or_merchant_id, secret_encrypted, connection_status, updated_at
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8, $9, NOW()
         )
         ON CONFLICT (tenant_id, integration_code) DO UPDATE SET
           provider_name = EXCLUDED.provider_name,
           environment_mode = EXCLUDED.environment_mode,
           endpoint_url = COALESCE(EXCLUDED.endpoint_url, public.system_integration_credential.endpoint_url),
           account_or_merchant_id = COALESCE(EXCLUDED.account_or_merchant_id, public.system_integration_credential.account_or_merchant_id),
           secret_encrypted = COALESCE(EXCLUDED.secret_encrypted, public.system_integration_credential.secret_encrypted),
           connection_status = EXCLUDED.connection_status,
           updated_at = NOW()
         RETURNING credential_id, integration_code, provider_name, environment_mode,
                   endpoint_url, account_or_merchant_id, connection_status,
                   secret_encrypted, last_tested_at::text, updated_at::text`,
        [
          crypto.randomUUID(),
          tenantUuid,
          code,
          provider,
          mode,
          input.endpointUrl?.trim() || null,
          input.accountOrMerchantId?.trim() || null,
          encrypted,
          status,
        ],
      );
      const r = res.rows[0]!;
      return {
        credential_id: r.credential_id,
        integration_code: r.integration_code,
        provider_name: r.provider_name,
        environment_mode: r.environment_mode,
        endpoint_url: r.endpoint_url,
        account_or_merchant_id: r.account_or_merchant_id,
        connection_status: r.connection_status,
        has_encrypted_secret: Boolean(r.secret_encrypted),
        secret_preview: maskIntegrationSecret(r.secret_encrypted),
        last_tested_at: r.last_tested_at,
        updated_at: r.updated_at,
      };
    });
  }

  public async listMaskedCredentials(tenantId: string): Promise<MaskedIntegrationCredentialRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{
        credential_id: string;
        integration_code: string;
        provider_name: string;
        environment_mode: string;
        endpoint_url: string | null;
        account_or_merchant_id: string | null;
        connection_status: string;
        secret_encrypted: string | null;
        last_tested_at: string | null;
        updated_at: string;
      }>(
        `SELECT credential_id, integration_code, provider_name, environment_mode,
                endpoint_url, account_or_merchant_id, connection_status,
                secret_encrypted, last_tested_at::text, updated_at::text
         FROM public.system_integration_credential
         WHERE tenant_id = $1::uuid
         ORDER BY integration_code ASC`,
        [tenantUuid],
      );
      return res.rows.map((r) => ({
        credential_id: r.credential_id,
        integration_code: r.integration_code,
        provider_name: r.provider_name,
        environment_mode: r.environment_mode,
        endpoint_url: r.endpoint_url,
        account_or_merchant_id: r.account_or_merchant_id,
        connection_status: r.connection_status,
        has_encrypted_secret: Boolean(r.secret_encrypted),
        secret_preview: maskIntegrationSecret(r.secret_encrypted),
        last_tested_at: r.last_tested_at,
        updated_at: r.updated_at,
      }));
    });
  }

  public async evaluateCancellationPolicyPenalty(
    tenantId: string,
    reservationId: string,
  ): Promise<CancellationPenaltyEvaluation> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const rRes = await client.query<{
        reservation_id: string;
        pnr_code: string;
        arrival_date: string;
        departure_date: string;
        agreed_total_try: string;
        days_until: number;
        rate_plan_id: string | null;
        policy_code: string | null;
        free_cancel_days_before: number | null;
        late_cancel_penalty_type: string | null;
        late_cancel_penalty_val: string | null;
      }>(
        `SELECT r.reservation_id, r.pnr_code,
                TO_CHAR(r.arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(r.departure_date, 'YYYY-MM-DD') AS departure_date,
                COALESCE(r.agreed_total_try, 0)::numeric(18,2)::text AS agreed_total_try,
                (r.arrival_date - COALESCE(c.current_business_date, CURRENT_DATE))::int AS days_until,
                r.rate_plan_id,
                pol.policy_code,
                pol.free_cancel_days_before,
                pol.late_cancel_penalty_type,
                pol.late_cancel_penalty_val::text AS late_cancel_penalty_val
         FROM public.reservation_master r
         LEFT JOIN public.resort_tenant_campus c ON c.tenant_id = r.tenant_id
         LEFT JOIN public.rms_rate_plan rp
           ON rp.rate_plan_id = r.rate_plan_id AND rp.tenant_id = r.tenant_id
         LEFT JOIN public.cancellation_deposit_policy pol
           ON pol.policy_id = rp.cancel_policy_id AND pol.tenant_id = r.tenant_id
         WHERE r.tenant_id = $1::uuid AND r.reservation_id = $2::uuid`,
        [tenantUuid, reservationId],
      );
      const r = rRes.rows[0];
      if (!r) throw new Error(`RESERVATION_NOT_FOUND: ${reservationId}`);

      if (!r.policy_code || r.free_cancel_days_before === null || !r.late_cancel_penalty_type) {
        return {
          reservationId: r.reservation_id,
          pnrCode: r.pnr_code,
          daysUntilArrival: r.days_until,
          policyCode: null,
          isFreeCancel: true,
          computedPenaltyTry: '0.00',
          reasonSummary: r.rate_plan_id
            ? 'Bound rate plan has no cancellation policy configured; 0.00 TRY penalty.'
            : 'No rate plan / cancellation policy bound to reservation; 0.00 TRY penalty.',
        };
      }

      const pol = {
        policy_code: r.policy_code,
        free_cancel_days_before: r.free_cancel_days_before,
        late_cancel_penalty_type: r.late_cancel_penalty_type,
        late_cancel_penalty_val: r.late_cancel_penalty_val ?? '0',
      };

      if (r.days_until >= pol.free_cancel_days_before) {
        return {
          reservationId: r.reservation_id,
          pnrCode: r.pnr_code,
          daysUntilArrival: r.days_until,
          policyCode: pol.policy_code,
          isFreeCancel: true,
          computedPenaltyTry: '0.00',
          reasonSummary: `Free cancellation (${r.days_until}d >= ${pol.free_cancel_days_before}d window under ${pol.policy_code}).`,
        };
      }

      const agreedTotal = Number(r.agreed_total_try) || 0;
      const nights = Math.max(
        1,
        Math.round((Date.parse(r.departure_date) - Date.parse(r.arrival_date)) / 86400000),
      );
      const pType = pol.late_cancel_penalty_type.toUpperCase();
      const pVal = Number(pol.late_cancel_penalty_val) || 0;
      let penalty = 0;
      if (pType.includes('PERCENT')) {
        penalty = (agreedTotal * pVal) / 100;
      } else if (pType.includes('NIGHT')) {
        penalty = (agreedTotal / nights) * Math.max(1, pVal);
      } else {
        penalty = pVal;
      }

      return {
        reservationId: r.reservation_id,
        pnrCode: r.pnr_code,
        daysUntilArrival: r.days_until,
        policyCode: pol.policy_code,
        isFreeCancel: false,
        computedPenaltyTry: Math.max(0, penalty).toFixed(2),
        reasonSummary: `Late cancellation (${r.days_until}d < ${pol.free_cancel_days_before}d under ${pol.policy_code}): ${pType} ${pVal} -> ${Math.max(0, penalty).toFixed(2)} TRY.`,
      };
    });
  }

  public async getRegistrationCardData(
    tenantId: string,
    reservationId: string,
  ): Promise<GuestRegistrationCardData> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{
        reservation_id: string;
        pnr_code: string;
        campus_name: string;
        property_address: string | null;
        city: string | null;
        phone: string | null;
        email: string | null;
        default_checkin_time: string;
        default_checkout_time: string;
        first_name: string;
        last_name: string;
        citizenship_country: string;
        tckn_or_passport: string | null;
        birth_date: string | null;
        mobile_phone_e164: string | null;
        email_address: string | null;
        block_name: string | null;
        unit_number: string | null;
        arrival_date: string;
        departure_date: string;
        adult_count: number;
        child_count: number;
        board_basis_code: string;
        agreed_total_try: string;
        payment_guarantee_method: string;
        special_requests: string | null;
      }>(
        `SELECT r.reservation_id, r.pnr_code,
                c.campus_name, c.property_address, c.city, c.phone, c.email,
                c.default_checkin_time::text, c.default_checkout_time::text,
                p.first_name, p.last_name, TRIM(p.citizenship_country) AS citizenship_country,
                p.tckn_or_passport, TO_CHAR(p.birth_date, 'YYYY-MM-DD') AS birth_date,
                p.mobile_phone_e164, p.email_address,
                b.block_name, u.unit_number,
                TO_CHAR(r.arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(r.departure_date, 'YYYY-MM-DD') AS departure_date,
                r.adult_count, r.child_count, r.board_basis_code,
                r.agreed_total_try::text, r.payment_guarantee_method, r.special_requests
         FROM public.reservation_master r
         INNER JOIN public.resort_tenant_campus c ON c.tenant_id = r.tenant_id
         INNER JOIN public.golden_profile p ON p.profile_id = r.primary_profile_id
         LEFT JOIN public.physical_unit u ON u.unit_id = r.assigned_unit_id
         LEFT JOIN public.campus_building_block b ON b.block_id = u.block_id
         WHERE r.tenant_id = $1::uuid AND r.reservation_id = $2::uuid`,
        [tenantUuid, reservationId],
      );
      const row = res.rows[0];
      if (!row) throw new Error(`RESERVATION_NOT_FOUND: ${reservationId}`);
      return {
        reservationId: row.reservation_id,
        pnrCode: row.pnr_code,
        campusName: row.campus_name,
        propertyAddress: row.property_address,
        city: row.city,
        phone: row.phone,
        email: row.email,
        defaultCheckinTime: row.default_checkin_time,
        defaultCheckoutTime: row.default_checkout_time,
        guestFirstName: row.first_name,
        guestLastName: row.last_name,
        citizenshipCountry: row.citizenship_country,
        tcknOrPassport: row.tckn_or_passport,
        birthDate: row.birth_date,
        mobilePhone: row.mobile_phone_e164,
        guestEmail: row.email_address,
        blockName: row.block_name,
        unitNumber: row.unit_number,
        arrivalDate: row.arrival_date,
        departureDate: row.departure_date,
        adultCount: row.adult_count,
        childCount: row.child_count,
        boardBasisCode: row.board_basis_code,
        agreedTotalTry: row.agreed_total_try,
        paymentGuaranteeMethod: row.payment_guarantee_method,
        specialRequests: row.special_requests,
      };
    });
  }

  /**
   * Builds a ready-to-wire KBS Jandarma/Emniyet XML payload for a reservation.
   */
  public async buildKbsXmlPreview(tenantId: string, reservationId: string): Promise<string> {
    const reg = await this.getRegistrationCardData(tenantId, reservationId);
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<KbsKonaklamaBildirim>',
      `  <TesisAdi>${escapeXml(reg.campusName)}</TesisAdi>`,
      `  <PnrKodu>${escapeXml(reg.pnrCode)}</PnrKodu>`,
      `  <OdaNo>${escapeXml(reg.unitNumber || 'UNASSIGNED')}</OdaNo>`,
      `  <GirisTarihi>${escapeXml(reg.arrivalDate)}</GirisTarihi>`,
      `  <CikisTarihi>${escapeXml(reg.departureDate)}</CikisTarihi>`,
      '  <Misafir>',
      `    <Ad>${escapeXml(reg.guestFirstName)}</Ad>`,
      `    <Soyad>${escapeXml(reg.guestLastName)}</Soyad>`,
      `    <Uyruk>${escapeXml(reg.citizenshipCountry)}</Uyruk>`,
      `    <KimlikVeyaPasaportNo>${escapeXml(reg.tcknOrPassport || '')}</KimlikVeyaPasaportNo>`,
      `    <DogumTarihi>${escapeXml(reg.birthDate || '')}</DogumTarihi>`,
      '  </Misafir>',
      '</KbsKonaklamaBildirim>',
    ].join('\n');
  }

  /**
   * Builds a ready-to-wire GİB UBL-TR 1.2 Invoice XML skeleton for an issued invoice.
   */
  public async buildGibUblTrXmlPreview(tenantId: string, invoiceId: string): Promise<string> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{
        gib_invoice_number: string;
        gib_ettn_uuid: string;
        document_type: string;
        business_date: string;
        vkn_tax_number: string;
        legal_title: string;
        campus_name: string;
      }>(
        `SELECT i.gib_invoice_number, i.gib_ettn_uuid::text, i.document_type,
                TO_CHAR(i.business_date, 'YYYY-MM-DD') AS business_date,
                v.vkn_tax_number, v.legal_title, c.campus_name
         FROM public.e_document_invoice i
         INNER JOIN public.legal_entity_vkn v ON v.vkn_id = i.seller_vkn_id
         INNER JOIN public.resort_tenant_campus c ON c.tenant_id = i.tenant_id
         WHERE i.tenant_id = $1::uuid AND i.invoice_id = $2::uuid`,
        [tenantUuid, invoiceId],
      );
      const row = res.rows[0];
      if (!row) throw new Error(`INVOICE_NOT_FOUND: ${invoiceId}`);
      return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2">',
        '  <UBLVersionID>2.1</UBLVersionID>',
        '  <CustomizationID>TR1.2</CustomizationID>',
        `  <ProfileID>${row.document_type === 'E_FATURA' ? 'TICARIFATURA' : 'EARSIVFATURA'}</ProfileID>`,
        `  <ID>${escapeXml(row.gib_invoice_number)}</ID>`,
        `  <UUID>${escapeXml(row.gib_ettn_uuid)}</UUID>`,
        `  <IssueDate>${escapeXml(row.business_date)}</IssueDate>`,
        '  <AccountingSupplierParty>',
        `    <VKN>${escapeXml(row.vkn_tax_number)}</VKN>`,
        `    <LegalTitle>${escapeXml(row.legal_title)}</LegalTitle>`,
        `    <Property>${escapeXml(row.campus_name)}</Property>`,
        '  </AccountingSupplierParty>',
        '</Invoice>',
      ].join('\n');
    });
  }

  /**
   * Processes queued outbound guest messages using the supplied transport
   * (or marks PENDING_EXTERNAL_TRANSPORT when no external transport is configured).
   */
  public async dispatchPendingOutboxBatch(
    tenantId: string,
    transport?: ExternalMessageTransport,
    limit = 25,
  ): Promise<{
    readonly processed: number;
    readonly sent: number;
    readonly pendingExternalTransport: number;
    readonly failed: number;
    readonly state: 'DISPATCHED' | 'PENDING_EXTERNAL_TRANSPORT';
  }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const pending = await client.query<{
        message_id: string;
        channel_type: string;
        rendered_subject: string | null;
        rendered_body: string | null;
        email_address: string | null;
        mobile_phone_e164: string | null;
      }>(
        `SELECT m.message_id, m.channel_type, m.rendered_subject, m.rendered_body,
                p.email_address, p.mobile_phone_e164
         FROM public.outbound_iys_message_dispatch_log m
         LEFT JOIN public.golden_profile p ON p.profile_id = m.recipient_profile_id
         WHERE m.tenant_id = $1::uuid AND m.delivery_status = 'QUEUED'
         ORDER BY m.dispatched_at ASC
         LIMIT $2`,
        [tenantUuid, Math.min(Math.max(1, limit), 100)],
      );

      let sent = 0;
      let pendingExternalTransport = 0;
      let failed = 0;

      for (const row of pending.rows) {
        if (!transport) {
          await client.query(
            `UPDATE public.outbound_iys_message_dispatch_log
             SET delivery_status = 'PENDING_EXTERNAL_TRANSPORT'
             WHERE tenant_id = $1::uuid AND message_id = $2::uuid`,
            [tenantUuid, row.message_id],
          );
          pendingExternalTransport += 1;
          continue;
        }
        const out = await transport.send({
          messageId: row.message_id,
          channelType: row.channel_type,
          recipientEmail: row.email_address,
          recipientPhone: row.mobile_phone_e164,
          subject: row.rendered_subject ?? '',
          body: row.rendered_body ?? '',
        });
        await client.query(
          `UPDATE public.outbound_iys_message_dispatch_log
           SET delivery_status = $3
           WHERE tenant_id = $1::uuid AND message_id = $2::uuid`,
          [tenantUuid, row.message_id, out.ok ? 'SENT' : 'FAILED'],
        );
        if (out.ok) sent += 1;
        else failed += 1;
      }

      return {
        processed: pending.rows.length,
        sent,
        pendingExternalTransport,
        failed,
        state: transport ? 'DISPATCHED' : 'PENDING_EXTERNAL_TRANSPORT',
      };
    });
  }

  /**
   * Stores a guest document / scan to Cloud Blob (if BLOB_READ_WRITE_TOKEN or BLOB_ENDPOINT_URL is set)
   * or falls back cleanly to local folder (`LOCAL_BLOB_STORAGE_DIR` or `./data/uploads`).
   */
  public async uploadGuestAttachment(
    tenantId: string,
    input: {
      readonly reservationId?: string | null;
      readonly profileId?: string | null;
      readonly documentType?: string;
      readonly fileName: string;
      readonly mimeType?: string;
      readonly contentBase64: string;
      readonly signedByGuest?: boolean;
    },
  ): Promise<{
    readonly attachment_id: string;
    readonly document_type: string;
    readonly file_name: string;
    readonly mime_type: string;
    readonly storage_uri: string;
    readonly storage_backend: 'CLOUD_BLOB' | 'LOCAL_FOLDER';
    readonly sha256_checksum: string;
    readonly uploaded_at: string;
  }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const rawB64 = input.contentBase64.replace(/^data:[^;]+;base64,/, '').trim();
    const buf = Buffer.from(rawB64, 'base64');
    if (buf.length === 0) throw new Error('EMPTY_ATTACHMENT_CONTENT');
    if (buf.length > 15 * 1024 * 1024) throw new Error('ATTACHMENT_EXCEEDS_15MB_LIMIT');

    const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
    const safeName = (input.fileName || 'document.bin').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
    const attachmentId = crypto.randomUUID();
    const objectKey = `${tenantUuid}/${attachmentId}_${safeName}`;
    const mime = (input.mimeType || 'application/octet-stream').slice(0, 64);
    const docType = (input.documentType || 'PASSPORT_SCAN').trim().toUpperCase().slice(0, 32);

    const blobToken = (process.env['BLOB_READ_WRITE_TOKEN'] || process.env['BLOB_API_TOKEN'] || '').trim();
    const blobEndpoint = (process.env['BLOB_ENDPOINT_URL'] || 'https://blob.vercel-storage.com').replace(/\/+$/, '');

    let storageUri: string;
    let storageBackend: 'CLOUD_BLOB' | 'LOCAL_FOLDER';

    if (blobToken) {
      const accessMode = (process.env['BLOB_ACCESS_MODE'] || 'private').trim().toLowerCase();
      const putUrl = `${blobEndpoint}/?pathname=${encodeURIComponent(objectKey)}`;
      const putRes = await fetch(putUrl, {
        method: 'PUT',
        headers: {
          authorization: `Bearer ${blobToken}`,
          'content-type': mime,
          'x-api-version': '12',
          'x-vercel-blob-access': accessMode === 'public' ? 'public' : 'private',
        },
        body: new Uint8Array(buf),
      });
      if (!putRes.ok) {
        const errBody = await putRes.text().catch(() => '');
        throw new Error(`BLOB_UPLOAD_FAILED: HTTP ${putRes.status}${errBody ? ` ${errBody.slice(0, 200)}` : ''}`);
      }
      const putJson = (await putRes.json().catch(() => ({}))) as { url?: string };
      storageUri = putJson.url || putUrl;
      storageBackend = 'CLOUD_BLOB';
    } else {
      if (process.env['VERCEL'] === '1') {
        throw new Error(
          'BLOB_STORAGE_NOT_CONFIGURED_ON_SERVERLESS: BLOB_READ_WRITE_TOKEN must be configured when running on Vercel serverless.',
        );
      }
      const baseDir = process.env['LOCAL_BLOB_STORAGE_DIR']
        ? path.resolve(process.env['LOCAL_BLOB_STORAGE_DIR'])
        : path.resolve(process.cwd(), 'data', 'uploads');
      const fullPath = path.join(baseDir, tenantUuid, `${attachmentId}_${safeName}`);
      await fs.mkdir(path.dirname(fullPath), { recursive: true });
      await fs.writeFile(fullPath, buf);
      storageUri = `local://${tenantUuid}/${attachmentId}_${safeName}`;
      storageBackend = 'LOCAL_FOLDER';
    }

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const ins = await client.query<{
        attachment_id: string;
        document_type: string;
        file_name: string;
        mime_type: string;
        storage_uri: string;
        sha256_checksum: string;
        uploaded_at: string;
      }>(
        `INSERT INTO public.guest_document_attachment (
           attachment_id, tenant_id, profile_id, reservation_id, document_type,
           file_name, mime_type, storage_uri, sha256_checksum, signed_by_guest
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5,
           $6, $7, $8, $9, $10
         )
         RETURNING attachment_id, document_type, file_name, mime_type,
                   storage_uri, TRIM(sha256_checksum) AS sha256_checksum, uploaded_at::text`,
        [
          attachmentId,
          tenantUuid,
          input.profileId || null,
          input.reservationId || null,
          docType,
          safeName,
          mime,
          storageUri,
          sha256,
          Boolean(input.signedByGuest),
        ],
      );
      return { ...ins.rows[0]!, storage_backend: storageBackend };
    });
  }

  public async readGuestAttachmentBinary(
    tenantId: string,
    attachmentId: string,
  ): Promise<{ readonly fileName: string; readonly mimeType: string; readonly buffer: Buffer }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const meta = await this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{ file_name: string; mime_type: string; storage_uri: string }>(
        `SELECT file_name, mime_type, storage_uri
         FROM public.guest_document_attachment
         WHERE tenant_id = $1::uuid AND attachment_id = $2::uuid`,
        [tenantUuid, attachmentId],
      );
      return res.rows[0] ?? null;
    });
    if (!meta) throw new Error(`ATTACHMENT_NOT_FOUND: ${attachmentId}`);

    if (meta.storage_uri.startsWith('local://')) {
      const relPath = meta.storage_uri.slice('local://'.length);
      const baseDir = process.env['LOCAL_BLOB_STORAGE_DIR']
        ? path.resolve(process.env['LOCAL_BLOB_STORAGE_DIR'])
        : path.resolve(process.cwd(), 'data', 'uploads');
      const fullPath = path.resolve(baseDir, relPath);
      if (!fullPath.startsWith(baseDir + path.sep)) throw new Error('INVALID_ATTACHMENT_PATH');
      const buffer = await fs.readFile(fullPath);
      return { fileName: meta.file_name, mimeType: meta.mime_type, buffer };
    }

    const blobToken = (process.env['BLOB_READ_WRITE_TOKEN'] || process.env['BLOB_API_TOKEN'] || '').trim();
    const res = await fetch(meta.storage_uri, {
      headers: blobToken ? { authorization: `Bearer ${blobToken}` } : {},
    });
    if (!res.ok) throw new Error(`BLOB_DOWNLOAD_FAILED: HTTP ${res.status}`);
    const buffer = Buffer.from(await res.arrayBuffer());
    return { fileName: meta.file_name, mimeType: meta.mime_type, buffer };
  }

  /**
   * Resolves the real statutory XML/JSON wire payload for an `integration_transactional_outbox` row.
   * Covers GİB UBL-TR 1.2 (e-Fatura / e-Arşiv), EGM/Jandarma KBS 1774 (Giriş / Çıkış),
   * Logo Tiger REST Mahsup JSON, Kale BLE/MIFARE lock commands, GMP-3 fiscal receipts, and SMS.
   */
  public buildStatutoryWirePayload(
    targetSystem: string,
    idempotencyKey: string,
    payload: Record<string, unknown>,
  ): { readonly contentType: 'application/xml' | 'application/json'; readonly payloadText: string } {
    const sys = targetSystem.trim().toUpperCase();

    if (sys.startsWith('GIB') || sys.includes('UBL') || sys.includes('EFATURA') || sys.includes('EARSIV')) {
      const ettn = String(payload['gibEttnUuid'] ?? payload['ettn'] ?? crypto.randomUUID());
      const docType = String(payload['documentType'] ?? (sys.includes('EARSIV') ? 'E_ARSIV' : 'E_FATURA')).toUpperCase();
      const invNo = String(payload['gibInvoiceNumber'] ?? payload['invoiceNumber'] ?? `PNT${new Date().getUTCFullYear()}${idempotencyKey.replace(/[^0-9]/g, '').padStart(9, '0').slice(-9)}`);
      const issueDate = String(payload['businessDate'] ?? payload['issueDate'] ?? new Date().toISOString().slice(0, 10));
      const supplierVkn = String(payload['sellerVkn'] ?? payload['supplierVkn'] ?? '');
      const supplierTitle = String(payload['sellerTitle'] ?? payload['legalTitle'] ?? '');
      const buyerName = String(payload['buyerName'] ?? payload['guestName'] ?? 'MISAFIR');
      const buyerTaxId = String(payload['buyerTaxId'] ?? payload['tcknOrVkn'] ?? '11111111111');
      const grossTry = String(payload['grossAmountTry'] ?? payload['totalAmountTry'] ?? '0.00');
      const netTry = String(payload['netAmountTry'] ?? grossTry);
      const kdvTry = String(payload['kdvAmountTry'] ?? '0.00');
      const kvTry = String(payload['konaklamaTaxTry'] ?? '0.00');

      const xml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2">',
        '  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>',
        '  <cbc:CustomizationID>TR1.2</cbc:CustomizationID>',
        `  <cbc:ProfileID>${docType === 'E_FATURA' ? 'TICARIFATURA' : 'EARSIVFATURA'}</cbc:ProfileID>`,
        `  <cbc:ID>${escapeXml(invNo)}</cbc:ID>`,
        `  <cbc:UUID>${escapeXml(ettn)}</cbc:UUID>`,
        `  <cbc:IssueDate>${escapeXml(issueDate)}</cbc:IssueDate>`,
        '  <cbc:DocumentCurrencyCode>TRY</cbc:DocumentCurrencyCode>',
        '  <cac:AccountingSupplierParty>',
        `    <cbc:ID schemeID="VKN">${escapeXml(supplierVkn)}</cbc:ID>`,
        `    <cbc:Name>${escapeXml(supplierTitle)}</cbc:Name>`,
        '  </cac:AccountingSupplierParty>',
        '  <cac:AccountingCustomerParty>',
        `    <cbc:ID schemeID="${buyerTaxId.length === 10 ? 'VKN' : 'TCKN'}">${escapeXml(buyerTaxId)}</cbc:ID>`,
        `    <cbc:Name>${escapeXml(buyerName)}</cbc:Name>`,
        '  </cac:AccountingCustomerParty>',
        '  <cac:TaxTotal>',
        `    <cbc:TaxAmount currencyID="TRY">${escapeXml(kdvTry)}</cbc:TaxAmount>`,
        '    <cac:TaxSubtotal>',
        `      <cbc:TaxAmount currencyID="TRY">${escapeXml(kvTry)}</cbc:TaxAmount>`,
        '      <cac:TaxCategory><cac:TaxScheme><cbc:TaxTypeCode>0059</cbc:TaxTypeCode></cac:TaxScheme></cac:TaxCategory>',
        '    </cac:TaxSubtotal>',
        '  </cac:TaxTotal>',
        '  <cac:LegalMonetaryTotal>',
        `    <cbc:TaxExclusiveAmount currencyID="TRY">${escapeXml(netTry)}</cbc:TaxExclusiveAmount>`,
        `    <cbc:PayableAmount currencyID="TRY">${escapeXml(grossTry)}</cbc:PayableAmount>`,
        '  </cac:LegalMonetaryTotal>',
        '</Invoice>',
      ].join('\n');
      return { contentType: 'application/xml', payloadText: xml };
    }

    if (sys.startsWith('KBS')) {
      const isCheckout = sys.includes('CIKIS') || String(payload['eventType'] ?? '').toUpperCase().includes('CHECKOUT');
      const rootTag = isCheckout ? 'KbsCikisBildirim' : 'KbsKonaklamaBildirim';
      const xml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        `<${rootTag} kanun="1774">`,
        `  <IdempotencyKey>${escapeXml(idempotencyKey)}</IdempotencyKey>`,
        `  <PnrKodu>${escapeXml(String(payload['pnrCode'] ?? ''))}</PnrKodu>`,
        `  <OdaNo>${escapeXml(String(payload['roomNumber'] ?? payload['unitNumber'] ?? ''))}</OdaNo>`,
        `  <GirisTarihi>${escapeXml(String(payload['arrivalDate'] ?? ''))}</GirisTarihi>`,
        `  <CikisTarihi>${escapeXml(String(payload['departureDate'] ?? ''))}</CikisTarihi>`,
        '  <Misafir>',
        `    <Ad>${escapeXml(String(payload['firstName'] ?? ''))}</Ad>`,
        `    <Soyad>${escapeXml(String(payload['lastName'] ?? ''))}</Soyad>`,
        `    <Uyruk>${escapeXml(String(payload['citizenshipCountry'] ?? payload['nationalityCode'] ?? 'TUR'))}</Uyruk>`,
        `    <KimlikVeyaPasaportNo>${escapeXml(String(payload['tcknOrPassport'] ?? ''))}</KimlikVeyaPasaportNo>`,
        `    <BabaAdi>${escapeXml(String(payload['fatherName'] ?? ''))}</BabaAdi>`,
        '  </Misafir>',
        `</${rootTag}>`,
      ].join('\n');
      return { contentType: 'application/xml', payloadText: xml };
    }

    if (sys.startsWith('LOGO')) {
      const normalizedDocNo = crypto.createHash('md5').update(idempotencyKey).digest('hex').toUpperCase();
      const auxil = String(payload['auxilCode'] ?? 'HOTEL_VUK').replace(/[^A-Z0-9_]/gi, '').slice(0, 10).toUpperCase();
      const logoPayload = {
        voucherType: String(payload['voucherType'] ?? 'GL_VOUCHER'),
        DOC_NUMBER: normalizedDocNo,
        AUXIL_CODE: auxil,
        DATE: String(payload['businessDate'] ?? new Date().toISOString().slice(0, 10)),
        NOTES1: String(payload['notes'] ?? `Panoptes Night Audit / GL Sync ${idempotencyKey}`),
        TRANSACTIONS: Array.isArray(payload['lines']) ? payload['lines'] : [],
        TOTAL_DEBIT: String(payload['totalDebitTry'] ?? payload['grossAmountTry'] ?? '0.00'),
        TOTAL_CREDIT: String(payload['totalCreditTry'] ?? payload['grossAmountTry'] ?? '0.00'),
      };
      return { contentType: 'application/json', payloadText: JSON.stringify(logoPayload, null, 2) };
    }

    if (sys.startsWith('KALE')) {
      const kalePayload = {
        command: sys.includes('REVOKE') ? 'REVOKE_KEY' : 'ENCODE_KEY',
        idempotencyKey,
        roomNumber: payload['roomNumber'] ?? payload['unitNumber'] ?? null,
        reservationId: payload['reservationId'] ?? null,
        cardUid: payload['cardUid'] ?? payload['keyUid'] ?? null,
        validUntil: payload['validUntil'] ?? null,
      };
      return { contentType: 'application/json', payloadText: JSON.stringify(kalePayload, null, 2) };
    }

    if (sys.startsWith('GMP3')) {
      const gmp3Payload = {
        fiscalProtocol: 'GMP-3',
        idempotencyKey,
        checkId: payload['checkId'] ?? null,
        totalTry: payload['totalTry'] ?? payload['amountTry'] ?? '0.00',
        tenderType: payload['tenderType'] ?? 'CASH_TRY',
        items: Array.isArray(payload['items']) ? payload['items'] : [],
      };
      return { contentType: 'application/json', payloadText: JSON.stringify(gmp3Payload, null, 2) };
    }

    return { contentType: 'application/json', payloadText: JSON.stringify(payload, null, 2) };
  }

  /**
   * Real PostgreSQL-backed outbox dispatch worker for `public.integration_transactional_outbox`.
   *
   * Transport Gate (Zero Silent Fabrication):
   * - Never fabricates `'ACK_CONFIRMED'` without either a real HTTP 2xx endpoint response
   *   or an injected `transport` returning `{ ok: true }`.
   * - If no endpoint URL is configured and `sandboxMode !== true`, persists the generated
   *   UBL-TR/KBS XML or Logo JSON cleanly and sets `delivery_status = 'PENDING_EXTERNAL_TRANSPORT'`.
   * - If `sandboxMode === true` (explicitly passed or `PANOPTES_INTEGRATION_SANDBOX_MODE=true`),
   *   marks `delivery_status = 'SANDBOX_DISPATCHED'` (distinct from live `'ACK_CONFIRMED'`).
   * - On transport error, increments `retry_count`, applies exponential backoff to `next_retry_at`,
   *   and transitions to `'DEAD_LETTER'` when `retry_count >= max_retries`.
   */
  public async dispatchStatutoryOutboxBatch(
    tenantId: string,
    options?: {
      readonly transport?: StatutoryOutboxTransport;
      readonly sandboxMode?: boolean;
      readonly targetSystems?: readonly string[];
      readonly limit?: number;
      readonly ignoreNextRetryAt?: boolean;
      readonly requestTimeoutMs?: number;
    },
  ): Promise<StatutoryOutboxDispatchBatchResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const limit = Math.min(Math.max(1, options?.limit ?? 25), 100);
    const requestTimeoutMs = Math.min(Math.max(500, options?.requestTimeoutMs ?? 8000), 30000);
    const sandboxFlag =
      options?.sandboxMode ??
      (process.env['PANOPTES_INTEGRATION_SANDBOX_MODE']?.trim().toLowerCase() === 'true');

    const envEndpointForTarget = (targetSys: string): string | null => {
      const sys = targetSys.trim().toUpperCase();
      let candidate: string | null = null;
      if (sys.startsWith('GIB')) candidate = process.env['PANOPTES_GIB_ENDPOINT_URL']?.trim() || null;
      else if (sys.startsWith('KBS')) candidate = process.env['PANOPTES_KBS_ENDPOINT_URL']?.trim() || null;
      else if (sys.startsWith('LOGO')) candidate = process.env['PANOPTES_LOGO_REST_URL']?.trim() || null;
      else if (sys.startsWith('KALE')) candidate = process.env['PANOPTES_KALE_BRIDGE_URL']?.trim() || null;
      else if (sys.startsWith('GMP3')) candidate = process.env['PANOPTES_GMP3_ENDPOINT_URL']?.trim() || null;
      else if (sys.startsWith('OTA')) candidate = process.env['PANOPTES_OTA_ARI_ENDPOINT_URL']?.trim() || null;
      else if (sys.startsWith('SMS') || sys.startsWith('QUEUE')) {
        candidate = process.env['PANOPTES_SMS_GATEWAY_URL']?.trim() || null;
      }
      return isLiveHttpEndpointUrl(candidate) ? candidate : null;
    };

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const credRes = await client.query<{
        integration_code: string;
        endpoint_url: string | null;
        environment_mode: string;
      }>(
        `SELECT integration_code, endpoint_url, environment_mode
         FROM public.system_integration_credential
         WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );
      const credMap = new Map<string, { endpointUrl: string | null; envMode: 'SANDBOX' | 'PRODUCTION' }>();
      for (const c of credRes.rows) {
        const trimmedUrl = c.endpoint_url?.trim() || null;
        credMap.set(c.integration_code.trim().toUpperCase(), {
          endpointUrl: isLiveHttpEndpointUrl(trimmedUrl) ? trimmedUrl : null,
          envMode: c.environment_mode.toUpperCase() === 'PRODUCTION' ? 'PRODUCTION' : 'SANDBOX',
        });
      }

      // Pre-load active OTA channel endpoints so OTA_ARI rows can resolve DB-stored channel endpoints
      // even when PANOPTES_OTA_ARI_ENDPOINT_URL env is unset.
      const otaChannelEndpointMap = new Map<string, string>();
      const otaChanRes = await client.query<{
        channel_id: string;
        channel_code: string;
        endpoint_url: string | null;
      }>(
        `SELECT channel_id::text, channel_code, endpoint_url
         FROM public.channel_manager_connection
         WHERE tenant_id = $1::uuid AND is_active = true`,
        [tenantUuid],
      );
      for (const ch of otaChanRes.rows) {
        if (isLiveHttpEndpointUrl(ch.endpoint_url)) {
          otaChannelEndpointMap.set(ch.channel_id.toLowerCase(), ch.endpoint_url!.trim());
          otaChannelEndpointMap.set(`code:${ch.channel_code.trim().toUpperCase()}`, ch.endpoint_url!.trim());
        }
      }

      const resolveCredForTarget = (
        sysKey: string,
      ): { endpointUrl: string | null; envMode: 'SANDBOX' | 'PRODUCTION' } | null => {
        const exact = credMap.get(sysKey);
        if (exact?.endpointUrl) return exact;
        const prefix = sysKey.split('_')[0] ?? sysKey;
        const byPrefix = credMap.get(prefix);
        if (byPrefix?.endpointUrl) return byPrefix;
        if (sysKey.startsWith('OTA')) {
          const otaAri = credMap.get('OTA_ARI');
          if (otaAri?.endpointUrl) return otaAri;
          const otaChan = credMap.get('OTA_CHANNEL');
          if (otaChan?.endpointUrl) return otaChan;
        }
        for (const [code, val] of credMap.entries()) {
          if (code.startsWith(`${prefix}_`) && val.endpointUrl) {
            return val;
          }
        }
        return exact ?? byPrefix ?? null;
      };

      const targetFilter = options?.targetSystems?.map((s) => s.trim().toUpperCase()).filter(Boolean) ?? [];
      const pollParams: unknown[] = [tenantUuid, limit];
      let targetClause = '';
      if (targetFilter.length > 0) {
        pollParams.push(targetFilter);
        targetClause = `AND UPPER(target_system) = ANY($3::text[])`;
      }
      const retryTimeClause = options?.ignoreNextRetryAt ? '' : `AND next_retry_at <= NOW()`;

      const rowsRes = await client.query<{
        outbox_id: string;
        target_system: string;
        idempotency_key: string;
        payload_jsonb: Record<string, unknown>;
        delivery_status: string;
        retry_count: number;
        max_retries: number;
      }>(
        `SELECT outbox_id::text, target_system, idempotency_key, payload_jsonb,
                delivery_status, retry_count, COALESCE(max_retries, 5) AS max_retries
         FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid
           AND delivery_status IN ('PENDING', 'FAILED_RETRY')
           ${retryTimeClause}
           ${targetClause}
         ORDER BY created_at ASC
         LIMIT $2
         FOR UPDATE SKIP LOCKED`,
        pollParams,
      );

      let ackConfirmed = 0;
      let sandboxDispatched = 0;
      let pendingExternalTransport = 0;
      let failedRetry = 0;
      let deadLetter = 0;
      const items: StatutoryOutboxDispatchItemResult[] = [];

      for (const row of rowsRes.rows) {
        const wire = this.buildStatutoryWirePayload(
          row.target_system,
          row.idempotency_key,
          row.payload_jsonb ?? {},
        );
        const sysKey = row.target_system.trim().toUpperCase();
        const cred = resolveCredForTarget(sysKey);
        let endpointUrl = cred?.endpointUrl || envEndpointForTarget(sysKey);
        if (!endpointUrl && sysKey.startsWith('OTA')) {
          const payloadObj = row.payload_jsonb ?? {};
          const payloadEndpoint =
            typeof payloadObj['endpointUrl'] === 'string'
              ? payloadObj['endpointUrl']
              : typeof payloadObj['webhookEndpoint'] === 'string'
                ? payloadObj['webhookEndpoint']
                : null;
          if (isLiveHttpEndpointUrl(payloadEndpoint)) {
            endpointUrl = payloadEndpoint!.trim();
          } else {
            const payloadChanId =
              typeof payloadObj['channelId'] === 'string' ? payloadObj['channelId'].toLowerCase() : '';
            const payloadChanCode =
              typeof payloadObj['channelCode'] === 'string'
                ? `code:${payloadObj['channelCode'].trim().toUpperCase()}`
                : '';
            endpointUrl =
              (payloadChanId ? otaChannelEndpointMap.get(payloadChanId) : undefined) ??
              (payloadChanCode ? otaChannelEndpointMap.get(payloadChanCode) : undefined) ??
              null;
          }
        }
        const envMode = cred?.envMode ?? (sandboxFlag ? 'SANDBOX' : 'PRODUCTION');

        // Case 1: Injected transport or live configured HTTP endpoint
        if (options?.transport || endpointUrl) {
          let outcome: { ok: boolean; ackRef?: string; error?: string; retryable?: boolean };
          try {
            if (options?.transport) {
              outcome = await options.transport.dispatch({
                outboxId: row.outbox_id,
                targetSystem: row.target_system,
                idempotencyKey: row.idempotency_key,
                contentType: wire.contentType,
                payloadText: wire.payloadText,
                endpointUrl,
                environmentMode: envMode,
              });
            } else {
              const httpRes = await fetch(endpointUrl!, {
                method: 'POST',
                headers: {
                  'content-type': wire.contentType,
                  'x-idempotency-key': row.idempotency_key,
                  'x-panoptes-target-system': row.target_system,
                },
                body: wire.payloadText,
                signal: AbortSignal.timeout(requestTimeoutMs),
              });
              if (httpRes.ok) {
                const bodyText = await httpRes.text().catch(() => '');
                outcome = {
                  ok: true,
                  ackRef: httpRes.headers.get('x-provider-ack-ref') || bodyText.slice(0, 96) || `HTTP-${httpRes.status}-${row.outbox_id.slice(0, 8)}`,
                };
              } else {
                const errText = await httpRes.text().catch(() => '');
                outcome = {
                  ok: false,
                  error: `HTTP_${httpRes.status}: ${errText.slice(0, 240)}`,
                  retryable: httpRes.status >= 500 || httpRes.status === 429,
                };
              }
            }
          } catch (err) {
            outcome = {
              ok: false,
              error: err instanceof Error ? err.message : String(err),
              retryable: true,
            };
          }

          if (outcome.ok) {
            const ackRef = outcome.ackRef || `ACK-${row.outbox_id.slice(0, 8).toUpperCase()}`;
            await client.query(
              `UPDATE public.integration_transactional_outbox
               SET delivery_status = 'ACK_CONFIRMED',
                   transport_mode = 'LIVE_HTTP',
                   generated_payload_text = $3,
                   provider_ack_ref = $4,
                   dispatched_at = NOW(),
                   last_error_detail = NULL
               WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
              [tenantUuid, row.outbox_id, wire.payloadText, ackRef],
            );
            ackConfirmed += 1;
            items.push({
              outboxId: row.outbox_id,
              targetSystem: row.target_system,
              deliveryStatus: 'ACK_CONFIRMED',
              transportMode: 'LIVE_HTTP',
              retryCount: row.retry_count,
              providerAckRef: ackRef,
              errorDetail: null,
            });
          } else {
            const nextRetryCount = row.retry_count + 1;
            const isDeadLetter = outcome.retryable === false || nextRetryCount >= row.max_retries;
            const nextStatus = isDeadLetter ? 'DEAD_LETTER' : 'FAILED_RETRY';
            const backoffSeconds = Math.min(3600, 30 * Math.pow(2, nextRetryCount));
            const errDetail = (outcome.error || 'UNKNOWN_TRANSPORT_FAILURE').slice(0, 1000);
            await client.query(
              `UPDATE public.integration_transactional_outbox
               SET delivery_status = $3,
                   transport_mode = 'LIVE_HTTP',
                   generated_payload_text = $4,
                   retry_count = $5,
                   next_retry_at = NOW() + make_interval(secs => $6::double precision),
                   last_error_detail = $7
               WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
              [tenantUuid, row.outbox_id, nextStatus, wire.payloadText, nextRetryCount, backoffSeconds, errDetail],
            );
            if (isDeadLetter) deadLetter += 1;
            else failedRetry += 1;
            items.push({
              outboxId: row.outbox_id,
              targetSystem: row.target_system,
              deliveryStatus: nextStatus,
              transportMode: 'LIVE_HTTP',
              retryCount: nextRetryCount,
              providerAckRef: null,
              errorDetail: errDetail,
            });
          }
          continue;
        }

        // Case 2: No live endpoint configured, explicit sandboxMode enabled
        if (sandboxFlag) {
          const sandboxAck = `SANDBOX-${sysKey.slice(0, 8)}-${row.outbox_id.slice(0, 8).toUpperCase()}`;
          await client.query(
            `UPDATE public.integration_transactional_outbox
             SET delivery_status = 'SANDBOX_DISPATCHED',
                 transport_mode = 'SANDBOX',
                 generated_payload_text = $3,
                 provider_ack_ref = $4,
                 dispatched_at = NOW(),
                 last_error_detail = NULL
             WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
            [tenantUuid, row.outbox_id, wire.payloadText, sandboxAck],
          );
          sandboxDispatched += 1;
          items.push({
            outboxId: row.outbox_id,
            targetSystem: row.target_system,
            deliveryStatus: 'SANDBOX_DISPATCHED',
            transportMode: 'SANDBOX',
            retryCount: row.retry_count,
            providerAckRef: sandboxAck,
            errorDetail: null,
          });
          continue;
        }

        // Case 3: No endpoint & not sandbox -> PENDING_TRANSPORT (never fabricate ACK_CONFIRMED)
        await client.query(
          `UPDATE public.integration_transactional_outbox
           SET delivery_status = 'PENDING_TRANSPORT',
               transport_mode = 'PENDING_EXTERNAL_TRANSPORT',
               generated_payload_text = $3,
               last_error_detail = 'No live transport endpoint configured for ' || target_system || '; statutory payload staged.'
           WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
          [tenantUuid, row.outbox_id, wire.payloadText],
        );
        pendingExternalTransport += 1;
        items.push({
          outboxId: row.outbox_id,
          targetSystem: row.target_system,
          deliveryStatus: 'PENDING_TRANSPORT',
          transportMode: 'PENDING_EXTERNAL_TRANSPORT',
          retryCount: row.retry_count,
          providerAckRef: null,
          errorDetail: `No live transport endpoint configured for ${row.target_system}; statutory payload staged.`,
        });
      }

      return {
        processed: rowsRes.rows.length,
        ackConfirmed,
        sandboxDispatched,
        pendingExternalTransport,
        failedRetry,
        deadLetter,
        items,
      };
    });
  }

  /**
   * Checks whether at least one live HTTP endpoint is configured (either via environment variable
   * or via PostgreSQL `public.system_integration_credential` / `public.channel_manager_connection`)
   * for any of the specified statutory/OTA target systems.
   */
  public async hasConfiguredEndpointForTargets(
    tenantId: string,
    targetSystems: readonly string[],
  ): Promise<boolean> {
    const normalizedTargets = targetSystems.map((s) => s.trim().toUpperCase()).filter(Boolean);
    if (normalizedTargets.length === 0) return false;

    for (const sys of normalizedTargets) {
      if (sys.startsWith('GIB') && isLiveHttpEndpointUrl(process.env['PANOPTES_GIB_ENDPOINT_URL'])) return true;
      if (sys.startsWith('KBS') && isLiveHttpEndpointUrl(process.env['PANOPTES_KBS_ENDPOINT_URL'])) return true;
      if (sys.startsWith('LOGO') && isLiveHttpEndpointUrl(process.env['PANOPTES_LOGO_REST_URL'])) return true;
      if (sys.startsWith('KALE') && isLiveHttpEndpointUrl(process.env['PANOPTES_KALE_BRIDGE_URL'])) return true;
      if (sys.startsWith('GMP3') && isLiveHttpEndpointUrl(process.env['PANOPTES_GMP3_ENDPOINT_URL'])) return true;
      if (sys.startsWith('OTA') && isLiveHttpEndpointUrl(process.env['PANOPTES_OTA_ARI_ENDPOINT_URL'])) return true;
    }

    const prefixes = Array.from(new Set(normalizedTargets.map((s) => s.split('_')[0] ?? s)));
    const tenantUuid = normalizeTenantUuid(tenantId);

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const credRes = await client.query<{ integration_code: string; endpoint_url: string | null }>(
        `SELECT integration_code, endpoint_url
         FROM public.system_integration_credential
         WHERE tenant_id = $1::uuid
           AND NULLIF(TRIM(endpoint_url), '') IS NOT NULL`,
        [tenantUuid],
      );
      for (const row of credRes.rows) {
        if (!isLiveHttpEndpointUrl(row.endpoint_url)) continue;
        const code = row.integration_code.trim().toUpperCase();
        if (
          normalizedTargets.includes(code) ||
          prefixes.some((p) => code === p || code.startsWith(`${p}_`))
        ) {
          return true;
        }
      }

      if (prefixes.includes('OTA')) {
        const chanRes = await client.query<{ endpoint_url: string | null }>(
          `SELECT endpoint_url
           FROM public.channel_manager_connection
           WHERE tenant_id = $1::uuid AND is_active = true`,
          [tenantUuid],
        );
        for (const ch of chanRes.rows) {
          if (isLiveHttpEndpointUrl(ch.endpoint_url)) return true;
        }
      }

      return false;
    });
  }

  /**
   * Wave-5 Sprint 02 (W5-2.1): Bounded, error-safe inline statutory outbox dispatch for critical
   * KBS 1774 (police/gendarmerie) and GİB (e-Arşiv/e-Fatura) notifications.
   *
   * - If no live endpoint is configured (env or DB `system_integration_credential`) and no explicit
   *   `transport` is supplied, returns `null` immediately without altering `PENDING` outbox rows.
   * - If a live endpoint IS configured, dispatches immediately with a bounded timeout so critical
   *   statutory rows do not wait 24 hours for a daily cron, while preserving PG `PENDING`/`FAILED_RETRY`
   *   durability and never throwing back into the already-committed caller handler.
   */
  public async dispatchCriticalStatutoryOutboxIfConfigured(
    tenantId: string,
    options: {
      readonly targetSystems: readonly string[];
      readonly transport?: StatutoryOutboxTransport;
      readonly limit?: number;
      readonly timeoutMs?: number;
    },
  ): Promise<StatutoryOutboxDispatchBatchResult | null> {
    try {
      const configured =
        Boolean(options.transport) ||
        (await this.hasConfiguredEndpointForTargets(tenantId, options.targetSystems));
      if (!configured) return null;

      return await this.dispatchStatutoryOutboxBatch(tenantId, {
        targetSystems: options.targetSystems,
        ...(options.transport ? { transport: options.transport } : {}),
        limit: options.limit ?? 10,
        requestTimeoutMs: options.timeoutMs ?? 4500,
      });
    } catch {
      // Never roll back or fail an already-committed PMS/SuperApp mutation;
      // the durable PG outbox row remains in PENDING/FAILED_RETRY for cron retry.
      return null;
    }
  }

  /**
   * Live PostgreSQL aggregation over `public.integration_transactional_outbox`.
   */
  public async getOutboxQueueSummary(tenantId: string): Promise<OutboxQueueStatusSummary> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{ delivery_status: string; cnt: number }>(
        `SELECT delivery_status, COUNT(*)::int AS cnt
         FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid
         GROUP BY delivery_status`,
        [tenantUuid],
      );
      let stagedCount = 0;
      let dispatchedCount = 0;
      let ackLinkedCount = 0;
      let failedPendingRetryCount = 0;
      let deadLetterCount = 0;
      let pendingExternalTransportCount = 0;
      let sandboxDispatchedCount = 0;
      let totalCount = 0;

      for (const r of res.rows) {
        const s = r.delivery_status.toUpperCase();
        const c = Number(r.cnt) || 0;
        totalCount += c;
        if (s === 'PENDING' || s === 'STAGED' || s === 'QUEUED') stagedCount += c;
        else if (s === 'PENDING_TRANSPORT' || s === 'PENDING_EXTERNAL_TRANSPORT') {
          pendingExternalTransportCount += c;
          stagedCount += c;
        } else if (s === 'ACK_CONFIRMED' || s === 'CONFIRMED' || s === 'ACK_LINKED') {
          ackLinkedCount += c;
          dispatchedCount += c;
        } else if (s === 'SANDBOX_DISPATCHED') {
          sandboxDispatchedCount += c;
          dispatchedCount += c;
        } else if (s === 'DISPATCHED' || s === 'SENT') {
          dispatchedCount += c;
        } else if (s === 'FAILED_RETRY' || s === 'FAILED') {
          failedPendingRetryCount += c;
        } else if (s === 'DEAD_LETTER') {
          deadLetterCount += c;
        }
      }

      return {
        stagedCount,
        dispatchedCount,
        ackLinkedCount,
        failedPendingRetryCount,
        deadLetterCount,
        pendingExternalTransportCount,
        sandboxDispatchedCount,
        totalCount,
      };
    });
  }

  public async listOutboxItems(
    tenantId: string,
    options?: { readonly targetSystem?: string; readonly deliveryStatus?: string; readonly limit?: number },
  ): Promise<StatutoryOutboxItemRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const limit = Math.min(Math.max(1, options?.limit ?? 50), 200);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const params: unknown[] = [tenantUuid];
      const clauses: string[] = ['tenant_id = $1::uuid'];
      if (options?.targetSystem) {
        params.push(options.targetSystem.trim().toUpperCase());
        clauses.push(`UPPER(target_system) = $${params.length}`);
      }
      if (options?.deliveryStatus) {
        params.push(options.deliveryStatus.trim().toUpperCase());
        clauses.push(`UPPER(delivery_status) = $${params.length}`);
      }
      params.push(limit);
      const res = await client.query<StatutoryOutboxItemRow>(
        `SELECT outbox_id::text, target_system, idempotency_key, delivery_status,
                COALESCE(transport_mode, 'UNCONFIGURED') AS transport_mode,
                retry_count, COALESCE(max_retries, 5) AS max_retries,
                next_retry_at::text, dispatched_at::text, provider_ack_ref,
                last_error_detail, generated_payload_text, payload_jsonb, created_at::text
         FROM public.integration_transactional_outbox
         WHERE ${clauses.join(' AND ')}
         ORDER BY created_at DESC
         LIMIT $${params.length}`,
        params,
      );
      return res.rows;
    });
  }

  public async requeueOutboxItem(tenantId: string, outboxId: string): Promise<StatutoryOutboxItemRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<StatutoryOutboxItemRow>(
        `UPDATE public.integration_transactional_outbox
         SET delivery_status = 'PENDING',
             retry_count = 0,
             next_retry_at = NOW(),
             last_error_detail = NULL
         WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid
         RETURNING outbox_id::text, target_system, idempotency_key, delivery_status,
                   COALESCE(transport_mode, 'UNCONFIGURED') AS transport_mode,
                   retry_count, COALESCE(max_retries, 5) AS max_retries,
                   next_retry_at::text, dispatched_at::text, provider_ack_ref,
                   last_error_detail, generated_payload_text, payload_jsonb, created_at::text`,
        [tenantUuid, outboxId],
      );
      const row = res.rows[0];
      if (!row) throw new Error(`OUTBOX_ITEM_NOT_FOUND: ${outboxId}`);
      return row;
    });
  }
}

export class StatutoryTransactionalOutboxWorker {
  private readonly hub: ExternalIntegrationHubRepository;

  constructor(driver: SqlQueryDriver) {
    this.hub = new ExternalIntegrationHubRepository(driver);
  }

  public async runBatch(
    tenantId: string,
    options?: {
      readonly transport?: StatutoryOutboxTransport;
      readonly sandboxMode?: boolean;
      readonly targetSystems?: readonly string[];
      readonly limit?: number;
      readonly ignoreNextRetryAt?: boolean;
    },
  ): Promise<StatutoryOutboxDispatchBatchResult> {
    return this.hub.dispatchStatutoryOutboxBatch(tenantId, options);
  }

  public async getQueueSummary(tenantId: string): Promise<OutboxQueueStatusSummary> {
    return this.hub.getOutboxQueueSummary(tenantId);
  }
}
