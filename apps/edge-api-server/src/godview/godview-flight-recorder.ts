import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { canonicalizeJson, containsRawPii } from '@panoptesh/kernel';
import {
  getSharedPostgresPoolDriver,
  toDeterministicUuid,
  type DatabaseQueryClient,
  type SqlQueryDriver,
} from '@panoptesh/db';
import { getRouterStateSynchronizer } from '../state/router-state-synchronizer.js';

export function compressGodViewWidgetPayloads(
  widgets: Record<string, unknown>,
): string {
  const payloadBytes = Buffer.from(canonicalizeJson(widgets), 'utf8');
  const zstdCompress = (zlib as unknown as {
    zstdCompressSync?: (input: Buffer) => Buffer;
  }).zstdCompressSync;
  const compressed =
    typeof zstdCompress === 'function'
      ? zstdCompress(payloadBytes)
      : zlib.gzipSync(payloadBytes);
  return compressed.toString('base64');
}

export function decompressGodViewWidgetPayloads(
  compressedB64: string,
): Record<string, unknown> {
  const trimmed = compressedB64.trim();
  if (trimmed.startsWith('{')) {
    return JSON.parse(trimmed) as Record<string, unknown>;
  }
  const buf = Buffer.from(trimmed, 'base64');
  // Gzip magic bytes: 0x1f 0x8b
  if (buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b) {
    const decompressed = zlib.gunzipSync(buf).toString('utf8');
    return JSON.parse(decompressed) as Record<string, unknown>;
  }
  const zstdDecompress = (zlib as unknown as {
    zstdDecompressSync?: (input: Buffer) => Buffer;
  }).zstdDecompressSync;
  if (typeof zstdDecompress === 'function') {
    const decompressed = zstdDecompress(buf).toString('utf8');
    return JSON.parse(decompressed) as Record<string, unknown>;
  }
  const decompressed = zlib.gunzipSync(buf).toString('utf8');
  return JSON.parse(decompressed) as Record<string, unknown>;
}

// =============================================================================
// The 18 Synchronized God View Widgets on EXEC-01B
// =============================================================================

export type GodViewWidgetId =
  | 'W01'
  | 'W02'
  | 'W03'
  | 'W04'
  | 'W05'
  | 'W06'
  | 'W07'
  | 'W08'
  | 'W09'
  | 'W10'
  | 'W11'
  | 'W12'
  | 'W13'
  | 'W14'
  | 'W15'
  | 'W16'
  | 'W17'
  | 'W18';

export interface GodViewWidgetDefinition {
  readonly widgetId: GodViewWidgetId;
  readonly name: string;
  readonly description: string;
  readonly departmentNo: number;
}

