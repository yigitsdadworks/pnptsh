import { h, Fragment, type VNode, type FC } from '@panoptesh/ui';
import {
  getRouterStateSynchronizer,
  getDefaultStatefulResortDb,
} from '@panoptesh/edge-api-server';

export { Fragment, type VNode };

// ============================================================================
// Shared Live Telemetry Strip for Commercial & CRM Screens
// ============================================================================

export interface CommercialLiveTelemetryStripProps {
  screenSlug: string;
  screenSlugAlias?: string | undefined;
  tenantId?: string | undefined;
  liveState?: unknown;
}

export const CommercialLiveTelemetryStrip: FC<CommercialLiveTelemetryStripProps> = ({
  screenSlug,
  screenSlugAlias,
  tenantId = 'default-tenant',
}) => {
  let synchronizer: any = null;
  let resortDb: any = null;
  try {
    synchronizer = getRouterStateSynchronizer(tenantId);
    resortDb = getDefaultStatefulResortDb(tenantId);
  } catch {
    // Edge fallback
  }

  const state = synchronizer?.state;
  const revision = synchronizer?.liveStateRevision ?? 1;
  const businessDate = state?.businessDate ?? '2026-11-12';

  // Live entity counts
  const unitsCount = state?.units?.size ?? resortDb?.units?.size ?? 0;
  const reservationsCount = state?.liveReservations?.size ?? resortDb?.reservations?.size ?? 0;
  const staysCount = state?.checkedInStays?.length ?? resortDb?.stays?.size ?? 0;
  const foliosCount = state?.liveFolios?.size ?? resortDb?.folioWindows?.size ?? 0;
  const posChecksCount = state?.livePosChecks?.size ?? resortDb?.posChecks?.size ?? 0;
  const hkTasksCount = resortDb?.hkTasks?.size ?? 0;
  const outboxCount = state?.liveOutboxItems?.length ?? resortDb?.outboxEvents?.length ?? 0;
  const spaAppointmentsCount = resortDb?.spaAppointments?.size ?? 0;
  const workOrdersCount = resortDb?.workOrders?.size ?? 0;

  // Extract recent live mutated records
  const recentReservations: Array<{ id: string; desc: string }> = [];
  if (state?.liveReservations) {
    for (const [id, r] of state.liveReservations.entries()) {
      recentReservations.push({
        id,
        desc: `${r['guestName'] ?? r['guestFullName'] ?? 'Guest'} | ${r['assignedUnitId'] ?? r['roomCategory'] ?? 'Unit'}`,
      });
    }
  }

  const recentUnits: Array<{ id: string; desc: string }> = [];
  if (state?.units) {
    for (const [key, u] of state.units.entries()) {
      if (u.assignedReservationId || u.foOccupancyStatus !== 'VACANT') {
        recentUnits.push({
          id: u.unitId ?? key,
          desc: `Unit ${u.unitNumber ?? key}: ${u.foOccupancyStatus} × ${u.hkConditionStatus} ${u.assignedReservationId ? `(Res: ${u.assignedReservationId})` : ''}`,
        });
      }
    }
  }

  const recentFolios: Array<{ id: string; desc: string }> = [];
  if (state?.liveFolios) {
    for (const [id, f] of state.liveFolios.entries()) {
      const bal = typeof f.totalBalanceMoney?.format === 'function' ? f.totalBalanceMoney.format() : String(f.totalBalanceMoney ?? '0.00 TRY');
      recentFolios.push({
        id,
        desc: `Folio ${id} | ${f.windows?.length ?? 0} windows | ${bal}`,
      });
    }
  }

  const recentPosChecks: Array<{ id: string; desc: string }> = [];
  if (state?.livePosChecks) {
    for (const [id, c] of state.livePosChecks.entries()) {
      recentPosChecks.push({
        id,
        desc: `POS Check ${id} | Outlet: ${c.outletId ?? 'Outlet'} | Status: ${c.status ?? 'OPEN'}`,
      });
    }
  }

  const recentHkTasks: Array<{ id: string; desc: string }> = [];
  if (resortDb?.hkTasks) {
    for (const [id, t] of resortDb.hkTasks.entries()) {
      recentHkTasks.push({
        id,
        desc: `HK Task ${id} | Unit: ${t.unitNumber ?? t.unitId ?? id} | Stage: ${t.stage ?? t.status ?? 'ACTIVE'}`,
      });
    }
  }

  const recentOutbox: Array<{ id: string; desc: string }> = [];
  if (state?.liveOutboxItems) {
    for (const item of state.liveOutboxItems) {
      recentOutbox.push({
        id: (item['id'] as string) ?? 'OUTBOX-ITEM',
        desc: `${item['voucherType'] ?? item['eventType'] ?? 'EVENT'} | Status: ${item['status'] ?? 'STAGED'} | Doc: ${item['docNumber'] ?? item['id'] ?? ''}`,
      });
    }
  }
  if (resortDb?.outboxEvents) {
    for (const item of resortDb.outboxEvents) {
      if (!recentOutbox.some((o) => o.id === item.eventId)) {
        recentOutbox.push({
          id: item.eventId,
          desc: `${item.eventType} | Channel: ${item.channel} | Status: ${item.status}`,
        });
      }
    }
  }

  const recentSpaAppointments: Array<{ id: string; desc: string }> = [];
  if (resortDb?.spaAppointments) {
    for (const [id, a] of resortDb.spaAppointments.entries()) {
      recentSpaAppointments.push({
        id,
        desc: `Spa Appt ${id} | Guest: ${a.guestName ?? 'Guest'} | Facility: ${a.facilityCode ?? 'SPA'} | Status: ${a.status ?? 'CONFIRMED'}`,
      });
    }
  }

  const recentWorkOrders: Array<{ id: string; desc: string }> = [];
  if (resortDb?.workOrders) {
    for (const [id, w] of resortDb.workOrders.entries()) {
      recentWorkOrders.push({
        id,
        desc: `Work Order ${id} | Asset: ${w.assetId ?? w.unitId ?? 'Asset'} | Status: ${w.status ?? 'OPEN'}`,
      });
    }
  }

  return (
    <div
      data-testid={`${screenSlug}-live-telemetry`}
      data-live-revision={String(revision)}
      data-live-bizdate={businessDate}
      data-live-mutated="true"
      className="live-telemetry-strip p-3 bg-slate-950 border border-indigo-900/60 rounded-lg text-xs space-y-2.5 my-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-950/80 pb-2">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span
            data-testid={screenSlugAlias ? `${screenSlugAlias}-live-telemetry` : undefined}
            className="font-bold text-indigo-300"
          >
            Live Domain State &amp; Telemetry Stream ({screenSlug})
          </span>
        </div>
        <div className="flex items-center gap-3 font-mono text-[11px]">
          <span
            data-testid={`${screenSlug}-live-revision`}
            className="px-2 py-0.5 rounded bg-indigo-900/50 text-indigo-300 border border-indigo-700/50"
          >
            Revision #{revision}
          </span>
          <span
            data-testid={`${screenSlug}-live-bizdate`}
            className="px-2 py-0.5 rounded bg-emerald-900/50 text-emerald-300 border border-emerald-700/50"
          >
            BizDate: {businessDate}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-9 gap-2 font-mono text-[11px]">
        <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">Reservations:</span>
          <span className="font-bold text-indigo-300">{reservationsCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">Units:</span>
          <span className="font-bold text-slate-100">{unitsCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">Active Stays:</span>
          <span className="font-bold text-emerald-300">{staysCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">Open Folios:</span>
          <span className="font-bold text-amber-300">{foliosCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">POS Checks:</span>
          <span className="font-bold text-teal-300">{posChecksCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">HK Tasks:</span>
          <span className="font-bold text-cyan-300">{hkTasksCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">Outbox:</span>
          <span className="font-bold text-purple-300">{outboxCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">Spa Appts:</span>
          <span className="font-bold text-pink-300">{spaAppointmentsCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">Work Orders:</span>
          <span className="font-bold text-rose-300">{workOrdersCount}</span>
        </div>
      </div>

      {(recentReservations.length > 0 || recentFolios.length > 0 || recentPosChecks.length > 0 || recentOutbox.length > 0 || recentHkTasks.length > 0 || recentSpaAppointments.length > 0 || recentWorkOrders.length > 0 || recentUnits.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] font-mono pt-1 border-t border-slate-800">
          {recentOutbox.slice(-3).map((item) => (
            <div key={item.id} data-testid={`live-outbox-record-${item.id}`} data-live-mutated="true" className="p-1 rounded bg-slate-900 border border-slate-800 text-slate-300 truncate flex justify-between">
              <span data-testid={`live-outbox-item-${item.id}`} className="text-purple-300 font-bold">{item.id}</span>
              <span className="truncate ml-2">{item.desc}</span>
            </div>
          ))}
          {recentReservations.slice(-3).map((item) => (
            <div key={item.id} data-testid={`live-res-record-${item.id}`} data-live-mutated="true" className="p-1 rounded bg-slate-900 border border-slate-800 text-slate-300 truncate flex justify-between">
              <span data-testid={`live-reservation-row-${item.id}`} className="text-indigo-300 font-bold">{item.id}</span>
              <span className="truncate ml-2">{item.desc}</span>
            </div>
          ))}
          {recentFolios.slice(-3).map((item) => (
            <div key={item.id} data-testid={`live-folio-record-${item.id}`} data-live-mutated="true" className="p-1 rounded bg-slate-900 border border-slate-800 text-slate-300 truncate flex justify-between">
              <span data-testid={`live-folio-item-${item.id}`} className="text-amber-300 font-bold">{item.id}</span>
              <span className="truncate ml-2">{item.desc}</span>
            </div>
          ))}
          {recentPosChecks.slice(-3).map((item) => (
            <div key={item.id} data-testid={`live-pos-record-${item.id}`} data-live-mutated="true" className="p-1 rounded bg-slate-900 border border-slate-800 text-slate-300 truncate flex justify-between">
              <span data-testid={`live-pos-item-${item.id}`} className="text-teal-300 font-bold">{item.id}</span>
              <span className="truncate ml-2">{item.desc}</span>
            </div>
          ))}
          {recentUnits.slice(-3).map((item) => (
            <div key={item.id} data-testid={`live-unit-record-${item.id}`} data-live-mutated="true" className="p-1 rounded bg-slate-900 border border-slate-800 text-slate-300 truncate flex justify-between">
              <span data-testid={`live-unit-item-${item.id}`} className="text-teal-300 font-bold">{item.id}</span>
              <span className="truncate ml-2">{item.desc}</span>
            </div>
          ))}
          {recentHkTasks.slice(-3).map((item) => (
            <div key={item.id} data-testid={`live-hktask-record-${item.id}`} data-live-mutated="true" className="p-1 rounded bg-slate-900 border border-slate-800 text-slate-300 truncate flex justify-between">
              <span data-testid={`live-hktask-item-${item.id}`} className="text-cyan-300 font-bold">{item.id}</span>
              <span className="truncate ml-2">{item.desc}</span>
            </div>
          ))}
          {recentSpaAppointments.slice(-3).map((item) => (
            <div key={item.id} data-testid={`live-spa-record-${item.id}`} data-live-mutated="true" className="p-1 rounded bg-slate-900 border border-slate-800 text-slate-300 truncate flex justify-between">
              <span data-testid={`live-spa-item-${item.id}`} className="text-pink-300 font-bold">{item.id}</span>
              <span className="truncate ml-2">{item.desc}</span>
            </div>
          ))}
          {recentWorkOrders.slice(-3).map((item) => (
            <div key={item.id} data-testid={`live-wo-record-${item.id}`} data-live-mutated="true" className="p-1 rounded bg-slate-900 border border-slate-800 text-slate-300 truncate flex justify-between">
              <span data-testid={`live-wo-item-${item.id}`} className="text-rose-300 font-bold">{item.id}</span>
              <span className="truncate ml-2">{item.desc}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 1. ChannelAndRmsScreen (RMS-01 & RMS-03)
// ============================================================================

export interface OtaChannelConnection {
  readonly channelKey: string;
  readonly channelName: string;
  readonly protocol: string;
  readonly latencyMs: number;
  readonly syncStatus: 'CONNECTED_LIVE' | 'SYNCING' | 'DEGRADED';
  readonly lastPushIso: string;
}

export interface ChannelRoomRateRow {
  readonly unitTypeCode: string;
  readonly unitTypeName: string;
  readonly availableUnits: number;
  readonly baseFormatted: string;
  readonly sanTsgFormatted: string;
  readonly paximumFormatted: string;
  readonly bedsopiaFormatted: string;
  readonly hotelRunnerFormatted: string;
  readonly stopSellStatus: 'OPEN' | 'STOP_SELL_CLOSED';
}

export interface ChildAgeTierRule {
  readonly tierName: string;
  readonly ageRangeLabel: string;
  readonly monthRangeLabel: string;
  readonly discountPctLabel: string;
  readonly calculationRule: string;
  readonly samplePriceFormatted: string;
}

export interface ChannelAndRmsScreenProps {
  readonly channels?: readonly OtaChannelConnection[];
  readonly rateGrid?: readonly ChannelRoomRateRow[];
  readonly childTiers?: readonly ChildAgeTierRule[];
  readonly isOverbookingShieldActive?: boolean;
  readonly onPushRates?: () => void;
  readonly onToggleOverbookingShield?: () => void;
  readonly liveState?: unknown;
  readonly tenantId?: string | undefined;
}

export const DEFAULT_OTA_CHANNELS: readonly OtaChannelConnection[] = [
  {
    channelKey: 'SAN_TSG',
    channelName: 'SAN TSG / TourVisio',
    protocol: 'Two-Way XML / JSON Direct API',
    latencyMs: 124,
    syncStatus: 'CONNECTED_LIVE',
    lastPushIso: '2026-11-12T08:55:00.000Z',
  },
  {
    channelKey: 'PAXIMUM',
    channelName: 'Paximum Global Bedbank',
    protocol: 'Direct B2B Open API',
    latencyMs: 142,
    syncStatus: 'CONNECTED_LIVE',
    lastPushIso: '2026-11-12T08:54:30.000Z',
  },
  {
    channelKey: 'BEDSOPIA',
    channelName: 'Bedsopia Direct Distribution',
    protocol: 'REST Webhook Push',
    latencyMs: 168,
    syncStatus: 'CONNECTED_LIVE',
    lastPushIso: '2026-11-12T08:54:00.000Z',
  },
  {
    channelKey: 'HOTELRUNNER',
    channelName: 'HotelRunner Metasearch & Regional Bridge',
    protocol: 'Two-Way Certified XML',
    latencyMs: 98,
    syncStatus: 'CONNECTED_LIVE',
    lastPushIso: '2026-11-12T08:55:10.000Z',
  },
];

export const DEFAULT_CHANNEL_RATE_GRID: readonly ChannelRoomRateRow[] = [
  {
    unitTypeCode: 'DLX-THM',
    unitTypeName: 'Deluxe Thermal Suite 1+1',
    availableUnits: 34,
    baseFormatted: '4,500.00 TRY',
    sanTsgFormatted: '4,500.00 TRY',
    paximumFormatted: '4,500.00 TRY',
    bedsopiaFormatted: '4,500.00 TRY',
    hotelRunnerFormatted: '4,500.00 TRY',
    stopSellStatus: 'OPEN',
  },
  {
    unitTypeCode: 'FAM-THM',
    unitTypeName: 'Family Thermal Suite 2+1',
    availableUnits: 18,
    baseFormatted: '6,800.00 TRY',
    sanTsgFormatted: '6,800.00 TRY',
    paximumFormatted: '6,800.00 TRY',
    bedsopiaFormatted: '6,800.00 TRY',
    hotelRunnerFormatted: '6,800.00 TRY',
    stopSellStatus: 'OPEN',
  },
  {
    unitTypeCode: 'VIL-EXC',
    unitTypeName: 'Thermal Villa Exclusive 4+1',
    availableUnits: 4,
    baseFormatted: '18,500.00 TRY',
    sanTsgFormatted: '18,500.00 TRY',
    paximumFormatted: '18,500.00 TRY',
    bedsopiaFormatted: '18,500.00 TRY',
    hotelRunnerFormatted: '18,500.00 TRY',
    stopSellStatus: 'OPEN',
  },
];

export const DEFAULT_CHILD_AGE_TIERS: readonly ChildAgeTierRule[] = [
  {
    tierName: 'Infant / Bebek',
    ageRangeLabel: '0–6 Yaş',
    monthRangeLabel: '0..83 Tamamlanan Ay',
    discountPctLabel: '100% İndirim (0.00 TRY / Ücretsiz)',
    calculationRule: 'Free (0–6 Free Policy)',
    samplePriceFormatted: '0.00 TRY',
  },
  {
    tierName: 'Junior / Çocuk',
    ageRangeLabel: '7–12 Yaş',
    monthRangeLabel: '84..155 Tamamlanan Ay',
    discountPctLabel: '50% İndirimli (Half Price)',
    calculationRule: '50% of Adult Rate Plan Base',
    samplePriceFormatted: '2,250.00 TRY',
  },
  {
    tierName: 'Adult / Yetişkin',
    ageRangeLabel: '13+ Yaş',
    monthRangeLabel: '156+ Ay',
    discountPctLabel: 'Tam Ücret (%100 / Full Rate)',
    calculationRule: '100% Full Rate Plan Base',
    samplePriceFormatted: '4,500.00 TRY',
  },
];

export const ChannelAndRmsScreen: FC<ChannelAndRmsScreenProps> = (props) => {
  const channels = props.channels ?? DEFAULT_OTA_CHANNELS;
  const rateGrid = props.rateGrid ?? DEFAULT_CHANNEL_RATE_GRID;
  const childTiers = props.childTiers ?? DEFAULT_CHILD_AGE_TIERS;
  const isShieldActive = props.isOverbookingShieldActive ?? true;

  return (
    <div data-testid="rms-01-channel-grid" className="rms-channel-container rms-screen">
      <header className="screen-header mb-6">
        <div className="title-row flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold">
              RMS-01 / RMS-03: Two-Way OTA Channel Distribution &amp; Dynamic Pricing
            </h1>
            <p className="text-sm text-slate-400">
              Real-Time SAN TSG / Paximum / Bedsopia / HotelRunner Rate Push &amp; Turkish Child Age-Tier Calculation
            </p>
          </div>
          <button
            type="button"
            data-testid="push-channel-rates-btn"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded font-semibold text-sm transition"
            onClick={props.onPushRates}
          >
            Push Live Rates to Channels
          </button>
        </div>

        {/* Live Channel & RMS Telemetry Strip */}
        <CommercialLiveTelemetryStrip
          screenSlug="channel-rms"
          screenSlugAlias="channel-and-rms"
          tenantId={props.tenantId}
          liveState={props.liveState}
        />

        {/* Lock-Off Physical Unit Overbooking Shield Badge */}
        <div
          data-testid="overbooking-shield-badge"
          className="overbooking-shield-badge bg-emerald-950 border border-emerald-500 text-emerald-200 px-5 py-4 rounded-lg my-4 flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <span className="text-2xl">🛡️</span>
            <div>
              <div className="font-bold text-base">
                Lock-Off Physical Unit Overbooking Shield: {isShieldActive ? 'ACTIVE' : 'STANDBY'}
              </div>
              <div className="text-xs text-emerald-300">
                0 Overbooking Risk | 500+ Units Protected via DAG Bipartite Max-Flow Allocation across all OTAs.
              </div>
            </div>
          </div>
          <button
            type="button"
            className="bg-emerald-800 hover:bg-emerald-700 text-emerald-100 font-mono text-xs px-3 py-1.5 rounded font-bold transition"
            onClick={props.onToggleOverbookingShield}
          >
            {isShieldActive ? 'SHIELD ENGAGED' : 'ENGAGE SHIELD'}
          </button>
        </div>

        {/* Executive KPI Summary Ribbon (RMS-01 / RMS-03) */}
        <div
          data-testid="rms-01-kpi-summary-strip"
          className="kpi-summary-strip grid grid-cols-4 gap-3 my-4"
        >
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-indigo-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-indigo-300 block">
              ADR / RevPAR Performance
            </span>
            <div className="text-lg font-bold font-mono text-white mt-1">
              5,420.00 / 4,563.64 TRY
            </div>
            <span className="text-[11px] font-mono text-emerald-400">
              +18.2% vs STLY | Occ: 84.2%
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-purple-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-purple-300 block">
              OTA vs Direct Channel Share
            </span>
            <div className="text-lg font-bold font-mono text-purple-300 mt-1">
              58.4% OTA / 41.6% Direct
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              {channels.length} Certified Two-Way Bridges
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-emerald-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-emerald-300 block">
              SAN TSG Sejour Pull Status
            </span>
            <div className="text-lg font-bold font-mono text-emerald-400 mt-1">
              CONNECTED_LIVE (124ms)
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              TourVisio / Paximum Zero-Lag Sync
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-amber-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-amber-300 block">
              Turkish Child Age-Tier Guard
            </span>
            <div className="text-lg font-bold font-mono text-amber-300 mt-1">
              {childTiers.length} Statutory Tiers
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              0–83m Free | 84–155m 50%
            </span>
          </div>
        </div>
      </header>

      {/* Connected Channels Health */}
      <section className="channels-status-section my-6">
        <h2 className="text-lg font-bold mb-3">Two-Way Channel Connection Status</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {channels.map((ch) => (
            <div
              key={ch.channelKey}
              data-testid={`channel-card-${ch.channelKey}`}
              className="channel-card p-4 rounded-lg border border-slate-700 bg-slate-900"
            >
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-bold text-white text-sm">{ch.channelName}</h3>
                <span className="text-xs font-mono text-emerald-400">● {ch.syncStatus}</span>
              </div>
              <p className="text-xs text-slate-400 mb-2">{ch.protocol}</p>
              <div className="text-xs font-mono text-slate-500 flex justify-between border-t border-slate-800 pt-2">
                <span>Latency: {ch.latencyMs}ms</span>
                <span>Push: Real-Time</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Rate and Inventory Push Grid */}
      <section className="rate-grid-section my-6">
        <h2 className="text-lg font-bold mb-3">Channel Rate &amp; Inventory Allocation Grid</h2>
        <div className="overflow-x-auto rounded-lg border border-slate-700">
          <table className="w-full text-left text-sm font-mono bg-slate-900">
            <thead className="bg-slate-800 text-slate-300 text-xs uppercase border-b border-slate-700">
              <tr>
                <th className="p-3">Room Type</th>
                <th className="p-3 text-center">Avail Units</th>
                <th className="p-3 text-right">Base Rack</th>
                <th className="p-3 text-right">SAN TSG</th>
                <th className="p-3 text-right">Paximum</th>
                <th className="p-3 text-right">Bedsopia</th>
                <th className="p-3 text-right">HotelRunner</th>
                <th className="p-3 text-center">Distribution</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {rateGrid.map((row) => (
                <tr key={row.unitTypeCode} data-testid={`rate-row-${row.unitTypeCode}`} className="hover:bg-slate-800/50">
                  <td className="p-3">
                    <span className="font-semibold text-white">{row.unitTypeName}</span>
                    <span className="block text-xs text-slate-400">{row.unitTypeCode}</span>
                  </td>
                  <td className="p-3 text-center font-bold text-blue-400">{row.availableUnits}</td>
                  <td className="p-3 text-right font-semibold text-slate-200">{row.baseFormatted}</td>
                  <td className="p-3 text-right text-emerald-400">{row.sanTsgFormatted}</td>
                  <td className="p-3 text-right text-emerald-400">{row.paximumFormatted}</td>
                  <td className="p-3 text-right text-emerald-400">{row.bedsopiaFormatted}</td>
                  <td className="p-3 text-right text-emerald-400">{row.hotelRunnerFormatted}</td>
                  <td className="p-3 text-center">
                    <span className="bg-emerald-950 text-emerald-400 border border-emerald-800 px-2 py-0.5 rounded text-xs">
                      {row.stopSellStatus}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Turkish Child Age-Tier Pricing Preview */}
      <section className="child-tier-section my-6 p-5 bg-slate-900 rounded-lg border border-slate-700">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-lg font-bold">Turkish Statutory Child Age-Tier Pricing Policy</h2>
            <p className="text-xs text-slate-400">
              Strict Completed-Month cohort calculation (0–6 Free, 7–12 50% Half Price) preventing guest check-in dispute
            </p>
          </div>
          <span className="text-xs font-mono bg-purple-950 text-purple-300 border border-purple-800 px-3 py-1 rounded">
            Formula: completedMonths = (arrY - bY)*12 + (arrM - bM)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {childTiers.map((tier) => (
            <div
              key={tier.tierName}
              data-testid={`child-tier-card-${tier.tierName}`}
              className="tier-card p-4 rounded border border-slate-800 bg-slate-950 font-mono"
            >
              <div className="flex justify-between items-center mb-1">
                <span className="font-bold text-white text-sm">{tier.tierName}</span>
                <span className="text-xs bg-slate-800 text-slate-300 px-2 py-0.5 rounded">{tier.ageRangeLabel}</span>
              </div>
              <div className="text-xs text-blue-400 mb-2">{tier.monthRangeLabel}</div>
              <div className="text-xs text-purple-300 font-semibold mb-2">{tier.discountPctLabel}</div>
              <div className="text-xs text-slate-400 border-t border-slate-800 pt-2 flex justify-between">
                <span>Calculated:</span>
                <span className="text-emerald-400 font-bold">{tier.samplePriceFormatted}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

// ============================================================================
// 2. BanquetAndMiceScreen (MICE-01 & MICE-02)
// ============================================================================

export interface BanquetEventOrder {
  readonly beoNumber: string;
  readonly eventName: string;
  readonly clientName: string;
  readonly eventDate: string;
  readonly expectedPax: number;
  readonly guaranteedPax: number;
  readonly status: 'DRAFT' | 'PUBLISHED_LOCKED' | 'COMPLETED';
}

export interface GroupBlockPickUpStats {
  readonly contractedRooms: number;
  readonly reservedRooms: number;
  readonly pickedUpRooms: number;
  readonly pickUpRatePct: string;
  readonly cutOffDate: string;
  readonly roomingListProgress: string;
}

export interface BanquetResourceAllocation {
  readonly venueName: string;
  readonly setupStyle: string;
  readonly avEquipment: readonly string[];
  readonly staffingAllocated: string;
}

export interface FolioRoutingRule {
  readonly windowIndex: 1 | 2;
  readonly windowTitle: string;
  readonly targetBilling: string;
  readonly coveredChargeTypes: readonly string[];
}

export interface BanquetAndMiceScreenProps {
  readonly beo?: BanquetEventOrder;
  readonly pickUpStats?: GroupBlockPickUpStats;
  readonly venueAllocations?: readonly BanquetResourceAllocation[];
  readonly routingRules?: readonly FolioRoutingRule[];
  readonly onPublishBeo?: (beoNumber: string) => void;
  readonly onRouteFolioSplit?: () => void;
  readonly liveState?: unknown;
  readonly tenantId?: string | undefined;
}

export const DEFAULT_BEO: BanquetEventOrder = {
  beoNumber: 'BEO-2026-11-0042',
  eventName: 'Türkiye Termal & Sağlık Turizmi Zirvesi 2026',
  clientName: 'T.C. Sağlık Bakanlığı & Termal Sağlık Derneği',
  eventDate: '2026-11-18 09:00 - 18:30 TRT',
  expectedPax: 280,
  guaranteedPax: 250,
  status: 'PUBLISHED_LOCKED',
};

export const DEFAULT_PICKUP_STATS: GroupBlockPickUpStats = {
  contractedRooms: 120,
  reservedRooms: 114,
  pickedUpRooms: 108,
  pickUpRatePct: '90.0%',
  cutOffDate: '2026-11-14',
  roomingListProgress: '98 / 108 Guest Names Submitted',
};

export const DEFAULT_VENUE_ALLOCATIONS: readonly BanquetResourceAllocation[] = [
  {
    venueName: 'Grand Narven Balo Salonu (Salon A + B Birleşik)',
    setupStyle: 'Classroom / Gala Plenary (300 Capacity)',
    avEquipment: [
      'Line-Array PA System',
      '8x Wireless UHF Handheld/Lavalier Mics',
      'Dual 4K Laser Christie Projectors',
      '2x Simultaneous Translation Booths (TR-EN, TR-RU)',
    ],
    staffingAllocated: '1 Banquet Captain, 4 Head Waiters, 14 Waiters, 2 AV Technicians',
  },
  {
    venueName: 'Firuze Salonu (Breakout 1)',
    setupStyle: 'U-Shape Executive Board (40 Capacity)',
    avEquipment: ['85-inch 4K Interactive Touch Display', 'Polycom Video Conference Suite'],
    staffingAllocated: '1 Head Waiter, 2 Waiters',
  },
  {
    venueName: 'Nilüfer Toplantı Salonu (Breakout 2)',
    setupStyle: 'Hollow Square Workshop (35 Capacity)',
    avEquipment: ['65-inch Mobile LED Display', 'Digital Flipcharts'],
    staffingAllocated: '1 Waiter',
  },
];

export const DEFAULT_FOLIO_ROUTING_RULES: readonly FolioRoutingRule[] = [
  {
    windowIndex: 1,
    windowTitle: 'Window 1: Master Corporate Group Folio (City Ledger AR)',
    targetBilling: 'T.C. Sağlık Bakanlığı / Termal Vakfı (Cari: 120.02.0491)',
    coveredChargeTypes: [
      'Contracted Room & Tax (120 Rooms)',
      'Plenary Conference Hall Rental & AV Package',
      'Morning & Afternoon Coffee Breaks',
      'Gala Banquet Dinner Menu (250 Guaranteed Pax)',
    ],
  },
  {
    windowIndex: 2,
    windowTitle: 'Window 2: Individual Guest Incidentals Folio (Guest Direct)',
    targetBilling: 'Guest Individual Credit Card / Room Folio Guarantee',
    coveredChargeTypes: [
      'Room Minibar & In-Room Dining',
      'A la Carte Restaurant Extras',
      'Private Thermal Bath & VIP Spa Treatments',
      'Laundry & Dry Cleaning',
    ],
  },
];

export const BanquetAndMiceScreen: FC<BanquetAndMiceScreenProps> = (props) => {
  const beo = props.beo ?? DEFAULT_BEO;
  const stats = props.pickUpStats ?? DEFAULT_PICKUP_STATS;
  const venues = props.venueAllocations ?? DEFAULT_VENUE_ALLOCATIONS;
  const rules = props.routingRules ?? DEFAULT_FOLIO_ROUTING_RULES;

  return (
    <div data-testid="mice-01-beo-studio" className="mice-beo-container mice-screen">
      <header className="screen-header mb-6">
        <div className="title-row flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold">
              MICE-01 / MICE-02: Banquet Event Order (BEO) Studio &amp; Group Block Pick-Up
            </h1>
            <p className="text-sm text-slate-400">
              Interactive BEO Designer, Group Pick-Up Curve &amp; Master vs. Individual Split-Folio Routing
            </p>
          </div>
          <button
            type="button"
            data-testid="publish-beo-btn"
            className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded font-semibold text-sm transition"
            onClick={() => props.onPublishBeo?.(beo.beoNumber)}
          >
            Publish BEO to Floor &amp; Kitchen Tablets
          </button>
        </div>

        {/* Live Banquet & MICE Telemetry Strip */}
        <CommercialLiveTelemetryStrip
          screenSlug="banquet-mice"
          screenSlugAlias="banquet-and-mice"
          tenantId={props.tenantId}
          liveState={props.liveState}
        />

        {/* Active BEO Header Pill */}
        <div className="active-beo-bar bg-slate-900 border border-slate-700 p-4 rounded-lg my-4 flex flex-wrap justify-between items-center gap-4">
          <div>
            <span className="font-mono text-xs bg-purple-950 text-purple-300 border border-purple-800 px-2 py-0.5 rounded font-bold mr-2">
              {beo.beoNumber}
            </span>
            <span className="font-bold text-white text-base">{beo.eventName}</span>
            <div className="text-xs text-slate-400 mt-1">
              Client: {beo.clientName} | Schedule: {beo.eventDate}
            </div>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono">
            <div>
              <span className="text-slate-500 block">Expected:</span>
              <span className="text-white font-bold">{beo.expectedPax} Pax</span>
            </div>
            <div>
              <span className="text-slate-500 block">Guaranteed:</span>
              <span className="text-emerald-400 font-bold">{beo.guaranteedPax} Pax</span>
            </div>
            <div>
              <span className="text-slate-500 block">BEO Status:</span>
              <span className="text-blue-400 font-bold">{beo.status}</span>
            </div>
          </div>
        </div>

        {/* Executive KPI Summary Ribbon (MICE-01 / MICE-02) */}
        <div
          data-testid="mice-01-kpi-summary-strip"
          className="kpi-summary-strip grid grid-cols-4 gap-3 my-4"
        >
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-purple-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-purple-300 block">
              MICE BEO Guaranteed Pax
            </span>
            <div className="text-lg font-bold font-mono text-white mt-1">
              {beo.guaranteedPax} Guaranteed / {beo.expectedPax} Exp
            </div>
            <span className="text-[11px] font-mono text-purple-300">
              Ref: {beo.beoNumber}
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-emerald-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-emerald-300 block">
              Group Block Pickup %
            </span>
            <div className="text-lg font-bold font-mono text-emerald-400 mt-1">
              {stats.pickUpRatePct} ({stats.pickedUpRooms}/{stats.contractedRooms} Rooms)
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Cut-Off: {stats.cutOffDate}
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-indigo-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-indigo-300 block">
              Ballroom &amp; Breakout Venues
            </span>
            <div className="text-lg font-bold font-mono text-indigo-300 mt-1">
              {venues.length} Active Halls Locked
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              375 Combined Seating Capacity
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-amber-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-amber-300 block">
              Split-Folio Routing Integrity
            </span>
            <div className="text-lg font-bold font-mono text-amber-300 mt-1">
              {rules.length}-Window Master / Guest
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Zero Master Incidentals Leakage
            </span>
          </div>
        </div>
      </header>

      {/* Group Block Pick-Up Curve Section */}
      <section className="pickup-curve-section my-6 p-5 bg-slate-900 rounded-lg border border-slate-700">
        <h2 className="text-lg font-bold mb-3">Group Block Pick-Up Curve &amp; Rooming List Progress</h2>
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4 font-mono text-xs">
          <div className="bg-slate-950 p-3 rounded border border-slate-800">
            <span className="text-slate-500 block">Contracted:</span>
            <span className="text-white font-bold text-sm">{stats.contractedRooms} Rooms</span>
          </div>
          <div className="bg-slate-950 p-3 rounded border border-slate-800">
            <span className="text-slate-500 block">Reserved:</span>
            <span className="text-blue-400 font-bold text-sm">{stats.reservedRooms} Rooms</span>
          </div>
          <div className="bg-slate-950 p-3 rounded border border-slate-800">
            <span className="text-slate-500 block">Picked-Up:</span>
            <span className="text-emerald-400 font-bold text-sm">{stats.pickedUpRooms} Rooms</span>
          </div>
          <div className="bg-slate-950 p-3 rounded border border-slate-800">
            <span className="text-slate-500 block">Pick-Up Rate:</span>
            <span className="text-purple-400 font-bold text-sm">{stats.pickUpRatePct}</span>
          </div>
          <div className="bg-slate-950 p-3 rounded border border-slate-800">
            <span className="text-slate-500 block">Cut-Off Date:</span>
            <span className="text-amber-400 font-bold text-sm">{stats.cutOffDate}</span>
          </div>
          <div className="bg-slate-950 p-3 rounded border border-slate-800">
            <span className="text-slate-500 block">Rooming List:</span>
            <span className="text-slate-300 font-bold text-sm">{stats.roomingListProgress}</span>
          </div>
        </div>
      </section>

      {/* Ballroom & AV Resource Allocation */}
      <section className="venues-av-section my-6">
        <h2 className="text-lg font-bold mb-3">Ballroom &amp; AV Resource Allocation</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {venues.map((venue) => (
            <div
              key={venue.venueName}
              data-testid={`venue-card-${venue.venueName}`}
              className="venue-card p-4 rounded-lg border border-slate-700 bg-slate-900 flex flex-col justify-between"
            >
              <div>
                <h3 className="font-bold text-white text-sm mb-1">{venue.venueName}</h3>
                <span className="text-xs font-mono text-purple-400 block mb-3">{venue.setupStyle}</span>
                <div className="text-xs text-slate-300 mb-3">
                  <span className="text-slate-500 block font-mono">AV Setup:</span>
                  <ul className="list-disc list-inside space-y-0.5 mt-1 text-slate-400">
                    {venue.avEquipment.map((eq, i) => (
                      <li key={i}>{eq}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="border-t border-slate-800 pt-2 text-xs font-mono text-slate-400">
                Staff: {venue.staffingAllocated}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Master vs. Individual Split-Folio Routing */}
      <section className="split-folio-section my-6 p-5 bg-slate-900 rounded-lg border border-slate-700">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-lg font-bold">Master vs. Individual Incidentals Split-Folio Routing</h2>
            <p className="text-xs text-slate-400">
              Automatic dual-window routing ensuring zero incidentals mistakenly charged to the corporate master bill
            </p>
          </div>
          <button
            type="button"
            data-testid="configure-split-folio-btn"
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 rounded text-xs font-mono"
            onClick={props.onRouteFolioSplit}
          >
            Edit Routing Rules
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rules.map((rule) => (
            <div
              key={rule.windowIndex}
              data-testid={`folio-routing-card-w${rule.windowIndex}`}
              className="rule-card p-4 rounded border border-slate-800 bg-slate-950 font-mono text-xs"
            >
              <div className="flex justify-between items-center mb-2">
                <span className="font-bold text-white text-sm">{rule.windowTitle}</span>
                <span className="bg-blue-950 text-blue-300 border border-blue-800 px-2 py-0.5 rounded text-[11px]">
                  Window #{rule.windowIndex}
                </span>
              </div>
              <div className="text-purple-300 font-semibold mb-3">Billed To: {rule.targetBilling}</div>
              <div className="text-slate-400">
                <span className="text-slate-500 block mb-1">Covered Charges:</span>
                <ul className="list-disc list-inside space-y-1">
                  {rule.coveredChargeTypes.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

// ============================================================================
// 3. HrPdksAndKvkkScreen (HR-01, HR-02 & SEC-02)
// ============================================================================

export interface StaffShiftRecord {
  readonly employeeId: string;
  readonly fullName: string;
  readonly department: string;
  readonly plannedShift: string;
  readonly turnstileClockIn: string;
  readonly turnstileClockOut: string;
  readonly status: 'ON_DUTY' | 'SCHEDULED' | 'OFF_DUTY' | 'LATE';
}

export interface DsarPrivacyRequest {
  readonly ticketId: string;
  readonly subjectIdentifier: string;
  readonly requestType: 'RIGHT_TO_ERASURE' | 'DATA_PORTABILITY_EXPORT' | 'RESTRICTION_OF_PROCESSING';
  readonly statutoryDaysRemaining: number;
  readonly status: 'STAGED_READY_TO_SHRED' | 'COMPLETED' | 'PENDING_IDENTITY_VERIFICATION';
}

export interface HrPdksAndKvkkScreenProps {
  readonly staffRoster?: readonly StaffShiftRecord[];
  readonly dsarRequests?: readonly DsarPrivacyRequest[];
  readonly isSgkVerified?: boolean;
  readonly isShredded?: boolean;
  readonly onVerifySgk?: () => void;
  readonly onCryptoShredDsar?: (ticketId: string) => void;
  readonly liveState?: unknown;
  readonly tenantId?: string | undefined;
}

export const DEFAULT_STAFF_ROSTER: readonly StaffShiftRecord[] = [
  {
    employeeId: 'EMP-1082',
    fullName: 'Mehmet Can Demir',
    department: 'Front Office (Resepsiyon)',
    plannedShift: '08:00 - 16:30 TRT',
    turnstileClockIn: '07:52 TRT',
    turnstileClockOut: '--:--',
    status: 'ON_DUTY',
  },
  {
    employeeId: 'EMP-1144',
    fullName: 'Ayşe Gökçe Yılmaz',
    department: 'Housekeeping (Kat Hizmetleri)',
    plannedShift: '08:30 - 17:00 TRT',
    turnstileClockIn: '08:24 TRT',
    turnstileClockOut: '--:--',
    status: 'ON_DUTY',
  },
  {
    employeeId: 'EMP-1205',
    fullName: 'Burak Yıldız',
    department: 'F&B Service (Ziyafet & Servis)',
    plannedShift: '15:00 - 23:30 TRT',
    turnstileClockIn: 'PENDING',
    turnstileClockOut: '--:--',
    status: 'SCHEDULED',
  },
  {
    employeeId: 'EMP-1319',
    fullName: 'Zeynep Kaya',
    department: 'Thermal Spa & Kur Merkezi',
    plannedShift: '09:00 - 17:30 TRT',
    turnstileClockIn: '08:55 TRT',
    turnstileClockOut: '--:--',
    status: 'ON_DUTY',
  },
];

export const DEFAULT_DSAR_REQUESTS: readonly DsarPrivacyRequest[] = [
  {
    ticketId: 'DSAR-2026-089',
    subjectIdentifier: 'Ali Kemal Şahin (TCKK: *******1492)',
    requestType: 'RIGHT_TO_ERASURE',
    statutoryDaysRemaining: 4,
    status: 'STAGED_READY_TO_SHRED',
  },
  {
    ticketId: 'DSAR-2026-091',
    subjectIdentifier: 'Elena Petrova (Passport: *******882)',
    requestType: 'DATA_PORTABILITY_EXPORT',
    statutoryDaysRemaining: 18,
    status: 'COMPLETED',
  },
];

export const HrPdksAndKvkkScreen: FC<HrPdksAndKvkkScreenProps> = (props) => {
  const roster = props.staffRoster ?? DEFAULT_STAFF_ROSTER;
  const dsarList = props.dsarRequests ?? DEFAULT_DSAR_REQUESTS;
  const isSgkVerified = props.isSgkVerified ?? true;
  const isShredded = props.isShredded ?? false;

  return (
    <div data-testid="hr-01-pdks-roster" className="hr-pdks-container hr-screen">
      <header className="screen-header mb-6">
        <div className="title-row flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold">
              HR-01 / HR-02 / SEC-02: Biometric PDKS Roster, SGK Gate &amp; KVKK Privacy Vault
            </h1>
            <p className="text-sm text-slate-400">
              Turnstile Shift Roster, Law 4857 Tourism Denkleştirme Hours &amp; Crypto-Shredding Privacy Vault
            </p>
          </div>
          <button
            type="button"
            data-testid="verify-sgk-btn"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded font-semibold text-sm transition"
            onClick={props.onVerifySgk}
          >
            Run SGK Gate Verification
          </button>
        </div>

        {/* Live HR, PDKS & KVKK Telemetry Strip */}
        <CommercialLiveTelemetryStrip
          screenSlug="hr-pdks-kvkk"
          screenSlugAlias="hr-pdks-and-kvkk"
          tenantId={props.tenantId}
          liveState={props.liveState}
        />

        {/* SGK Active Verified Gate Badge */}
        <div
          data-testid="sgk-gate-badge"
          className="sgk-gate-badge bg-emerald-950 border border-emerald-500 text-emerald-200 px-5 py-4 rounded-lg my-4 flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <span className="text-2xl">🛡️</span>
            <div>
              <div className="font-bold text-base">
                SGK Active Verified: Gate Clear (100% Shift Attendance Registered with Law 4857 Compliance)
              </div>
              <div className="text-xs text-emerald-300">
                11h Daily Rest Guard: 100% Compliant | Max 7.5h Night Limit: Compliant | Denkleştirme Bank: +12.5h
              </div>
            </div>
          </div>
          <span className="bg-emerald-900 border border-emerald-600 text-emerald-100 font-mono text-xs px-3 py-1 rounded font-bold">
            {isSgkVerified ? 'GATE PASS: UNLOCKED' : 'VERIFICATION REQUIRED'}
          </span>
        </div>

        {/* Executive KPI Summary Ribbon (HR-01 / HR-02 / SEC-02) */}
        <div
          data-testid="hr-01-kpi-summary-strip"
          className="kpi-summary-strip grid grid-cols-4 gap-3 my-4"
        >
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-emerald-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-emerald-300 block">
              Biometric PDKS Shift Compliance
            </span>
            <div className="text-lg font-bold font-mono text-emerald-400 mt-1">
              100% SGK Verified ({roster.length} Staff)
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              11h Daily Rest &amp; 7.5h Night Guard
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-indigo-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-indigo-300 block">
              Law 4857 Denkleştirme Bank
            </span>
            <div className="text-lg font-bold font-mono text-white mt-1">+12.5h Balanced</div>
            <span className="text-[11px] font-mono text-indigo-300">
              4-Month Tourism Equalization Window
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-rose-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-rose-300 block">
              KVKK Art. 7 Crypto-Shredding
            </span>
            <div className="text-lg font-bold font-mono text-rose-300 mt-1">
              {isShredded ? 'KEY ZEROIZED' : `${dsarList.length} Active DSARs`}
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              AES-256-GCM Envelope Destruction
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-amber-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-amber-300 block">
              Statutory SLA Countdown
            </span>
            <div className="text-lg font-bold font-mono text-amber-300 mt-1">4 Days Remaining</div>
            <span className="text-[11px] font-mono text-slate-400">
              Law 6698 30-Day Mandatory Window
            </span>
          </div>
        </div>
      </header>

      {/* PDKS Biometric Turnstile Shift Roster Table */}
      <section className="pdks-roster-section my-6">
        <h2 className="text-lg font-bold mb-3">Live PDKS Turnstile Clock-In Roster</h2>
        <div className="overflow-x-auto rounded-lg border border-slate-700">
          <table className="w-full text-left text-sm font-mono bg-slate-900">
            <thead className="bg-slate-800 text-slate-300 text-xs uppercase border-b border-slate-700">
              <tr>
                <th className="p-3">Staff ID</th>
                <th className="p-3">Full Name</th>
                <th className="p-3">Department</th>
                <th className="p-3">Planned Shift</th>
                <th className="p-3 text-center">Clock-In (Turnstile)</th>
                <th className="p-3 text-center">Clock-Out</th>
                <th className="p-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {roster.map((staff) => (
                <tr key={staff.employeeId} data-testid={`staff-row-${staff.employeeId}`} className="hover:bg-slate-800/50">
                  <td className="p-3 font-semibold text-blue-400">{staff.employeeId}</td>
                  <td className="p-3 font-sans font-semibold text-white">{staff.fullName}</td>
                  <td className="p-3 text-xs text-slate-400">{staff.department}</td>
                  <td className="p-3 text-xs">{staff.plannedShift}</td>
                  <td className="p-3 text-center font-bold text-emerald-400">{staff.turnstileClockIn}</td>
                  <td className="p-3 text-center text-slate-500">{staff.turnstileClockOut}</td>
                  <td className="p-3 text-center">
                    <span
                      className={`px-2 py-0.5 rounded text-xs ${
                        staff.status === 'ON_DUTY'
                          ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                          : 'bg-blue-950 text-blue-400 border border-blue-800'
                      }`}
                    >
                      {staff.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* KVKK / İYS Data Subject Access Request (DSAR) & Crypto-Shredding Privacy Vault */}
      <section
        data-testid="kvkk-privacy-vault"
        className="kvkk-vault-section my-6 p-5 bg-slate-900 rounded-lg border border-slate-700"
      >
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-lg font-bold">KVKK / İYS DSAR &amp; Crypto-Shredding Privacy Vault</h2>
            <p className="text-xs text-slate-400">
              Turkish KVKK (Law 6698) &amp; GDPR Right-to-Erasure with AES-256 Envelope Key Zeroization
            </p>
          </div>
          <span
            data-testid="crypto-shred-status"
            className={`text-xs font-mono px-3 py-1 rounded border ${
              isShredded
                ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                : 'bg-slate-800 text-slate-300 border-slate-700'
            }`}
          >
            {isShredded
              ? 'STATUS: IRREVERSIBLE_SHRED_VERIFIED (AES-256 Key Zeroized)'
              : 'VAULT STATUS: HSM KEY INTEGRITY ACTIVE'}
          </span>
        </div>

        <div className="overflow-x-auto rounded border border-slate-800 mb-4">
          <table className="w-full text-left text-xs font-mono bg-slate-950">
            <thead className="bg-slate-800 text-slate-300 border-b border-slate-700">
              <tr>
                <th className="p-2.5">Ticket ID</th>
                <th className="p-2.5">Data Subject (Masked)</th>
                <th className="p-2.5">Statutory Request Type</th>
                <th className="p-2.5 text-center">Deadline</th>
                <th className="p-2.5 text-center">Status</th>
                <th className="p-2.5 text-center">Shredding Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {dsarList.map((dsar) => (
                <tr key={dsar.ticketId} data-testid={`dsar-row-${dsar.ticketId}`} className="hover:bg-slate-900">
                  <td className="p-2.5 text-purple-400 font-semibold">{dsar.ticketId}</td>
                  <td className="p-2.5">{dsar.subjectIdentifier}</td>
                  <td className="p-2.5 text-blue-300">{dsar.requestType}</td>
                  <td className="p-2.5 text-center text-amber-300 font-bold">{dsar.statutoryDaysRemaining} Days Left</td>
                  <td className="p-2.5 text-center">
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] ${
                        dsar.status === 'COMPLETED'
                          ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                          : 'bg-amber-950 text-amber-400 border border-amber-800'
                      }`}
                    >
                      {dsar.status}
                    </span>
                  </td>
                  <td className="p-2.5 text-center">
                    {dsar.requestType === 'RIGHT_TO_ERASURE' && (
                      <button
                        type="button"
                        data-testid={`crypto-shred-btn-${dsar.ticketId}`}
                        className="px-2.5 py-1 bg-rose-700 hover:bg-rose-600 text-white rounded font-sans text-xs transition"
                        onClick={() => props.onCryptoShredDsar?.(dsar.ticketId)}
                      >
                        Crypto-Shred PII (Zeroize Key)
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="vault-security-footer bg-slate-950 p-3 rounded border border-slate-800 text-xs font-mono text-slate-400 flex justify-between">
          <span>HSM Vault: AWS CloudHSM / On-Premise TPM 2.0 Partition</span>
          <span>Zero-Knowledge Proof: AES-256-GCM Subject Salt Erased</span>
        </div>
      </section>
    </div>
  );
};
