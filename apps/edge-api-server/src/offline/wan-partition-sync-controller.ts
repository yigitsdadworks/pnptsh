/**
 * @panoptesh/edge-api-server - Wave 37 (Plan 12: Edge Gateway WAN-Partition Controller,
 * 15-Min Encrypted Downtime Pack Service & HLC Offline Queue Reconciler)
 */

import { hkdfSync, randomBytes } from 'node:crypto';
import { Money, toDecimal, isInsecureDevBypassAllowed } from '@panoptesh/kernel';
import {
  OfflineDowntimePackEngine,
  type EncryptedDowntimePack,
  type OfflineMutationType,
  type ConflictResolution,
} from './offline-downtime-pack.js';
import { getRouterStateSynchronizer } from '../state/router-state-synchronizer.js';
import { getDefaultStatefulResortDb } from '../state/stateful-resort-database.js';

export type WanPartitionMode =
  | 'ONLINE_CLOUD_CONNECTED'
  | 'WAN_PARTITION_AUTONOMOUS_EDGE'
  | 'RECONNECTING_HLC_DRAIN';

export type EdgeLeaseStatus =
  | 'LEASE_HOLDER_EDGE'
  | 'CLOUD_PRIMARY'
  | 'READ_ONLY_STANDBY';

export type OfflineMutationItemStatus =
  | 'QUEUED_OFFLINE'
  | 'SYNCED_APPLIED'
  | 'CONFLICT_FLAGGED';

export interface OfflineHlcMutationItem {
  mutationId: string;
  entityId: string;
  screenCode: string;
  hlcTimestamp: string;
  mutationType: OfflineMutationType;
  payload: Record<string, unknown>;
  status: OfflineMutationItemStatus;
}

export interface UnresolvedOfflineConflict {
  conflictId: string;
  entityId: string;
  resolution: ConflictResolution;
  winningHlc: string;
  resolvedByOperator: boolean;
  resolvedByActorId?: string | undefined;
  resolvedAtIso?: string | undefined;
}

export interface WanPartitionState {
  mode: WanPartitionMode;
  edgeLeaseStatus: EdgeLeaseStatus;
  leaseExpiresUtc: string;
  partitionStartedAtIso: string | null;
  queuedOfflineMutations: Array<OfflineHlcMutationItem>;
  unresolvedConflicts: Array<UnresolvedOfflineConflict>;
  latestDowntimePack: EncryptedDowntimePack;
  syncRevision: number;
}

export interface WanPartitionStatusSnapshot extends WanPartitionState {
  tenantId: string;
  queuedCount: number;
  syncedCount: number;
  conflictCount: number;
}

export interface CloudConcurrentMutationInput {
  entityId: string;
  hlcTimestamp: string;
  mutationType: OfflineMutationType;
  payload: Record<string, unknown>;
}

let ephemeralTestDowntimeKek: Buffer | null = null;

/**
 * Derives a per-tenant / per-device 256-bit AES-GCM downtime pack key via HKDF-SHA256
 * from server env secret `PANOPTES_DOWNTIME_KEK` (or legacy `PANOPTESH_DOWNTIME_KEY_HEX`).
 * Never accepts client-supplied keys and fails closed in production if unset.
 */
export function resolveDowntimePackKeyHex(
  tenantId: string = 'default',
  deviceId: string = 'EDGE-PRIMARY',
): string {
  const configuredKek =
    process.env['PANOPTES_DOWNTIME_KEK']?.trim() ||
    process.env['PANOPTESH_DOWNTIME_KEY_HEX']?.trim() ||
    '';

  let ikm: Buffer;
  if (configuredKek.length >= 16) {
    ikm = Buffer.from(configuredKek, 'utf8');
  } else if (isInsecureDevBypassAllowed()) {
    if (!ephemeralTestDowntimeKek) {
      ephemeralTestDowntimeKek = randomBytes(32);
    }
    ikm = ephemeralTestDowntimeKek;
  } else {
    throw new Error(
      'DOWNTIME_KEK_NOT_CONFIGURED: PANOPTES_DOWNTIME_KEK env secret (>= 16 chars) is strictly required for AES-256-GCM downtime packs.',
    );
  }

  const derived = hkdfSync(
    'sha256',
    ikm,
    Buffer.from(tenantId.trim() || 'default', 'utf8'),
    Buffer.from(`panoptes-downtime-pack-v1:${deviceId.trim() || 'EDGE-PRIMARY'}`, 'utf8'),
    32,
  );
  return Buffer.from(derived).toString('hex');
}

