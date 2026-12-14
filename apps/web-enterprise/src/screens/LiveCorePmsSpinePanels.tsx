/**
 * @panoptesh/web-enterprise — Core PMS Spine Live PostgreSQL Panels
 *
 * 1. LiveRmsRateCalendarPanel (PMS-12):
 *    Real date-by-date Single/Double/Extra-Adult rates + Stop-Sale/CTA/CTD/MinLOS
 *    in `public.rms_daily_rate_restriction_grid` driving Look-to-Book & OTA ARI.
 * 2. LiveReservationLifecyclePanel (PMS-02-RES / PMS-02):
 *    Real PostgreSQL `public.reservation_master` lifecycle (Check-In with KBS gate,
 *    Check-Out -> Vacant+Dirty, Cancel, No-Show) + `public.golden_profile` Guest 360.
 * 3. LiveHousekeepingBoardPanel (OPS-01):
 *    Real PostgreSQL `public.physical_unit` Housekeeping & OOO blocking board.
 */

import { h, type FC } from '@panoptesh/ui';
import { ROLE_CATALOGUE } from '@panoptesh/kernel';
import { OPERATIONAL_TICKET_DEPARTMENTS } from '@panoptesh/contracts';
import type { LiveScreenStateSnapshot } from '../live-workbench-hydrator.js';
import { LivePgDomainTable } from './LivePgDomainTable.js';

