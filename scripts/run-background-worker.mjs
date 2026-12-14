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
  checkDatabaseSchemaParityAsync,
  toDeterministicUuid,
} = dbModule;

export const MAX_OUTBOX_POLL_INTERVAL_MS = 60_000;
export const DEFAULT_OUTBOX_POLL_INTERVAL_MS = 30_000;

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

    let tenantIds;
    if (options.tenantId) {
      const trimmed = String(options.tenantId).trim();
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed);
      tenantIds = [isUuid ? trimmed.toLowerCase() : toDeterministicUuid('tenant', trimmed)];
    } else {
      const tenantRes = await driver.query(
        'SELECT tenant_id::text AS tenant_id FROM public.resort_tenant_campus ORDER BY tenant_id ASC',
      );
      tenantIds = tenantRes.rows.map((r) => String(r.tenant_id)).filter(Boolean);
    }

    const hubRepo = new ExternalIntegrationHubRepository(driver);
    const ticketRepo = new ServiceTicketRepository(driver);
    const folioRepo = new CoreFolioAndNightAuditRepository(driver);

    const outboxResults = [];
    const slaResults = [];
    const nightAuditResults = [];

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

      // 3. Night Audit Rollover (unbounded by Vercel's 30s serverless function limit)
      if (runNightAudit) {
        const naRes = await folioRepo.executeNightAuditRollover(tenantId, {
          ...(options.businessDate ? { businessDate: options.businessDate } : {}),
          ...(options.actorUserId ? { actorUserId: options.actorUserId } : {}),
          ...(options.actorRoleCode ? { actorRoleCode: options.actorRoleCode } : {}),
        });
        nightAuditResults.push({ tenantId, result: naRes });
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

  const runTick = async () => {
    if (stopped) return;
    try {
      const summary = await runBackgroundWorkerCycle({
        ...options,
        driver,
      });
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

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const argv = process.argv.slice(2);
  const once = argv.includes('--once');
  const runNightAudit = argv.includes('--run-night-audit');
  const skipSchemaCheck = argv.includes('--skip-schema-check');
  const tenantId = extractFlagValue(argv, '--tenant-id');
  const businessDate = extractFlagValue(argv, '--business-date');
  const actorUserId = extractFlagValue(argv, '--actor-user-id');
  const actorRoleCode = extractFlagValue(argv, '--actor-role');
  const intervalRaw = extractFlagValue(argv, '--interval-ms');
  const batchLimitRaw = extractFlagValue(argv, '--outbox-batch-limit');

  const opts = {
    tenantId,
    businessDate,
    actorUserId,
    actorRoleCode,
    runNightAudit,
    skipSchemaCheck,
    intervalMs: intervalRaw ? Number(intervalRaw) : undefined,
    outboxBatchLimit: batchLimitRaw ? Number(batchLimitRaw) : undefined,
  };

  if (once) {
    const result = await runBackgroundWorkerCycle(opts);
    console.log(JSON.stringify(result, null, 2));
  } else {
    const { intervalMs } = await startBackgroundWorkerLoop(opts);
    console.log(`[background-worker] started continuous loop (intervalMs=${intervalMs}, maxSlaMs=${MAX_OUTBOX_POLL_INTERVAL_MS})`);
  }
}
