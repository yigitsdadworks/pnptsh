/**
 * @panoptesh/web-enterprise — Live OTA Channel Manager Panel (PMS-11)
 *
 * Full PostgreSQL-backed OTA Distribution Engine:
 *   1. OTA Channel Connections (`public.channel_manager_connection`) + Live ARI Push (`POST /api/ota/push-ari`)
 *   2. Room & Rate SKU Mappings (`public.channel_sku_mapping`) linking PMS Unit Category & Rate Plan <-> OTA Room/Rate IDs
 *   3. Inbound OTA Booking Webhook (`POST /api/ota/webhook/reservation-ingest`)
 */

import { h, type FC } from '@panoptesh/ui';
import type { LiveScreenStateSnapshot } from '../live-workbench-hydrator.js';
import { LivePgDomainTable } from './LivePgDomainTable.js';

export const LiveOtaChannelManagerPanel: FC<{ liveState?: LiveScreenStateSnapshot }> = ({ liveState }) => {
  const connections = liveState?.otaConnections ?? [];
  const skuMappings = liveState?.otaSkuMappings ?? [];
  const categories = liveState?.facilityTopology?.categories ?? [];
  const ratePlans = (liveState?.pgTables?.['rms_rate_plan'] ?? []) as Record<string, unknown>[];
  const todayIso = liveState?.businessDate || new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6 my-4" data-testid="live-ota-channel-manager-panel">
      {/* 1. OTA Channel Connections CRUD */}
      <LivePgDomainTable
        tableKey="channel_manager_connection"
        liveState={liveState}
        title="1. OTA Channel Manager Connections (public.channel_manager_connection)"
        subtitle="Connect Booking.com, Expedia, HotelRunner, SiteMinder, ETS Tur, or Otelz endpoints."
        submitLabel="Add OTA Channel"
      />

      {/* 2. Live ARI Push Bar per Connected Channel */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">2. Live ARI Inventory &amp; Rate Push (PostgreSQL → OTA)</h3>
            <p className="text-[11px] text-slate-500">
              Computes live vacant unit counts per mapped category from <code>public.physical_unit</code> and advances <code>last_pushed_seq_no</code>.
            </p>
          </div>
          <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800">
            {connections.length} Channels · {skuMappings.length} SKU Mappings
          </span>
        </div>
        <div className="p-3 space-y-2">
          {connections.length === 0 ? (
            <div className="text-xs text-slate-500 py-2">Add an OTA channel above first to enable ARI push.</div>
          ) : (
            connections.map((conn) => (
              <form
                key={conn.channel_id}
                method="POST"
                action="/api/ota/push-ari"
                data-pg-crud-form="true"
                data-pg-endpoint="/api/ota/push-ari"
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs"
              >
                <input type="hidden" name="channelId" value={conn.channel_id} />
                <div>
                  <span className="font-mono font-bold text-slate-900">{conn.channel_code}</span>
                  <span className="ml-2 text-slate-700">{conn.channel_name}</span>
                  <span className="ml-2 font-mono text-[11px] text-slate-500">{conn.endpoint_url}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[11px] text-slate-600">
                    Seq #{conn.last_pushed_seq_no} · Heartbeat: {conn.last_heartbeat_at ? conn.last_heartbeat_at.slice(0, 19) : 'Never'}
                  </span>
                  <button
                    type="submit"
                    className="rounded bg-sky-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-sky-500"
                  >
                    Push Live ARI Now
                  </button>
                </div>
              </form>
            ))
          )}
        </div>
      </div>

      {/* 3. OTA Room & Rate SKU Mapping Studio */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">3. OTA Room &amp; Rate SKU Mapping Studio (public.channel_sku_mapping)</h3>
            <p className="text-[11px] text-slate-500">
              Map your PostgreSQL Unit Categories &amp; Rate Plans to external OTA Room IDs &amp; Rate IDs with channel markup %.
            </p>
          </div>
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
            PostgreSQL Live · {skuMappings.length} mappings
          </span>
        </div>

        <form
          method="POST"
          action="/api/ota/sku-mappings"
          data-pg-crud-form="true"
          data-pg-endpoint="/api/ota/sku-mappings"
          className="grid grid-cols-1 gap-2 border-b border-slate-200 bg-slate-50/50 p-3 sm:grid-cols-2 lg:grid-cols-6 text-xs"
        >
          <label className="flex flex-col gap-1 font-medium text-slate-700">
            <span>OTA Channel *</span>
            <select name="channelId" required className="rounded border border-slate-300 bg-white px-2 py-1 text-slate-900">
              <option value="">Select Channel...</option>
              {connections.map((c) => (
                <option key={c.channel_id} value={c.channel_id}>{c.channel_code} — {c.channel_name}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-700">
            <span>PMS Unit Category *</span>
            <select name="categoryId" required className="rounded border border-slate-300 bg-white px-2 py-1 text-slate-900">
              <option value="">Select Category...</option>
              {categories.map((cat) => (
                <option key={cat.category_id} value={cat.category_id}>{cat.category_code} — {cat.category_name_tr}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-700">
            <span>PMS Rate Plan *</span>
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
            <span>External OTA Room ID *</span>
            <input name="externalRoomCode" required placeholder="e.g. BKG-RM-101" className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-slate-900" />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-700">
            <span>External OTA Rate ID *</span>
            <input name="externalRateCode" required placeholder="e.g. BKG-BAR-BB" className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-slate-900" />
          </label>
          <div className="flex items-end">
            <button type="submit" className="w-full rounded bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800">
              + Save SKU Mapping
            </button>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-[11px] uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2">Channel</th>
                <th className="px-3 py-2">PMS Category</th>
                <th className="px-3 py-2">PMS Rate Plan</th>
                <th className="px-3 py-2">OTA Room ID</th>
                <th className="px-3 py-2">OTA Rate ID</th>
                <th className="px-3 py-2">Markup %</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {skuMappings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-4 text-center text-slate-400">
                    0 SKU mappings in <code>public.channel_sku_mapping</code>. Map a channel + category + rate plan above.
                  </td>
                </tr>
              ) : (
                skuMappings.map((m) => (
                  <tr key={m.mapping_id} className="hover:bg-slate-50 font-mono text-[11px]">
                    <td className="px-3 py-2 font-bold text-slate-900">{m.channel_code}</td>
                    <td className="px-3 py-2 text-slate-800">{m.category_code}</td>
                    <td className="px-3 py-2 text-slate-800">{m.rate_plan_code}</td>
                    <td className="px-3 py-2 text-sky-700">{m.external_room_code}</td>
                    <td className="px-3 py-2 text-emerald-700">{m.external_rate_code}</td>
                    <td className="px-3 py-2 text-slate-700">{m.rate_multiplier_pct}%</td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        data-pg-delete-url={`/api/ota/sku-mappings/${encodeURIComponent(m.mapping_id)}`}
                        className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Inbound OTA Booking Webhook Endpoint & Live Tester */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
          <h3 className="text-sm font-bold text-slate-900">4. Inbound OTA Reservation Webhook (POST /api/ota/webhook/reservation-ingest)</h3>
          <p className="text-[11px] text-slate-500">
            Resolves external OTA Room/Rate codes via <code>public.channel_sku_mapping</code>, verifies live availability, and creates a live reservation on the Tape Chart.
          </p>
        </div>
        <form
          method="POST"
          action="/api/ota/webhook/reservation-ingest"
          data-pg-crud-form="true"
          data-pg-endpoint="/api/ota/webhook/reservation-ingest"
          className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2 lg:grid-cols-4 text-xs"
        >
          <input name="channelCode" required placeholder="Channel Code (e.g. BOOKING_COM)" className="rounded border border-slate-300 px-2 py-1 font-mono" />
          <input name="externalRoomCode" required placeholder="OTA Room Code (e.g. BKG-RM-101)" className="rounded border border-slate-300 px-2 py-1 font-mono" />
          <input name="externalRateCode" required placeholder="OTA Rate Code (e.g. BKG-BAR-BB)" className="rounded border border-slate-300 px-2 py-1 font-mono" />
          <input name="otaBookingRef" placeholder="OTA Booking Ref (e.g. BKG-99281)" className="rounded border border-slate-300 px-2 py-1 font-mono" />
          <input name="guestName" required placeholder="Guest Full Name" className="rounded border border-slate-300 px-2 py-1" />
          <input name="checkInDate" type="date" defaultValue={todayIso} required className="rounded border border-slate-300 px-2 py-1" />
          <input name="checkOutDate" type="date" defaultValue={new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)} required className="rounded border border-slate-300 px-2 py-1" />
          <button type="submit" className="rounded bg-emerald-700 px-3 py-1.5 font-semibold text-white hover:bg-emerald-600">
            Ingest OTA Reservation
          </button>
        </form>
      </div>
    </div>
  );
};
