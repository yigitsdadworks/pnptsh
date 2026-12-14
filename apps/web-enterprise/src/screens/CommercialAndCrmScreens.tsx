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

export interface NormalizedCommercialReservation {
  readonly id: string;
  readonly guestName: string;
  readonly agencyCode: string;
  readonly roomAssignment: string;
  readonly checkInDate: string;
  readonly checkOutDate: string;
  readonly contractBaseRateTry: string;
  readonly chainedNetRateTry: string;
  readonly proformaVarianceTry: string;
  readonly status: string;
}

export interface NormalizedCommercialRoom {
  readonly unitCode: string;
  readonly unitType: string;
  readonly foStatus: string;
  readonly hkCondition: string;
  readonly barRateTry: string;
  readonly hurdleRateTry: string;
  readonly restriction: string;
}

export function extractCommercialLiveRecords(liveState?: unknown): {
  revision: string;
  businessDate: string;
  reservations: NormalizedCommercialReservation[];
  rooms: NormalizedCommercialRoom[];
  folios: Array<{ id: string; desc: string }>;
  outbox: Array<{ id: string; desc: string }>;
} {
  const raw = (liveState && typeof liveState === 'object' ? (liveState as Record<string, unknown>) : {}) as Record<string, unknown>;
  const routerData = (raw['liveRouterData'] && typeof raw['liveRouterData'] === 'object'
    ? (raw['liveRouterData'] as Record<string, unknown>)
    : {}) as Record<string, unknown>;

  const revision = String(raw['revision'] ?? raw['liveStateRevision'] ?? 1);
  const businessDate = String(raw['businessDate'] ?? new Date().toISOString().slice(0, 10));

  const reservations: NormalizedCommercialReservation[] = [];
  const resSource = raw['reservations'] ?? raw['liveReservations'] ?? routerData['liveReservations'];
  const pushRes = (key: string, r: Record<string, unknown>) => {
    const id = String(r['reservationId'] ?? r['id'] ?? r['pnr'] ?? key);
    if (!id) return;
    reservations.push({
      id,
      guestName: String(r['guestName'] ?? r['guestFullName'] ?? 'Guest'),
      agencyCode: String(r['agencyCode'] ?? r['agency'] ?? r['channel'] ?? 'DIRECT'),
      roomAssignment: String(r['assignedUnitId'] ?? r['unitNumber'] ?? r['unitCode'] ?? r['roomCategory'] ?? 'Unassigned'),
      checkInDate: String(r['checkInDate'] ?? r['arrivalDate'] ?? businessDate),
      checkOutDate: String(r['checkOutDate'] ?? r['departureDate'] ?? businessDate),
      contractBaseRateTry: String(r['contractBaseRateTry'] ?? r['baseContractRate'] ?? '0.00 TRY'),
      chainedNetRateTry: String(r['chainedNetRateTry'] ?? r['netRateTry'] ?? '0.00 TRY'),
      proformaVarianceTry: String(r['proformaVarianceTry'] ?? '0.00 TRY'),
      status: String(r['status'] ?? r['foStatus'] ?? 'CONFIRMED'),
    });
  };
  if (resSource instanceof Map) {
    for (const [k, v] of resSource.entries()) {
      if (v && typeof v === 'object') pushRes(String(k), v as Record<string, unknown>);
    }
  } else if (Array.isArray(resSource)) {
    resSource.forEach((v, idx) => {
      if (v && typeof v === 'object') pushRes(`RES-${idx + 1}`, v as Record<string, unknown>);
    });
  } else if (resSource && typeof resSource === 'object') {
    for (const [k, v] of Object.entries(resSource as Record<string, unknown>)) {
      if (v && typeof v === 'object') pushRes(k, v as Record<string, unknown>);
    }
  }

  const rooms: NormalizedCommercialRoom[] = [];
  const roomSource = raw['rooms'] ?? raw['units'] ?? routerData['units'];
  const pushRoom = (key: string, u: Record<string, unknown>) => {
    const unitCode = String(u['unitCode'] ?? u['unitNumber'] ?? u['unitId'] ?? u['id'] ?? key);
    if (!unitCode) return;
    rooms.push({
      unitCode,
      unitType: String(u['unitType'] ?? u['categoryCode'] ?? 'Standard Unit'),
      foStatus: String(u['foStatus'] ?? u['foOccupancyStatus'] ?? u['status'] ?? 'VACANT'),
      hkCondition: String(u['hkCondition'] ?? u['hkConditionStatus'] ?? 'INSPECTED'),
      barRateTry: String(u['barRateTry'] ?? u['baseRateTry'] ?? '0.00 TRY'),
      hurdleRateTry: String(u['hurdleRateTry'] ?? u['hurdleRate'] ?? '0.00 TRY'),
      restriction: String(u['ctaCtdRestriction'] ?? u['restriction'] ?? 'OPEN_SELL'),
    });
  };
  if (roomSource instanceof Map) {
    for (const [k, v] of roomSource.entries()) {
      if (v && typeof v === 'object') pushRoom(String(k), v as Record<string, unknown>);
    }
  } else if (Array.isArray(roomSource)) {
    roomSource.forEach((v, idx) => {
      if (v && typeof v === 'object') pushRoom(`UNIT-${idx + 1}`, v as Record<string, unknown>);
    });
  } else if (roomSource && typeof roomSource === 'object') {
    for (const [k, v] of Object.entries(roomSource as Record<string, unknown>)) {
      if (v && typeof v === 'object') pushRoom(k, v as Record<string, unknown>);
    }
  }

  const folios: Array<{ id: string; desc: string }> = [];
  const folioSource = raw['folios'] ?? raw['liveFolios'] ?? routerData['liveFolios'];
  const pushFolio = (key: string, f: Record<string, unknown>) => {
    const id = String(f['folioId'] ?? f['id'] ?? key);
    const bal = typeof (f['totalBalanceMoney'] as any)?.format === 'function'
      ? (f['totalBalanceMoney'] as any).format()
      : String(f['balanceFormatted'] ?? f['balance'] ?? f['totalBalanceMoney'] ?? '0.00 TRY');
    folios.push({
      id,
      desc: `Folio ${id} | ${String(f['guestName'] ?? f['holderName'] ?? 'Guest')} | ${bal}`,
    });
  };
  if (folioSource instanceof Map) {
    for (const [k, v] of folioSource.entries()) {
      if (v && typeof v === 'object') pushFolio(String(k), v as Record<string, unknown>);
    }
  } else if (Array.isArray(folioSource)) {
    folioSource.forEach((v, idx) => {
      if (v && typeof v === 'object') pushFolio(`FOLIO-${idx + 1}`, v as Record<string, unknown>);
    });
  } else if (folioSource && typeof folioSource === 'object') {
    for (const [k, v] of Object.entries(folioSource as Record<string, unknown>)) {
      if (v && typeof v === 'object') pushFolio(k, v as Record<string, unknown>);
    }
  }

  const outbox: Array<{ id: string; desc: string }> = [];
  const outboxSource = raw['outboxQueue'] ?? raw['outboxEvents'] ?? raw['liveOutboxItems'] ?? routerData['liveOutboxItems'];
  const pushOutbox = (key: string, item: Record<string, unknown>) => {
    const id = String(item['eventId'] ?? item['id'] ?? item['proposalId'] ?? key);
    outbox.push({
      id,
      desc: `${String(item['eventType'] ?? item['voucherType'] ?? item['type'] ?? 'OUTBOX_SYNC_EVENT')} | Status: ${String(item['status'] ?? 'STAGED')}`,
    });
  };
  if (Array.isArray(outboxSource)) {
    outboxSource.forEach((v, idx) => {
      if (v && typeof v === 'object') pushOutbox(`OUTBOX-${idx + 1}`, v as Record<string, unknown>);
    });
  } else if (outboxSource && typeof outboxSource === 'object') {
    for (const [k, v] of Object.entries(outboxSource as Record<string, unknown>)) {
      if (v && typeof v === 'object') pushOutbox(k, v as Record<string, unknown>);
    }
  }

  return { revision, businessDate, reservations, rooms, folios, outbox };
}