export class WanPartitionSyncController {
  public readonly tenantId: string;
  private state: WanPartitionState;
  private mutationSeq = 100;
  private conflictSeq = 100;

  constructor(tenantId = 'default-tenant') {
    this.tenantId = tenantId;
    const initialLeaseExpires = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const initialPack = this.buildEncryptedPack(resolveDowntimePackKeyHex(this.tenantId, 'EDGE-PRIMARY'));

    this.state = {
      mode: 'ONLINE_CLOUD_CONNECTED',
      edgeLeaseStatus: 'CLOUD_PRIMARY',
      leaseExpiresUtc: initialLeaseExpires,
      partitionStartedAtIso: null,
      queuedOfflineMutations: [],
      unresolvedConflicts: [],
      latestDowntimePack: initialPack,
      syncRevision: 1,
    };
  }

  private buildEncryptedPack(
    passphraseKeyHex = resolveDowntimePackKeyHex(this.tenantId, 'EDGE-PRIMARY'),
  ): EncryptedDowntimePack {
    const synchronizer = getRouterStateSynchronizer(this.tenantId);
    const resortDb = getDefaultStatefulResortDb(this.tenantId);

    const arrivals: Array<Record<string, unknown>> =
      synchronizer.state.arrivals.length > 0
        ? synchronizer.state.arrivals.map((a) => ({ ...a }))
        : Array.from(resortDb.reservations.values()).map((r) => ({
            reservationId: r.reservationId,
            guestName: r.guestName,
            checkInDate: r.checkInDate,
            checkOutDate: r.checkOutDate,
            categoryCode: r.categoryCode,
            status: r.status,
          }));

    const inHouseRooms: Array<Record<string, unknown>> = Array.from(
      synchronizer.state.units.values(),
    ).map((u) => ({
      unitId: u.unitId,
      unitNumber: u.unitNumber,
      categoryCode: u.categoryCode,
      role: u.role,
      foOccupancyStatus: u.foOccupancyStatus,
      hkConditionStatus: u.hkConditionStatus,
      lockOffCoupled: u.lockOffCoupled,
      assignedReservationId: u.assignedReservationId ?? null,
      isOutOfOrder: u.isOutOfOrder,
    }));

    const openFolios: Array<Record<string, unknown>> = Array.from(
      synchronizer.state.liveFolios.values(),
    ).map((f) => ({
      folioId: f.folioId,
      windows: f.windows.map((w) => ({ ...w })),
      totalBalanceTry: f.totalBalanceMoney.toJSON().amount,
      lineItemsCount: f.lineItems.length,
    }));

    const musterFromStays: Array<Record<string, unknown>> = Array.from(
      resortDb.stays.values(),
    ).map((s) => ({
      stayId: s.stayId,
      reservationId: s.reservationId,
      unitId: s.unitId,
      guestName: s.guestName,
      wristbandUid: s.wristbandUid,
      kbsStatus: s.kbsStatus,
      musterStatus: 'IN_HOUSE_ACTIVE',
    }));

    const emergencyMusterRoll: Array<Record<string, unknown>> =
      synchronizer.state.liveGatePassages.length > 0
        ? [...musterFromStays, ...synchronizer.state.liveGatePassages.map((g) => ({ ...g }))]
        : musterFromStays;

    return OfflineDowntimePackEngine.generateEncryptedDowntimePack({
      tenantId: this.tenantId,
      businessDate: synchronizer.state.businessDate || resortDb.businessDate,
      passphraseKeyHex,
      arrivals,
      inHouseRooms,
      openFolios,
      emergencyMusterRoll,
    });
  }

