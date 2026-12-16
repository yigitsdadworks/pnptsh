#!/usr/bin/env node

/**
 * Panoptes Resort OS — Dedicated Long-Running Background Worker (`scripts/run-background-worker.mjs`)
 *
 * Executes statutory outbox dispatch (<= 60s polling SLA), service-ticket SLA escalations,
 * and Night Audit rollover outside Vercel's 30-second serverless function limit and without
 * ephemeral in-memory state (all outbox leases and audit locks live in PostgreSQL).
 *
 * Usage:
 *   # Continuous long-running daemon (default 30s poll interval, max 60s):
 *   DATABASE_URL="postgres://..." node scripts/run-background-worker.mjs
 *
 *   # Single-cycle sweep (e.g. systemd timer / k8s CronJob / CI verification):
 *   DATABASE_URL="postgres://..." node scripts/run-background-worker.mjs --once
 *
 *   # Explicit Night Audit execution (unbounded by serverless 30s limit):
 *   DATABASE_URL="postgres://..." node scripts/run-background-worker.mjs --once --run-night-audit --tenant-id=<uuid>
 */

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

let dbModule;
try {
  dbModule = await import('@panoptesh/db');
} catch {
  dbModule = await import('../packages/db/dist/index.js');
}

const {
  PostgresPoolSqlDriver,
  ExternalIntegrationHubRepository,
  ServiceTicketRepository,
  CoreFolioAndNightAuditRepository,
  PostgresSubjectEncryptionKeyRepository,
  KvkkFiscalRetentionError,
  KVKK_ACTIVE_RESERVATION_STATUSES,
  checkDatabaseSchemaParityAsync,
  toDeterministicUuid,
} = dbModule;

export const MAX_OUTBOX_POLL_INTERVAL_MS = 60_000;
export const DEFAULT_OUTBOX_POLL_INTERVAL_MS = 30_000;
export const DEFAULT_KVKK_DESTRUCTION_INTERVAL_DAYS = 180;
export const DEFAULT_KVKK_RETENTION_INACTIVITY_DAYS = 1825; // 5 years

export function resolveKvkkDestructionIntervalDays(rawValue) {
  const parsed = Number(
    rawValue ?? process.env['PANOPTESH_KVKK_DESTRUCTION_INTERVAL_DAYS'] ?? DEFAULT_KVKK_DESTRUCTION_INTERVAL_DAYS,
  );
  if (!Number.isFinite(parsed) || parsed < 1) {
    throw new Error(
      `INVALID_KVKK_DESTRUCTION_INTERVAL_DAYS: interval must be >= 1 day (received '${String(rawValue)}').`,
    );
  }
  return Math.floor(parsed);
}

export function resolveKvkkRetentionInactivityDays(rawValue) {
  const parsed = Number(
    rawValue ?? process.env['PANOPTESH_KVKK_RETENTION_INACTIVITY_DAYS'] ?? DEFAULT_KVKK_RETENTION_INACTIVITY_DAYS,
  );
  if (!Number.isFinite(parsed) || parsed < 1) {
    throw new Error(
      `INVALID_KVKK_RETENTION_INACTIVITY_DAYS: inactivity window must be >= 1 day (received '${String(rawValue)}').`,
    );
  }
  return Math.floor(parsed);
}

/**
 * Wave-16 Sprint 03 (O-P1-10): Statutory 6-month KVKK Art. 7 periodic destruction sweep.
 * Evaluates unshredded subjects past VUK 253 / TTK 82 retention, invokes
 * `shredSubjectEncryptionKeyAndProfile` (which also cleans up deleted attachment storage URIs),
 * and logs the execution summary into Force-RLS `public.kvkk_periodic_destruction_log`.
 */
