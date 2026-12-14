/**
 * @panoptesh/db — Deterministic UUID v5-style mapper utility
 * (`packages/db/src/deterministic-uuid.ts`)
 *
 * Extracted out of legacy write-through adapter (Wave-15 Sprint 03, O-P0-5)
 * so canonical repositories and scripts depend on a pure, side-effect-free utility.
 */

import crypto from 'node:crypto';

const UUID_REGEX =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

/**
 * Deterministic UUID v5-style mapper for non-UUID business IDs (e.g., tenant slugs, 'RM-101', 'RES-1001').
 */
export function toDeterministicUuid(namespace: string, businessCode: string): string {
  const trimmed = businessCode.trim();
  if (UUID_REGEX.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  const hash = crypto
    .createHash('sha256')
    .update(`panoptesh:${namespace}:${trimmed}`)
    .digest('hex');
  const p1 = hash.slice(0, 8);
  const p2 = hash.slice(8, 12);
  const p3 = '5' + hash.slice(13, 16);
  const variantNibble = ((parseInt(hash.slice(16, 17), 16) & 0x3) | 0x8).toString(16);
  const p4 = variantNibble + hash.slice(17, 20);
  const p5 = hash.slice(20, 32);
  return `${p1}-${p2}-${p3}-${p4}-${p5}`;
}
