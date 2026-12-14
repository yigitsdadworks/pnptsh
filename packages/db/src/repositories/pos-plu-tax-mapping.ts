/**
 * Canonical mapping from `pos_menu_plu_item.tax_type_code` to Turkish KDV percentage.
 *
 * Fail-closed: any unmapped or empty code throws `POS_PLU_TAX_TYPE_UNMAPPED`.
 */

const PLU_TAX_TYPE_TO_KDV_PERCENT: Readonly<Record<string, 1 | 10 | 20>> = {
  KDV_STAPLE_1: 1,
  KDV_ROOM_FNB: 10,
  KDV_ALCOHOL_GENERAL: 20,
  // Explicit numeric codes exposed in the generic CRUD registry (`pos_menu_plu_item`)
  KDV_1: 1,
  KDV_10: 10,
  KDV_20: 20,
};

export function kdvPercentForPluTaxTypeCode(code: string): 1 | 10 | 20 {
  const normalized = String(code ?? '').trim().toUpperCase();
  const mapped = PLU_TAX_TYPE_TO_KDV_PERCENT[normalized];
  if (mapped === undefined) {
    const err = new Error(`POS_PLU_TAX_TYPE_UNMAPPED: ${code}`) as Error & {
      code?: string;
      statusCode?: number;
    };
    err.code = 'POS_PLU_TAX_TYPE_UNMAPPED';
    err.statusCode = 422;
    throw err;
  }
  return mapped;
}