export const GODVIEW_WIDGET_CATALOGUE: readonly GodViewWidgetDefinition[] = [
  {
    widgetId: 'W01',
    name: 'Live Campus 2D/3D Building & Villa Block Map',
    description: 'Color-codes blocks (A1..D8, Villas, Spa, Outlets) by room readiness, lock-off coupling, and active work orders.',
    departmentNo: 2,
  },
  {
    widgetId: 'W02',
    name: 'Cuma/Pazar 450-Unit Turnover Velocity Gauge',
    description: 'Dual-needle speedometer comparing actual units cleaned per 15-minute window against the trajectory required for 16:00 SLA delivery.',
    departmentNo: 12,
  },
  {
    widgetId: 'W03',
    name: 'Geothermal Loop, Boiler & Legionella Safety Strip',
    description: 'Real-time geothermal intake/return temperatures, plate heat-exchanger Delta P, and >= 50°C loop compliance (OPS-05-LEG).',
    departmentNo: 13,
  },
  {
    widgetId: 'W04',
    name: '5D Thermal Spa, Pools & Aile Banyoları Turnaround Matrix',
    description: 'Live bather loads (GX-04), therapist fatigue meters, and the 24-slot family suite drain-clean-refill timeline (SPA-05).',
    departmentNo: 8,
  },
  {
    widgetId: 'W05',
    name: 'Multi-VKN Cash, Folio & Outlet POS Live Revenue Ticker',
    description: 'Intraday revenue vs. budget across Hotel, Clinic, and HOA entities with isolated Kur Farkı.',
    departmentNo: 16,
  },
  {
    widgetId: 'W06',
    name: 'Dual KBS (Jandarma / EGM), UBL-TR E-Doc & Logo REST API Outbox Health',
    description: 'Outbox countdown timers (>2h P1 alert), ETTN locks, and sync latency.',
    departmentNo: 17,
  },
  {
    widgetId: 'W07',
    name: 'Open DÖF (CAPA) & Departmental SLA Breach Radar',
    description: 'Concentric radar plotting active guest requests (GX-01) and engineering tickets (OPS-05) by minutes to breach.',
    departmentNo: 1,
  },
  {
    widgetId: 'W08',
    name: 'Campus Micro-Climate, Weather & Highway Arrival Wave Feed',
    description: 'Ambient campus weather, seasonal forecasts, and weekend highway arrival wave ETA distributions.',
    departmentNo: 4,
  },
  {
    widgetId: 'W09',
    name: 'Main Kitchen Course-Paced KDS & Open-Buffet Replenishment Pulse',
    description: 'Ala Carte KDS course aging histogram (FNB-02) + buffet turnstile entry rate vs. pan replenishment latency (FNB-04).',
    departmentNo: 11,
  },
  {
    widgetId: 'W10',
    name: 'Devremülk OPC Sales Tour Funnel & Çark Floor Matrix',
    description: 'Live status of prospect families (Welcome -> Tour -> Table -> Closer) and 14-day Cayma lock tracking (TS-02 / TS-04).',
    departmentNo: 15,
  },
  {
    widgetId: 'W11',
    name: '634 KMK Aidat, Senet Vault & Arriving Delinquency Intercept Pulse',
    description: 'Monthly collection progress and alerts for arriving owners with overdue dues (TS-05 / TS-11).',
    departmentNo: 15,
  },
  {
    widgetId: 'W12',
    name: 'Online Turnstile (GX-04), Queue-Room Auto-Activate & Main Gate ANPR Monitor',
    description: 'Turnstile throughput, tap rejections, and Queue-Room (PMS-07) auto-activation events.',
    departmentNo: 7,
  },
  {
    widgetId: 'W13',
    name: 'WMS Cold-Chain HACCP, 72h Şahit Numune & FEFO Expiry Strip',
    description: 'Walk-in chiller temps, 72-hour witness sample compliance (WMS-07), and near-expiry lots (WMS-04).',
    departmentNo: 14,
  },
  {
    widgetId: 'W14',
    name: 'Housekeeping Block Pantry Linen Par & Laundry Chute Tracker',
    description: 'Clean vs. soiled linen sets across block pantries (OPS-04) and central laundry inventories.',
    departmentNo: 12,
  },
  {
    widgetId: 'W15',
    name: 'In-Stay Pulse (GX-10), Call Center (CRO) & WhatsApp SLA Triage',
    description: 'Live call queue wait times, 3DS Pay-by-Link conversions, and guest satisfaction pulse scores.',
    departmentNo: 7,
  },
  {
    widgetId: 'W16',
    name: 'Energy (kWh), Water (Liters) & Geothermal Consumption per Occupied Room (POR)',
    description: 'Real-time utility intensity benchmarked against local heating degree-days (OPS-05-NRG / RPT-ENG-UTIL).',
    departmentNo: 13,
  },
  {
    widgetId: 'W17',
    name: 'PDKS Shift Attendance, SGK Gate & Tourism Denkleştirme Coverage',
    description: 'Live clock-ins vs. scheduled rosters (HR-02) overlaid against Law 4857 hour banks (HR-01).',
    departmentNo: 20,
  },
  {
    widgetId: 'W18',
    name: 'Zero-Downtime Night Audit, GMP-3 YN ÖKC Z-Batch & Period Closure Readiness',
    description: 'Pre-flight checklist (PMS-10) for midnight rollover, EFT-POS reconciliation, and trial balance proofs.',
    departmentNo: 18,
  },
];

// =============================================================================
// Flight Recorder 1-Minute State Ring (fact_godview_state_1m)
// =============================================================================

export interface FactGodviewState1m {
  readonly tenantId: string;
  readonly snapshotMinute: string; // ISO minute e.g. "2026-11-13T14:32:00.000Z"
  readonly wanPartitionActive: 0 | 1;
  readonly isReconstructed: 0 | 1;
  readonly cdcLsnVersion: bigint | number;
  readonly widgetPayloadsZstd: string;
  readonly widgetStates: Record<GodViewWidgetId, Record<string, unknown>>;
}

export interface CaptureSnapshotInput {
  readonly tenantId: string;
  readonly snapshotMinute: string | Date;
  readonly wanHeartbeatLatencyMs: number;
  readonly isReconstructed?: boolean;
  readonly cdcLsnVersion: bigint | number;
  readonly widgetStates: Partial<Record<GodViewWidgetId, Record<string, unknown>>>;
}

function toFlightRecorderUuid(namespace: string, rawId: string): string {
  return toDeterministicUuid(namespace, rawId);
}

export interface PersistGodViewSnapshotOptions {
  readonly tenantUuid?: string | undefined;
  readonly actorUserUuid?: string | undefined;
  readonly sellerVknUuid?: string | undefined;
}

