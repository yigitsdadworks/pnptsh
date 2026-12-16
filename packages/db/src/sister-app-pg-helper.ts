import { createHash, randomUUID } from 'node:crypto';
import { Decimal } from '@panoptesh/kernel';
import type { DatabaseQueryClient } from './read-replica.js';
import type { SqlQueryDriver } from './pg-pool-driver.js';
import { toDeterministicUuid } from './live-postgres-write-through-adapter.js';
import { resolveOutputKdvGlAccount, normalizeStatutoryKdvPct } from './repositories/statutory-tax-rates.js';

let auditSeqCounter = 1;

export function isPgConnectivityError(err: unknown): boolean {
  const code = String((err as { code?: unknown })?.code ?? '').toUpperCase();
  const message = (err instanceof Error ? err.message : String(err)).toLowerCase();
  if (
    code === 'ECONNREFUSED' ||
    code === 'ENOTFOUND' ||
    code === 'ETIMEDOUT' ||
    code === 'ECONNRESET' ||
    code === '08001' ||
    code === '08003' ||
    code === '08006' ||
    code === '57P01' ||
    code === '57P02' ||
    code === '57P03'
  ) {
    return true;
  }
  return (
    message.includes('econnrefused') ||
    message.includes('connection terminated') ||
    message.includes('timeout exceeded') ||
    message.includes('could not connect') ||
    message.includes('connect etimedout')
  );
}

export async function recordAuditTrailEventTx(
  client: DatabaseQueryClient,
  params: {
    readonly tenantUuid: string;
    readonly vknUuid: string;
    readonly actorUserUuid: string;
    readonly departmentCode: string;
    readonly screenCode: string;
    readonly actionType: string;
    readonly aggregateType: string;
    readonly aggregateUuid: string;
    readonly payload: Record<string, unknown>;
    readonly businessDate?: string;
    readonly reasonCode?: string | undefined;
  },
): Promise<string> {
  const eventUuid = randomUUID();
  const payloadJson = JSON.stringify(params.payload);
  const seqNo = Date.now() * 1000 + ((auditSeqCounter++) % 1000);
  const prevHash = createHash('sha256')
    .update(`prev:${params.tenantUuid}:${seqNo}`)
    .digest('hex');
  const eventHash = createHash('sha256')
    .update(`${prevHash}:${params.actionType}:${payloadJson}`)
    .digest('hex');

  await client.query(
    `INSERT INTO public.audit_trail_events (
       event_uuid, tenant_id, seller_vkn_id, origin_node, shard_id, shard_seq_no,
       business_date, actor_user_id, department_code, screen_code, action_type,
       aggregate_type, aggregate_id, public_diff_jsonb, reason_code, prev_event_sha256, event_sha256
     ) VALUES (
       $1::uuid, $2::uuid, $3::uuid, 'EDGE_SISTER_APP', 0, $4::bigint,
       $5::date, $6::uuid, $7, $8, $9,
       $10, $11::uuid, $12::jsonb, $13, $14, $15
     )`,
    [
      eventUuid,
      params.tenantUuid,
      params.vknUuid,
      String(seqNo),
      params.businessDate ?? new Date().toISOString().slice(0, 10),
      params.actorUserUuid,
      params.departmentCode.slice(0, 8),
      params.screenCode.slice(0, 16),
      params.actionType.slice(0, 32),
      params.aggregateType.slice(0, 32),
      params.aggregateUuid,
      payloadJson,
      params.reasonCode ? params.reasonCode.slice(0, 32) : null,
      prevHash,
      eventHash,
    ],
  );
  return eventUuid;
}

export interface CanonicalPosCheckItemHydratedRow {
  readonly lineId: string;
  readonly code: string;
  readonly name: string;
  readonly quantity: number;
  readonly unitPriceTry: string;
  readonly grossTry: string;
  readonly kdvPercent: number;
}

export interface CanonicalPosCheckHydratedRow {
  readonly posCheckId: string;
  readonly checkId: string;
  readonly tableCode: string;
  readonly outletCode: string;
  readonly sellerVkn: string;
  readonly waiterName: string;
  readonly settlementTender: string;
  readonly totalTry: string;
  readonly guestCoverCount: number;
  readonly items: readonly CanonicalPosCheckItemHydratedRow[];
}

