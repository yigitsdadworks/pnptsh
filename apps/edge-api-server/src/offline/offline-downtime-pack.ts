/**
 * @panoptesh/edge-api-server - Wave 35 (Plan 10 Priority P2/P3: REM-08 Offline Downtime Pack)
 *
 * OfflineDowntimePackEngine:
 * - 15-Minute Encrypted Offline Downtime Pack Generation & Verification using AES-256-GCM
 * - Contains arrivals, in-house room rack, open folios, and emergency muster roll snapshots
 * - Cryptographic manifest integrity verification (SHA-256)
 * - Hybrid Logical Clock (HLC) Offline Mutation Conflict Reconciler:
 *   - FINANCIAL_POSTING: Non-destructive append-both ledger strategy (APPEND_BOTH_LEDGER_ENTRIES)
 *   - INVENTORY_LOCK: Edge-first room lease reservation protection (EDGE_LEASE_WINS_OR_MANUAL_QUEUE)
 *   - PROFILE_PREFERENCE: Deterministic lexicographical Last-Write-Wins (LWW_BY_HLC)
 */

import crypto from 'node:crypto';

export interface DowntimePackInput {
  tenantId: string;
  businessDate: string;
  passphraseKeyHex: string;
  arrivals: ReadonlyArray<Record<string, unknown>>;
  inHouseRooms: ReadonlyArray<Record<string, unknown>>;
  openFolios: ReadonlyArray<Record<string, unknown>>;
  emergencyMusterRoll: ReadonlyArray<Record<string, unknown>>;
}

export interface EncryptedDowntimePack {
  packId: string;
  generatedAtIso: string;
  refreshIntervalSeconds: 900;
  ivHex: string;
  authTagHex: string;
  ciphertextHex: string;
  manifestSha256: string;
}

export interface DecryptedDowntimePack {
  tenantId: string;
  businessDate: string;
  arrivals: ReadonlyArray<Record<string, unknown>>;
  inHouseRooms: ReadonlyArray<Record<string, unknown>>;
  openFolios: ReadonlyArray<Record<string, unknown>>;
  emergencyMusterRoll: ReadonlyArray<Record<string, unknown>>;
}

export type OfflineMutationType = 'FINANCIAL_POSTING' | 'INVENTORY_LOCK' | 'PROFILE_PREFERENCE';

export interface OfflineMutationContract {
  entityId: string;
  hlcTimestamp: string;
  mutationType: OfflineMutationType;
  payload: Record<string, unknown>;
}

export type ConflictResolution =
  | 'APPEND_BOTH_LEDGER_ENTRIES'
  | 'EDGE_LEASE_WINS_OR_MANUAL_QUEUE'
  | 'LWW_BY_HLC';

export interface ConflictRecord {
  entityId: string;
  resolution: ConflictResolution;
  winningHlc: string;
}

export interface ReconciliationResult<T extends OfflineMutationContract> {
  mergedByEntity: Map<string, T[]>;
  conflictsDetected: ConflictRecord[];
}

function deriveKey(passphraseKeyHex: string): Buffer {
  if (passphraseKeyHex.length === 64 && /^[0-9a-fA-F]{64}$/.test(passphraseKeyHex)) {
    return Buffer.from(passphraseKeyHex, 'hex');
  }
  return crypto.createHash('sha256').update(passphraseKeyHex, 'utf8').digest();
}