export class FlightRecorderStateRing {
  private readonly snapshots = new Map<string, FactGodviewState1m>();
  private driver: SqlQueryDriver | DatabaseQueryClient | undefined;
  private lastPersistedHashByTenant = new Map<string, string>();

  constructor(options?: { driver?: SqlQueryDriver | DatabaseQueryClient | undefined }) {
    this.driver = options?.driver;
  }

  public setDriver(driver: SqlQueryDriver | DatabaseQueryClient | undefined): void {
    this.driver = driver;
  }

  public getDriver(): SqlQueryDriver | DatabaseQueryClient | undefined {
    return this.driver;
  }

  private buildKey(tenantId: string, minute: string): string {
    return `${tenantId}:${minute}`;
  }

  insertOrReplace(snapshot: FactGodviewState1m): {
    snapshot: FactGodviewState1m;
    action: 'INSERTED' | 'REPLACED' | 'DEDUPLICATED';
  } {
    const key = this.buildKey(snapshot.tenantId, snapshot.snapshotMinute);
    const existing = this.snapshots.get(key);

    if (!existing) {
      this.snapshots.set(key, snapshot);
      return { snapshot, action: 'INSERTED' };
    }

    const newLsn = BigInt(snapshot.cdcLsnVersion);
    const existingLsn = BigInt(existing.cdcLsnVersion);

    if (newLsn > existingLsn) {
      this.snapshots.set(key, snapshot);
      return { snapshot, action: 'REPLACED' };
    }

    // Identical or older LSN -> deduplicate (ReplacingMergeTree idempotency)
    return { snapshot: existing, action: 'DEDUPLICATED' };
  }

  public async persistSnapshotToAuditTrail(
    snapshot: FactGodviewState1m,
    db: SqlQueryDriver | DatabaseQueryClient | undefined = this.driver,
    options: PersistGodViewSnapshotOptions = {},
  ): Promise<{ persisted: boolean; eventUuid?: string }> {
    if (!db) {
      return { persisted: false };
    }
    const tenantUuid = options.tenantUuid ?? toFlightRecorderUuid('tenant', snapshot.tenantId);
    const actorUserUuid = options.actorUserUuid ?? null;
    const eventUuid = toFlightRecorderUuid(
      `godview_audit:${tenantUuid}`,
      `${snapshot.snapshotMinute}:${snapshot.cdcLsnVersion.toString()}`,
    );
    const aggregateId = toFlightRecorderUuid('godview_ring', snapshot.tenantId);
    const occurredAtIso = /^\d{4}-\d{2}-\d{2}T/.test(snapshot.snapshotMinute)
      ? snapshot.snapshotMinute
      : new Date().toISOString();
    const businessDate = occurredAtIso.slice(0, 10);
    const prevHash =
      this.lastPersistedHashByTenant.get(tenantUuid) ??
      crypto.createHash('sha256').update(`godview_genesis:${tenantUuid}`).digest('hex');
    const diffPayload = {
      snapshotMinute: snapshot.snapshotMinute,
      wanPartitionActive: snapshot.wanPartitionActive,
      isReconstructed: snapshot.isReconstructed,
      cdcLsnVersion: snapshot.cdcLsnVersion.toString(),
      widgetPayloadsZstd: snapshot.widgetPayloadsZstd,
    };
    const currHash = crypto
      .createHash('sha256')
      .update(`${prevHash}:${canonicalizeJson(diffPayload)}`)
      .digest('hex');
    this.lastPersistedHashByTenant.set(tenantUuid, currHash);

    const insertSql = `
      INSERT INTO public.audit_trail_events (
        event_uuid, tenant_id, seller_vkn_id, origin_node, shard_id, shard_seq_no,
        occurred_at, business_date, actor_user_id, department_code, screen_code,
        action_type, aggregate_type, aggregate_id, public_diff_jsonb,
        prev_event_sha256, event_sha256
      ) VALUES (
        $1::uuid, $2::uuid, $3::uuid, 'CLOUD', 0, $4::bigint,
        $5::timestamptz, $6::date, $7::uuid, 'EXEC', 'EXEC-01B',
        'GODVIEW_1M_SNAPSHOT', 'GODVIEW_RING', $8::uuid, $9::jsonb,
        $10, $11
      )
      ON CONFLICT DO NOTHING
    `;
    const params = [
      eventUuid,
      tenantUuid,
      options.sellerVknUuid ?? null,
      snapshot.cdcLsnVersion.toString(),
      occurredAtIso,
      businessDate,
      actorUserUuid,
      aggregateId,
      JSON.stringify(diffPayload),
      prevHash,
      currHash,
    ];

    if (typeof (db as Partial<SqlQueryDriver>).withTenantTransaction === 'function') {
      await (db as SqlQueryDriver).withTenantTransaction(tenantUuid, async (client) => {
        await client.query(insertSql, params);
      });
    } else {
      await db.query(insertSql, params);
    }

    return { persisted: true, eventUuid };
  }