export async function runKvkkPeriodicDestructionCycle(driver, tenantId, options = {}) {
  const force = Boolean(options.force);
  const intervalDays = resolveKvkkDestructionIntervalDays(options.intervalDays);
  const referenceDateIso = options.referenceDateIso ?? null;
  const subjectLimit = Math.max(1, Number(options.subjectLimit ?? 500));

  // Wave-19 Sprint 04 (P0-4): irreversible destruction requires an explicit DPO approval reference.
  // dryRun defaults to true unless a dpoApprovalRef is supplied; dryRun === false without a ref fails closed.
  const dpoApprovalRef =
    typeof options.dpoApprovalRef === 'string' && options.dpoApprovalRef.trim().length > 0
      ? options.dpoApprovalRef.trim()
      : null;
  const dryRun = options.dryRun === undefined || options.dryRun === null ? dpoApprovalRef === null : Boolean(options.dryRun);
  if (!dryRun && dpoApprovalRef === null) {
    throw new Error(
      'KVKK_DPO_APPROVAL_REQUIRED: destructive KVKK periodic destruction requires a non-empty dpoApprovalRef (use dryRun to preview eligible profiles).',
    );
  }
  const retentionInactivityDays = resolveKvkkRetentionInactivityDays(options.retentionInactivityDays);

  // Dry runs are previews: never gated by (and never advance) the destructive-sweep schedule.
  if (!force && !dryRun) {
    const lastRun = await driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query(
        `SELECT executed_at::text AS executed_at,
                (NOW() - executed_at) < ($2::int * INTERVAL '1 day') AS within_interval
           FROM public.kvkk_periodic_destruction_log
          WHERE tenant_id = $1::uuid
            AND dry_run = false
          ORDER BY executed_at DESC
          LIMIT 1`,
        [tenantId, intervalDays],
      );
      return res.rows[0] ?? null;
    });
    if (lastRun && lastRun.within_interval) {
      return {
        executed: false,
        skippedReason: 'SCHEDULE_NOT_DUE',
        lastExecutedAt: lastRun.executed_at,
        intervalDays,
        logId: null,
        subjectsEvaluated: 0,
        subjectsShredded: 0,
        subjectsRetainedVuk: 0,
        attachmentsDeleted: 0,
        dryRun,
        dpoApprovalRef,
        eligibleProfileIds: [],
      };
    }
  }

  const candidateProfileIds = await driver.withTenantTransaction(tenantId, async (client) => {
    const res = await client.query(
      `SELECT gp.profile_id::text AS profile_id
         FROM public.golden_profile gp
         LEFT JOIN public.subject_encryption_keys sek
           ON sek.profile_id = gp.profile_id AND sek.tenant_id = gp.tenant_id
        WHERE gp.tenant_id = $1::uuid
          AND gp.first_name <> '[KVKK_SHREDDED]'
          AND sek.shredded_at IS NULL
          AND gp.updated_at < ($2::timestamptz - ($3::int * INTERVAL '1 day'))
          AND NOT EXISTS (
            SELECT 1 FROM public.reservation_master rm
             WHERE rm.tenant_id = gp.tenant_id
               AND rm.primary_profile_id = gp.profile_id
               AND rm.reservation_status = ANY($5::text[])
          )
          AND NOT EXISTS (
            SELECT 1 FROM public.reservation_stay_occupant rso
              INNER JOIN public.reservation_master rm2
                ON rm2.reservation_id = rso.reservation_id AND rm2.tenant_id = rso.tenant_id
             WHERE rso.tenant_id = gp.tenant_id
               AND rso.profile_id = gp.profile_id
               AND rm2.reservation_status = ANY($5::text[])
          )
        ORDER BY gp.created_at ASC
        LIMIT $4`,
      [
        tenantId,
        referenceDateIso ?? new Date().toISOString(),
        retentionInactivityDays,
        subjectLimit,
        [...KVKK_ACTIVE_RESERVATION_STATUSES],
      ],
    );
    return res.rows.map((r) => String(r.profile_id)).filter(Boolean);
  });

  const keyRepo = new PostgresSubjectEncryptionKeyRepository({ driver });
  let subjectsEvaluated = 0;
  let subjectsShredded = 0;
  let subjectsRetainedVuk = 0;
  let attachmentsDeleted = 0;
  const eligibleProfileIds = [];

  for (const profileId of candidateProfileIds) {
    subjectsEvaluated += 1;
    if (dryRun) {
      // Preview only: report profiles that pass eligibility AND the statutory retention gate; shred nothing.
      const retention = await keyRepo.checkSubjectFiscalRetention(profileId, tenantId, referenceDateIso);
      if (retention.blocked) {
        subjectsRetainedVuk += 1;
      } else {
        eligibleProfileIds.push(profileId);
      }
      continue;
    }
    try {
      const shredRes = await keyRepo.shredSubjectEncryptionKeyAndProfile({
        profileId,
        tenantId,
        referenceDateIso,
      });
      if (shredRes.mode === 'FULL_SHRED') {
        subjectsShredded += 1;
        attachmentsDeleted += Number(shredRes.deletedAttachmentCount ?? 0);
      }
    } catch (err) {
      const isVukRetention =
        (KvkkFiscalRetentionError && err instanceof KvkkFiscalRetentionError) ||
        (err && typeof err === 'object' && 'code' in err && err.code === 'VUK_253_FISCAL_RETENTION_ACTIVE');
      if (isVukRetention) {
        subjectsRetainedVuk += 1;
      } else {
        throw err;
      }
    }
  }

  const logged = await driver.withTenantTransaction(tenantId, async (client) => {
    const res = await client.query(
      `INSERT INTO public.kvkk_periodic_destruction_log (
         tenant_id, executed_at, subjects_evaluated, subjects_shredded,
         subjects_retained_vuk, attachments_deleted, dry_run, dpo_approval_ref
       ) VALUES ($1::uuid, NOW(), $2::int, $3::int, $4::int, $5::int, $6::boolean, $7::text)
       RETURNING log_id::text AS log_id, executed_at::text AS executed_at`,
      [tenantId, subjectsEvaluated, subjectsShredded, subjectsRetainedVuk, attachmentsDeleted, dryRun, dpoApprovalRef],
    );
    return res.rows[0];
  });

  return {
    executed: true,
    skippedReason: null,
    logId: logged?.log_id ?? null,
    executedAt: logged?.executed_at ?? new Date().toISOString(),
    intervalDays,
    subjectsEvaluated,
    subjectsShredded,
    subjectsRetainedVuk,
    attachmentsDeleted,
    dryRun,
    dpoApprovalRef,
    eligibleCount: eligibleProfileIds.length,
    eligibleProfileIds,
  };
}