export interface CanonicalKdsTicketHydratedRow {
  readonly checkLineId: string;
  readonly kdsStationCode: string;
  readonly kdsStatus: string;
}

export async function loadPosKdsCanonicalStateAsync(
  driver: SqlQueryDriver,
  tenantId: string,
): Promise<{
  readonly openChecks: readonly CanonicalPosCheckHydratedRow[];
  readonly kdsTickets: readonly CanonicalKdsTicketHydratedRow[];
}> {
  const safeTenant = tenantId.trim() || 'default-tenant';
  const tenantUuid = toDeterministicUuid('tenant', safeTenant);
  return driver.withTenantTransaction(tenantUuid, async (client) => {
    const chkRes = await client.query<{
      pos_check_id: string;
      settlement_tender: string | null;
      guest_cover_count: number | null;
      check_code: string | null;
      table_code: string | null;
      outlet_code: string | null;
      seller_vkn: string | null;
      waiter_name: string | null;
      total_try: string;
      line_items: unknown;
    }>(
      `SELECT h.pos_check_id::text,
              h.settlement_tender,
              h.guest_cover_count,
              MAX(CASE WHEN jsonb_typeof(l.modifiers_jsonb) = 'object' THEN l.modifiers_jsonb->>'checkId' ELSE NULL END) AS check_code,
              MAX(CASE WHEN jsonb_typeof(l.modifiers_jsonb) = 'object' THEN l.modifiers_jsonb->>'tableCode' ELSE NULL END) AS table_code,
              MAX(pc.facility_code) AS outlet_code,
              MAX(v.vkn_tax_number) AS seller_vkn,
              MAX(u.full_name) AS waiter_name,
              COALESCE(SUM(l.net_payable_try), 0)::numeric(18,2)::text AS total_try,
              COALESCE(
                json_agg(
                  json_build_object(
                    'lineId', l.check_line_id::text,
                    'code', COALESCE(p.plu_code, l.plu_id::text),
                    'name', COALESCE(p.item_name_tr, p.plu_code, 'POS Item'),
                    'quantity', l.quantity::int,
                    'unitPriceTry', l.unit_price_try::numeric(18,2)::text,
                    'grossTry', l.net_payable_try::numeric(18,2)::text,
                    'kdvPercent', CASE
                      WHEN COALESCE(p.tax_type_code, 'KDV_10') = 'KDV_20' THEN 20
                      WHEN COALESCE(p.tax_type_code, 'KDV_10') = 'KDV_1' THEN 1
                      WHEN COALESCE(p.tax_type_code, 'KDV_10') = 'KDV_0' THEN 0
                      ELSE 10
                    END
                  )
                ) FILTER (WHERE l.check_line_id IS NOT NULL),
                '[]'::json
              ) AS line_items
         FROM public.pos_check_header h
         LEFT JOIN public.pos_check_line l
           ON l.pos_check_id = h.pos_check_id AND l.tenant_id = h.tenant_id
         LEFT JOIN public.pos_menu_plu_item p
           ON p.plu_id = l.plu_id AND p.tenant_id = l.tenant_id
         LEFT JOIN public.profit_center_facility pc
           ON pc.profit_center_id = h.profit_center_id AND pc.tenant_id = h.tenant_id
         LEFT JOIN public.legal_entity_vkn v
           ON v.vkn_id = h.seller_vkn_id AND v.tenant_id = h.tenant_id
         LEFT JOIN public.iam_staff_user u
           ON u.user_id = h.waiter_user_id AND u.tenant_id = h.tenant_id
        WHERE h.tenant_id = $1::uuid
        GROUP BY h.pos_check_id, h.settlement_tender, h.guest_cover_count, h.opened_at
        ORDER BY h.opened_at DESC
        LIMIT 100`,
      [tenantUuid],
    );
    const kdsRes = await client.query<{
      check_line_id: string;
      kds_station_code: string;
      kds_status: string;
    }>(
      `SELECT check_line_id::text, kds_station_code, kds_status
         FROM public.pos_kds_ticket_state
        WHERE tenant_id = $1::uuid
        ORDER BY check_line_id DESC
        LIMIT 100`,
      [tenantUuid],
    );
    return {
      openChecks: chkRes.rows.map((r) => ({
        posCheckId: r.pos_check_id,
        checkId: r.check_code ?? r.pos_check_id,
        tableCode: r.table_code ?? '',
        outletCode: r.outlet_code ?? '',
        sellerVkn: r.seller_vkn ?? '',
        waiterName: r.waiter_name ?? '',
        settlementTender: r.settlement_tender ?? 'OPEN',
        totalTry: r.total_try ?? '0.00',
        guestCoverCount: Number(r.guest_cover_count ?? 1),
        items: Array.isArray(r.line_items)
          ? (r.line_items as CanonicalPosCheckItemHydratedRow[])
          : [],
      })),
      kdsTickets: kdsRes.rows.map((r) => ({
        checkLineId: r.check_line_id,
        kdsStationCode: r.kds_station_code,
        kdsStatus: r.kds_status,
      })),
    };
  });
}