  getByMinute(tenantId: string, minute: string): FactGodviewState1m | undefined {
    return this.snapshots.get(this.buildKey(tenantId, minute));
  }

  getAllSnapshots(): readonly FactGodviewState1m[] {
    return Array.from(this.snapshots.values());
  }

  size(): number {
    return this.snapshots.size;
  }

  clear(): void {
    this.snapshots.clear();
  }
}

export const globalFlightRecorderStateRing = new FlightRecorderStateRing();

/**
 * Validates that widget payload contains ZERO PII fields before archiving.
 */
function assertZeroPiiPayload(data: unknown): void {
  const prohibitedPiiPatterns = [
    /\b[1-9]\d{10}\b/, // Turkish 11-digit TCKN
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i, // Email
    /\b(?:\+?90|0)?\s*[5]\d{2}\s*\d{3}\s*\d{2}\s*\d{2}\b/, // Turkish GSM
    /\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13})\b/, // Credit Card PAN
  ];

  const json = canonicalizeJson(data);
  if (containsRawPii(json)) {
    throw new Error(
      `PII Violation in Flight Recorder Snapshot: detected raw personal identifier in state payload`,
    );
  }
  for (const pattern of prohibitedPiiPatterns) {
    if (pattern.test(json)) {
      throw new Error(
        `PII Violation in Flight Recorder Snapshot: detected raw personal identifier in state payload`,
      );
    }
  }
}

/**
 * Captures a zero-PII 1-minute snapshot into the ClickHouse 24.8 LTS flight recorder state ring.
 * Enforces:
 * 1. WAN Partition flag: Sets wan_partition_active = 1 if wanHeartbeatLatencyMs > 6000ms.
 * 2. ReplacingMergeTree(cdc_lsn_version) deduplication semantics.
 * 3. Strict Zero-PII compliance across all 18 widgets.
 * 4. Node 22 native zstd payload compression (`widgetPayloadsZstd`).
 */
export function captureGodView1mSnapshot(
  input: CaptureSnapshotInput,
  ring: FlightRecorderStateRing = globalFlightRecorderStateRing,
): {
  snapshot: FactGodviewState1m;
  action: 'INSERTED' | 'REPLACED' | 'DEDUPLICATED';
} {
  const minuteStr =
    typeof input.snapshotMinute === 'string'
      ? input.snapshotMinute
      : input.snapshotMinute.toISOString();

  // Validate Zero-PII across all widget payloads
  assertZeroPiiPayload(input.widgetStates);

  // Enforce WAN heartbeat threshold (> 6,000 ms = partition active)
  const wanPartitionActive = input.wanHeartbeatLatencyMs > 6000 ? 1 : 0;
  const isReconstructed = input.isReconstructed ? 1 : 0;

  // Build full 18-widget state object
  const fullWidgets: Record<GodViewWidgetId, Record<string, unknown>> = {} as Record<
    GodViewWidgetId,
    Record<string, unknown>
  >;

  for (const def of GODVIEW_WIDGET_CATALOGUE) {
    const provided = input.widgetStates[def.widgetId];
    fullWidgets[def.widgetId] = provided ?? {
      widgetId: def.widgetId,
      name: def.name,
      departmentNo: def.departmentNo,
      operationalStatus: 'NORMAL',
      activeMetricCount: 0,
      timestamp: minuteStr,
    };
  }

  const snapshot: FactGodviewState1m = {
    tenantId: input.tenantId,
    snapshotMinute: minuteStr,
    wanPartitionActive,
    isReconstructed,
    cdcLsnVersion: input.cdcLsnVersion,
    widgetPayloadsZstd: compressGodViewWidgetPayloads(fullWidgets),
    widgetStates: fullWidgets,
  };

  return ring.insertOrReplace(snapshot);
}