  public getStatus(): WanPartitionStatusSnapshot {
    const queuedCount = this.state.queuedOfflineMutations.filter(
      (m) => m.status === 'QUEUED_OFFLINE',
    ).length;
    const syncedCount = this.state.queuedOfflineMutations.filter(
      (m) => m.status === 'SYNCED_APPLIED',
    ).length;
    const conflictCount = this.state.unresolvedConflicts.filter(
      (c) => !c.resolvedByOperator,
    ).length;

    return {
      tenantId: this.tenantId,
      mode: this.state.mode,
      edgeLeaseStatus: this.state.edgeLeaseStatus,
      leaseExpiresUtc: this.state.leaseExpiresUtc,
      partitionStartedAtIso: this.state.partitionStartedAtIso,
      queuedOfflineMutations: this.state.queuedOfflineMutations.map((m) => ({ ...m })),
      unresolvedConflicts: this.state.unresolvedConflicts.map((c) => ({ ...c })),
      latestDowntimePack: { ...this.state.latestDowntimePack },
      syncRevision: this.state.syncRevision,
      queuedCount,
      syncedCount,
      conflictCount,
    };
  }

  public toggleWanPartition(input: {
    partitioned: boolean;
    leaseDurationMinutes?: number;
  }): WanPartitionStatusSnapshot {
    const leaseMinutes =
      typeof input.leaseDurationMinutes === 'number' && input.leaseDurationMinutes > 0
        ? input.leaseDurationMinutes
        : 240;

    this.state.syncRevision += 1;

    if (input.partitioned) {
      this.state.mode = 'WAN_PARTITION_AUTONOMOUS_EDGE';
      this.state.edgeLeaseStatus = 'LEASE_HOLDER_EDGE';
      this.state.partitionStartedAtIso = new Date().toISOString();
      this.state.leaseExpiresUtc = new Date(
        Date.now() + leaseMinutes * 60 * 1000,
      ).toISOString();
      this.state.latestDowntimePack = this.buildEncryptedPack(resolveDowntimePackKeyHex(this.tenantId, 'EDGE-PRIMARY'));
    } else {
      this.state.mode = 'ONLINE_CLOUD_CONNECTED';
      this.state.edgeLeaseStatus = 'CLOUD_PRIMARY';
      this.state.partitionStartedAtIso = null;
      this.state.leaseExpiresUtc = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    }

    return this.getStatus();
  }

  public generateLiveDowntimePack(deviceId: string = 'EDGE-PRIMARY'): EncryptedDowntimePack {
    const pack = this.buildEncryptedPack(resolveDowntimePackKeyHex(this.tenantId, deviceId));
    this.state.latestDowntimePack = pack;
    this.state.syncRevision += 1;
    return pack;
  }

  public enqueueOfflineMutation(
    item: Omit<OfflineHlcMutationItem, 'status' | 'mutationId'> & { mutationId?: string },
  ): OfflineHlcMutationItem {
    this.mutationSeq += 1;
    const mutationId =
      item.mutationId && item.mutationId.trim().length > 0
        ? item.mutationId
        : `hlc_mut_${Date.now()}_${this.mutationSeq}`;

    const hlcTimestamp =
      item.hlcTimestamp && item.hlcTimestamp.trim().length > 0
        ? item.hlcTimestamp
        : `${new Date().toISOString()}-000${this.mutationSeq}-EDGE`;

    const queuedItem: OfflineHlcMutationItem = {
      mutationId,
      entityId: item.entityId || `ENT-${this.mutationSeq}`,
      screenCode: item.screenCode || 'PMS-02',
      hlcTimestamp,
      mutationType: item.mutationType || 'INVENTORY_LOCK',
      payload: item.payload ? { ...item.payload } : {},
      status: 'QUEUED_OFFLINE',
    };

    this.state.queuedOfflineMutations.push(queuedItem);
    this.state.syncRevision += 1;
    return { ...queuedItem };
  }

