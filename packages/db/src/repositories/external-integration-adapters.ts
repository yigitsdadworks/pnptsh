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
import {
  buildKbsInnerXmlFromPayload,
  buildKbsSoap12EnvelopeXml,
  buildOkcTahsilatWirePayload,
  KbsIncompleteIdentityError,
  OkcTahsilatPayloadInvalidError,
  parseAndValidateKbsOutboxPayload,
  parseOkcTahsilatRequestV1,
  validateKbsSoapAckResponse,
} from '@panoptesh/contracts';
import {
  buildLogoEAdisyonPayload,
  buildLogoGiderPusulasiPayload,
  buildLogoSalesInvoicePayload,
  HttpLogoRestApiClient,
  isLogoUncertainTimeoutError,
  normalizePanopteshDocNumber,
  pushGiderPusulasiVoucher,
  pushGlMahsupVoucher,
  resolveLogoPayloadNumber,
  sanitizeLogoAuxilCode,
  type HttpLogoRestApiClientConfig,
  type LogoApiClient,
  type LogoEAdisyonInput,
  type LogoGiderPusulasiInput,
  type LogoGlTransactionLine,
  type LogoSalesInvoiceInput,
} from '@panoptesh/connector-logo-rest';
import {
  assertSafeOutboundHttpUrl,
  assertSafeOutboundHttpUrlWithDnsAsync,
  Decimal,
  isSafeOutboundHttpUrl,
  Money,
  safePinnedOutboundFetchAsync,
  toDecimal,
} from '@panoptesh/kernel';
import type { SqlQueryDriver } from '../pg-pool-driver.js';
import type { DatabaseQueryClient } from '../read-replica.js';
import { resolveSystemActorTx } from '../system-actors.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';
import { decryptProfileIdentityFieldTx } from '../pii-blind-index.js';

/**
 * Wave-19 Sprint 02 (P0-3): outbox targets whose RECEIVER dedupes by idempotency key and may therefore be
 * safely re-claimed after a lease expiry. STARTS EMPTY: every target (GMP3_*, LOGO_*, KBS*, KALE_*, ...) goes to
 * UNCERTAIN_DELIVERY on stale lease. Add a target only with proof that the receiver is idempotent.
 */
export const RECEIVER_IDEMPOTENT_TARGETS: readonly string[] = [];

const INTEGRATION_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface MaskedIntegrationCredentialRow {
  readonly credential_id: string;
  readonly integration_code: string;
  readonly provider_name: string;
  readonly environment_mode: string;
  readonly endpoint_url: string | null;
  readonly account_or_merchant_id: string | null;
  readonly metadata_jsonb: Record<string, unknown>;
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
    | 'DEAD_LETTER'
    | 'UNCERTAIN_DELIVERY';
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
  readonly leaseLost: number;
  readonly deferredByDeadline: number;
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
  readonly uncertainDeliveryCount: number;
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
  // Wave-19 Sprint 03 (P1-6): PANOPTESH_CREDENTIAL_ENCRYPTION_KEY is canonical (supplied by
  // deploy/worker manifests); PANOPTES_PCI_VAULT_KEK is honored only as a backward-compatible alias.
  const configuredKek = (
    kekOverride ??
    process.env['PANOPTESH_CREDENTIAL_ENCRYPTION_KEY'] ??
    process.env['PANOPTES_PCI_VAULT_KEK'] ??
    ''
  ).trim();
  if (configuredKek.length > 0) {
    return crypto.createHash('sha256').update(configuredKek, 'utf8').digest();
  }
  throw new Error(
    'PANOPTESH_CREDENTIAL_ENCRYPTION_KEY_REQUIRED: PANOPTESH_CREDENTIAL_ENCRYPTION_KEY must be configured to encrypt or decrypt integration credentials.',
  );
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
    throw new Error(
      'PLAINTEXT_CREDENTIAL_REJECTED: integration secrets must be stored as enc:v1: AES-256-GCM ciphertext.',
    );
  }
  const key = deriveAes256Key(kekOverride);
  try {
    const parts = encoded.split(':');
    if (parts.length !== 5) throw new Error('MALFORMED_ENCRYPTED_SECRET');
    const iv = Buffer.from(parts[2]!, 'hex');
    const tag = Buffer.from(parts[3]!, 'hex');
    const cipherText = Buffer.from(parts[4]!, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(cipherText), decipher.final()]).toString('utf8');
  } catch (err) {
    throw new Error(
      `CREDENTIAL_DECRYPT_FAILED: ${err instanceof Error ? err.message : 'unable to decrypt integration secret'}`,
    );
  }
}

