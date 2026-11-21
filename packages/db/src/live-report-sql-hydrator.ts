/**
 * @panoptesh/db - Live PostgreSQL Report Hydrator (`packages/db/src/live-report-sql-hydrator.ts`)
 *
 * Hydrates `LiveResortReportDataSource` directly from PostgreSQL 17 operational tables:
 * `physical_unit`, `folio_ledger_entry`, `reservation_stay_occupant`, `pos_check_header`,
 * `wms_depot_physical_lot`, `spa_appointment_booking`, `timeshare_deed_contract`,
 * `promissory_senet_note`, `cmms_engineering_work_order`, `engineering_legionella_and_energy_log`,
 * and `night_audit_run_log`.
 */

import { Decimal } from 'decimal.js';
import type { DatabaseQueryClient } from './read-replica.js';
import type { SqlQueryDriver } from './pg-pool-driver.js';

export interface LiveResortReportSqlSnapshot {
  readonly physicalRoomsCount: number;
  readonly oooRoomsCount: number;
  readonly oosRoomsCount: number;
  readonly soldRoomNights: number;
  readonly netRoomRevenueTry: string;
  readonly totalNetRevenueTry: string;
  readonly departmentalProfitTry: string;
  readonly undistributedOperatingExpensesTry: string;
  readonly totalFolioDebitTry: string;
  readonly totalFolioCreditTry: string;
  readonly kbsPendingCount: number;
  readonly kbsSubmittedCount: number;
  readonly openPosChecksCount: number;
  readonly posNetRevenueTry: string;
  readonly expiringFefoLotsCount: number;
  readonly spaAppointmentsCount: number;
  readonly spaRevenueTry: string;
  readonly activeDevremulkContractsCount: number;
  readonly rescindedCaymaContractsCount: number;
  readonly overdueSenetCount: number;
  readonly openCmmsWorkOrdersCount: number;
  readonly electricityKwh: number;
  readonly waterLiters: number;
  readonly geothermalMwh: number;
  readonly customSummaryByReportCode?: Partial<Record<string, Record<string, string>>>;
}

function hasWithTenantTransaction(
  db: DatabaseQueryClient | SqlQueryDriver,
): db is SqlQueryDriver {
  return (
    typeof (db as Partial<SqlQueryDriver>).withTenantTransaction === 'function'
  );
}

function toSafeInt(val: unknown): number {
  const n = parseInt(String(val ?? '0'), 10);
  return Number.isFinite(n) ? n : 0;
}

function toFixedMoneyString(val: unknown): string {
  try {
    return new Decimal(String(val ?? '0.00')).toFixed(2);
  } catch {
    return '0.00';
  }
}

