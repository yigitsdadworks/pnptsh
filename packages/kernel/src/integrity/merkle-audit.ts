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
    return JSON.stringify(value.toString(10));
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

export interface MerkleSiblingStep {
  readonly siblingHashHex: string;
  readonly direction: 'LEFT' | 'RIGHT';
}

export type MerkleInclusionProofNode = MerkleSiblingStep;

export interface MerkleInclusionProof extends Array<MerkleSiblingStep> {
  readonly leafPayload: string;
  readonly leafHashHex: string;
  readonly targetIndex: number;
  readonly steps: readonly MerkleSiblingStep[];
  readonly rootHashHex: string;
}

export function hashRfc6962MerkleLeaf(leafPayload: string): string {
  return createHash('sha256')
    .update(Buffer.from([0x00]))
    .update(Buffer.from(leafPayload, 'utf8'))
    .digest('hex');
}

export function hashRfc6962MerkleInternal(leftHex: string, rightHex: string): string {
  return createHash('sha256')
    .update(Buffer.from([0x01]))
    .update(Buffer.from(leftHex, 'hex'))
    .update(Buffer.from(rightHex, 'hex'))
    .digest('hex');
}

export function computeMerkleRoot(leaves: readonly string[]): string {
  if (leaves.length === 0) {
    return createHash('sha256').update('', 'utf8').digest('hex');
  }
  let level = leaves.map((l) => hashRfc6962MerkleLeaf(l));
  while (level.length > 1) {
    const next: string[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i]!;
      const right = i + 1 < level.length ? level[i + 1]! : left;
      next.push(hashRfc6962MerkleInternal(left, right));
    }
    level = next;
  }
  return level[0]!;
}

export function generateMerkleInclusionProof(
  leaves: readonly string[],
  targetIndex: number,
): MerkleInclusionProof {
  if (targetIndex < 0 || targetIndex >= leaves.length) {
    throw new Error(`Leaf index ${targetIndex} out of bounds for ${leaves.length} leaves`);
  }
  const steps: MerkleSiblingStep[] = [];
  let idx = targetIndex;
  const leafPayload = leaves[targetIndex]!;
  const leafHashHex = hashRfc6962MerkleLeaf(leafPayload);
  let level = leaves.map((l) => hashRfc6962MerkleLeaf(l));
  while (level.length > 1) {
    const isRight = idx % 2 === 1;
    const siblingIdx = isRight ? idx - 1 : idx + 1 < level.length ? idx + 1 : idx;
    steps.push({
      siblingHashHex: level[siblingIdx]!,
      direction: isRight ? 'LEFT' : 'RIGHT',
    });
    const next: string[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i]!;
      const right = i + 1 < level.length ? level[i + 1]! : left;
      next.push(hashRfc6962MerkleInternal(left, right));
    }
    level = next;
    idx = Math.floor(idx / 2);
  }
  const rootHashHex = level[0]!;
  const proofArr = [...steps] as unknown as MerkleInclusionProof;
  Object.defineProperties(proofArr, {
    leafPayload: { value: leafPayload, enumerable: true },
    leafHashHex: { value: leafHashHex, enumerable: true },
    targetIndex: { value: targetIndex, enumerable: true },
    steps: { value: steps, enumerable: true },
    rootHashHex: { value: rootHashHex, enumerable: true },
  });
  return proofArr;
}

export function verifyMerkleInclusionProof(
  proofOrLeafPayload:
    | MerkleInclusionProof
    | {
        readonly leafPayload?: string;
        readonly leafHashHex?: string;
        readonly steps: readonly MerkleSiblingStep[];
        readonly rootHashHex: string;
      }
    | string,
  proofSteps?: readonly MerkleSiblingStep[],
  expectedRootHex?: string,
): boolean {
  if (typeof proofOrLeafPayload === 'string') {
    if (!proofSteps || !expectedRootHex) return false;
    let hash = hashRfc6962MerkleLeaf(proofOrLeafPayload);
    for (const step of proofSteps) {
      hash =
        step.direction === 'LEFT'
          ? hashRfc6962MerkleInternal(step.siblingHashHex, hash)
          : hashRfc6962MerkleInternal(hash, step.siblingHashHex);
    }
    return hash === expectedRootHex;
  }

  let hash =
    proofOrLeafPayload.leafPayload !== undefined
      ? hashRfc6962MerkleLeaf(proofOrLeafPayload.leafPayload)
      : (proofOrLeafPayload.leafHashHex ?? '');
  if (!hash) return false;
  for (const step of proofOrLeafPayload.steps) {
    hash =
      step.direction === 'LEFT'
        ? hashRfc6962MerkleInternal(step.siblingHashHex, hash)
        : hashRfc6962MerkleInternal(hash, step.siblingHashHex);
  }
  return hash === proofOrLeafPayload.rootHashHex;
}
