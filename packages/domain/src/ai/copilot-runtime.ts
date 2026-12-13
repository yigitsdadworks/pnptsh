import { scrubCopilotOutputPii, type TurnState } from '../intelligence/panoptesh-plane-and-copilot.js';

export interface LocalLlmClientConfig {
  readonly baseUrl?: string | undefined;
  readonly model?: string | undefined;
  readonly apiKey?: string | undefined;
  readonly timeoutMs?: number | undefined;
  readonly fetchImpl?: typeof fetch | undefined;
}

export interface LocalLlmHealthStatus {
  readonly healthy: boolean;
  readonly configured: boolean;
  readonly statusCode: 200 | 503;
  readonly errorCode: 'OK' | 'LOCAL_LLM_UNAVAILABLE';
  readonly baseUrl: string | null;
  readonly endpoint: string | null;
  readonly resolvedModel: string | null;
  readonly availableModels: readonly string[];
  readonly reason?: string | undefined;
  readonly checkedAtIso: string;
}

export interface LocalLlmChatMessage {
  readonly role: 'system' | 'user' | 'assistant';
  readonly content: string;
}

export interface LocalLlmChatCompletionRequest {
  readonly messages: readonly LocalLlmChatMessage[];
  readonly model?: string | undefined;
  readonly temperature?: number | undefined;
  readonly maxTokens?: number | undefined;
}

export interface LocalLlmChatCompletionResult {
  readonly model: string;
  readonly content: string;
  readonly usage: {
    readonly promptTokens: number;
    readonly completionTokens: number;
    readonly totalTokens: number;
  } | null;
}

export class LocalLlmUnavailableError extends Error {
  public readonly statusCode = 503;
  public readonly code = 'LOCAL_LLM_UNAVAILABLE';

  public constructor(message: string) {
    super(message);
    this.name = 'LocalLlmUnavailableError';
  }
}

