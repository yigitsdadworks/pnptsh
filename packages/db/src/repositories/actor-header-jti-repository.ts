import type { SqlQueryDriver } from '../pg-pool-driver.js';

export class ActorHeaderJtiRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  async claimOnce(jti: string, expMs: number): Promise<boolean> {
    const res = await this.driver.query<{ jti: string }>(
      `INSERT INTO public.actor_header_jti_seen (jti, expires_at)
       VALUES ($1::uuid, to_timestamp($2 / 1000.0))
       ON CONFLICT (jti) DO NOTHING
       RETURNING jti`,
      [jti, expMs],
    );
    return res.rows.length > 0;
  }

  async pruneExpired(): Promise<number> {
    const res = await this.driver.query(
      `DELETE FROM public.actor_header_jti_seen WHERE expires_at < NOW()`,
    );
    return Number(res.rowCount ?? 0);
  }
}