function extractFlagValue(argv, flagName) {
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === flagName && i + 1 < argv.length) {
      return argv[i + 1];
    }
    if (arg.startsWith(`${flagName}=`)) {
      return arg.slice(flagName.length + 1);
    }
  }
  return undefined;
}

export function resolveWorkerPollIntervalMs(rawValue) {
  const parsed = Number(rawValue ?? process.env['PANOPTESH_WORKER_POLL_INTERVAL_MS'] ?? DEFAULT_OUTBOX_POLL_INTERVAL_MS);
  if (!Number.isFinite(parsed) || parsed < 1_000) {
    throw new Error(
      `INVALID_WORKER_POLL_INTERVAL: poll interval must be >= 1000ms (received '${String(rawValue)}').`,
    );
  }
  if (parsed > MAX_OUTBOX_POLL_INTERVAL_MS) {
    throw new Error(
      `WORKER_POLL_INTERVAL_EXCEEDS_SLA: poll interval ${parsed}ms exceeds maximum ${MAX_OUTBOX_POLL_INTERVAL_MS}ms (60s outbox SLA).`,
    );
  }
  return Math.floor(parsed);
}

export async function runBackgroundWorkerCycle(options = {}) {
  const startedAtMs = Date.now();
  const connectionString = options.connectionString ?? process.env['DATABASE_URL'] ?? undefined;
  const externalDriver = options.driver;
  const driver =
    externalDriver ??
    new PostgresPoolSqlDriver(connectionString ? { connectionString, max: 6 } : { max: 6 });
  const shouldCloseDriver = !externalDriver;

  const batchLimit = Math.max(1, Number(options.outboxBatchLimit ?? 100));
  const runNightAudit = Boolean(options.runNightAudit);
  const runKvkkDestruction = Boolean(options.runKvkkDestruction);
  const runSlaEscalations = options.runSlaEscalations !== false;
  const skipSchemaCheck = Boolean(options.skipSchemaCheck);
  const sandboxMode =
    options.sandboxMode ??
    process.env['PANOPTES_INTEGRATION_SANDBOX_MODE']?.trim().toLowerCase() === 'true';

  if (sandboxMode && process.env['NODE_ENV']?.trim().toLowerCase() === 'production') {
    throw new Error(
      'INTEGRATION_SANDBOX_FORBIDDEN_IN_PRODUCTION: PANOPTES_INTEGRATION_SANDBOX_MODE cannot be enabled when NODE_ENV=production.',
    );
  }

  try {
    let schemaParity = null;
    if (!skipSchemaCheck && typeof checkDatabaseSchemaParityAsync === 'function') {
      schemaParity = await checkDatabaseSchemaParityAsync(driver);
      if (!schemaParity.ok) {
        throw new Error(
          schemaParity.diagnosticMessage ??
            `SCHEMA_MIGRATION_REQUIRED (appliedStep=${schemaParity.appliedStep}, requiredStep=${schemaParity.requiredStep})`,
        );
      }
    }

    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const normalizeTenantRef = (raw) => {
      const trimmed = String(raw).trim();
      return UUID_RE.test(trimmed) ? trimmed.toLowerCase() : toDeterministicUuid('tenant', trimmed);
    };
    // Wave-19 Sprint 03 (P0-5): options.tenantId -> PANOPTESH_TENANT_UUID -> SECURITY DEFINER
    // public.list_active_tenants() (a bare SELECT on resort_tenant_campus returns 0 rows under
    // app_user + FORCE RLS).
    let tenantIds;
    const envTenant = process.env['PANOPTESH_TENANT_UUID']?.trim();
    if (options.tenantId) {
      tenantIds = [normalizeTenantRef(options.tenantId)];
    } else if (envTenant) {
      tenantIds = [normalizeTenantRef(envTenant)];
    } else {
      const tenantRes = await driver.query('SELECT tenant_id::text AS tenant_id FROM public.list_active_tenants()');
      tenantIds = tenantRes.rows.map((r) => String(r.tenant_id)).filter(Boolean);
    }
    if (tenantIds.length === 0) {
      throw new Error(
        'WORKER_ZERO_TENANTS_DISCOVERED: list_active_tenants() returned 0 tenants; refusing to report a healthy cycle (heartbeat not written).',
      );
    }

    const hubRepo = new ExternalIntegrationHubRepository(driver);
    const ticketRepo = new ServiceTicketRepository(driver);
    const folioRepo = new CoreFolioAndNightAuditRepository(driver);

    const outboxResults = [];
    const slaResults = [];
    const nightAuditResults = [];
    const kvkkDestructionResults = [];

    let totalOutboxProcessed = 0;
    let totalOutboxAckConfirmed = 0;
    let totalOutboxFailedRetry = 0;
    let totalSlaEscalated = 0;

    for (const tenantId of tenantIds) {
      // 1. Statutory Outbox Dispatch (PostgreSQL row-level lease, zero in-memory state)
      const dispatch = await hubRepo.dispatchStatutoryOutboxBatch(tenantId, {
        sandboxMode,
        limit: batchLimit,
      });
      totalOutboxProcessed += Number(dispatch.processed ?? 0);
      totalOutboxAckConfirmed += Number(dispatch.ackConfirmed ?? 0);
      totalOutboxFailedRetry += Number(dispatch.failedRetry ?? 0);
      outboxResults.push({ tenantId, dispatch });

      // 2. Service-Ticket SLA Escalations
      if (runSlaEscalations) {
        const sla = await ticketRepo.evaluateSlaEscalations(tenantId);
        totalSlaEscalated += Number(sla.escalatedCount ?? 0);
        slaResults.push({ tenantId, escalatedCount: Number(sla.escalatedCount ?? 0) });
      }

      // 3. Chunked & Checkpointed Night Audit Rollover (unbounded by Vercel's 30s serverless function limit)
      //    Executes when explicitly requested (`--run-night-audit`) OR when a QUEUED/RUNNING checkpoint exists.
      let shouldRunChunkedNa = runNightAudit;
      if (!shouldRunChunkedNa) {
        const pendingCp = await folioRepo.getNightAuditBatchCheckpoint(tenantId);
        if (pendingCp && (pendingCp.status === 'QUEUED' || pendingCp.status === 'RUNNING')) {
          shouldRunChunkedNa = true;
        }
      }
      if (shouldRunChunkedNa) {
        const naRes = await folioRepo.executeNightAuditRolloverChunked(tenantId, {
          chunkSize: Math.max(1, Number(options.nightAuditChunkSize ?? 50)),
          ...(options.businessDate ? { businessDate: options.businessDate } : {}),
          ...(options.actorUserId ? { actorUserId: options.actorUserId } : {}),
          ...(options.actorRoleCode ? { actorRoleCode: options.actorRoleCode } : {}),
        });
        nightAuditResults.push({ tenantId, result: naRes });
      }

      // 4. KVKK Art. 7 Statutory 6-Month Periodic Destruction Sweep (O-P1-10)
      if (runKvkkDestruction || options.checkKvkkDestructionSchedule === true) {
        const kvkkRes = await runKvkkPeriodicDestructionCycle(driver, tenantId, {
          force: runKvkkDestruction,
          intervalDays: options.kvkkDestructionIntervalDays,
          referenceDateIso: options.kvkkReferenceDateIso,
          retentionInactivityDays: options.kvkkRetentionInactivityDays,
          dryRun: options.kvkkDryRun,
          dpoApprovalRef: options.kvkkDpoApprovalRef,
        });
        kvkkDestructionResults.push({ tenantId, result: kvkkRes });
      }
    }

    return {
      ok: true,
      mode: 'LONG_RUNNING_BACKGROUND_WORKER',
      schemaParity,
      tenantsProcessed: tenantIds.length,
      outbox: {
        processed: totalOutboxProcessed,
        ackConfirmed: totalOutboxAckConfirmed,
        failedRetry: totalOutboxFailedRetry,
        perTenant: outboxResults,
      },
      sla: {
        escalatedCount: totalSlaEscalated,
        perTenant: slaResults,
      },
      nightAudit: {
        executed: runNightAudit,
        perTenant: nightAuditResults,
      },
      kvkkDestruction: {
        executed: kvkkDestructionResults.some((r) => r.result.executed),
        perTenant: kvkkDestructionResults,
      },
      durationMs: Date.now() - startedAtMs,
      executedAtIso: new Date().toISOString(),
    };
  } finally {
    if (shouldCloseDriver && typeof driver.close === 'function') {
      await driver.close();
    }
  }
}

