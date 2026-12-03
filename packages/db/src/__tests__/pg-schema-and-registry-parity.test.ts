import { afterAll, describe, expect, it } from 'vitest';
import {
  DYNAMIC_DOMAIN_TABLE_REGISTRY,
  PostgresPoolSqlDriver,
} from '../index.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('PostgreSQL 17.11 Schema, Registry Parity, Forced RLS & app_user Privileges', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 4 });

  afterAll(async () => {
    await driver.close();
  });

  it('verifies 100% of DYNAMIC_DOMAIN_TABLE_REGISTRY tables, PKs, orderByColumn, and field columns exist in information_schema.columns', async () => {
    const colRes = await driver.query<{ table_name: string; column_name: string }>(
      `SELECT table_name, column_name
         FROM information_schema.columns
        WHERE table_schema = 'public'`,
    );

    const schemaMap = new Map<string, Set<string>>();
    for (const row of colRes.rows) {
      let set = schemaMap.get(row.table_name);
      if (!set) {
        set = new Set<string>();
        schemaMap.set(row.table_name, set);
      }
      set.add(row.column_name);
    }

    const entries = Object.values(DYNAMIC_DOMAIN_TABLE_REGISTRY);
    expect(entries.length).toBeGreaterThan(0);

    const missingTables: string[] = [];
    const missingColumns: string[] = [];

    for (const def of entries) {
      const cols = schemaMap.get(def.tableName);
      if (!cols) {
        missingTables.push(`${def.key} -> public.${def.tableName}`);
        continue;
      }

      // Check PK column(s)
      if (def.compositePk && def.compositePk.length > 0) {
        for (const pk of def.compositePk) {
          if (!cols.has(pk.column)) {
            missingColumns.push(`${def.tableName}.${pk.column} (compositePk)`);
          }
        }
      } else if (def.pkColumn && !cols.has(def.pkColumn)) {
        missingColumns.push(`${def.tableName}.${def.pkColumn} (pkColumn)`);
      }

      // Check orderByColumn
      if (def.orderByColumn && !cols.has(def.orderByColumn)) {
        missingColumns.push(`${def.tableName}.${def.orderByColumn} (orderByColumn)`);
      }

      // Check every registered field column
      for (const field of def.fields) {
        if (!cols.has(field.column)) {
          missingColumns.push(`${def.tableName}.${field.column} (field)`);
        }
      }
    }

    expect(missingTables).toEqual([]);
    expect(missingColumns).toEqual([]);
  });

  it('verifies 100% Forced RLS (relrowsecurity = true AND relforcerowsecurity = true) across all public tables carrying tenant_id', async () => {
    const res = await driver.query<{
      table_name: string;
      relrowsecurity: boolean;
      relforcerowsecurity: boolean;
      policy_count: number;
    }>(
      `SELECT c.relname AS table_name,
              c.relrowsecurity,
              c.relforcerowsecurity,
              (SELECT COUNT(*)::int FROM pg_policy p WHERE p.polrelid = c.oid) AS policy_count
         FROM pg_class c
         JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND c.relkind IN ('r', 'p')
          AND EXISTS (
            SELECT 1
              FROM information_schema.columns ic
             WHERE ic.table_schema = 'public'
               AND ic.table_name = c.relname
               AND ic.column_name = 'tenant_id'
          )
        ORDER BY c.relname ASC`,
    );

    expect(res.rows.length).toBeGreaterThanOrEqual(180);

    const violations = res.rows.filter(
      (r) => !r.relrowsecurity || !r.relforcerowsecurity || r.policy_count < 1,
    );
    expect(violations).toEqual([]);
  });

  it('verifies app_user has SELECT/INSERT/UPDATE/DELETE table privileges on every public table', async () => {
    const res = await driver.query<{
      table_name: string;
      can_select: boolean;
      can_insert: boolean;
      can_update: boolean;
      can_delete: boolean;
    }>(
      `SELECT tablename AS table_name,
              has_table_privilege('app_user', format('public.%I', tablename), 'SELECT') AS can_select,
              has_table_privilege('app_user', format('public.%I', tablename), 'INSERT') AS can_insert,
              has_table_privilege('app_user', format('public.%I', tablename), 'UPDATE') AS can_update,
              has_table_privilege('app_user', format('public.%I', tablename), 'DELETE') AS can_delete
         FROM pg_tables
        WHERE schemaname = 'public'
        ORDER BY tablename ASC`,
    );

    expect(res.rows.length).toBeGreaterThanOrEqual(186);

    const missingPrivileges = res.rows.filter(
      (r) => !r.can_select || !r.can_insert || !r.can_update || !r.can_delete,
    );
    expect(missingPrivileges).toEqual([]);
  });
});
