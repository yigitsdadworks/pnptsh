import type { DatabaseQueryClient } from '../read-replica.js';

export function normalizeStatutoryKdvPct(rawPct: number): 0 | 1 | 10 | 20 {
  if (rawPct === 0 || rawPct === 1 || rawPct === 10 || rawPct === 20) return rawPct;
  throw new Error(
    `UNSUPPORTED_STATUTORY_KDV_RATE: KDV rate ${String(rawPct)}% is not a valid Turkish statutory KDV tier (allowed: 0, 1, 10, 20).`,
  );
}

export function normalizeStatutoryKonaklamaPct(rawPct: number): 0 | 1 | 2 {
  if (rawPct === 0 || rawPct === 1 || rawPct === 2) return rawPct;
  throw new Error(
    `UNSUPPORTED_STATUTORY_KONAKLAMA_RATE: Konaklama Vergisi rate ${String(rawPct)}% is not a valid Turkish statutory tier (allowed: 0, 1, 2).`,
  );
}

export function resolveOutputKdvGlAccount(kdvPct: 0 | 1 | 10 | 20): string {
  if (kdvPct === 1) return '391.01.001';
  if (kdvPct === 10) return '391.01.010';
  if (kdvPct === 20) return '391.01.020';
  return '391.01.000';
}

export type StatutoryTaxCategoryHint =
  | 'ROOM'
  | 'FNB'
  | 'FNB_FOOD'
  | 'FNB_ALCOHOL'
  | 'SPA'
  | 'MINIBAR'
  | 'GENERAL'
  | string;

function matchesCategoryKdvCode(code: string, hint: string): boolean {
  const upper = code.toUpperCase();
  const h = hint.toUpperCase();
  if (upper === h) return true;
  if (h === 'ROOM') {
    return /ACCOM|ROOM|KONAKLAMA_KDV|KDV_10/.test(upper);
  }
  if (h === 'SPA') {
    return /SPA|THERM|WELLNESS|KDV_20|KDV_GENERAL|GENERAL_SERVICES/.test(upper);
  }
  if (h === 'MINIBAR' || h === 'FNB_ALCOHOL') {
    return /MINIBAR|ALCOHOL|BAR|SPIRIT|KDV_20|KDV_GENERAL|GENERAL_SERVICES/.test(upper);
  }
  if (h === 'FNB_FOOD') {
    return /FOOD_01|BASIC_FOOD|KDV_01|KDV_1($|_)/.test(upper);
  }
  if (h === 'FNB') {
    return /FNB|RESTAURANT|DINING|KDV_10/.test(upper);
  }
  return false;
}

export async function resolveStatutoryTaxRatesTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  businessDate: string,
  isRoom: boolean,
  taxCategoryHint?: StatutoryTaxCategoryHint,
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
  const effectiveHint = (taxCategoryHint?.trim() || (isRoom ? 'ROOM' : 'FNB')).toUpperCase();
  let exactKdvPct: 0 | 1 | 10 | 20 | undefined;
  let categoryKdvPct: 0 | 1 | 10 | 20 | undefined;
  let genericKdvPct: 0 | 1 | 10 | 20 | undefined;
  let konaklamaPct: 0 | 1 | 2 | undefined;

  for (const row of taxRes.rows) {
    const pct = Number(row.rate_percent);
    if (!Number.isFinite(pct) || pct < 0) continue;
    const code = row.tax_type_code;
    const isKonakRow =
      (code.includes('KONAK') || code.includes('ACCOM')) &&
      !code.includes('KDV') &&
      !code.includes('VAT');
    if (isKonakRow) {
      if (isRoom && konaklamaPct === undefined) {
        konaklamaPct = normalizeStatutoryKonaklamaPct(pct);
      }
      continue;
    }

    const isKdvLike =
      code.includes('KDV') ||
      code.includes('VAT') ||
      code === 'SPA_WELLNESS' ||
      code === 'THERMAL_SPA' ||
      code === 'GENERAL_SERVICES';

    if (exactKdvPct === undefined && code === effectiveHint) {
      exactKdvPct = normalizeStatutoryKdvPct(pct);
    } else if (categoryKdvPct === undefined && isKdvLike && matchesCategoryKdvCode(code, effectiveHint)) {
      categoryKdvPct = normalizeStatutoryKdvPct(pct);
    } else if (genericKdvPct === undefined && (code.includes('KDV') || code.includes('VAT'))) {
      genericKdvPct = normalizeStatutoryKdvPct(pct);
    }
  }

  const kdvPct = exactKdvPct ?? categoryKdvPct ?? genericKdvPct;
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