export async function startBackgroundWorkerLoop(options = {}) {
  const intervalMs = resolveWorkerPollIntervalMs(options.intervalMs);
  const connectionString = options.connectionString ?? process.env['DATABASE_URL'] ?? undefined;
  const driver =
    options.driver ??
    new PostgresPoolSqlDriver(connectionString ? { connectionString, max: 6 } : { max: 6 });

  let stopped = false;
  let timer = null;

  const stop = async () => {
    if (stopped) return;
    stopped = true;
    if (timer) clearTimeout(timer);
    if (!options.driver && typeof driver.close === 'function') {
      await driver.close();
    }
  };

  process.on('SIGINT', () => {
    void stop().then(() => process.exit(0));
  });
  process.on('SIGTERM', () => {
    void stop().then(() => process.exit(0));
  });

  const heartbeatPath =
    options.heartbeatPath ?? process.env['PANOPTESH_WORKER_HEARTBEAT_PATH'] ?? '/tmp/panoptesh-worker.heartbeat';
  const writeHeartbeat = () => {
    if (!heartbeatPath) return;
    try {
      writeFileSync(heartbeatPath, `${new Date().toISOString()}\n`, 'utf8');
    } catch {
      // Non-fatal if filesystem is read-only without a writable heartbeat mount
    }
  };

  const runTick = async () => {
    if (stopped) return;
    try {
      const summary = await runBackgroundWorkerCycle({
        ...options,
        driver,
      });
      writeHeartbeat();
      console.log(
        `[background-worker] tenants=${summary.tenantsProcessed} outboxProcessed=${summary.outbox.processed} ` +
          `outboxAck=${summary.outbox.ackConfirmed} slaEscalated=${summary.sla.escalatedCount} durationMs=${summary.durationMs}`,
      );
    } catch (err) {
      console.error('[background-worker] cycle error:', err instanceof Error ? err.message : String(err));
    }
    if (!stopped) {
      timer = setTimeout(runTick, intervalMs);
    }
  };

  await runTick();
  return { stop, intervalMs };
}