  public drainAndReconcileOfflineQueue(
    cloudConcurrentMutations?: ReadonlyArray<CloudConcurrentMutationInput>,
  ): {
    ok: true;
    drainedCount: number;
    conflictsDetected: Array<{
      entityId: string;
      resolution: ConflictResolution;
      winningHlc: string;
    }>;
    syncRevision: number;
    liveStateRevision: number;
    status: WanPartitionStatusSnapshot;
  } {
    this.state.mode = 'RECONNECTING_HLC_DRAIN';

    const pendingEdgeMutations = this.state.queuedOfflineMutations.filter(
      (m) => m.status === 'QUEUED_OFFLINE',
    );
    const hasConcurrentCloud =
      Array.isArray(cloudConcurrentMutations) && cloudConcurrentMutations.length > 0;
    const edgeListToReconcile =
      pendingEdgeMutations.length > 0
        ? pendingEdgeMutations
        : hasConcurrentCloud
          ? this.state.queuedOfflineMutations
          : [];

    const cloudList: ReadonlyArray<OfflineHlcMutationItem> = (
      cloudConcurrentMutations ?? []
    ).map((cm, idx) => ({
      mutationId: `cloud_mut_${Date.now()}_${idx}`,
      entityId: cm.entityId,
      screenCode: 'CLOUD_CRS',
      hlcTimestamp: cm.hlcTimestamp,
      mutationType: cm.mutationType,
      payload: cm.payload,
      status: 'QUEUED_OFFLINE' as const,
    }));

    const reconciliation = OfflineDowntimePackEngine.reconcileOfflineMutationsWithHlc(
      edgeListToReconcile,
      cloudList,
    );

    const synchronizer = getRouterStateSynchronizer(this.tenantId);
    const resortDb = getDefaultStatefulResortDb(this.tenantId);

    const conflictEntities = new Set(
      reconciliation.conflictsDetected.map((c) => c.entityId),
    );

    // Apply reconciled winning mutations to live router state & resort DB
    for (const [entityId, winningMutations] of reconciliation.mergedByEntity.entries()) {
      for (const winning of winningMutations) {
        const payload = winning.payload ?? {};
        const targetUnitId =
          typeof payload['unitId'] === 'string'
            ? payload['unitId']
            : winning.mutationType === 'INVENTORY_LOCK'
              ? entityId
              : undefined;

        if (targetUnitId) {
          const liveUnit = synchronizer.state.units.get(targetUnitId);
          if (liveUnit) {
            if (typeof payload['foOccupancyStatus'] === 'string') {
              liveUnit.foOccupancyStatus = payload['foOccupancyStatus'];
            } else if (winning.mutationType === 'INVENTORY_LOCK') {
              liveUnit.foOccupancyStatus = 'OCCUPIED';
            }
            if (typeof payload['hkConditionStatus'] === 'string') {
              liveUnit.hkConditionStatus = payload['hkConditionStatus'];
            }
            if (typeof payload['reservationId'] === 'string') {
              liveUnit.assignedReservationId = payload['reservationId'];
            }
          }

          const dbUnit = resortDb.physicalUnits.get(targetUnitId);
          if (dbUnit) {
            if (winning.mutationType === 'INVENTORY_LOCK') {
              dbUnit.foOccupancyStatus = 'OCCUPIED';
            }
            if (typeof payload['reservationId'] === 'string') {
              dbUnit.assignedReservationId = payload['reservationId'];
            }
          }
        }

        if (typeof payload['reservationId'] === 'string') {
          const resId = payload['reservationId'];
          const existingRes = synchronizer.state.liveReservations.get(resId) ?? {
            reservationId: resId,
          };
          synchronizer.state.liveReservations.set(resId, {
            ...existingRes,
            ...payload,
            reconciledViaHlc: winning.hlcTimestamp,
          });
        }

        if (
          winning.mutationType === 'FINANCIAL_POSTING' ||
          typeof payload['folioId'] === 'string'
        ) {
          const lineId = `hlc_line_${winning.hlcTimestamp}`;
          const alreadyPosted =
            winning.status === 'SYNCED_APPLIED' ||
            synchronizer.state.livePostedLineItems.some(
              (li) => li['lineId'] === lineId || li['hlcTimestamp'] === winning.hlcTimestamp,
            );
          if (!alreadyPosted) {
            const folioId =
              typeof payload['folioId'] === 'string'
                ? payload['folioId']
                : entityId.startsWith('FOL-')
                  ? entityId
                  : '';
            const lineRecord: Record<string, unknown> = {
              lineId,
              folioId,
              entityId,
              hlcTimestamp: winning.hlcTimestamp,
              ...payload,
            };
            synchronizer.state.livePostedLineItems.push(lineRecord);
            const liveFolio = synchronizer.state.liveFolios.get(folioId);
            if (liveFolio) {
              liveFolio.lineItems.push(lineRecord);
              const rawCharge =
                payload['amountTry'] ??
                payload['grossAmountTry'] ??
                payload['chargeTry'] ??
                payload['amount'] ??
                '0.00';
              const chargeClean = String(rawCharge).replace(/[^\d.-]/g, '') || '0.00';
              const chargeMoney = Money.from(toDecimal(chargeClean), 'TRY');
              liveFolio.totalBalanceMoney = liveFolio.totalBalanceMoney.add(chargeMoney);
              (liveFolio as unknown as Record<string, unknown>)['balanceTry'] =
                liveFolio.totalBalanceMoney.amount.toFixed(2);
              const targetWin = liveFolio.windows[0];
              if (targetWin) {
                const winClean = String(targetWin.balanceTry ?? '0.00').replace(/[^\d.-]/g, '') || '0.00';
                const nextWinMoney = Money.from(toDecimal(winClean), 'TRY').add(chargeMoney);
                targetWin.balanceTry = nextWinMoney.amount.toFixed(2);
              }
            }
          }
        }

        if (winning.mutationType === 'PROFILE_PREFERENCE') {
          const existingRes = synchronizer.state.liveReservations.get(entityId);
          if (existingRes) {
            synchronizer.state.liveReservations.set(entityId, {
              ...existingRes,
              ...payload,
              winningHlc: winning.hlcTimestamp,
            });
          }
        }
      }
    }

    const drainedCount = pendingEdgeMutations.length;

    // Mark queued items as SYNCED_APPLIED (Even conflicted ones are reconciled via domain strategy and tracked in unresolvedConflicts)
    for (const item of this.state.queuedOfflineMutations) {
      if (item.status === 'QUEUED_OFFLINE') {
        item.status = 'SYNCED_APPLIED';
      }
    }

    // Record detected conflicts
    for (const c of reconciliation.conflictsDetected) {
      this.conflictSeq += 1;
      const conflictId = `conf_${Date.now()}_${this.conflictSeq}`;
      this.state.unresolvedConflicts.push({
        conflictId,
        entityId: c.entityId,
        resolution: c.resolution,
        winningHlc: c.winningHlc,
        resolvedByOperator: false,
      });
    }

    if (
      reconciliation.mergedByEntity.size > 0 ||
      drainedCount > 0 ||
      conflictEntities.size > 0
    ) {
      synchronizer.state.liveStateRevision += 1;
      resortDb.revisionCounter += 1;
    }

    this.state.mode = 'ONLINE_CLOUD_CONNECTED';
    this.state.edgeLeaseStatus = 'CLOUD_PRIMARY';
    this.state.partitionStartedAtIso = null;
    this.state.syncRevision += 1;

    return {
      ok: true,
      drainedCount,
      conflictsDetected: reconciliation.conflictsDetected,
      syncRevision: this.state.syncRevision,
      liveStateRevision: synchronizer.state.liveStateRevision,
      status: this.getStatus(),
    };
  }

