/**
 * Wave-19 Sprint 02 (P0-3 / P1-9) — shared POS ÖKC Tahsilat persistence helpers.
 *
 * Used by BOTH POS producers (apps/pos-kds-terminal and the portal-embedded POS) so the VUK 598
 * payment-only Tahsilat enqueue, the D3-safe card evidence and the post-commit outbox finalisation
 * have exactly one implementation. Zero defaults: every field is explicit and fails closed.
 */
import type { OkcTahsilatRequestV1 } from '@panoptesh/contracts';
import type { DatabaseQueryClient } from './read-replica.js';
import { toDeterministicUuid } from './live-postgres-write-through-adapter.js';

export const POS_CARD_MASK_D3_RE = /^([0-9]{6})?[*Xx]{2,9}[0-9]{4}$/;
export type PosCardAuthSource = 'OKC_TAHSILAT' | 'STANDALONE_BANK_POS_MANUAL' | 'ORCHESTRATOR';

export interface PosCardAuthEvidence {
  readonly amountTry: string;
  readonly bankAuthCode: string;
  readonly hostRef: string;
  readonly terminalId: string;
  readonly batchNo: string;
  readonly stan: string;
  readonly cardMask: string;
  readonly source: PosCardAuthSource;
}

export type PosCardAuthParseResult =
  | { readonly ok: true; readonly evidence: readonly PosCardAuthEvidence[]; readonly supervisorActorId: string | null }
  | { readonly ok: false; readonly status: number; readonly error: string; readonly message: string };

/**
 * Parses `cardAuthorizations[]` / `cardAuthorization` from a settle-check body and verifies
 * sum(evidence) == CARD tender total. STANDALONE_BANK_POS_MANUAL requires a supervisor, resolved by
 * `resolveSupervisor` (returns a verified actor id or null => 403 SUPERVISOR_PIN_REQUIRED).
 */
export async function parsePosCardAuthEvidence(
  body: Record<string, unknown>,
  cardTenderTotalTry: string,
  opts: {
    readonly existingSupervisorActorId: string | null;
    readonly resolveSupervisor: (raw: Record<string, unknown>) => Promise<string | null>;
  },
): Promise<PosCardAuthParseResult> {
  const rawAuths: unknown[] = Array.isArray(body['cardAuthorizations'])
    ? (body['cardAuthorizations'] as unknown[])
    : body['cardAuthorization'] && typeof body['cardAuthorization'] === 'object'
      ? [body['cardAuthorization']]
      : [];
  if (rawAuths.length === 0) {
    return {
      ok: false,
      status: 422,
      error: 'CARD_AUTH_EVIDENCE_REQUIRED',
      message:
        'A CARD tender requires bank authorization evidence (bankAuthCode, hostRef, terminalId, batchNo, stan, cardMask, source).',
    };
  }
  const evidence: PosCardAuthEvidence[] = [];
  let supervisorActorId = opts.existingSupervisorActorId;
  let evidenceSum = 0;
  for (const rawAuth of rawAuths) {
    const a = (rawAuth && typeof rawAuth === 'object' ? rawAuth : {}) as Record<string, unknown>;
    const text = (k: string): string => String(a[k] ?? '').trim();
    const source = text('source').toUpperCase();
    const cardMask = text('cardMask');
    const amountRaw = text('amountTry');
    if (
      !text('bankAuthCode') ||
      !text('hostRef') ||
      !text('terminalId') ||
      !text('batchNo') ||
      !text('stan') ||
      !cardMask ||
      !/^\d+(\.\d{1,2})?$/.test(amountRaw) ||
      !['OKC_TAHSILAT', 'STANDALONE_BANK_POS_MANUAL', 'ORCHESTRATOR'].includes(source)
    ) {
      return {
        ok: false,
        status: 422,
        error: 'CARD_AUTH_EVIDENCE_REQUIRED',
        message:
          'Every card authorization needs amountTry, bankAuthCode, hostRef, terminalId, batchNo, stan, cardMask and a valid source.',
      };
    }
    if (!POS_CARD_MASK_D3_RE.test(cardMask)) {
      return {
        ok: false,
        status: 422,
        error: 'CARD_AUTH_EVIDENCE_INVALID',
        message: 'cardMask must be at most BIN6 + masked digits + last4 (D3: a full PAN is never accepted).',
      };
    }
    if (source === 'STANDALONE_BANK_POS_MANUAL') {
      const sup = supervisorActorId ?? (await opts.resolveSupervisor(a));
      if (!sup) {
        return {
          ok: false,
          status: 403,
          error: 'SUPERVISOR_PIN_REQUIRED',
          message: 'STANDALONE_BANK_POS_MANUAL card evidence requires a supervisor actor and PIN.',
        };
      }
      supervisorActorId = sup;
    }
    const amountKurus = Math.round(Number(amountRaw) * 100);
    evidenceSum += amountKurus;
    evidence.push({
      amountTry: (amountKurus / 100).toFixed(2),
      bankAuthCode: text('bankAuthCode'),
      hostRef: text('hostRef'),
      terminalId: text('terminalId'),
      batchNo: text('batchNo'),
      stan: text('stan'),
      cardMask,
      source: source as PosCardAuthSource,
    });
  }
  if (evidenceSum !== Math.round(Number(cardTenderTotalTry) * 100)) {
    return {
      ok: false,
      status: 422,
      error: 'CARD_AUTH_EVIDENCE_REQUIRED',
      message: `Card authorization evidence (${(evidenceSum / 100).toFixed(2)}) must equal the CARD tender total (${cardTenderTotalTry}).`,
    };
  }
  return { ok: true, evidence, supervisorActorId };
}

