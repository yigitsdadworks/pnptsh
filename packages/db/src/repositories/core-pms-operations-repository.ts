/**
 * @panoptesh/db — Canonical Internal PMS Operations Repository
 *
 * 100% PostgreSQL-backed operational spine for:
 *   - Statutory Tax Schedule (`public.statutory_tax_rate_schedule`)
 *   - Board Basis Meal Supplements (`public.rms_board_basis_supplement`)
 *   - Daily FX Exchange Rates (`public.fx_daily_exchange_rate`)
 *   - Tamper-Evident Audit Trail (`public.audit_trail_events` with SHA-256 chain)
 *   - Official Folio Invoice / Proforma Issuance (`public.e_document_invoice`)
 *   - OTA Sync Audit Log (`public.ota_sync_audit_log`)
 *   - Guest Message Template Rendering -> Outbox Queue (`public.guest_message_template` -> `public.outbound_iys_message_dispatch_log`)
 *   - Group Block Master (`public.group_block_master`)
 */

import crypto from 'node:crypto';
import type { SqlQueryDriver } from '../pg-pool-driver.js';
import type { DatabaseQueryClient } from '../read-replica.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';

export interface AuditEventRow {
  readonly event_uuid: string;
  readonly occurred_at: string;
  readonly business_date: string;
  readonly department_code: string;
  readonly screen_code: string;
  readonly action_type: string;
  readonly aggregate_type: string;
  readonly aggregate_id: string;
  readonly reason_code: string | null;
  readonly public_diff_jsonb: Record<string, unknown>;
}

export interface FolioInvoiceRow {
  readonly invoice_id: string;
  readonly folio_window_id: string | null;
  readonly gib_ettn_uuid: string;
  readonly document_type: string;
  readonly gib_invoice_number: string;
  readonly fiscal_document_ts: string;
  readonly business_date: string;
  readonly already_sent_to_gib: boolean;
  readonly logo_sync_status: string;
}

export interface OtaSyncAuditRow {
  readonly sync_log_id: string;
  readonly channel_code: string;
  readonly sync_direction: string;
  readonly operation_type: string;
  readonly http_status: number | null;
  readonly sync_status: string;
  readonly reference_code: string | null;
  readonly error_message: string | null;
  readonly occurred_at: string;
}

export interface OutboundMessageRow {
  readonly message_id: string;
  readonly recipient_profile_id: string;
  readonly channel_type: string;
  readonly template_code: string | null;
  readonly rendered_subject: string | null;
  readonly rendered_body: string | null;
  readonly delivery_status: string;
  readonly dispatched_at: string;
}

function normalizeTenantUuid(tenantId: string): string {
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (uuidRe.test(tenantId)) return tenantId.toLowerCase();
  return toDeterministicUuid('tenant', tenantId);
}

async function getTenantBusinessDateTx(client: DatabaseQueryClient, tenantUuid: string): Promise<string> {
  const res = await client.query<{ bd: string }>(
    `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS bd
     FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`,
    [tenantUuid],
  );
  return res.rows[0]?.bd ?? new Date().toISOString().slice(0, 10);
}

async function ensureDefaultVknIdTx(client: DatabaseQueryClient, tenantUuid: string): Promise<string> {
  const existing = await client.query<{ vkn_id: string }>(
    `SELECT vkn_id FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid LIMIT 1`,
    [tenantUuid],
  );
  if (existing.rows[0]?.vkn_id) return existing.rows[0].vkn_id;
  const vknId = toDeterministicUuid('vkn', `${tenantUuid}:DEFAULT`);
  const taxNo = String((Math.abs(parseInt(tenantUuid.slice(0, 8), 16)) % 8999999999) + 1000000000).slice(0, 10);
  await client.query(
    `INSERT INTO public.legal_entity_vkn (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
     VALUES ($1::uuid, $2::uuid, $3, 'Panoptes Hospitality A.S.', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1)
     ON CONFLICT (vkn_id) DO NOTHING`,
    [vknId, tenantUuid, taxNo],
  );
  return vknId;
}