function normalizeLlmUrls(rawBaseUrl: string | undefined): {
  baseUrl: string;
  v1BaseUrl: string;
  rootBaseUrl: string;
} | null {
  const trimmed = (rawBaseUrl ?? '').trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  if (!/^https?:\/\//i.test(trimmed)) return null;
  const v1BaseUrl = trimmed.endsWith('/v1') ? trimmed : `${trimmed}/v1`;
  const rootBaseUrl = trimmed.endsWith('/v1') ? trimmed.slice(0, -3) : trimmed;
  return { baseUrl: trimmed, v1BaseUrl, rootBaseUrl };
}

export function resolveLocalLlmConfig(
  overrides?: LocalLlmClientConfig,
): {
  readonly baseUrl: string | undefined;
  readonly model: string | undefined;
  readonly apiKey: string | undefined;
  readonly timeoutMs: number;
  readonly fetchImpl: typeof fetch;
} {
  return {
    baseUrl: overrides?.baseUrl ?? process.env['PANOPTES_LOCAL_LLM_BASE_URL'],
    model: overrides?.model ?? process.env['PANOPTES_LOCAL_LLM_MODEL'],
    apiKey: overrides?.apiKey ?? process.env['PANOPTES_LOCAL_LLM_API_KEY'],
    timeoutMs:
      typeof overrides?.timeoutMs === 'number' && overrides.timeoutMs > 0
        ? overrides.timeoutMs
        : 2500,
    fetchImpl: overrides?.fetchImpl ?? fetch,
  };
}

/**
 * Probes the configured OpenAI-compatible / vLLM local inference server via `/v1/models`
 * (falling back to `/health` if `/v1/models` returns 404).
 * Never assumes health: returns `{ healthy: false, statusCode: 503, errorCode: 'LOCAL_LLM_UNAVAILABLE' }`
 * whenever `PANOPTES_LOCAL_LLM_BASE_URL` is unset, invalid, unreachable, or returns non-2xx.
 */
export async function probeLocalLlmHealth(
  overrides?: LocalLlmClientConfig,
): Promise<LocalLlmHealthStatus> {
  const checkedAtIso = new Date().toISOString();
  const cfg = resolveLocalLlmConfig(overrides);
  const urls = normalizeLlmUrls(cfg.baseUrl);
  const configuredModel = cfg.model?.trim() || null;

  if (!urls) {
    return {
      healthy: false,
      configured: false,
      statusCode: 503,
      errorCode: 'LOCAL_LLM_UNAVAILABLE',
      baseUrl: null,
      endpoint: null,
      resolvedModel: configuredModel,
      availableModels: [],
      reason: 'PANOPTES_LOCAL_LLM_BASE_URL is unset or invalid.',
      checkedAtIso,
    };
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(cfg.apiKey?.trim() ? { Authorization: `Bearer ${cfg.apiKey.trim()}` } : {}),
  };

  const probeUrl = async (targetUrl: string): Promise<{ ok: boolean; status: number; json: unknown; error?: string }> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
    try {
      const resp = await cfg.fetchImpl(targetUrl, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });
      const json = await resp.json().catch(() => null);
      return { ok: resp.ok, status: resp.status, json };
    } catch (err) {
      return {
        ok: false,
        status: 503,
        json: null,
        error: err instanceof Error ? err.message : String(err),
      };
    } finally {
      clearTimeout(timer);
    }
  };

  const modelsEndpoint = `${urls.v1BaseUrl}/models`;
  const modelsProbe = await probeUrl(modelsEndpoint);

  if (modelsProbe.ok) {
    const rawData =
      modelsProbe.json &&
      typeof modelsProbe.json === 'object' &&
      Array.isArray((modelsProbe.json as { data?: unknown }).data)
        ? ((modelsProbe.json as { data: Array<{ id?: unknown }> }).data)
        : [];
    const availableModels = rawData
      .map((m) => (m && typeof m.id === 'string' ? m.id.trim() : ''))
      .filter(Boolean);
    const resolvedModel = configuredModel ?? availableModels[0] ?? null;
    if (configuredModel && availableModels.length > 0 && !availableModels.includes(configuredModel)) {
      return {
        healthy: false,
        configured: true,
        statusCode: 503,
        errorCode: 'LOCAL_LLM_UNAVAILABLE',
        baseUrl: urls.baseUrl,
        endpoint: modelsEndpoint,
        resolvedModel: null,
        availableModels,
        reason: `Configured model '${configuredModel}' not served by ${modelsEndpoint}.`,
        checkedAtIso,
      };
    }
    return {
      healthy: true,
      configured: true,
      statusCode: 200,
      errorCode: 'OK',
      baseUrl: urls.baseUrl,
      endpoint: modelsEndpoint,
      resolvedModel,
      availableModels,
      checkedAtIso,
    };
  }

  if (modelsProbe.status === 404) {
    const healthEndpoint = `${urls.rootBaseUrl}/health`;
    const healthProbe = await probeUrl(healthEndpoint);
    if (healthProbe.ok) {
      return {
        healthy: true,
        configured: true,
        statusCode: 200,
        errorCode: 'OK',
        baseUrl: urls.baseUrl,
        endpoint: healthEndpoint,
        resolvedModel: configuredModel,
        availableModels: configuredModel ? [configuredModel] : [],
        checkedAtIso,
      };
    }
    return {
      healthy: false,
      configured: true,
      statusCode: 503,
      errorCode: 'LOCAL_LLM_UNAVAILABLE',
      baseUrl: urls.baseUrl,
      endpoint: healthEndpoint,
      resolvedModel: configuredModel,
      availableModels: [],
      reason: healthProbe.error ?? `HTTP ${healthProbe.status} from ${healthEndpoint}`,
      checkedAtIso,
    };
  }

  return {
    healthy: false,
    configured: true,
    statusCode: 503,
    errorCode: 'LOCAL_LLM_UNAVAILABLE',
    baseUrl: urls.baseUrl,
    endpoint: modelsEndpoint,
    resolvedModel: configuredModel,
    availableModels: [],
    reason: modelsProbe.error ?? `HTTP ${modelsProbe.status} from ${modelsEndpoint}`,
    checkedAtIso,
  };
}

/**
 * Executes a real OpenAI-compatible `/v1/chat/completions` HTTP call against the configured
 * local vLLM / OpenAI-compatible endpoint. Fails closed with `LocalLlmUnavailableError` (503)
 * when unconfigured, offline, or non-2xx.
 */