export class OfflineDowntimePackEngine {
  /**
   * Generates an AES-256-GCM encrypted snapshot pack containing operational resort data
   * refreshed every 15 minutes (900 seconds) for WAN-partition survival.
   */
  public static generateEncryptedDowntimePack(input: DowntimePackInput): EncryptedDowntimePack {
    const snapshot = {
      tenantId: input.tenantId,
      businessDate: input.businessDate,
      arrivals: input.arrivals,
      inHouseRooms: input.inHouseRooms,
      openFolios: input.openFolios,
      emergencyMusterRoll: input.emergencyMusterRoll,
    };

    const plaintextJson = JSON.stringify(snapshot);
    const manifestSha256 = crypto.createHash('sha256').update(plaintextJson, 'utf8').digest('hex');

    const key = deriveKey(input.passphraseKeyHex);
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

    const ciphertext = Buffer.concat([cipher.update(plaintextJson, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();

    const packId = `pack_${input.tenantId}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const generatedAtIso = new Date().toISOString();

    return {
      packId,
      generatedAtIso,
      refreshIntervalSeconds: 900,
      ivHex: iv.toString('hex'),
      authTagHex: authTag.toString('hex'),
      ciphertextHex: ciphertext.toString('hex'),
      manifestSha256,
    };
  }

  public generateEncryptedDowntimePack(input: DowntimePackInput): EncryptedDowntimePack {
    return OfflineDowntimePackEngine.generateEncryptedDowntimePack(input);
  }

  /**
   * Decrypts and cryptographically validates the downtime pack manifest hash.
   */
  public static decryptAndVerifyDowntimePack(
    pack: { ivHex: string; authTagHex: string; ciphertextHex: string; manifestSha256: string },
    passphraseKeyHex: string,
  ): DecryptedDowntimePack {
    const key = deriveKey(passphraseKeyHex);
    const iv = Buffer.from(pack.ivHex, 'hex');
    const authTag = Buffer.from(pack.authTagHex, 'hex');
    const ciphertext = Buffer.from(pack.ciphertextHex, 'hex');

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);

    const decryptedJson = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');

    const calculatedSha256 = crypto.createHash('sha256').update(decryptedJson, 'utf8').digest('hex');
    if (calculatedSha256 !== pack.manifestSha256) {
      throw new Error(
        `DOWNTIME_PACK_INTEGRITY_FAILED: manifestSha256 checksum mismatch (expected ${pack.manifestSha256}, got ${calculatedSha256})`,
      );
    }

    const payload = JSON.parse(decryptedJson) as DecryptedDowntimePack;
    return {
      tenantId: payload.tenantId,
      businessDate: payload.businessDate,
      arrivals: payload.arrivals,
      inHouseRooms: payload.inHouseRooms,
      openFolios: payload.openFolios,
      emergencyMusterRoll: payload.emergencyMusterRoll,
    };
  }

  public decryptAndVerifyDowntimePack(
    pack: { ivHex: string; authTagHex: string; ciphertextHex: string; manifestSha256: string },
    passphraseKeyHex: string,
  ): DecryptedDowntimePack {
    return OfflineDowntimePackEngine.decryptAndVerifyDowntimePack(pack, passphraseKeyHex);
  }

  /**
   * Reconciles offline mutations generated during WAN partition with cloud state
   * using domain-aware Hybrid Logical Clock (HLC) conflict resolution.
   */
  public static reconcileOfflineMutationsWithHlc<
    T extends {
      entityId: string;
      hlcTimestamp: string;
      mutationType: 'FINANCIAL_POSTING' | 'INVENTORY_LOCK' | 'PROFILE_PREFERENCE';
      payload: Record<string, unknown>;
    },
  >(
    edgeMutations: readonly T[],
    cloudMutations: readonly T[],
  ): {
    mergedByEntity: Map<string, T[]>;
    conflictsDetected: Array<{
      entityId: string;
      resolution: 'APPEND_BOTH_LEDGER_ENTRIES' | 'EDGE_LEASE_WINS_OR_MANUAL_QUEUE' | 'LWW_BY_HLC';
      winningHlc: string;
    }>;
  } {
    const mergedByEntity = new Map<string, T[]>();
    const conflictsDetected: Array<{
      entityId: string;
      resolution: 'APPEND_BOTH_LEDGER_ENTRIES' | 'EDGE_LEASE_WINS_OR_MANUAL_QUEUE' | 'LWW_BY_HLC';
      winningHlc: string;
    }> = [];

    const allEntityIds = new Set<string>();
    for (const em of edgeMutations) {
      allEntityIds.add(em.entityId);
    }
    for (const cm of cloudMutations) {
      allEntityIds.add(cm.entityId);
    }

    for (const entityId of allEntityIds) {
      const edgeList = edgeMutations.filter((m) => m.entityId === entityId);
      const cloudList = cloudMutations.filter((m) => m.entityId === entityId);

      // No conflict if mutation exists only on one side
      if (edgeList.length === 0) {
        mergedByEntity.set(entityId, [...cloudList]);
        continue;
      }
      if (cloudList.length === 0) {
        mergedByEntity.set(entityId, [...edgeList]);
        continue;
      }

      // Conflict detected! Evaluate domain-specific resolution rules:
      const sample = edgeList[0] ?? cloudList[0];
      if (!sample) continue;
      const mutationType = sample.mutationType;

      if (mutationType === 'FINANCIAL_POSTING') {
        // Double-entry ledger postings are commutative and immutable: never overwrite, append both
        const combined = [...edgeList, ...cloudList].sort((a, b) =>
          a.hlcTimestamp.localeCompare(b.hlcTimestamp),
        );
        const first = combined[0];
        if (!first) continue;

        mergedByEntity.set(entityId, combined);

        const winningHlc = combined.reduce(
          (max, item) => (item.hlcTimestamp.localeCompare(max) > 0 ? item.hlcTimestamp : max),
          first.hlcTimestamp,
        );

        conflictsDetected.push({
          entityId,
          resolution: 'APPEND_BOTH_LEDGER_ENTRIES',
          winningHlc,
        });
      } else if (mutationType === 'INVENTORY_LOCK') {
        // Physical room key lease granted at edge terminal takes precedence over remote cloud lock
        const firstEdge = edgeList[0];
        if (!firstEdge) continue;

        mergedByEntity.set(entityId, [...edgeList]);

        const winningHlc = edgeList.reduce(
          (max, item) => (item.hlcTimestamp.localeCompare(max) > 0 ? item.hlcTimestamp : max),
          firstEdge.hlcTimestamp,
        );

        conflictsDetected.push({
          entityId,
          resolution: 'EDGE_LEASE_WINS_OR_MANUAL_QUEUE',
          winningHlc,
        });
      } else {
        // Profile preferences and generic mutations resolve deterministically via lexicographic HLC Last-Write-Wins
        const combined = [...edgeList, ...cloudList].sort((a, b) =>
          b.hlcTimestamp.localeCompare(a.hlcTimestamp),
        );
        const winner = combined[0];
        if (!winner) continue;

        mergedByEntity.set(entityId, [winner]);

        conflictsDetected.push({
          entityId,
          resolution: 'LWW_BY_HLC',
          winningHlc: winner.hlcTimestamp,
        });
      }
    }

    return { mergedByEntity, conflictsDetected };
  }

  public reconcileOfflineMutationsWithHlc<
    T extends {
      entityId: string;
      hlcTimestamp: string;
      mutationType: 'FINANCIAL_POSTING' | 'INVENTORY_LOCK' | 'PROFILE_PREFERENCE';
      payload: Record<string, unknown>;
    },
  >(
    edgeMutations: readonly T[],
    cloudMutations: readonly T[],
  ): {
    mergedByEntity: Map<string, T[]>;
    conflictsDetected: Array<{
      entityId: string;
      resolution: 'APPEND_BOTH_LEDGER_ENTRIES' | 'EDGE_LEASE_WINS_OR_MANUAL_QUEUE' | 'LWW_BY_HLC';
      winningHlc: string;
    }>;
  } {
    return OfflineDowntimePackEngine.reconcileOfflineMutationsWithHlc(edgeMutations, cloudMutations);
  }
}

export const offlineDowntimePackEngine = new OfflineDowntimePackEngine();