export async function recordSnapshotToPostgresAsync(
  db: SqlQueryDriver | DatabaseQueryClient,
  snapshot: FactGodviewState1m,
): Promise<{
  persisted: boolean;
  action: 'UPSERTED' | 'DEDUPLICATED';
}> {
  const occurredAtIso = /^\d{4}-\d{2}-\d{2}T/.test(snapshot.snapshotMinute)
    ? snapshot.snapshotMinute
    : new Date().toISOString();
  const upsertRes = await db.query<{ cdc_lsn_version: string | number }>(
    `INSERT INTO panoptesh_runtime.fact_godview_state_1m (
       tenant_id, snapshot_minute, wan_partition_active, is_reconstructed,
       cdc_lsn_version, widget_payloads_gz
     ) VALUES ($1, $2::timestamptz, $3, $4, $5::bigint, $6)
     ON CONFLICT (tenant_id, snapshot_minute) DO UPDATE SET
       wan_partition_active = EXCLUDED.wan_partition_active,
       is_reconstructed = EXCLUDED.is_reconstructed,
       cdc_lsn_version = EXCLUDED.cdc_lsn_version,
       widget_payloads_gz = EXCLUDED.widget_payloads_gz
     WHERE panoptesh_runtime.fact_godview_state_1m.cdc_lsn_version < EXCLUDED.cdc_lsn_version
     RETURNING cdc_lsn_version`,
    [
      snapshot.tenantId,
      occurredAtIso,
      snapshot.wanPartitionActive === 1,
      snapshot.isReconstructed === 1,
      snapshot.cdcLsnVersion.toString(),
      snapshot.widgetPayloadsZstd,
    ],
  );

  if ((upsertRes.rowCount ?? 0) > 0) {
    await db.query(
      'REFRESH MATERIALIZED VIEW panoptesh_runtime.mv_godview_property_15m_rollup',
    );
    return { persisted: true, action: 'UPSERTED' };
  }
  return { persisted: true, action: 'DEDUPLICATED' };
}

export async function replayMinuteFromPostgresAsync(
  db: SqlQueryDriver | DatabaseQueryClient,
  targetMinute: string | Date,
  options?: TimeMachineScrubOptions,
): Promise<TimeMachineScrubResult> {
  const minuteStr =
    typeof targetMinute === 'string' ? targetMinute : targetMinute.toISOString();
  const tenantId = options?.tenantId ?? 'default-tenant';

  const res = await db.query<{
    tenant_id: string;
    snapshot_minute: Date | string;
    wan_partition_active: boolean;
    is_reconstructed: boolean;
    cdc_lsn_version: string | number;
    widget_payloads_gz: string;
  }>(
    `SELECT tenant_id, snapshot_minute, wan_partition_active, is_reconstructed,
            cdc_lsn_version, widget_payloads_gz
     FROM panoptesh_runtime.fact_godview_state_1m
     WHERE tenant_id = $1 AND snapshot_minute = $2::timestamptz
     LIMIT 1`,
    [tenantId, minuteStr],
  );

  const row = res.rows[0];
  if (!row) {
    return {
      found: false,
      targetMinute: minuteStr,
      snapshot: null,
      wanPartitionActive: false,
      wanPartitionBadge: null,
      isReconstructed: false,
      corridorExcluded: false,
      widgets: null,
    };
  }

  const widgets = decompressGodViewWidgetPayloads(row.widget_payloads_gz) as Record<
    GodViewWidgetId,
    Record<string, unknown>
  >;
  const wanActive = Boolean(row.wan_partition_active);
  const isRecon = Boolean(row.is_reconstructed);
  const shouldExcludeCorridor = isRecon && !options?.includeReconstructed;

  const snapshot: FactGodviewState1m = {
    tenantId: row.tenant_id,
    snapshotMinute: new Date(row.snapshot_minute).toISOString(),
    wanPartitionActive: wanActive ? 1 : 0,
    isReconstructed: isRecon ? 1 : 0,
    cdcLsnVersion: Number(row.cdc_lsn_version),
    widgetPayloadsZstd: row.widget_payloads_gz,
    widgetStates: widgets,
  };

  return {
    found: true,
    targetMinute: minuteStr,
    snapshot,
    wanPartitionActive: wanActive,
    wanPartitionBadge: wanActive ? WAN_PARTITION_AMBER_BADGE : null,
    isReconstructed: isRecon,
    corridorExcluded: shouldExcludeCorridor,
    ...(shouldExcludeCorridor
      ? {
          corridorExclusionReason:
            'Historical frame was reconstructed after WAN heal; excluded from operational corridor percentiles per T-451 baseline rules unless explicitly toggled.',
        }
      : {}),
    widgets,
  };
}

export async function captureGodView1mSnapshotAsync(
  input: CaptureSnapshotInput,
  options: PersistGodViewSnapshotOptions & {
    readonly ring?: FlightRecorderStateRing | undefined;
    readonly db?: SqlQueryDriver | DatabaseQueryClient | undefined;
  } = {},
): Promise<{
  snapshot: FactGodviewState1m;
  action: 'INSERTED' | 'REPLACED' | 'DEDUPLICATED';
  persistedToPostgres: boolean;
  persistedToAuditTrail: boolean;
  auditEventUuid?: string;
}> {
  const ring = options.ring ?? globalFlightRecorderStateRing;
  const captured = captureGodView1mSnapshot(input, ring);
  const db = options.db ?? ring.getDriver();
  let persistedToPostgres = false;
  if (db) {
    const pgRes = await recordSnapshotToPostgresAsync(db, captured.snapshot);
    persistedToPostgres = pgRes.persisted;
  }
  const auditRes = await ring.persistSnapshotToAuditTrail(captured.snapshot, db, options);
  return {
    ...captured,
    persistedToPostgres,
    persistedToAuditTrail: auditRes.persisted,
    ...(auditRes.eventUuid ? { auditEventUuid: auditRes.eventUuid } : {}),
  };
}