export async function requestLocalCopilotChatCompletion(
  request: LocalLlmChatCompletionRequest,
  overrides?: LocalLlmClientConfig,
): Promise<LocalLlmChatCompletionResult> {
  const cfg = resolveLocalLlmConfig(overrides);
  const urls = normalizeLlmUrls(cfg.baseUrl);
  if (!urls) {
    throw new LocalLlmUnavailableError(
      'LOCAL_LLM_UNAVAILABLE: PANOPTES_LOCAL_LLM_BASE_URL is not configured.',
    );
  }

  const health = await probeLocalLlmHealth(overrides);
  if (!health.healthy) {
    throw new LocalLlmUnavailableError(
      `LOCAL_LLM_UNAVAILABLE: ${health.reason ?? 'Local LLM inference endpoint is offline.'}`,
    );
  }

  const model = request.model?.trim() || cfg.model?.trim() || health.resolvedModel;
  if (!model) {
    throw new LocalLlmUnavailableError(
      'LOCAL_LLM_UNAVAILABLE: PANOPTES_LOCAL_LLM_MODEL is not configured and no model was discovered via /v1/models.',
    );
  }

  const sanitizedMessages = request.messages.map((m) => ({
    role: m.role,
    content: scrubCopilotOutputPii(m.content),
  }));

  const endpoint = `${urls.v1BaseUrl}/chat/completions`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(cfg.timeoutMs, 10_000));
  try {
    const resp = await cfg.fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(cfg.apiKey?.trim() ? { Authorization: `Bearer ${cfg.apiKey.trim()}` } : {}),
      },
      body: JSON.stringify({
        model,
        messages: sanitizedMessages,
        temperature: request.temperature ?? 0.1,
        max_tokens: request.maxTokens ?? 512,
      }),
      signal: controller.signal,
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      throw new LocalLlmUnavailableError(
        `LOCAL_LLM_UNAVAILABLE: HTTP ${resp.status} from ${endpoint}${errText ? ` (${errText.slice(0, 200)})` : ''}`,
      );
    }
    const payload = (await resp.json()) as {
      model?: string;
      choices?: Array<{ message?: { content?: string | null } }>;
      usage?: {
        prompt_tokens?: number;
        completion_tokens?: number;
        total_tokens?: number;
      };
    };
    const content = payload.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || content.trim().length === 0) {
      throw new LocalLlmUnavailableError(
        'LOCAL_LLM_UNAVAILABLE: OpenAI-compatible response omitted choices[0].message.content.',
      );
    }
    return {
      model: payload.model?.trim() || model,
      content,
      usage: payload.usage
        ? {
            promptTokens: Number(payload.usage.prompt_tokens ?? 0),
            completionTokens: Number(payload.usage.completion_tokens ?? 0),
            totalTokens: Number(payload.usage.total_tokens ?? 0),
          }
        : null,
    };
  } catch (err) {
    if (err instanceof LocalLlmUnavailableError) throw err;
    throw new LocalLlmUnavailableError(
      `LOCAL_LLM_UNAVAILABLE: ${err instanceof Error ? err.message : String(err)}`,
    );
  } finally {
    clearTimeout(timer);
  }
}

// =============================================================================
// Genuine Untrusted Free-Text Taint Tracking
// =============================================================================

const UNTRUSTED_FREE_TEXT_FIELD_KEYS = new Set<string>([
  'special_requests',
  'specialrequests',
  'reservation_notes',
  'reservationnotes',
  'reservation_note',
  'reservationnote',
  'guest_notes',
  'guestnotes',
  'guest_note',
  'guestnote',
  'notes',
  'note',
  'issue_description',
  'issuedescription',
  'ticket_description',
  'ticketdescription',
  'description',
  'masked_description',
  'maskeddescription',
  'guest_complaint',
  'guestcomplaint',
  'complaint',
  'message',
  'messages',
  'message_body',
  'messagebody',
  'body',
  'comment',
  'comments',
  'feedback',
  'guest_message',
  'guestmessage',
  'free_text',
  'freetext',
  'untrusted_free_text',
  'untrustedfreetext',
  'clinical_notes',
  'clinicalnotes',
  'prompt_context',
  'promptcontext',
  'context_messages',
  'contextmessages',
  'special_trace',
  'specialtrace',
  'guest_text',
  'guesttext',
]);

function hasNonEmptyFreeTextValue(val: unknown): boolean {
  if (typeof val === 'string') {
    return val.trim().length > 0;
  }
  if (Array.isArray(val)) {
    return val.some((item) => hasNonEmptyFreeTextValue(item));
  }
  if (val && typeof val === 'object') {
    return Object.values(val as Record<string, unknown>).some((v) =>
      hasNonEmptyFreeTextValue(v),
    );
  }
  return false;
}

