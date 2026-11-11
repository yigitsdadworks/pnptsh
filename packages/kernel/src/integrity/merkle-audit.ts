import { createHash } from 'crypto';

/**
 * Deterministic JSON Canonicalizer implementing RFC 8785 (JSON Canonicalization Scheme - JCS).
 * Recursively sorts all object keys lexicographically by UTF-16 code units,
 * eliminates non-significant whitespace, formats numbers and booleans canonically,
 * and strips undefined object values.
 */
export function canonicalizeJson(value: unknown): string {
  if (value === null) return 'null';
  if (value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'true' : 'false';

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 'null';
    if (Object.is(value, -0)) return '0';
    return JSON.stringify(value);
  }

  if (typeof value === 'bigint') {
    return value.toString();
  }

  if (typeof value === 'string') {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    const items = value.map((item) => (item === undefined ? 'null' : canonicalizeJson(item)));
    return `[${items.join(',')}]`;
  }

  if (typeof value === 'object') {
    // If the object implements a toJSON method (e.g. Decimal or Date), serialize that output
    if (typeof (value as { toJSON?: () => unknown }).toJSON === 'function') {
      return canonicalizeJson((value as { toJSON: () => unknown }).toJSON());
    }

    const obj = value as Record<string, unknown>;
    const sortedKeys = Object.keys(obj).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    const entries: string[] = [];

    for (const key of sortedKeys) {
      const val = obj[key];
      if (val === undefined || typeof val === 'function' || typeof val === 'symbol') {
        continue;
      }
      entries.push(`${JSON.stringify(key)}:${canonicalizeJson(val)}`);
    }

    return `{${entries.join(',')}}`;
  }

  return JSON.stringify(value);
}

/**
 * Computes an RFC 6962 SHA-256 audit hash-chain link:
 * H_i = SHA256(prevHash || \x00 || canonicalizeJson(eventPayload))
 * Guarantees cryptographic immutability across audit_trail_events.
 */
export function computeAuditChainHash(prevHash: string, eventPayload: unknown): string {
  const canonicalPayload = canonicalizeJson(eventPayload);
  return createHash('sha256')
    .update(`${prevHash}\x00${canonicalPayload}`, 'utf8')
    .digest('hex');
}

/**
 * Step 7 TOCTOU (Time-of-Check to Time-of-Use) Precondition State Hash:
 * Computes SHA-256 over canonical { entityType, entityCode, stateSnapshot }
 * Stored in ai_action_proposal.precondition_state_hash to abort stale executions.
 */
export function computePreconditionStateHash(
  entityType: string,
  entityCode: string,
  stateSnapshot: unknown,
): string {
  const canonical = canonicalizeJson({
    entityCode,
    entityType,
    stateSnapshot,
  });
  return createHash('sha256').update(canonical, 'utf8').digest('hex');
}

/**
 * Per-turn Cryptographic Spotlighting Wrapper:
 * Wraps untrusted free-text database columns in <inert_data_${turnNonce}>...</inert_data_${turnNonce}>.
 * Strictly strips any literal <inert_data...> or </inert_data...> tags from the raw text
 * before wrapping to prevent breakout/delimiter-smuggling prompt injection attacks.
 */
export function wrapUntrustedFreeTextWithNonce(rawText: string, turnNonce: string): string {
  if (typeof rawText !== 'string') return '';

  // Strip any literal <inert_data or </inert_data tags (case-insensitive)
  const sanitized = rawText.replace(/<\/?inert_data[^>]*>/gi, '');

  return `<inert_data_${turnNonce}>${sanitized}</inert_data_${turnNonce}>`;
}
