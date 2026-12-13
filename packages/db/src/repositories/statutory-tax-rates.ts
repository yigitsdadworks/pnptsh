import type { DatabaseQueryClient } from '../read-replica.js';

export function normalizeStatutoryKdvPct(rawPct: number): 0 | 1 | 10 | 20 {
  if (rawPct === 0 || rawPct === 1 || rawPct === 10 || rawPct === 20) return rawPct;
  if (rawPct >= 15) return 20;
  if (rawPct >= 5) return 10;
  if (rawPct > 0) return 1;
  return 0;
}

export function normalizeStatutoryKonaklamaPct(rawPct: number): 0 | 1 | 2 {
  if (rawPct === 0 || rawPct === 1 || rawPct === 2) return rawPct;
  if (rawPct >= 1.5) return 2;
  if (rawPct > 0) return 1;
  return 0;
}

export async function resolveStatutoryTaxRatesTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  businessDate: string,
  isRoom: boolean,
): Promise<{ readonly kdvPct: 0 | 1 | 10 | 20; readonly konaklamaPct: 0 | 1 | 2 }> {
  const taxRes = await client.query<{ tax_type_code: string; rate_percent: string }>(
    `SELECT UPPER(tax_type_code) AS tax_type_code, rate_percent::text
     FROM public.statutory_tax_rate_schedule
     WHERE tenant_id = $1::uuid
       AND effective_from <= $2::date
       AND (effective_to IS NULL OR effective_to >= $2::date)
     ORDER BY effective_from DESC`,
    [tenantUuid, businessDate],
  );
  let kdvPct: 0 | 1 | 10 | 20 | undefined;
  let konaklamaPct: 0 | 1 | 2 | undefined;
  for (const row of taxRes.rows) {
    const pct = Number(row.rate_percent);
    if (!Number.isFinite(pct) || pct < 0) continue;
    if (kdvPct === undefined && (row.tax_type_code.includes('KDV') || row.tax_type_code.includes('VAT'))) {
      kdvPct = normalizeStatutoryKdvPct(pct);
    } else if (
      isRoom &&
      konaklamaPct === undefined &&
      (row.tax_type_code.includes('KONAK') || row.tax_type_code.includes('ACCOM'))
    ) {
      konaklamaPct = normalizeStatutoryKonaklamaPct(pct);
    }
  }
  if (kdvPct === undefined) {
    throw new Error(`STATUTORY_TAX_RATE_SCHEDULE_MISSING: no KDV rate effective on ${businessDate}`);
  }
  if (isRoom && konaklamaPct === undefined) {
    throw new Error(
      `STATUTORY_TAX_RATE_SCHEDULE_MISSING: no konaklama vergisi rate effective on ${businessDate}`,
    );
  }
  return { kdvPct, konaklamaPct: isRoom ? konaklamaPct! : 0 };
}