/** Inserts the Tahsilat outbox row INSIDE the settlement transaction (2-minute replay hold window). */
export async function enqueueTahsilatOutboxTx(
  client: DatabaseQueryClient,
  args: {
    readonly tenantUuid: string;
    readonly sellerVknId: string;
    readonly checkId: string;
    readonly subCheckId?: string | undefined;
    readonly tahsilat: OkcTahsilatRequestV1;
  },
): Promise<string> {
  const outboxId = toDeterministicUuid(
    `gmp3_fiscal_outbox:${args.tenantUuid}`,
    `${args.checkId}:${args.subCheckId ?? 'FULL'}`,
  );
  await client.query(
    `INSERT INTO public.integration_transactional_outbox (
       outbox_id, tenant_id, seller_vkn_id, target_system,
       idempotency_key, payload_jsonb, delivery_status, next_retry_at
     ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'GMP3_FISCAL_RECEIPT', $4, $5::jsonb, 'PENDING', NOW() + INTERVAL '2 minutes')
     ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
    [
      outboxId,
      args.tenantUuid,
      args.sellerVknId,
      `gmp3_receipt:${args.checkId}${args.subCheckId ? `:${args.subCheckId}` : ''}`,
      JSON.stringify(args.tahsilat),
    ],
  );
  return outboxId;
}

export async function insertPosCardAuthEvidenceTx(
  client: DatabaseQueryClient,
  args: {
    readonly tenantUuid: string;
    readonly posCheckId: string;
    readonly subCheckId?: string | undefined;
    readonly capturedBy: string;
    readonly supervisorUuid: string | null;
    readonly evidence: readonly PosCardAuthEvidence[];
  },
): Promise<void> {
  for (const auth of args.evidence) {
    await client.query(
      `INSERT INTO public.pos_tender_authorization (
         tenant_id, pos_check_id, sub_check_code, tender_type, amount_try, bank_auth_code, host_ref,
         terminal_id, batch_no, stan, card_mask, source, captured_by, supervisor_id
       ) VALUES ($1::uuid, $2::uuid, $3, 'CARD', $4::numeric(18,2), $5, $6, $7, $8, $9, $10, $11, $12::uuid, $13::uuid)`,
      [
        args.tenantUuid,
        args.posCheckId,
        args.subCheckId ?? null,
        auth.amountTry,
        auth.bankAuthCode,
        auth.hostRef,
        auth.terminalId,
        auth.batchNo,
        auth.stan,
        auth.cardMask,
        auth.source,
        args.capturedBy,
        auth.source === 'STANDALONE_BANK_POS_MANUAL' ? args.supervisorUuid : null,
      ],
    );
  }
}

/** Post-commit: reflect the live device attempt on header + outbox. A crash before this leaves a PENDING row. */
export async function finalizeTahsilatAttemptTx(
  client: DatabaseQueryClient,
  args: {
    readonly tenantUuid: string;
    readonly posCheckId: string;
    readonly outboxId: string | null;
    readonly fiscalSyncStatus: string;
    readonly okcReceiptNo: string | null;
    readonly offlineError?: string | undefined;
    readonly rejectedError?: string | undefined;
  },
): Promise<void> {
  await client.query(
    `UPDATE public.pos_check_header
        SET gmp3_okc_receipt_no = COALESCE($2, gmp3_okc_receipt_no),
            fiscal_sync_status = $3
      WHERE tenant_id = $1::uuid AND pos_check_id = $4::uuid`,
    [args.tenantUuid, args.okcReceiptNo, args.fiscalSyncStatus, args.posCheckId],
  );
  if (!args.outboxId) return;
  if (args.fiscalSyncStatus === 'SYNCED') {
    await client.query(
      `UPDATE public.integration_transactional_outbox
          SET delivery_status = 'ACK_CONFIRMED', provider_ack_ref = $3, transport_mode = 'LIVE_HTTP',
              dispatched_at = NOW(), last_error_detail = NULL
        WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid AND delivery_status = 'PENDING'`,
      [args.tenantUuid, args.outboxId, args.okcReceiptNo],
    );
  } else if (args.fiscalSyncStatus === 'FISCAL_REJECTED') {
    await client.query(
      `UPDATE public.integration_transactional_outbox
          SET delivery_status = 'DEAD_LETTER', last_error_detail = $3
        WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid AND delivery_status = 'PENDING'`,
      [args.tenantUuid, args.outboxId, `FISCAL_REJECTED:${args.rejectedError ?? 'OKC_REJECTED'}`.slice(0, 1000)],
    );
  } else if (args.offlineError) {
    await client.query(
      `UPDATE public.integration_transactional_outbox
          SET last_error_detail = $3
        WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid AND delivery_status = 'PENDING'`,
      [args.tenantUuid, args.outboxId, args.offlineError.slice(0, 1000)],
    );
  }
}
