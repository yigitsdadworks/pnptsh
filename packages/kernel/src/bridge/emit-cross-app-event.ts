import { randomUUID } from 'node:crypto';
import { signBridgeEventWithHeaders } from '../policy/staff-auth-verifier.js';

/**
 * Wave-19 S1 (P1-2): single shared cross-app bridge emitter.
 *  - deterministic eventId derived from the domain mutation (receiver dedup is meaningful)
 *  - bounded 3x retry (network / 5xx / 429 only), never on 4xx
 *  - structured BRIDGE_AUTH_REJECTED log on 401
 *  - fails closed when a bridge URL is configured without PANOPTESH_BRIDGE_HMAC_SECRET (never unsigned)
 */

export interface CrossAppEventEnvelope {
  readonly eventId: string;
  readonly sourceApp: string;
  readonly eventType: string;
  readonly tenantId: string;
  readonly occurredAtIso: string;
  readonly payload: Record<string, unknown>;
}

export interface BridgeDeliveryCounters {
  ok: number;
  retry: number;
  failed: number;
  auth_rejected: number;
}

export const bridgeDeliveryCounters: BridgeDeliveryCounters = {
  ok: 0,
  retry: 0,
  failed: 0,
  auth_rejected: 0,
};

export function snapshotBridgeDeliveryMetrics(): Record<string, number> {
  return {
    bridge_delivery_ok_total: bridgeDeliveryCounters.ok,
    bridge_delivery_retry_total: bridgeDeliveryCounters.retry,
    bridge_delivery_failed_total: bridgeDeliveryCounters.failed,
    bridge_delivery_auth_rejected_total: bridgeDeliveryCounters.auth_rejected,
  };
}

export function resetBridgeDeliveryCountersForTests(): void {
  bridgeDeliveryCounters.ok = 0;
  bridgeDeliveryCounters.retry = 0;
  bridgeDeliveryCounters.failed = 0;
  bridgeDeliveryCounters.auth_rejected = 0;
}

export class BridgeSecretRequiredError extends Error {
  public readonly code = 'BRIDGE_SECRET_REQUIRED';
  constructor() {
    super(
      'BRIDGE_SECRET_REQUIRED: a portal bridge URL is configured but PANOPTESH_BRIDGE_HMAC_SECRET is missing; unsigned bridge events are never sent.',
    );
    this.name = 'BridgeSecretRequiredError';
  }
}

/** Throws BRIDGE_SECRET_REQUIRED when a bridge URL is set without a signing secret. */
export function assertBridgeSecretConfigured(
  bridgeUrl: string | undefined | null,
  secret: string | undefined | null,
): void {
  if (bridgeUrl && bridgeUrl.trim() && !(secret && secret.trim())) {
    throw new BridgeSecretRequiredError();
  }
}

function pickString(payload: Record<string, unknown>, key: string): string {
  const v = payload[key];
  return typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '';
}

/**
 * Domain key of a mutation: an immutable business identifier (postingId, workOrderId,
 * bookingId, checkId[:subCheckId] for POS check lifecycle). Events with no immutable
 * identifier get a random UUID (never a reused key, so legitimate repeats are not deduped).
 */
export function resolveBridgeDomainKey(eventType: string, payload: Record<string, unknown>): string {
  const nested = (k: string): Record<string, unknown> =>
    typeof payload[k] === 'object' && payload[k] !== null ? (payload[k] as Record<string, unknown>) : {};
  const posting = nested('posting');
  const postingId = pickString(payload, 'postingId') || pickString(posting, 'postingId');
  if (postingId) return postingId;
  const workOrderId = pickString(payload, 'workOrderId');
  if (workOrderId) return workOrderId;
  const bookingId = pickString(payload, 'bookingId');
  if (bookingId) return bookingId;
  if (eventType === 'POS_CHECK_SETTLED' || eventType === 'POS_CHECK_OPENED') {
    const check = nested('check');
    const checkId = pickString(payload, 'checkId') || pickString(check, 'checkId');
    if (checkId) {
      const sub = pickString(payload, 'subCheckId') || pickString(check, 'subCheckId');
      return sub ? `${checkId}:${sub}` : checkId;
    }
  }
  return randomUUID();
}

export function buildCrossAppEventId(
  sourceApp: string,
  eventType: string,
  payload: Record<string, unknown>,
): string {
  return `${sourceApp}:${eventType}:${resolveBridgeDomainKey(eventType, payload)}`;
}