export function isLiveHttpEndpointUrl(raw: string | null | undefined): boolean {
  return isSafeOutboundHttpUrl(raw);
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
    const secret = decryptIntegrationSecret(encryptedSecret, kekOverride);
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
      readonly metadata?: Record<string, unknown> | null;
      readonly connectionStatus?: 'UNCONFIGURED' | 'CONFIGURED' | 'VERIFIED' | 'ERROR';
    },
    auditCtx?: {
      readonly actorUserUuid?: string | undefined;
      readonly actorId?: string | undefined;
      readonly approverUserUuid?: string | undefined;
      readonly approverActorId?: string | undefined;
      readonly reasonCode?: string | undefined;
    },
  ): Promise<MaskedIntegrationCredentialRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const code = input.integrationCode.trim().toUpperCase().slice(0, 32);
    const provider = input.providerName.trim() || code;
    const mode = (input.environmentMode || 'SANDBOX').toUpperCase().slice(0, 16);
    const status = (input.connectionStatus || (input.secretPlaintext ? 'CONFIGURED' : 'UNCONFIGURED')).toUpperCase().slice(0, 24);
    const cleanedEndpointUrl = input.endpointUrl?.trim() || null;
    if (cleanedEndpointUrl) {
      await assertSafeOutboundHttpUrlWithDnsAsync(cleanedEndpointUrl);
    }
    const encrypted = input.secretPlaintext?.trim() ? encryptIntegrationSecret(input.secretPlaintext.trim()) : null;
    const metadataJsonStr =
      input.metadata !== undefined ? JSON.stringify(input.metadata ?? {}) : null;

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{
        credential_id: string;
        integration_code: string;
        provider_name: string;
        environment_mode: string;
        endpoint_url: string | null;
        account_or_merchant_id: string | null;
        metadata_jsonb: Record<string, unknown> | null;
        connection_status: string;
        secret_encrypted: string | null;
        last_tested_at: string | null;
        updated_at: string;
      }>(
        `INSERT INTO public.system_integration_credential (
           credential_id, tenant_id, integration_code, provider_name, environment_mode,
           endpoint_url, account_or_merchant_id, secret_encrypted, metadata_jsonb, connection_status, updated_at
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8, COALESCE($9::jsonb, '{}'::jsonb), $10, NOW()
         )
         ON CONFLICT (tenant_id, integration_code) DO UPDATE SET
           provider_name = EXCLUDED.provider_name,
           environment_mode = EXCLUDED.environment_mode,
           endpoint_url = COALESCE(EXCLUDED.endpoint_url, public.system_integration_credential.endpoint_url),
           account_or_merchant_id = COALESCE(EXCLUDED.account_or_merchant_id, public.system_integration_credential.account_or_merchant_id),
           secret_encrypted = COALESCE(EXCLUDED.secret_encrypted, public.system_integration_credential.secret_encrypted),
           metadata_jsonb = COALESCE($9::jsonb, public.system_integration_credential.metadata_jsonb),
           connection_status = EXCLUDED.connection_status,
           updated_at = NOW()
         RETURNING credential_id, integration_code, provider_name, environment_mode,
                   endpoint_url, account_or_merchant_id, metadata_jsonb, connection_status,
                   secret_encrypted, last_tested_at::text, updated_at::text`,
        [
          crypto.randomUUID(),
          tenantUuid,
          code,
          provider,
          mode,
          cleanedEndpointUrl,
          input.accountOrMerchantId?.trim() || null,
          encrypted,
          metadataJsonStr,
          status,
        ],
      );
      const r = res.rows[0]!;

      // Wave-17 Sprint 01 (O-P0-2): Immutable audit trail event for every credential upsert (secret redacted).
      let actorUserId: string | null = null;
      const candActorUuid = auditCtx?.actorUserUuid?.trim().toLowerCase() ?? '';
      if (INTEGRATION_UUID_RE.test(candActorUuid)) {
        const chk = await client.query<{ user_id: string }>(
          `SELECT user_id::text FROM public.iam_staff_user WHERE tenant_id = $1::uuid AND user_id = $2::uuid LIMIT 1`,
          [tenantUuid, candActorUuid],
        );
        actorUserId = chk.rows[0]?.user_id ?? null;
      }
      if (!actorUserId && auditCtx?.actorId?.trim()) {
        const chk = await client.query<{ user_id: string }>(
          `SELECT user_id::text FROM public.iam_staff_user WHERE tenant_id = $1::uuid AND LOWER(username) = LOWER($2) LIMIT 1`,
          [tenantUuid, auditCtx.actorId.trim()],
        );
        actorUserId = chk.rows[0]?.user_id ?? null;
      }
      if (!actorUserId) {
        actorUserId = await resolveSystemActorTx(client, tenantUuid, 'SYSTEM_BRIDGE');
      }
      if (actorUserId) {
        let approverUserId: string | null = null;
        const candApprover = auditCtx?.approverUserUuid?.trim().toLowerCase() ?? '';
        if (INTEGRATION_UUID_RE.test(candApprover)) {
          const chk = await client.query<{ user_id: string }>(
            `SELECT user_id::text FROM public.iam_staff_user WHERE tenant_id = $1::uuid AND user_id = $2::uuid LIMIT 1`,
            [tenantUuid, candApprover],
          );
          approverUserId = chk.rows[0]?.user_id ?? null;
        }
        await client.query(
          `SELECT pg_advisory_xact_lock(hashtext($1::text), hashtext('audit_trail_iam_admin_1'))`,
          [tenantUuid],
        );
        const seqRes = await client.query<{ next_seq: string; prev_hash: string | null }>(
          `SELECT COALESCE(MAX(shard_seq_no), 0) + 1 AS next_seq,
                  (SELECT event_sha256 FROM public.audit_trail_events
                    WHERE tenant_id = $1::uuid AND origin_node = 'IAM-ADMIN' AND shard_id = 1
                    ORDER BY shard_seq_no DESC LIMIT 1) AS prev_hash
             FROM public.audit_trail_events
            WHERE tenant_id = $1::uuid AND origin_node = 'IAM-ADMIN' AND shard_id = 1`,
          [tenantUuid],
        );
        const nextSeq = Number(seqRes.rows[0]?.next_seq ?? 1);
        const prevHash = seqRes.rows[0]?.prev_hash ?? '0'.repeat(64);
        const diffJson = JSON.stringify({
          integrationCode: r.integration_code,
          providerName: r.provider_name,
          environmentMode: r.environment_mode,
          endpointUrl: r.endpoint_url,
          secretUpdated: Boolean(encrypted),
          ...(auditCtx?.actorId ? { actorId: auditCtx.actorId } : {}),
          ...(auditCtx?.approverActorId ? { approverActorId: auditCtx.approverActorId } : {}),
        });
        const eventSha = crypto
          .createHash('sha256')
          .update(`${prevHash}:INTEGRATION_CREDENTIAL_UPSERTED:${r.credential_id}:${diffJson}`)
          .digest('hex');
        await client.query(
          `INSERT INTO public.audit_trail_events (
             tenant_id, origin_node, shard_id, shard_seq_no,
             business_date, actor_user_id, supervisor_authorizer,
             department_code, screen_code, action_type, aggregate_type, aggregate_id,
             public_diff_jsonb, reason_code, prev_event_sha256, event_sha256
           ) VALUES (
             $1::uuid, 'IAM-ADMIN', 1, $2,
             CURRENT_DATE, $3::uuid, $4::uuid,
             'EXEC', 'INT-01', 'INTEGRATION_CREDENTIAL_UPSERTED', 'INTEGRATION_CREDENTIAL', $5::uuid,
             $6::jsonb, $7, $8, $9
           )`,
          [
            tenantUuid,
            nextSeq,
            actorUserId,
            approverUserId,
            r.credential_id,
            diffJson,
            (auditCtx?.reasonCode ?? 'CREDENTIAL_UPSERT').slice(0, 32),
            prevHash,
            eventSha,
          ],
        );
      }

      return {
        credential_id: r.credential_id,
        integration_code: r.integration_code,
        provider_name: r.provider_name,
        environment_mode: r.environment_mode,
        endpoint_url: r.endpoint_url,
        account_or_merchant_id: r.account_or_merchant_id,
        metadata_jsonb: r.metadata_jsonb ?? {},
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
        metadata_jsonb: Record<string, unknown> | null;
        connection_status: string;
        secret_encrypted: string | null;
        last_tested_at: string | null;
        updated_at: string;
      }>(
        `SELECT credential_id, integration_code, provider_name, environment_mode,
                endpoint_url, account_or_merchant_id,
                COALESCE(metadata_jsonb, '{}'::jsonb) AS metadata_jsonb,
                connection_status, secret_encrypted, last_tested_at::text, updated_at::text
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
        metadata_jsonb: r.metadata_jsonb ?? {},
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

      const agreedTotalMoney = Money.from(toDecimal(r.agreed_total_try || '0'), 'TRY');
      const nights = Math.max(
        1,
        Math.round((Date.parse(r.departure_date) - Date.parse(r.arrival_date)) / 86400000),
      );
      const pType = pol.late_cancel_penalty_type.toUpperCase();
      const pValDec = toDecimal(pol.late_cancel_penalty_val || '0');
      let rawPenaltyDec = new Decimal(0);
      if (pType.includes('PERCENT')) {
        rawPenaltyDec = agreedTotalMoney.amount.times(pValDec).dividedBy(100);
      } else if (pType.includes('NIGHT')) {
        rawPenaltyDec = agreedTotalMoney.amount
          .dividedBy(nights)
          .times(Decimal.max(new Decimal(1), pValDec));
      } else {
        rawPenaltyDec = pValDec;
      }
      const penaltyMoney = Money.from(Decimal.max(new Decimal(0), rawPenaltyDec), 'TRY');
      const penaltyStr = penaltyMoney.amount.toFixed(2);

      return {
        reservationId: r.reservation_id,
        pnrCode: r.pnr_code,
        daysUntilArrival: r.days_until,
        policyCode: pol.policy_code,
        isFreeCancel: false,
        computedPenaltyTry: penaltyStr,
        reasonSummary: `Late cancellation (${r.days_until}d < ${pol.free_cancel_days_before}d under ${pol.policy_code}): ${pType} ${pValDec.toString()} -> ${penaltyStr} TRY.`,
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
        primary_profile_id: string;
        first_name: string;
        last_name: string;
        citizenship_country: string;
        tckn_encrypted: string | null;
        passport_encrypted: string | null;
        key_version: number | null;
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
                r.primary_profile_id::text,
                p.first_name, p.last_name, TRIM(p.citizenship_country) AS citizenship_country,
                p.tckn_encrypted, p.passport_encrypted, p.key_version,
                TO_CHAR(p.birth_date, 'YYYY-MM-DD') AS birth_date,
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
      const decryptedDoc = await decryptProfileIdentityFieldTx(this.driver, client, {
        profileId: row.primary_profile_id,
        tenantId: tenantUuid,
        tcknEncrypted: row.tckn_encrypted,
        passportEncrypted: row.passport_encrypted,
      });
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
        tcknOrPassport: decryptedDoc,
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
    if (!reg.tcknOrPassport || !reg.tcknOrPassport.trim()) {
      throw new KbsIncompleteIdentityError([
        'Missing or shredded guest identity document for KBS payload.',
      ]);
    }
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
      await assertSafeOutboundHttpUrlWithDnsAsync(putUrl);
      const putRes = await safePinnedOutboundFetchAsync(putUrl, {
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
    const blobEndpoint = (process.env['BLOB_ENDPOINT_URL'] || 'https://blob.vercel-storage.com').replace(/\/+$/, '');
    const parsedStorageUri = assertSafeOutboundHttpUrl(meta.storage_uri);
    const parsedBlobEndpoint = new URL(blobEndpoint);
    if (parsedStorageUri.origin !== parsedBlobEndpoint.origin) {
      throw new Error(
        `BLOB_ORIGIN_MISMATCH: Attachment storage_uri origin '${parsedStorageUri.origin}' does not match configured BLOB_ENDPOINT_URL origin '${parsedBlobEndpoint.origin}'.`,
      );
    }
    await assertSafeOutboundHttpUrlWithDnsAsync(parsedStorageUri.toString());
    const res = await safePinnedOutboundFetchAsync(parsedStorageUri.toString(), {
      headers: blobToken ? { authorization: `Bearer ${blobToken}` } : {},
    });
    if (!res.ok) throw new Error(`BLOB_DOWNLOAD_FAILED: HTTP ${res.status}`);
    const buffer = Buffer.from(await res.arrayBuffer());
    return { fileName: meta.file_name, mimeType: meta.mime_type, buffer };
  }

  /**
   * Resolves the real statutory XML/JSON wire payload for an `integration_transactional_outbox` row.
   * Covers EGM/Jandarma KBS 1774 SOAP 1.2 (`KbsNotificationPayloadSchema`), Logo Tiger REST
   * balanced GL Mahsup JSON, Kale BLE/MIFARE lock commands, and GMP-3 fiscal receipts.
   * Direct GİB issuance is retired per Owner Decision D7 (Logo ERP is the sole legal issuer).
   */
  public buildStatutoryWirePayload(
    targetSystem: string,
    idempotencyKey: string,
    payload: Record<string, unknown>,
    opts?: {
      readonly requireSignature?: boolean | undefined;
      readonly requireKbsCredentials?: boolean | undefined;
      readonly kbsCredentials?: {
        readonly username?: string | undefined;
        readonly password?: string | undefined;
        readonly facilityCode?: string | undefined;
      } | undefined;
    },
  ): {
    readonly contentType: 'application/xml' | 'application/json';
    readonly payloadText: string;
    readonly soapAction?: string | undefined;
  } {
    const sys = targetSystem.trim().toUpperCase();

    if (
      sys === 'GIB_EFATURA' ||
      sys === 'GIB_EARSIV' ||
      sys === 'GIB_UBL_TR' ||
      sys === 'GIB_EADISYON' ||
      sys.startsWith('GIB')
    ) {
      throw new Error('GIB_DIRECT_ISSUANCE_RETIRED');
    }

    if (sys.startsWith('KBS')) {
      // Wave-19 Sprint 02 (P1-7): the facility (tesis) code comes ONLY from the payload (the guest's own block).
      // A credential may never override it, and there is no campus/first-block/env/'' fallback.
      const kbsValidated = parseAndValidateKbsOutboxPayload(payload, sys);
      const resolvedFacilityCode = kbsValidated.facilityCode;
      const configuredCredFacilityCode = opts?.kbsCredentials?.facilityCode?.trim() || undefined;
      if (configuredCredFacilityCode && configuredCredFacilityCode !== resolvedFacilityCode) {
        throw new Error(
          `KBS_FACILITY_CREDENTIAL_MISMATCH: credential facility '${configuredCredFacilityCode}' differs from payload facility '${resolvedFacilityCode}'.`,
        );
      }
      const operatorTckn = (opts?.kbsCredentials?.username ?? '').trim();
      const operatorPassword = (opts?.kbsCredentials?.password ?? '').trim();
      if (opts?.requireKbsCredentials && (!operatorTckn || !operatorPassword)) {
        throw new Error(
          'KBS_CREDENTIALS_REQUIRED: Live KBS 1774 dispatch requires username/TCKN and password from the per-facility system_integration_credential row.',
        );
      }
      const jurisdiction =
        kbsValidated.jurisdiction ?? (sys.includes('JANDARMA') ? 'JANDARMA' : 'EGM_POLIS');
      const innerXml = buildKbsInnerXmlFromPayload(
        { ...kbsValidated, facilityCode: resolvedFacilityCode, jurisdiction },
        idempotencyKey,
      );
      const soapEnvelope = buildKbsSoap12EnvelopeXml({
        innerXmlPayload: innerXml,
        jurisdiction,
        facilityCode: resolvedFacilityCode,
        operatorTckn,
        operatorPassword,
      });
      return { contentType: 'application/xml', payloadText: soapEnvelope };
    }

    if (sys.startsWith('LOGO')) {
      const rawLines = Array.isArray(payload['lines'])
        ? (payload['lines'] as Array<Record<string, unknown>>)
        : [];
      if (rawLines.length === 0) {
        throw new Error(
          'LOGO_EMPTY_GL_LINES: Refusing to construct Logo REST mahsup voucher with empty TRANSACTIONS: [].',
        );
      }

      let sumDebit = new Decimal('0');
      let sumCredit = new Decimal('0');
      for (const ln of rawLines) {
        const dStr = String(ln['DEBIT'] ?? ln['debitTry'] ?? '0');
        const cStr = String(ln['CREDIT'] ?? ln['creditTry'] ?? '0');
        sumDebit = sumDebit.plus(new Decimal(dStr));
        sumCredit = sumCredit.plus(new Decimal(cStr));
      }
      const debitRounded = sumDebit.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
      const creditRounded = sumCredit.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
      if (!debitRounded.equals(creditRounded) || debitRounded.lte(0)) {
        throw new Error(
          `LOGO_UNBALANCED_GL_VOUCHER: Debit (${debitRounded.toFixed(2)}) and Credit (${creditRounded.toFixed(2)}) must balance and exceed zero.`,
        );
      }

      const normalizedDocNo = normalizePanopteshDocNumber(idempotencyKey);
      const wireAuxilRaw = payload['auxilCode'];
      if (typeof wireAuxilRaw !== 'string' || wireAuxilRaw.trim().length === 0) {
        throw new Error('LOGO_AUXIL_CODE_NOT_CONFIGURED: legal_entity_vkn.logo_auxil_code is required for Logo vouchers.');
      }
      const auxil = sanitizeLogoAuxilCode(wireAuxilRaw);
      const wireDateRaw = payload['businessDate'] ?? payload['businessDateClosed'];
      if (typeof wireDateRaw !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(wireDateRaw.trim())) {
        throw new Error('LOGO_VOUCHER_DATE_MISSING: an explicit businessDate / businessDateClosed is required.');
      }
      const voucherDateStr = wireDateRaw.trim().slice(0, 10);
      const items = rawLines.map((ln) => {
        const dDec = new Decimal(String(ln['DEBIT'] ?? ln['debitTry'] ?? '0')).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
        const cDec = new Decimal(String(ln['CREDIT'] ?? ln['creditTry'] ?? '0')).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
        const isDebit = dDec.gt(0);
        return {
          GL_CODE: String(ln['GL_ACCOUNT'] ?? ln['glAccountCode'] ?? ln['GL_CODE'] ?? '').trim(),
          SIGN: isDebit ? 0 : 1,
          DEBIT: isDebit ? dDec.toFixed(2) : '0.00',
          CREDIT: !isDebit ? cDec.toFixed(2) : '0.00',
          DESCRIPTION: String(ln['DESCRIPTION'] ?? ln['description'] ?? `GL ${voucherDateStr}`).trim(),
        };
      });
      const logoPayload = {
        TYPE: 1,
        NUMBER: resolveLogoPayloadNumber(normalizedDocNo),
        DATE: voucherDateStr,
        DOC_DATE: voucherDateStr,
        DOC_NUMBER: normalizedDocNo,
        DOC_TRACK_NR: normalizedDocNo,
        AUXIL_CODE: auxil,
        NOTES1: String(payload['notes'] ?? `Panoptes Night Audit / GL Sync ${idempotencyKey}`),
        DEPARTMENT: String(payload['departmentCode'] ?? 'GENEL'),
        TRANSACTIONS: {
          items,
        },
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
      // Wave-19 Sprint 02 (P0-3 / L-21, VUK 598): payment-only Tahsilat Belgesi. The payload MUST be a valid
      // OkcTahsilatRequestV1; there are zero `??` defaults and a mismatch throws GMP3_PAYLOAD_INVALID:<field>.
      const tahsilat = parseOkcTahsilatRequestV1(payload);
      return {
        contentType: 'application/json',
        payloadText: JSON.stringify(buildOkcTahsilatWirePayload(tahsilat, idempotencyKey), null, 2),
      };
    }

    return { contentType: 'application/json', payloadText: JSON.stringify(payload, null, 2) };
  }

  /**
   * Wave-19 Sprint 02 (P0-3): dispatch-time re-verification of a queued Tahsilat against PostgreSQL.
   * Returns a DEAD_LETTER detail string (`GMP3_PAYLOAD_INVALID:<field>...`) or undefined when the payload is sound.
   * Checks: strict OkcTahsilatRequestV1 shape + sum(tenders)==totalTry; the POS check exists, is settled and still
   * awaiting its fiscal document; totalTry never exceeds what PG shows as collected for that check (+ tip);
   * CARD evidence rows never exceed the CARD tender total.
   */
  private async verifyGmp3TahsilatAgainstPgTx(
    client: DatabaseQueryClient,
    tenantUuid: string,
    payload: Record<string, unknown>,
  ): Promise<string | undefined> {
    let tahsilat: ReturnType<typeof parseOkcTahsilatRequestV1>;
    try {
      tahsilat = parseOkcTahsilatRequestV1(payload);
    } catch (err) {
      return err instanceof OkcTahsilatPayloadInvalidError
        ? err.message
        : `GMP3_PAYLOAD_INVALID:payload:${err instanceof Error ? err.message : String(err)}`;
    }
    const eAdisyonCheckId = tahsilat.eAdisyonRef.slice('LOGO_ADS:'.length);
    let subCheckId: string | null = null;
    if (tahsilat.externalRef !== eAdisyonCheckId) {
      if (!tahsilat.externalRef.startsWith(`${eAdisyonCheckId}:`)) {
        return 'GMP3_PAYLOAD_INVALID:externalRef:externalRef must be <checkId>[:<subCheckId>] matching eAdisyonRef';
      }
      subCheckId = tahsilat.externalRef.slice(eAdisyonCheckId.length + 1);
    }
    const posCheckUuid = INTEGRATION_UUID_RE.test(eAdisyonCheckId)
      ? eAdisyonCheckId.toLowerCase()
      : toDeterministicUuid(`pos_check:${tenantUuid}`, eAdisyonCheckId);
    const hdrRes = await client.query<{
      check_status: string | null;
      fiscal_sync_status: string;
      tip_try: string;
    }>(
      `SELECT check_status, fiscal_sync_status, COALESCE(voluntary_tip_amt_try, 0)::numeric(18,2)::text AS tip_try
         FROM public.pos_check_header
        WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
      [tenantUuid, posCheckUuid],
    );
    const hdr = hdrRes.rows[0];
    if (!hdr) return 'GMP3_PAYLOAD_INVALID:posCheck:no committed POS check backs this Tahsilat';
    const status = String(hdr.check_status ?? '').toUpperCase();
    if (!(status.startsWith('SETTLED') || status === 'PARTIALLY_SETTLED' || status === 'CLOSED')) {
      return `GMP3_PAYLOAD_INVALID:checkStatus:POS check is ${status || 'UNKNOWN'}, not settled`;
    }
    if (!['FISCAL_PENDING', 'QUEUED_OFFLINE_RETRY', 'OKC_ARIZA_MANUAL'].includes(hdr.fiscal_sync_status)) {
      return `GMP3_PAYLOAD_INVALID:fiscalSyncStatus:POS check fiscal status is ${hdr.fiscal_sync_status}; no Tahsilat may be sent`;
    }
    const authRes = await client.query<{ host_refs: string[] | null; auth_sum: string }>(
      `SELECT ARRAY_AGG(host_ref) AS host_refs, COALESCE(SUM(amount_try), 0)::numeric(18,2)::text AS auth_sum
         FROM public.pos_tender_authorization
        WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid
          AND (($3::text IS NULL AND sub_check_code IS NULL) OR sub_check_code = $3::text)`,
      [tenantUuid, posCheckUuid, subCheckId],
    );
    const cardTenderSum = tahsilat.tenders
      .filter((t) => t.tenderType === 'CARD')
      .reduce((acc, t) => acc.plus(t.amountTry), new Decimal(0));
    if (new Decimal(authRes.rows[0]?.auth_sum ?? '0').gt(cardTenderSum)) {
      return 'GMP3_PAYLOAD_INVALID:tenders:card authorization evidence exceeds the CARD tender total';
    }
    const hostRefs = authRes.rows[0]?.host_refs ?? [];
    const ledgerRes = await client.query<{ collected_try: string }>(
      `SELECT COALESCE(SUM(gross_amount_try), 0)::numeric(18,2)::text AS collected_try
         FROM public.folio_ledger_entry
        WHERE tenant_id = $1::uuid
          AND TRIM(entry_direction) = 'D'
          AND (
            reference_no = $2
            OR reference_no LIKE $2 || ':%'
            OR reference_no LIKE $2 || '-KDV%'
            OR reference_no = ANY($3::text[])
          )`,
      [tenantUuid, eAdisyonCheckId.slice(0, 64), hostRefs],
    );
    const upperBound = new Decimal(ledgerRes.rows[0]?.collected_try ?? '0').plus(hdr.tip_try);
    if (new Decimal(tahsilat.totalTry).gt(upperBound)) {
      return `GMP3_PAYLOAD_INVALID:totalTry:payload ${tahsilat.totalTry} exceeds the PG-committed amount ${upperBound.toFixed(2)} for check ${eAdisyonCheckId}`;
    }
    return undefined;
  }

  private async loadInvoiceForLogoTx(
    client: DatabaseQueryClient,
    tenantUuid: string,
    invoiceId: string,
  ): Promise<
    | { ok: true; invoiceId: string; docNumber: string; input: LogoSalesInvoiceInput }
    | { ok: false; error: string }
  > {
    const invRes = await client.query<{
      invoice_id: string;
      folio_window_id: string | null;
      seller_vkn_id: string | null;
      buyer_cari_id: string | null;
      document_type: string;
      business_date: string;
      panoptesh_ext_ref_uid: string;
      payer_profile_id: string | null;
      payer_cari_id: string | null;
    }>(
      `SELECT edi.invoice_id::text, edi.folio_window_id::text, edi.seller_vkn_id::text,
              edi.buyer_cari_id::text, edi.document_type,
              TO_CHAR(edi.business_date, 'YYYY-MM-DD') AS business_date,
              edi.panoptesh_ext_ref_uid::text,
              fw.payer_profile_id::text, fw.payer_cari_id::text
       FROM public.e_document_invoice edi
       LEFT JOIN public.folio_window fw
         ON fw.folio_window_id = edi.folio_window_id AND fw.tenant_id = edi.tenant_id
       WHERE edi.tenant_id = $1::uuid
         AND edi.invoice_id = $2::uuid
       LIMIT 1`,
      [tenantUuid, invoiceId],
    );
    const invRow = invRes.rows[0];
    if (!invRow) {
      return { ok: false, error: `LOGO_INVOICE_NOT_FOUND:${invoiceId}` };
    }

    // Include every folio window stamped with this invoice (generateBatchAgencyInvoice stamps multiple),
    // as well as the primary folio_window_id on e_document_invoice.
    const winRes = await client.query<{
      folio_window_id: string;
      payer_profile_id: string | null;
      payer_cari_id: string | null;
    }>(
      `SELECT folio_window_id::text, payer_profile_id::text, payer_cari_id::text
       FROM public.folio_window
       WHERE tenant_id = $1::uuid
         AND (
           e_document_invoice_id = $2::uuid
           OR ($3::uuid IS NOT NULL AND folio_window_id = $3::uuid)
         )`,
      [tenantUuid, invRow.invoice_id, invRow.folio_window_id],
    );
    const windowIds = Array.from(
      new Set([
        ...winRes.rows.map((w) => w.folio_window_id),
        ...(invRow.folio_window_id ? [invRow.folio_window_id] : []),
      ]),
    );
    if (windowIds.length === 0) {
      return { ok: false, error: 'LOGO_INVOICE_HAS_NO_CHARGE_LINES' };
    }

    const fleRes = await client.query<{
      entry_id: string;
      trx_code: string;
      description: string | null;
      net_amount_try: string | null;
      amount_net_try: string | null;
      kdv_rate_pct: string | null;
      kdv_amount_try: string | null;
      konaklama_tax_rate_pct: string | null;
      konaklama_tax_amt_try: string | null;
      gross_amount_try: string;
    }>(
      `SELECT e.entry_id::text, e.trx_code, e.description,
              (COALESCE(e.net_amount_try, e.amount_net_try, 0) - COALESCE(rev.rev_net, 0))::numeric(18,2)::text AS net_amount_try,
              (COALESCE(e.amount_net_try, e.net_amount_try, 0) - COALESCE(rev.rev_net, 0))::numeric(18,2)::text AS amount_net_try,
              e.kdv_rate_pct::text,
              (COALESCE(e.kdv_amount_try, 0) - COALESCE(rev.rev_kdv, 0))::numeric(18,2)::text AS kdv_amount_try,
              e.konaklama_tax_rate_pct::text,
              (COALESCE(e.konaklama_tax_amt_try, 0) - COALESCE(rev.rev_kv, 0))::numeric(18,2)::text AS konaklama_tax_amt_try,
              (COALESCE(e.gross_amount_try, 0) - COALESCE(rev.rev_gross, 0))::numeric(18,2)::text AS gross_amount_try
       FROM public.folio_ledger_entry e
       LEFT JOIN (
         SELECT r.reverses_entry_id,
                COALESCE(SUM(COALESCE(r.net_amount_try, r.amount_net_try, 0)), 0) AS rev_net,
                COALESCE(SUM(COALESCE(r.kdv_amount_try, 0)), 0) AS rev_kdv,
                COALESCE(SUM(COALESCE(r.konaklama_tax_amt_try, 0)), 0) AS rev_kv,
                COALESCE(SUM(COALESCE(r.gross_amount_try, 0)), 0) AS rev_gross
         FROM public.folio_ledger_entry r
         WHERE r.tenant_id = $1::uuid
           AND TRIM(r.entry_direction) = 'C'
           AND r.reverses_entry_id IS NOT NULL
         GROUP BY r.reverses_entry_id
       ) rev ON rev.reverses_entry_id = e.entry_id
       WHERE e.tenant_id = $1::uuid
         AND e.folio_window_id = ANY($2::uuid[])
         AND TRIM(e.entry_direction) = 'D'
         AND e.transaction_group = 'RECEIVABLE'
         AND e.reverses_entry_id IS NULL
         AND (COALESCE(e.gross_amount_try, 0) - COALESCE(rev.rev_gross, 0)) > 0
       ORDER BY e.occurred_at ASC`,
      [tenantUuid, windowIds],
    );

    if (fleRes.rows.length === 0) {
      return { ok: false, error: 'LOGO_INVOICE_HAS_NO_CHARGE_LINES' };
    }

    // Load active trx_code -> logo_service_code mappings
    const svcRes = await client.query<{ trx_code: string; logo_service_code: string }>(
      `SELECT trx_code, logo_service_code
       FROM public.logo_service_card_map
       WHERE tenant_id = $1::uuid AND is_active = TRUE`,
      [tenantUuid],
    );
    const serviceCardMap = new Map<string, string>();
    for (const s of svcRes.rows) {
      serviceCardMap.set(s.trx_code.trim(), s.logo_service_code.trim());
    }

    const lines: LogoSalesInvoiceInput['lines'][number][] = [];
    for (const row of fleRes.rows) {
      const code = row.trx_code.trim();
      const logoServiceCode = serviceCardMap.get(code);
      if (!logoServiceCode) {
        return { ok: false, error: `LOGO_SERVICE_CARD_NOT_MAPPED:${code}` };
      }
      lines.push({
        logoServiceCode,
        description: row.description || code,
        netTry: row.net_amount_try ?? row.amount_net_try ?? '',
        kdvRatePct: row.kdv_rate_pct ?? '',
        kdvTry: row.kdv_amount_try ?? '',
        kvRatePct: row.konaklama_tax_rate_pct ?? '',
        kvTry: row.konaklama_tax_amt_try ?? '',
        grossTry: row.gross_amount_try ?? '',
      });
    }

    // Resolve buyer arpCode, taxIdOrTckn, displayName
    const cariId =
      invRow.buyer_cari_id ??
      invRow.payer_cari_id ??
      winRes.rows.find((w) => w.payer_cari_id)?.payer_cari_id ??
      null;
    const payerProfileId =
      invRow.payer_profile_id ??
      winRes.rows.find((w) => w.payer_profile_id)?.payer_profile_id ??
      null;

    let arpCode: string | null = null;
    let taxIdOrTckn: string | null = null;
    let displayName: string | null = null;

    if (cariId) {
      const cariRes = await client.query<{
        logo_arp_code: string | null;
        vkn_tax_number: string | null;
        legal_title: string | null;
      }>(
        `SELECT logo_arp_code, vkn_tax_number, legal_title
         FROM public.b2b_cari_account
         WHERE tenant_id = $1::uuid AND cari_id = $2::uuid
         LIMIT 1`,
        [tenantUuid, cariId],
      );
      const cari = cariRes.rows[0];
      if (cari?.logo_arp_code?.trim()) {
        arpCode = cari.logo_arp_code.trim();
      }
      if (cari?.vkn_tax_number?.trim()) {
        taxIdOrTckn = cari.vkn_tax_number.trim();
      }
      if (cari?.legal_title?.trim()) {
        displayName = cari.legal_title.trim();
      }
    }

    if (!arpCode) {
      const retailArp = process.env['PANOPTESH_LOGO_RETAIL_ARP_CODE']?.trim() || '';
      if (!retailArp) {
        return { ok: false, error: 'LOGO_RETAIL_ARP_CODE_NOT_CONFIGURED' };
      }
      arpCode = retailArp;
    }

    if (payerProfileId && !taxIdOrTckn) {
      const gpRes = await client.query<{
        tckn_encrypted: string | null;
        passport_encrypted: string | null;
        key_version: number | null;
        first_name: string | null;
        last_name: string | null;
      }>(
        `SELECT tckn_encrypted, passport_encrypted, key_version, first_name, last_name
         FROM public.golden_profile
         WHERE tenant_id = $1::uuid AND profile_id = $2::uuid
         LIMIT 1`,
        [tenantUuid, payerProfileId],
      );
      if (gpRes.rows[0]) {
        const decryptedBuyerDoc = await decryptProfileIdentityFieldTx(this.driver, client, {
          profileId: payerProfileId,
          tenantId: tenantUuid,
          tcknEncrypted: gpRes.rows[0].tckn_encrypted,
          passportEncrypted: gpRes.rows[0].passport_encrypted,
        });
        if (decryptedBuyerDoc) {
          taxIdOrTckn = decryptedBuyerDoc;
          displayName =
            `${gpRes.rows[0].first_name ?? ''} ${gpRes.rows[0].last_name ?? ''}`.trim() ||
            displayName;
        }
      }
    }

    const docNumber = normalizePanopteshDocNumber(invRow.panoptesh_ext_ref_uid);
    return {
      ok: true,
      invoiceId: invRow.invoice_id,
      docNumber,
      input: {
        docNumber,
        invoiceDate: invRow.business_date,
        documentType: invRow.document_type,
        buyer: {
          arpCode,
          taxIdOrTckn,
          displayName,
        },
        lines,
      },
    };
  }

  /**
   * Real PostgreSQL-backed outbox dispatch worker for `public.integration_transactional_outbox`
   * using strict **Two-Phase Outbox Locking**:
   * - Phase 1 (short TX): Claim eligible rows (`FOR UPDATE SKIP LOCKED`) -> transition to
   *   `'IN_FLIGHT'` with `locked_at = NOW()` -> hydrate PG entity enrichment -> COMMIT.
   * - Phase 2 (no DB connection/transaction held): Build & send statutory payloads
   *   (Logo REST salesInvoices/e-Adisyon/GL, KBS SOAP, OTA, etc.) and validate protocol ACKs.
   * - Phase 3 (short TX): Persist final status (`ACK_CONFIRMED` / `FAILED_RETRY` / `DEAD_LETTER` /
   *   `SANDBOX_DISPATCHED` / `PENDING_TRANSPORT`), clear `locked_at = NULL`, and update invoice/NA flags.
   */
  public async dispatchStatutoryOutboxBatch(
    tenantId: string,
    options?: {
      readonly transport?: StatutoryOutboxTransport;
      readonly logoClientFactory?: (cfg: HttpLogoRestApiClientConfig) => LogoApiClient;
      readonly sandboxMode?: boolean;
      readonly targetSystems?: readonly string[];
      readonly limit?: number;
      readonly ignoreNextRetryAt?: boolean;
      readonly requestTimeoutMs?: number;
      readonly deadlineAtMs?: number;
    },
  ): Promise<StatutoryOutboxDispatchBatchResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const claimToken = crypto.randomUUID();
    const limit = Math.min(Math.max(1, options?.limit ?? 25), 100);
    const requestTimeoutMs = Math.min(Math.max(500, options?.requestTimeoutMs ?? 8000), 30000);
    const deadlineAtMs = options?.deadlineAtMs;
    const envSandboxEnabled =
      process.env['PANOPTES_INTEGRATION_SANDBOX_MODE']?.trim().toLowerCase() === 'true';
    const isProductionEnv = process.env['NODE_ENV']?.trim().toLowerCase() === 'production';
    if (isProductionEnv && (envSandboxEnabled || options?.sandboxMode === true)) {
      throw new Error(
        'INTEGRATION_SANDBOX_FORBIDDEN_IN_PRODUCTION: PANOPTES_INTEGRATION_SANDBOX_MODE cannot be enabled when NODE_ENV=production.',
      );
    }
    const sandboxFlag = options?.sandboxMode ?? envSandboxEnabled;

    const envEndpointForTarget = (targetSys: string): string | null => {
      const sys = targetSys.trim().toUpperCase();
      let candidate: string | null = null;
      if (sys.startsWith('GIB')) candidate = process.env['PANOPTES_GIB_ENDPOINT_URL']?.trim() || null;
      else if (sys.startsWith('KBS')) candidate = process.env['PANOPTES_KBS_ENDPOINT_URL']?.trim() || null;
      else if (sys.startsWith('LOGO')) {
        candidate =
          process.env['PANOPTESH_LOGO_REST_URL']?.trim() ||
          process.env['PANOPTES_LOGO_REST_URL']?.trim() ||
          process.env['PANOPTESH_LOGO_REST_BASE_URL']?.trim() ||
          null;
      }
      else if (sys.startsWith('KALE')) candidate = process.env['PANOPTES_KALE_BRIDGE_URL']?.trim() || null;
      else if (sys.startsWith('GMP3')) candidate = process.env['PANOPTES_GMP3_ENDPOINT_URL']?.trim() || null;
      else if (sys.startsWith('OTA')) candidate = process.env['PANOPTES_OTA_ARI_ENDPOINT_URL']?.trim() || null;
      else if (sys.startsWith('SMS') || sys.startsWith('QUEUE')) {
        candidate = process.env['PANOPTES_SMS_GATEWAY_URL']?.trim() || null;
      }
      return isLiveHttpEndpointUrl(candidate) ? candidate : null;
    };

    interface LoadedCredential {
      readonly integrationCode: string;
      readonly providerName: string;
      readonly endpointUrl: string | null;
      readonly envMode: 'SANDBOX' | 'PRODUCTION';
      readonly accountOrMerchantId: string | null;
      readonly secretPlaintext: string | null;
      /** Non-null when the stored secret could not be loaded; dispatch fails closed (never `null` secret). */
      readonly decryptError: string | null;
      readonly metadataJsonb: Record<string, unknown>;
    }

    interface ClaimedWorkItem {
      readonly outboxId: string;
      readonly sellerVknId: string | null;
      readonly logoCompanyNr?: string | undefined;
      readonly logoPeriodNr?: string | undefined;
      readonly eDefterLockedUntil?: string | undefined;
      readonly targetSystem: string;
      readonly idempotencyKey: string;
      readonly preClaimStatus: string;
      readonly retryCount: number;
      readonly maxRetries: number;
      readonly enrichedPayload: Record<string, unknown>;
      /** Phase-1 fail-closed verdict: Phase 2 transitions the row straight to DEAD_LETTER with this detail. */
      readonly deadLetterReason?: string | undefined;
      readonly invoiceIdToMarkSent?: string | undefined;
      readonly logoSalesInvoiceId?: string | undefined;
      readonly logoSalesInvoiceLoad?:
        | { ok: true; invoiceId: string; docNumber: string; input: LogoSalesInvoiceInput }
        | { ok: false; error: string }
        | undefined;
      readonly giderPusulasiRefundPayableId?: string | undefined;
      readonly giderPusulasiInvoiceId?: string | undefined;
      readonly giderPusulasiTsContractId?: string | undefined;
      readonly businessDateToMarkLogoPushed?: string | undefined;
    }

    // -------------------------------------------------------------------------
    // PHASE 1: Short TX — Claim batch with SKIP LOCKED -> IN_FLIGHT + locked_at
    // -------------------------------------------------------------------------
    const phase1 = await this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const credRes = await client.query<{
        integration_code: string;
        provider_name: string;
        endpoint_url: string | null;
        environment_mode: string;
        account_or_merchant_id: string | null;
        secret_encrypted: string | null;
        metadata_jsonb: Record<string, unknown> | null;
      }>(
        `SELECT integration_code, provider_name, endpoint_url, environment_mode,
                account_or_merchant_id, secret_encrypted,
                COALESCE(metadata_jsonb, '{}'::jsonb) AS metadata_jsonb
         FROM public.system_integration_credential
         WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );

      const credMap = new Map<string, LoadedCredential>();
      for (const c of credRes.rows) {
        const trimmedUrl = c.endpoint_url?.trim() || null;
        let secretPlaintext: string | null = null;
        let decryptError: string | null = null;
        if (c.secret_encrypted) {
          try {
            // decryptIntegrationSecret rejects any non-`enc:v1:` value (PLAINTEXT_CREDENTIAL_REJECTED, P2-8).
            secretPlaintext = decryptIntegrationSecret(c.secret_encrypted);
          } catch (err) {
            decryptError = err instanceof Error ? err.message : String(err);
            if (!decryptError.startsWith('PLAINTEXT_CREDENTIAL_REJECTED')) {
              decryptError = decryptError.startsWith('CREDENTIAL_DECRYPT_FAILED')
                ? decryptError
                : `CREDENTIAL_DECRYPT_FAILED: ${decryptError}`;
            }
            console.error(
              JSON.stringify({
                level: 'error',
                event: 'integration_credential_load_failed',
                integrationCode: c.integration_code.trim().toUpperCase(),
                error: decryptError.slice(0, 200),
              }),
            );
          }
        }
        credMap.set(c.integration_code.trim().toUpperCase(), {
          integrationCode: c.integration_code.trim().toUpperCase(),
          providerName: c.provider_name,
          endpointUrl: isLiveHttpEndpointUrl(trimmedUrl) ? trimmedUrl : null,
          envMode: c.environment_mode.toUpperCase() === 'PRODUCTION' ? 'PRODUCTION' : 'SANDBOX',
          accountOrMerchantId: c.account_or_merchant_id?.trim() || null,
          secretPlaintext,
          decryptError,
          metadataJsonb: c.metadata_jsonb ?? {},
        });
      }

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

      const targetFilter = options?.targetSystems?.map((s) => s.trim().toUpperCase()).filter(Boolean) ?? [];

      // Wave-19 Sprint 02 (P0-3): INVERTED stale-lease policy. EVERY target whose lease expired while IN_FLIGHT
      // becomes UNCERTAIN_DELIVERY (a human resolves it) unless it is in the explicit RECEIVER_IDEMPOTENT_TARGETS
      // allowlist (empty). No legal / fiscal target is ever re-claimed blindly.
      const staleParams: unknown[] = [tenantUuid, [...RECEIVER_IDEMPOTENT_TARGETS]];
      let staleTargetClause = '';
      if (targetFilter.length > 0) {
        staleParams.push(targetFilter);
        staleTargetClause = `AND UPPER(target_system) = ANY($3::text[])`;
      }
      await client.query(
        `UPDATE public.integration_transactional_outbox
            SET delivery_status = 'UNCERTAIN_DELIVERY',
                locked_at = NULL,
                locked_by = NULL,
                last_error_detail = 'LEASE_EXPIRED_AFTER_POSSIBLE_TRANSMISSION'
          WHERE tenant_id = $1::uuid
            AND delivery_status = 'IN_FLIGHT'
            AND locked_at IS NOT NULL
            AND locked_at < NOW() - INTERVAL '5 minutes'
            AND NOT (UPPER(target_system) = ANY($2::text[]))
            ${staleTargetClause}`,
        staleParams,
      );

      const pollParams: unknown[] = [tenantUuid, limit, [...RECEIVER_IDEMPOTENT_TARGETS]];
      let targetClause = '';
      if (targetFilter.length > 0) {
        pollParams.push(targetFilter);
        targetClause = `AND UPPER(target_system) = ANY($4::text[])`;
      }
      const retryTimeClause = options?.ignoreNextRetryAt ? '' : `AND next_retry_at <= NOW()`;

      const rowsRes = await client.query<{
        outbox_id: string;
        seller_vkn_id: string | null;
        target_system: string;
        idempotency_key: string;
        payload_jsonb: Record<string, unknown>;
        delivery_status: string;
        retry_count: number;
        max_retries: number;
      }>(
        `SELECT outbox_id::text, seller_vkn_id::text, target_system, idempotency_key, payload_jsonb,
                delivery_status, retry_count, COALESCE(max_retries, 5) AS max_retries
         FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid
           AND (
             (delivery_status IN ('PENDING', 'FAILED_RETRY') ${retryTimeClause})
             OR (
               delivery_status = 'IN_FLIGHT'
               AND locked_at IS NOT NULL
               AND locked_at < NOW() - INTERVAL '5 minutes'
               AND UPPER(target_system) = ANY($3::text[])
             )
           )
           ${targetClause}
         ORDER BY created_at ASC
         LIMIT $2
         FOR UPDATE SKIP LOCKED`,
        pollParams,
      );

      if (rowsRes.rows.length === 0) {
        return { credMap, otaChannelEndpointMap, claimedItems: [] as ClaimedWorkItem[] };
      }

      const claimedIds = rowsRes.rows.map((r) => r.outbox_id);
      await client.query(
        `UPDATE public.integration_transactional_outbox
         SET delivery_status = 'IN_FLIGHT',
             locked_at = NOW(),
             locked_by = $3::uuid,
             delivery_attempt_count = delivery_attempt_count + 1
         WHERE tenant_id = $1::uuid
           AND outbox_id = ANY($2::uuid[])`,
        [tenantUuid, claimedIds, claimToken],
      );

      // Wave-19 Sprint 02 (P1-7): NO campus_code / first-block KBS facility fallback exists any more.
      const tenantBizRes = await client.query<{ current_business_date: string | null }>(
        `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS current_business_date
           FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );
      const tenantBusinessDate = tenantBizRes.rows[0]?.current_business_date ?? null;

      // Wave-15 Sprint 02 (O-P0-2, N-P0-1): Load per-VKN Logo company/period routing metadata
      const vknMetaRes = await client.query<{
        vkn_id: string;
        entity_role: string;
        logo_company_nr: number;
        logo_period_nr: number;
        e_defter_locked_until: string | null;
        logo_auxil_code: string | null;
      }>(
        `SELECT vkn_id::text, entity_role, logo_company_nr, logo_period_nr,
                TO_CHAR(e_defter_locked_until, 'YYYY-MM-DD') AS e_defter_locked_until,
                logo_auxil_code
           FROM public.legal_entity_vkn
          WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );
      const vknMetaMap = new Map(vknMetaRes.rows.map((v) => [v.vkn_id, v]));

      const claimedItems: ClaimedWorkItem[] = [];
      for (const row of rowsRes.rows) {
        const sysKey = row.target_system.trim().toUpperCase();
        const enriched: Record<string, unknown> = { ...(row.payload_jsonb ?? {}) };
        const rowVknMeta = row.seller_vkn_id ? vknMetaMap.get(row.seller_vkn_id) : undefined;
        const resolvedLogoCompanyNr =
          rowVknMeta && rowVknMeta.logo_company_nr != null && Number(rowVknMeta.logo_company_nr) > 0
            ? String(rowVknMeta.logo_company_nr).padStart(3, '0')
            : undefined;
        const resolvedLogoPeriodNr =
          rowVknMeta && rowVknMeta.logo_period_nr != null && Number(rowVknMeta.logo_period_nr) > 0
            ? String(rowVknMeta.logo_period_nr).padStart(2, '0')
            : undefined;
        if (sysKey.startsWith('LOGO')) {
          if (row.seller_vkn_id && !enriched['sellerVknId']) {
            enriched['sellerVknId'] = row.seller_vkn_id;
          }
          if (resolvedLogoCompanyNr && !enriched['logoCompanyNr']) {
            enriched['logoCompanyNr'] = resolvedLogoCompanyNr;
          }
          if (resolvedLogoPeriodNr && !enriched['logoPeriodNr']) {
            enriched['logoPeriodNr'] = resolvedLogoPeriodNr;
          }
        }
        let invoiceIdToMarkSent: string | undefined;
        let logoSalesInvoiceId: string | undefined;
        let logoSalesInvoiceLoad:
          | { ok: true; invoiceId: string; docNumber: string; input: LogoSalesInvoiceInput }
          | { ok: false; error: string }
          | undefined;
        let giderPusulasiRefundPayableId: string | undefined;
        let giderPusulasiInvoiceId: string | undefined;
        let giderPusulasiTsContractId: string | undefined;
        let businessDateToMarkLogoPushed: string | undefined;
        let deadLetterReason: string | undefined;

        if (sysKey.startsWith('GMP3')) {
          deadLetterReason = await this.verifyGmp3TahsilatAgainstPgTx(client, tenantUuid, enriched);
        } else if (
          sysKey === 'GIB_EFATURA' ||
          sysKey === 'GIB_EARSIV' ||
          sysKey === 'GIB_UBL_TR' ||
          sysKey === 'GIB_EADISYON' ||
          sysKey.startsWith('GIB')
        ) {
          // Retired per Owner Decision D7 (Logo ERP is the sole legal document issuer).
          // Phase 2 transitions these rows directly to DEAD_LETTER with GIB_DIRECT_ISSUANCE_RETIRED.
        } else if (sysKey === 'LOGO_SALES_INVOICE') {
          const invId =
            typeof enriched['invoiceId'] === 'string'
              ? enriched['invoiceId']
              : typeof enriched['eDocumentInvoiceId'] === 'string'
                ? enriched['eDocumentInvoiceId']
                : typeof enriched['e_document_invoice_id'] === 'string'
                  ? enriched['e_document_invoice_id']
                  : null;
          if (!invId) {
            logoSalesInvoiceLoad = { ok: false, error: 'LOGO_INVOICE_ID_MISSING' };
          } else {
            logoSalesInvoiceLoad = await this.loadInvoiceForLogoTx(client, tenantUuid, invId);
            if (logoSalesInvoiceLoad.ok) {
              logoSalesInvoiceId = logoSalesInvoiceLoad.invoiceId;
            }
          }
        } else if (sysKey === 'LOGO_EADISYON') {
          // Commercial e-Adisyon payload is already stored in payload_jsonb; sent via Logo REST in Phase 2.
        } else if (sysKey === 'LOGO_GIDER_PUSULASI') {
          // Wave-17 Sprint 02 (N-P0-2): Dedicated Gider Pusulası pipeline — bypass hotel
          // folio_ledger_entry GL-line aggregation completely and never mark night_audit_run_log.
          if (typeof enriched['refundPayableId'] === 'string' && INTEGRATION_UUID_RE.test(enriched['refundPayableId'])) {
            giderPusulasiRefundPayableId = enriched['refundPayableId'];
          }
          if (typeof enriched['invoiceId'] === 'string' && INTEGRATION_UUID_RE.test(enriched['invoiceId'])) {
            giderPusulasiInvoiceId = enriched['invoiceId'];
          }
          if (typeof enriched['tsContractId'] === 'string' && INTEGRATION_UUID_RE.test(enriched['tsContractId'])) {
            giderPusulasiTsContractId = enriched['tsContractId'];
          }
        } else if (sysKey.startsWith('LOGO')) {
          const bDate = String(enriched['businessDate'] ?? enriched['businessDateClosed'] ?? '').trim();
          // Wave-19 Sprint 02 (P2-4): explicit voucher date, no period-lock re-dating, auxil from legal_entity_vkn.
          if (!/^\d{4}-\d{2}-\d{2}$/.test(bDate)) {
            deadLetterReason = 'LOGO_VOUCHER_DATE_MISSING: an explicit ISO businessDate / businessDateClosed is required.';
          } else if (tenantBusinessDate && bDate > tenantBusinessDate) {
            deadLetterReason = `LOGO_VOUCHER_DATE_MISSING: voucher date ${bDate} is after the tenant business date ${tenantBusinessDate}.`;
          } else if (rowVknMeta?.e_defter_locked_until && rowVknMeta.e_defter_locked_until >= bDate) {
            deadLetterReason = `LOGO_PERIOD_LOCKED: voucher date ${bDate} is inside the locked e-Defter period (locked until ${rowVknMeta.e_defter_locked_until}).`;
          }
          const configuredAuxil = rowVknMeta?.logo_auxil_code?.trim() ?? '';
          if (!deadLetterReason && !configuredAuxil) {
            deadLetterReason = 'LOGO_AUXIL_CODE_NOT_CONFIGURED: legal_entity_vkn.logo_auxil_code is not configured for this seller VKN.';
          }
          if (configuredAuxil) enriched['auxilCode'] = configuredAuxil;
          const isHoaVoucher =
            String(enriched['voucherType'] ?? '').toUpperCase().startsWith('HOA_') ||
            row.idempotency_key.toUpperCase().startsWith('HOA_') ||
            rowVknMeta?.entity_role === 'HOA' ||
            rowVknMeta?.entity_role === 'TIMESHARE_HOA';
          if (bDate && !isHoaVoucher) businessDateToMarkLogoPushed = bDate;
          if (!Array.isArray(enriched['lines']) || enriched['lines'].length === 0) {
            if (bDate) {
              const isolatedLines: Array<Record<string, unknown>> = [];
              if (isHoaVoucher) {
                // HOA vouchers strictly aggregate HOA GL entries for this HOA entity (never hotel folio)
                const hoaAgg = await client.query<{
                  gl_account_code: string;
                  entry_direction: string;
                  sum_debit_try: string;
                  sum_credit_try: string;
                }>(
                  `SELECT gl_account_code, entry_direction,
                          SUM(debit_amount_try)::text AS sum_debit_try,
                          SUM(credit_amount_try)::text AS sum_credit_try
                   FROM public.hoa_gl_journal_entry
                   WHERE tenant_id = $1::uuid
                     AND business_date = $2::date
                     AND ($3::uuid IS NULL OR seller_vkn_id = $3::uuid)
                   GROUP BY gl_account_code, entry_direction
                   ORDER BY gl_account_code ASC, entry_direction ASC`,
                  [tenantUuid, bDate, row.seller_vkn_id],
                );
                for (const r of hoaAgg.rows) {
                  isolatedLines.push({
                    GL_ACCOUNT: r.gl_account_code,
                    ENTRY_DIRECTION: r.entry_direction,
                    DEBIT: new Decimal(r.sum_debit_try).toFixed(2),
                    CREDIT: new Decimal(r.sum_credit_try).toFixed(2),
                    USALI_SCHEDULE: 'SCH-HOA-GL',
                    DESCRIPTION: `HOA GL ${r.gl_account_code} (${bDate})`,
                  });
                }
              } else {
                // Hotel/Spa folio mahsup strictly aggregates folio_ledger_entry for row.seller_vkn_id only (never merges HOA GL)
                const folioAgg = await client.query<{
                  logo_gl_account_code: string | null;
                  entry_direction: string;
                  usali_schedule_code: string;
                  sum_try: string;
                }>(
                  `SELECT NULLIF(TRIM(logo_gl_account_code), '') AS logo_gl_account_code,
                          entry_direction,
                          COALESCE(NULLIF(TRIM(usali_schedule_code), ''), 'SCH-GENERAL') AS usali_schedule_code,
                          SUM(gross_amount_try)::text AS sum_try
                   FROM public.folio_ledger_entry
                   WHERE tenant_id = $1::uuid
                     AND business_date = $2::date
                     AND trx_code <> 'OPENING_BALANCE_FORWARD'
                     AND ($3::uuid IS NULL OR seller_vkn_id = $3::uuid)
                   GROUP BY 1, 2, 3
                   ORDER BY 1 ASC, 2 ASC`,
                  [tenantUuid, bDate, row.seller_vkn_id],
                );
                for (const r of folioAgg.rows) {
                  if (!r.logo_gl_account_code) {
                    throw new Error(
                      `UNMAPPED_GL_ACCOUNT_CODE: Folio ledger entry on ${bDate} (direction=${r.entry_direction}) has NULL/blank logo_gl_account_code.`,
                    );
                  }
                  isolatedLines.push({
                    GL_ACCOUNT: r.logo_gl_account_code,
                    ENTRY_DIRECTION: r.entry_direction,
                    DEBIT: r.entry_direction === 'D' ? new Decimal(r.sum_try).toFixed(2) : '0.00',
                    CREDIT: r.entry_direction === 'C' ? new Decimal(r.sum_try).toFixed(2) : '0.00',
                    USALI_SCHEDULE: r.usali_schedule_code,
                    DESCRIPTION: `Folio GL ${r.logo_gl_account_code} (${bDate})`,
                  });
                }
              }
              if (isolatedLines.length > 0) {
                enriched['lines'] = isolatedLines;
              }
            }
          }
        }

        claimedItems.push({
          outboxId: row.outbox_id,
          sellerVknId: row.seller_vkn_id,
          logoCompanyNr: resolvedLogoCompanyNr,
          logoPeriodNr: resolvedLogoPeriodNr,
          eDefterLockedUntil: rowVknMeta?.e_defter_locked_until ?? undefined,
          targetSystem: row.target_system,
          idempotencyKey: row.idempotency_key,
          preClaimStatus: row.delivery_status,
          retryCount: row.retry_count,
          maxRetries: row.max_retries,
          enrichedPayload: enriched,
          deadLetterReason,
          invoiceIdToMarkSent,
          logoSalesInvoiceId,
          logoSalesInvoiceLoad,
          giderPusulasiRefundPayableId,
          giderPusulasiInvoiceId,
          giderPusulasiTsContractId,
          businessDateToMarkLogoPushed,
        });
      }

      return { credMap, otaChannelEndpointMap, claimedItems };
    });

    if (phase1.claimedItems.length === 0) {
      return {
        processed: 0,
        ackConfirmed: 0,
        sandboxDispatched: 0,
        pendingExternalTransport: 0,
        failedRetry: 0,
        deadLetter: 0,
        leaseLost: 0,
        deferredByDeadline: 0,
        items: [],
      };
    }

    const resolveCredForTarget = (sysKey: string): LoadedCredential | null => {
      const exact = phase1.credMap.get(sysKey);
      if (exact?.endpointUrl) return exact;
      const prefix = sysKey.split('_')[0] ?? sysKey;
      const byPrefix = phase1.credMap.get(prefix);
      if (byPrefix?.endpointUrl) return byPrefix;
      if (sysKey.startsWith('OTA')) {
        const otaAri = phase1.credMap.get('OTA_ARI');
        if (otaAri?.endpointUrl) return otaAri;
        const otaChan = phase1.credMap.get('OTA_CHANNEL');
        if (otaChan?.endpointUrl) return otaChan;
      }
      for (const [code, val] of phase1.credMap.entries()) {
        if (code.startsWith(`${prefix}_`) && val.endpointUrl) {
          return val;
        }
      }
      return exact ?? byPrefix ?? null;
    };

    interface Phase2Outcome {
      readonly item: ClaimedWorkItem;
      readonly deliveryStatus:
        | 'ACK_CONFIRMED'
        | 'SANDBOX_DISPATCHED'
        | 'PENDING_TRANSPORT'
        | 'FAILED_RETRY'
        | 'DEAD_LETTER'
        | 'UNCERTAIN_DELIVERY';
      readonly transportMode: 'LIVE_HTTP' | 'SANDBOX' | 'PENDING_EXTERNAL_TRANSPORT';
      readonly retryCount: number;
      readonly providerAckRef: string | null;
      readonly logoLogicalRef?: number | undefined;
      readonly giderPusulasiNumber?: string | null | undefined;
      readonly giderPusulasiDocTrackNr?: string | null | undefined;
      readonly errorDetail: string | null;
      readonly payloadText: string | null;
      readonly backoffSeconds: number;
    }

    // -------------------------------------------------------------------------
    // PHASE 2: ZERO DB connections / locks held — Sign, Dispatch, Validate ACKs
    // -------------------------------------------------------------------------
    const phase2Outcomes: Phase2Outcome[] = [];
    const deferredItems: ClaimedWorkItem[] = [];
    for (let idx = 0; idx < phase1.claimedItems.length; idx++) {
      const item = phase1.claimedItems[idx]!;
      if (deadlineAtMs !== undefined && Date.now() + requestTimeoutMs > deadlineAtMs) {
        for (let j = idx; j < phase1.claimedItems.length; j++) {
          deferredItems.push(phase1.claimedItems[j]!);
        }
        break;
      }
      const sysKey = item.targetSystem.trim().toUpperCase();
      if (item.deadLetterReason) {
        // Wave-19 Sprint 02: fail-closed verdict from Phase 1 (GMP3_PAYLOAD_INVALID, LOGO_VOUCHER_DATE_MISSING,
        // LOGO_PERIOD_LOCKED, LOGO_AUXIL_CODE_NOT_CONFIGURED, ...). Nothing is built, signed or sent.
        phase2Outcomes.push({
          item,
          deliveryStatus: 'DEAD_LETTER',
          transportMode: 'PENDING_EXTERNAL_TRANSPORT',
          retryCount: item.retryCount + 1,
          providerAckRef: null,
          errorDetail: item.deadLetterReason.slice(0, 1000),
          payloadText: null,
          backoffSeconds: 0,
        });
        continue;
      }
      // Wave-19 Sprint 02 (P1-7): KBS credentials are resolved per (tenant, target_system, facilityCode) — the
      // credential row whose metadata.facilityCode equals the payload's facility. Never a single shared credential.
      let kbsFacilityCred: LoadedCredential | null = null;
      if (sysKey.startsWith('KBS')) {
        const payloadFacility = String(
          item.enrichedPayload['facilityCode'] ?? item.enrichedPayload['tesisKodu'] ?? '',
        ).trim();
        if (!payloadFacility) {
          phase2Outcomes.push({
            item,
            deliveryStatus: 'DEAD_LETTER',
            transportMode: 'PENDING_EXTERNAL_TRANSPORT',
            retryCount: item.retryCount + 1,
            providerAckRef: null,
            errorDetail: 'KBS_TESIS_KODU_NOT_CONFIGURED: the payload carries no facility (tesis) code.',
            payloadText: null,
            backoffSeconds: 0,
          });
          continue;
        }
        for (const candidate of phase1.credMap.values()) {
          const metaFacility =
            typeof candidate.metadataJsonb['facilityCode'] === 'string'
              ? String(candidate.metadataJsonb['facilityCode']).trim()
              : '';
          if (candidate.integrationCode.startsWith('KBS') && metaFacility === payloadFacility) {
            kbsFacilityCred = candidate;
            break;
          }
        }
        if (!kbsFacilityCred) {
          phase2Outcomes.push({
            item,
            deliveryStatus: 'DEAD_LETTER',
            transportMode: 'PENDING_EXTERNAL_TRANSPORT',
            retryCount: item.retryCount + 1,
            providerAckRef: null,
            errorDetail: `KBS_FACILITY_CREDENTIAL_MISSING:${payloadFacility}`,
            payloadText: null,
            backoffSeconds: 0,
          });
          continue;
        }
      }
      const cred = sysKey.startsWith('KBS') ? kbsFacilityCred : resolveCredForTarget(sysKey);
      if (cred?.decryptError) {
        phase2Outcomes.push({
          item,
          deliveryStatus: 'DEAD_LETTER',
          transportMode: 'PENDING_EXTERNAL_TRANSPORT',
          retryCount: item.retryCount + 1,
          providerAckRef: null,
          errorDetail: cred.decryptError.startsWith('PLAINTEXT_CREDENTIAL_REJECTED')
            ? cred.decryptError.slice(0, 500)
            : `CREDENTIAL_DECRYPT_FAILED:${cred.integrationCode}: ${cred.decryptError.replace(/^CREDENTIAL_DECRYPT_FAILED:\s*/, '')}`.slice(0, 500),
          payloadText: null,
          backoffSeconds: 0,
        });
        continue;
      }
      let endpointUrl = cred?.endpointUrl || envEndpointForTarget(sysKey);
      if (sysKey.startsWith('OTA')) {
        const payloadObj = item.enrichedPayload;
        const payloadEndpointOverride =
          (typeof payloadObj['endpointUrl'] === 'string' && payloadObj['endpointUrl'].trim().length > 0) ||
          (typeof payloadObj['webhookEndpoint'] === 'string' && payloadObj['webhookEndpoint'].trim().length > 0);
        if (payloadEndpointOverride) {
          phase2Outcomes.push({
            item,
            deliveryStatus: 'DEAD_LETTER',
            transportMode: 'PENDING_EXTERNAL_TRANSPORT',
            retryCount: item.retryCount,
            providerAckRef: null,
            errorDetail:
              'OTA_PAYLOAD_ENDPOINT_OVERRIDE_FORBIDDEN: Payload-supplied endpointUrl/webhookEndpoint overrides are forbidden; configure endpoint in system_integration_credential or channel_manager_connection.',
            payloadText: null,
            backoffSeconds: 0,
          });
          continue;
        }
        if (!endpointUrl) {
          const payloadChanId =
            typeof payloadObj['channelId'] === 'string' ? payloadObj['channelId'].toLowerCase() : '';
          const payloadChanCode =
            typeof payloadObj['channelCode'] === 'string'
              ? `code:${payloadObj['channelCode'].trim().toUpperCase()}`
              : '';
          endpointUrl =
            (payloadChanId ? phase1.otaChannelEndpointMap.get(payloadChanId) : undefined) ??
            (payloadChanCode ? phase1.otaChannelEndpointMap.get(payloadChanCode) : undefined) ??
            null;
        }
      }

      const envMode = cred?.envMode ?? (sandboxFlag ? 'SANDBOX' : 'PRODUCTION');
      const isLiveHttpAttempt = Boolean(endpointUrl && !options?.transport);

      // W7-02.4 Step 1: Four GİB targets are retired (D7: Logo is sole legal issuer).
      // Never build, sign, or send anything; transition directly to DEAD_LETTER.
      if (
        sysKey === 'GIB_EFATURA' ||
        sysKey === 'GIB_EARSIV' ||
        sysKey === 'GIB_UBL_TR' ||
        sysKey === 'GIB_EADISYON' ||
        sysKey.startsWith('GIB')
      ) {
        phase2Outcomes.push({
          item,
          deliveryStatus: 'DEAD_LETTER',
          transportMode: 'PENDING_EXTERNAL_TRANSPORT',
          retryCount: item.retryCount + 1,
          providerAckRef: null,
          errorDetail: 'GIB_DIRECT_ISSUANCE_RETIRED',
          payloadText: null,
          backoffSeconds: 0,
        });
        continue;
      }

      // W7-02.4 Step 5: LOGO_SALES_INVOICE dispatches via HttpLogoRestApiClient (query-before-post)
      if (sysKey === 'LOGO_SALES_INVOICE') {
        const loadRes = item.logoSalesInvoiceLoad;
        if (!loadRes || !loadRes.ok) {
          phase2Outcomes.push({
            item,
            deliveryStatus: 'DEAD_LETTER',
            transportMode: 'PENDING_EXTERNAL_TRANSPORT',
            retryCount: item.retryCount + 1,
            providerAckRef: null,
            errorDetail: (loadRes ? loadRes.error : 'LOGO_INVOICE_LOAD_FAILED').slice(0, 1000),
            payloadText: null,
            backoffSeconds: 0,
          });
          continue;
        }

        let builtPayload: Record<string, unknown>;
        try {
          builtPayload = buildLogoSalesInvoicePayload(loadRes.input);
        } catch (buildErr) {
          const errMsg = buildErr instanceof Error ? buildErr.message : String(buildErr);
          phase2Outcomes.push({
            item,
            deliveryStatus: 'DEAD_LETTER',
            transportMode: 'PENDING_EXTERNAL_TRANSPORT',
            retryCount: item.retryCount + 1,
            providerAckRef: null,
            errorDetail: errMsg.slice(0, 1000),
            payloadText: null,
            backoffSeconds: 0,
          });
          continue;
        }
        const payloadText = JSON.stringify(builtPayload);

        const envLogoBaseUrl = envEndpointForTarget('LOGO_SALES_INVOICE');
        const dbLogoBaseUrl = cred?.endpointUrl || null;
        const usingEnvEndpoint = Boolean(envLogoBaseUrl);
        const logoBaseUrl = envLogoBaseUrl || dbLogoBaseUrl || null;
        if (!logoBaseUrl && !options?.logoClientFactory) {
          phase2Outcomes.push({
            item,
            deliveryStatus: 'PENDING_TRANSPORT',
            transportMode: 'PENDING_EXTERNAL_TRANSPORT',
            retryCount: item.retryCount,
            providerAckRef: null,
            errorDetail: 'No live PANOPTES_LOGO_REST_URL configured for LOGO_SALES_INVOICE; payload staged.',
            payloadText,
            backoffSeconds: 0,
          });
          continue;
        }

        // Wave-17 Sprint 02 (O-P1-2): Strict fail-closed per-VKN firmNr/periodNr from legal_entity_vkn
        // (zero PANOPTESH_LOGO_FIRM_NR / PANOPTESH_LOGO_PERIOD_NR / credFirmNr cross-VKN fallback).
        const salesFirmNr = item.logoCompanyNr?.trim() || '';
        const salesPeriodNr = item.logoPeriodNr?.trim() || '';
        if (!salesFirmNr) {
          phase2Outcomes.push({
            item,
            deliveryStatus: 'DEAD_LETTER',
            transportMode: 'LIVE_HTTP',
            retryCount: item.retryCount + 1,
            providerAckRef: null,
            errorDetail: `LOGO_FIRM_NR_NOT_CONFIGURED: legal_entity_vkn.logo_company_nr is not configured for seller_vkn_id=${item.sellerVknId ?? 'NULL'}.`,
            payloadText,
            backoffSeconds: 0,
          });
          continue;
        }
        if (!salesPeriodNr) {
          phase2Outcomes.push({
            item,
            deliveryStatus: 'DEAD_LETTER',
            transportMode: 'LIVE_HTTP',
            retryCount: item.retryCount + 1,
            providerAckRef: null,
            errorDetail: `LOGO_PERIOD_NR_NOT_CONFIGURED: legal_entity_vkn.logo_period_nr is not configured for seller_vkn_id=${item.sellerVknId ?? 'NULL'}.`,
            payloadText,
            backoffSeconds: 0,
          });
          continue;
        }

        try {
          if (logoBaseUrl && !options?.logoClientFactory) {
            await assertSafeOutboundHttpUrlWithDnsAsync(logoBaseUrl);
          }
          // Wave-17 Sprint 01 (O-P0-2) + Sprint 02 (O-P1-2, N-P1-2): Strictly bind Logo credentials to their
          // endpoint source, enforce per-VKN firmNr/periodNr, and apply requestTimeoutMs via AbortSignal.timeout.
          const cfg: HttpLogoRestApiClientConfig = {
            baseUrl: logoBaseUrl ?? 'https://logo-injected.invalid',
            username: usingEnvEndpoint
              ? (process.env['PANOPTESH_LOGO_USERNAME'] ?? '')
              : (cred?.accountOrMerchantId ?? ''),
            password: usingEnvEndpoint
              ? (process.env['PANOPTESH_LOGO_PASSWORD'] ?? '')
              : (cred?.secretPlaintext ?? ''),
            disableEnvCredentialFallback: !usingEnvEndpoint,
            firmNr: salesFirmNr,
            periodNr: salesPeriodNr,
            timeoutMs: requestTimeoutMs,
            ...(!options?.logoClientFactory
              ? {
                  fetchImpl: (input: string | URL | Request, init?: RequestInit) =>
                    safePinnedOutboundFetchAsync(String(input), init),
                }
              : {}),
          };
          const logoClient = options?.logoClientFactory
            ? options.logoClientFactory(cfg)
            : new HttpLogoRestApiClient(cfg);

          const existing = logoClient.getSalesInvoiceByDocNumber
            ? await logoClient.getSalesInvoiceByDocNumber(loadRes.docNumber)
            : logoClient.queryByDocTrackNr
              ? await logoClient.queryByDocTrackNr(loadRes.docNumber, 'salesInvoices')
              : await logoClient.getVoucherByDocNumber(loadRes.docNumber);

          if (existing && existing.logicalRef > 0) {
            phase2Outcomes.push({
              item,
              deliveryStatus: 'ACK_CONFIRMED',
              transportMode: 'LIVE_HTTP',
              retryCount: item.retryCount,
              providerAckRef: String(existing.logicalRef),
              logoLogicalRef: existing.logicalRef,
              errorDetail: null,
              payloadText,
              backoffSeconds: 0,
            });
            continue;
          }

          const created = await logoClient.postVoucher('/api/v1/salesInvoices', builtPayload);
          phase2Outcomes.push({
            item,
            deliveryStatus: 'ACK_CONFIRMED',
            transportMode: 'LIVE_HTTP',
            retryCount: item.retryCount,
            providerAckRef: String(created.logicalRef),
            logoLogicalRef: created.logicalRef,
            errorDetail: null,
            payloadText,
            backoffSeconds: 0,
          });
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err);
          const nextRetryCount = item.retryCount + 1;
          const nonRetryable = errMsg.startsWith('LOGO_FIRM_NR_NOT_CONFIGURED');
          const isDeadLetter = nonRetryable || nextRetryCount >= item.maxRetries;
          phase2Outcomes.push({
            item,
            deliveryStatus: isDeadLetter ? 'DEAD_LETTER' : 'FAILED_RETRY',
            transportMode: 'LIVE_HTTP',
            retryCount: nextRetryCount,
            providerAckRef: null,
            errorDetail: errMsg.slice(0, 1000),
            payloadText,
            backoffSeconds: Math.min(3600, 30 * Math.pow(2, nextRetryCount)),
          });
        }
        continue;
      }

      // W7-02.4 Step 7: LOGO_EADISYON dispatches via HttpLogoRestApiClient when PANOPTESH_LOGO_EADISYON_PATH is set
      if (sysKey === 'LOGO_EADISYON') {
        const eAdisyonPath = process.env['PANOPTESH_LOGO_EADISYON_PATH']?.trim() || '';
        const rawPayload = item.enrichedPayload;
        const checkId = String(rawPayload['checkId'] ?? item.idempotencyKey);
        const businessDate = String(rawPayload['businessDate'] ?? '');
        const tableNumber =
          typeof rawPayload['tableNumber'] === 'string' && rawPayload['tableNumber'].trim()
            ? rawPayload['tableNumber'].trim()
            : null;
        const rawLines = Array.isArray(rawPayload['lines'])
          ? (rawPayload['lines'] as Array<Record<string, unknown>>)
          : [];
        const docHashHex = crypto.createHash('sha256').update(checkId).digest('hex');
        const docNumber = normalizePanopteshDocNumber(docHashHex);

        let builtPayload: Record<string, unknown>;
        try {
          const adisyonInput: LogoEAdisyonInput = {
            docNumber,
            checkId,
            businessDate,
            tableNumber,
            lines: rawLines.map((ln) => ({
              itemName: String(ln['itemName'] ?? ''),
              quantity: Number(ln['quantity']),
              unitPriceTry: ln['unitPriceTry'] as string | number,
              kdvRatePct: ln['kdvRatePct'] as string | number,
              netAmountTry: ln['netAmountTry'] as string | number,
              kdvAmountTry: ln['kdvAmountTry'] as string | number,
            })),
          };
          builtPayload = buildLogoEAdisyonPayload(adisyonInput);
        } catch (buildErr) {
          const errMsg = buildErr instanceof Error ? buildErr.message : String(buildErr);
          phase2Outcomes.push({
            item,
            deliveryStatus: 'DEAD_LETTER',
            transportMode: 'PENDING_EXTERNAL_TRANSPORT',
            retryCount: item.retryCount + 1,
            providerAckRef: null,
            errorDetail: errMsg.slice(0, 1000),
            payloadText: null,
            backoffSeconds: 0,
          });
          continue;
        }
        const payloadText = JSON.stringify(builtPayload);

        const envLogoBaseUrl = envEndpointForTarget('LOGO_EADISYON');
        const dbLogoBaseUrl = cred?.endpointUrl || null;
        const usingEnvEndpoint = Boolean(envLogoBaseUrl);
        const logoBaseUrl = envLogoBaseUrl || dbLogoBaseUrl || null;
        if (!eAdisyonPath || (!logoBaseUrl && !options?.logoClientFactory)) {
          phase2Outcomes.push({
            item,
            deliveryStatus: 'PENDING_TRANSPORT',
            transportMode: 'PENDING_EXTERNAL_TRANSPORT',
            retryCount: item.retryCount,
            providerAckRef: null,
            errorDetail: !eAdisyonPath
              ? 'PANOPTESH_LOGO_EADISYON_PATH not configured; LOGO_EADISYON payload staged.'
              : 'No live PANOPTES_LOGO_REST_URL configured for LOGO_EADISYON; payload staged.',
            payloadText,
            backoffSeconds: 0,
          });
          continue;
        }

        // Wave-17 Sprint 02 (O-P1-2): Strict fail-closed per-VKN firmNr/periodNr from legal_entity_vkn
        // (zero PANOPTESH_LOGO_FIRM_NR / PANOPTESH_LOGO_PERIOD_NR / credFirmNr cross-VKN fallback).
        const eAdisyonFirmNr = item.logoCompanyNr?.trim() || '';
        const eAdisyonPeriodNr = item.logoPeriodNr?.trim() || '';
        if (!eAdisyonFirmNr) {
          phase2Outcomes.push({
            item,
            deliveryStatus: 'DEAD_LETTER',
            transportMode: 'LIVE_HTTP',
            retryCount: item.retryCount + 1,
            providerAckRef: null,
            errorDetail: `LOGO_FIRM_NR_NOT_CONFIGURED: legal_entity_vkn.logo_company_nr is not configured for seller_vkn_id=${item.sellerVknId ?? 'NULL'}.`,
            payloadText,
            backoffSeconds: 0,
          });
          continue;
        }
        if (!eAdisyonPeriodNr) {
          phase2Outcomes.push({
            item,
            deliveryStatus: 'DEAD_LETTER',
            transportMode: 'LIVE_HTTP',
            retryCount: item.retryCount + 1,
            providerAckRef: null,
            errorDetail: `LOGO_PERIOD_NR_NOT_CONFIGURED: legal_entity_vkn.logo_period_nr is not configured for seller_vkn_id=${item.sellerVknId ?? 'NULL'}.`,
            payloadText,
            backoffSeconds: 0,
          });
          continue;
        }

        try {
          if (logoBaseUrl && !options?.logoClientFactory) {
            await assertSafeOutboundHttpUrlWithDnsAsync(logoBaseUrl);
          }
          const cfg: HttpLogoRestApiClientConfig = {
            baseUrl: logoBaseUrl ?? 'https://logo-injected.invalid',
            username: usingEnvEndpoint
              ? (process.env['PANOPTESH_LOGO_USERNAME'] ?? '')
              : (cred?.accountOrMerchantId ?? ''),
            password: usingEnvEndpoint
              ? (process.env['PANOPTESH_LOGO_PASSWORD'] ?? '')
              : (cred?.secretPlaintext ?? ''),
            disableEnvCredentialFallback: !usingEnvEndpoint,
            firmNr: eAdisyonFirmNr,
            periodNr: eAdisyonPeriodNr,
            timeoutMs: requestTimeoutMs,
            ...(!options?.logoClientFactory
              ? {
                  fetchImpl: (input: string | URL | Request, init?: RequestInit) =>
                    safePinnedOutboundFetchAsync(String(input), init),
                }
              : {}),
          };
          const logoClient = options?.logoClientFactory
            ? options.logoClientFactory(cfg)
            : new HttpLogoRestApiClient(cfg);

          const existing = logoClient.queryByDocTrackNr
            ? await logoClient.queryByDocTrackNr(docNumber, 'salesInvoices')
            : logoClient.getSalesInvoiceByDocNumber
              ? await logoClient.getSalesInvoiceByDocNumber(docNumber)
              : await logoClient.getVoucherByDocNumber(docNumber);

          if (existing && existing.logicalRef > 0) {
            phase2Outcomes.push({
              item,
              deliveryStatus: 'ACK_CONFIRMED',
              transportMode: 'LIVE_HTTP',
              retryCount: item.retryCount,
              providerAckRef: String(existing.logicalRef),
              logoLogicalRef: existing.logicalRef,
              errorDetail: null,
              payloadText,
              backoffSeconds: 0,
            });
            continue;
          }

          const created = await logoClient.postVoucher(eAdisyonPath, builtPayload);
          phase2Outcomes.push({
            item,
            deliveryStatus: 'ACK_CONFIRMED',
            transportMode: 'LIVE_HTTP',
            retryCount: item.retryCount,
            providerAckRef: String(created.logicalRef),
            logoLogicalRef: created.logicalRef,
            errorDetail: null,
            payloadText,
            backoffSeconds: 0,
          });
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err);
          const nextRetryCount = item.retryCount + 1;
          const nonRetryable = errMsg.startsWith('LOGO_FIRM_NR_NOT_CONFIGURED');
          const isDeadLetter = nonRetryable || nextRetryCount >= item.maxRetries;
          phase2Outcomes.push({
            item,
            deliveryStatus: isDeadLetter ? 'DEAD_LETTER' : 'FAILED_RETRY',
            transportMode: 'LIVE_HTTP',
            retryCount: nextRetryCount,
            providerAckRef: null,
            errorDetail: errMsg.slice(0, 1000),
            payloadText,
            backoffSeconds: Math.min(3600, 30 * Math.pow(2, nextRetryCount)),
          });
        }
        continue;
      }

      // Wave-17 Sprint 02 (N-P0-2, O-P1-2, N-P1-2): Dedicated OAuth2 LOGO_GIDER_PUSULASI pipeline
      // Dispatches to Logo REST /api/v1/purchaseInvoices (TYPE: 4) with strict per-VKN firmNr/periodNr,
      // DOC_TRACK_NR query-before-post, AbortSignal.timeout(requestTimeoutMs), and UNCERTAIN_DELIVERY on timeout.
      if (sysKey === 'LOGO_GIDER_PUSULASI') {
        const rawPayload = item.enrichedPayload;
        const rawDocTrack =
          (typeof rawPayload['DOC_TRACK_NR'] === 'string' && rawPayload['DOC_TRACK_NR'].trim()) ||
          (typeof rawPayload['docTrackNr'] === 'string' && rawPayload['docTrackNr'].trim()) ||
          `GPTRK-${crypto.createHash('sha256').update(item.idempotencyKey).digest('hex').slice(0, 20).toUpperCase()}`;
        const rawBusinessDate = String(
          rawPayload['businessDate'] ??
            rawPayload['issueDateIso'] ??
            new Date().toISOString().slice(0, 10),
        ).slice(0, 10);
        const rawDocType = String(
          rawPayload['documentType'] ?? rawPayload['eventType'] ?? 'GIDER_PUSULASI',
        );
        const grossAmountTry =
          rawPayload['grossRefundBaseTry'] ??
          rawPayload['grossRentalShareTry'] ??
          rawPayload['grossAmountTry'] ??
          rawPayload['netRefundPayableTry'] ??
          rawPayload['netAfterTaxTry'];
        const withholdingTaxTry =
          rawPayload['withholdingTaxTry'] ??
          rawPayload['stopajWithholding20PctTry'] ??
          '0.00';
        const netPayableTry =
          rawPayload['netRefundPayableTry'] ??
          rawPayload['netAfterTaxTry'] ??
          rawPayload['netPayableTry'] ??
          grossAmountTry;

        const gpInput: LogoGiderPusulasiInput = {
          docTrackNr: rawDocTrack,
          businessDate: rawBusinessDate,
          documentType: rawDocType,
          ...(typeof rawPayload['statutoryBasis'] === 'string'
            ? { statutoryBasis: rawPayload['statutoryBasis'] }
            : {}),
          ...(typeof rawPayload['muhtasarCode'] === 'string'
            ? { muhtasarCode: rawPayload['muhtasarCode'] }
            : {}),
          ...(typeof rawPayload['contractNo'] === 'string' || typeof rawPayload['contractNumber'] === 'string'
            ? { contractNumber: String(rawPayload['contractNo'] ?? rawPayload['contractNumber']) }
            : {}),
          ...(typeof rawPayload['recipientArpCode'] === 'string'
            ? { recipientArpCode: rawPayload['recipientArpCode'] }
            : {}),
          ...(typeof rawPayload['recipientTitle'] === 'string'
            ? { recipientTitle: rawPayload['recipientTitle'] }
            : {}),
          ...(typeof rawPayload['recipientTaxOrTckn'] === 'string'
            ? { recipientTaxOrTckn: rawPayload['recipientTaxOrTckn'] }
            : {}),
          grossAmountTry: grossAmountTry as string | number,
          withholdingTaxTry: withholdingTaxTry as string | number,
          netPayableTry: netPayableTry as string | number,
          ...(typeof rawPayload['description'] === 'string'
            ? { description: rawPayload['description'] }
            : {}),
        };

        let builtPayload: Record<string, unknown>;
        try {
          builtPayload = buildLogoGiderPusulasiPayload(gpInput);
        } catch (buildErr) {
          const errMsg = buildErr instanceof Error ? buildErr.message : String(buildErr);
          phase2Outcomes.push({
            item,
            deliveryStatus: 'DEAD_LETTER',
            transportMode: 'PENDING_EXTERNAL_TRANSPORT',
            retryCount: item.retryCount + 1,
            providerAckRef: null,
            errorDetail: errMsg.slice(0, 1000),
            payloadText: null,
            backoffSeconds: 0,
          });
          continue;
        }
        const payloadText = JSON.stringify(builtPayload);

        const envLogoBaseUrl = envEndpointForTarget('LOGO_GIDER_PUSULASI');
        const dbLogoBaseUrl = cred?.endpointUrl || null;
        const usingEnvEndpoint = Boolean(envLogoBaseUrl);
        const logoBaseUrl = envLogoBaseUrl || dbLogoBaseUrl || null;
        if (!logoBaseUrl && !options?.logoClientFactory) {
          phase2Outcomes.push({
            item,
            deliveryStatus: 'PENDING_TRANSPORT',
            transportMode: 'PENDING_EXTERNAL_TRANSPORT',
            retryCount: item.retryCount,
            providerAckRef: null,
            errorDetail: 'No live PANOPTES_LOGO_REST_URL configured for LOGO_GIDER_PUSULASI; payload staged.',
            payloadText,
            backoffSeconds: 0,
          });
          continue;
        }

        const gpFirmNr = item.logoCompanyNr?.trim() || '';
        const gpPeriodNr = item.logoPeriodNr?.trim() || '';
        if (!gpFirmNr) {
          phase2Outcomes.push({
            item,
            deliveryStatus: 'DEAD_LETTER',
            transportMode: 'LIVE_HTTP',
            retryCount: item.retryCount + 1,
            providerAckRef: null,
            errorDetail: `LOGO_FIRM_NR_NOT_CONFIGURED: legal_entity_vkn.logo_company_nr is not configured for seller_vkn_id=${item.sellerVknId ?? 'NULL'}.`,
            payloadText,
            backoffSeconds: 0,
          });
          continue;
        }
        if (!gpPeriodNr) {
          phase2Outcomes.push({
            item,
            deliveryStatus: 'DEAD_LETTER',
            transportMode: 'LIVE_HTTP',
            retryCount: item.retryCount + 1,
            providerAckRef: null,
            errorDetail: `LOGO_PERIOD_NR_NOT_CONFIGURED: legal_entity_vkn.logo_period_nr is not configured for seller_vkn_id=${item.sellerVknId ?? 'NULL'}.`,
            payloadText,
            backoffSeconds: 0,
          });
          continue;
        }

        try {
          if (logoBaseUrl && !options?.logoClientFactory) {
            await assertSafeOutboundHttpUrlWithDnsAsync(logoBaseUrl);
          }
          const cfg: HttpLogoRestApiClientConfig = {
            baseUrl: logoBaseUrl ?? 'https://logo-injected.invalid',
            username: usingEnvEndpoint
              ? (process.env['PANOPTESH_LOGO_USERNAME'] ?? '')
              : (cred?.accountOrMerchantId ?? ''),
            password: usingEnvEndpoint
              ? (process.env['PANOPTESH_LOGO_PASSWORD'] ?? '')
              : (cred?.secretPlaintext ?? ''),
            disableEnvCredentialFallback: !usingEnvEndpoint,
            firmNr: gpFirmNr,
            periodNr: gpPeriodNr,
            timeoutMs: requestTimeoutMs,
            ...(!options?.logoClientFactory
              ? {
                  fetchImpl: (input: string | URL | Request, init?: RequestInit) =>
                    safePinnedOutboundFetchAsync(String(input), init),
                }
              : {}),
          };
          const logoClient = options?.logoClientFactory
            ? options.logoClientFactory(cfg)
            : new HttpLogoRestApiClient(cfg);

          const gpResult = await pushGiderPusulasiVoucher(gpInput, logoClient);
          if (gpResult.status === 'ACK_CREATED' || gpResult.status === 'ACK_LOGICALREF_LINKED') {
            phase2Outcomes.push({
              item,
              deliveryStatus: 'ACK_CONFIRMED',
              transportMode: 'LIVE_HTTP',
              retryCount: item.retryCount,
              providerAckRef: String(gpResult.logicalRef ?? gpResult.docTrackNr),
              logoLogicalRef: gpResult.logicalRef,
              giderPusulasiNumber: gpResult.giderPusulasiNumber ?? null,
              giderPusulasiDocTrackNr: gpResult.docTrackNr,
              errorDetail: null,
              payloadText,
              backoffSeconds: 0,
            });
          } else if (gpResult.status === 'FAILED_TIMEOUT_504' || gpResult.status === 'UNCERTAIN') {
            phase2Outcomes.push({
              item,
              deliveryStatus: 'UNCERTAIN_DELIVERY',
              transportMode: 'LIVE_HTTP',
              retryCount: item.retryCount + 1,
              providerAckRef: null,
              errorDetail: gpResult.message.slice(0, 1000),
              payloadText,
              backoffSeconds: Math.min(3600, 30 * Math.pow(2, item.retryCount + 1)),
            });
          } else {
            const nextRetryCount = item.retryCount + 1;
            const isDeadLetter = nextRetryCount >= item.maxRetries;
            phase2Outcomes.push({
              item,
              deliveryStatus: isDeadLetter ? 'DEAD_LETTER' : 'FAILED_RETRY',
              transportMode: 'LIVE_HTTP',
              retryCount: nextRetryCount,
              providerAckRef: null,
              errorDetail: gpResult.message.slice(0, 1000),
              payloadText,
              backoffSeconds: Math.min(3600, 30 * Math.pow(2, nextRetryCount)),
            });
          }
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err);
          const nextRetryCount = item.retryCount + 1;
          if (isLogoUncertainTimeoutError(err)) {
            phase2Outcomes.push({
              item,
              deliveryStatus: 'UNCERTAIN_DELIVERY',
              transportMode: 'LIVE_HTTP',
              retryCount: nextRetryCount,
              providerAckRef: null,
              errorDetail: `LOGO_GIDER_PUSULASI_TIMEOUT: ${errMsg}`.slice(0, 1000),
              payloadText,
              backoffSeconds: Math.min(3600, 30 * Math.pow(2, nextRetryCount)),
            });
          } else {
            const nonRetryable =
              errMsg.startsWith('LOGO_FIRM_NR_NOT_CONFIGURED') ||
              errMsg.startsWith('LOGO_PERIOD_NR_NOT_CONFIGURED');
            const isDeadLetter = nonRetryable || nextRetryCount >= item.maxRetries;
            phase2Outcomes.push({
              item,
              deliveryStatus: isDeadLetter ? 'DEAD_LETTER' : 'FAILED_RETRY',
              transportMode: 'LIVE_HTTP',
              retryCount: nextRetryCount,
              providerAckRef: null,
              errorDetail: errMsg.slice(0, 1000),
              payloadText,
              backoffSeconds: Math.min(3600, 30 * Math.pow(2, nextRetryCount)),
            });
          }
        }
        continue;
      }

      // Wave-16 Sprint 01 (O-P0-1, O-P2-3): Dispatch LOGO_REST / LOGO_REST_GL mahsup vouchers
      // exclusively via HttpLogoRestApiClient + pushGlMahsupVoucher (OAuth2, per-VKN firmNr/periodNr,
      // query-before-post on DOC_TRACK_NR, UNCERTAIN_DELIVERY on timeout — never generic HTTP Basic).
      if (sysKey === 'LOGO_REST' || sysKey === 'LOGO_REST_GL') {
        const rawPayload = item.enrichedPayload;
        const rawLines = Array.isArray(rawPayload['lines'])
          ? (rawPayload['lines'] as Array<Record<string, unknown>>)
          : [];
        if (rawLines.length === 0) {
          phase2Outcomes.push({
            item,
            deliveryStatus: 'DEAD_LETTER',
            transportMode: 'PENDING_EXTERNAL_TRANSPORT',
            retryCount: item.retryCount + 1,
            providerAckRef: null,
            errorDetail:
              'LOGO_EMPTY_GL_LINES: Refusing to dispatch Logo REST mahsup voucher with empty TRANSACTIONS: [].',
            payloadText: null,
            backoffSeconds: 0,
          });
          continue;
        }

        // Wave-19 Sprint 02 (P2-4): Phase 1 already dead-lettered a missing date / locked period / missing auxil;
        // these asserts keep the invariant local (never `new Date()`, never a hard-coded VUK literal).
        const voucherDateRaw = rawPayload['businessDate'] ?? rawPayload['businessDateClosed'];
        if (typeof voucherDateRaw !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(voucherDateRaw.trim())) {
          throw new Error('LOGO_VOUCHER_DATE_MISSING: an explicit businessDate / businessDateClosed is required.');
        }
        const voucherDateStr = voucherDateRaw.trim().slice(0, 10);
        if (typeof rawPayload['auxilCode'] !== 'string' || rawPayload['auxilCode'].trim().length === 0) {
          throw new Error('LOGO_AUXIL_CODE_NOT_CONFIGURED: legal_entity_vkn.logo_auxil_code is required.');
        }
        const auxilCode = sanitizeLogoAuxilCode(rawPayload['auxilCode']);
        const departmentCode =
          typeof rawPayload['departmentCode'] === 'string' && rawPayload['departmentCode'].trim().length > 0
            ? rawPayload['departmentCode'].trim()
            : 'GENEL';
        const journalDescription = String(
          rawPayload['notes'] ?? `Panoptes Night Audit / GL Sync ${item.idempotencyKey}`,
        );

        let sumDebit = new Decimal('0');
        let sumCredit = new Decimal('0');
        const glLines: LogoGlTransactionLine[] = [];
        let lineParseError: string | null = null;
        for (const ln of rawLines) {
          const accountCode = String(
            ln['GL_ACCOUNT'] ?? ln['glAccountCode'] ?? ln['GL_CODE'] ?? ln['accountCode'] ?? '',
          ).trim();
          const dDec = new Decimal(String(ln['DEBIT'] ?? ln['debitTry'] ?? '0')).toDecimalPlaces(
            2,
            Decimal.ROUND_HALF_EVEN,
          );
          const cDec = new Decimal(String(ln['CREDIT'] ?? ln['creditTry'] ?? '0')).toDecimalPlaces(
            2,
            Decimal.ROUND_HALF_EVEN,
          );
          if (!accountCode || (dDec.lte(0) && cDec.lte(0)) || (dDec.gt(0) && cDec.gt(0))) {
            lineParseError = `LOGO_INVALID_GL_LINE: invalid accountCode='${accountCode}' debit=${dDec.toFixed(2)} credit=${cDec.toFixed(2)}`;
            break;
          }
          sumDebit = sumDebit.plus(dDec);
          sumCredit = sumCredit.plus(cDec);
          const isDebit = dDec.gt(0);
          glLines.push({
            accountCode,
            sign: isDebit ? 0 : 1,
            lineMoney: Money.from((isDebit ? dDec : cDec).toFixed(2), 'TRY'),
            lineDescription: String(
              ln['DESCRIPTION'] ?? ln['description'] ?? `GL ${accountCode} (${voucherDateStr})`,
            ).trim(),
          });
        }

        const debitRounded = sumDebit.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
        const creditRounded = sumCredit.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
        if (lineParseError || !debitRounded.equals(creditRounded) || debitRounded.lte(0)) {
          phase2Outcomes.push({
            item,
            deliveryStatus: 'DEAD_LETTER',
            transportMode: 'PENDING_EXTERNAL_TRANSPORT',
            retryCount: item.retryCount + 1,
            providerAckRef: null,
            errorDetail:
              lineParseError ??
              `LOGO_UNBALANCED_GL_VOUCHER: Debit (${debitRounded.toFixed(2)}) and Credit (${creditRounded.toFixed(2)}) must balance and exceed zero.`,
            payloadText: null,
            backoffSeconds: 0,
          });
          continue;
        }

        const previewDocNumber = normalizePanopteshDocNumber(item.idempotencyKey);
        const previewPayloadText = JSON.stringify({
          TYPE: 1,
          NUMBER: previewDocNumber.slice(0, 16),
          DATE: voucherDateStr,
          DOC_DATE: voucherDateStr,
          DOC_NUMBER: previewDocNumber,
          DOC_TRACK_NR: previewDocNumber,
          AUXIL_CODE: auxilCode,
          NOTES1: journalDescription,
          DEPARTMENT: departmentCode,
          TRANSACTIONS: {
            items: glLines.map((l) => ({
              GL_CODE: l.accountCode,
              SIGN: l.sign,
              DEBIT: l.sign === 0 ? l.lineMoney.amount.toFixed(2) : '0.00',
              CREDIT: l.sign === 1 ? l.lineMoney.amount.toFixed(2) : '0.00',
              DESCRIPTION: l.lineDescription,
            })),
          },
        });

        const envLogoBaseUrl = envEndpointForTarget(item.targetSystem);
        const dbLogoBaseUrl = cred?.endpointUrl || null;
        const usingEnvEndpoint = Boolean(envLogoBaseUrl);
        const logoBaseUrl = envLogoBaseUrl || dbLogoBaseUrl || null;
        if (!logoBaseUrl && !options?.logoClientFactory) {
          if (sandboxFlag) {
            const sandboxAck = `SANDBOX-${sysKey.slice(0, 8)}-${item.outboxId.slice(0, 8).toUpperCase()}`;
            phase2Outcomes.push({
              item,
              deliveryStatus: 'SANDBOX_DISPATCHED',
              transportMode: 'SANDBOX',
              retryCount: item.retryCount,
              providerAckRef: sandboxAck,
              errorDetail: null,
              payloadText: previewPayloadText,
              backoffSeconds: 0,
            });
            continue;
          }
          phase2Outcomes.push({
            item,
            deliveryStatus: 'PENDING_TRANSPORT',
            transportMode: 'PENDING_EXTERNAL_TRANSPORT',
            retryCount: item.retryCount,
            providerAckRef: null,
            errorDetail: `No live PANOPTES_LOGO_REST_URL configured for ${item.targetSystem}; mahsup payload staged.`,
            payloadText: previewPayloadText,
            backoffSeconds: 0,
          });
          continue;
        }

        // Resolve per-VKN firmNr / periodNr strictly from legal_entity_vkn (fail closed if unconfigured; zero '001' fallback)
        const firmNr = item.logoCompanyNr?.trim() || '';
        const periodNr = item.logoPeriodNr?.trim() || '';
        if (!firmNr) {
          phase2Outcomes.push({
            item,
            deliveryStatus: 'DEAD_LETTER',
            transportMode: 'LIVE_HTTP',
            retryCount: item.retryCount + 1,
            providerAckRef: null,
            errorDetail: `LOGO_FIRM_NR_NOT_CONFIGURED: legal_entity_vkn.logo_company_nr is not configured for seller_vkn_id=${item.sellerVknId ?? 'NULL'}.`,
            payloadText: previewPayloadText,
            backoffSeconds: 0,
          });
          continue;
        }
        if (!periodNr) {
          phase2Outcomes.push({
            item,
            deliveryStatus: 'DEAD_LETTER',
            transportMode: 'LIVE_HTTP',
            retryCount: item.retryCount + 1,
            providerAckRef: null,
            errorDetail: `LOGO_PERIOD_NR_NOT_CONFIGURED: legal_entity_vkn.logo_period_nr is not configured for seller_vkn_id=${item.sellerVknId ?? 'NULL'}.`,
            payloadText: previewPayloadText,
            backoffSeconds: 0,
          });
          continue;
        }

        try {
          if (logoBaseUrl && !options?.logoClientFactory) {
            await assertSafeOutboundHttpUrlWithDnsAsync(logoBaseUrl);
          }
          const cfg: HttpLogoRestApiClientConfig = {
            baseUrl: logoBaseUrl ?? 'https://logo-injected.invalid',
            username: usingEnvEndpoint
              ? (process.env['PANOPTESH_LOGO_USERNAME'] ?? '')
              : (cred?.accountOrMerchantId ?? ''),
            password: usingEnvEndpoint
              ? (process.env['PANOPTESH_LOGO_PASSWORD'] ?? '')
              : (cred?.secretPlaintext ?? ''),
            disableEnvCredentialFallback: !usingEnvEndpoint,
            firmNr,
            periodNr,
            timeoutMs: requestTimeoutMs,
            ...(!options?.logoClientFactory
              ? {
                  fetchImpl: (input: string | URL | Request, init?: RequestInit) =>
                    safePinnedOutboundFetchAsync(String(input), init),
                }
              : {}),
          };
          const logoClient = options?.logoClientFactory
            ? options.logoClientFactory(cfg)
            : new HttpLogoRestApiClient(cfg);

          const voucherDate = new Date(`${voucherDateStr}T00:00:00.000Z`);
          const companyLockedUntilDate = item.eDefterLockedUntil
            ? new Date(`${item.eDefterLockedUntil}T00:00:00.000Z`)
            : undefined;

          const pushResult = await pushGlMahsupVoucher(
            {
              panopteshExtRefUid: item.idempotencyKey,
              voucherDate,
              journalDescription,
              departmentCode,
              auxilCode,
              companyLockedUntilDate,
              lines: glLines,
            },
            logoClient,
          );

          const finalPayloadText = pushResult.payload
            ? JSON.stringify(pushResult.payload)
            : previewPayloadText;

          if (
            (pushResult.status === 'ACK_CREATED' || pushResult.status === 'ACK_LOGICALREF_LINKED') &&
            typeof pushResult.logicalRef === 'number' &&
            pushResult.logicalRef > 0
          ) {
            phase2Outcomes.push({
              item,
              deliveryStatus: 'ACK_CONFIRMED',
              transportMode: 'LIVE_HTTP',
              retryCount: item.retryCount,
              providerAckRef: String(pushResult.logicalRef),
              logoLogicalRef: pushResult.logicalRef,
              errorDetail: null,
              payloadText: finalPayloadText,
              backoffSeconds: 0,
            });
          } else if (pushResult.status === 'FAILED_TIMEOUT_504' || pushResult.status === 'UNCERTAIN') {
            phase2Outcomes.push({
              item,
              deliveryStatus: 'UNCERTAIN_DELIVERY',
              transportMode: 'LIVE_HTTP',
              retryCount: item.retryCount + 1,
              providerAckRef: null,
              errorDetail: pushResult.message.slice(0, 1000),
              payloadText: finalPayloadText,
              backoffSeconds: 0,
            });
          } else if (pushResult.status === 'PRIOR_PERIOD_ADJUSTMENT_ROUTED') {
            phase2Outcomes.push({
              item,
              deliveryStatus: 'DEAD_LETTER',
              transportMode: 'LIVE_HTTP',
              retryCount: item.retryCount + 1,
              providerAckRef: null,
              errorDetail: `E_DEFTER_PERIOD_LOCKED: ${pushResult.message}`.slice(0, 1000),
              payloadText: finalPayloadText,
              backoffSeconds: 0,
            });
          } else {
            const nextRetryCount = item.retryCount + 1;
            const isDeadLetter = nextRetryCount >= item.maxRetries;
            phase2Outcomes.push({
              item,
              deliveryStatus: isDeadLetter ? 'DEAD_LETTER' : 'FAILED_RETRY',
              transportMode: 'LIVE_HTTP',
              retryCount: nextRetryCount,
              providerAckRef: null,
              errorDetail: pushResult.message.slice(0, 1000),
              payloadText: finalPayloadText,
              backoffSeconds: Math.min(3600, 30 * Math.pow(2, nextRetryCount)),
            });
          }
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err);
          const nextRetryCount = item.retryCount + 1;
          if (isLogoUncertainTimeoutError(err)) {
            phase2Outcomes.push({
              item,
              deliveryStatus: 'UNCERTAIN_DELIVERY',
              transportMode: 'LIVE_HTTP',
              retryCount: nextRetryCount,
              providerAckRef: null,
              errorDetail: `UNCERTAIN_DELIVERY: ${errMsg}`.slice(0, 1000),
              payloadText: previewPayloadText,
              backoffSeconds: 0,
            });
          } else {
            const nonRetryable =
              errMsg.startsWith('LOGO_FIRM_NR_NOT_CONFIGURED') ||
              errMsg.startsWith('LOGO_PERIOD_NR_NOT_CONFIGURED');
            const isDeadLetter = nonRetryable || nextRetryCount >= item.maxRetries;
            phase2Outcomes.push({
              item,
              deliveryStatus: isDeadLetter ? 'DEAD_LETTER' : 'FAILED_RETRY',
              transportMode: 'LIVE_HTTP',
              retryCount: nextRetryCount,
              providerAckRef: null,
              errorDetail: errMsg.slice(0, 1000),
              payloadText: previewPayloadText,
              backoffSeconds: Math.min(3600, 30 * Math.pow(2, nextRetryCount)),
            });
          }
        }
        continue;
      }

      let wire: {
        contentType: 'application/xml' | 'application/json';
        payloadText: string;
        soapAction?: string | undefined;
      };
      try {
        wire = this.buildStatutoryWirePayload(
          item.targetSystem,
          item.idempotencyKey,
          item.enrichedPayload,
          {
            requireSignature: isLiveHttpAttempt,
            requireKbsCredentials: isLiveHttpAttempt,
            kbsCredentials: {
              username: cred?.accountOrMerchantId ?? undefined,
              password: cred?.secretPlaintext ?? undefined,
              facilityCode:
                typeof cred?.metadataJsonb?.['facilityCode'] === 'string' &&
                cred.metadataJsonb['facilityCode'].trim().length > 0
                  ? cred.metadataJsonb['facilityCode'].trim()
                  : undefined,
            },
          },
        );
      } catch (buildErr) {
        const errMsg = buildErr instanceof Error ? buildErr.message : String(buildErr);
        const nonRetryable =
          buildErr instanceof KbsIncompleteIdentityError ||
          errMsg.startsWith('KBS_INCOMPLETE_IDENTITY_DATA') ||
          buildErr instanceof OkcTahsilatPayloadInvalidError ||
          errMsg.startsWith('GMP3_PAYLOAD_INVALID') ||
          errMsg.startsWith('KBS_FACILITY_CREDENTIAL_MISMATCH') ||
          errMsg.startsWith('LOGO_VOUCHER_DATE_MISSING') ||
          errMsg.startsWith('LOGO_AUXIL_CODE_NOT_CONFIGURED') ||
          errMsg.startsWith('GIB_DIRECT_ISSUANCE_RETIRED') ||
          errMsg.startsWith('LOGO_EMPTY_GL_LINES') ||
          errMsg.startsWith('LOGO_UNBALANCED_GL_VOUCHER');
        const nextRetryCount = item.retryCount + 1;
        const isDeadLetter = nonRetryable || nextRetryCount >= item.maxRetries;
        phase2Outcomes.push({
          item,
          deliveryStatus: isDeadLetter ? 'DEAD_LETTER' : 'FAILED_RETRY',
          transportMode: isLiveHttpAttempt ? 'LIVE_HTTP' : 'PENDING_EXTERNAL_TRANSPORT',
          retryCount: nextRetryCount,
          providerAckRef: null,
          errorDetail: errMsg.slice(0, 1000),
          payloadText: null,
          backoffSeconds: Math.min(3600, 30 * Math.pow(2, nextRetryCount)),
        });
        continue;
      }

      if (options?.transport || endpointUrl) {
        let outcome: { ok: boolean; ackRef?: string; error?: string; retryable?: boolean };
        try {
          if (options?.transport) {
            outcome = await options.transport.dispatch({
              outboxId: item.outboxId,
              targetSystem: item.targetSystem,
              idempotencyKey: item.idempotencyKey,
              contentType: wire.contentType,
              payloadText: wire.payloadText,
              endpointUrl,
              environmentMode: envMode,
            });
          } else {
            const headers: Record<string, string> = {
              'content-type': wire.contentType,
              'x-idempotency-key': item.idempotencyKey,
              'x-panoptes-target-system': item.targetSystem,
            };
            if (wire.soapAction) headers['SOAPAction'] = wire.soapAction;
            if (cred?.accountOrMerchantId && cred.secretPlaintext) {
              headers['authorization'] = `Basic ${Buffer.from(`${cred.accountOrMerchantId}:${cred.secretPlaintext}`, 'utf8').toString('base64')}`;
            } else if (cred?.secretPlaintext) {
              headers['authorization'] = `Bearer ${cred.secretPlaintext}`;
            }

            const safeOutboundUrl = (await assertSafeOutboundHttpUrlWithDnsAsync(endpointUrl!)).toString();
            const httpRes = await safePinnedOutboundFetchAsync(safeOutboundUrl, {
              method: 'POST',
              headers,
              body: wire.payloadText,
              signal: AbortSignal.timeout(requestTimeoutMs),
            });
            const bodyText = await httpRes.text().catch(() => '');
            if (!httpRes.ok) {
              outcome = {
                ok: false,
                error: `HTTP_${httpRes.status}: ${bodyText.slice(0, 240)}`,
                retryable: httpRes.status >= 500 || httpRes.status === 429 || httpRes.status === 408,
              };
            } else if (sysKey.startsWith('KBS')) {
              const kbsAck = validateKbsSoapAckResponse(
                bodyText,
                httpRes.headers.get('x-provider-ack-ref'),
              );
              outcome = kbsAck.ok
                ? {
                    ok: true,
                    ackRef: kbsAck.ackRef || `KBS-0-${item.outboxId.slice(0, 8).toUpperCase()}`,
                  }
                : { ok: false, error: kbsAck.error, retryable: true };
            } else {
              outcome = {
                ok: true,
                ackRef:
                  httpRes.headers.get('x-provider-ack-ref') ||
                  bodyText.slice(0, 96) ||
                  `HTTP-${httpRes.status}-${item.outboxId.slice(0, 8)}`,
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
          phase2Outcomes.push({
            item,
            deliveryStatus: 'ACK_CONFIRMED',
            transportMode: 'LIVE_HTTP',
            retryCount: item.retryCount,
            providerAckRef: outcome.ackRef || null,
            errorDetail: null,
            payloadText: wire.payloadText,
            backoffSeconds: 0,
          });
        } else {
          const nextRetryCount = item.retryCount + 1;
          const isDeadLetter = outcome.retryable === false || nextRetryCount >= item.maxRetries;
          phase2Outcomes.push({
            item,
            deliveryStatus: isDeadLetter ? 'DEAD_LETTER' : 'FAILED_RETRY',
            transportMode: 'LIVE_HTTP',
            retryCount: nextRetryCount,
            providerAckRef: null,
            errorDetail: (outcome.error || 'UNKNOWN_TRANSPORT_FAILURE').slice(0, 1000),
            payloadText: wire.payloadText,
            backoffSeconds: Math.min(3600, 30 * Math.pow(2, nextRetryCount)),
          });
        }
        continue;
      }

      if (sandboxFlag) {
        const sandboxAck = `SANDBOX-${sysKey.slice(0, 8)}-${item.outboxId.slice(0, 8).toUpperCase()}`;
        phase2Outcomes.push({
          item,
          deliveryStatus: 'SANDBOX_DISPATCHED',
          transportMode: 'SANDBOX',
          retryCount: item.retryCount,
          providerAckRef: sandboxAck,
          errorDetail: null,
          payloadText: wire.payloadText,
          backoffSeconds: 0,
        });
        continue;
      }

      phase2Outcomes.push({
        item,
        deliveryStatus: 'PENDING_TRANSPORT',
        transportMode: 'PENDING_EXTERNAL_TRANSPORT',
        retryCount: item.retryCount,
        providerAckRef: null,
        errorDetail: `No live transport endpoint configured for ${item.targetSystem}; statutory payload staged.`,
        payloadText: wire.payloadText,
        backoffSeconds: 0,
      });
    }

    // -------------------------------------------------------------------------
    // PHASE 3: Short TX — Persist outcomes & clear locked_at / locked_by = NULL
    // -------------------------------------------------------------------------
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      let ackConfirmed = 0;
      let sandboxDispatched = 0;
      let pendingExternalTransport = 0;
      let failedRetry = 0;
      let deadLetter = 0;
      let leaseLost = 0;
      let deferredByDeadline = 0;
      const items: StatutoryOutboxDispatchItemResult[] = [];

      for (const out of phase2Outcomes) {
        if (out.deliveryStatus === 'ACK_CONFIRMED' || out.deliveryStatus === 'SANDBOX_DISPATCHED') {
          const updRes = await client.query(
            `UPDATE public.integration_transactional_outbox
             SET delivery_status = $3,
                 locked_at = NULL,
                 locked_by = NULL,
                 transport_mode = $4,
                 generated_payload_text = $5,
                 provider_ack_ref = $6,
                 dispatched_at = NOW(),
                 last_error_detail = NULL
             WHERE tenant_id = $1::uuid
               AND outbox_id = $2::uuid
               AND locked_by = $7::uuid
               AND delivery_status = 'IN_FLIGHT'`,
            [
              tenantUuid,
              out.item.outboxId,
              'ACK_CONFIRMED',
              out.transportMode,
              out.payloadText,
              out.providerAckRef,
              claimToken,
            ],
          );

          if ((updRes.rowCount ?? 0) === 0) {
            leaseLost += 1;
            continue;
          }

          if (out.deliveryStatus === 'ACK_CONFIRMED') {
            ackConfirmed += 1;
            const outTarget = out.item.targetSystem.trim().toUpperCase();
            if (outTarget === 'LOGO_SALES_INVOICE' && out.item.logoSalesInvoiceId && out.logoLogicalRef) {
              // W7-02.4 Step 6: Mark SENT_TO_LOGO with LOGICALREF; do NOT set already_sent_to_gib.
              await client.query(
                `UPDATE public.e_document_invoice
                 SET logo_sync_status = 'SENT_TO_LOGO',
                     logo_logical_ref = $3::int,
                     logo_status_updated_at = NOW()
                 WHERE tenant_id = $1::uuid AND invoice_id = $2::uuid`,
                [tenantUuid, out.item.logoSalesInvoiceId, out.logoLogicalRef],
              );
            } else if (outTarget === 'LOGO_GIDER_PUSULASI') {
              // Wave-17 Sprint 02 (N-P0-2) + Wave-18 Sprint 01 (O-P1-2):
              // Write back Logo's issued logicalRef and gider_pusulasi_number ONLY when Logo assigned
              // a non-empty value distinct from the PMS docTrackNr.
              const rawGpNum = out.giderPusulasiNumber?.trim() || null;
              const docTrackNrRef = out.giderPusulasiDocTrackNr?.trim() || null;
              const issuedGpNum =
                rawGpNum && (!docTrackNrRef || rawGpNum !== docTrackNrRef) ? rawGpNum : null;
              if (out.item.giderPusulasiRefundPayableId) {
                await client.query(
                  `UPDATE public.ts_refund_payable
                   SET logo_logical_ref = COALESCE($3::int, logo_logical_ref),
                       gider_pusulasi_number = COALESCE($4::text, gider_pusulasi_number)
                   WHERE tenant_id = $1::uuid AND refund_payable_id = $2::uuid`,
                  [
                    tenantUuid,
                    out.item.giderPusulasiRefundPayableId,
                    out.logoLogicalRef ?? null,
                    issuedGpNum,
                  ],
                );
              } else if (out.item.giderPusulasiTsContractId && !out.item.giderPusulasiInvoiceId) {
                await client.query(
                  `UPDATE public.ts_refund_payable
                   SET logo_logical_ref = COALESCE($3::int, logo_logical_ref),
                       gider_pusulasi_number = COALESCE($4::text, gider_pusulasi_number)
                   WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
                  [
                    tenantUuid,
                    out.item.giderPusulasiTsContractId,
                    out.logoLogicalRef ?? null,
                    issuedGpNum,
                  ],
                );
              }
              if (out.item.giderPusulasiInvoiceId) {
                await client.query(
                  `UPDATE public.e_document_invoice
                   SET logo_sync_status = 'SENT_TO_LOGO',
                       logo_logical_ref = COALESCE($3::int, logo_logical_ref),
                       gib_invoice_number = COALESCE($4::text, gib_invoice_number),
                       logo_status_updated_at = NOW()
                   WHERE tenant_id = $1::uuid AND invoice_id = $2::uuid`,
                  [
                    tenantUuid,
                    out.item.giderPusulasiInvoiceId,
                    out.logoLogicalRef ?? null,
                    issuedGpNum,
                  ],
                );
              }
            } else if (out.item.invoiceIdToMarkSent && outTarget !== 'LOGO_SALES_INVOICE') {
              await client.query(
                `UPDATE public.e_document_invoice
                 SET already_sent_to_gib = TRUE
                 WHERE tenant_id = $1::uuid AND invoice_id = $2::uuid`,
                [tenantUuid, out.item.invoiceIdToMarkSent],
              );
            }
            if (out.item.businessDateToMarkLogoPushed) {
              await client.query(
                `UPDATE public.night_audit_run_log
                 SET logo_mahsup_pushed = TRUE
                 WHERE tenant_id = $1::uuid AND business_date_closed = $2::date`,
                [tenantUuid, out.item.businessDateToMarkLogoPushed],
              );
            }
          } else {
            sandboxDispatched += 1;
          }
        } else if (out.deliveryStatus === 'PENDING_TRANSPORT') {
          const updRes = await client.query(
            `UPDATE public.integration_transactional_outbox
             SET delivery_status = 'PENDING',
                 locked_at = NULL,
                 locked_by = NULL,
                 transport_mode = 'PENDING_EXTERNAL_TRANSPORT',
                 generated_payload_text = $3,
                 last_error_detail = $4
             WHERE tenant_id = $1::uuid
               AND outbox_id = $2::uuid
               AND locked_by = $5::uuid
               AND delivery_status = 'IN_FLIGHT'`,
            [tenantUuid, out.item.outboxId, out.payloadText, out.errorDetail, claimToken],
          );
          if ((updRes.rowCount ?? 0) === 0) {
            leaseLost += 1;
            continue;
          }
          pendingExternalTransport += 1;
        } else {
          const updRes = await client.query(
            `UPDATE public.integration_transactional_outbox
             SET delivery_status = $3,
                 locked_at = NULL,
                 locked_by = NULL,
                 transport_mode = $4,
                 generated_payload_text = COALESCE($5, generated_payload_text),
                 retry_count = $6,
                 next_retry_at = NOW() + make_interval(secs => $7::double precision),
                 last_error_detail = $8
             WHERE tenant_id = $1::uuid
               AND outbox_id = $2::uuid
               AND locked_by = $9::uuid
               AND delivery_status = 'IN_FLIGHT'`,
            [
              tenantUuid,
              out.item.outboxId,
              out.deliveryStatus,
              out.transportMode,
              out.payloadText,
              out.retryCount,
              out.backoffSeconds,
              out.errorDetail,
              claimToken,
            ],
          );
          if ((updRes.rowCount ?? 0) === 0) {
            leaseLost += 1;
            continue;
          }
          if (out.deliveryStatus === 'DEAD_LETTER') deadLetter += 1;
          else failedRetry += 1;
        }

        items.push({
          outboxId: out.item.outboxId,
          targetSystem: out.item.targetSystem,
          deliveryStatus: out.deliveryStatus,
          transportMode: out.transportMode,
          retryCount: out.retryCount,
          providerAckRef: out.providerAckRef,
          errorDetail: out.errorDetail,
        });
      }

      for (const deferred of deferredItems) {
        const relRes = await client.query(
          `UPDATE public.integration_transactional_outbox
           SET delivery_status = $3,
               locked_at = NULL,
               locked_by = NULL,
               delivery_attempt_count = GREATEST(0, delivery_attempt_count - 1)
           WHERE tenant_id = $1::uuid
             AND outbox_id = $2::uuid
             AND locked_by = $4::uuid
             AND delivery_status = 'IN_FLIGHT'`,
          [tenantUuid, deferred.outboxId, deferred.preClaimStatus, claimToken],
        );
        if ((relRes.rowCount ?? 0) > 0) {
          deferredByDeadline += 1;
        } else {
          leaseLost += 1;
        }
      }

      return {
        processed: phase2Outcomes.length,
        ackConfirmed,
        sandboxDispatched,
        pendingExternalTransport,
        failedRetry,
        deadLetter,
        leaseLost,
        deferredByDeadline,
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
      if (
        sys.startsWith('LOGO') &&
        isLiveHttpEndpointUrl(
          process.env['PANOPTESH_LOGO_REST_URL'] ?? process.env['PANOPTES_LOGO_REST_URL'],
        )
      ) {
        return true;
      }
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

      const timeoutMs = options.timeoutMs ?? 4500;
      return await this.dispatchStatutoryOutboxBatch(tenantId, {
        targetSystems: options.targetSystems,
        ...(options.transport ? { transport: options.transport } : {}),
        limit: options.limit ?? 10,
        requestTimeoutMs: timeoutMs,
        deadlineAtMs: Date.now() + timeoutMs + 500,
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
      let uncertainDeliveryCount = 0;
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
        } else if (s === 'UNCERTAIN_DELIVERY') {
          uncertainDeliveryCount += c;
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
        uncertainDeliveryCount,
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

  public async requeueOutboxItem(
    tenantId: string,
    outboxId: string,
    existingClient?: DatabaseQueryClient,
  ): Promise<StatutoryOutboxItemRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const run = async (client: DatabaseQueryClient): Promise<StatutoryOutboxItemRow> => {
      const res = await client.query<StatutoryOutboxItemRow>(
        `UPDATE public.integration_transactional_outbox
         SET delivery_status = 'PENDING',
             locked_at = NULL,
             locked_by = NULL,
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
    };
    if (existingClient) {
      return run(existingClient);
    }
    return this.driver.withTenantTransaction(tenantUuid, run);
  }

  /**
   * W7-06.2: Resolve an `UNCERTAIN_DELIVERY` outbox row after manual verification at Logo/KBS.
   * - `CONFIRMED_FINAL`: marks `ACK_CONFIRMED` with actor+evidence audit detail and runs dependent
   *   updates (`logo_mahsup_pushed` for Logo GL; none for KBS; never touches `already_sent_to_gib`).
   * - `REQUEUE`: delegates to `requeueOutboxItem` inside the same tenant transaction.
   */
  public async resolveOutboxFinalStatus(
    tenantId: string,
    outboxId: string,
    input: {
      readonly resolution: 'CONFIRMED_FINAL' | 'REQUEUE';
      readonly evidenceRef: string;
      readonly actorId: string;
    },
  ): Promise<StatutoryOutboxItemRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const makeErr = (code: string, statusCode: number): Error & { code: string; statusCode: number } => {
      const e = new Error(code) as Error & { code: string; statusCode: number };
      e.code = code;
      e.statusCode = statusCode;
      return e;
    };

    const evidence = typeof input.evidenceRef === 'string' ? input.evidenceRef.trim() : '';
    if (evidence.length < 3 || evidence.length > 200) {
      throw makeErr('OUTBOX_RESOLUTION_EVIDENCE_REQUIRED', 422);
    }
    if (input.resolution !== 'CONFIRMED_FINAL' && input.resolution !== 'REQUEUE') {
      throw makeErr('OUTBOX_RESOLUTION_INVALID', 422);
    }

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const curRes = await client.query<{
        outbox_id: string;
        target_system: string;
        delivery_status: string;
        payload_jsonb: Record<string, unknown> | null;
      }>(
        `SELECT outbox_id::text, target_system, delivery_status, payload_jsonb
         FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid
         FOR UPDATE`,
        [tenantUuid, outboxId],
      );
      const cur = curRes.rows[0];
      if (!cur) {
        throw makeErr('OUTBOX_ITEM_NOT_FOUND', 404);
      }
      if (cur.delivery_status.trim().toUpperCase() !== 'UNCERTAIN_DELIVERY') {
        throw makeErr('OUTBOX_NOT_UNCERTAIN', 409);
      }

      if (input.resolution === 'REQUEUE') {
        return this.requeueOutboxItem(tenantId, outboxId, client);
      }

      const detail = `FINAL_CONFIRMED_BY:${input.actorId}:${evidence}`.slice(0, 1000);
      const updRes = await client.query<StatutoryOutboxItemRow>(
        `UPDATE public.integration_transactional_outbox
         SET delivery_status = 'ACK_CONFIRMED',
             locked_at = NULL,
             locked_by = NULL,
             dispatched_at = COALESCE(dispatched_at, NOW()),
             last_error_detail = $3
         WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid
         RETURNING outbox_id::text, target_system, idempotency_key, delivery_status,
                   COALESCE(transport_mode, 'UNCONFIGURED') AS transport_mode,
                   retry_count, COALESCE(max_retries, 5) AS max_retries,
                   next_retry_at::text, dispatched_at::text, provider_ack_ref,
                   last_error_detail, generated_payload_text, payload_jsonb, created_at::text`,
        [tenantUuid, outboxId, detail],
      );

      const sysKey = cur.target_system.trim().toUpperCase();
      if (sysKey === 'LOGO_REST' || sysKey === 'LOGO_REST_GL') {
        const payloadObj = cur.payload_jsonb ?? {};
        const bDate = String(payloadObj['businessDate'] ?? payloadObj['businessDateClosed'] ?? '').trim();
        if (bDate) {
          await client.query(
            `UPDATE public.night_audit_run_log
             SET logo_mahsup_pushed = TRUE
             WHERE tenant_id = $1::uuid AND business_date_closed = $2::date`,
            [tenantUuid, bDate],
          );
        }
      }

      return updRes.rows[0]!;
    });
  }

  /**
   * W7-02.5: Record Logo ERP legal issuance (ISSUED with GİB number + ETTN) or rejection (REJECTED)
   * on a `public.e_document_invoice` row inside a single tenant transaction with `FOR UPDATE`.
   */
  public async recordLogoDocumentStatus(
    tenantId: string,
    invoiceId: string,
    input: RecordLogoDocumentStatusInput,
  ): Promise<LogoDocumentRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const makeErr = (code: string, statusCode: number): Error & { code: string; statusCode: number } => {
      const e = new Error(code) as Error & { code: string; statusCode: number };
      e.code = code;
      e.statusCode = statusCode;
      return e;
    };

    const evidence = typeof input.evidenceRef === 'string' ? input.evidenceRef.trim() : '';
    if (evidence.length < 3 || evidence.length > 200) {
      throw makeErr('LOGO_STATUS_EVIDENCE_REQUIRED', 422);
    }

    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const gibInvRe = /^[A-Z0-9]{3}20[0-9]{2}[0-9]{9}$/;
    const rawActor = typeof input.actorId === 'string' ? input.actorId.trim() : '';
    if (!uuidRe.test(rawActor)) {
      throw makeErr('LOGO_STATUS_ACTOR_UUID_REQUIRED', 422);
    }
    const actorUuid = rawActor;

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const curRes = await client.query<{ invoice_id: string; logo_sync_status: string }>(
        `SELECT invoice_id::text, logo_sync_status
         FROM public.e_document_invoice
         WHERE tenant_id = $1::uuid AND invoice_id = $2::uuid
         FOR UPDATE`,
        [tenantUuid, invoiceId],
      );
      const cur = curRes.rows[0];
      if (!cur) {
        throw makeErr('LOGO_DOCUMENT_NOT_FOUND', 404);
      }

      if (input.status === 'ISSUED') {
        if (cur.logo_sync_status !== 'SENT_TO_LOGO' && cur.logo_sync_status !== 'QUEUED') {
          throw makeErr('LOGO_DOCUMENT_NOT_SENT', 409);
        }
        const gibNo = typeof input.gibInvoiceNumber === 'string' ? input.gibInvoiceNumber.trim() : '';
        if (!gibInvRe.test(gibNo)) {
          throw makeErr('LOGO_GIB_INVOICE_NUMBER_INVALID', 422);
        }
        const ettn = typeof input.gibEttnUuid === 'string' ? input.gibEttnUuid.trim() : '';
        if (!uuidRe.test(ettn)) {
          throw makeErr('LOGO_GIB_ETTN_INVALID', 422);
        }
        try {
          const upd = await client.query<LogoDocumentRow>(
            `UPDATE public.e_document_invoice
                SET gib_invoice_number = $3,
                    gib_ettn_uuid = $4::uuid,
                    already_sent_to_gib = TRUE,
                    logo_sync_status = 'ISSUED',
                    logo_status_evidence_ref = $5,
                    logo_status_updated_at = NOW(),
                    logo_status_updated_by = $6::uuid
              WHERE tenant_id = $1::uuid AND invoice_id = $2::uuid
              RETURNING invoice_id::text, document_type,
                        TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                        logo_sync_status, logo_logical_ref, gib_invoice_number,
                        gib_ettn_uuid::text, already_sent_to_gib,
                        logo_status_evidence_ref, logo_status_updated_at::text,
                        logo_status_updated_by::text`,
            [tenantUuid, invoiceId, gibNo, ettn, evidence, actorUuid],
          );
          return upd.rows[0]!;
        } catch (pgErr: unknown) {
          const code = (pgErr as { code?: string; constraint?: string })?.code;
          const constraint = (pgErr as { constraint?: string })?.constraint ?? '';
          if (code === '23505' && constraint.includes('gib_invoice_number')) {
            throw makeErr('LOGO_GIB_INVOICE_NUMBER_DUPLICATE', 409);
          }
          throw pgErr;
        }
      }

      if (input.status === 'REJECTED' || input.status === 'FAILED') {
        if (cur.logo_sync_status !== 'QUEUED' && cur.logo_sync_status !== 'SENT_TO_LOGO') {
          throw makeErr('LOGO_DOCUMENT_NOT_REJECTABLE', 409);
        }
        const upd = await client.query<LogoDocumentRow>(
          `UPDATE public.e_document_invoice
              SET logo_sync_status = 'REJECTED',
                  logo_status_evidence_ref = $3,
                  logo_status_updated_at = NOW(),
                  logo_status_updated_by = $4::uuid
            WHERE tenant_id = $1::uuid AND invoice_id = $2::uuid
            RETURNING invoice_id::text, document_type,
                      TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                      logo_sync_status, logo_logical_ref, gib_invoice_number,
                      gib_ettn_uuid::text, already_sent_to_gib,
                      logo_status_evidence_ref, logo_status_updated_at::text,
                      logo_status_updated_by::text`,
          [tenantUuid, invoiceId, evidence, actorUuid],
        );
        return upd.rows[0]!;
      }

      throw makeErr('LOGO_STATUS_INVALID', 422);
    });
  }

  /**
   * Wave-15 Sprint 02 (O-P2-10): Automated Logo REST document status polling & ETTN reconciliation.
   * Polls `SENT_TO_LOGO` documents that have a `logo_logical_ref` against Logo REST using each
   * document's own `seller_vkn_id` `logo_company_nr` / `logo_period_nr`, and persists ISSUED / REJECTED
   * states via `recordLogoDocumentStatus` without relying solely on manual operator entry.
   */
  public async reconcilePendingLogoDocuments(
    tenantId: string,
    options: {
      readonly actorId: string;
      readonly limit?: number | undefined;
      readonly logoClientFactory?: ((config: HttpLogoRestApiClientConfig) => LogoApiClient) | undefined;
    },
  ): Promise<{
    readonly polledCount: number;
    readonly issuedCount: number;
    readonly rejectedCount: number;
    readonly pendingCount: number;
    readonly errorCount: number;
    readonly results: ReadonlyArray<{
      readonly invoiceId: string;
      readonly logicalRef: number;
      readonly logoCompanyNr: string;
      readonly outcome: 'ISSUED' | 'REJECTED' | 'PENDING' | 'ERROR';
      readonly gibInvoiceNumber?: string | null;
      readonly gibEttnUuid?: string | null;
      readonly error?: string | null;
    }>;
  }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const rawActor = typeof options?.actorId === 'string' ? options.actorId.trim() : '';
    if (!uuidRe.test(rawActor)) {
      const e = new Error('LOGO_STATUS_ACTOR_UUID_REQUIRED') as Error & { code: string; statusCode: number };
      e.code = 'LOGO_STATUS_ACTOR_UUID_REQUIRED';
      e.statusCode = 422;
      throw e;
    }
    const limit = Math.min(Math.max(1, Math.trunc(options.limit ?? 50)), 200);

    const { docs, cred } = await this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const docRes = await client.query<{
        invoice_id: string;
        seller_vkn_id: string;
        logo_logical_ref: number;
        logo_company_nr: number;
        logo_period_nr: number;
      }>(
        `SELECT i.invoice_id::text,
                i.seller_vkn_id::text,
                i.logo_logical_ref::int,
                v.logo_company_nr::int,
                v.logo_period_nr::int
           FROM public.e_document_invoice i
           INNER JOIN public.legal_entity_vkn v
             ON v.tenant_id = i.tenant_id AND v.vkn_id = i.seller_vkn_id
          WHERE i.tenant_id = $1::uuid
            AND i.logo_sync_status = 'SENT_TO_LOGO'
            AND i.logo_logical_ref IS NOT NULL
          ORDER BY i.fiscal_document_ts ASC
          LIMIT $2`,
        [tenantUuid, limit],
      );
      const credRes = await client.query<{
        endpoint_url: string | null;
        account_or_merchant_id: string | null;
        secret_encrypted: string | null;
      }>(
        `SELECT endpoint_url, account_or_merchant_id, secret_encrypted
           FROM public.system_integration_credential
          WHERE tenant_id = $1::uuid
            AND UPPER(integration_code) IN ('LOGO_SALES_INVOICE', 'LOGO_REST')
          ORDER BY CASE WHEN UPPER(integration_code) = 'LOGO_SALES_INVOICE' THEN 0 ELSE 1 END
          LIMIT 1`,
        [tenantUuid],
      );
      const c = credRes.rows[0];
      let secretPlaintext: string | undefined;
      if (c?.secret_encrypted) {
        // Fail closed: PLAINTEXT_CREDENTIAL_REJECTED / CREDENTIAL_DECRYPT_FAILED propagate to the caller.
        secretPlaintext = decryptIntegrationSecret(c.secret_encrypted);
      }
      return {
        docs: docRes.rows,
        cred: c
          ? {
              endpointUrl: isLiveHttpEndpointUrl(c.endpoint_url?.trim() || null)
                ? c.endpoint_url!.trim()
                : null,
              username: c.account_or_merchant_id?.trim() || undefined,
              password: secretPlaintext,
            }
          : null,
      };
    });

    const envLogoBaseUrl = isLiveHttpEndpointUrl(process.env['PANOPTES_LOGO_REST_URL']?.trim() || null)
      ? process.env['PANOPTES_LOGO_REST_URL']!.trim()
      : null;
    const dbLogoBaseUrl = cred?.endpointUrl || null;
    const usingEnvEndpoint = Boolean(envLogoBaseUrl);
    const logoBaseUrl = envLogoBaseUrl || dbLogoBaseUrl || null;

    let issuedCount = 0;
    let rejectedCount = 0;
    let pendingCount = 0;
    let errorCount = 0;
    const results: Array<{
      readonly invoiceId: string;
      readonly logicalRef: number;
      readonly logoCompanyNr: string;
      readonly outcome: 'ISSUED' | 'REJECTED' | 'PENDING' | 'ERROR';
      readonly gibInvoiceNumber?: string | null;
      readonly gibEttnUuid?: string | null;
      readonly error?: string | null;
    }> = [];

    for (const doc of docs) {
      const firmNr = String(doc.logo_company_nr).padStart(3, '0');
      const periodNr = String(doc.logo_period_nr).padStart(2, '0');
      if (!logoBaseUrl && !options.logoClientFactory) {
        pendingCount += 1;
        results.push({
          invoiceId: doc.invoice_id,
          logicalRef: doc.logo_logical_ref,
          logoCompanyNr: firmNr,
          outcome: 'PENDING',
          error: 'PANOPTES_LOGO_REST_URL not configured',
        });
        continue;
      }

      try {
        if (logoBaseUrl && !options.logoClientFactory) {
          await assertSafeOutboundHttpUrlWithDnsAsync(logoBaseUrl);
        }
        const cfg: HttpLogoRestApiClientConfig = {
          baseUrl: logoBaseUrl ?? 'https://logo-injected.invalid',
          username: usingEnvEndpoint
            ? (process.env['PANOPTESH_LOGO_USERNAME'] ?? '')
            : (cred?.username ?? ''),
          password: usingEnvEndpoint
            ? (process.env['PANOPTESH_LOGO_PASSWORD'] ?? '')
            : (cred?.password ?? ''),
          disableEnvCredentialFallback: !usingEnvEndpoint,
          firmNr,
          periodNr,
          ...(!options.logoClientFactory
            ? {
                fetchImpl: (input: string | URL | Request, init?: RequestInit) =>
                  safePinnedOutboundFetchAsync(String(input), init),
              }
            : {}),
        };
        const logoClient = options.logoClientFactory
          ? options.logoClientFactory(cfg)
          : new HttpLogoRestApiClient(cfg);

        if (!logoClient.getSalesInvoiceStatusByLogicalRef) {
          pendingCount += 1;
          results.push({
            invoiceId: doc.invoice_id,
            logicalRef: doc.logo_logical_ref,
            logoCompanyNr: firmNr,
            outcome: 'PENDING',
            error: 'LogoApiClient does not implement getSalesInvoiceStatusByLogicalRef',
          });
          continue;
        }

        const remote = await logoClient.getSalesInvoiceStatusByLogicalRef(doc.logo_logical_ref);
        if (!remote || remote.status === 'PENDING') {
          pendingCount += 1;
          results.push({
            invoiceId: doc.invoice_id,
            logicalRef: doc.logo_logical_ref,
            logoCompanyNr: firmNr,
            outcome: 'PENDING',
          });
          continue;
        }

        if (remote.status === 'ISSUED') {
          await this.recordLogoDocumentStatus(tenantUuid, doc.invoice_id, {
            status: 'ISSUED',
            gibInvoiceNumber: remote.gibInvoiceNumber ?? undefined,
            gibEttnUuid: remote.gibEttnUuid ?? undefined,
            evidenceRef: remote.evidenceRef || `LOGO_POLL:${doc.logo_logical_ref}`,
            actorId: rawActor,
          });
          issuedCount += 1;
          results.push({
            invoiceId: doc.invoice_id,
            logicalRef: doc.logo_logical_ref,
            logoCompanyNr: firmNr,
            outcome: 'ISSUED',
            gibInvoiceNumber: remote.gibInvoiceNumber ?? null,
            gibEttnUuid: remote.gibEttnUuid ?? null,
          });
        } else {
          await this.recordLogoDocumentStatus(tenantUuid, doc.invoice_id, {
            status: 'REJECTED',
            evidenceRef: remote.rejectionReason || remote.evidenceRef || `LOGO_POLL_REJECTED:${doc.logo_logical_ref}`,
            actorId: rawActor,
          });
          rejectedCount += 1;
          results.push({
            invoiceId: doc.invoice_id,
            logicalRef: doc.logo_logical_ref,
            logoCompanyNr: firmNr,
            outcome: 'REJECTED',
          });
        }
      } catch (err) {
        errorCount += 1;
        results.push({
          invoiceId: doc.invoice_id,
          logicalRef: doc.logo_logical_ref,
          logoCompanyNr: firmNr,
          outcome: 'ERROR',
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    return {
      polledCount: docs.length,
      issuedCount,
      rejectedCount,
      pendingCount,
      errorCount,
      results,
    };
  }

  /**
   * W7-02.5: Requeue a REJECTED Logo document back to QUEUED and reset its LOGO_INV:<invoiceId> outbox row.
   */
  public async requeueLogoDocument(
    tenantId: string,
    invoiceId: string,
    actorId: string,
  ): Promise<{ readonly document: LogoDocumentRow; readonly outbox: StatutoryOutboxItemRow }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const makeErr = (code: string, statusCode: number): Error & { code: string; statusCode: number } => {
      const e = new Error(code) as Error & { code: string; statusCode: number };
      e.code = code;
      e.statusCode = statusCode;
      return e;
    };
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const rawActor = typeof actorId === 'string' ? actorId.trim() : '';
    if (!uuidRe.test(rawActor)) {
      throw makeErr('LOGO_STATUS_ACTOR_UUID_REQUIRED', 422);
    }
    const actorUuid = rawActor;

    const { document, outboxId } = await this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const curRes = await client.query<{ invoice_id: string; logo_sync_status: string }>(
        `SELECT invoice_id::text, logo_sync_status
         FROM public.e_document_invoice
         WHERE tenant_id = $1::uuid AND invoice_id = $2::uuid
         FOR UPDATE`,
        [tenantUuid, invoiceId],
      );
      const cur = curRes.rows[0];
      if (!cur) {
        throw makeErr('LOGO_DOCUMENT_NOT_FOUND', 404);
      }
      if (cur.logo_sync_status !== 'REJECTED') {
        throw makeErr('LOGO_DOCUMENT_NOT_REJECTED', 409);
      }

      const obRes = await client.query<{ outbox_id: string }>(
        `SELECT outbox_id::text
         FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND idempotency_key = $2
         LIMIT 1`,
        [tenantUuid, `LOGO_INV:${invoiceId}`],
      );
      const obRow = obRes.rows[0];
      if (!obRow) {
        throw makeErr('LOGO_OUTBOX_ROW_NOT_FOUND', 404);
      }

      const upd = await client.query<LogoDocumentRow>(
        `UPDATE public.e_document_invoice
            SET logo_sync_status = 'QUEUED',
                logo_status_updated_at = NOW(),
                logo_status_updated_by = $3::uuid
          WHERE tenant_id = $1::uuid AND invoice_id = $2::uuid
          RETURNING invoice_id::text, document_type,
                    TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                    logo_sync_status, logo_logical_ref, gib_invoice_number,
                    gib_ettn_uuid::text, already_sent_to_gib,
                    logo_status_evidence_ref, logo_status_updated_at::text,
                    logo_status_updated_by::text`,
        [tenantUuid, invoiceId, actorUuid],
      );
      return { document: upd.rows[0]!, outboxId: obRow.outbox_id };
    });

    const outbox = await this.requeueOutboxItem(tenantId, outboxId);
    return { document, outbox };
  }

  /**
   * W7-02.5: List Logo documents for the FIN-02 workbench and GET /api/core-pms/e-documents.
   */
  public async listLogoDocuments(
    tenantId: string,
    logoSyncStatus?: string,
  ): Promise<LogoDocumentListRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const statusFilter = logoSyncStatus?.trim().toUpperCase() || null;
      const res = await client.query<LogoDocumentListRow>(
        `SELECT invoice_id::text, document_type,
                TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                logo_sync_status, logo_logical_ref, gib_invoice_number,
                logo_status_evidence_ref
         FROM public.e_document_invoice
         WHERE tenant_id = $1::uuid
           AND ($2::text IS NULL OR logo_sync_status = $2::text)
         ORDER BY business_date DESC
         LIMIT 200`,
        [tenantUuid, statusFilter],
      );
      return res.rows;
    });
  }
}

export interface RecordLogoDocumentStatusInput {
  readonly status: 'ISSUED' | 'REJECTED' | 'FAILED';
  readonly gibInvoiceNumber?: string | undefined;
  readonly gibEttnUuid?: string | undefined;
  readonly evidenceRef: string;
  readonly actorId: string;
}

export interface LogoDocumentListRow {
  readonly invoice_id: string;
  readonly document_type: string;
  readonly business_date: string;
  readonly logo_sync_status: string;
  readonly logo_logical_ref: number | null;
  readonly gib_invoice_number: string | null;
  readonly logo_status_evidence_ref: string | null;
}

export interface LogoDocumentRow extends LogoDocumentListRow {
  readonly gib_ettn_uuid: string | null;
  readonly already_sent_to_gib: boolean;
  readonly logo_status_updated_at: string | null;
  readonly logo_status_updated_by: string | null;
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
      readonly logoClientFactory?: (cfg: HttpLogoRestApiClientConfig) => LogoApiClient;
      readonly sandboxMode?: boolean;
      readonly targetSystems?: readonly string[];
      readonly limit?: number;
      readonly ignoreNextRetryAt?: boolean;
      readonly requestTimeoutMs?: number;
      readonly deadlineAtMs?: number;
    },
  ): Promise<StatutoryOutboxDispatchBatchResult> {
    return this.hub.dispatchStatutoryOutboxBatch(tenantId, options);
  }

  public async getQueueSummary(tenantId: string): Promise<OutboxQueueStatusSummary> {
    return this.hub.getOutboxQueueSummary(tenantId);
  }
}