export interface CanonicalStaffRoomHydratedRow {
  readonly unitNumber: string;
  readonly hkConditionStatus: string;
  readonly foOccupancyStatus: string;
}

export async function loadStaffPwaCanonicalStateAsync(
  driver: SqlQueryDriver,
  tenantId: string,
): Promise<{
  readonly units: readonly CanonicalStaffRoomHydratedRow[];
  readonly completedEffortCredits: number;
}> {
  const safeTenant = tenantId.trim() || 'default-tenant';
  const tenantUuid = toDeterministicUuid('tenant', safeTenant);
  return driver.withTenantTransaction(tenantUuid, async (client) => {
    const unitRes = await client.query<{
      unit_number: string;
      hk_condition_status: string;
      fo_occupancy_status: string;
    }>(
      `SELECT unit_number, hk_condition_status, fo_occupancy_status
         FROM public.physical_unit
        WHERE tenant_id = $1::uuid
        ORDER BY unit_number ASC
        LIMIT 200`,
      [tenantUuid],
    );
    const creditsRes = await client.query<{ total_credits: string }>(
      `SELECT COALESCE(SUM(effort_credits), 0)::numeric(10,2)::text AS total_credits
         FROM public.hk_room_cleaning_task
        WHERE tenant_id = $1::uuid
          AND task_status IN ('INSPECTED', 'COMPLETED')`,
      [tenantUuid],
    );
    const credits = Number(creditsRes.rows[0]?.total_credits ?? 0);
    return {
      units: unitRes.rows.map((r) => ({
        unitNumber: r.unit_number,
        hkConditionStatus: r.hk_condition_status,
        foOccupancyStatus: r.fo_occupancy_status,
      })),
      completedEffortCredits: credits,
    };
  });
}

export interface CanonicalSuperAppCheckInHydratedRow {
  readonly reservationId: string;
  readonly guestName: string;
  readonly unitNumber: string;
  readonly occupantStatus: string;
  readonly kbsArrivalStatus: string;
}