/**
 * Resolves worker CLI options from argv/env. Exported so the opt-in KVKK auto-sweep gate is testable.
 * Wave-19 Sprint 04 (P0-4): unattended KVKK sweep runs only when PANOPTESH_KVKK_AUTO_SWEEP_ENABLED === 'true'.
 */
export function resolveWorkerCliOptions(argv, env = process.env) {
  const once = argv.includes('--once');
  const intervalRaw = extractFlagValue(argv, '--interval-ms');
  const batchLimitRaw = extractFlagValue(argv, '--outbox-batch-limit');
  return {
    once,
    opts: {
      tenantId: extractFlagValue(argv, '--tenant-id'),
      businessDate: extractFlagValue(argv, '--business-date'),
      actorUserId: extractFlagValue(argv, '--actor-user-id'),
      actorRoleCode: extractFlagValue(argv, '--actor-role'),
      runNightAudit: argv.includes('--run-night-audit'),
      runKvkkDestruction: argv.includes('--run-kvkk-destruction'),
      checkKvkkDestructionSchedule: !once && env['PANOPTESH_KVKK_AUTO_SWEEP_ENABLED'] === 'true',
      kvkkDpoApprovalRef: extractFlagValue(argv, '--dpo-approval-ref') ?? env['PANOPTESH_KVKK_DPO_APPROVAL_REF'],
      kvkkDryRun: argv.includes('--kvkk-dry-run') ? true : undefined,
      skipSchemaCheck: argv.includes('--skip-schema-check'),
      intervalMs: intervalRaw ? Number(intervalRaw) : undefined,
      outboxBatchLimit: batchLimitRaw ? Number(batchLimitRaw) : undefined,
    },
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { once, opts } = resolveWorkerCliOptions(process.argv.slice(2));

  if (once) {
    const result = await runBackgroundWorkerCycle(opts);
    console.log(JSON.stringify(result, null, 2));
  } else {
    const { intervalMs } = await startBackgroundWorkerLoop(opts);
    console.log(`[background-worker] started continuous loop (intervalMs=${intervalMs}, maxSlaMs=${MAX_OUTBOX_POLL_INTERVAL_MS})`);
  }
}