// =============================================================================
// Time-Machine Scrubbing Engine (Sub-50ms Historical State Rewind)
// =============================================================================

export interface TimeMachineScrubOptions {
  readonly tenantId?: string;
  readonly includeReconstructed?: boolean;
}

export interface TimeMachineScrubResult {
  readonly found: boolean;
  readonly targetMinute: string;
  readonly snapshot: FactGodviewState1m | null;
  readonly wanPartitionActive: boolean;
  readonly wanPartitionBadge: string | null;
  readonly isReconstructed: boolean;
  readonly corridorExcluded: boolean;
  readonly corridorExclusionReason?: string;
  readonly widgets: Record<GodViewWidgetId, Record<string, unknown>> | null;
}

export const WAN_PARTITION_AMBER_BADGE = '[WAN PARTITIONED: CLOUD 80% LEASE EXCLUDED]' as const;

/**
 * Scrubs the 1-minute flight recorder time-machine to an exact minute.
 * Enforces:
 * 1. WAN Partition Badge: If wan_partition_active = 1, returns amber UI badge.
 * 2. T-451 Corridor Exclusion: If is_reconstructed = 1 and !includeReconstructed,
 *    flags corridor exclusion to prevent baseline skew.
 */
export function scrubGodViewTimeMachine(
  targetMinute: string | Date,
  options?: TimeMachineScrubOptions,
  ring: FlightRecorderStateRing = globalFlightRecorderStateRing,
): TimeMachineScrubResult {
  const minuteStr =
    typeof targetMinute === 'string' ? targetMinute : targetMinute.toISOString();
  const tenantId = options?.tenantId ?? 'default-tenant';

  const snapshot = ring.getByMinute(tenantId, minuteStr);

  if (!snapshot) {
    return {
      found: false,
      targetMinute: minuteStr,
      snapshot: null,
      wanPartitionActive: false,
      wanPartitionBadge: null,
      isReconstructed: false,
      corridorExcluded: false,
      widgets: null,
    };
  }

  const wanActive = snapshot.wanPartitionActive === 1;
  const isRecon = snapshot.isReconstructed === 1;
  const shouldExcludeCorridor = isRecon && !options?.includeReconstructed;

  return {
    found: true,
    targetMinute: minuteStr,
    snapshot,
    wanPartitionActive: wanActive,
    wanPartitionBadge: wanActive ? WAN_PARTITION_AMBER_BADGE : null,
    isReconstructed: isRecon,
    corridorExcluded: shouldExcludeCorridor,
    ...(shouldExcludeCorridor
      ? {
          corridorExclusionReason:
            'Historical frame was reconstructed after WAN heal; excluded from operational corridor percentiles per T-451 baseline rules unless explicitly toggled.',
        }
      : {}),
    widgets: snapshot.widgetStates,
  };
}

// =============================================================================
// Universal 1-Click Action Drawer Engine
// =============================================================================

export type GodViewActionType =
  | 'COLLABORATION_MENTION'
  | 'WORK_ORDER_DISPATCH'
  | 'FORMAL_DOF_CAPA';

export interface CollaborationMentionPayload {
  readonly entityType: 'ROOM' | 'GUEST_STAY' | 'FOLIO' | 'TICKET' | 'TURNOVER_CART' | 'RISER';
  readonly entityId: string;
  readonly authorActorId: string;
  readonly targetActorId: string;
  readonly comment: string;
  readonly frozenGodviewTs: string;
}

export interface WorkOrderDispatchPayload {
  readonly entityType: string;
  readonly entityId: string;
  readonly roomNumber?: string;
  readonly blockId?: string;
  readonly faultCode: string;
  readonly priority: 'P1_EMERGENCY' | 'P2_HIGH' | 'P3_NORMAL';
  readonly dispatchedBy: string;
}

export interface FormalDofCapaPayload {
  readonly entityType: string;
  readonly entityId: string;
  readonly departmentNo: number;
  readonly rootCauseCategory: string;
  readonly initialFindings: string;
  readonly initiatorActorId: string;
}

