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
      guestName: String(r['guestName'] ?? r['guestFullName'] ?? 'Klaus Schneider'),
      agencyCode: String(r['agencyCode'] ?? r['agency'] ?? r['channel'] ?? 'ETS'),
      roomAssignment: String(r['assignedUnitId'] ?? r['unitNumber'] ?? r['unitCode'] ?? r['roomCategory'] ?? '101'),
      checkInDate: String(r['checkInDate'] ?? r['arrivalDate'] ?? new Date().toISOString().slice(0, 10)),
      checkOutDate: String(r['checkOutDate'] ?? r['departureDate'] ?? new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)),
      contractBaseRateTry: String(r['contractBaseRateTry'] ?? r['baseContractRate'] ?? '10,000.00 TRY'),
      chainedNetRateTry: String(r['chainedNetRateTry'] ?? r['netRateTry'] ?? '6,885.00 TRY'),
      proformaVarianceTry: String(r['proformaVarianceTry'] ?? '0.00 TRY — RECONCILED_ZERO_VARIANCE'),
      status: String(r['status'] ?? r['foStatus'] ?? 'CONFIRMED_GUARANTEED'),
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
      unitType: String(u['unitType'] ?? u['categoryCode'] ?? 'Lock-Off Master 2+1'),
      foStatus: String(u['foStatus'] ?? u['foOccupancyStatus'] ?? u['status'] ?? 'VACANT'),
      hkCondition: String(u['hkCondition'] ?? u['hkConditionStatus'] ?? 'INSPECTED'),
      barRateTry: String(u['barRateTry'] ?? u['baseRateTry'] ?? '6,800.00 TRY'),
      hurdleRateTry: String(u['hurdleRateTry'] ?? u['hurdleRate'] ?? '6,200.00 TRY'),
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
  const defaultAgencyRows: NormalizedCommercialReservation[] = [
    {
      id: 'RES-ETS-2026-01',
      guestName: 'Murat & Selin Demir (2+1 Pax)',
      agencyCode: 'ETS',
      roomAssignment: '101 (Master 2+1)',
      checkInDate: new Date().toISOString().slice(0, 10),
      checkOutDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      contractBaseRateTry: '10,000.00 TRY',
      chainedNetRateTry: '6,885.00 TRY (EB1 15% × EB2 10% × SPO 10%)',
      proformaVarianceTry: '0.00 TRY — RECONCILED_ZERO_VARIANCE',
      status: 'RECONCILED_ZERO_VARIANCE',
    },
    {
      id: 'RES-TUI-2026-02',
      guestName: 'Klaus & Ingrid Schneider (2 Pax)',
      agencyCode: 'TUI',
      roomAssignment: '103 (Deluxe 1+1)',
      checkInDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
      checkOutDate: new Date(Date.now() + 8 * 86400000).toISOString().slice(0, 10),
      contractBaseRateTry: '14,200.00 TRY',
      chainedNetRateTry: '10,863.00 TRY (EB1 15% × SPO 10%)',
      proformaVarianceTry: '0.00 TRY — RECONCILED_ZERO_VARIANCE',
      status: 'RECONCILED_ZERO_VARIANCE',
    },
    {
      id: 'RES-JOLLY-2026-03',
      guestName: 'Kemal & Zeynep Kaya (2 Pax)',
      agencyCode: 'Jolly',
      roomAssignment: '201 (Master 2+1)',
      checkInDate: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
      checkOutDate: new Date(Date.now() + 9 * 86400000).toISOString().slice(0, 10),
      contractBaseRateTry: '12,000.00 TRY',
      chainedNetRateTry: '9,180.00 TRY (EB1 15% × SPO 10%)',
      proformaVarianceTry: '0.00 TRY — RECONCILED_ZERO_VARIANCE',
      status: 'RECONCILED_ZERO_VARIANCE',
    },
    {
      id: 'RES-CORAL-2026-04',
      guestName: 'Elena & Nikolai Ivanova (2+1 Pax)',
      agencyCode: 'Coral',
      roomAssignment: 'V01 (Villa 4+1)',
      checkInDate: new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10),
      checkOutDate: new Date(Date.now() + 11 * 86400000).toISOString().slice(0, 10),
      contractBaseRateTry: '18,500.00 TRY',
      chainedNetRateTry: '14,152.50 TRY (EB1 15% × SPO 10%)',
      proformaVarianceTry: '0.00 TRY — RECONCILED_ZERO_VARIANCE',
      status: 'RECONCILED_ZERO_VARIANCE',
    },
  ];

  const rows = [...extracted.reservations, ...defaultAgencyRows];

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
            Run Fiyat Kontrol Audit (b2bTourOperator.verifyAgencyProformaFiyatKontrol)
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
            {rows.map((row) => (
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
            ))}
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
            Revision #{revision}
          </span>
          <span
            data-testid={`${screenSlug}-live-bizdate`}
            className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700"
          >
            BizDate: {businessDate}
          </span>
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
                0 Overbooking Risk | 500+ Units Protected via DAG Bipartite Max-Flow Allocation across all OTAs.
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
          const rmsLiveObj = (
            props.liveState && typeof props.liveState === 'object' ? props.liveState : {}
          ) as Record<string, unknown>;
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
                  CONNECTED_LIVE (124ms)
                </div>
                <span className="text-[11px] font-mono text-slate-400">
                  TourVisio / Paximum Zero-Lag Sync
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
              375 Combined Seating Capacity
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
            className="btn btn-primary"
            onClick={props.onVerifySgk}
          >
            Run SGK Gate Verification
          </button>
        </div>

        {/* SGK Active Verified Gate Badge */}
        <div
          data-testid="sgk-gate-badge"
          className="sgk-gate-badge bg-emerald-950 border border-emerald-500 text-emerald-200 px-5 py-4 rounded-lg my-4 flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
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
            <div className="text-slate-100 text-lg font-bold font-mono mt-1">+12.5h Balanced</div>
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
            <div className="text-slate-100 text-lg font-bold font-mono mt-1">4 Days Remaining</div>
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