export class CorePmsOperationsRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async getBoardBasisSupplement(
    tenantId: string,
    boardBasisCode: string,
  ): Promise<{ readonly adultSupplementTry: number; readonly childSupplementTry: number }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const code = (boardBasisCode || 'BB').trim().toUpperCase().slice(0, 8);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{ adult_supplement_try: string; child_supplement_try: string }>(
        `SELECT adult_supplement_try::text, child_supplement_try::text
         FROM public.rms_board_basis_supplement
         WHERE tenant_id = $1::uuid AND UPPER(board_basis_code) = $2 AND is_active = true
         LIMIT 1`,
        [tenantUuid, code],
      );
      if (!res.rows[0]) return { adultSupplementTry: 0, childSupplementTry: 0 };
      return {
        adultSupplementTry: Number(res.rows[0].adult_supplement_try) || 0,
        childSupplementTry: Number(res.rows[0].child_supplement_try) || 0,
      };
    });
  }

  public async getLatestFxRate(
    tenantId: string,
    currencyCode: string,
  ): Promise<{ readonly currencyCode: string; readonly buyRateTry: number; readonly sellRateTry: number; readonly rateDate: string } | null> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const cur = currencyCode.trim().toUpperCase().slice(0, 3);
    if (cur === 'TRY') {
      return { currencyCode: 'TRY', buyRateTry: 1, sellRateTry: 1, rateDate: new Date().toISOString().slice(0, 10) };
    }
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{
        currency_code: string;
        buy_rate_try: string;
        sell_rate_try: string;
        rate_date: string;
      }>(
        `SELECT TRIM(currency_code) AS currency_code, buy_rate_try::text, sell_rate_try::text,
                TO_CHAR(rate_date, 'YYYY-MM-DD') AS rate_date
         FROM public.fx_daily_exchange_rate
         WHERE tenant_id = $1::uuid AND UPPER(TRIM(currency_code)) = $2
         ORDER BY rate_date DESC LIMIT 1`,
        [tenantUuid, cur],
      );
      if (!res.rows[0]) return null;
      return {
        currencyCode: res.rows[0].currency_code,
        buyRateTry: Number(res.rows[0].buy_rate_try),
        sellRateTry: Number(res.rows[0].sell_rate_try),
        rateDate: res.rows[0].rate_date,
      };
    });
  }

  public async recordAuditEvent(
    tenantId: string,
    input: {
      readonly actorId?: string;
      readonly departmentCode: string;
      readonly screenCode: string;
      readonly actionType: string;
      readonly aggregateType: string;
      readonly aggregateId: string;
      readonly reasonCode?: string | null;
      readonly diffPayload?: Record<string, unknown>;
    },
  ): Promise<AuditEventRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const aggUuid = uuidRe.test(input.aggregateId) ? input.aggregateId : toDeterministicUuid('agg', input.aggregateId);

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const businessDate = await getTenantBusinessDateTx(client, tenantUuid);
      const vknId = await ensureDefaultVknIdTx(client, tenantUuid);

      // Resolve a valid actor user UUID (or fallback to first staff user / deterministic system UUID)
      let actorUuid: string | null = null;
      if (input.actorId && uuidRe.test(input.actorId)) {
        actorUuid = input.actorId;
      } else if (input.actorId) {
        const uRes = await client.query<{ user_id: string }>(
          `SELECT user_id FROM public.iam_staff_user WHERE tenant_id = $1::uuid AND LOWER(username) = LOWER($2) LIMIT 1`,
          [tenantUuid, input.actorId],
        );
        actorUuid = uRes.rows[0]?.user_id ?? null;
      }
      if (!actorUuid) {
        const anyUser = await client.query<{ user_id: string }>(
          `SELECT user_id FROM public.iam_staff_user WHERE tenant_id = $1::uuid LIMIT 1`,
          [tenantUuid],
        );
        actorUuid = anyUser.rows[0]?.user_id ?? toDeterministicUuid('system-actor', tenantUuid);
      }

      const prevRes = await client.query<{ event_sha256: string; max_seq: string }>(
        `SELECT event_sha256, COALESCE(shard_seq_no, 0)::text AS max_seq
         FROM public.audit_trail_events
         WHERE tenant_id = $1::uuid AND shard_id = 0
         ORDER BY shard_seq_no DESC LIMIT 1`,
        [tenantUuid],
      );
      const prevHash = (prevRes.rows[0]?.event_sha256 ?? '0'.repeat(64)).trim().padEnd(64, '0').slice(0, 64);
      const nextSeq = Number(prevRes.rows[0]?.max_seq ?? '0') + 1;
      const eventUuid = crypto.randomUUID();
      const diffJson = JSON.stringify(input.diffPayload ?? {});
      const eventHash = crypto
        .createHash('sha256')
        .update(`${prevHash}|${eventUuid}|${input.actionType}|${aggUuid}|${diffJson}`)
        .digest('hex');

      const ins = await client.query<AuditEventRow>(
        `INSERT INTO public.audit_trail_events (
           event_uuid, tenant_id, seller_vkn_id, origin_node, shard_id, shard_seq_no,
           occurred_at, business_date, actor_user_id, department_code, screen_code,
           action_type, aggregate_type, aggregate_id, public_diff_jsonb, reason_code,
           prev_event_sha256, event_sha256
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 'PORTAL_NODE_01', 0, $4,
           NOW(), $5::date, $6::uuid, $7, $8,
           $9, $10, $11::uuid, $12::jsonb, $13,
           $14, $15
         )
         RETURNING event_uuid, occurred_at::text, TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                   department_code, screen_code, action_type, aggregate_type, aggregate_id::text,
                   reason_code, public_diff_jsonb`,
        [
          eventUuid,
          tenantUuid,
          vknId,
          nextSeq,
          businessDate,
          actorUuid,
          input.departmentCode.slice(0, 24),
          input.screenCode.slice(0, 24),
          input.actionType.slice(0, 48),
          input.aggregateType.slice(0, 48),
          aggUuid,
          diffJson,
          input.reasonCode?.slice(0, 48) ?? null,
          prevHash,
          eventHash,
        ],
      );
      return ins.rows[0]!;
    });
  }

  public async listAuditEvents(tenantId: string, limit = 80): Promise<AuditEventRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<AuditEventRow>(
        `SELECT event_uuid, occurred_at::text, TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                department_code, screen_code, action_type, aggregate_type, aggregate_id::text,
                reason_code, public_diff_jsonb
         FROM public.audit_trail_events
         WHERE tenant_id = $1::uuid
         ORDER BY occurred_at DESC
         LIMIT $2`,
        [tenantUuid, Math.min(Math.max(1, limit), 200)],
      );
      return res.rows;
    });
  }

  public async issueFolioInvoice(
    tenantId: string,
    input: {
      readonly reservationId: string;
      readonly windowNumber?: number;
      readonly documentType?: 'E_ARSIV' | 'E_FATURA' | 'PROFORMA';
    },
  ): Promise<FolioInvoiceRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const docType = (input.documentType || 'E_ARSIV').toUpperCase();
    const winNo = Math.min(Math.max(1, Math.trunc(input.windowNumber ?? 1)), 8);

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const businessDate = await getTenantBusinessDateTx(client, tenantUuid);
      const vknId = await ensureDefaultVknIdTx(client, tenantUuid);

      const fwRes = await client.query<{ folio_window_id: string; seller_vkn_id: string }>(
        `SELECT folio_window_id, seller_vkn_id FROM public.folio_window
         WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid AND window_number = $3 LIMIT 1`,
        [tenantUuid, input.reservationId, winNo],
      );
      const folioWindowId = fwRes.rows[0]?.folio_window_id ?? null;
      const sellerVknId = fwRes.rows[0]?.seller_vkn_id ?? vknId;

      const cntRes = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.e_document_invoice WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );
      const seqNum = (cntRes.rows[0]?.cnt ?? 0) + 1;
      const year = businessDate.slice(0, 4);
      const invNo = `PNT${year}${String(seqNum).padStart(9, '0')}`;
      const invId = crypto.randomUUID();
      const ettn = crypto.randomUUID();

      const ins = await client.query<FolioInvoiceRow>(
        `INSERT INTO public.e_document_invoice (
           invoice_id, tenant_id, folio_window_id, seller_vkn_id,
           gib_ettn_uuid, document_type, gib_invoice_number, fiscal_document_ts,
           business_date, already_sent_to_gib, refund_workflow_state,
           panoptesh_ext_ref_uid, logo_sync_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid,
           $5::uuid, $6, $7, NOW(),
           $8::date, false, 'NONE',
           $9::uuid, 'PENDING_EXPORT'
         )
         RETURNING invoice_id, folio_window_id, gib_ettn_uuid, document_type,
                   gib_invoice_number, fiscal_document_ts::text,
                   TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                   already_sent_to_gib, logo_sync_status`,
        [invId, tenantUuid, folioWindowId, sellerVknId, ettn, docType, invNo, businessDate, crypto.randomUUID()],
      );

      if (docType !== 'PROFORMA') {
        const gibTarget = docType === 'E_FATURA' ? 'GIB_EFATURA' : 'GIB_EARSIV';
        await client.query(
          `INSERT INTO public.integration_transactional_outbox (
             outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
             payload_jsonb, delivery_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4, $5, $6::jsonb, 'PENDING'
           )
           ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
          [
            crypto.randomUUID(),
            tenantUuid,
            sellerVknId,
            gibTarget,
            `GIB_INV:${invId}`,
            JSON.stringify({
              invoiceId: invId,
              reservationId: input.reservationId,
              folioWindowId,
              gibEttnUuid: ettn,
              gibInvoiceNumber: invNo,
              documentType: docType,
              businessDate,
            }),
          ],
        );
      }

      return ins.rows[0]!;
    });
  }

  public async listFolioInvoices(tenantId: string, limit = 60): Promise<FolioInvoiceRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<FolioInvoiceRow>(
        `SELECT invoice_id, folio_window_id, gib_ettn_uuid, document_type,
                gib_invoice_number, fiscal_document_ts::text,
                TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                already_sent_to_gib, logo_sync_status
         FROM public.e_document_invoice
         WHERE tenant_id = $1::uuid
         ORDER BY fiscal_document_ts DESC
         LIMIT $2`,
        [tenantUuid, Math.min(Math.max(1, limit), 200)],
      );
      return res.rows;
    });
  }

  public async recordOtaSyncLog(
    tenantId: string,
    input: {
      readonly channelCode: string;
      readonly syncDirection: 'OUTBOUND' | 'INBOUND';
      readonly operationType: string;
      readonly httpStatus?: number | null;
      readonly syncStatus?: 'SUCCESS' | 'FAILED' | 'QUEUED';
      readonly referenceCode?: string | null;
      readonly payload?: Record<string, unknown> | null;
      readonly errorMessage?: string | null;
    },
  ): Promise<OtaSyncAuditRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<OtaSyncAuditRow>(
        `INSERT INTO public.ota_sync_audit_log (
           sync_log_id, tenant_id, channel_code, sync_direction, operation_type,
           http_status, sync_status, reference_code, payload_jsonb, error_message
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8, $9::jsonb, $10
         )
         RETURNING sync_log_id, channel_code, sync_direction, operation_type,
                   http_status, sync_status, reference_code, error_message, occurred_at::text`,
        [
          crypto.randomUUID(),
          tenantUuid,
          input.channelCode.trim().toUpperCase().slice(0, 32),
          input.syncDirection,
          input.operationType.trim().toUpperCase().slice(0, 32),
          input.httpStatus ?? 200,
          input.syncStatus ?? 'SUCCESS',
          input.referenceCode?.slice(0, 64) ?? null,
          input.payload ? JSON.stringify(input.payload) : null,
          input.errorMessage ?? null,
        ],
      );
      return res.rows[0]!;
    });
  }

  public async enqueueTemplateMessage(
    tenantId: string,
    input: {
      readonly recipientProfileId: string;
      readonly templateCode: string;
      readonly localeCode?: string;
      readonly channelType?: 'EMAIL' | 'SMS' | 'WHATSAPP';
      readonly originScreenCode?: string;
      readonly variables: Readonly<Record<string, string>>;
    },
  ): Promise<OutboundMessageRow | null> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const tplCode = input.templateCode.trim().toUpperCase();
    const locale = (input.localeCode || 'tr').trim().toLowerCase();
    const channel = (input.channelType || 'EMAIL').trim().toUpperCase();

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const tplRes = await client.query<{ subject_line: string; body_template: string }>(
        `SELECT subject_line, body_template
         FROM public.guest_message_template
         WHERE tenant_id = $1::uuid AND UPPER(template_code) = $2
           AND LOWER(locale_code) = $3 AND UPPER(channel_type) = $4 AND is_active = true
         LIMIT 1`,
        [tenantUuid, tplCode, locale, channel],
      );
      const tpl = tplRes.rows[0];
      if (!tpl) return null;

      const interpolate = (raw: string): string =>
        raw.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_m, k: string) => input.variables[k] ?? '');

      const subject = interpolate(tpl.subject_line);
      const body = interpolate(tpl.body_template);

      const ins = await client.query<OutboundMessageRow>(
        `INSERT INTO public.outbound_iys_message_dispatch_log (
           message_id, tenant_id, recipient_profile_id, origin_screen_code,
           channel_type, message_legal_class, iys_consent_verified,
           template_code, rendered_subject, rendered_body, delivery_status, dispatched_at
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4,
           $5, 'TRANSACTIONAL', true,
           $6, $7, $8, 'QUEUED', NOW()
         )
         RETURNING message_id, recipient_profile_id, channel_type, template_code,
                   rendered_subject, rendered_body, delivery_status, dispatched_at::text`,
        [
          crypto.randomUUID(),
          tenantUuid,
          input.recipientProfileId,
          (input.originScreenCode || 'PMS-01').slice(0, 24),
          channel,
          tplCode,
          subject,
          body,
        ],
      );
      return ins.rows[0] ?? null;
    });
  }

  public async listOutboundMessages(tenantId: string, limit = 50): Promise<OutboundMessageRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<OutboundMessageRow>(
        `SELECT message_id, recipient_profile_id, channel_type, template_code,
                rendered_subject, rendered_body, delivery_status, dispatched_at::text
         FROM public.outbound_iys_message_dispatch_log
         WHERE tenant_id = $1::uuid
         ORDER BY dispatched_at DESC
         LIMIT $2`,
        [tenantUuid, Math.min(Math.max(1, limit), 200)],
      );
      return res.rows;
    });
  }

  public async upsertGroupBlock(
    tenantId: string,
    input: {
      readonly groupCode: string;
      readonly groupName: string;
      readonly arrivalDate: string;
      readonly departureDate: string;
      readonly routingTemplateCode?: string;
    },
  ): Promise<{ readonly group_id: string; readonly group_code: string; readonly group_name: string }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const code = input.groupCode.trim().toUpperCase().slice(0, 32);
    const name = input.groupName.trim() || code;
    const routing = (input.routingTemplateCode || 'ROOM_TAX_TO_MASTER').trim().toUpperCase().slice(0, 32);

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      let cariId = (
        await client.query<{ cari_id: string }>(
          `SELECT cari_id FROM public.crm_corporate_agency_cari WHERE tenant_id = $1::uuid LIMIT 1`,
          [tenantUuid],
        )
      ).rows[0]?.cari_id;
      if (!cariId) {
        cariId = crypto.randomUUID();
        await client.query(
          `INSERT INTO public.crm_corporate_agency_cari (
             cari_id, tenant_id, cari_code, legal_name, cari_type, credit_limit_try, current_ar_balance_try
           ) VALUES ($1::uuid, $2::uuid, 'GRP-DIRECT', 'Direct Group Organizer', 'CORPORATE', 500000.00, 0.00)
           ON CONFLICT DO NOTHING`,
          [cariId, tenantUuid],
        );
      }

      const groupId = crypto.randomUUID();
      const res = await client.query<{ group_id: string; group_code: string; group_name: string }>(
        `INSERT INTO public.group_block_master (
           group_id, tenant_id, group_code, group_name, organizer_cari_id,
           arrival_date, departure_date, block_status, routing_template_code
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4, $5::uuid,
           $6::date, $7::date, 'DEFINITE', $8
         )
         ON CONFLICT (tenant_id, group_code) DO UPDATE SET
           group_name = EXCLUDED.group_name,
           arrival_date = EXCLUDED.arrival_date,
           departure_date = EXCLUDED.departure_date
         RETURNING group_id, group_code, group_name`,
        [groupId, tenantUuid, code, name, cariId, input.arrivalDate, input.departureDate, routing],
      );
      return res.rows[0]!;
    });
  }

  public async listChildAgeBrackets(tenantId: string): Promise<
    readonly {
      readonly bracket_id: string;
      readonly bracket_code: string;
      readonly min_months: number;
      readonly max_months: number;
      readonly discount_percent: number;
      readonly first_child_free: boolean;
    }[]
  > {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{
        bracket_id: string;
        bracket_code: string;
        min_months: number;
        max_months: number;
        discount_percent: string;
        first_child_free: boolean;
      }>(
        `SELECT bracket_id, bracket_code, min_months, max_months, discount_percent::text, first_child_free
         FROM public.rms_child_age_bracket
         WHERE tenant_id = $1::uuid AND is_active = true
         ORDER BY min_months ASC`,
        [tenantUuid],
      );
      return res.rows.map((r) => ({
        bracket_id: r.bracket_id,
        bracket_code: r.bracket_code,
        min_months: r.min_months,
        max_months: r.max_months,
        discount_percent: Number(r.discount_percent) || 0,
        first_child_free: r.first_child_free,
      }));
    });
  }

  public async listSpaBathSlots(tenantId: string): Promise<
    readonly {
      readonly slot_id: string;
      readonly slot_code: string;
      readonly bath_name: string;
      readonly time_window_label: string;
      readonly duration_minutes: number;
      readonly price_try: string;
      readonly thermal_temp_c: string;
    }[]
  > {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{
        slot_id: string;
        slot_code: string;
        bath_name: string;
        time_window_label: string;
        duration_minutes: number;
        price_try: string;
        thermal_temp_c: string;
      }>(
        `SELECT slot_id, slot_code, bath_name, time_window_label, duration_minutes,
                price_try::text, thermal_temp_c::text
         FROM public.spa_bath_slot_schedule
         WHERE tenant_id = $1::uuid AND is_active = true
         ORDER BY slot_code ASC`,
        [tenantUuid],
      );
      return res.rows;
    });
  }

  public async listPosMenuAndTables(tenantId: string): Promise<{
    readonly menuItems: readonly {
      readonly plu_id: string;
      readonly plu_code: string;
      readonly item_name_tr: string;
      readonly kds_station_code: string;
      readonly sale_price_try: string;
      readonly tax_type_code: string;
      readonly is_alcoholic_beverage: boolean;
    }[];
    readonly diningTables: readonly {
      readonly table_id: string;
      readonly table_number: string;
      readonly max_seats: number;
      readonly table_state: string;
    }[];
  }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const [mRes, tRes] = await Promise.all([
        client.query<{
          plu_id: string;
          plu_code: string;
          item_name_tr: string;
          kds_station_code: string;
          sale_price_try: string;
          tax_type_code: string;
          is_alcoholic_beverage: boolean;
        }>(
          `SELECT plu_id, plu_code, item_name_tr, kds_station_code, sale_price_try::text, tax_type_code, is_alcoholic_beverage
           FROM public.pos_menu_plu_item
           WHERE tenant_id = $1::uuid
           ORDER BY plu_code ASC LIMIT 200`,
          [tenantUuid],
        ),
        client.query<{
          table_id: string;
          table_number: string;
          max_seats: number;
          table_state: string;
        }>(
          `SELECT table_id, table_number, max_seats, table_state
           FROM public.pos_dining_table
           WHERE tenant_id = $1::uuid
           ORDER BY table_number ASC LIMIT 200`,
          [tenantUuid],
        ),
      ]);
      return { menuItems: mRes.rows, diningTables: tRes.rows };
    });
  }

  /**
   * Queries real PostgreSQL tables powering the Guest & Co-Owner SuperApp (:4103):
   * - spa_bath_slot_schedule
   * - timeshare_deed_contract
   * - hoa_aidat_installment_accrual
   * - rental_pool_consignment_payout
   * - hoa_assembly_agenda_item
   */
  async getGuestSuperAppLiveSnapshot(
    tenantId: string,
    scope?: {
      readonly reservationId?: string | undefined;
      readonly guestProfileId?: string | undefined;
      readonly ownerProfileId?: string | undefined;
    },
  ): Promise<{
    readonly spaSlots: readonly {
      readonly slot_id: string;
      readonly slot_code: string;
      readonly bath_name: string;
      readonly time_window_label: string;
      readonly duration_minutes: number;
      readonly price_try: string;
      readonly thermal_temp_c: string;
    }[];
    readonly deedContracts: readonly {
      readonly ts_contract_id: string;
      readonly contract_no: string;
      readonly annual_period_no: number;
      readonly period_nights: number;
      readonly tapu_unit_share_num: number;
      readonly tapu_unit_share_den: number;
      readonly contract_status: string;
      readonly tapu_tescil_no: string | null;
      readonly unit_id?: string | null;
      readonly unit_number?: string | null;
      readonly signed_at?: string | null;
    }[];
    readonly aidatAccruals: readonly {
      readonly aidat_id: string;
      readonly ts_contract_id: string;
      readonly due_date: string;
      readonly principal_amount_try: string;
      readonly paid_principal_try: string;
      readonly simple_delay_comp_try: string;
    }[];
    readonly rentalPayouts: readonly {
      readonly payout_id: string;
      readonly ts_contract_id: string;
      readonly fiscal_year: number;
      readonly gross_room_revenue_try: string;
      readonly operator_mgmt_share_try: string;
      readonly gvk_stopaj_amount_try: string;
      readonly net_bank_payout_try: string;
      readonly mahsup_settlement_status: string | null;
    }[];
    readonly agendaItems: readonly {
      readonly agenda_item_id: string;
      readonly agenda_code: string;
      readonly fiscal_year: number;
      readonly resolution_title: string;
      readonly quorum_requirement: string;
      readonly resolution_status: string;
    }[];
    readonly savedCardTokens: readonly {
      readonly payment_token_ref: string;
      readonly reservation_id: string | null;
      readonly vpos_gateway_code: string | null;
      readonly payment_method: string | null;
    }[];
  }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const scopedReservationId =
      scope?.reservationId && uuidRe.test(scope.reservationId.trim()) ? scope.reservationId.trim() : null;
    const scopedGuestProfileId =
      scope?.guestProfileId && uuidRe.test(scope.guestProfileId.trim()) ? scope.guestProfileId.trim() : null;
    const scopedOwnerProfileId =
      scope?.ownerProfileId && uuidRe.test(scope.ownerProfileId.trim()) ? scope.ownerProfileId.trim() : null;

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const [slotsRes, deedsRes, aidatRes, payoutRes, agendaRes, savedTokensRes] = await Promise.all([
        client.query<{
          slot_id: string;
          slot_code: string;
          bath_name: string;
          time_window_label: string;
          duration_minutes: number;
          price_try: string;
          thermal_temp_c: string;
        }>(
          `SELECT slot_id, slot_code, bath_name, time_window_label, duration_minutes, price_try::text, thermal_temp_c::text
           FROM public.spa_bath_slot_schedule
           WHERE tenant_id = $1::uuid AND is_active = true
           ORDER BY slot_code ASC LIMIT 100`,
          [tenantUuid],
        ),
        scopedOwnerProfileId
          ? client.query<{
              ts_contract_id: string;
              contract_no: string;
              annual_period_no: number;
              period_nights: number;
              tapu_unit_share_num: number;
              tapu_unit_share_den: number;
              contract_status: string;
              tapu_tescil_no: string | null;
              unit_id: string | null;
              unit_number: string | null;
              signed_at: string | null;
            }>(
              `SELECT d.ts_contract_id::text, d.contract_no, d.annual_period_no, d.period_nights,
                      d.tapu_unit_share_num, d.tapu_unit_share_den, d.contract_status, d.tapu_tescil_no,
                      d.unit_id::text, u.unit_number, d.signed_at::text
               FROM public.timeshare_deed_contract d
               LEFT JOIN public.physical_unit u
                 ON u.unit_id = d.unit_id AND u.tenant_id = d.tenant_id
               WHERE d.tenant_id = $1::uuid
                 AND d.buyer_profile_id = $2::uuid
               ORDER BY d.signed_at DESC LIMIT 50`,
              [tenantUuid, scopedOwnerProfileId],
            )
          : Promise.resolve({ rows: [] }),
        scopedOwnerProfileId
          ? client.query<{
              aidat_id: string;
              ts_contract_id: string;
              due_date: string;
              principal_amount_try: string;
              paid_principal_try: string;
              simple_delay_comp_try: string;
            }>(
              `SELECT a.aidat_id::text, a.ts_contract_id::text, a.due_date::text, a.principal_amount_try::text,
                      a.paid_principal_try::text, a.simple_delay_comp_try::text
               FROM public.hoa_aidat_installment_accrual a
               INNER JOIN public.timeshare_deed_contract d
                 ON d.ts_contract_id = a.ts_contract_id AND d.tenant_id = a.tenant_id
               WHERE a.tenant_id = $1::uuid
                 AND d.buyer_profile_id = $2::uuid
               ORDER BY a.due_date DESC LIMIT 50`,
              [tenantUuid, scopedOwnerProfileId],
            )
          : Promise.resolve({ rows: [] }),
        scopedOwnerProfileId
          ? client.query<{
              payout_id: string;
              ts_contract_id: string;
              fiscal_year: number;
              gross_room_revenue_try: string;
              operator_mgmt_share_try: string;
              gvk_stopaj_amount_try: string;
              net_bank_payout_try: string;
              mahsup_settlement_status: string | null;
            }>(
              `SELECT p.payout_id::text, p.ts_contract_id::text, p.fiscal_year, p.gross_room_revenue_try::text,
                      p.operator_mgmt_share_try::text, p.gvk_stopaj_amount_try::text,
                      p.net_bank_payout_try::text, p.mahsup_settlement_status
               FROM public.rental_pool_consignment_payout p
               INNER JOIN public.timeshare_deed_contract d
                 ON d.ts_contract_id = p.ts_contract_id AND d.tenant_id = p.tenant_id
               WHERE p.tenant_id = $1::uuid
                 AND d.buyer_profile_id = $2::uuid
               ORDER BY p.fiscal_year DESC LIMIT 50`,
              [tenantUuid, scopedOwnerProfileId],
            )
          : Promise.resolve({ rows: [] }),
        client.query<{
          agenda_item_id: string;
          agenda_code: string;
          fiscal_year: number;
          resolution_title: string;
          quorum_requirement: string;
          resolution_status: string;
        }>(
          `SELECT agenda_item_id, agenda_code, fiscal_year, resolution_title, quorum_requirement, resolution_status
           FROM public.hoa_assembly_agenda_item
           WHERE tenant_id = $1::uuid AND is_active = true
           ORDER BY fiscal_year DESC, agenda_code ASC LIMIT 50`,
          [tenantUuid],
        ),
        scopedReservationId || scopedGuestProfileId || scopedOwnerProfileId
          ? client.query<{
              payment_token_ref: string;
              reservation_id: string | null;
              vpos_gateway_code: string | null;
              payment_method: string | null;
            }>(
              `SELECT DISTINCT ON (p.payment_token_ref)
                      p.payment_token_ref,
                      p.reservation_id::text,
                      p.vpos_gateway_code,
                      p.payment_method
                 FROM public.pay_by_link_intent p
                 LEFT JOIN public.reservation_master rm
                   ON rm.reservation_id = p.reservation_id AND rm.tenant_id = p.tenant_id
                WHERE p.tenant_id = $1::uuid
                  AND p.payment_token_ref IS NOT NULL
                  AND BTRIM(p.payment_token_ref) <> ''
                  AND COALESCE(p.payment_method, '') <> 'EFT_IBAN_REF'
                  AND (
                    ($2::uuid IS NOT NULL AND p.reservation_id = $2::uuid)
                    OR ($3::uuid IS NOT NULL AND rm.primary_profile_id = $3::uuid)
                    OR ($4::uuid IS NOT NULL AND p.owner_profile_id = $4::uuid)
                  )
                ORDER BY p.payment_token_ref, p.created_at DESC
                LIMIT 20`,
              [tenantUuid, scopedReservationId, scopedGuestProfileId, scopedOwnerProfileId],
            )
          : Promise.resolve({ rows: [] }),
      ]);
      return {
        spaSlots: slotsRes.rows,
        deedContracts: deedsRes.rows,
        aidatAccruals: aidatRes.rows,
        rentalPayouts: payoutRes.rows,
        agendaItems: agendaRes.rows,
        savedCardTokens: savedTokensRes.rows,
      };
    });
  }

  /**
   * Queries real PostgreSQL tables powering the Staff Mobile PWA (:4102):
   * - valet_vehicle_custody
   * - pool_thermal_water_quality_log
   * - pos_menu_plu_item (minibar SKUs)
   */
  async getStaffPwaLiveSnapshot(tenantId: string): Promise<{
    readonly valetVehicles: readonly {
      readonly valet_ticket_id: string;
      readonly license_plate: string;
      readonly parking_bay_code: string;
      readonly key_safe_hook_no: number;
      readonly ev_kwh_delivered: string;
      readonly valet_status: string;
    }[];
    readonly poolLogs: readonly {
      readonly water_log_id: string;
      readonly basin_code: string;
      readonly basin_regime_type: string;
      readonly water_temp_celsius: string;
      readonly ph_value: string;
      readonly free_chlorine_ppm: string | null;
      readonly combined_chlorine_ppm: string;
      readonly orp_mv: number;
      readonly tested_at: string;
    }[];
    readonly minibarSkus: readonly {
      readonly plu_id: string;
      readonly plu_code: string;
      readonly item_name_tr: string;
      readonly sale_price_try: string;
      readonly tax_type_code: string;
      readonly is_minibar_sku: boolean;
    }[];
  }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const [valetRes, poolRes, minibarRes] = await Promise.all([
        client.query<{
          valet_ticket_id: string;
          license_plate: string;
          parking_bay_code: string;
          key_safe_hook_no: number;
          ev_kwh_delivered: string;
          valet_status: string;
        }>(
          `SELECT valet_ticket_id, license_plate, parking_bay_code, key_safe_hook_no, ev_kwh_delivered::text, valet_status
           FROM public.valet_vehicle_custody
           WHERE tenant_id = $1::uuid
           ORDER BY valet_ticket_id DESC LIMIT 100`,
          [tenantUuid],
        ),
        client.query<{
          water_log_id: string;
          basin_code: string;
          basin_regime_type: string;
          water_temp_celsius: string;
          ph_value: string;
          free_chlorine_ppm: string | null;
          combined_chlorine_ppm: string;
          orp_mv: number;
          tested_at: string;
        }>(
          `SELECT DISTINCT ON (basin_code)
             water_log_id, basin_code, basin_regime_type, water_temp_celsius::text,
             ph_value::text, free_chlorine_ppm::text, combined_chlorine_ppm::text, orp_mv, tested_at::text
           FROM public.pool_thermal_water_quality_log
           WHERE tenant_id = $1::uuid
           ORDER BY basin_code ASC, tested_at DESC LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{
          plu_id: string;
          plu_code: string;
          item_name_tr: string;
          sale_price_try: string;
          tax_type_code: string;
          is_minibar_sku: boolean;
        }>(
          `SELECT plu_id, plu_code, item_name_tr, sale_price_try::text, tax_type_code, is_minibar_sku
           FROM public.pos_menu_plu_item
           WHERE tenant_id = $1::uuid AND is_minibar_sku = true
           ORDER BY plu_code ASC LIMIT 100`,
          [tenantUuid],
        ),
      ]);
      return {
        valetVehicles: valetRes.rows,
        poolLogs: poolRes.rows,
        minibarSkus: minibarRes.rows,
      };
    });
  }
}
