#!/usr/bin/env node

/**
 * Wave-7 Sprint 07 (W7-07.4): Idempotent KVKK PII Blind-Index & AES-256-GCM Backfill
 *
 * Usage:
 *   DATABASE_URL=... PANOPTES_PII_BLIND_INDEX_KEY=... node scripts/backfill-pii-blind-index.mjs [--dry-run] [--tenant=<uuid>]
 *
 * Security invariants:
 * - Encrypts legacy plaintext `golden_profile.tckn_or_passport` into `tckn_encrypted` / `passport_encrypted`
 *   using per-subject AES-256-GCM DEK (`PostgresSubjectEncryptionKeyRepository.ensureOrLoadSubjectDekTx`).
 * - Computes HMAC-SHA256 `identity_doc_blind_index` via `PANOPTES_PII_BLIND_INDEX_KEY`.
 * - Nulls out `tckn_or_passport` in the same tenant transaction.
 * - Prints counts ONLY; never logs or prints plaintext identity numbers.
 */

let dbModule;
try {
  dbModule = await import('@panoptesh/db');
} catch {
  dbModule = await import('../packages/db/dist/index.js');
}

const {
  PostgresPoolSqlDriver,
  computeIdentityDocBlindIndex,
  encryptProfileIdentityFieldsTx,
} = dbModule;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseArgs(argv) {
  let dryRun = false;
  let tenantUuid = null;
  for (const arg of argv) {
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg.startsWith('--tenant=')) {
      const val = arg.slice('--tenant='.length).trim();
      if (!UUID_RE.test(val)) {
        throw new Error(`INVALID_TENANT_UUID: --tenant must be a valid UUID.`);
      }
      tenantUuid = val;
    }
  }
  return { dryRun, tenantUuid };
}

export async function runBackfillPiiBlindIndex(options = {}) {
  const dryRun = Boolean(options.dryRun);
  const explicitTenantUuid = options.tenantUuid ?? null;
  const dbUrl = (options.databaseUrl ?? process.env['DATABASE_URL'] ?? '').trim();
  if (!dbUrl) {
    throw new Error('DATABASE_URL_NOT_CONFIGURED');
  }

  // Fail closed early if PANOPTES_PII_BLIND_INDEX_KEY is absent or < 32 chars
  const key = process.env['PANOPTES_PII_BLIND_INDEX_KEY'];
  if (!key || key.length < 32) {
    throw new Error('PII_BLIND_INDEX_KEY_NOT_CONFIGURED');
  }

  const driver = new PostgresPoolSqlDriver({ connectionString: dbUrl, max: 3 });
  try {
    let tenantIds = [];
    if (explicitTenantUuid) {
      tenantIds = [explicitTenantUuid];
    } else {
      const tRes = await driver.query(
        `SELECT tenant_id::text FROM public.resort_tenant_campus ORDER BY tenant_id ASC`,
      );
      tenantIds = tRes.rows.map((r) => String(r.tenant_id));
    }

    let tenantsProcessed = 0;
    let profilesScanned = 0;
    let profilesMigrated = 0;
    let profilesSkippedEmpty = 0;

    for (const tenantId of tenantIds) {
      tenantsProcessed += 1;
      await driver.withTenantTransaction(tenantId, async (client) => {
        const res = await client.query(
          `SELECT profile_id::text, identity_doc_type, tckn_or_passport
             FROM public.golden_profile
            WHERE tenant_id = $1::uuid
              AND tckn_or_passport IS NOT NULL
              AND tckn_or_passport <> '[KVKK_SHREDDED]'
            ORDER BY profile_id ASC
            FOR UPDATE`,
          [tenantId],
        );

        for (const row of res.rows) {
          const rawDoc = String(row.tckn_or_passport ?? '').trim();
          if (!rawDoc) {
            profilesSkippedEmpty += 1;
            continue;
          }
          profilesScanned += 1;
          if (dryRun) {
            // Validate blind index computation without writing
            computeIdentityDocBlindIndex(rawDoc);
            continue;
          }

          const encrypted = await encryptProfileIdentityFieldsTx(driver, client, {
            profileId: String(row.profile_id),
            tenantId,
            rawDocument: rawDoc,
            identityDocType: row.identity_doc_type ? String(row.identity_doc_type) : null,
          });

          await client.query(
            `UPDATE public.golden_profile
                SET tckn_or_passport = NULL,
                    tckn_encrypted = $3,
                    passport_encrypted = $4,
                    identity_doc_blind_index = $5,
                    key_version = $6
              WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
            [
              tenantId,
              String(row.profile_id),
              encrypted.tcknEncrypted,
              encrypted.passportEncrypted,
              encrypted.identityDocBlindIndex,
              encrypted.keyVersion,
            ],
          );
          profilesMigrated += 1;
        }
      });
    }

    return {
      dryRun,
      tenantsProcessed,
      profilesScanned,
      profilesMigrated,
      profilesSkippedEmpty,
    };
  } finally {
    await driver.close();
  }
}

const isMain =
  process.argv[1] &&
  (import.meta.url === `file://${process.argv[1]}` ||
    import.meta.url.endsWith(process.argv[1]));

if (isMain) {
  const { dryRun, tenantUuid } = parseArgs(process.argv.slice(2));
  runBackfillPiiBlindIndex({ dryRun, tenantUuid })
    .then((summary) => {
      console.log(JSON.stringify({ ok: true, ...summary }));
    })
    .catch((err) => {
      console.error(
        JSON.stringify({
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        }),
      );
      process.exit(1);
    });
}