function scanValueForUntrustedFreeText(
  value: unknown,
  reasons: string[],
  pathPrefix: string,
  depth = 0,
): void {
  if (depth > 8 || value === null || value === undefined) return;
  if (typeof value === 'string') {
    if (/<untrusted_data_[a-zA-Z0-9_-]+>/i.test(value)) {
      reasons.push(`${pathPrefix}:untrusted_data_wrapper`);
    }
    return;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length && i < 200; i += 1) {
      scanValueForUntrustedFreeText(value[i], reasons, `${pathPrefix}[${i}]`, depth + 1);
    }
    return;
  }
  if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const normalizedKey = k.trim().toLowerCase();
      if (UNTRUSTED_FREE_TEXT_FIELD_KEYS.has(normalizedKey) && hasNonEmptyFreeTextValue(v)) {
        reasons.push(`${pathPrefix}.${k}`);
      } else {
        scanValueForUntrustedFreeText(v, reasons, `${pathPrefix}.${k}`, depth + 1);
      }
    }
  }
}

export interface UntrustedFreeTextEvaluationResult {
  readonly taintedByUntrustedFreeText: boolean;
  readonly reasons: readonly string[];
}

export function evaluateUntrustedFreeTextTaint(input: {
  readonly explicitTainted?: boolean | undefined;
  readonly toolReadsUntrustedText?: boolean | undefined;
  readonly args?: unknown;
  readonly context?: unknown;
  readonly rows?: unknown;
}): UntrustedFreeTextEvaluationResult {
  const reasons: string[] = [];
  if (input.explicitTainted === true) {
    reasons.push('explicit_taint_flag');
  }
  if (input.toolReadsUntrustedText === true) {
    reasons.push('tool_reads_untrusted_text');
  }
  if (input.args !== undefined) {
    scanValueForUntrustedFreeText(input.args, reasons, 'args');
  }
  if (input.context !== undefined) {
    scanValueForUntrustedFreeText(input.context, reasons, 'context');
  }
  if (input.rows !== undefined) {
    scanValueForUntrustedFreeText(input.rows, reasons, 'rows');
  }
  return {
    taintedByUntrustedFreeText: reasons.length > 0,
    reasons,
  };
}

interface TurnTaintEntry {
  tainted: boolean;
  readonly reasons: Set<string>;
  updatedAtMs: number;
}

const TURN_TAINT_TTL_MS = 15 * 60_000;
const MAX_TRACKED_TURNS = 2000;

export class CopilotTurnTaintTracker {
  private readonly turns = new Map<string, TurnTaintEntry>();

  public isTurnTainted(turnKey: string | undefined): boolean {
    if (!turnKey) return false;
    this.pruneExpired();
    return this.turns.get(turnKey)?.tainted === true;
  }

  public getTurnReasons(turnKey: string | undefined): readonly string[] {
    if (!turnKey) return [];
    const entry = this.turns.get(turnKey);
    return entry ? Array.from(entry.reasons) : [];
  }

  public markTurnTainted(turnKey: string | undefined, reasons: readonly string[]): void {
    if (!turnKey || reasons.length === 0) return;
    this.pruneExpired();
    if (this.turns.size >= MAX_TRACKED_TURNS && !this.turns.has(turnKey)) {
      const oldestKey = this.turns.keys().next().value;
      if (oldestKey) this.turns.delete(oldestKey);
    }
    let entry = this.turns.get(turnKey);
    if (!entry) {
      entry = { tainted: true, reasons: new Set<string>(), updatedAtMs: Date.now() };
      this.turns.set(turnKey, entry);
    } else {
      entry.tainted = true;
      entry.updatedAtMs = Date.now();
    }
    for (const r of reasons) {
      entry.reasons.add(r);
    }
  }

  public applyEvaluationToTurnState(
    turnKey: string | undefined,
    turnState: TurnState,
    evalInput: Parameters<typeof evaluateUntrustedFreeTextTaint>[0],
  ): UntrustedFreeTextEvaluationResult {
    const wasTainted = turnState.taintedByUntrustedFreeText || this.isTurnTainted(turnKey);
    const evalRes = evaluateUntrustedFreeTextTaint({
      ...evalInput,
      explicitTainted: evalInput.explicitTainted || wasTainted,
    });
    if (evalRes.taintedByUntrustedFreeText) {
      turnState.taintedByUntrustedFreeText = true;
      this.markTurnTainted(turnKey, evalRes.reasons);
    }
    return {
      taintedByUntrustedFreeText: turnState.taintedByUntrustedFreeText,
      reasons: Array.from(
        new Set([...this.getTurnReasons(turnKey), ...evalRes.reasons]),
      ),
    };
  }

  private pruneExpired(): void {
    const cutoff = Date.now() - TURN_TAINT_TTL_MS;
    for (const [k, v] of this.turns.entries()) {
      if (v.updatedAtMs < cutoff) {
        this.turns.delete(k);
      }
    }
  }
}