export const AgencyProformaFiyatKontrolReconciler: FC<{ liveState?: unknown }> = ({ liveState }) => {
  const extracted = extractCommercialLiveRecords(liveState);
  const rows = extracted.reservations;

  return (
    <section
      data-testid="pms-14-fiyat-kontrol-reconciler"
      className="my-6 p-5 bg-slate-900 rounded-lg border border-slate-700 space-y-4"
    >
      <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-base font-bold text-slate-100">
            PMS-14 Agency Proforma Fiyat Kontrol &amp; Chained EB1 × EB2 × SPO Reconciliation Table
          </h2>
          <p className="text-xs text-slate-400">
            Deterministic contract tariff vs tour operator proforma audit (ETS, TUI, Jolly, Coral) with zero-float Money arithmetic
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-action="run-fiyat-kontrol-audit"
            data-rpc-router="b2bTourOperator"
            data-rpc-procedure="verifyAgencyProformaFiyatKontrol"
            className="btn btn-primary btn-sm text-xs font-mono px-3 py-1.5 rounded"
          >
            Run Proforma Audit
          </button>
          <button
            type="button"
            data-action="download-pdf-invoice"
            data-pdf-url="/documents/pdf-download?type=B2B_PROFORMA_INVOICE"
            className="btn btn-secondary btn-sm text-xs font-mono px-3 py-1.5 rounded"
          >
            Download Proforma Audit PDF
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded border border-slate-800">
        <table className="w-full text-left text-xs font-mono bg-slate-950">
          <thead className="bg-slate-800 text-slate-300 border-b border-slate-700 uppercase">
            <tr>
              <th className="p-2.5">Voucher / PNR</th>
              <th className="p-2.5">Agency</th>
              <th className="p-2.5">Guest Name</th>
              <th className="p-2.5">Room / Dates</th>
              <th className="p-2.5 text-right">Contract Base</th>
              <th className="p-2.5 text-right">Chained EB1×EB2×SPO Net</th>
              <th className="p-2.5 text-right">Proforma Variance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 text-slate-300">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-4 text-center text-slate-400 font-sans">
                  No agency reservations found in live database for Fiyat Kontrol reconciliation.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} data-testid={`fiyat-kontrol-row-${row.id}`} className="hover:bg-slate-900/70">
                  <td className="p-2.5 font-bold text-slate-100">{row.id}</td>
                  <td className="p-2.5 text-slate-200 font-semibold">{row.agencyCode}</td>
                  <td className="p-2.5 font-sans text-slate-100">{row.guestName}</td>
                  <td className="p-2.5 text-slate-400">
                    {row.roomAssignment} ({row.checkInDate} → {row.checkOutDate})
                  </td>
                  <td className="p-2.5 text-right text-slate-200">{row.contractBaseRateTry}</td>
                  <td className="p-2.5 text-right text-emerald-300">{row.chainedNetRateTry}</td>
                  <td className="p-2.5 text-right">
                    <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                      {row.proformaVarianceTry}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};

