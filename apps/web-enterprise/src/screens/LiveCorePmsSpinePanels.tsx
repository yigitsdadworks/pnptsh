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
  const todayIso = liveState?.businessDate || new Date().toISOString().slice(0, 10);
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
              1. Daily Rate &amp; Restriction Calendar (public.rms_daily_rate_restriction_grid)
            </h3>
            <p className="text-[11px] text-slate-500">
              Look-to-Book reads these exact PostgreSQL nightly rates and enforces Stop-Sale, CTA, CTD, and Min/Max LOS (zero hardcoded fallback rates).
            </p>
          </div>
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
            PostgreSQL Live · {dailyRates.length} date rows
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
        title="2. Rate Plans Master (public.rms_rate_plan)"
        submitLabel="Add Rate Plan"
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
              1. Reservation Master &amp; Lifecycle Console (public.reservation_master)
            </h3>
            <p className="text-[11px] text-slate-500">
              Real PostgreSQL reservation transitions: Check-In (KBS TCKN gate → OCCUPIED), Check-Out (→ VACANT + DIRTY), Cancel, No-Show.
            </p>
          </div>
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
            PostgreSQL Live · {reservations.length} reservations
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
                    0 reservations in <code>public.reservation_master</code>. Book via Look-to-Book on PMS-01.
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
                          action={`/api/core-pms/reservations/${encodeURIComponent(r.reservation_id)}/modify`}
                          data-pg-crud-form="true"
                          data-pg-endpoint={`/api/core-pms/reservations/${encodeURIComponent(r.reservation_id)}/modify`}
                          className="mt-1.5 flex flex-wrap justify-end gap-1"
                        >
                          <input type="date" name="arrivalDate" defaultValue={r.arrival_date} className="rounded border border-slate-300 px-1 py-0.5 text-[10px]" />
                          <input type="date" name="departureDate" defaultValue={r.departure_date} className="rounded border border-slate-300 px-1 py-0.5 text-[10px]" />
                          <select name="assignedUnitId" defaultValue={r.assigned_unit_id ?? ''} className="rounded border border-slate-300 px-1 py-0.5 text-[10px]">
                            <option value="">Keep Room</option>
                            {units.map((u) => (
                              <option key={u.unit_id} value={u.unit_id}>{u.block_code}·{u.unit_number}</option>
                            ))}
                          </select>
                          <button type="submit" className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-slate-700">
                            Modify / Move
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
            <h3 className="text-sm font-bold text-slate-900">2. Guest Profile 360 Registry (public.golden_profile)</h3>
            <p className="text-[11px] text-slate-500">Deduplicated by TCKN / Passport with live stay counts across PostgreSQL.</p>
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
              1. Live Housekeeping &amp; Out-Of-Order (OOO) Board (public.physical_unit)
            </h3>
            <p className="text-[11px] text-slate-500">
              Updating a room to <code>OUT_OF_ORDER</code> immediately blocks it from Look-to-Book availability and OTA ARI inventory counts in PostgreSQL.
            </p>
          </div>
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
            PostgreSQL Live · {units.length} units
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
                <th className="px-3 py-2 text-right">Set Status (PostgreSQL)</th>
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
            <h3 className="text-sm font-bold text-slate-900">2. Housekeeping Task Queue (public.hk_room_cleaning_task)</h3>
            <p className="text-[11px] text-slate-500">Advancing a task to CLEAN or INSPECTED atomically updates <code>public.physical_unit</code>.</p>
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
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Advance Stage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[11px]">
              {hkTasks.length === 0 ? (
                <tr><td colSpan={5} className="px-3 py-4 text-center text-slate-400">0 tasks in <code>public.hk_room_cleaning_task</code>.</td></tr>
              ) : (
                hkTasks.slice(0, 30).map((t) => (
                  <tr key={t.hk_task_id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono font-bold text-slate-900">{t.block_name} · {t.unit_number}</td>
                    <td className="px-3 py-2 font-mono text-slate-700">{t.task_type}</td>
                    <td className="px-3 py-2 font-mono text-slate-700">{t.effort_credits}</td>
                    <td className="px-3 py-2 font-mono font-bold text-sky-700">{t.task_status}</td>
                    <td className="px-3 py-2 text-right">
                      <div className="inline-flex gap-1">
                        {(['IN_PROGRESS', 'CLEAN', 'INSPECTED'] as const).map((st) => (
                          <form
                            key={st}
                            method="POST"
                            action={`/api/core-pms/hk/tasks/${encodeURIComponent(t.hk_task_id)}/advance`}
                            data-pg-crud-form="true"
                            data-pg-endpoint={`/api/core-pms/hk/tasks/${encodeURIComponent(t.hk_task_id)}/advance`}
                          >
                            <input type="hidden" name="nextStatus" value={st} />
                            <button type="submit" className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100">
                              {st}
                            </button>
                          </form>
                        ))}
                      </div>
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

export const LiveCmmsWorkOrderPanel: FC<{ liveState?: LiveScreenStateSnapshot }> = ({ liveState }) => {
  const units = liveState?.facilityTopology?.units ?? [];
  const workOrders = liveState?.cmmsWorkOrders ?? [];

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden my-4" data-testid="live-cmms-work-order-panel">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">CMMS Engineering Work Orders &amp; OOO Interlock (public.cmms_engineering_work_order)</h3>
          <p className="text-[11px] text-slate-500">
            Opening an <code>OOO</code> work order locks the room in PostgreSQL; completing it spawns a post-repair HK task and moves the room to <code>DIRTY</code>.
          </p>
        </div>
        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">{workOrders.length} work orders</span>
      </div>
      <form
        method="POST"
        action="/api/core-pms/cmms/work-orders"
        data-pg-crud-form="true"
        data-pg-endpoint="/api/core-pms/cmms/work-orders"
        className="grid grid-cols-1 gap-2 border-b border-slate-200 bg-slate-50/50 p-3 sm:grid-cols-5 text-xs"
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
        <select name="holdClassification" defaultValue="OOO" className="rounded border border-slate-300 bg-white px-2 py-1">
          <option value="OOO">OOO (Block Inventory)</option>
          <option value="OOS">OOS (Minor Hold)</option>
          <option value="NONE">NONE</option>
        </select>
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
              <tr><td colSpan={6} className="px-3 py-4 text-center text-slate-400">0 work orders in <code>public.cmms_engineering_work_order</code>.</td></tr>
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
                  <td className="px-3 py-2 font-mono font-bold text-rose-700">{w.hold_classification}</td>
                  <td className="px-3 py-2 font-mono text-sky-700">{w.wo_status}</td>
                  <td className="px-3 py-2 text-right">
                    {w.wo_status !== 'COMPLETED' ? (
                      <form
                        method="POST"
                        action={`/api/core-pms/cmms/work-orders/${encodeURIComponent(w.wo_id)}/complete`}
                        data-pg-crud-form="true"
                        data-pg-endpoint={`/api/core-pms/cmms/work-orders/${encodeURIComponent(w.wo_id)}/complete`}
                      >
                        <button type="submit" className="rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-emerald-500">
                          Complete &amp; Spawn HK
                        </button>
                      </form>
                    ) : (
                      <span className="text-emerald-700 font-semibold">Done</span>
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

  return (
    <div className="space-y-4 my-4 p-4 bg-slate-900/60 rounded-xl border border-slate-700" data-testid="live-folio-billing-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-emerald-300">PostgreSQL Live Folio Ledger, Charges &amp; Payment Settlement</h3>
          <p className="text-[11px] text-slate-400">
            Real append-only <code>public.folio_ledger_entry</code> with 10% KDV + 2% Konaklama split and Zero-Balance Checkout Gate.
          </p>
        </div>
        <span className="font-mono text-[11px] px-2.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700">
          {summaries.length} Windows · {entries.length} Ledger Lines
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
                  <td className="px-3 py-1.5 font-bold text-sky-300">{s.pnr_code} <span className="text-slate-500">W{s.window_number}</span></td>
                  <td className="px-3 py-1.5 font-sans text-slate-100">{s.guest_name}</td>
                  <td className="px-3 py-1.5">{s.unit_number || '—'}</td>
                  <td className="px-3 py-1.5 text-amber-300">{s.total_debits_try} TRY</td>
                  <td className="px-3 py-1.5 text-emerald-300">{s.total_credits_try} TRY</td>
                  <td className={`px-3 py-1.5 font-bold ${Number(s.balance_try) > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {s.balance_try} TRY
                  </td>
                  <td className="px-3 py-1.5 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1">
                      <a
                        href={`/api/core-pms/folio/${encodeURIComponent(s.reservation_id)}/statement`}
                        target="_blank"
                        className="rounded border border-sky-500/50 bg-sky-950 px-2 py-0.5 text-[10px] font-semibold text-sky-300 hover:bg-sky-900"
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
                        <button type="submit" className="rounded border border-emerald-500/50 bg-emerald-950 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-900">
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

      {/* Itemized Guest Ledger Lines (public.folio_ledger_entry, 120.01.001) */}
      <div className="overflow-x-auto bg-slate-950 rounded border border-slate-800">
        <div className="px-3 py-2 border-b border-slate-800 text-xs font-semibold text-slate-300">
          Itemized Guest Folio Ledger Lines (Void / Reverse &amp; Window Split)
        </div>
        <table className="w-full text-left text-xs text-slate-200">
          <thead className="bg-slate-900 text-slate-400 uppercase text-[11px]">
            <tr>
              <th className="px-3 py-2">Date</th>
              <th className="px-3 py-2">PNR · Room</th>
              <th className="px-3 py-2">Trx Code</th>
              <th className="px-3 py-2">Net / Taxes</th>
              <th className="px-3 py-2">Debit</th>
              <th className="px-3 py-2">Credit</th>
              <th className="px-3 py-2 text-right">Accounting Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 font-mono text-[11px]">
            {entries.filter((e) => e.logo_gl_account_code === '120.01.001').slice(0, 30).map((e) => (
              <tr key={e.entry_id}>
                <td className="px-3 py-1.5 text-slate-400">{e.business_date}</td>
                <td className="px-3 py-1.5 text-sky-300">{e.pnr_code || '—'} · {e.unit_number || '—'}</td>
                <td className="px-3 py-1.5 font-semibold text-slate-100">
                  <div>{e.trx_code}</div>
                  {e.description ? <div className="font-sans text-[10px] font-normal text-slate-400">{e.description}</div> : null}
                  {e.reference_no ? <div className="text-[10px] font-normal text-slate-500">Ref: {e.reference_no}</div> : null}
                </td>
                <td className="px-3 py-1.5 text-slate-400">Net {e.net_amount_try} · KDV {e.kdv_amount_try} · Konak {e.konaklama_tax_amt_try}</td>
                <td className="px-3 py-1.5 text-amber-300">{e.debit_amount_try}</td>
                <td className="px-3 py-1.5 text-emerald-300">{e.credit_amount_try}</td>
                <td className="px-3 py-1.5 text-right">
                  {Number(e.debit_amount_try) > 0 && !e.trx_code.startsWith('VOID_') ? (
                    <div className="inline-flex gap-1">
                      <form
                        method="POST"
                        action={`/api/core-pms/folio/entries/${encodeURIComponent(e.entry_id)}/reverse`}
                        data-pg-crud-form="true"
                        data-pg-endpoint={`/api/core-pms/folio/entries/${encodeURIComponent(e.entry_id)}/reverse`}
                      >
                        <button type="submit" className="rounded bg-rose-950 border border-rose-700 px-2 py-0.5 text-[10px] text-rose-200 hover:bg-rose-900">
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
                          className="rounded bg-slate-900 border border-slate-600 px-1.5 py-0.5 text-[10px] text-slate-200"
                        >
                          {[1, 2, 3, 4, 5, 6, 7, 8].map((wNo) => (
                            <option key={wNo} value={String(wNo)}>
                              Window {wNo}
                            </option>
                          ))}
                        </select>
                        <button type="submit" className="rounded bg-slate-800 border border-slate-600 px-2 py-0.5 text-[10px] text-slate-200 hover:bg-slate-700">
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
    <div className="space-y-4 my-4 p-4 bg-slate-900/60 rounded-xl border border-slate-700" data-testid="live-night-audit-panel">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-amber-300">PostgreSQL Live Night Audit &amp; Pre-Audit Gate (public.night_audit_run_log)</h3>
          <p className="text-[11px] text-slate-400">
            Current Business Date: <strong className="font-mono text-white">{na.currentBusinessDate}</strong>.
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
            <input type="date" name="businessDate" defaultValue={na.currentBusinessDate} required className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100" />
            <button type="submit" className="rounded bg-slate-700 hover:bg-slate-600 text-white px-2.5 py-1.5 font-semibold">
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
            <label className="flex items-center gap-1 text-slate-300">
              <input type="checkbox" name="forceRollover" />
              <span>Force</span>
            </label>
            <button type="submit" className="rounded bg-amber-600 hover:bg-amber-500 text-white font-semibold px-4 py-1.5">
              Execute Rollover ({na.currentBusinessDate})
            </button>
          </form>
        </div>
      </div>

      {/* Pre-Audit Blocking Checklist */}
      {pre ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className={`p-3 rounded border ${pre.unresolvedDueIns.length === 0 ? 'bg-emerald-950/40 border-emerald-700 text-emerald-200' : 'bg-rose-950/40 border-rose-700 text-rose-200'}`}>
            <div className="font-semibold">1. Unresolved Due-Ins</div>
            <div className="text-lg font-mono font-bold">{pre.unresolvedDueIns.length}</div>
          </div>
          <div className={`p-3 rounded border ${pre.unresolvedDueOuts.length === 0 ? 'bg-emerald-950/40 border-emerald-700 text-emerald-200' : 'bg-rose-950/40 border-rose-700 text-rose-200'}`}>
            <div className="font-semibold">2. Unresolved Due-Outs</div>
            <div className="text-lg font-mono font-bold">{pre.unresolvedDueOuts.length}</div>
          </div>
          <div className={`p-3 rounded border ${pre.inHouseMissingRates.length === 0 ? 'bg-emerald-950/40 border-emerald-700 text-emerald-200' : 'bg-amber-950/40 border-amber-700 text-amber-200'}`}>
            <div className="font-semibold">3. In-House Missing Daily Rate</div>
            <div className="text-lg font-mono font-bold">{pre.inHouseMissingRates.length}</div>
          </div>
        </div>
      ) : null}

      <div className="overflow-x-auto bg-slate-950 rounded border border-slate-800">
        <table className="w-full text-left text-xs text-slate-200">
          <thead className="bg-slate-900 text-slate-400 uppercase text-[11px]">
            <tr>
              <th className="px-3 py-2">Closed Date</th>
              <th className="px-3 py-2">Guest Ledger Balance</th>
              <th className="px-3 py-2">City Ledger</th>
              <th className="px-3 py-2">Deposit Ledger</th>
              <th className="px-3 py-2">Cutoff Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 font-mono text-[11px]">
            {na.runs.length === 0 ? (
              <tr><td colSpan={5} className="px-3 py-3 text-center text-slate-500">0 Night Audit runs recorded in PostgreSQL yet.</td></tr>
            ) : (
              na.runs.slice(0, 15).map((r) => (
                <tr key={r.audit_run_id}>
                  <td className="px-3 py-1.5 font-bold text-amber-300">{r.business_date_closed}</td>
                  <td className="px-3 py-1.5 text-emerald-300">{r.guest_ledger_balance} TRY</td>
                  <td className="px-3 py-1.5">{r.city_ledger_balance} TRY</td>
                  <td className="px-3 py-1.5">{r.deposit_ledger_balance} TRY</td>
                  <td className="px-3 py-1.5 text-slate-400">{r.cutoff_partition_ts.slice(0, 19)}</td>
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
    <div className="space-y-4 my-4 p-4 bg-slate-900/60 rounded-xl border border-slate-700" data-testid="live-express-checkin-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-sky-300">PostgreSQL Live Express Check-In &amp; Companion / Sharer Occupants</h3>
          <p className="text-[11px] text-slate-400">
            Reads live arrivals from <code>public.reservation_master</code> and persists companions/sharers into <code>public.reservation_stay_occupant</code>.
          </p>
        </div>
        <span className="font-mono text-[11px] px-2.5 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-700">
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
              className="grid grid-cols-1 sm:grid-cols-7 gap-2 text-xs p-2.5 bg-slate-800 rounded border border-slate-700 items-center"
            >
              <div className="font-mono text-[11px] text-sky-300 truncate" title={`${r.pnr_code} · ${r.guest_first_name} ${r.guest_last_name}`}>
                <div className="font-bold">{r.pnr_code} · {r.unit_number || '—'}</div>
                <div className="font-sans text-[10px] text-slate-400 truncate">{r.guest_first_name} {r.guest_last_name} ({r.reservation_status})</div>
              </div>
              <input name="firstName" required placeholder="Companion First Name *" className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100" />
              <input name="lastName" required placeholder="Companion Last Name *" className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100" />
              <input name="citizenshipCountry" defaultValue="TR" maxLength={2} className="bg-slate-950 border border-slate-700 rounded px-2 py-1 font-mono text-slate-100" />
              <input name="tcknOrPassport" required placeholder="TCKN / Passport *" className="bg-slate-950 border border-slate-700 rounded px-2 py-1 font-mono text-slate-100" />
              <input name="mobilePhoneE164" placeholder="Phone" className="bg-slate-950 border border-slate-700 rounded px-2 py-1 font-mono text-slate-100" />
              <button type="submit" className="rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold px-3 py-1">
                + Add Sharer ({r.pnr_code})
              </button>
            </form>
          ))}
        </div>
      ) : null}

      <div className="overflow-x-auto bg-slate-950 rounded border border-slate-800">
        <table className="w-full text-left text-xs text-slate-200">
          <thead className="bg-slate-900 text-slate-400 uppercase text-[11px]">
            <tr>
              <th className="px-3 py-2">PNR</th>
              <th className="px-3 py-2">Room</th>
              <th className="px-3 py-2">Occupant Name</th>
              <th className="px-3 py-2">TCKN / Passport</th>
              <th className="px-3 py-2">KBS Status</th>
              <th className="px-3 py-2">State</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 font-mono text-[11px]">
            {occupants.length === 0 ? (
              <tr><td colSpan={6} className="px-3 py-3 text-center text-slate-500">0 stay occupants registered in <code>public.reservation_stay_occupant</code> yet.</td></tr>
            ) : (
              occupants.slice(0, 20).map((o) => (
                <tr key={o.stay_id}>
                  <td className="px-3 py-1.5 text-sky-300 font-bold">{o.pnr_code}</td>
                  <td className="px-3 py-1.5">{o.unit_number}</td>
                  <td className="px-3 py-1.5 font-sans text-slate-100">{o.guest_name}</td>
                  <td className="px-3 py-1.5">{o.citizenship_country} · {o.tckn_or_passport || '—'}</td>
                  <td className="px-3 py-1.5 text-amber-300">{o.kbs_arrival_status}</td>
                  <td className="px-3 py-1.5 text-emerald-300">{o.occupant_status}</td>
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
          <h3 className="text-sm font-bold text-slate-900">Admin Staff IAM &amp; RBAC Directory (public.iam_staff_user)</h3>
          <p className="text-[11px] text-slate-500">Create/update staff users, assign roles, MIFARE badge UIDs, and scrypt-hashed PINs directly in PostgreSQL.</p>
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
    <div className="space-y-4 my-4 p-4 bg-slate-900/70 rounded-xl border border-slate-700 text-slate-100" data-testid="live-management-flash-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 style="margin:0;font-size:15px;font-weight:600;color:var(--text-primary);">Morning Flash Summary</h3>
          <p style="margin:2px 0 0;font-size:12px;color:var(--text-muted);">
            Business Date: <strong className="font-mono" style="color:var(--text-primary);">{f.businessDate}</strong>
          </p>
        </div>
        <span className="font-mono" style="font-size:12px;color:var(--text-secondary);">
          Live Operations
        </span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <div className="text-slate-400">Occupancy % ({f.occupiedUnits}/{f.availableForSaleUnits})</div>
          <div className="text-2xl font-bold font-mono text-emerald-400">{f.occupancyPct}%</div>
          <div className="text-[10px] text-slate-400">Total: {f.totalUnits} · OOO: {f.oooUnits} · Dirty: {f.dirtyUnits}</div>
        </div>
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <div className="text-slate-400">ADR (Rooms Rev / Occ)</div>
          <div className="text-2xl font-bold font-mono text-sky-400">{f.adrTry} TRY</div>
          <div className="text-[10px] text-slate-400">RevPAR: {f.revparTry} TRY</div>
        </div>
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <div className="text-slate-400">Total Posted Revenue</div>
          <div className="text-2xl font-bold font-mono text-amber-300">{f.totalRevenueTry} TRY</div>
          <div className="text-[10px] text-slate-400">Rooms: {f.roomsRevenueTry} · F&amp;B: {f.fnbRevenueTry} · Spa: {f.spaRevenueTry}</div>
        </div>
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <div className="text-slate-400">Open Guest Ledger (A/R)</div>
          <div className="text-2xl font-bold font-mono text-rose-400">{f.openGuestLedgerTry} TRY</div>
          <div className="text-[10px] text-slate-400">
            In-House: {f.reservationsByStatus['CHECKED_IN'] ?? 0} · Confirmed: {f.reservationsByStatus['CONFIRMED'] ?? 0}
          </div>
        </div>
      </div>
    </div>
  );
};