export interface BridgeEmitterConfig {
  readonly bridgeUrl: string;
  readonly secret: string | undefined;
  readonly fetchImpl?: typeof fetch;
  readonly sleepMs?: (ms: number) => Promise<void>;
  /** Backoff before retry n (default 500 / 2000 / 8000 ms, +-20 % jitter). */
  readonly backoffMs?: readonly number[];
  readonly log?: (level: 'error' | 'warn', record: Record<string, unknown>) => void;
}

export interface BridgeAttemptResult {
  readonly ok: boolean;
  readonly status: number | null;
  readonly retryable: boolean;
}

export interface BridgeDeliveryResult {
  readonly ok: boolean;
  readonly attempts: number;
  readonly lastStatus: number | null;
}

const DEFAULT_BACKOFF_MS: readonly number[] = [500, 2000, 8000];

function defaultLog(level: 'error' | 'warn', record: Record<string, unknown>): void {
  const line = JSON.stringify(record);
  if (level === 'error') console.error(line);
  else console.warn(line);
}

/**
 * Starts delivery. `first` resolves after the first attempt (callers may await it);
 * `done` resolves after all bounded retries (callers must NOT await it on the request path).
 */
export function startCrossAppEventDelivery(
  event: CrossAppEventEnvelope,
  cfg: BridgeEmitterConfig,
): { readonly first: Promise<BridgeAttemptResult>; readonly done: Promise<BridgeDeliveryResult> } {
  assertBridgeSecretConfigured(cfg.bridgeUrl, cfg.secret);
  const secret = cfg.secret!.trim();
  const fetchImpl = cfg.fetchImpl ?? fetch;
  const sleep = cfg.sleepMs ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const backoff = cfg.backoffMs ?? DEFAULT_BACKOFF_MS;
  const log = cfg.log ?? defaultLog;
  const targetUrl = `${cfg.bridgeUrl.replace(/\/+$/, '')}/api/bridge/cross-app-event`;
  const rawPayload = JSON.stringify(event);
  const maxAttempts = 1 + Math.min(3, backoff.length);

  const attemptOnce = async (): Promise<BridgeAttemptResult> => {
    try {
      const res = await fetchImpl(targetUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...signBridgeEventWithHeaders(rawPayload, secret) },
        body: rawPayload,
      });
      if (res.ok) return { ok: true, status: res.status, retryable: false };
      return {
        ok: false,
        status: res.status,
        retryable: res.status >= 500 || res.status === 429,
      };
    } catch {
      return { ok: false, status: null, retryable: true };
    }
  };

  let resolveFirst!: (r: BridgeAttemptResult) => void;
  const first = new Promise<BridgeAttemptResult>((r) => {
    resolveFirst = r;
  });

  const done = (async (): Promise<BridgeDeliveryResult> => {
    let attempts = 0;
    let last: BridgeAttemptResult = { ok: false, status: null, retryable: true };
    while (attempts < maxAttempts) {
      if (attempts > 0) {
        bridgeDeliveryCounters.retry += 1;
        const base = backoff[attempts - 1] ?? 0;
        await sleep(Math.round(base * (0.8 + Math.random() * 0.4)));
      }
      attempts += 1;
      last = await attemptOnce();
      if (attempts === 1) resolveFirst(last);
      if (last.ok) {
        bridgeDeliveryCounters.ok += 1;
        return { ok: true, attempts, lastStatus: last.status };
      }
      if (last.status === 401) {
        bridgeDeliveryCounters.auth_rejected += 1;
        log('error', {
          event: 'BRIDGE_AUTH_REJECTED',
          eventId: event.eventId,
          eventType: event.eventType,
          sourceApp: event.sourceApp,
          status: 401,
        });
        break;
      }
      if (!last.retryable) break;
    }
    bridgeDeliveryCounters.failed += 1;
    log('error', {
      event: 'BRIDGE_DELIVERY_FAILED',
      eventId: event.eventId,
      eventType: event.eventType,
      sourceApp: event.sourceApp,
      attempts,
      lastStatus: last.status,
    });
    return { ok: false, attempts, lastStatus: last.status };
  })();

  return { first, done };
}

/** Test harness explicit mode: RAM-only ledger/work-order success is allowed only here. */
export function isExplicitRamTestMode(): boolean {
  return process.env['VITEST'] === 'true' || process.env['PANOPTESH_TEST_HARNESS'] === 'true';
}
