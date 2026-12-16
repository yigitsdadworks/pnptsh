/**
 * Wave-19 Sprint 02 (W19-N1): deterministic system principals.
 * Replaces every unkeyed `SELECT user_id FROM iam_staff_user ... LIMIT 1` actor pick.
 * Fails closed when the principal has not been provisioned (SQL 059 provision_system_actors).
 */
import type { DatabaseQueryClient } from './read-replica.js';

export type SystemActorKind =
  | 'SYSTEM_CRON'
  | 'SYSTEM_BRIDGE'
  | 'GUEST_SELF_SERVICE'
  | 'SYSTEM_GODVIEW';

export class SystemActorMissingError extends Error {
  readonly code = 'SYSTEM_ACTOR_NOT_PROVISIONED';
  constructor(kind: string, tenantId: string) {
    super(`[SYSTEM_ACTOR_NOT_PROVISIONED] system actor ${kind} missing for tenant ${tenantId}`);
    this.name = 'SystemActorMissingError';
  }
}

export async function resolveSystemActorTx(
  client: DatabaseQueryClient,
  tenantId: string,
  kind: SystemActorKind,
): Promise<string> {
  const res = await client.query<{ user_id: string }>(
    `SELECT user_id::text AS user_id
       FROM public.iam_staff_user
      WHERE tenant_id = $1::uuid
        AND is_system_actor = true
        AND username = $2
        AND is_active = true`,
    [tenantId, kind],
  );
  const row = res.rows[0];
  if (!row) throw new SystemActorMissingError(kind, tenantId);
  return row.user_id;
}