  public resolveConflictManually(
    conflictId: string,
    operatorActorId: string,
  ): {
    ok: boolean;
    conflictId: string;
    resolvedByOperator: boolean;
    operatorActorId: string;
    syncRevision: number;
    conflict?: UnresolvedOfflineConflict | undefined;
  } {
    const trimmedConflictId = conflictId.trim();
    const target =
      trimmedConflictId.length > 0
        ? this.state.unresolvedConflicts.find((c) => c.conflictId === trimmedConflictId)
        : this.state.unresolvedConflicts.find((c) => !c.resolvedByOperator);

    if (!target) {
      return {
        ok: false,
        conflictId,
        resolvedByOperator: false,
        operatorActorId,
        syncRevision: this.state.syncRevision,
      };
    }

    target.resolvedByOperator = true;
    target.resolvedByActorId = operatorActorId;
    target.resolvedAtIso = new Date().toISOString();
    this.state.syncRevision += 1;

    return {
      ok: true,
      conflictId: target.conflictId,
      resolvedByOperator: true,
      operatorActorId,
      syncRevision: this.state.syncRevision,
      conflict: { ...target },
    };
  }
}

const TENANT_WAN_CONTROLLERS = new Map<string, WanPartitionSyncController>();

export function getWanPartitionSyncController(
  tenantId = 'default-tenant',
): WanPartitionSyncController {
  let controller = TENANT_WAN_CONTROLLERS.get(tenantId);
  if (!controller) {
    controller = new WanPartitionSyncController(tenantId);
    TENANT_WAN_CONTROLLERS.set(tenantId, controller);
  }
  return controller;
}

export function resetWanPartitionSyncControllers(): void {
  TENANT_WAN_CONTROLLERS.clear();
}