export async function loadSuperAppCanonicalStateAsync(
  driver: SqlQueryDriver,
  tenantId: string,
): Promise<{
  readonly checkIns: readonly CanonicalSuperAppCheckInHydratedRow[];
  readonly netLedgerChargesTry: string;
  readonly spaBookingsCount: number;
}> {
  const safeTenant = tenantId.trim() || 'default-tenant';
  const tenantUuid = toDeterministicUuid('tenant', safeTenant);
  return driver.withTenantTransaction(tenantUuid, async (client) => {
    const stayRes = await client.query<{
      pnr_code: string;
      guest_name: string;
      unit_number: string;
      occupant_status: string;
      kbs_arrival_status: string;
    }>(
      `SELECT COALESCE(NULLIF(rso.reg_card_signature_uri, ''), rm.pnr_code) AS pnr_code,
              COALESCE(NULLIF(TRIM(COALESCE(gp.first_name, '') || ' ' || COALESCE(gp.last_name, '')), ''), 'Guest') AS guest_name,
              COALESCE(pu.unit_number, '') AS unit_number,
              rso.occupant_status,
              rso.kbs_arrival_status
         FROM public.reservation_stay_occupant rso
         JOIN public.reservation_master rm
           ON rm.reservation_id = rso.reservation_id AND rm.tenant_id = rso.tenant_id
         LEFT JOIN public.golden_profile gp
           ON gp.profile_id = rso.profile_id AND gp.tenant_id = rso.tenant_id
         LEFT JOIN public.physical_unit pu
           ON pu.unit_id = rso.unit_id AND pu.tenant_id = rso.tenant_id
        WHERE rso.tenant_id = $1::uuid
        ORDER BY rso.created_at DESC
        LIMIT 50`,
      [tenantUuid],
    );
    const ledgerRes = await client.query<{ net_charges: string }>(
      `SELECT (
                COALESCE(SUM(gross_amount_try) FILTER (WHERE entry_direction = 'D' AND trx_code IN ('THERMAL_BATH_WINDOW2', 'SPA_THERMAL_BATH', 'THERMAL_BATH_BOOKING')), 0)
                - COALESCE(SUM(gross_amount_try) FILTER (WHERE entry_direction = 'C' AND trx_code LIKE '%PAYMENT%'), 0)
              )::numeric(18,2)::text AS net_charges
         FROM public.folio_ledger_entry
        WHERE tenant_id = $1::uuid`,
      [tenantUuid],
    );
    const spaRes = await client.query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt FROM public.spa_appointment_booking WHERE tenant_id = $1::uuid`,
      [tenantUuid],
    );
    return {
      checkIns: stayRes.rows.map((r) => ({
        reservationId: r.pnr_code,
        guestName: r.guest_name,
        unitNumber: r.unit_number,
        occupantStatus: r.occupant_status,
        kbsArrivalStatus: r.kbs_arrival_status,
      })),
      netLedgerChargesTry: ledgerRes.rows[0]?.net_charges ?? '0.00',
      spaBookingsCount: Number(spaRes.rows[0]?.cnt ?? 0),
    };
  });
}

export interface BalancedFolioLedgerLegSpec {
  readonly trxCode: string;
  readonly usaliScheduleCode: string;
  readonly logoGlAccountCode: string;
  readonly transactionGroup: string;
  readonly isRevenue: boolean;
  readonly isNonFiscalPassthrough?: boolean;
  readonly priorOkcReceiptRef?: string | null;
}

export interface BalancedFolioDoubleEntryParams {
  readonly businessDate: string;
  readonly netAmountTry: string | number;
  readonly kdvRatePct: number;
  readonly kdvAmountTry: string | number;
  readonly konaklamaRatePct?: 0 | 1 | 2;
  readonly konaklamaAmountTry?: string | number;
  readonly grossAmountTry: string | number;
  readonly unitId?: string | null;
  readonly folioWindowId: string;
  readonly sellerVknId?: string;
  readonly stayId?: string | null;
  readonly debitLeg: BalancedFolioLedgerLegSpec;
  readonly creditLeg: BalancedFolioLedgerLegSpec;
  /** Optional cross-app dedup/reference keys (Wave-19 S1). */
  readonly referenceNo?: string | null;
  readonly sourceApp?: string | null;
  readonly sourceRef?: string | null;
}

export interface BalancedFolioLedgerContext {
  readonly tenantUuid: string;
  readonly operatorVknUuid?: string | undefined;
  readonly vknUuid?: string | undefined;
  readonly folioWindowUuid?: string | undefined;
}

/**
 * KDV-FREE TRANSFERS ONLY (tips, clearing, passthrough).
 * Inserts a strictly balanced double-entry ('D' + 'C') pair into public.folio_ledger_entry
 * inside an active tenant RLS transaction so PG Night Audit Trial Balance sums stay balanced.
 * A revenue credit leg carrying KDV/KV is rejected: use insertTaxedRevenuePostingTx instead.
 *
 * Requires an explicit resolved reservation folioWindowId — NEVER falls back to FOL-DEFAULT-W1.
 */
export async function insertBalancedFolioDoubleEntryTx(
  client: DatabaseQueryClient,
  baseline: BalancedFolioLedgerContext,
  params: BalancedFolioDoubleEntryParams,
): Promise<void> {
  const forbiddenDefaultFw =
    baseline.folioWindowUuid ?? toDeterministicUuid(`folio_win:${baseline.tenantUuid}`, 'FOL-DEFAULT-W1');
  if (!params.folioWindowId || params.folioWindowId === forbiddenDefaultFw) {
    throw new Error(
      'FOLIO_WINDOW_ID_REQUIRED: Balanced folio ledger entries must target a resolved guest folio_window_id (FOL-DEFAULT-W1 fallback is forbidden).',
    );
  }
  const zero = new Decimal(0);
  const toNonNegDec = (v: string | number | undefined): Decimal => {
    try {
      const d = new Decimal(String(v ?? '0').trim() || '0');
      return d.gt(zero) ? d : zero;
    } catch {
      return zero;
    }
  };
  const grossDec = toNonNegDec(params.grossAmountTry);
  if (grossDec.lte(zero)) return;

  const netDec = toNonNegDec(params.netAmountTry);
  const kdvDec = toNonNegDec(params.kdvAmountTry);
  const kvRate = params.konaklamaRatePct ?? 0;
  const kvDec = toNonNegDec(params.konaklamaAmountTry);
  const folioWindowId = params.folioWindowId;
  const sellerVknId = params.sellerVknId ?? baseline.operatorVknUuid ?? baseline.vknUuid;
  if (!sellerVknId) {
    throw new Error('SELLER_VKN_ID_REQUIRED: Balanced folio ledger entries require a resolved seller_vkn_id.');
  }
  const unitId = params.unitId ?? null;
  if (params.creditLeg.isRevenue && (kdvDec.gt(zero) || kvDec.gt(zero))) {
    throw new Error(
      'REVENUE_LEG_REQUIRES_TAX_SPLIT: a revenue credit leg with KDV/KV > 0 must be posted through insertTaxedRevenuePostingTx (3-leg KDV split), never the 2-leg helper.',
    );
  }

  const insertSql = FOLIO_LEG_INSERT_SQL;

  const grossFixed = grossDec.toFixed(2);
  const legs: Array<{ dir: 'D' | 'C'; spec: BalancedFolioLedgerLegSpec; dr: string; cr: string }> = [
    { dir: 'D', spec: params.debitLeg, dr: grossFixed, cr: '0.00' },
    { dir: 'C', spec: params.creditLeg, dr: '0.00', cr: grossFixed },
  ];

  for (const leg of legs) {
    await client.query(insertSql, [
      randomUUID(),
      baseline.tenantUuid,
      folioWindowId,
      sellerVknId,
      params.stayId ?? null,
      params.businessDate,
      leg.dir,
      leg.spec.trxCode.slice(0, 24),
      leg.spec.usaliScheduleCode.slice(0, 16),
      leg.spec.logoGlAccountCode.slice(0, 32),
      Boolean(leg.spec.isNonFiscalPassthrough),
      netDec.toFixed(2),
      params.kdvRatePct.toFixed(2),
      kdvDec.toFixed(2),
      kvRate.toFixed(2),
      kvDec.toFixed(2),
      grossFixed,
      leg.spec.priorOkcReceiptRef ? leg.spec.priorOkcReceiptRef.slice(0, 64) : null,
      unitId,
      leg.spec.transactionGroup.slice(0, 32),
      leg.spec.isRevenue,
      leg.dr,
      leg.cr,
      params.referenceNo ? params.referenceNo.slice(0, 64) : null,
      params.sourceApp ?? null,
      params.sourceRef ?? null,
    ]);
  }
}

const FOLIO_LEG_INSERT_SQL = `INSERT INTO public.folio_ledger_entry (
     entry_id, tenant_id, folio_window_id, seller_vkn_id, stay_id, business_date, entry_direction,
     trx_code, usali_schedule_code, logo_gl_account_code, is_non_fiscal_passthrough,
     net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
     gross_amount_try, fx_currency_code, fx_amount, tcmb_fx_rate, prior_okc_receipt_ref, unit_id,
     transaction_group, is_revenue, is_operating_expense, debit_amount_try, credit_amount_try, amount_net_try,
     reference_no, source_app, source_ref
   ) VALUES (
     $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::date, $7::char(1),
     $8, $9, $10, $11::boolean,
     $12::numeric(18,2), $13::numeric(5,2), $14::numeric(18,2), $15::numeric(5,2), $16::numeric(18,2),
     $17::numeric(18,2), 'TRY', $17::numeric(18,2), 1.000000, $18, $19::uuid,
     $20, $21::boolean, false, $22::numeric(18,2), $23::numeric(18,2), $12::numeric(18,2),
     $24, $25, $26
   )`;

export interface TaxedRevenuePostingParams {
  readonly businessDate: string;
  readonly grossAmountTry: string | number;
  readonly netAmountTry: string | number;
  readonly kdvRatePct: number;
  readonly kdvAmountTry: string | number;
  readonly konaklamaRatePct?: 0 | 1 | 2;
  readonly konaklamaAmountTry?: string | number;
  readonly folioWindowId: string;
  readonly sellerVknId?: string;
  readonly stayId?: string | null;
  readonly unitId?: string | null;
  readonly debitLeg: BalancedFolioLedgerLegSpec;
  readonly revenueLeg: BalancedFolioLedgerLegSpec;
  /** Required: carried on every leg. */
  readonly referenceNo: string;
  /** Required cross-app dedup key (uq_folio_ledger_entry_source_debit on the receivable debit leg). */
  readonly sourceApp: string;
  readonly sourceRef: string;
}

/**
 * Taxed sister-app revenue writer (Wave-19 S1 / P1-1).
 *   D  120.01.001            = gross
 *   C  600.x (revenue)       = net
 *   C  391.01.0xx (KDV)      = kdv
 *   C  360.02.001 (KV)       = kv (only if kv > 0)
 * Asserts sum(credits) === debit to the kuruş before writing anything.
 */
export async function insertTaxedRevenuePostingTx(
  client: DatabaseQueryClient,
  baseline: BalancedFolioLedgerContext,
  params: TaxedRevenuePostingParams,
): Promise<void> {
  const forbiddenDefaultFw =
    baseline.folioWindowUuid ?? toDeterministicUuid(`folio_win:${baseline.tenantUuid}`, 'FOL-DEFAULT-W1');
  if (!params.folioWindowId || params.folioWindowId === forbiddenDefaultFw) {
    throw new Error(
      'FOLIO_WINDOW_ID_REQUIRED: Taxed revenue postings must target a resolved guest folio_window_id.',
    );
  }
  if (!params.referenceNo?.trim() || !params.sourceApp?.trim() || !params.sourceRef?.trim()) {
    throw new Error('TAXED_POSTING_SOURCE_KEYS_REQUIRED: referenceNo, sourceApp and sourceRef are mandatory.');
  }
  const sellerVknId = params.sellerVknId ?? baseline.operatorVknUuid ?? baseline.vknUuid;
  if (!sellerVknId) {
    throw new Error('SELLER_VKN_ID_REQUIRED: Taxed revenue postings require a resolved seller_vkn_id.');
  }
  const toDec = (v: string | number | undefined, label: string): Decimal => {
    const d = new Decimal(String(v ?? '0').trim() || '0');
    if (!d.isFinite() || d.lt(0)) throw new Error(`TAXED_POSTING_INVALID_AMOUNT: ${label}`);
    return d;
  };
  const gross = toDec(params.grossAmountTry, 'gross');
  const net = toDec(params.netAmountTry, 'net');
  const kdv = toDec(params.kdvAmountTry, 'kdv');
  const kv = toDec(params.konaklamaAmountTry, 'kv');
  if (gross.lte(0)) throw new Error('TAXED_POSTING_INVALID_AMOUNT: gross must be positive');
  const kuruş = (d: Decimal): string => d.times(100).toDecimalPlaces(0, Decimal.ROUND_HALF_EVEN).toFixed(0);
  if (kuruş(net.plus(kdv).plus(kv)) !== kuruş(gross)) {
    throw new Error(
      `TAXED_POSTING_UNBALANCED: net ${net.toFixed(2)} + kdv ${kdv.toFixed(2)} + kv ${kv.toFixed(2)} != gross ${gross.toFixed(2)}`,
    );
  }
  const kdvPct = normalizeStatutoryKdvPct(params.kdvRatePct);
  const kvPct = params.konaklamaRatePct ?? 0;
  const kdvGl = resolveOutputKdvGlAccount(kdvPct);
  const ref = params.referenceNo.trim().slice(0, 64);

  type Leg = {
    dir: 'D' | 'C';
    trx: string;
    usali: string;
    gl: string;
    group: string;
    isRevenue: boolean;
    net: Decimal;
    kdv: Decimal;
    kv: Decimal;
    gross: Decimal;
    withSource: boolean;
  };
  const legs: Leg[] = [
    {
      dir: 'D',
      trx: params.debitLeg.trxCode,
      usali: params.debitLeg.usaliScheduleCode,
      gl: params.debitLeg.logoGlAccountCode,
      group: params.debitLeg.transactionGroup,
      isRevenue: false,
      net,
      kdv,
      kv,
      gross,
      withSource: true,
    },
    {
      dir: 'C',
      trx: params.revenueLeg.trxCode,
      usali: params.revenueLeg.usaliScheduleCode,
      gl: params.revenueLeg.logoGlAccountCode,
      group: params.revenueLeg.transactionGroup,
      isRevenue: true,
      net,
      kdv: new Decimal(0),
      kv: new Decimal(0),
      gross: net,
      withSource: false,
    },
  ];
  if (kdv.gt(0)) {
    legs.push({
      dir: 'C',
      trx: `${params.revenueLeg.trxCode}_KDV`,
      usali: 'SCH-TAX-KDV',
      gl: kdvGl,
      group: 'TAX_LIABILITY',
      isRevenue: false,
      net: new Decimal(0),
      kdv,
      kv: new Decimal(0),
      gross: kdv,
      withSource: false,
    });
  }
  if (kv.gt(0)) {
    legs.push({
      dir: 'C',
      trx: `${params.revenueLeg.trxCode}_KONAK`,
      usali: 'SCH-TAX-KONAK',
      gl: '360.02.001',
      group: 'TAX_LIABILITY',
      isRevenue: false,
      net: new Decimal(0),
      kdv: new Decimal(0),
      kv,
      gross: kv,
      withSource: false,
    });
  }
  const creditSum = legs.filter((l) => l.dir === 'C').reduce((a, l) => a.plus(l.gross), new Decimal(0));
  if (kuruş(creditSum) !== kuruş(gross)) {
    throw new Error('TAXED_POSTING_UNBALANCED: sum(credit legs) != debit leg');
  }

  for (const leg of legs) {
    await client.query(FOLIO_LEG_INSERT_SQL, [
      randomUUID(),
      baseline.tenantUuid,
      params.folioWindowId,
      sellerVknId,
      params.stayId ?? null,
      params.businessDate,
      leg.dir,
      leg.trx.slice(0, 24),
      leg.usali.slice(0, 16),
      leg.gl.slice(0, 32),
      false,
      leg.net.toFixed(2),
      kdvPct.toFixed(2),
      leg.kdv.toFixed(2),
      kvPct.toFixed(2),
      leg.kv.toFixed(2),
      leg.gross.toFixed(2),
      null,
      params.unitId ?? null,
      leg.group.slice(0, 32),
      leg.isRevenue,
      leg.dir === 'D' ? leg.gross.toFixed(2) : '0.00',
      leg.dir === 'C' ? leg.gross.toFixed(2) : '0.00',
      ref,
      leg.withSource ? params.sourceApp.trim() : null,
      leg.withSource ? params.sourceRef.trim() : null,
    ]);
  }
}

export async function resolveBusinessDateTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
): Promise<string> {
  const res = await client.query<{ current_business_date: string | Date }>(
    `SELECT current_business_date::text AS current_business_date
       FROM public.resort_tenant_campus
      WHERE tenant_id = $1::uuid
      LIMIT 1`,
    [tenantUuid],
  );
  const raw = res.rows[0]?.current_business_date;
  if (raw instanceof Date) return raw.toISOString().slice(0, 10);
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  return new Date().toISOString().slice(0, 10);
}