export const LiveRmsRateCalendarPanel: FC<{ liveState?: LiveScreenStateSnapshot }> = ({ liveState }) => {
  const dailyRates = liveState?.dailyRates ?? [];
  const categories = liveState?.facilityTopology?.categories ?? [];
  const ratePlans = (liveState?.pgTables?.['rms_rate_plan'] ?? []) as Record<string, unknown>[];
  const todayIso =
    liveState?.businessDate ||
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date());
  const todayMs = Date.parse(`${todayIso}T00:00:00.000Z`);
  const plus30Iso = new Date((Number.isFinite(todayMs) ? todayMs : Date.now()) + 30 * 86400000)
    .toISOString()
    .slice(0, 10);

  return (
    <div className="space-y-6 my-4" data-testid="live-rms-rate-calendar-panel">
      {/* 1. Bulk Daily Rate & Restriction Setter */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              1. Daily Rate &amp; Restriction Calendar
            </h3>
            <p className="text-[11px] text-slate-500">
              Look-to-Book reads these active nightly rates and enforces Stop-Sale, CTA, CTD, and Min/Max LOS rules.
            </p>
          </div>
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
            Live · {dailyRates.length} date rows
          </span>
        </div>

        <form
          method="POST"
          action="/api/core-pms/rates/bulk-upsert"
          data-pg-crud-form="true"
          data-pg-endpoint="/api/core-pms/rates/bulk-upsert"
          data-testid="form-bulk-daily-rates"
          className="grid grid-cols-1 gap-2 border-b border-slate-200 bg-slate-50/50 p-3 sm:grid-cols-2 lg:grid-cols-6 text-xs"
        >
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
            <span>Start Date *</span>
            <input type="date" name="startDate" required defaultValue={todayIso} className="rounded border border-slate-300 bg-white px-2 py-1 text-slate-900" />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-700">
            <span>End Date *</span>
            <input type="date" name="endDate" required defaultValue={plus30Iso} className="rounded border border-slate-300 bg-white px-2 py-1 text-slate-900" />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-700">
            <span>Single Rate (TRY) *</span>
            <input type="number" step="0.01" name="singleRate" required placeholder="Single Rate TRY" className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-slate-900" />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-700">
            <span>Double Rate (TRY) *</span>
            <input type="number" step="0.01" name="doubleRate" required placeholder="Double Rate TRY" className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-slate-900" />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-700">
            <span>Extra Adult (TRY)</span>
            <input type="number" step="0.01" name="extraAdultRate" placeholder="Extra Adult TRY" className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-slate-900" />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-700">
            <span>Min LOS</span>
            <input type="number" min="1" max="30" name="minLosNights" defaultValue="1" className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-slate-900" />
          </label>
          <label className="flex items-center gap-1.5 pt-5 font-medium text-rose-700">
            <input type="checkbox" name="stopSell" />
            <span>Stop-Sale</span>
          </label>
          <label className="flex items-center gap-1.5 pt-5 font-medium text-amber-700">
            <input type="checkbox" name="closedToArrival" />
            <span>Closed to Arrival (CTA)</span>
          </label>
          <label className="flex items-center gap-1.5 pt-5 font-medium text-amber-700">
            <input type="checkbox" name="closedToDeparture" />
            <span>Closed to Departure (CTD)</span>
          </label>
          <div className="flex items-end">
            <button type="submit" className="w-full rounded bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800">
              Apply Rates to Range
            </button>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-[11px] uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2">Stay Date</th>
                <th className="px-3 py-2">Rate Plan</th>
                <th className="px-3 py-2">Category</th>
                <th className="px-3 py-2">Single</th>
                <th className="px-3 py-2">Double</th>
                <th className="px-3 py-2">Extra Adult</th>
                <th className="px-3 py-2">Min/Max LOS</th>
                <th className="px-3 py-2">Restrictions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
              {dailyRates.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3 py-4 text-center text-slate-400">
                    0 daily rate rows in <code>public.rms_daily_rate_restriction_grid</code>. Use the bulk form above to publish real rates.
                  </td>
                </tr>
              ) : (
                dailyRates.slice(0, 45).map((r) => (
                  <tr key={`${r.rate_plan_id}-${r.category_id}-${r.stay_date}`} className="hover:bg-slate-50">
                    <td className="px-3 py-1.5 font-bold text-slate-900">{r.stay_date}</td>
                    <td className="px-3 py-1.5 text-slate-800">{r.rate_plan_code}</td>
                    <td className="px-3 py-1.5 text-slate-800">{r.category_code}</td>
                    <td className="px-3 py-1.5 text-slate-800">{r.single_rate} TRY</td>
                    <td className="px-3 py-1.5 font-semibold text-emerald-700">{r.double_rate} TRY</td>
                    <td className="px-3 py-1.5 text-slate-700">{r.extra_adult_rate} TRY</td>
                    <td className="px-3 py-1.5 text-slate-700">{r.min_los_nights}–{r.max_los_nights}n</td>
                    <td className="px-3 py-1.5">
                      {r.stop_sell ? <span className="mr-1 rounded bg-rose-100 px-1.5 py-0.5 text-rose-700 font-bold">STOP-SELL</span> : null}
                      {r.closed_to_arrival_cta ? <span className="mr-1 rounded bg-amber-100 px-1.5 py-0.5 text-amber-800">CTA</span> : null}
                      {r.closed_to_departure_ctd ? <span className="mr-1 rounded bg-amber-100 px-1.5 py-0.5 text-amber-800">CTD</span> : null}
                      {!r.stop_sell && !r.closed_to_arrival_cta && !r.closed_to_departure_ctd ? (
                        <span className="text-emerald-700">OPEN</span>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Rate Plans Master CRUD */}
      <LivePgDomainTable
        tableKey="rms_rate_plan"
        liveState={liveState}
        title="Rate Plans Master"
        submitLabel="Add Rate Plan"
        showSectionLabel={true}
      />
    </div>
  );
};

export const LiveReservationLifecyclePanel: FC<{ liveState?: LiveScreenStateSnapshot }> = ({ liveState }) => {
  const reservations = liveState?.pgReservations ?? [];
  const profiles = liveState?.guestProfiles ?? [];
  const units = liveState?.facilityTopology?.units ?? [];

  return (
    <div className="space-y-6 my-4" data-testid="live-reservation-lifecycle-panel">
      {/* 1. Live PostgreSQL Reservations Lifecycle Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              1. Reservation Master &amp; Lifecycle Console
            </h3>
            <p className="text-[11px] text-slate-500">
              Manage Check-In (KBS TCKN gate → Occupied), Check-Out (→ Vacant Dirty), Cancellation, and No-Show transitions.
            </p>
          </div>
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
            Live · {reservations.length} reservations
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-[11px] uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2">PNR</th>
                <th className="px-3 py-2">Guest (Profile 360)</th>
                <th className="px-3 py-2">Building · Room</th>
                <th className="px-3 py-2">Stay Dates</th>
                <th className="px-3 py-2">Channel</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Lifecycle Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[11px]">
              {reservations.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-4 text-center text-slate-400">
                    No active reservations yet. Create one via Look-to-Book on PMS-01.
                  </td>
                </tr>
              ) : (
                reservations.map((r) => (
                  <tr key={r.reservation_id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono font-bold text-slate-900">{r.pnr_code}</td>
                    <td className="px-3 py-2">
                      <div className="font-semibold text-slate-900">{r.guest_first_name} {r.guest_last_name}</div>
                      <div className="font-mono text-[10px] text-slate-500">
                        {r.guest_citizenship} · {r.guest_tckn_or_passport || 'NO ID'} · {r.guest_phone || '—'}
                      </div>
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-800">
                      {r.block_name ? `${r.block_name} · ` : ''}{r.unit_number || 'UNASSIGNED'}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-800">
                      <div>{r.arrival_date} → {r.departure_date}</div>
                      <div className="text-[10px] text-slate-500">
                        {r.adult_count ?? 2}A/{r.child_count ?? 0}C · {r.board_basis_code || 'BB'} · {r.agreed_total_try || '0.00'} TRY
                      </div>
                      {r.special_requests ? (
                        <div className="text-[10px] text-amber-700 truncate max-w-[200px]" title={r.special_requests}>
                          Note: {r.special_requests}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-600">
                      <div>{r.channel_source_code}</div>
                      <div className="text-[10px] text-slate-400">{r.payment_guarantee_method || 'PAY_AT_HOTEL'}</div>
                    </td>
                    <td className="px-3 py-2 font-mono font-bold text-sky-700">
                      <div>{r.reservation_status}</div>
                      {r.cancellation_reason ? (
                        <div className="text-[10px] font-normal text-rose-600">{r.cancellation_reason}</div>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1">
                        <a
                          href={`/api/core-pms/reservations/${encodeURIComponent(r.reservation_id)}/reg-card`}
                          target="_blank"
                          className="rounded border border-slate-300 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-200"
                        >
                          Reg Card
                        </a>
                        {r.reservation_status === 'CONFIRMED' ? (
                          <form
                            method="POST"
                            action={`/api/core-pms/reservations/${encodeURIComponent(r.reservation_id)}/status`}
                            data-pg-crud-form="true"
                            data-pg-endpoint={`/api/core-pms/reservations/${encodeURIComponent(r.reservation_id)}/status`}
                          >
                            <input type="hidden" name="status" value="CHECKED_IN" />
                            <button type="submit" className="rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-emerald-500">
                              Check-In
                            </button>
                          </form>
                        ) : null}
                        {r.reservation_status === 'CHECKED_IN' ? (
                          <form
                            method="POST"
                            action={`/api/core-pms/reservations/${encodeURIComponent(r.reservation_id)}/status`}
                            data-pg-crud-form="true"
                            data-pg-endpoint={`/api/core-pms/reservations/${encodeURIComponent(r.reservation_id)}/status`}
                          >
                            <input type="hidden" name="status" value="CHECKED_OUT" />
                            <button type="submit" className="rounded bg-sky-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-sky-500">
                              Check-Out
                            </button>
                          </form>
                        ) : null}
                        {r.reservation_status === 'CONFIRMED' ? (
                          <form
                            method="POST"
                            action={`/api/core-pms/reservations/${encodeURIComponent(r.reservation_id)}/status`}
                            data-pg-crud-form="true"
                            data-pg-endpoint={`/api/core-pms/reservations/${encodeURIComponent(r.reservation_id)}/status`}
                          >
                            <input type="hidden" name="status" value="NO_SHOW" />
                            <button type="submit" className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 hover:bg-amber-100">
                              No-Show
                            </button>
                          </form>
                        ) : null}
                        {r.reservation_status === 'CONFIRMED' ? (
                          <form
                            method="POST"
                            action={`/api/core-pms/reservations/${encodeURIComponent(r.reservation_id)}/status`}
                            data-pg-crud-form="true"
                            data-pg-endpoint={`/api/core-pms/reservations/${encodeURIComponent(r.reservation_id)}/status`}
                            className="inline-flex items-center gap-1"
                          >
                            <input type="hidden" name="status" value="CANCELLED" />
                            <label className="inline-flex items-center gap-0.5 text-[10px] text-slate-600 cursor-pointer" title="Cancel without charging cancellation penalty">
                              <input type="checkbox" name="waivePenalty" value="true" className="h-3 w-3" />
                              Waive Fee
                            </label>
                            <button type="submit" className="rounded border border-rose-300 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 hover:bg-rose-100">
                              Cancel
                            </button>
                          </form>
                        ) : null}
                      </div>
                      {(r.reservation_status === 'CONFIRMED' || r.reservation_status === 'CHECKED_IN') ? (
                        <form
                          method="POST"
                          action={
                            r.reservation_status === 'CHECKED_IN'
                              ? `/api/core-pms/reservations/${encodeURIComponent(r.reservation_id)}/move-room`
                              : `/api/core-pms/reservations/${encodeURIComponent(r.reservation_id)}/modify`
                          }
                          data-pg-crud-form="true"
                          data-pg-endpoint={
                            r.reservation_status === 'CHECKED_IN'
                              ? `/api/core-pms/reservations/${encodeURIComponent(r.reservation_id)}/move-room`
                              : `/api/core-pms/reservations/${encodeURIComponent(r.reservation_id)}/modify`
                          }
                          className="mt-1.5 flex flex-wrap justify-end gap-1"
                        >
                          <input type="date" name="arrivalDate" defaultValue={r.arrival_date} className="rounded border border-slate-300 px-1 py-0.5 text-[10px]" />
                          <input type="date" name="departureDate" defaultValue={r.departure_date} className="rounded border border-slate-300 px-1 py-0.5 text-[10px]" />
                          <select
                            name={r.reservation_status === 'CHECKED_IN' ? 'targetUnitId' : 'assignedUnitId'}
                            defaultValue={r.assigned_unit_id ?? ''}
                            className="rounded border border-slate-300 px-1 py-0.5 text-[10px]"
                          >
                            <option value="">Keep Room</option>
                            {units.map((u) => (
                              <option key={u.unit_id} value={u.unit_id}>{u.block_code}·{u.unit_number}</option>
                            ))}
                          </select>
                          <button type="submit" className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-slate-700">
                            {r.reservation_status === 'CHECKED_IN' ? 'Move Room / Dates' : 'Modify / Move'}
                          </button>
                        </form>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Guest Profile 360 Registry (public.golden_profile) */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">2. Guest Profile 360 Registry</h3>
            <p className="text-[11px] text-slate-500">Deduplicated by TCKN / Passport with live stay counts across the resort.</p>
          </div>
          <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800">
            {profiles.length} profiles
          </span>
        </div>

        <form
          method="POST"
          action="/api/core-pms/guests"
          data-pg-crud-form="true"
          data-pg-endpoint="/api/core-pms/guests"
          className="grid grid-cols-1 gap-2 border-b border-slate-200 bg-slate-50/50 p-3 sm:grid-cols-3 lg:grid-cols-6 text-xs"
        >
          <input name="firstName" required placeholder="First Name *" className="rounded border border-slate-300 bg-white px-2 py-1" />
          <input name="lastName" required placeholder="Last Name *" className="rounded border border-slate-300 bg-white px-2 py-1" />
          <input name="citizenshipCountry" defaultValue="TR" maxLength={2} placeholder="Country (TR)" className="rounded border border-slate-300 bg-white px-2 py-1 font-mono" />
          <input name="tcknOrPassport" placeholder="TCKN / Passport" className="rounded border border-slate-300 bg-white px-2 py-1 font-mono" />
          <input name="mobilePhoneE164" placeholder="Phone (+90...)" className="rounded border border-slate-300 bg-white px-2 py-1 font-mono" />
          <button type="submit" className="rounded bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800">
            + Save Guest Profile
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-[11px] uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2">Guest Name</th>
                <th className="px-3 py-2">Country</th>
                <th className="px-3 py-2">TCKN / Passport</th>
                <th className="px-3 py-2">Phone</th>
                <th className="px-3 py-2">Email</th>
                <th className="px-3 py-2">VIP Tier</th>
                <th className="px-3 py-2">Stays</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
              {profiles.slice(0, 40).map((p) => (
                <tr key={p.profile_id} className="hover:bg-slate-50">
                  <td className="px-3 py-1.5 font-sans font-semibold text-slate-900">{p.first_name} {p.last_name}</td>
                  <td className="px-3 py-1.5 text-slate-700">{p.citizenship_country}</td>
                  <td className="px-3 py-1.5 text-slate-800">{p.tckn_or_passport || '—'}</td>
                  <td className="px-3 py-1.5 text-slate-700">{p.mobile_phone_e164 || '—'}</td>
                  <td className="px-3 py-1.5 text-slate-700">{p.email_address || '—'}</td>
                  <td className="px-3 py-1.5 text-amber-700">{p.vip_loyalty_tier}</td>
                  <td className="px-3 py-1.5 font-bold text-emerald-700">{p.stay_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const LiveHousekeepingBoardPanel: FC<{ liveState?: LiveScreenStateSnapshot }> = ({ liveState }) => {
  const units = liveState?.facilityTopology?.units ?? [];
  const hkTasks = liveState?.hkTasks ?? [];

  return (
    <div className="space-y-6 my-4" data-testid="live-housekeeping-board-panel">
      {/* 1. Physical Unit HK & OOO Board */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              1. Live Housekeeping &amp; Out-Of-Order (OOO) Board
            </h3>
            <p className="text-[11px] text-slate-500">
              Marking a room Out of Order immediately blocks it from Look-to-Book availability and channel inventory counts.
            </p>
          </div>
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
            Live · {units.length} units
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-[11px] uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2">Building</th>
                <th className="px-3 py-2">Room / Flat</th>
                <th className="px-3 py-2">Floor</th>
                <th className="px-3 py-2">FO Occupancy</th>
                <th className="px-3 py-2">HK Condition</th>
                <th className="px-3 py-2 text-right">Set Room Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[11px]">
              {units.map((u) => (
                <tr key={u.unit_id} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-semibold text-slate-900">{u.block_name}</td>
                  <td className="px-3 py-2 font-mono font-bold text-sky-700">{u.unit_number}</td>
                  <td className="px-3 py-2 font-mono text-slate-600">{u.floor_number}</td>
                  <td className="px-3 py-2 font-mono text-slate-800">{u.fo_occupancy_status}</td>
                  <td className="px-3 py-2 font-mono font-bold text-slate-900">{u.hk_condition_status}</td>
                  <td className="px-3 py-2 text-right">
                    <div className="inline-flex gap-1">
                      {(['INSPECTED', 'CLEAN', 'DIRTY', 'OUT_OF_ORDER'] as const).map((st) => (
                        <form
                          key={st}
                          method="POST"
                          action="/api/core-pms/housekeeping/unit-status"
                          data-pg-crud-form="true"
                          data-pg-endpoint="/api/core-pms/housekeeping/unit-status"
                        >
                          <input type="hidden" name="unitId" value={u.unit_id} />
                          <input type="hidden" name="hkConditionStatus" value={st} />
                          <button
                            type="submit"
                            className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                              u.hk_condition_status === st
                                ? 'bg-slate-900 text-white'
                                : st === 'OUT_OF_ORDER'
                                  ? 'border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {st === 'OUT_OF_ORDER' ? 'OOO' : st}
                          </button>
                        </form>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Live HK Cleaning Task Queue (public.hk_room_cleaning_task) */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">2. Housekeeping Task Queue</h3>
            <p className="text-[11px] text-slate-500">Advancing a task to Clean or Inspected updates unit availability automatically.</p>
          </div>
          <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800">{hkTasks.length} tasks</span>
        </div>
        <form
          method="POST"
          action="/api/core-pms/hk/tasks"
          data-pg-crud-form="true"
          data-pg-endpoint="/api/core-pms/hk/tasks"
          className="grid grid-cols-1 gap-2 border-b border-slate-200 bg-slate-50/50 p-3 sm:grid-cols-4 text-xs"
        >
          <select name="unitId" required className="rounded border border-slate-300 bg-white px-2 py-1">
            <option value="">Select Room / Flat...</option>
            {units.map((u) => (
              <option key={u.unit_id} value={u.unit_id}>{u.block_name} · {u.unit_number} ({u.hk_condition_status})</option>
            ))}
          </select>
          <select name="taskType" defaultValue="DEPARTURE_CLEAN" className="rounded border border-slate-300 bg-white px-2 py-1">
            <option value="DEPARTURE_CLEAN">DEPARTURE_CLEAN</option>
            <option value="STAYOVER_CLEAN">STAYOVER_CLEAN</option>
            <option value="DEEP_CLEAN">DEEP_CLEAN</option>
            <option value="POST_REPAIR_CLEAN">POST_REPAIR_CLEAN</option>
          </select>
          <input type="number" step="0.25" name="effortCredits" defaultValue="1.00" className="rounded border border-slate-300 bg-white px-2 py-1 font-mono" />
          <button type="submit" className="rounded bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800">+ Queue HK Task</button>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-[11px] uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2">Building · Room</th>
                <th className="px-3 py-2">Task Type</th>
                <th className="px-3 py-2">Credits</th>
                <th className="px-3 py-2">Status / Discrepancy</th>
                <th className="px-3 py-2 text-right">Supervisor &amp; Stage Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[11px]">
              {hkTasks.length === 0 ? (
                <tr><td colSpan={5} className="px-3 py-4 text-center text-slate-400">No housekeeping tasks queued yet.</td></tr>
              ) : (
                hkTasks.slice(0, 30).map((t) => {
                  const disc = (t as unknown as { sleep_skip_discrepancy?: string }).sleep_skip_discrepancy;
                  return (
                    <tr key={t.hk_task_id} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-mono font-bold text-slate-900">{t.block_name} · {t.unit_number}</td>
                      <td className="px-3 py-2 font-mono text-slate-700">{t.task_type}</td>
                      <td className="px-3 py-2 font-mono text-slate-700">{t.effort_credits}</td>
                      <td className="px-3 py-2">
                        <div className="font-mono font-bold text-sky-700">{t.task_status}</div>
                        {disc && disc !== 'NONE' ? (
                          <span className="inline-block mt-0.5 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800">
                            {disc}
                          </span>
                        ) : null}
                        {t.inspection_failed_reason ? (
                          <div className="text-[10px] text-amber-700">Re-clean: {t.inspection_failed_reason}</div>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1">
                          {(['IN_PROGRESS', 'CLEAN_UNINSPECTED', 'INSPECTED'] as const).map((st) => (
                            <form
                              key={st}
                              method="POST"
                              action={`/api/core-pms/hk/tasks/${encodeURIComponent(t.hk_task_id)}/advance`}
                              data-pg-crud-form="true"
                              data-pg-endpoint={`/api/core-pms/hk/tasks/${encodeURIComponent(t.hk_task_id)}/advance`}
                            >
                              <input type="hidden" name="nextStatus" value={st} />
                              <button type="submit" className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100">
                                {st === 'CLEAN_UNINSPECTED' ? 'CLEAN (REQ INSP)' : st}
                              </button>
                            </form>
                          ))}
                          <form
                            method="POST"
                            action={`/api/core-pms/hk/tasks/${encodeURIComponent(t.hk_task_id)}/fail-inspection`}
                            data-pg-crud-form="true"
                            data-pg-endpoint={`/api/core-pms/hk/tasks/${encodeURIComponent(t.hk_task_id)}/fail-inspection`}
                          >
                            <input type="hidden" name="failedReason" value="Supervisor quality check failed — re-clean required" />
                            <button type="submit" className="rounded border border-rose-300 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 hover:bg-rose-100">
                              ✕ Fail → Re-Clean
                            </button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. FO vs. HK Room Discrepancy & DND Reconciliation (SLEEP_OUT / SKIP / DND) */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden" data-testid="ops-01-discrepancy-panel">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-amber-50/70 px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">3. DND &amp; FO-vs-HK Discrepancy Reconciliation (SLEEP_OUT / SKIP)</h3>
            <p className="text-[11px] text-slate-600">
              Flagging SLEEP_OUT or SKIP compares maid physical occupancy against live reservation_master (CHECKED_IN) and opens a Dept 05 Front Office alert ticket.
            </p>
          </div>
        </div>
        <form
          method="POST"
          action="/api/core-pms/hk/discrepancies"
          data-pg-crud-form="true"
          data-pg-endpoint="/api/core-pms/hk/discrepancies"
          className="grid grid-cols-1 gap-2 border-b border-slate-200 bg-slate-50/50 p-3 sm:grid-cols-4 text-xs"
        >
          <select name="unitId" required className="rounded border border-slate-300 bg-white px-2 py-1">
            <option value="">Select Room...</option>
            {units.map((u) => (
              <option key={u.unit_id} value={u.unit_id}>{u.block_name} · {u.unit_number} (FO: {u.fo_occupancy_status})</option>
            ))}
          </select>
          <select name="discrepancyType" defaultValue="SLEEP_OUT" className="rounded border border-slate-300 bg-white px-2 py-1">
            <option value="DND">DND (Do Not Disturb)</option>
            <option value="SLEEP_OUT">SLEEP_OUT (FO Occupied, No Luggage)</option>
            <option value="SKIP">SKIP (FO Vacant, Luggage Present)</option>
          </select>
          <input name="notes" placeholder="Discrepancy notes..." className="rounded border border-slate-300 bg-white px-2 py-1" />
          <button type="submit" className="rounded bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-600">
            Flag Discrepancy
          </button>
        </form>
      </div>
    </div>
  );
};

export const LiveCmmsWorkOrderPanel: FC<{ liveState?: LiveScreenStateSnapshot }> = ({ liveState }) => {
  const units = liveState?.facilityTopology?.units ?? [];
  const workOrders = liveState?.cmmsWorkOrders ?? [];

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden my-4" data-testid="live-cmms-work-order-panel">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">CMMS Engineering Work Orders &amp; Out-of-Order Interlock</h3>
          <p className="text-[11px] text-slate-500">
            Opening an Out-of-Order work order locks the room from sale; completing it spawns a post-repair Housekeeping task.
          </p>
        </div>
        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">{workOrders.length} work orders</span>
      </div>
      <form
        method="POST"
        action="/api/core-pms/cmms/work-orders"
        data-pg-crud-form="true"
        data-pg-endpoint="/api/core-pms/cmms/work-orders"
        className="grid grid-cols-1 gap-2 border-b border-slate-200 bg-slate-50/50 p-3 sm:grid-cols-4 text-xs"
      >
        <select name="unitId" required className="rounded border border-slate-300 bg-white px-2 py-1">
          <option value="">Select Room / Flat...</option>
          {units.map((u) => (
            <option key={u.unit_id} value={u.unit_id}>{u.block_name} · {u.unit_number}</option>
          ))}
        </select>
        <input name="assetQrCode" placeholder="Asset Code (e.g. HVAC-VALVE)" className="rounded border border-slate-300 bg-white px-2 py-1 font-mono" />
        <input name="issueDescription" placeholder="Issue description (e.g. Shower leak)" className="rounded border border-slate-300 bg-white px-2 py-1" />
        <select name="woPriority" defaultValue="HIGH" className="rounded border border-slate-300 bg-white px-2 py-1">
          <option value="EMERGENCY">EMERGENCY</option>
          <option value="HIGH">HIGH</option>
          <option value="NORMAL">NORMAL</option>
        </select>
        <select name="holdClassification" defaultValue="OOO" aria-label="Hold Classification" className="rounded border border-slate-300 bg-white px-2 py-1">
          <option value="OOO">OOO (Block Inventory)</option>
          <option value="OOS">OOS (Minor Hold)</option>
          <option value="NONE">NONE</option>
        </select>
        <input
          type="date"
          name="oooStartDate"
          aria-label="OOO Start Date"
          title="OOO Start Date"
          data-testid="cmms-ooo-start-date"
          className="rounded border border-slate-300 bg-white px-2 py-1 font-mono"
        />
        <input
          type="date"
          name="oooEndDate"
          aria-label="OOO End Date"
          title="OOO End Date"
          data-testid="cmms-ooo-end-date"
          className="rounded border border-slate-300 bg-white px-2 py-1 font-mono"
        />
        <button type="submit" className="rounded bg-rose-700 px-3 py-1.5 font-semibold text-white hover:bg-rose-600">+ Open Work Order</button>
      </form>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-100 text-[11px] uppercase text-slate-600">
            <tr>
              <th className="px-3 py-2">Room / Flat</th>
              <th className="px-3 py-2">Asset / Issue</th>
              <th className="px-3 py-2">Priority</th>
              <th className="px-3 py-2">Hold</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-[11px]">
            {workOrders.length === 0 ? (
              <tr><td colSpan={6} className="px-3 py-4 text-center text-slate-400">No active engineering work orders.</td></tr>
            ) : (
              workOrders.slice(0, 30).map((w) => (
                <tr key={w.wo_id} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono font-bold text-slate-900">{w.block_name ? `${w.block_name} · ` : ''}{w.unit_number || 'CAMPUS'}</td>
                  <td className="px-3 py-2 text-slate-700">
                    <div className="font-mono font-semibold">{w.asset_qr_code || '—'}</div>
                    {w.issue_description ? <div className="text-[10px] text-slate-500">{w.issue_description}</div> : null}
                    {w.resolution_notes ? <div className="text-[10px] text-emerald-700">Resolved: {w.resolution_notes}</div> : null}
                  </td>
                  <td className="px-3 py-2 font-mono text-amber-700">{w.wo_priority}</td>
                  <td className="px-3 py-2 font-mono font-bold text-rose-700">
                    <div>{w.hold_classification}</div>
                    {(w.ooo_start_date || w.ooo_end_date) ? (
                      <div className="text-[10px] font-normal text-slate-600">
                        {w.ooo_start_date ?? '—'} → {w.ooo_end_date ?? '—'}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-3 py-2 font-mono text-sky-700">{w.wo_status}</td>
                  <td className="px-3 py-2 text-right">
                    {w.wo_status !== 'VERIFIED' ? (
                      <div className="inline-flex flex-wrap justify-end gap-1">
                        {w.wo_status === 'OPEN' && (
                          <form
                            method="POST"
                            action={`/api/core-pms/cmms/work-orders/${encodeURIComponent(w.wo_id)}/transition`}
                            data-pg-crud-form="true"
                            data-pg-endpoint={`/api/core-pms/cmms/work-orders/${encodeURIComponent(w.wo_id)}/transition`}
                          >
                            <input type="hidden" name="nextStatus" value="ASSIGNED" />
                            <button type="submit" className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100">
                              Assign
                            </button>
                          </form>
                        )}
                        {(w.wo_status === 'OPEN' || w.wo_status === 'ASSIGNED') && (
                          <form
                            method="POST"
                            action={`/api/core-pms/cmms/work-orders/${encodeURIComponent(w.wo_id)}/transition`}
                            data-pg-crud-form="true"
                            data-pg-endpoint={`/api/core-pms/cmms/work-orders/${encodeURIComponent(w.wo_id)}/transition`}
                          >
                            <input type="hidden" name="nextStatus" value="IN_PROGRESS" />
                            <button type="submit" className="rounded border border-sky-300 bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700 hover:bg-sky-100">
                              Start Work
                            </button>
                          </form>
                        )}
                        {w.wo_status !== 'RESOLVED' && w.wo_status !== 'COMPLETED' && (
                          <form
                            method="POST"
                            action={`/api/core-pms/cmms/work-orders/${encodeURIComponent(w.wo_id)}/transition`}
                            data-pg-crud-form="true"
                            data-pg-endpoint={`/api/core-pms/cmms/work-orders/${encodeURIComponent(w.wo_id)}/transition`}
                          >
                            <input type="hidden" name="nextStatus" value="RESOLVED" />
                            <button type="submit" className="rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-emerald-500">
                              Resolve &amp; Release
                            </button>
                          </form>
                        )}
                        {(w.wo_status === 'RESOLVED' || w.wo_status === 'COMPLETED') && (
                          <form
                            method="POST"
                            action={`/api/core-pms/cmms/work-orders/${encodeURIComponent(w.wo_id)}/transition`}
                            data-pg-crud-form="true"
                            data-pg-endpoint={`/api/core-pms/cmms/work-orders/${encodeURIComponent(w.wo_id)}/transition`}
                          >
                            <input type="hidden" name="nextStatus" value="VERIFIED" />
                            <button type="submit" className="rounded bg-indigo-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-indigo-500">
                              Verify Closed
                            </button>
                          </form>
                        )}
                      </div>
                    ) : (
                      <span className="text-emerald-700 font-semibold">Verified</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const LiveFolioBillingPanel: FC<{ liveState?: LiveScreenStateSnapshot }> = ({ liveState }) => {
  const reservations = liveState?.pgReservations ?? [];
  const summaries = liveState?.folioSummaries ?? [];
  const entries = liveState?.folioEntries ?? [];
  const folioPage = liveState?.folioEntryPagination;

  return (
    <div
      className="space-y-4 my-4 p-4 rounded-xl"
      style="background:var(--surface-1);border:1px solid var(--border-hairline);"
      data-testid="live-folio-billing-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold" style="color:var(--text-primary);">Folio Ledger, Charges &amp; Payment Settlement</h3>
          <p className="text-[11px]" style="color:var(--text-secondary);">
            Append-only guest ledger with automated 10% VAT + 2% Accommodation Tax split and Zero-Balance Checkout verification.
          </p>
        </div>
        <span className="neon-badge neon-badge--ok font-mono" data-testid="folio-pagination-badge">
          {summaries.length} Windows · {entries.length}
          {folioPage ? ` / ${folioPage.totalCount} Lines (p.${folioPage.page}/${folioPage.totalPages})` : ' Ledger Lines'}
        </span>
      </div>

      {/* On-Demand Post Charge & Record Payment Forms (Collapsed by default so Folio Ledger is visible first) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
        <details className="neon-form-disclosure" style="margin:0;">
          <summary>
            <span style="color:var(--accent-primary);font-weight:600;">+ Post Charge</span>
            <span style="font-size:11.5px;color:var(--text-muted);">Debit with automatic tax split</span>
          </summary>
          <div className="neon-form-disclosure-body">
            <form
              method="POST"
              action="/api/core-pms/folio/charge"
              data-pg-crud-form="true"
              data-pg-endpoint="/api/core-pms/folio/charge"
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              <div className="neon-field">
                <label>Reservation *</label>
                <select name="reservationId" required>
                  <option value="">Select Reservation...</option>
                  {reservations.map((r) => (
                    <option key={r.reservation_id} value={r.reservation_id}>
                      {r.pnr_code} · {r.guest_first_name} {r.guest_last_name} ({r.unit_number || '—'})
                    </option>
                  ))}
                </select>
              </div>
              <div className="neon-field">
                <label>Charge Category *</label>
                <select name="trxCode" defaultValue="ROOM_CHARGE">
                  <option value="ROOM_CHARGE">Accommodation (10% VAT + 2% Tax)</option>
                  <option value="FNB_RESTAURANT">Restaurant &amp; Bar (10% VAT)</option>
                  <option value="THERMAL_SPA">Thermal Spa (10% VAT)</option>
                  <option value="MINIBAR">Minibar (10% VAT)</option>
                </select>
              </div>
              <div className="neon-field">
                <label>Folio Window</label>
                <select name="windowNumber" defaultValue="" aria-label="Target Folio Window" data-testid="post-charge-window-select">
                  <option value="">Auto-Route (W1-W8 Rules)</option>
                  <option value="1">W1 — Primary Guest</option>
                  <option value="2">W2 — Extras / F&amp;B</option>
                  <option value="3">W3 — Spa / Wellness</option>
                  <option value="4">W4 — Minibar / Retail</option>
                  <option value="5">W5 — Deposit / Advance</option>
                  <option value="6">W6 — Group Master</option>
                  <option value="7">W7 — Corporate Account</option>
                  <option value="8">W8 — Agency / City Ledger</option>
                </select>
              </div>
              <div className="neon-field">
                <label>Amount (TRY) *</label>
                <input type="number" step="0.01" min="0.01" name="grossAmountTry" required placeholder="0.00" className="font-mono" />
              </div>
              <div className="neon-field">
                <label>Description</label>
                <input name="description" placeholder="e.g. Lobby Bar Dinner" />
              </div>
              <div className="neon-field">
                <label>Reference #</label>
                <input name="referenceNo" placeholder="Receipt or check number" className="font-mono" />
              </div>
              <div style="display:flex;align-items:flex-end;">
                <button type="submit" className="btn btn-primary w-full" style="min-height:36px;">
                  Post Charge
                </button>
              </div>
            </form>
          </div>
        </details>

        <details className="neon-form-disclosure" style="margin:0;">
          <summary>
            <span style="color:var(--status-ok-text);font-weight:600;">+ Record Payment</span>
            <span style="font-size:11.5px;color:var(--text-muted);">Credit settlement</span>
          </summary>
          <div className="neon-form-disclosure-body">
            <form
              method="POST"
              action="/api/core-pms/folio/payment"
              data-pg-crud-form="true"
              data-pg-endpoint="/api/core-pms/folio/payment"
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              <div className="neon-field">
                <label>Reservation *</label>
                <select name="reservationId" required>
                  <option value="">Select Reservation...</option>
                  {reservations.map((r) => (
                    <option key={r.reservation_id} value={r.reservation_id}>
                      {r.pnr_code} · {r.guest_first_name} {r.guest_last_name} ({r.unit_number || '—'})
                    </option>
                  ))}
                </select>
              </div>
              <div className="neon-field">
                <label>Folio Window (W1–W8) *</label>
                <select
                  name="windowNumber"
                  defaultValue={String(summaries[0]?.window_number ?? 1)}
                  data-testid="payment-window-select"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((wNo) => (
                    <option key={wNo} value={String(wNo)}>
                      Window {wNo} (W{wNo})
                    </option>
                  ))}
                </select>
              </div>
              <div className="neon-field">
                <label>Payment Method *</label>
                <select name="tenderCode" defaultValue="CREDIT_CARD">
                  <option value="CREDIT_CARD">Credit Card</option>
                  <option value="CASH_TRY">Cash (TRY)</option>
                  <option value="BANK_EFT">Bank Transfer (EFT)</option>
                  <option value="CITY_LEDGER">City Ledger</option>
                </select>
              </div>
              <div className="neon-field">
                <label>Amount (TRY) *</label>
                <input type="number" step="0.01" min="0.01" name="amountTry" required placeholder="0.00" className="font-mono" />
              </div>
              <div className="neon-field">
                <label>Slip / Bank Ref #</label>
                <input name="referenceNo" placeholder="Reference number" className="font-mono" />
              </div>
              <div className="neon-field">
                <label>Notes</label>
                <input name="description" placeholder="Payment notes" />
              </div>
              <div style="display:flex;align-items:flex-end;">
                <button type="submit" className="btn btn-primary w-full" style="min-height:36px;">
                  Record Payment
                </button>
              </div>
            </form>
          </div>
        </details>
      </div>

      {/* Live Folio Balances Table */}
      <div className="neon-responsive-table-wrap" style="background:var(--surface-1);border:1px solid var(--border-hairline);border-radius:var(--radius-md);">
        <table className="neon-table">
          <thead>
            <tr>
              <th>PNR</th>
              <th>Guest</th>
              <th>Room</th>
              <th className="num-col">Debits</th>
              <th className="num-col">Credits</th>
              <th className="num-col">Open Balance</th>
              <th style="text-align:right;">Statement</th>
            </tr>
          </thead>
          <tbody>
            {summaries.length === 0 ? (
              <tr><td colSpan={7} style="padding:20px;text-align:center;color:var(--text-muted);">No open folio accounts.</td></tr>
            ) : (
              summaries.slice(0, 20).map((s) => (
                <tr key={s.folio_window_id}>
                  <td className="px-3 py-1.5 font-mono font-bold" style="color:var(--accent-cypress);">{s.pnr_code} <span style="color:var(--text-muted);">W{s.window_number}</span></td>
                  <td className="px-3 py-1.5" style="color:var(--text-primary);">{s.guest_name}</td>
                  <td className="px-3 py-1.5 font-mono">{s.unit_number || '—'}</td>
                  <td className="px-3 py-1.5 font-mono" style="color:var(--accent-bronze);">{s.total_debits_try} TRY</td>
                  <td className="px-3 py-1.5 font-mono" style="color:var(--status-ok-text);">{s.total_credits_try} TRY</td>
                  <td className="px-3 py-1.5 font-mono font-bold" style={`color:${Number(s.balance_try) > 0 ? 'var(--status-alert-text)' : 'var(--status-ok-text)'};`}>
                    {s.balance_try} TRY
                  </td>
                  <td className="px-3 py-1.5 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1">
                      <a
                        href={`/api/core-pms/folio/${encodeURIComponent(s.reservation_id)}/statement`}
                        target="_blank"
                        className="neon-row-btn"
                        style="text-decoration:none;"
                      >
                        Print Statement
                      </a>
                      <form
                        method="POST"
                        action={`/api/core-pms/folio/${encodeURIComponent(s.reservation_id)}/issue-invoice`}
                        data-pg-crud-form="true"
                        data-pg-endpoint={`/api/core-pms/folio/${encodeURIComponent(s.reservation_id)}/issue-invoice`}
                      >
                        <input type="hidden" name="documentType" value="E_ARSIV" />
                        <button type="submit" className="neon-row-btn neon-row-btn--accent">
                          Issue E-Arşiv
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Itemized Guest Ledger Lines */}
      <div className="neon-responsive-table-wrap" style="background:var(--surface-1);border:1px solid var(--border-hairline);border-radius:var(--radius-md);">
        <div className="px-3 py-2 text-xs font-semibold" style="background:var(--surface-2);border-bottom:1px solid var(--border-hairline);color:var(--text-primary);">
          Itemized Guest Folio Ledger Lines (Void / Reverse &amp; Window Split)
        </div>
        <table className="neon-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>PNR · Room</th>
              <th>Trx Code</th>
              <th>Net / Taxes</th>
              <th>Debit</th>
              <th>Credit</th>
              <th style="text-align:right;">Accounting Actions</th>
            </tr>
          </thead>
          <tbody className="font-mono text-[11px]">
            {entries.filter((e) => String(e.logo_gl_account_code || '').startsWith('120.01.')).slice(0, 30).map((e) => (
              <tr key={e.entry_id}>
                <td style="color:var(--text-muted);">{e.business_date}</td>
                <td style="color:var(--accent-cypress);font-weight:600;">{e.pnr_code || '—'} · {e.unit_number || '—'}</td>
                <td style="color:var(--text-primary);font-weight:600;">
                  <div>{e.trx_code}</div>
                  {e.description ? <div className="font-sans text-[10px] font-normal" style="color:var(--text-secondary);">{e.description}</div> : null}
                  {e.reference_no ? <div className="text-[10px] font-normal" style="color:var(--text-muted);">Ref: {e.reference_no}</div> : null}
                </td>
                <td style="color:var(--text-secondary);">Net {e.net_amount_try} · KDV {e.kdv_amount_try} · Konak {e.konaklama_tax_amt_try}</td>
                <td style="color:var(--accent-bronze);">{e.debit_amount_try}</td>
                <td style="color:var(--status-ok-text);">{e.credit_amount_try}</td>
                <td style="text-align:right;">
                  {Number(e.debit_amount_try) > 0 && !e.trx_code.startsWith('VOID_') ? (
                    <div className="inline-flex flex-wrap items-center justify-end gap-1">
                      <form
                        method="POST"
                        action={`/api/core-pms/folio/entries/${encodeURIComponent(e.entry_id)}/reverse`}
                        data-pg-crud-form="true"
                        data-pg-endpoint={`/api/core-pms/folio/entries/${encodeURIComponent(e.entry_id)}/reverse`}
                        className="inline-flex items-center gap-1"
                        data-testid={`inline-void-form-${e.entry_id}`}
                      >
                        <input
                          type="text"
                          name="supervisorActorId"
                          placeholder="Sup ID"
                          aria-label="Supervisor Actor ID"
                          className="w-20 rounded px-1.5 py-0.5 text-[10px]"
                          style="background:var(--surface-1);border:1px solid var(--border-hairline);color:var(--text-primary);"
                        />
                        <input
                          type="password"
                          name="supervisorPin"
                          required
                          placeholder="Sup PIN"
                          aria-label="Supervisor PIN"
                          className="w-16 rounded px-1.5 py-0.5 text-[10px]"
                          style="background:var(--surface-1);border:1px solid var(--border-hairline);color:var(--text-primary);"
                        />
                        <input
                          type="text"
                          name="reasonCode"
                          placeholder="Reason"
                          aria-label="Void Reason"
                          className="w-20 rounded px-1.5 py-0.5 text-[10px]"
                          style="background:var(--surface-1);border:1px solid var(--border-hairline);color:var(--text-primary);"
                        />
                        <button type="submit" className="neon-row-btn" style="color:var(--status-alert-text);border-color:var(--status-alert-text);">
                          Void / Reverse
                        </button>
                      </form>
                      <form
                        method="POST"
                        action={`/api/core-pms/folio/entries/${encodeURIComponent(e.entry_id)}/transfer`}
                        data-pg-crud-form="true"
                        data-pg-endpoint={`/api/core-pms/folio/entries/${encodeURIComponent(e.entry_id)}/transfer`}
                        className="inline-flex items-center gap-1"
                      >
                        <select
                          name="targetWindowNumber"
                          defaultValue="2"
                          aria-label="Target Folio Window"
                          className="rounded px-1.5 py-0.5 text-[10px]"
                          style="background:var(--surface-1);border:1px solid var(--border-hairline);color:var(--text-primary);"
                        >
                          {[1, 2, 3, 4, 5, 6, 7, 8].map((wNo) => (
                            <option key={wNo} value={String(wNo)}>
                              Window {wNo}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          name="splitAmountTry"
                          step="0.01"
                          min="0.01"
                          placeholder="Partial TRY"
                          aria-label="Partial Split Amount (TRY)"
                          data-testid="inline-folio-split-amount-input"
                          className="w-20 rounded px-1.5 py-0.5 text-[10px]"
                          style="background:var(--surface-1);border:1px solid var(--border-hairline);color:var(--text-primary);"
                        />
                        <button type="submit" className="neon-row-btn">
                          Move
                        </button>
                      </form>
                    </div>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const LiveNightAuditPanel: FC<{ liveState?: LiveScreenStateSnapshot }> = ({ liveState }) => {
  const na = liveState?.nightAuditState ?? { currentBusinessDate: liveState?.businessDate || '', runs: [] };
  const pre = liveState?.nightAuditPreCheck;

  return (
    <div
      className="space-y-4 my-4 p-4 rounded-xl"
      style="background:var(--surface-1);border:1px solid var(--border-hairline);"
      data-testid="live-night-audit-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold" style="color:var(--text-primary);">Night Audit &amp; Pre-Audit Readiness Gate</h3>
          <p className="text-[11px]" style="color:var(--text-secondary);">
            Current Business Date: <strong className="font-mono" style="color:var(--text-primary);">{na.currentBusinessDate}</strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <form
            method="POST"
            action="/api/core-pms/night-audit/set-business-date"
            data-pg-crud-form="true"
            data-pg-endpoint="/api/core-pms/night-audit/set-business-date"
            className="flex items-center gap-1.5 text-xs"
          >
            <input
              type="date"
              name="businessDate"
              defaultValue={na.currentBusinessDate}
              required
              className="rounded px-2 py-1"
              style="background:var(--surface-2);border:1px solid var(--border-hairline);color:var(--text-primary);"
            />
            <button type="submit" className="neon-row-btn">
              Set Date
            </button>
          </form>
          <form
            method="POST"
            action="/api/core-pms/night-audit/rollover"
            data-pg-crud-form="true"
            data-pg-endpoint="/api/core-pms/night-audit/rollover"
            className="flex items-center gap-2 text-xs"
          >
            <label className="flex items-center gap-1" style="color:var(--text-secondary);">
              <input type="checkbox" name="forceRollover" />
              <span>Force</span>
            </label>
            <button type="submit" className="btn btn-primary rounded font-semibold px-4 py-1.5" style="color:#FFFFFF;">
              Execute Rollover ({na.currentBusinessDate})
            </button>
          </form>
        </div>
      </div>

      {/* Pre-Audit Blocking Checklist (All 6 Operational Night Audit Gates) */}
      {pre ? (
        <div className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs" data-testid="night-audit-precheck-grid">
            <div
              className="p-3 rounded"
              data-testid="na-precheck-due-ins"
              style={`background:${pre.unresolvedDueIns.length === 0 ? 'var(--status-ready-bg)' : 'var(--status-alert-bg)'};border:1px solid var(--border-hairline);color:${pre.unresolvedDueIns.length === 0 ? 'var(--status-ready-text)' : 'var(--status-alert-text)'};`}
            >
              <div className="font-semibold">1. Unresolved Due-Ins</div>
              <div className="text-lg font-mono font-bold">{pre.unresolvedDueIns.length}</div>
            </div>
            <div
              className="p-3 rounded"
              data-testid="na-precheck-due-outs"
              style={`background:${pre.unresolvedDueOuts.length === 0 ? 'var(--status-ready-bg)' : 'var(--status-alert-bg)'};border:1px solid var(--border-hairline);color:${pre.unresolvedDueOuts.length === 0 ? 'var(--status-ready-text)' : 'var(--status-alert-text)'};`}
            >
              <div className="font-semibold">2. Unresolved Due-Outs</div>
              <div className="text-lg font-mono font-bold">{pre.unresolvedDueOuts.length}</div>
            </div>
            <div
              className="p-3 rounded"
              data-testid="na-precheck-unposted-room-charges"
              style={`background:${pre.inHouseMissingRates.length === 0 ? 'var(--status-ready-bg)' : 'var(--status-warm-bg)'};border:1px solid var(--border-hairline);color:${pre.inHouseMissingRates.length === 0 ? 'var(--status-ready-text)' : 'var(--status-warm-text)'};`}
            >
              <div className="font-semibold">3. Unposted Room Charges / Missing Rates</div>
              <div className="text-lg font-mono font-bold">{pre.inHouseMissingRates.length}</div>
            </div>
            <div
              className="p-3 rounded"
              data-testid="na-precheck-open-cashier-shifts"
              style={`background:${(pre.openCashierShiftsCount ?? 0) === 0 ? 'var(--status-ready-bg)' : 'var(--status-alert-bg)'};border:1px solid var(--border-hairline);color:${(pre.openCashierShiftsCount ?? 0) === 0 ? 'var(--status-ready-text)' : 'var(--status-alert-text)'};`}
            >
              <div className="font-semibold">4. Open Cashier Shifts</div>
              <div className="text-lg font-mono font-bold">{pre.openCashierShiftsCount ?? 0}</div>
            </div>
            <div
              className="p-3 rounded"
              data-testid="na-precheck-unbatched-eftpos"
              style={`background:${(pre.unbatchedEftPosCount ?? 0) === 0 ? 'var(--status-ready-bg)' : 'var(--status-alert-bg)'};border:1px solid var(--border-hairline);color:${(pre.unbatchedEftPosCount ?? 0) === 0 ? 'var(--status-ready-text)' : 'var(--status-alert-text)'};`}
            >
              <div className="font-semibold">5. Unbatched EFT-POS Batches</div>
              <div className="text-lg font-mono font-bold">{pre.unbatchedEftPosCount ?? 0}</div>
            </div>
            <div
              className="p-3 rounded"
              data-testid="na-precheck-hk-discrepancies"
              style={`background:${(pre.unresolvedHkDiscrepanciesCount ?? 0) === 0 ? 'var(--status-ready-bg)' : 'var(--status-alert-bg)'};border:1px solid var(--border-hairline);color:${(pre.unresolvedHkDiscrepanciesCount ?? 0) === 0 ? 'var(--status-ready-text)' : 'var(--status-alert-text)'};`}
            >
              <div className="font-semibold">6. Unresolved HK Discrepancies</div>
              <div className="text-lg font-mono font-bold">{pre.unresolvedHkDiscrepanciesCount ?? 0}</div>
            </div>
          </div>
          {pre.blockers && pre.blockers.length > 0 ? (
            <div
              className="p-2.5 rounded text-[11px] space-y-1"
              data-testid="night-audit-blockers-summary"
              style="background:var(--status-alert-bg);border:1px solid var(--border-hairline);color:var(--status-alert-text);"
            >
              <div className="font-semibold">Active Rollover Blockers ({pre.blockers.length}):</div>
              <ul className="list-disc pl-4 space-y-0.5">
                {pre.blockers.map((b) => (
                  <li key={b.code}>{b.message}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="neon-responsive-table-wrap" style="background:var(--surface-1);border:1px solid var(--border-hairline);border-radius:var(--radius-md);">
        <table className="neon-table">
          <thead>
            <tr>
              <th>Closed Date</th>
              <th>Guest Ledger Balance</th>
              <th>City Ledger</th>
              <th>Deposit Ledger</th>
              <th>Cutoff Timestamp</th>
            </tr>
          </thead>
          <tbody className="font-mono text-[11px]">
            {na.runs.length === 0 ? (
              <tr><td colSpan={5} style="padding:16px;text-align:center;color:var(--text-muted);">No Night Audit runs completed yet.</td></tr>
            ) : (
              na.runs.slice(0, 15).map((r) => (
                <tr key={r.audit_run_id}>
                  <td className="font-bold" style="color:var(--accent-bronze);">{r.business_date_closed}</td>
                  <td style="color:var(--status-ok-text);">{r.guest_ledger_balance} TRY</td>
                  <td>{r.city_ledger_balance} TRY</td>
                  <td>{r.deposit_ledger_balance} TRY</td>
                  <td style="color:var(--text-muted);">{r.cutoff_partition_ts.slice(0, 19)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const LiveExpressCheckInPanel: FC<{ liveState?: LiveScreenStateSnapshot }> = ({ liveState }) => {
  const reservations = liveState?.pgReservations ?? [];
  const occupants = liveState?.stayOccupants ?? [];
  const activeArrivals = reservations.filter((r) => r.reservation_status === 'CONFIRMED' || r.reservation_status === 'CHECKED_IN');

  return (
    <div
      className="space-y-4 my-4 p-4 rounded-xl"
      style="background:var(--surface-1);border:1px solid var(--border-hairline);"
      data-testid="live-express-checkin-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold" style="color:var(--text-primary);">Express Check-In &amp; Companion / Sharer Occupants</h3>
          <p className="text-[11px]" style="color:var(--text-secondary);">
            Live arrivals and in-house stays with registered accompanying guests for KBS identity verification.
          </p>
        </div>
        <span className="neon-badge neon-badge--muted font-mono">
          {activeArrivals.length} Arrivals/In-House · {occupants.length} Registered Occupants
        </span>
      </div>

      {/* Per-Arrival Companion / Sharer Forms */}
      {activeArrivals.length > 0 ? (
        <div className="space-y-2">
          {activeArrivals.slice(0, 15).map((r) => (
            <form
              key={r.reservation_id}
              method="POST"
              action={`/api/core-pms/reservations/${encodeURIComponent(r.reservation_id)}/occupants`}
              data-pg-crud-form="true"
              data-pg-endpoint={`/api/core-pms/reservations/${encodeURIComponent(r.reservation_id)}/occupants`}
              className="grid grid-cols-1 sm:grid-cols-7 gap-2 text-xs p-2.5 rounded items-center"
              style="background:var(--surface-2);border:1px solid var(--border-hairline);"
            >
              <div className="font-mono text-[11px] truncate" style="color:var(--accent-cypress);" title={`${r.pnr_code} · ${r.guest_first_name} ${r.guest_last_name}`}>
                <div className="font-bold">{r.pnr_code} · {r.unit_number || '—'}</div>
                <div className="font-sans text-[10px] truncate" style="color:var(--text-secondary);">{r.guest_first_name} {r.guest_last_name} ({r.reservation_status})</div>
              </div>
              <input name="firstName" required placeholder="Companion First Name *" className="rounded px-2 py-1" style="background:var(--surface-1);border:1px solid var(--border-hairline);color:var(--text-primary);" />
              <input name="lastName" required placeholder="Companion Last Name *" className="rounded px-2 py-1" style="background:var(--surface-1);border:1px solid var(--border-hairline);color:var(--text-primary);" />
              <input name="citizenshipCountry" defaultValue="TR" maxLength={2} className="rounded px-2 py-1 font-mono" style="background:var(--surface-1);border:1px solid var(--border-hairline);color:var(--text-primary);" />
              <input name="tcknOrPassport" required placeholder="TCKN / Passport *" className="rounded px-2 py-1 font-mono" style="background:var(--surface-1);border:1px solid var(--border-hairline);color:var(--text-primary);" />
              <input name="mobilePhoneE164" placeholder="Phone" className="rounded px-2 py-1 font-mono" style="background:var(--surface-1);border:1px solid var(--border-hairline);color:var(--text-primary);" />
              <button type="submit" className="btn btn-primary rounded font-semibold px-3 py-1" style="color:#FFFFFF;">
                + Add Sharer ({r.pnr_code})
              </button>
            </form>
          ))}
        </div>
      ) : null}

      <div className="neon-responsive-table-wrap" style="background:var(--surface-1);border:1px solid var(--border-hairline);border-radius:var(--radius-md);">
        <table className="neon-table">
          <thead>
            <tr>
              <th>PNR</th>
              <th>Room</th>
              <th>Occupant Name</th>
              <th>TCKN / Passport</th>
              <th>KBS Status</th>
              <th>State</th>
            </tr>
          </thead>
          <tbody className="font-mono text-[11px]">
            {occupants.length === 0 ? (
              <tr><td colSpan={6} style="padding:16px;text-align:center;color:var(--text-muted);">No accompanying stay occupants registered yet.</td></tr>
            ) : (
              occupants.slice(0, 20).map((o) => (
                <tr key={o.stay_id}>
                  <td className="font-bold" style="color:var(--accent-cypress);">{o.pnr_code}</td>
                  <td>{o.unit_number}</td>
                  <td className="font-sans" style="color:var(--text-primary);">{o.guest_name}</td>
                  <td>{o.citizenship_country} · {o.tckn_or_passport || '—'}</td>
                  <td style="color:var(--accent-bronze);">{o.kbs_arrival_status}</td>
                  <td style="color:var(--status-ok-text);">{o.occupant_status}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const LiveStaffAdminPanel: FC<{ liveState?: LiveScreenStateSnapshot }> = ({ liveState }) => {
  const users = liveState?.staffUsers ?? [];

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden my-4" data-testid="live-staff-admin-panel">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Admin Staff IAM &amp; RBAC Directory</h3>
          <p className="text-[11px] text-slate-500">Manage staff accounts, assign functional roles, pair badge credentials, and issue terminal PINs.</p>
        </div>
        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">{users.length} staff accounts</span>
      </div>
      <form
        method="POST"
        action="/api/core-pms/staff"
        data-pg-crud-form="true"
        data-pg-endpoint="/api/core-pms/staff"
        className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-7 gap-2 border-b border-slate-200 bg-slate-50/50 p-3 text-xs"
      >
        <input name="username" required placeholder="Username *" className="rounded border border-slate-300 bg-white px-2 py-1 font-mono" />
        <input name="fullName" required placeholder="Full Name *" className="rounded border border-slate-300 bg-white px-2 py-1" />
        <select name="roleCode" required className="rounded border border-slate-300 bg-white px-2 py-1">
          {ROLE_CATALOGUE.map((role) => (
            <option key={role.roleCode} value={role.roleCode}>
              D{String(role.departmentNo).padStart(2, '0')} · {role.title} ({role.roleCode})
            </option>
          ))}
        </select>
        <select name="departmentNo" required defaultValue="5" className="rounded border border-slate-300 bg-white px-2 py-1">
          {Object.entries(OPERATIONAL_TICKET_DEPARTMENTS).map(([deptNo, deptLabel]) => (
            <option key={deptNo} value={deptNo}>
              Dept {deptNo.padStart(2, '0')} — {deptLabel}
            </option>
          ))}
        </select>
        <input name="mifareBadgeUidHex" placeholder="Badge UID (e.g. BADGE-FD-01)" className="rounded border border-slate-300 bg-white px-2 py-1 font-mono" />
        <input name="pinCode" type="password" required placeholder="6-Digit PIN *" className="rounded border border-slate-300 bg-white px-2 py-1 font-mono" />
        <button type="submit" className="rounded bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800">+ Save Staff User</button>
      </form>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-100 text-[11px] uppercase text-slate-600">
            <tr>
              <th className="px-3 py-2">Username</th>
              <th className="px-3 py-2">Full Name</th>
              <th className="px-3 py-2">Role</th>
              <th className="px-3 py-2">Badge UID</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2 text-right">Toggle</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
            {users.map((u) => (
              <tr key={u.user_id} className="hover:bg-slate-50">
                <td className="px-3 py-2 font-bold text-slate-900">{u.username}</td>
                <td className="px-3 py-2 font-sans text-slate-800">{u.full_name}</td>
                <td className="px-3 py-2 text-sky-700">{u.role_code}</td>
                <td className="px-3 py-2 text-slate-600">{u.mifare_badge_uid_hex || '—'}</td>
                <td className={`px-3 py-2 font-bold ${u.is_active ? 'text-emerald-700' : 'text-rose-700'}`}>{u.is_active ? 'ACTIVE' : 'DISABLED'}</td>
                <td className="px-3 py-2 text-right">
                  <form
                    method="POST"
                    action={`/api/core-pms/staff/${encodeURIComponent(u.user_id)}/active`}
                    data-pg-crud-form="true"
                    data-pg-endpoint={`/api/core-pms/staff/${encodeURIComponent(u.user_id)}/active`}
                  >
                    <input type="hidden" name="isActive" value={u.is_active ? 'false' : 'true'} />
                    <button type="submit" className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100">
                      {u.is_active ? 'Disable' : 'Enable'}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const LiveManagementFlashPanel: FC<{ liveState?: LiveScreenStateSnapshot }> = ({ liveState }) => {
  const f = liveState?.managementFlash;
  if (!f) return null;

  return (
    <div
      className="space-y-4 my-4 p-4 rounded-xl"
      style="background:var(--surface-1);border:1px solid var(--border-hairline);"
      data-testid="live-management-flash-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 style="margin:0;font-size:15px;font-weight:600;color:var(--text-primary);">Morning Flash Summary</h3>
          <p style="margin:2px 0 0;font-size:12px;color:var(--text-muted);">
            Business Date: <strong className="font-mono" style="color:var(--text-primary);">{f.businessDate}</strong>
          </p>
        </div>
        <span className="neon-badge neon-badge--ok font-mono">
          Live Operations
        </span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
        <div className="p-3 rounded" style="background:var(--surface-2);border:1px solid var(--border-hairline);">
          <div style="color:var(--text-secondary);">Occupancy ({f.occupiedUnits}/{f.availableForSaleUnits})</div>
          <div className="text-2xl font-bold font-mono" style="color:var(--accent-cypress);">{f.occupancyPct}%</div>
          <div className="text-[10px]" style="color:var(--text-muted);">Total: {f.totalUnits} · OOO: {f.oooUnits} · Dirty: {f.dirtyUnits}</div>
        </div>
        <div className="p-3 rounded" style="background:var(--surface-2);border:1px solid var(--border-hairline);">
          <div style="color:var(--text-secondary);">ADR (Rooms Rev / Occ)</div>
          <div className="text-2xl font-bold font-mono" style="color:var(--text-primary);">{f.adrTry} TRY</div>
          <div className="text-[10px]" style="color:var(--text-muted);">RevPAR: {f.revparTry} TRY</div>
        </div>
        <div className="p-3 rounded" style="background:var(--surface-2);border:1px solid var(--border-hairline);">
          <div style="color:var(--text-secondary);">Total Posted Revenue</div>
          <div className="text-2xl font-bold font-mono" style="color:var(--accent-bronze);">{f.totalRevenueTry} TRY</div>
          <div className="text-[10px]" style="color:var(--text-muted);">Rooms: {f.roomsRevenueTry} · F&amp;B: {f.fnbRevenueTry} · Spa: {f.spaRevenueTry}</div>
        </div>
        <div className="p-3 rounded" style="background:var(--surface-2);border:1px solid var(--border-hairline);">
          <div style="color:var(--text-secondary);">Open Guest Ledger (A/R)</div>
          <div className="text-2xl font-bold font-mono" style="color:var(--status-alert-text);">{f.openGuestLedgerTry} TRY</div>
          <div className="text-[10px]" style="color:var(--text-muted);">
            In-House: {f.reservationsByStatus['CHECKED_IN'] ?? 0} · Confirmed: {f.reservationsByStatus['CONFIRMED'] ?? 0}
          </div>
        </div>
      </div>
    </div>
  );
};