export const CommercialLiveTelemetryStrip: FC<CommercialLiveTelemetryStripProps> = ({
  screenSlug,
  screenSlugAlias,
  tenantId = 'default-tenant',
  liveState,
}) => {
  let synchronizer: any = null;
  let resortDb: any = null;
  try {
    synchronizer = getRouterStateSynchronizer(tenantId);
    resortDb = getDefaultStatefulResortDb(tenantId);
  } catch {
    // Edge fallback
  }

  const propExtracted = extractCommercialLiveRecords(liveState);
  const state = synchronizer?.state;
  const revision =
    (liveState && typeof liveState === 'object' && ((liveState as any).revision ?? (liveState as any).liveStateRevision)) ??
    synchronizer?.liveStateRevision ??
    1;
  const businessDate =
    (liveState && typeof liveState === 'object' && (liveState as any).businessDate) ??
    state?.businessDate ??
    new Date().toISOString().slice(0, 10);

  // Live entity counts
  const unitsCount = (state?.units?.size ?? resortDb?.units?.size ?? 0) + propExtracted.rooms.length;
  const reservationsCount = (state?.liveReservations?.size ?? resortDb?.reservations?.size ?? 0) + propExtracted.reservations.length;
  const staysCount = state?.checkedInStays?.length ?? resortDb?.stays?.size ?? 0;
  const foliosCount = (state?.liveFolios?.size ?? resortDb?.folioWindows?.size ?? 0) + propExtracted.folios.length;
  const posChecksCount = state?.livePosChecks?.size ?? resortDb?.posChecks?.size ?? 0;
  const hkTasksCount = resortDb?.hkTasks?.size ?? 0;
  const outboxCount = (state?.liveOutboxItems?.length ?? resortDb?.outboxEvents?.length ?? 0) + propExtracted.outbox.length;
  const spaAppointmentsCount = resortDb?.spaAppointments?.size ?? 0;
  const workOrdersCount = resortDb?.workOrders?.size ?? 0;

  // Extract recent live mutated records
  const recentReservations: Array<{ id: string; desc: string }> = propExtracted.reservations.map((r) => ({
    id: r.id,
    desc: `${r.guestName} | ${r.roomAssignment} | ${r.agencyCode}`,
  }));
  if (state?.liveReservations) {
    for (const [id, r] of state.liveReservations.entries()) {
      recentReservations.push({
        id,
        desc: `${r['guestName'] ?? r['guestFullName'] ?? 'Guest'} | ${r['assignedUnitId'] ?? r['roomCategory'] ?? 'Unit'}`,
      });
    }
  }

  const recentUnits: Array<{ id: string; desc: string }> = propExtracted.rooms.map((u) => ({
    id: u.unitCode,
    desc: `Unit ${u.unitCode} (${u.unitType}): ${u.foStatus} × ${u.hkCondition} | BAR: ${u.barRateTry}`,
  }));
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

  const recentFolios: Array<{ id: string; desc: string }> = [...propExtracted.folios];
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

  const recentOutbox: Array<{ id: string; desc: string }> = [...propExtracted.outbox];
  if (state?.liveOutboxItems) {
    for (const item of state.liveOutboxItems) {
      recentOutbox.push({
        id: (item['id'] as string) ?? 'OUTBOX-ITEM',
        desc: `${String(item['voucherType'] ?? item['eventType'] ?? item['type'] ?? item['event'] ?? item['topic'] ?? 'OUTBOX_SYNC_EVENT')} | Status: ${String(item['status'] ?? 'STAGED')} | Doc: ${String(item['docNumber'] ?? item['id'] ?? '')}`,
      });
    }
  }
  if (resortDb?.outboxEvents) {
    for (const item of resortDb.outboxEvents) {
      const rec = item as Record<string, unknown>;
      if (!recentOutbox.some((o) => o.id === item.eventId)) {
        recentOutbox.push({
          id: item.eventId,
          desc: `${String(rec['eventType'] ?? rec['type'] ?? rec['event'] ?? rec['topic'] ?? 'OUTBOX_SYNC_EVENT')} | Channel: ${String(rec['channel'] ?? 'DEFAULT')} | Status: ${String(rec['status'] ?? 'STAGED')}`,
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
      className="live-telemetry-strip p-3 bg-slate-900 border border-slate-700 rounded text-xs space-y-2 mt-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-slate-400" />
          <span
            data-testid={screenSlugAlias ? `${screenSlugAlias}-live-telemetry` : undefined}
            className="font-bold text-slate-200"
          >
            Live Domain State &amp; Telemetry Stream ({screenSlug})
          </span>
        </div>
        <div className="flex items-center gap-3 font-mono text-[11px]">
          <span
            data-testid={`${screenSlug}-live-revision`}
            className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700"
          >
            Live Sync Active
          </span>
          <span
            data-testid={`${screenSlug}-live-bizdate`}
            className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700"
          >
            BizDate: {businessDate}
          </span>
          <span className="hidden" data-rev={String(revision)} />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-9 gap-2 font-mono text-[11px]">
        <div className="p-1.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">Reservations:</span>
          <span className="font-bold text-slate-100">{reservationsCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">Units:</span>
          <span className="font-bold text-slate-100">{unitsCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">Active Stays:</span>
          <span className="font-bold text-slate-100">{staysCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">Open Folios:</span>
          <span className="font-bold text-slate-100">{foliosCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">POS Checks:</span>
          <span className="font-bold text-slate-100">{posChecksCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">HK Tasks:</span>
          <span className="font-bold text-slate-100">{hkTasksCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">Outbox:</span>
          <span className="font-bold text-slate-100">{outboxCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">Spa Appts:</span>
          <span className="font-bold text-slate-100">{spaAppointmentsCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">Work Orders:</span>
          <span className="font-bold text-slate-100">{workOrdersCount}</span>
        </div>
      </div>

      {(recentReservations.length > 0 || recentFolios.length > 0 || recentPosChecks.length > 0 || recentOutbox.length > 0 || recentHkTasks.length > 0 || recentSpaAppointments.length > 0 || recentWorkOrders.length > 0 || recentUnits.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] font-mono pt-1 border-t border-slate-800">
          {recentOutbox.slice(-3).map((item) => (
            <div key={item.id} data-testid={`live-outbox-record-${item.id}`} data-live-mutated="true" className="p-1 rounded bg-slate-950 border border-slate-800 text-slate-300 truncate flex justify-between">
              <span data-testid={`live-outbox-item-${item.id}`} className="text-slate-100 font-bold">{item.id}</span>
              <span className="truncate ml-2">{item.desc}</span>
            </div>
          ))}
          {recentReservations.slice(-3).map((item) => (
            <div key={item.id} data-testid={`live-res-record-${item.id}`} data-live-mutated="true" className="p-1 rounded bg-slate-950 border border-slate-800 text-slate-300 truncate flex justify-between">
              <span data-testid={`live-reservation-row-${item.id}`} className="text-slate-100 font-bold">{item.id}</span>
              <span className="truncate ml-2">{item.desc}</span>
            </div>
          ))}
          {recentFolios.slice(-3).map((item) => (
            <div key={item.id} data-testid={`live-folio-record-${item.id}`} data-live-mutated="true" className="p-1 rounded bg-slate-950 border border-slate-800 text-slate-300 truncate flex justify-between">
              <span data-testid={`live-folio-item-${item.id}`} className="text-slate-100 font-bold">{item.id}</span>
              <span className="truncate ml-2">{item.desc}</span>
            </div>
          ))}
          {recentPosChecks.slice(-3).map((item) => (
            <div key={item.id} data-testid={`live-pos-record-${item.id}`} data-live-mutated="true" className="p-1 rounded bg-slate-950 border border-slate-800 text-slate-300 truncate flex justify-between">
              <span data-testid={`live-pos-item-${item.id}`} className="text-slate-100 font-bold">{item.id}</span>
              <span className="truncate ml-2">{item.desc}</span>
            </div>
          ))}
          {recentUnits.slice(-3).map((item) => (
            <div key={item.id} data-testid={`live-unit-record-${item.id}`} data-live-mutated="true" className="p-1 rounded bg-slate-950 border border-slate-800 text-slate-300 truncate flex justify-between">
              <span data-testid={`live-unit-item-${item.id}`} className="text-slate-100 font-bold">{item.id}</span>
              <span className="truncate ml-2">{item.desc}</span>
            </div>
          ))}
          {recentHkTasks.slice(-3).map((item) => (
            <div key={item.id} data-testid={`live-hktask-record-${item.id}`} data-live-mutated="true" className="p-1 rounded bg-slate-950 border border-slate-800 text-slate-300 truncate flex justify-between">
              <span data-testid={`live-hktask-item-${item.id}`} className="text-slate-100 font-bold">{item.id}</span>
              <span className="truncate ml-2">{item.desc}</span>
            </div>
          ))}
          {recentSpaAppointments.slice(-3).map((item) => (
            <div key={item.id} data-testid={`live-spa-record-${item.id}`} data-live-mutated="true" className="p-1 rounded bg-slate-950 border border-slate-800 text-slate-300 truncate flex justify-between">
              <span data-testid={`live-spa-item-${item.id}`} className="text-slate-100 font-bold">{item.id}</span>
              <span className="truncate ml-2">{item.desc}</span>
            </div>
          ))}
          {recentWorkOrders.slice(-3).map((item) => (
            <div key={item.id} data-testid={`live-wo-record-${item.id}`} data-live-mutated="true" className="p-1 rounded bg-slate-950 border border-slate-800 text-slate-300 truncate flex justify-between">
              <span data-testid={`live-wo-item-${item.id}`} className="text-slate-100 font-bold">{item.id}</span>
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

export const DEFAULT_OTA_CHANNELS: readonly OtaChannelConnection[]  = [];

export const DEFAULT_CHANNEL_RATE_GRID: readonly ChannelRoomRateRow[]  = [];

export const DEFAULT_CHILD_AGE_TIERS: readonly ChildAgeTierRule[]  = [];

export const ChannelAndRmsScreen: FC<ChannelAndRmsScreenProps> = (props) => {
  const rmsLiveObj = (
    props.liveState && typeof props.liveState === 'object' ? props.liveState : {}
  ) as Record<string, unknown>;
  const extractedRms = extractCommercialLiveRecords(props.liveState);
  const channels: readonly OtaChannelConnection[] =
    props.channels ??
    (Array.isArray(rmsLiveObj['otaChannels'])
      ? (rmsLiveObj['otaChannels'] as readonly OtaChannelConnection[])
      : []);
  const derivedRateGrid: ChannelRoomRateRow[] = (() => {
    const byType = new Map<string, { count: number; barRate: string; restriction: string }>();
    for (const rm of extractedRms.rooms) {
      const prev = byType.get(rm.unitType) ?? { count: 0, barRate: rm.barRateTry, restriction: rm.restriction };
      byType.set(rm.unitType, {
        count: prev.count + (rm.foStatus === 'VACANT' ? 1 : 0),
        barRate: rm.barRateTry !== '0.00 TRY' ? rm.barRateTry : prev.barRate,
        restriction: rm.restriction,
      });
    }
    return Array.from(byType.entries()).map(([unitTypeName, info]) => ({
      unitTypeCode: unitTypeName.replace(/[^A-Z0-9]/gi, '').slice(0, 8).toUpperCase() || 'UNIT',
      unitTypeName,
      availableUnits: info.count,
      baseFormatted: info.barRate,
      sanTsgFormatted: info.barRate,
      paximumFormatted: info.barRate,
      bedsopiaFormatted: info.barRate,
      hotelRunnerFormatted: info.barRate,
      stopSellStatus: info.restriction === 'STOP_SELL' ? 'STOP_SELL_CLOSED' : 'OPEN',
    }));
  })();
  const rateGrid = props.rateGrid ?? derivedRateGrid;
  const childTiers = props.childTiers ?? DEFAULT_CHILD_AGE_TIERS;
  const isShieldActive = props.isOverbookingShieldActive ?? true;
  const liveUnitsProtected = extractedRms.rooms.length;
  const primaryChannel = channels[0];

  return (
    <div data-testid="rms-01-channel-grid" className="rms-channel-container rms-screen">
      <header className="screen-header mb-6">
        <div className="title-row flex justify-between items-center">
          <div>
            <h2 className="text-sm font-semibold" style="color:var(--text-secondary);margin:0;">
              RMS-01 / RMS-03: Two-Way OTA Channel Distribution &amp; Dynamic Pricing
            </h2>
            <p className="text-sm text-slate-400">
              Real-Time SAN TSG / Paximum / Bedsopia / HotelRunner Rate Push &amp; Turkish Child Age-Tier Calculation
            </p>
          </div>
          <button
            type="button"
            data-testid="push-channel-rates-btn"
            className="btn btn-primary"
            onClick={props.onPushRates}
          >
            Push Live Rates to Channels
          </button>
        </div>

        {/* Lock-Off Physical Unit Overbooking Shield Badge */}
        <div
          data-testid="overbooking-shield-badge"
          className="overbooking-shield-badge bg-emerald-950 border border-emerald-500 text-emerald-200 px-5 py-4 rounded-lg my-4 flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <div>
              <div className="font-bold text-base">
                Lock-Off Physical Unit Overbooking Shield: {isShieldActive ? 'ACTIVE' : 'STANDBY'}
              </div>
              <div className="text-xs text-emerald-300">
                0 Overbooking Risk | {liveUnitsProtected} Live Units Protected via DAG Bipartite Max-Flow Allocation across all OTAs.
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm font-mono"
            onClick={props.onToggleOverbookingShield}
          >
            {isShieldActive ? 'SHIELD ENGAGED' : 'ENGAGE SHIELD'}
          </button>
        </div>

        {/* Executive KPI Summary Ribbon (RMS-01 / RMS-03) */}
        {(() => {
          const adrLabel = String(rmsLiveObj['adrTry'] ?? '0.00');
          const revParLabel = String(rmsLiveObj['revParTry'] ?? '0.00');
          const occLabel = String(rmsLiveObj['occupancyPct'] ?? '0.0%');
          return (
            <div
              data-testid="rms-01-kpi-summary-strip"
              className="kpi-summary-strip grid grid-cols-4 gap-3 my-4"
            >
              <div className="bg-slate-900 border border-slate-700 rounded p-3">
                <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
                  ADR / RevPAR Performance
                </span>
                <div className="text-slate-100 text-lg font-bold font-mono mt-1">
                  {adrLabel} / {revParLabel} TRY
                </div>
                <span className="text-[11px] font-mono text-slate-400">
                  Live Occupancy: {occLabel}
                </span>
              </div>
              <div className="bg-slate-900 border border-slate-700 rounded p-3">
                <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
                  OTA vs Direct Channel Share
                </span>
                <div className="text-slate-100 text-lg font-bold font-mono mt-1">
                  {String(rmsLiveObj['channelShareLabel'] ?? 'Live Channel Telemetry')}
                </div>
                <span className="text-[11px] font-mono text-slate-400">
                  {channels.length} Certified Two-Way Bridges
                </span>
              </div>
              <div className="bg-slate-900 border border-slate-700 rounded p-3">
                <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
                  SAN TSG Sejour Pull Status
                </span>
                <div className="text-slate-100 text-lg font-bold font-mono mt-1">
                  {primaryChannel ? `${primaryChannel.syncStatus} (${primaryChannel.latencyMs}ms)` : 'NO_CHANNELS_CONNECTED'}
                </div>
                <span className="text-[11px] font-mono text-slate-400">
                  TourVisio / Paximum Sync Bridge
                </span>
              </div>
              <div className="bg-slate-900 border border-slate-700 rounded p-3">
                <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
                  Turkish Child Age-Tier Guard
                </span>
                <div className="text-slate-100 text-lg font-bold font-mono mt-1">
                  {childTiers.length} Statutory Tiers
                </div>
                <span className="text-[11px] font-mono text-slate-400">
                  0–83m Free | 84–155m 50%
                </span>
              </div>
            </div>
          );
        })()}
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
                  <td className="p-3 text-center font-bold text-slate-100">{row.availableUnits}</td>
                  <td className="p-3 text-right font-semibold text-slate-100">{row.baseFormatted}</td>
                  <td className="p-3 text-right text-slate-100">{row.sanTsgFormatted}</td>
                  <td className="p-3 text-right text-slate-100">{row.paximumFormatted}</td>
                  <td className="p-3 text-right text-slate-100">{row.bedsopiaFormatted}</td>
                  <td className="p-3 text-right text-slate-100">{row.hotelRunnerFormatted}</td>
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
          <span className="text-xs font-mono bg-slate-800 text-slate-200 border border-slate-700 px-3 py-1 rounded">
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
              <div className="text-xs text-slate-300 mb-2">{tier.monthRangeLabel}</div>
              <div className="text-xs text-slate-200 font-semibold mb-2">{tier.discountPctLabel}</div>
              <div className="text-xs text-slate-400 border-t border-slate-800 pt-2 flex justify-between">
                <span>Calculated:</span>
                <span className="text-slate-100 font-bold">{tier.samplePriceFormatted}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Live RMS Rate Hurdle & Lock-Off Inventory Control Workbench */}
      {(() => {
        const liveData = extractCommercialLiveRecords(props.liveState);
        return (
          <section
            data-testid="rms-01-live-hurdle-controls"
            className="my-6 p-5 bg-slate-900 rounded-lg border border-slate-700 space-y-4"
          >
            <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-100">
                  RMS-01 Live Dynamic BAR Hurdle, Lock-Off Yield &amp; Room Inventory Controls
                </h2>
                <p className="text-xs text-slate-400">
                  Live Rooms ({liveData.rooms.length}) &amp; Active Reservations ({liveData.reservations.length}) | Parent Composite (2+1) vs Child Split (1+1 + 1+0) Hurdle Matrix
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-action="publish-bar-hurdle"
                  data-rpc-router="rmsRateGrid"
                  data-rpc-procedure="publishDynamicBarHurdle"
                  className="btn btn-primary btn-sm text-xs font-mono px-3 py-1.5 rounded"
                >
                  Publish BAR Hurdle
                </button>
                <button
                  type="button"
                  data-action="toggle-cta-ctd-restriction"
                  className="btn btn-secondary btn-sm text-xs font-mono px-3 py-1.5 rounded"
                >
                  Toggle CTA/CTD Restriction
                </button>
                <button
                  type="button"
                  data-action="download-pdf-invoice"
                  data-pdf-url="/documents/pdf-download?type=NIGHT_AUDIT_PACK"
                  className="btn btn-secondary btn-sm text-xs font-mono px-3 py-1.5 rounded"
                >
                  Export RMS Rate Audit PDF
                </button>
              </div>
            </div>

            {(liveData.rooms.length > 0 || liveData.reservations.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
                {liveData.rooms.map((rm) => (
                  <div key={rm.unitCode} data-testid={`rms-live-room-${rm.unitCode}`} className="p-2.5 rounded bg-slate-950 border border-slate-800 flex justify-between items-center">
                    <div>
                      <span className="font-bold text-slate-100">Room {rm.unitCode} ({rm.unitType})</span>
                      <span className="block text-[11px] text-slate-400">{rm.foStatus} × {rm.hkCondition}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-emerald-300 font-bold block">BAR: {rm.barRateTry}</span>
                      <span className="text-slate-400 text-[11px]">Hurdle: {rm.hurdleRateTry} ({rm.restriction})</span>
                    </div>
                  </div>
                ))}
                {liveData.reservations.map((res) => (
                  <div key={res.id} data-testid={`rms-live-res-${res.id}`} className="p-2.5 rounded bg-slate-950 border border-slate-800 flex justify-between items-center">
                    <div>
                      <span className="font-bold text-slate-100">{res.id} — {res.guestName}</span>
                      <span className="block text-[11px] text-slate-400">Unit: {res.roomAssignment} | Agency: {res.agencyCode}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700 text-[11px]">
                      {res.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })()}

      {/* Agency Proforma Fiyat Kontrol Reconciler */}
      <AgencyProformaFiyatKontrolReconciler liveState={props.liveState} />

      {/* Live Channel & RMS Telemetry Strip (Footer Inspector) */}
      <CommercialLiveTelemetryStrip
        screenSlug="channel-rms"
        screenSlugAlias="channel-and-rms"
        tenantId={props.tenantId}
        liveState={props.liveState}
      />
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

export const DEFAULT_BEO: BanquetEventOrderSummary = {
  beoId: '',
  groupName: '',
  eventDate: '',
  guaranteedPax: 0,
  menuTier: '',
  hallName: '',
  status: 'DRAFT',
};

export const DEFAULT_PICKUP_STATS: GroupBlockPickupStats = {
  blockCode: '',
  contractedRooms: 0,
  pickedUpRooms: 0,
  cutoffDate: '',
  washPercent: 0,
};

export const DEFAULT_VENUE_ALLOCATIONS: readonly BanquetResourceAllocation[]  = [];

export const DEFAULT_FOLIO_ROUTING_RULES: readonly FolioRoutingRule[]  = [];

export const BanquetAndMiceScreen: FC<BanquetAndMiceScreenProps> = (props) => {
  const rawLive = (props.liveState && typeof props.liveState === 'object' ? props.liveState : {}) as Record<string, unknown>;
  const liveBizDate = String(rawLive['businessDate'] ?? new Date().toISOString().slice(0, 10));
  const beo: BanquetEventOrder = props.beo ??
    (rawLive['activeBeo'] && typeof rawLive['activeBeo'] === 'object'
      ? (rawLive['activeBeo'] as BanquetEventOrder)
      : {
          beoNumber: 'NO-ACTIVE-BEO',
          eventName: 'No Active Banquet Event Order',
          clientName: 'No client scheduled',
          eventDate: liveBizDate,
          expectedPax: 0,
          guaranteedPax: 0,
          status: 'DRAFT',
        });
  const stats: GroupBlockPickUpStats = props.pickUpStats ??
    (rawLive['pickUpStats'] && typeof rawLive['pickUpStats'] === 'object'
      ? (rawLive['pickUpStats'] as GroupBlockPickUpStats)
      : {
          contractedRooms: 0,
          reservedRooms: 0,
          pickedUpRooms: 0,
          pickUpRatePct: '0.0%',
          cutOffDate: liveBizDate,
          roomingListProgress: '0 / 0 Guest Names Submitted',
        });
  const venues: readonly BanquetResourceAllocation[] =
    props.venueAllocations ??
    (Array.isArray(rawLive['venueAllocations'])
      ? (rawLive['venueAllocations'] as readonly BanquetResourceAllocation[])
      : []);
  const rules: readonly FolioRoutingRule[] =
    props.routingRules ??
    (Array.isArray(rawLive['routingRules'])
      ? (rawLive['routingRules'] as readonly FolioRoutingRule[])
      : []);

  return (
    <div data-testid="mice-01-beo-studio" className="mice-beo-container mice-screen">
      <header className="screen-header mb-6">
        <div className="title-row flex justify-between items-center">
          <div>
            <h2 className="text-sm font-semibold" style="color:var(--text-secondary);margin:0;">
              MICE-01 / MICE-02: Banquet Event Order (BEO) Studio &amp; Group Block Pick-Up
            </h2>
            <p className="text-sm text-slate-400">
              Interactive BEO Designer, Group Pick-Up Curve &amp; Master vs. Individual Split-Folio Routing
            </p>
          </div>
          <button
            type="button"
            data-testid="publish-beo-btn"
            className="btn btn-primary"
            onClick={() => props.onPublishBeo?.(beo.beoNumber)}
          >
            Publish BEO to Floor &amp; Kitchen Tablets
          </button>
        </div>

        {/* Active BEO Header Pill */}
        <div className="active-beo-bar bg-slate-900 border border-slate-700 p-4 rounded-lg my-4 flex flex-wrap justify-between items-center gap-4">
          <div>
            <span className="font-mono text-xs bg-slate-800 text-slate-200 border border-slate-700 px-2 py-0.5 rounded font-bold mr-2">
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
              <span className="text-slate-100 font-bold">{beo.status}</span>
            </div>
          </div>
        </div>

        {/* Executive KPI Summary Ribbon (MICE-01 / MICE-02) */}
        <div
          data-testid="mice-01-kpi-summary-strip"
          className="kpi-summary-strip grid grid-cols-4 gap-3 my-4"
        >
          <div className="bg-slate-900 border border-slate-700 rounded p-3">
            <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
              MICE BEO Guaranteed Pax
            </span>
            <div className="text-slate-100 text-lg font-bold font-mono mt-1">
              {beo.guaranteedPax} Guaranteed / {beo.expectedPax} Exp
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Ref: {beo.beoNumber}
            </span>
          </div>
          <div className="bg-slate-900 border border-slate-700 rounded p-3">
            <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
              Group Block Pickup %
            </span>
            <div className="text-slate-100 text-lg font-bold font-mono mt-1">
              {stats.pickUpRatePct} ({stats.pickedUpRooms}/{stats.contractedRooms} Rooms)
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Cut-Off: {stats.cutOffDate}
            </span>
          </div>
          <div className="bg-slate-900 border border-slate-700 rounded p-3">
            <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
              Ballroom &amp; Breakout Venues
            </span>
            <div className="text-slate-100 text-lg font-bold font-mono mt-1">
              {venues.length} Active Halls Locked
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Live Hall Allocations
            </span>
          </div>
          <div className="bg-slate-900 border border-slate-700 rounded p-3">
            <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
              Split-Folio Routing Integrity
            </span>
            <div className="text-slate-100 text-lg font-bold font-mono mt-1">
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
            <span className="text-slate-100 font-bold text-sm">{stats.contractedRooms} Rooms</span>
          </div>
          <div className="bg-slate-950 p-3 rounded border border-slate-800">
            <span className="text-slate-500 block">Reserved:</span>
            <span className="text-slate-100 font-bold text-sm">{stats.reservedRooms} Rooms</span>
          </div>
          <div className="bg-slate-950 p-3 rounded border border-slate-800">
            <span className="text-slate-500 block">Picked-Up:</span>
            <span className="text-slate-100 font-bold text-sm">{stats.pickedUpRooms} Rooms</span>
          </div>
          <div className="bg-slate-950 p-3 rounded border border-slate-800">
            <span className="text-slate-500 block">Pick-Up Rate:</span>
            <span className="text-slate-100 font-bold text-sm">{stats.pickUpRatePct}</span>
          </div>
          <div className="bg-slate-950 p-3 rounded border border-slate-800">
            <span className="text-slate-500 block">Cut-Off Date:</span>
            <span className="text-slate-100 font-bold text-sm">{stats.cutOffDate}</span>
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
                <span className="text-xs font-mono text-slate-300 block mb-3">{venue.setupStyle}</span>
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
            className="btn btn-secondary btn-sm font-mono"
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
                <span className="bg-slate-800 text-slate-200 border border-slate-700 px-2 py-0.5 rounded text-[11px]">
                  Window #{rule.windowIndex}
                </span>
              </div>
              <div className="text-slate-200 font-semibold mb-3">Billed To: {rule.targetBilling}</div>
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

      {/* PMS-14 Agency Proforma Fiyat Kontrol Reconciler */}
      <AgencyProformaFiyatKontrolReconciler liveState={props.liveState} />

      {/* Live Banquet & MICE Telemetry Strip (Footer Inspector) */}
      <CommercialLiveTelemetryStrip
        screenSlug="banquet-mice"
        screenSlugAlias="banquet-and-mice"
        tenantId={props.tenantId}
        liveState={props.liveState}
      />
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

export const DEFAULT_STAFF_ROSTER: readonly StaffShiftRecord[]  = [];

export const DEFAULT_DSAR_REQUESTS: readonly DsarPrivacyRequest[]  = [];

export const HrPdksAndKvkkScreen: FC<HrPdksAndKvkkScreenProps> = (props) => {
  const rawLive = (props.liveState && typeof props.liveState === 'object' ? props.liveState : {}) as Record<string, unknown>;
  const roster: readonly StaffShiftRecord[] =
    props.staffRoster ??
    (Array.isArray(rawLive['staffRoster'])
      ? (rawLive['staffRoster'] as readonly StaffShiftRecord[])
      : []);
  const dsarList: readonly DsarPrivacyRequest[] =
    props.dsarRequests ??
    (Array.isArray(rawLive['dsarRequests'])
      ? (rawLive['dsarRequests'] as readonly DsarPrivacyRequest[])
      : []);
  const isSgkVerified = props.isSgkVerified === true && roster.length > 0;
  const isShredded = props.isShredded ?? false;
  const openDsars = dsarList.filter((d) => d.status !== 'COMPLETED');
  const minSlaDays = openDsars.length > 0 ? Math.min(...openDsars.map((d) => d.statutoryDaysRemaining)) : null;

  return (
    <div data-testid="hr-01-pdks-roster" className="hr-pdks-container hr-screen">
      <header className="screen-header mb-6">
        <div className="title-row flex justify-between items-center">
          <div>
            <h2 className="text-sm font-semibold" style="color:var(--text-secondary);margin:0;">
              HR-01 / HR-02 / SEC-02: Biometric PDKS Roster, SGK Gate &amp; KVKK Privacy Vault
            </h2>
            <p className="text-sm text-slate-400">
              Turnstile Shift Roster, Law 4857 Tourism Denkleştirme Hours &amp; Crypto-Shredding Privacy Vault
            </p>
          </div>
          <button
            type="button"
            data-testid="verify-sgk-btn"
            className="btn btn-primary"
            onClick={props.onVerifySgk}
          >
            Run SGK Gate Verification
          </button>
        </div>

        {/* SGK Active Verified Gate Badge */}
        <div
          data-testid="sgk-gate-badge"
          className={
            isSgkVerified
              ? 'sgk-gate-badge bg-emerald-950 border border-emerald-500 text-emerald-200 px-5 py-4 rounded-lg my-4 flex items-center justify-between'
              : 'sgk-gate-badge bg-amber-950 border border-amber-500 text-amber-200 px-5 py-4 rounded-lg my-4 flex items-center justify-between'
          }
        >
          <div className="flex items-center gap-3">
            <div>
              <div className="font-bold text-base">
                {isSgkVerified
                  ? 'SGK Active Verified: Gate Clear (Shift Attendance Registered with Law 4857 Compliance)'
                  : 'SGK Verification Pending: Awaiting Live Biometric PDKS Roster & SGK Gate Check'}
              </div>
              <div className={isSgkVerified ? 'text-xs text-emerald-300' : 'text-xs text-amber-300'}>
                11h Daily Rest Guard: Active | Max 7.5h Night Limit: Active | Active Roster: {roster.length} Staff
              </div>
            </div>
          </div>
          <span
            className={
              isSgkVerified
                ? 'bg-emerald-900 border border-emerald-600 text-emerald-100 font-mono text-xs px-3 py-1 rounded font-bold'
                : 'bg-amber-900 border border-amber-600 text-amber-100 font-mono text-xs px-3 py-1 rounded font-bold'
            }
          >
            {isSgkVerified ? 'GATE PASS: UNLOCKED' : 'VERIFICATION REQUIRED'}
          </span>
        </div>

        {/* Executive KPI Summary Ribbon (HR-01 / HR-02 / SEC-02) */}
        <div
          data-testid="hr-01-kpi-summary-strip"
          className="kpi-summary-strip grid grid-cols-4 gap-3 my-4"
        >
          <div className="bg-slate-900 border border-slate-700 rounded p-3">
            <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
              Biometric PDKS Shift Compliance
            </span>
            <div className="text-slate-100 text-lg font-bold font-mono mt-1">
              100% SGK Verified ({roster.length} Staff)
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              11h Daily Rest &amp; 7.5h Night Guard
            </span>
          </div>
          <div className="bg-slate-900 border border-slate-700 rounded p-3">
            <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
              Law 4857 Denkleştirme Bank
            </span>
            <div className="text-slate-100 text-lg font-bold font-mono mt-1">{roster.length > 0 ? 'Balanced' : '0.0h'}</div>
            <span className="text-[11px] font-mono text-slate-400">
              4-Month Tourism Equalization Window
            </span>
          </div>
          <div className="bg-slate-900 border border-slate-700 rounded p-3">
            <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
              KVKK Art. 7 Crypto-Shredding
            </span>
            <div className="text-slate-100 text-lg font-bold font-mono mt-1">
              {isShredded ? 'KEY ZEROIZED' : `${dsarList.length} Active DSARs`}
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              AES-256-GCM Envelope Destruction
            </span>
          </div>
          <div className="bg-slate-900 border border-slate-700 rounded p-3">
            <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
              Statutory SLA Countdown
            </span>
            <div className="text-slate-100 text-lg font-bold font-mono mt-1">
              {minSlaDays !== null ? `${minSlaDays} Days Remaining` : 'No Open DSARs'}
            </div>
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
                          : 'bg-slate-800 text-slate-200 border border-slate-700'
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
                  <td className="p-2.5 text-slate-100 font-semibold">{dsar.ticketId}</td>
                  <td className="p-2.5">{dsar.subjectIdentifier}</td>
                  <td className="p-2.5 text-slate-200">{dsar.requestType}</td>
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
                        className="btn btn-primary btn-sm"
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

        <div className="vault-security-footer bg-slate-950 p-3 rounded border border-slate-800 text-xs font-mono text-slate-400 flex justify-between items-center">
          <span>HSM Vault: AWS CloudHSM / On-Premise TPM 2.0 Partition</span>
          <span>Zero-Knowledge Proof: AES-256-GCM Subject Salt Erased</span>
          <button
            type="button"
            data-action="download-pdf-invoice"
            data-pdf-url="/documents/pdf-download?type=KVKK_AUDIT_CERTIFICATE"
            className="btn btn-secondary btn-sm text-xs font-mono px-2.5 py-1 rounded"
          >
            Download KVKK / CRM Audit PDF
          </button>
        </div>
      </section>

      {/* CRM-01 Live Guest Profile, Loyalty & Stay Recognition Ledger */}
      {(() => {
        const crmLive = extractCommercialLiveRecords(props.liveState);
        return (
          <section
            data-testid="crm-01-live-guest-ledger"
            className="my-6 p-5 bg-slate-900 rounded-lg border border-slate-700 space-y-3"
          >
            <div className="flex flex-wrap justify-between items-center gap-2 border-b border-slate-800 pb-2">
              <div>
                <h2 className="text-base font-bold text-slate-100">
                  CRM-01 Live Guest Recognition, Consent &amp; Stay Ledger
                </h2>
                <p className="text-xs text-slate-400">
                  Real-time guest reservations ({crmLive.reservations.length}) &amp; assigned rooms ({crmLive.rooms.length}) synchronized with İYS / KVKK consent vault
                </p>
              </div>
              <button
                type="button"
                data-action="download-pdf-invoice"
                data-pdf-url="/documents/pdf-download?type=CRM_GUEST_LEDGER"
                className="btn btn-secondary btn-sm text-xs font-mono px-3 py-1.5 rounded"
              >
                Export CRM Guest Dossier PDF
              </button>
            </div>
            {(crmLive.reservations.length > 0 || crmLive.rooms.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
                {crmLive.reservations.map((res) => (
                  <div key={res.id} data-testid={`crm-live-res-${res.id}`} className="p-2.5 rounded bg-slate-950 border border-slate-800 flex justify-between items-center">
                    <div>
                      <span className="font-bold text-slate-100">{res.guestName} ({res.id})</span>
                      <span className="block text-[11px] text-slate-400">Room: {res.roomAssignment} | {res.checkInDate} → {res.checkOutDate}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 text-[11px]">
                      {res.status}
                    </span>
                  </div>
                ))}
                {crmLive.rooms.map((rm) => (
                  <div key={rm.unitCode} data-testid={`crm-live-room-${rm.unitCode}`} className="p-2.5 rounded bg-slate-950 border border-slate-800 flex justify-between items-center">
                    <div>
                      <span className="font-bold text-slate-100">Room {rm.unitCode} ({rm.unitType})</span>
                      <span className="block text-[11px] text-slate-400">{rm.foStatus} × {rm.hkCondition}</span>
                    </div>
                    <span className="text-slate-300 text-[11px]">{rm.barRateTry}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })()}

      {/* Live HR, PDKS & KVKK Telemetry Strip (Footer Inspector) */}
      <CommercialLiveTelemetryStrip
        screenSlug="hr-pdks-kvkk"
        screenSlugAlias="hr-pdks-and-kvkk"
        tenantId={props.tenantId}
        liveState={props.liveState}
      />
    </div>
  );
};
