/**
 * @panoptesh/web-enterprise — Live RMS On-the-Books Pace, Forecast & BAR Recommendations Panel (PMS-12-FC)
 *
 * Wave-7 Sprint 09:
 * - Renders live PostgreSQL OTB pace snapshots, 1d/7d/30d pickup, STLY OTB, and additive pickup forecasts
 * - Provides manual Capture Snapshot and Historical Reconstruction forms
 * - Provides BAR Threshold Rule creation/deactivation and explicit user-approved Apply Recommendations form
 */

import { h, type FC } from '@panoptesh/ui';
import type { LiveScreenStateSnapshot } from '../live-workbench-hydrator.js';

function formatSignedPickup(val: number | null): string {
  if (val === null) return '—';
  if (val > 0) return `+${val}`;
  return String(val);
}

export const LiveRmsPacePanel: FC<{ liveState?: LiveScreenStateSnapshot | undefined }> = ({ liveState }) => {
  const paceReport = liveState?.rmsPaceReport ?? null;
  const rows = paceReport?.rows ?? [];
  const barRules = liveState?.rmsBarRules ?? [];
  const recommendations = liveState?.rmsBarRecommendations ?? [];
  const categories = liveState?.facilityTopology?.categories ?? [];
  const ratePlans = (liveState?.pgTables?.['rms_rate_plan'] ?? []) as Record<string, unknown>[];

  const todayIso = liveState?.businessDate || new Date().toISOString().slice(0, 10);
  const todayMs = Date.parse(`${todayIso}T00:00:00.000Z`);
  const safeTodayMs = Number.isFinite(todayMs) ? todayMs : Date.now();
  const yesterdayIso = new Date(safeTodayMs - 86_400_000).toISOString().slice(0, 10);
  const minus60Iso = new Date(safeTodayMs - 60 * 86_400_000).toISOString().slice(0, 10);

  // Header tile aggregates over D+0..D+29
  const horizonRows = rows.slice(0, 30);
  const totalOtbRoomNights = horizonRows.reduce((acc, r) => acc + r.otbRooms, 0);

  const nonNullPickup7d = horizonRows
    .map((r) => r.pickup7d)
    .filter((v): v is number => v !== null);
  const pickup7dSumLabel =
    nonNullPickup7d.length === 0
      ? 'n/a'
      : (() => {
          const s = nonNullPickup7d.reduce((a, b) => a + b, 0);
          return s > 0 ? `+${s}` : String(s);
        })();

  const nonNullOccPct = horizonRows
    .map((r) => (r.forecastOccupancyPct !== null ? Number(r.forecastOccupancyPct) : null))
    .filter((v): v is number => v !== null && Number.isFinite(v));
  const avgForecastOccLabel =
    nonNullOccPct.length === 0
      ? 'n/a'
      : `${(nonNullOccPct.reduce((a, b) => a + b, 0) / nonNullOccPct.length).toFixed(2)}%`;

  const insufficientHistoryCount = horizonRows.filter(
    (r) => r.forecastMethod === 'OTB_ONLY_INSUFFICIENT_HISTORY',
  ).length;

  const changedRecommendations = recommendations.filter((r) => r.changed);
  const defaultChangedItemsJson = JSON.stringify(
    changedRecommendations.map((r) => ({
      stayDate: r.stayDate,
      categoryId: r.categoryId,
      ratePlanId: r.ratePlanId,
    })),
  );

  return (
    <div className="space-y-6 my-4" data-testid="live-rms-pace-panel">
      {/* Header Summary Tiles (D+0..D+29) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Σ OTB Room-Nights (30d)
          </div>
          <div className="mt-1 text-2xl font-bold font-mono text-slate-900">
            {totalOtbRoomNights}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Snapshot: {paceReport?.snapshotDate ?? 'none captured'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Σ 7-Day Pickup
          </div>
          <div className="mt-1 text-2xl font-bold font-mono text-slate-900">
            {pickup7dSumLabel}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Non-null dates: {nonNullPickup7d.length}/{horizonRows.length}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Avg Forecast Occupancy %
          </div>
          <div className="mt-1 text-2xl font-bold font-mono text-slate-900">
            {avgForecastOccLabel}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Additive pickup median (8w DOW)
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Dates without enough history
          </div>
          <div className="mt-1 text-2xl font-bold font-mono text-amber-700">
            {insufficientHistoryCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Method: OTB_ONLY_INSUFFICIENT_HISTORY
          </div>
        </div>
      </div>

      {/* Snapshot Actions: Capture Live & Reconstruct History */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              1. OTB Pace Snapshot &amp; Historical Reconstruction
            </h3>
            <p className="text-[11px] text-slate-500">
              Capture today&apos;s live 90-day OTB pace snapshot or reconstruct pre-cutover history from reservation timestamps.
            </p>
          </div>
          <form
            method="POST"
            action="/api/core-pms/rms/pace/capture"
            data-pg-crud-form="true"
            data-pg-endpoint="/api/core-pms/rms/pace/capture"
            data-testid="form-rms-pace-capture"
          >
            <button
              type="submit"
              className="rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Capture snapshot now
            </button>
          </form>
        </div>

        <form
          method="POST"
          action="/api/core-pms/rms/pace/reconstruct"
          data-pg-crud-form="true"
          data-pg-endpoint="/api/core-pms/rms/pace/reconstruct"
          data-testid="form-rms-pace-reconstruct"
          className="grid grid-cols-1 gap-2 border-b border-slate-200 bg-slate-50/50 p-3 sm:grid-cols-4 text-xs items-end"
        >
          <label className="flex flex-col gap-1 font-medium text-slate-700">
            <span>From Snapshot Date *</span>
            <input
              type="date"
              name="fromSnapshotDate"
              required
              defaultValue={minus60Iso}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-slate-900"
            />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-700">
            <span>To Snapshot Date *</span>
            <input
              type="date"
              name="toSnapshotDate"
              required
              defaultValue={yesterdayIso}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-slate-900"
            />
          </label>
          <div className="sm:col-span-2 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">
              Max 400 days, strictly before business date ({todayIso}).
            </span>
            <button
              type="submit"
              className="rounded border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-100"
            >
              Reconstruct history
            </button>
          </div>
        </form>

        {/* Pace Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left text-[11px] font-semibold text-slate-600">
              <tr>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2 text-right">Capacity</th>
                <th className="px-3 py-2 text-right">OTB</th>
                <th className="px-3 py-2 text-right">OTB revenue (valued at current grid double rate)</th>
                <th className="px-3 py-2 text-right">Unpriced RN</th>
                <th className="px-3 py-2 text-right">Pickup 1d</th>
                <th className="px-3 py-2 text-right">Pickup 7d</th>
                <th className="px-3 py-2 text-right">Pickup 30d</th>
                <th className="px-3 py-2 text-right">STLY OTB</th>
                <th className="px-3 py-2 text-right">Forecast</th>
                <th className="px-3 py-2 text-right">Forecast occ %</th>
                <th className="px-3 py-2">Method</th>
                <th className="px-3 py-2 text-right">Samples</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white text-slate-800">
              {horizonRows.length === 0 ? (
                <tr>
                  <td colSpan={13} className="px-3 py-6 text-center text-slate-500">
                    No pace snapshots captured yet. Press &ldquo;Capture snapshot now&rdquo; to populate OTB pace rows.
                  </td>
                </tr>
              ) : (
                horizonRows.map((row) => (
                  <tr key={row.stayDate} className="hover:bg-slate-50">
                    <td className="px-3 py-1.5 font-mono">{row.stayDate}</td>
                    <td className="px-3 py-1.5 text-right font-mono">{row.capacityRooms}</td>
                    <td className="px-3 py-1.5 text-right font-mono font-semibold">{row.otbRooms}</td>
                    <td className="px-3 py-1.5 text-right font-mono">{row.otbRevenueTry} TRY</td>
                    <td className="px-3 py-1.5 text-right font-mono">{row.unpricedRoomNights}</td>
                    <td className="px-3 py-1.5 text-right font-mono">{formatSignedPickup(row.pickup1d)}</td>
                    <td className="px-3 py-1.5 text-right font-mono">{formatSignedPickup(row.pickup7d)}</td>
                    <td className="px-3 py-1.5 text-right font-mono">{formatSignedPickup(row.pickup30d)}</td>
                    <td className="px-3 py-1.5 text-right font-mono text-slate-600">
                      {row.stlyOtbRooms === null ? 'no STLY history' : row.stlyOtbRooms}
                    </td>
                    <td className="px-3 py-1.5 text-right font-mono font-semibold">{row.forecastRooms}</td>
                    <td className="px-3 py-1.5 text-right font-mono">
                      {row.forecastOccupancyPct === null ? '—' : `${row.forecastOccupancyPct}%`}
                    </td>
                    <td className="px-3 py-1.5 font-mono text-[11px] text-slate-600">{row.forecastMethod}</td>
                    <td className="px-3 py-1.5 text-right font-mono">{row.forecastSampleCount}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. BAR Threshold Rules */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              2. BAR Threshold Rules (Occupancy Bands)
            </h3>
            <p className="text-[11px] text-slate-500">
              Define non-overlapping forecast occupancy bands per unit category and rate plan. Rules produce recommendations only; prices never change until Apply is pressed.
            </p>
          </div>
          <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-800">
            {barRules.length} active rules
          </span>
        </div>

        <form
          method="POST"
          action="/api/core-pms/rms/bar-rules"
          data-pg-crud-form="true"
          data-pg-endpoint="/api/core-pms/rms/bar-rules"
          data-testid="form-add-bar-rule"
          className="grid grid-cols-1 gap-2 border-b border-slate-200 bg-slate-50/50 p-3 sm:grid-cols-2 lg:grid-cols-7 text-xs items-end"
        >
          <label className="flex flex-col gap-1 font-medium text-slate-700">
            <span>Unit Category *</span>
            <select name="categoryId" required className="rounded border border-slate-300 bg-white px-2 py-1 text-slate-900">
              <option value="">Select Category...</option>
              {categories.map((c) => (
                <option key={c.category_id} value={c.category_id}>
                  {c.category_code} — {c.category_name_tr}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-700">
            <span>Rate Plan *</span>
            <select name="ratePlanId" required className="rounded border border-slate-300 bg-white px-2 py-1 text-slate-900">
              <option value="">Select Rate Plan...</option>
              {ratePlans.map((rp) => (
                <option key={String(rp['rate_plan_id'])} value={String(rp['rate_plan_id'])}>
                  {String(rp['rate_plan_code'])} — {String(rp['rate_plan_name_tr'])}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-700">
            <span>Occ From % *</span>
            <input
              type="number"
              step="0.01"
              min="0"
              max="99.99"
              name="occupancyFromPct"
              required
              placeholder="0.00"
              className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-slate-900"
            />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-700">
            <span>Occ To % *</span>
            <input
              type="number"
              step="0.01"
              min="0.01"
              max="100"
              name="occupancyToPct"
              required
              placeholder="50.00"
              className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-slate-900"
            />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-700">
            <span>Single Rate (TRY) *</span>
            <input
              type="number"
              step="0.01"
              min="0.01"
              name="singleRate"
              required
              placeholder="2500.00"
              className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-slate-900"
            />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-700">
            <span>Double Rate (TRY) *</span>
            <input
              type="number"
              step="0.01"
              min="0.01"
              name="doubleRate"
              required
              placeholder="3200.00"
              className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-slate-900"
            />
          </label>
          <div>
            <button
              type="submit"
              className="w-full rounded bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800"
            >
              Add BAR rule
            </button>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left text-[11px] font-semibold text-slate-600">
              <tr>
                <th className="px-3 py-2">Category</th>
                <th className="px-3 py-2">Rate Plan</th>
                <th className="px-3 py-2 text-right">Occupancy Band</th>
                <th className="px-3 py-2 text-right">Single Rate</th>
                <th className="px-3 py-2 text-right">Double Rate</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white text-slate-800">
              {barRules.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-4 text-center text-slate-500">
                    No active BAR threshold rules configured.
                  </td>
                </tr>
              ) : (
                barRules.map((rule) => (
                  <tr key={rule.ruleId} className="hover:bg-slate-50">
                    <td className="px-3 py-1.5 font-mono">{rule.categoryCode}</td>
                    <td className="px-3 py-1.5 font-mono">{rule.ratePlanCode}</td>
                    <td className="px-3 py-1.5 text-right font-mono">
                      [{rule.occupancyFromPct}%, {rule.occupancyToPct}%)
                    </td>
                    <td className="px-3 py-1.5 text-right font-mono">{rule.singleRate} TRY</td>
                    <td className="px-3 py-1.5 text-right font-mono">{rule.doubleRate} TRY</td>
                    <td className="px-3 py-1.5 text-right">
                      <form
                        method="POST"
                        action={`/api/core-pms/rms/bar-rules/${encodeURIComponent(rule.ruleId)}/deactivate`}
                        data-pg-crud-form="true"
                        data-pg-endpoint={`/api/core-pms/rms/bar-rules/${encodeURIComponent(rule.ruleId)}/deactivate`}
                        className="inline"
                      >
                        <button
                          type="submit"
                          className="rounded border border-rose-300 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          Deactivate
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

      {/* 3. BAR Recommendations & Explicit Apply */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              3. BAR Rate Recommendations (Next 30 Days)
            </h3>
            <p className="text-[11px] text-slate-500">
              Review threshold-matched rate changes. Server recomputes all rates on Apply and preserves existing grid restrictions (Min/Max LOS, CTA, CTD, Stop-Sale).
            </p>
          </div>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
            {changedRecommendations.length} changed / {recommendations.length} matched
          </span>
        </div>

        <form
          method="POST"
          action="/api/core-pms/rms/bar-recommendations/apply"
          data-pg-crud-form="true"
          data-pg-endpoint="/api/core-pms/rms/bar-recommendations/apply"
          data-testid="form-apply-bar-recommendations"
        >
          <input type="hidden" name="itemsJson" value={defaultChangedItemsJson} />
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2">Select</th>
                  <th className="px-3 py-2">Stay Date</th>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2">Rate Plan</th>
                  <th className="px-3 py-2 text-right">Forecast Occ %</th>
                  <th className="px-3 py-2 text-right">Current Single / Double</th>
                  <th className="px-3 py-2 text-right">Recommended Single / Double</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white text-slate-800">
                {recommendations.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-3 py-4 text-center text-slate-500">
                      No BAR recommendations matched for the current forecast horizon.
                    </td>
                  </tr>
                ) : (
                  recommendations.map((rec) => {
                    const key = `${rec.stayDate}|${rec.categoryId}|${rec.ratePlanId}`;
                    return (
                      <tr key={key} className="hover:bg-slate-50">
                        <td className="px-3 py-1.5">
                          {rec.changed ? (
                            <input
                              type="checkbox"
                              name={`recItem:${key}`}
                              defaultChecked
                            />
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-3 py-1.5 font-mono">{rec.stayDate}</td>
                        <td className="px-3 py-1.5 font-mono">{rec.categoryCode}</td>
                        <td className="px-3 py-1.5 font-mono">{rec.ratePlanCode}</td>
                        <td className="px-3 py-1.5 text-right font-mono">{rec.forecastOccupancyPct}%</td>
                        <td className="px-3 py-1.5 text-right font-mono text-slate-600">
                          {rec.currentSingleRate ?? '—'} / {rec.currentDoubleRate ?? '—'}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono font-semibold text-slate-900">
                          {rec.recommendedSingleRate} / {rec.recommendedDoubleRate}
                        </td>
                        <td className="px-3 py-1.5">
                          {rec.changed ? (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              CHANGED
                            </span>
                          ) : (
                            <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                              MATCHES GRID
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

          {changedRecommendations.length > 0 && (
            <div className="flex items-center justify-end border-t border-slate-200 bg-slate-50 px-4 py-3">
              <button
                type="submit"
                className="rounded bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Apply selected recommendations
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