export type GodViewEntityActionRequest =
  | { readonly actionType: 'COLLABORATION_MENTION'; readonly payload: CollaborationMentionPayload }
  | { readonly actionType: 'WORK_ORDER_DISPATCH'; readonly payload: WorkOrderDispatchPayload }
  | { readonly actionType: 'FORMAL_DOF_CAPA'; readonly payload: FormalDofCapaPayload };

export interface GodViewEntityActionResult {
  readonly success: boolean;
  readonly actionType: GodViewActionType;
  readonly recordId: string;
  readonly targetTable: string;
  readonly details: Record<string, unknown>;
  readonly timestamp: string;
}

let actionCounter = 0;

/**
 * Universal 1-Click Action Drawer Dispatcher (EXEC-01B / EXEC-02)
 * Supports:
 * 1. Contextual @mention thread creation in entity_collaboration_mention with frozenGodviewTs attached.
 * 2. 1-Click Work Order dispatch under OPS-05 / GX-01.
 * 3. 1-Click Formal DÖF (CAPA) initiation in quality_dof_capa_case.
 */
export function executeGodViewEntityAction(
  request: GodViewEntityActionRequest,
  tenantId?: string,
): GodViewEntityActionResult {
  const timestamp = new Date().toISOString();
  const recordId = `act_${Date.now()}_${++actionCounter}`;

  switch (request.actionType) {
    case 'COLLABORATION_MENTION': {
      const p = request.payload;
      return {
        success: true,
        actionType: 'COLLABORATION_MENTION',
        recordId,
        targetTable: 'entity_collaboration_mention',
        details: {
          entityType: p.entityType,
          entityId: p.entityId,
          authorActorId: p.authorActorId,
          targetActorId: p.targetActorId,
          comment: p.comment,
          frozenGodviewTs: p.frozenGodviewTs,
          status: 'MENTION_POSTED',
        },
        timestamp,
      };
    }

    case 'WORK_ORDER_DISPATCH': {
      const p = request.payload;
      const workOrderDetails = {
        workOrderId: `wo_${recordId}`,
        dispatchProtocol: 'OPS-05_GX-01',
        entityType: p.entityType,
        entityId: p.entityId,
        roomNumber: p.roomNumber ?? 'UNSPECIFIED',
        blockId: p.blockId ?? 'UNSPECIFIED',
        faultCode: p.faultCode,
        priority: p.priority,
        dispatchedBy: p.dispatchedBy,
        status: 'DISPATCHED',
      };
      if (tenantId && tenantId.trim().length > 0) {
        getRouterStateSynchronizer(tenantId.trim()).state.liveCmmsTickets.push({
          ...workOrderDetails,
          assetId: p.entityId,
          linkedRoomId: p.roomNumber ?? 'UNSPECIFIED',
          roomLockedOoo: false,
        });
      }
      return {
        success: true,
        actionType: 'WORK_ORDER_DISPATCH',
        recordId,
        targetTable: 'cmms_engineering_work_order',
        details: workOrderDetails,
        timestamp,
      };
    }

    case 'FORMAL_DOF_CAPA': {
      const p = request.payload;
      return {
        success: true,
        actionType: 'FORMAL_DOF_CAPA',
        recordId,
        targetTable: 'quality_dof_capa_case',
        details: {
          capaCaseId: `capa_${recordId}`,
          entityType: p.entityType,
          entityId: p.entityId,
          departmentNo: p.departmentNo,
          rootCauseCategory: p.rootCauseCategory,
          initialFindings: p.initialFindings,
          initiatorActorId: p.initiatorActorId,
          status: 'CAPA_INITIATED',
        },
        timestamp,
      };
    }
  }
}

