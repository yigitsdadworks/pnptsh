/**
 * Wave-7 Sprint 08 — Live PostgreSQL 17.11 Card Storage Dropped & KEK Hardening Tests (D3 + N14)
 *
 * Verifies:
 * 1. public.pci_vault_token_store table has been dropped (`to_regclass('public.pci_vault_token_store') IS NULL`).
 * 2. public.reservation_master no longer has a `vcc_vault_token` column.
 * 3. encryptIntegrationSecret throws PANOPTESH_CREDENTIAL_ENCRYPTION_KEY_REQUIRED when PANOPTES_PCI_VAULT_KEK
 *    is unset, including when NODE_ENV === 'development'.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { PostgresPoolSqlDriver, encryptIntegrationSecret } from '../index.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Wave-7 Sprint 08 — Card Vault Storage Dropped & Integration KEK Hardening (Live PG 17.11)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 4 });

  afterAll(async () => {
    await driver.close();
  });

  it('1. public.pci_vault_token_store is dropped (to_regclass IS NULL)', async () => {
    const res = await driver.query<{ reg: string | null }>(
      `SELECT to_regclass('public.pci_vault_token_store')::text AS reg`,
    );
    expect(res.rows[0]?.reg).toBeNull();
  });

  it('2. public.reservation_master has no vcc_vault_token column', async () => {
    const res = await driver.query<{ column_name: string }>(
      `SELECT column_name
         FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'reservation_master'
          AND column_name = 'vcc_vault_token'`,
    );
    expect(res.rows).toHaveLength(0);
  });

  it('3. encryptIntegrationSecret fails closed with PANOPTESH_CREDENTIAL_ENCRYPTION_KEY_REQUIRED when KEK is unset (even in development)', () => {
    const prevKek = process.env['PANOPTES_PCI_VAULT_KEK'];
    const prevCanonicalKek = process.env['PANOPTESH_CREDENTIAL_ENCRYPTION_KEY'];
    const prevNodeEnv = process.env['NODE_ENV'];
    try {
      delete process.env['PANOPTES_PCI_VAULT_KEK'];
      delete process.env['PANOPTESH_CREDENTIAL_ENCRYPTION_KEY'];
      process.env['NODE_ENV'] = 'development';
      expect(() => encryptIntegrationSecret('secret-logo-password')).toThrow(
        /PANOPTESH_CREDENTIAL_ENCRYPTION_KEY_REQUIRED/,
      );

      process.env['PANOPTES_PCI_VAULT_KEK'] = '   ';
      expect(() => encryptIntegrationSecret('secret-logo-password')).toThrow(
        /PANOPTESH_CREDENTIAL_ENCRYPTION_KEY_REQUIRED/,
      );
    } finally {
      if (prevKek === undefined) delete process.env['PANOPTES_PCI_VAULT_KEK'];
      else process.env['PANOPTES_PCI_VAULT_KEK'] = prevKek;
      if (prevCanonicalKek === undefined) delete process.env['PANOPTESH_CREDENTIAL_ENCRYPTION_KEY'];
      else process.env['PANOPTESH_CREDENTIAL_ENCRYPTION_KEY'] = prevCanonicalKek;
      if (prevNodeEnv === undefined) delete process.env['NODE_ENV'];
      else process.env['NODE_ENV'] = prevNodeEnv;
    }
  });
});