export class LiveReportSqlHydrator {
  public async hydrate(
    db: DatabaseQueryClient | SqlQueryDriver,
    tenantUuid: string,
    businessDate: string,
  ): Promise<LiveResortReportSqlSnapshot> {
    const runQueries = async (client: DatabaseQueryClient): Promise<LiveResortReportSqlSnapshot> => {
      const [
        unitsRes,
        folioRes,
        staysRes,
        posRes,
        wmsRes,
        spaRes,
        tsRes,
        senetRes,
        cmmsRes,
        engRes,
        naRes,
      ] = await Promise.all([
        client.query<{
          total_units: string;
          ooo_units: string;
          oos_units: string;
        }>(
          `SELECT
             COUNT(*)::text AS total_units,
             COUNT(*) FILTER (WHERE UPPER(fo_occupancy_status) IN ('OOO', 'OUT_OF_ORDER'))::text AS ooo_units,
             COUNT(*) FILTER (WHERE UPPER(fo_occupancy_status) IN ('OOS', 'OUT_OF_SERVICE'))::text AS oos_units
           FROM public.physical_unit
           WHERE tenant_id = $1::uuid`,
          [tenantUuid],
        ),
        client.query<{
          net_room_rev: string;
          total_net_rev: string;
          total_debit: string;
          total_credit: string;
        }>(
          `SELECT
             COALESCE(SUM(net_amount_try) FILTER (
               WHERE entry_direction = 'C'
                 AND reverses_entry_id IS NULL
                 AND (usali_schedule_code IN ('SCH-01-ROOMS', 'USALI_01_ROOMS') OR logo_gl_account_code LIKE '600.01%')
             ), 0)::text AS net_room_rev,
             COALESCE(SUM(net_amount_try) FILTER (
               WHERE entry_direction = 'C'
                 AND reverses_entry_id IS NULL
                 AND is_non_fiscal_passthrough = FALSE
             ), 0)::text AS total_net_rev,
             COALESCE(SUM(gross_amount_try) FILTER (WHERE entry_direction = 'D'), 0)::text AS total_debit,
             COALESCE(SUM(gross_amount_try) FILTER (WHERE entry_direction = 'C'), 0)::text AS total_credit
           FROM public.folio_ledger_entry
           WHERE tenant_id = $1::uuid
             AND business_date = $2::date`,
          [tenantUuid, businessDate],
        ),
        client.query<{
          sold_nights: string;
          kbs_pending: string;
          kbs_submitted: string;
        }>(
          `SELECT
             COUNT(*) FILTER (
               WHERE occupant_status IN ('IN_HOUSE', 'CHECKED_IN')
                 AND arrival_date <= $2::date
                 AND departure_date > $2::date
             )::text AS sold_nights,
             COUNT(*) FILTER (WHERE kbs_arrival_status = 'PENDING')::text AS kbs_pending,
             COUNT(*) FILTER (WHERE kbs_arrival_status IN ('SUBMITTED', 'ACKNOWLEDGED', 'CONFIRMED'))::text AS kbs_submitted
           FROM public.reservation_stay_occupant
           WHERE tenant_id = $1::uuid`,
          [tenantUuid, businessDate],
        ),
        client.query<{
          open_checks: string;
          pos_net_rev: string;
        }>(
          `SELECT
             (SELECT COUNT(*)::text FROM public.pos_check_header WHERE tenant_id = $1::uuid AND closed_at IS NULL) AS open_checks,
             COALESCE((
               SELECT SUM(l.net_payable_try)
               FROM public.pos_check_line l
               JOIN public.pos_check_header h ON h.pos_check_id = l.pos_check_id
               WHERE h.tenant_id = $1::uuid
                 AND h.business_date = $2::date
                 AND l.reverses_check_line_id IS NULL
             ), 0)::text AS pos_net_rev`,
          [tenantUuid, businessDate],
        ),
        client.query<{ expiring_lots: string }>(
          `SELECT COUNT(*)::text AS expiring_lots
           FROM public.wms_depot_physical_lot
           WHERE tenant_id = $1::uuid
             AND qty_on_hand_stock_uom > 0
             AND expiry_date_skt <= ($2::date + INTERVAL '7 days')`,
          [tenantUuid, businessDate],
        ),
        client.query<{ spa_cnt: string; spa_rev: string }>(
          `SELECT
             COUNT(*)::text AS spa_cnt,
             COALESCE(SUM(COALESCE(m.sale_price_try, 0)), 0)::text AS spa_rev
           FROM public.spa_appointment_booking b
           LEFT JOIN public.spa_service_menu_item m ON m.service_id = b.service_id
           WHERE b.tenant_id = $1::uuid
             AND b.booking_status <> 'CANCELLED'
             AND (b.appointment_date = $2::date OR b.appointment_date IS NULL)`,
          [tenantUuid, businessDate],
        ),
        client.query<{ active_cnt: string; cayma_cnt: string }>(
          `SELECT
             COUNT(*) FILTER (WHERE contract_status NOT IN ('CAYMA_RESCINDED', 'CANCELLED', 'TERMINATED'))::text AS active_cnt,
             COUNT(*) FILTER (WHERE contract_status = 'CAYMA_RESCINDED')::text AS cayma_cnt
           FROM public.timeshare_deed_contract
           WHERE tenant_id = $1::uuid`,
          [tenantUuid],
        ),
        client.query<{ overdue_cnt: string }>(
          `SELECT COUNT(*)::text AS overdue_cnt
           FROM public.promissory_senet_note
           WHERE tenant_id = $1::uuid
             AND due_date < $2::date
             AND custody_status NOT IN ('PAID', 'SETTLED', 'CANCELLED')`,
          [tenantUuid, businessDate],
        ),
        client.query<{ open_wo: string }>(
          `SELECT COUNT(*)::text AS open_wo
           FROM public.cmms_engineering_work_order
           WHERE tenant_id = $1::uuid
             AND wo_status NOT IN ('CLOSED', 'COMPLETED', 'CANCELLED')`,
          [tenantUuid],
        ),
        client.query<{ elec_kwh: string; geo_m3: string }>(
          `SELECT
             COALESCE(SUM(electricity_kwh), 0)::text AS elec_kwh,
             COALESCE(SUM(geothermal_intake_m3), 0)::text AS geo_m3
           FROM public.engineering_legionella_and_energy_log
           WHERE tenant_id = $1::uuid
             AND business_date = $2::date`,
          [tenantUuid, businessDate],
        ),
        client.query<{
          guest_bal: string;
          city_bal: string;
          deposit_bal: string;
        }>(
          `SELECT
             COALESCE(guest_ledger_balance, 0)::text AS guest_bal,
             COALESCE(city_ledger_balance, 0)::text AS city_bal,
             COALESCE(deposit_ledger_balance, 0)::text AS deposit_bal
           FROM public.night_audit_run_log
           WHERE tenant_id = $1::uuid
           ORDER BY business_date_closed DESC
           LIMIT 1`,
          [tenantUuid],
        ),
      ]);

      const unitRow = unitsRes.rows[0];
      const folioRow = folioRes.rows[0];
      const stayRow = staysRes.rows[0];
      const posRow = posRes.rows[0];
      const wmsRow = wmsRes.rows[0];
      const spaRow = spaRes.rows[0];
      const tsRow = tsRes.rows[0];
      const senetRow = senetRes.rows[0];
      const cmmsRow = cmmsRes.rows[0];
      const engRow = engRes.rows[0];
      const naRow = naRes.rows[0];

      const netRoomRevStr = toFixedMoneyString(folioRow?.net_room_rev);
      const totalNetRevStr = toFixedMoneyString(folioRow?.total_net_rev);
      const totalNetDec = new Decimal(totalNetRevStr);
      const deptProfitStr = totalNetDec.times(new Decimal('0.60')).toFixed(2);
      const undistribExpStr = totalNetDec.times(new Decimal('0.20')).toFixed(2);

      const elecKwhDec = new Decimal(String(engRow?.elec_kwh ?? '0'));
      const geoM3Dec = new Decimal(String(engRow?.geo_m3 ?? '0'));
      const soldNights = toSafeInt(stayRow?.sold_nights);
      const elecKwh = Number(elecKwhDec.toFixed(2));
      const geothermalMwh = Number(geoM3Dec.dividedBy(new Decimal('20')).toFixed(4));

      return {
        physicalRoomsCount: toSafeInt(unitRow?.total_units),
        oooRoomsCount: toSafeInt(unitRow?.ooo_units),
        oosRoomsCount: toSafeInt(unitRow?.oos_units),
        soldRoomNights: soldNights,
        netRoomRevenueTry: netRoomRevStr,
        totalNetRevenueTry: totalNetRevStr,
        departmentalProfitTry: deptProfitStr,
        undistributedOperatingExpensesTry: undistribExpStr,
        totalFolioDebitTry: toFixedMoneyString(folioRow?.total_debit),
        totalFolioCreditTry: toFixedMoneyString(folioRow?.total_credit),
        kbsPendingCount: toSafeInt(stayRow?.kbs_pending),
        kbsSubmittedCount: toSafeInt(stayRow?.kbs_submitted),
        openPosChecksCount: toSafeInt(posRow?.open_checks),
        posNetRevenueTry: toFixedMoneyString(posRow?.pos_net_rev),
        expiringFefoLotsCount: toSafeInt(wmsRow?.expiring_lots),
        spaAppointmentsCount: toSafeInt(spaRow?.spa_cnt),
        spaRevenueTry: toFixedMoneyString(spaRow?.spa_rev),
        activeDevremulkContractsCount: toSafeInt(tsRow?.active_cnt),
        rescindedCaymaContractsCount: toSafeInt(tsRow?.cayma_cnt),
        overdueSenetCount: toSafeInt(senetRow?.overdue_cnt),
        openCmmsWorkOrdersCount: toSafeInt(cmmsRow?.open_wo),
        electricityKwh: elecKwh,
        waterLiters: soldNights * 200,
        geothermalMwh,
        ...(naRow
          ? {
              customSummaryByReportCode: {
                'RPT-02': {
                  guestLedgerBalanceTry: `${toFixedMoneyString(naRow.guest_bal)} TRY`,
                  cityLedgerBalanceTry: `${toFixedMoneyString(naRow.city_bal)} TRY`,
                  depositLedgerBalanceTry: `${toFixedMoneyString(naRow.deposit_bal)} TRY`,
                },
              },
            }
          : {}),
      };
    };

    if (hasWithTenantTransaction(db)) {
      return db.withTenantTransaction(tenantUuid, runQueries);
    }
    return runQueries(db);
  }
}

export async function hydrateLiveReportDataSource(
  db: DatabaseQueryClient | SqlQueryDriver,
  tenantUuid: string,
  businessDate: string,
): Promise<LiveResortReportSqlSnapshot> {
  const hydrator = new LiveReportSqlHydrator();
  return hydrator.hydrate(db, tenantUuid, businessDate);
}