export async function executeGodViewEntityActionAsync(
  request: GodViewEntityActionRequest,
  options: {
    readonly driver?: SqlQueryDriver | undefined;
    readonly tenantId?: string | undefined;
  } = {},
): Promise<GodViewEntityActionResult & { persistedToPostgres: boolean; persistedRecordUuid: string }> {
  if (request.actionType === 'COLLABORATION_MENTION') {
    assertZeroPiiPayload({ comment: request.payload.comment });
  }

  const syncResult = executeGodViewEntityAction(request);
  const driver = options.driver ?? getSharedPostgresPoolDriver();
  const tenantId = options.tenantId ?? 'default-tenant';
  const tenantUuid = toFlightRecorderUuid('tenant', tenantId);
  const campusCode = `CMP-${tenantUuid.replace(/-/g, '').slice(0, 16).toUpperCase()}`;

  const persistedRecordUuid = await driver.withTenantTransaction(tenantUuid, async (client) => {
    await client.query(
      `INSERT INTO public.resort_tenant_campus (
         tenant_id, campus_code, campus_name, current_business_date, default_currency
       ) VALUES ($1::uuid, $2, $3, CURRENT_DATE, 'TRY')
       ON CONFLICT DO NOTHING`,
      [tenantUuid, campusCode, `Panoptes Campus (${tenantId})`],
    );

    const defaultStaffUuid = toFlightRecorderUuid(`staff:${tenantUuid}`, 'sys_operator');
    await client.query(
      `INSERT INTO public.iam_staff_user (
         user_id, tenant_id, username, full_name, role_code, department_no
       ) VALUES ($1::uuid, $2::uuid, 'sys_operator', 'System Operational Actor', 'GENERAL_MANAGER', 1)
       ON CONFLICT (tenant_id, username) DO NOTHING`,
      [defaultStaffUuid, tenantUuid],
    );
    const staffRes = await client.query<{ user_id: string }>(
      `SELECT user_id::text FROM public.iam_staff_user
       WHERE tenant_id = $1::uuid AND username = 'sys_operator' LIMIT 1`,
      [tenantUuid],
    );
    const actorUserUuid = staffRes.rows[0]?.user_id ?? defaultStaffUuid;

    switch (request.actionType) {
      case 'COLLABORATION_MENTION': {
        const p = request.payload;
        const commentUuid = toFlightRecorderUuid(`collab_mention:${tenantUuid}`, syncResult.recordId);
        const entityUuid = toFlightRecorderUuid(`entity:${tenantUuid}`, p.entityId);
        const targetActorUuid = toFlightRecorderUuid(`actor:${tenantUuid}`, p.targetActorId);
        await client.query(
          `INSERT INTO public.entity_collaboration_mention (
             comment_id, tenant_id, entity_type, entity_id, author_user_id,
             mentioned_user_ids, frozen_godview_ts, message_body_redacted
           ) VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid[], $7::timestamptz, $8)
           ON CONFLICT (comment_id) DO NOTHING`,
          [
            commentUuid,
            tenantUuid,
            p.entityType.slice(0, 32),
            entityUuid,
            actorUserUuid,
            [targetActorUuid],
            p.frozenGodviewTs,
            p.comment,
          ],
        );
        return commentUuid;
      }

      case 'WORK_ORDER_DISPATCH': {
        const p = request.payload;
        const workOrderKey = String(syncResult.details['workOrderId'] ?? syncResult.recordId);
        const woUuid = toFlightRecorderUuid(`cmms_wo:${tenantUuid}`, workOrderKey);
        const lookupRoom = p.roomNumber?.trim();
        let unitUuid: string | null = null;
        if (lookupRoom) {
          const unitRes = await client.query<{ unit_id: string }>(
            `SELECT unit_id::text FROM public.physical_unit
             WHERE tenant_id = $1::uuid AND unit_number = $2 LIMIT 1`,
            [tenantUuid, lookupRoom],
          );
          unitUuid = unitRes.rows[0]?.unit_id ?? null;
        }
        await client.query(
          `INSERT INTO public.cmms_engineering_work_order (
             wo_id, tenant_id, unit_id, wo_priority, hold_classification,
             assigned_tech_user_id, wo_status, target_sla_at
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'NONE', $5::uuid, 'DISPATCHED', NOW() + interval '2 hours')
           ON CONFLICT (wo_id) DO NOTHING`,
          [woUuid, tenantUuid, unitUuid, p.priority.slice(0, 16), actorUserUuid],
        );
        return woUuid;
      }

      case 'FORMAL_DOF_CAPA': {
        const p = request.payload;
        const capaKey = String(syncResult.details['capaCaseId'] ?? syncResult.recordId);
        const dofUuid = toFlightRecorderUuid(`quality_dof:${tenantUuid}`, capaKey);
        const entityUuid = toFlightRecorderUuid(`entity:${tenantUuid}`, p.entityId);
        const dofCode = `DOF-${crypto.createHash('sha256').update(capaKey).digest('hex').slice(0, 12).toUpperCase()}`.slice(0, 24);
        await client.query(
          `INSERT INTO public.quality_dof_capa_case (
             dof_id, tenant_id, dof_code, department_no, target_entity_type, target_entity_id,
             root_cause_hypothesis, corrective_action_plan, dof_status, owner_user_id, due_date
           ) VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6::uuid, $7, $8, 'OPEN_INVESTIGATION', $9::uuid, CURRENT_DATE + 7)
           ON CONFLICT (dof_id) DO NOTHING`,
          [
            dofUuid,
            tenantUuid,
            dofCode,
            p.departmentNo,
            p.entityType.slice(0, 32),
            entityUuid,
            p.rootCauseCategory,
            p.initialFindings,
            actorUserUuid,
          ],
        );
        return dofUuid;
      }
    }
  });

  return {
    ...syncResult,
    persistedToPostgres: true,
    persistedRecordUuid,
  };
}
