import type { SqlQueryDriver } from '../pg-pool-driver.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';

/**
 * Test-only operational state cleanup helper.
 * Isolated strictly to `@panoptesh/db/testing` and guarded against non-Vitest / production runtimes
 * so `session_replication_role = 'replica'` and `DELETE FROM public.folio_ledger_entry` can NEVER
 * be invoked from production code or accidentally imported from `@panoptesh/db`.
 */
export async function clearTestTenantOperationalStateAsync(
  driver: SqlQueryDriver,
  tenantId: string,
  appId?: 'pos-kds' | 'staff-pwa' | 'guest-superapp',
): Promise<void> {
  if (process.env['NODE_ENV'] === 'production' || process.env['VITEST'] !== 'true') {
    throw new Error(
      'FORBIDDEN_OUTSIDE_TEST_RUNTIME: clearTestTenantOperationalStateAsync may only execute under Vitest (NODE_ENV !== production && VITEST === true).',
    );
  }
  const safeTenantId = tenantId.trim() || 'default-tenant';
  const tenantUuid = toDeterministicUuid('tenant', safeTenantId);
  await driver.withTenantTransaction(tenantUuid, async (client) => {
    await client.query(`SET LOCAL session_replication_role = 'replica'`);
    if (!appId || appId === 'guest-superapp') {
      await client.query(`DELETE FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.geothermal_refill_slot_token WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.spa_appointment_booking WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.hoa_assembly_resolution_vote WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.hoa_general_assembly_proxy_vote WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.hoa_aidat_installment_accrual WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.rental_pool_consignment_payout WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.ts_annual_usage_election WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.credential_media_pass WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(
        `UPDATE public.reservation_stay_occupant
         SET occupant_status = 'CHECKED_OUT'
         WHERE tenant_id = $1::uuid
           AND occupant_status NOT IN ('CANCELLED', 'VOIDED', 'NO_SHOW', 'CHECKED_OUT')`,
        [tenantUuid],
      );
    }
    if (!appId || appId === 'staff-pwa') {
      await client.query(`DELETE FROM public.hk_room_cleaning_task WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.valet_vehicle_custody WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.cmms_engineering_work_order WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.pool_thermal_water_quality_log WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.engineering_legionella_and_energy_log WHERE tenant_id = $1::uuid`, [tenantUuid]);
    }
    if (!appId || appId === 'pos-kds') {
      await client.query(`DELETE FROM public.pos_kds_ticket_state WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.pos_check_line WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.pos_check_header WHERE tenant_id = $1::uuid`, [tenantUuid]);
    }
  });
}

/**
 * Test-only full tenant runtime + canonical public.* teardown helper.
 * Relocated out of `LivePostgresWriteThroughAdapter` into `@panoptesh/db/testing`
 * with an unconditional Vitest runtime guard so production builds cannot execute
 * `session_replication_role = 'replica'` or `DELETE FROM public.folio_ledger_entry`.
 */
export async function clearTestTenantRuntimeStateInPostgresAsync(
  driver: SqlQueryDriver,
  tenantId: string,
): Promise<void> {
  if (process.env['NODE_ENV'] === 'production' || process.env['VITEST'] !== 'true') {
    throw new Error(
      'FORBIDDEN_OUTSIDE_TEST_RUNTIME: clearTestTenantRuntimeStateInPostgresAsync may only execute under Vitest (NODE_ENV !== production && VITEST === true).',
    );
  }
  const safeTenantId = tenantId.trim() || 'default-tenant';
  if (!/^[A-Za-z0-9._:@/-]{1,128}$/.test(safeTenantId)) {
    throw new Error(`Invalid test tenantId: ${safeTenantId}`);
  }
  const tenantUuid = toDeterministicUuid('tenant', safeTenantId);

  await driver.withTenantTransaction(safeTenantId, async (client) => {
    await client.query(
      'DELETE FROM panoptesh_runtime.mutation_journal WHERE tenant_id = $1',
      [safeTenantId],
    );
  });

  await driver.withTenantTransaction(tenantUuid, async (client) => {
    await client.query(`SET LOCAL session_replication_role = 'replica'`);
    await client.query('DELETE FROM public.pos_kds_ticket_state WHERE tenant_id = $1::uuid', [tenantUuid]);
    await client.query('DELETE FROM public.pos_check_line WHERE tenant_id = $1::uuid', [tenantUuid]);
    await client.query('DELETE FROM public.pos_check_header WHERE tenant_id = $1::uuid', [tenantUuid]);
    await client.query('DELETE FROM public.pos_menu_plu_item WHERE tenant_id = $1::uuid', [tenantUuid]);
    await client.query('DELETE FROM public.profit_center_facility WHERE tenant_id = $1::uuid', [tenantUuid]);
    await client.query('DELETE FROM public.spa_appointment_booking WHERE tenant_id = $1::uuid', [tenantUuid]);
    await client.query('DELETE FROM public.spa_cabin_resource WHERE tenant_id = $1::uuid', [tenantUuid]);
    await client.query('DELETE FROM public.night_audit_run_log WHERE tenant_id = $1::uuid', [tenantUuid]);
    await client.query('DELETE FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid', [tenantUuid]);
    await client.query('DELETE FROM public.timeshare_deed_contract WHERE tenant_id = $1::uuid', [tenantUuid]);
    await client.query('DELETE FROM public.integration_transactional_outbox WHERE tenant_id = $1::uuid', [tenantUuid]);
    await client.query('DELETE FROM public.hk_room_cleaning_task WHERE tenant_id = $1::uuid', [tenantUuid]);
    await client.query('DELETE FROM public.reservation_stay_occupant WHERE tenant_id = $1::uuid', [tenantUuid]);
    await client.query('DELETE FROM public.folio_window WHERE tenant_id = $1::uuid', [tenantUuid]);
    await client.query('DELETE FROM public.reservation_master WHERE tenant_id = $1::uuid', [tenantUuid]);
    await client.query('DELETE FROM public.physical_unit WHERE tenant_id = $1::uuid', [tenantUuid]);
    await client.query('DELETE FROM public.iam_staff_user WHERE tenant_id = $1::uuid', [tenantUuid]);
    await client.query('DELETE FROM public.golden_profile WHERE tenant_id = $1::uuid', [tenantUuid]);
    await client.query('DELETE FROM public.unit_category WHERE tenant_id = $1::uuid', [tenantUuid]);
    await client.query('DELETE FROM public.campus_building_block WHERE tenant_id = $1::uuid', [tenantUuid]);
    await client.query('DELETE FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid', [tenantUuid]);
    await client.query('DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid', [tenantUuid]);
  });
}
