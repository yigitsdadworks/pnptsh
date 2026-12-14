/**
 * @panoptesh/web-enterprise — Live Front-Office Cashier Shift & Advance Deposit Workbenches
 *
 * Wave-7 Sprint 10b (W7-10.5):
 * - LiveFoCashierShiftWorkbench (PMS-06 / PMS-06-CLS / FIN-12):
 *   - Open my shift (profit center select + opening float)
 *   - Shift table with strict blind-drop rule: OPEN rows show "—" for expected cash
 *     and never expose system_expected_cash anywhere in the DOM
 *   - Per OPEN row blind-close form with declared cash input
 * - LiveAdvanceDepositWorkbench (PMS-02-DEP):
 *   - Record advance deposit form (reservation UUID or PNR, amount, active tender select, reference)
 *   - Active 340 advance deposit queue with per-row Apply and Refund (required reasonCode) forms
 */

import { h, type FC } from '@panoptesh/ui';
import type { LiveScreenStateSnapshot } from '../live-workbench-hydrator.js';

export const LiveFoCashierShiftWorkbench: FC<{
  liveState?: LiveScreenStateSnapshot | undefined;
}> = ({ liveState }) => {
  const shifts = liveState?.cashierWorkbench?.shifts ?? [];
  const profitCenters = liveState?.cashierWorkbench?.profitCenters ?? [];
  const openCount = shifts.filter((s) => s.shift_status === 'OPEN').length;
  const closedCount = shifts.filter((s) => s.shift_status === 'CLOSED').length;

  return (
    <div className="space-y-4 my-4" data-testid="live-fo-cashier-shift-workbench">
      {/* Header & Open My Shift Form */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Front-Office Cashier Shift &amp; Blind Drop Workbench
            </h3>
            <p className="text-[11px] text-slate-500">
              Shift-attributed cash drawer sessions. Expected cash remains blind until close.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="rounded bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
              OPEN: {openCount}
            </span>
            <span className="rounded bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">
              CLOSED: {closedCount}
            </span>
          </div>
        </div>

        <form
          method="POST"
          action="/api/core-pms/cashier/shifts/open"
          data-pg-crud-form="true"
          data-pg-endpoint="/api/core-pms/cashier/shifts/open"
          data-testid="form-cashier-shift-open"
          className="grid grid-cols-1 gap-3 border-b border-slate-200 bg-slate-50/50 p-4 sm:grid-cols-4 text-xs items-end"
        >
          <label className="flex flex-col gap-1 font-medium text-slate-700 sm:col-span-2">
            <span>Profit Center *</span>
            <select
              name="profitCenterId"
              required
              className="rounded border border-slate-300 bg-white px-2 py-1.5 text-slate-900"
            >
              {profitCenters.length === 0 ? (
                <option value="" disabled>
                  No active profit centers configured
                </option>
              ) : (
                profitCenters.map((pc) => (
                  <option key={pc.profit_center_id} value={pc.profit_center_id}>
                    {pc.facility_code} — {pc.facility_name_tr}
                  </option>
                ))
              )}
            </select>
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-700">
            <span>Opening Float (TRY) *</span>
            <input
              type="number"
              name="openingFloatTry"
              step="0.01"
              min="0"
              required
              placeholder="0.00"
              className="rounded border border-slate-300 bg-white px-2 py-1.5 font-mono text-slate-900"
            />
          </label>
          <div className="flex justify-end">
            <button
              type="submit"
              className="w-full rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Open My Shift
            </button>
          </div>
        </form>

        {/* Shifts Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2">Cashier</th>
                <th className="px-3 py-2">Profit Center</th>
                <th className="px-3 py-2">Business Date</th>
                <th className="px-3 py-2">Opened</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Float (TRY)</th>
                <th className="px-3 py-2 text-right">Expected (TRY)</th>
                <th className="px-3 py-2 text-right">Declared (TRY)</th>
                <th className="px-3 py-2 text-right">Variance / Reason</th>
                <th className="px-3 py-2">Blind Close</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {shifts.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-3 py-6 text-center text-slate-500">
                    No cashier shift sessions recorded yet.
                  </td>
                </tr>
              ) : (
                shifts.map((shift) => {
                  const isOpen = shift.shift_status === 'OPEN';
                  const isClosed = shift.shift_status === 'CLOSED';
                  return (
                    <tr
                      key={shift.shift_session_id}
                      data-testid={`cashier-shift-row-${shift.shift_status.toLowerCase()}`}
                    >
                      <td className="px-3 py-2 font-medium text-slate-900">
                        {shift.cashier_full_name || shift.cashier_user_id}
                      </td>
                      <td className="px-3 py-2 text-slate-700">
                        {shift.facility_name_tr || shift.profit_center_id}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-700">
                        {shift.business_date}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-600">
                        {shift.opened_at}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={
                            isOpen
                              ? 'rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800'
                              : 'rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800'
                          }
                        >
                          {shift.shift_status}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-900">
                        {shift.opening_float_try}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-700">
                        {isClosed ? (shift.system_expected_cash ?? '—') : '—'}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-700">
                        {isClosed ? (shift.blind_declared_cash ?? '—') : '—'}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-700">
                        {isClosed
                          ? `${shift.over_short_variance_try ?? '0.00'}${shift.variance_reason_code ? ` (${shift.variance_reason_code})` : ''}`
                          : '—'}
                      </td>
                      <td className="px-3 py-2">
                        {isOpen ? (
                          <form
                            method="POST"
                            action={`/api/core-pms/cashier/shifts/${shift.shift_session_id}/close-blind`}
                            data-pg-crud-form="true"
                            data-pg-endpoint={`/api/core-pms/cashier/shifts/${shift.shift_session_id}/close-blind`}
                            data-testid="form-cashier-shift-close-blind"
                            className="flex items-center gap-1.5"
                          >
                            <input
                              type="number"
                              name="blindDeclaredCashTry"
                              step="0.01"
                              min="0"
                              required
                              placeholder="Declared TRY"
                              className="w-28 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-slate-900"
                            />
                            <button
                              type="submit"
                              className="rounded bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700"
                            >
                              Blind Close
                            </button>
                          </form>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            Closed {shift.closed_at ?? ''}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const LiveAdvanceDepositWorkbench: FC<{
  liveState?: LiveScreenStateSnapshot | undefined;
}> = ({ liveState }) => {
  const deposits = liveState?.depositQueue ?? [];
  const activeTenders = liveState?.cashierWorkbench?.activeTenders ?? [];

  return (
    <div className="space-y-4 my-4" data-testid="live-advance-deposit-workbench">
      {/* Top Form: Record Advance Deposit */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Advance Deposit Queue (340 Avanslar)
            </h3>
            <p className="text-[11px] text-slate-500">
              Record advance deposits against reservations, apply 340 balances to stay folios, or issue reasoned refunds.
            </p>
          </div>
          <span className="rounded bg-sky-100 px-2 py-0.5 text-xs font-mono font-semibold text-sky-800">
            Active 340 Balances: {deposits.length}
          </span>
        </div>

        <form
          method="POST"
          action="/api/core-pms/deposits/advance"
          data-pg-crud-form="true"
          data-pg-endpoint="/api/core-pms/deposits/advance"
          data-testid="form-deposit-advance"
          className="grid grid-cols-1 gap-3 border-b border-slate-200 bg-slate-50/50 p-4 sm:grid-cols-5 text-xs items-end"
        >
          <label className="flex flex-col gap-1 font-medium text-slate-700">
            <span>Reservation ID or PNR *</span>
            <input
              type="text"
              name="reservationId"
              required
              placeholder="UUID or PNR"
              className="rounded border border-slate-300 bg-white px-2 py-1.5 font-mono text-slate-900"
            />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-700">
            <span>Amount (TRY) *</span>
            <input
              type="number"
              name="amountTry"
              step="0.01"
              min="0.01"
              required
              placeholder="0.00"
              className="rounded border border-slate-300 bg-white px-2 py-1.5 font-mono text-slate-900"
            />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-700">
            <span>Tender *</span>
            <select
              name="tenderCode"
              required
              className="rounded border border-slate-300 bg-white px-2 py-1.5 text-slate-900"
            >
              {activeTenders.length === 0 ? (
                <option value="" disabled>
                  No active tenders configured
                </option>
              ) : (
                activeTenders.map((t) => (
                  <option key={t.tenderCode} value={t.tenderCode}>
                    {t.tenderCode} ({t.tenderKind} · {t.glAccountCode})
                  </option>
                ))
              )}
            </select>
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-700">
            <span>Reference</span>
            <input
              type="text"
              name="referenceNo"
              placeholder="Optional ref"
              className="rounded border border-slate-300 bg-white px-2 py-1.5 text-slate-900"
            />
          </label>
          <div className="flex justify-end">
            <button
              type="submit"
              className="w-full rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Record Advance Deposit
            </button>
          </div>
        </form>

        {/* Deposit Balances Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2">PNR</th>
                <th className="px-3 py-2">Arrival</th>
                <th className="px-3 py-2">Departure</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">340 Balance (TRY)</th>
                <th className="px-3 py-2">Apply to Stay Folio</th>
                <th className="px-3 py-2">Refund Deposit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {deposits.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-slate-500">
                    No active 340 advance deposit balances.
                  </td>
                </tr>
              ) : (
                deposits.map((row) => (
                  <tr key={row.reservation_id} data-testid="deposit-balance-row">
                    <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                      {row.pnr_code}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-700">{row.arrival_date}</td>
                    <td className="px-3 py-2 font-mono text-slate-700">{row.departure_date}</td>
                    <td className="px-3 py-2">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                        {row.reservation_status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-emerald-700">
                      {row.deposit_balance_try}
                    </td>
                    <td className="px-3 py-2">
                      <form
                        method="POST"
                        action="/api/core-pms/deposits/apply"
                        data-pg-crud-form="true"
                        data-pg-endpoint="/api/core-pms/deposits/apply"
                        data-testid="form-deposit-apply"
                        className="flex items-center gap-1.5"
                      >
                        <input type="hidden" name="reservationId" value={row.reservation_id} />
                        <input
                          type="number"
                          name="amountTry"
                          step="0.01"
                          min="0.01"
                          placeholder={`Full (${row.deposit_balance_try})`}
                          className="w-28 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-slate-900"
                        />
                        <button
                          type="submit"
                          className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                        >
                          Apply
                        </button>
                      </form>
                    </td>
                    <td className="px-3 py-2">
                      <form
                        method="POST"
                        action="/api/core-pms/deposits/refund"
                        data-pg-crud-form="true"
                        data-pg-endpoint="/api/core-pms/deposits/refund"
                        data-testid="form-deposit-refund"
                        className="flex flex-wrap items-center gap-1.5"
                      >
                        <input type="hidden" name="reservationId" value={row.reservation_id} />
                        <input
                          type="number"
                          name="amountTry"
                          step="0.01"
                          min="0.01"
                          required
                          placeholder="Amount"
                          className="w-24 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-slate-900"
                        />
                        <select
                          name="tenderCode"
                          required
                          className="rounded border border-slate-300 bg-white px-1.5 py-1 text-slate-900"
                        >
                          {activeTenders.length === 0 ? (
                            <option value="" disabled>
                              No tenders
                            </option>
                          ) : (
                            activeTenders.map((t) => (
                              <option key={t.tenderCode} value={t.tenderCode}>
                                {t.tenderCode}
                              </option>
                            ))
                          )}
                        </select>
                        <input
                          type="text"
                          name="reasonCode"
                          required
                          placeholder="Reason code *"
                          className="w-28 rounded border border-slate-300 bg-white px-2 py-1 text-slate-900"
                        />
                        <button
                          type="submit"
                          className="rounded bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
                        >
                          Refund
                        </button>
                      </form>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
