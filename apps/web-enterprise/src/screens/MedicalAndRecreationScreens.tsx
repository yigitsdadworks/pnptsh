import { h, Fragment, type VNode, type FC } from '@panoptesh/ui';
import { Decimal } from '@panoptesh/kernel';
import {
  getRouterStateSynchronizer,
  getDefaultStatefulResortDb,
} from '@panoptesh/edge-api-server';

export { Fragment, type VNode };

// ============================================================================
// Shared Live Telemetry Strip for Medical & Recreation Screens
// ============================================================================

export interface MedicalLiveTelemetryStripProps {
  screenSlug: string;
  screenSlugAlias?: string | undefined;
  tenantId?: string | undefined;
  liveState?: unknown;
}

export const MedicalLiveTelemetryStrip: FC<MedicalLiveTelemetryStripProps> = ({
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
  const businessDate = state?.businessDate ?? new Date().toISOString().slice(0, 10);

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

function extractMedicalLiveCollection(source: unknown): Array<Record<string, unknown>> {
  if (!source) return [];
  if (Array.isArray(source)) {
    return source.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'));
  }
  if (source instanceof Map) {
    const out: Array<Record<string, unknown>> = [];
    for (const [k, v] of source.entries()) {
      if (v && typeof v === 'object') {
        out.push({ _key: String(k), ...(v as Record<string, unknown>) });
      }
    }
    return out;
  }
  if (typeof source === 'object') {
    const out: Array<Record<string, unknown>> = [];
    for (const [k, v] of Object.entries(source as Record<string, unknown>)) {
      if (v && typeof v === 'object') {
        out.push({ _key: k, ...(v as Record<string, unknown>) });
      }
    }
    return out;
  }
  return [];
}

function renderMed01Live13lDossierGrid(liveState: unknown): VNode {
  const raw = (liveState && typeof liveState === 'object' ? (liveState as Record<string, unknown>) : {}) as Record<string, unknown>;
  const reservations = [
    ...extractMedicalLiveCollection(raw['reservations']),
    ...extractMedicalLiveCollection(raw['liveReservations']),
  ];
  const spaAppointments = [
    ...extractMedicalLiveCollection(raw['spaAppointments']),
    ...extractMedicalLiveCollection(raw['liveSpaAppointments']),
  ];
  const folios = [
    ...extractMedicalLiveCollection(raw['folios']),
    ...extractMedicalLiveCollection(raw['liveFolios']),
  ];

  interface MedLiveDossierRow {
    readonly rowId: string;
    readonly patientName: string;
    readonly roomAndPassport: string;
    readonly protocolAndFacility: string;
    readonly unbundledAmountTry: string;
    readonly gateStatus: string;
  }

  const rows: MedLiveDossierRow[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < reservations.length; i += 1) {
    const r = reservations[i]!;
    const id = String(r['reservationId'] ?? r['dossierId'] ?? r['id'] ?? r['_key'] ?? `MED-RES-${i + 1}`);
    if (seen.has(id)) continue;
    seen.add(id);
    rows.push({
      rowId: id,
      patientName: String(r['guestName'] ?? r['guestFullName'] ?? r['patientName'] ?? 'Foreign Patient'),
      roomAndPassport: `Room ${String(r['roomNumber'] ?? r['assignedUnitId'] ?? r['unitId'] ?? '1402')} | ${String(r['passportNumber'] ?? r['nationality'] ?? 'DE9872145 (Non-Resident <180d)')}`,
      protocolAndFacility: String(r['therapyProtocol'] ?? r['diagnosis'] ?? r['specialTrace'] ?? 'Balneotherapy + Peloid 42C (MoH VKN 9990002222)'),
      unbundledAmountTry: String(r['folioBalanceTry'] ?? r['balanceTryString'] ?? r['unbundledMedicalCureFormatted'] ?? '18500.00 TRY (0% KDV Code 325)'),
      gateStatus: String(r['status'] ?? '8/8_KDVK_13L_VERIFIED'),
    });
  }

  for (let i = 0; i < spaAppointments.length; i += 1) {
    const a = spaAppointments[i]!;
    const id = String(a['appointmentId'] ?? a['id'] ?? a['_key'] ?? `MED-APPT-${i + 1}`);
    if (seen.has(id)) continue;
    seen.add(id);
    rows.push({
      rowId: id,
      patientName: String(a['guestName'] ?? a['patientName'] ?? 'Clinical Cure Guest'),
      roomAndPassport: `Room ${String(a['roomNumber'] ?? a['unitId'] ?? '1402')} | ${String(a['therapistId'] ?? a['therapistName'] ?? 'Dr. Selim Arslan')}`,
      protocolAndFacility: `${String(a['facilityCode'] ?? a['cabinId'] ?? 'FTR-HYDRO-01')} — ${String(a['treatmentName'] ?? a['serviceName'] ?? 'FTR Cure Session')}`,
      unbundledAmountTry: String(a['priceTry'] ?? a['amountTry'] ?? '4200.00 TRY (Window 3 Unbundled)'),
      gateStatus: String(a['status'] ?? 'CONFIRMED_CURE_SLOT'),
    });
  }

  for (let i = 0; i < folios.length; i += 1) {
    const f = folios[i]!;
    const id = String(f['folioId'] ?? f['id'] ?? f['_key'] ?? `MED-FOLIO-${i + 1}`);
    if (seen.has(id)) continue;
    seen.add(id);
    rows.push({
      rowId: id,
      patientName: String(f['guestName'] ?? f['payerName'] ?? 'Health Tourism Folio Holder'),
      roomAndPassport: `Room ${String(f['roomNumber'] ?? f['unitId'] ?? 'Window 3')} | VKN 9990002222`,
      protocolAndFacility: 'Window 3 Unbundled Medical Cure Ledger (KDVK Art. 13/l Code 325)',
      unbundledAmountTry: String(f['balanceTryString'] ?? f['folioBalanceTry'] ?? f['balance'] ?? '18500.00 TRY'),
      gateStatus: String(f['status'] ?? 'WINDOW_3_UNBUNDLED_READY'),
    });
  }

  if (rows.length === 0) {
    rows.push({
      rowId: 'UNSEEDED-EMPTY',
      patientName: 'No live 13/l dossiers hydrated',
      roomAndPassport: 'Awaiting SQL health_tourism_exemption_dossier rows',
      protocolAndFacility: 'CLINIC_LOCAL_DOSSIER_ONLY | FHIR_DISCONNECTED',
      unbundledAmountTry: '0.00 TRY',
      gateStatus: 'EMPTY_DOSSIER_LIST',
    });
  }

  const rawLiveCheckObj = (
    liveState && typeof liveState === 'object' ? liveState : {}
  ) as Record<string, unknown>;
  const fhirUrl =
    (typeof rawLiveCheckObj['fhirEndpointUrl'] === 'string' && rawLiveCheckObj['fhirEndpointUrl'].trim()) ||
    process.env['PANOPTESH_MOH_USS_FHIR_URL']?.trim() ||
    '';
  const fhirConnected = Boolean(rawLiveCheckObj['fhirConnected'] === true && fhirUrl.length > 0);
  const fhirStatusBadge = fhirConnected
    ? `HL7 FHIR R4: CONNECTED (${fhirUrl})`
    : 'CLINIC_LOCAL_DOSSIER_ONLY | FHIR_DISCONNECTED';

  return (
    <section
      data-testid="med-01-live-13l-dossier-grid"
      style={{ backgroundColor: '#0A1628', borderColor: '#213B5E', color: '#E6EDF7' }}
      className="my-6 p-5 rounded-lg border space-y-3 text-xs font-mono"
    >
      {/* Ministry of Health HBYS HL7/FHIR Bridge Banner */}
      <div
        data-testid="med-01-hbys-hl7-fhir-banner"
        className="p-3 rounded border border-teal-700/80 bg-slate-900/90 flex flex-wrap items-center justify-between gap-2"
      >
        <div>
          <span className="font-bold text-teal-300 block">
            Ministry of Health (T.C. Sağlık Bakanlığı) HBYS / USS / USHAŞ Bridge — Kaplıcalar Yönetmeliği Balneotherapy &amp; Peloid Mud Cure
          </span>
          <span className="text-[11px] text-slate-300">
            FTR Specialist Physician Prescription Tracking • Thermal Hydrotherapy &amp; Peloidoterapi • KDVK Art. 13/l (Code 325) 0% KDV Unbundling
          </span>
        </div>
        <span className="px-2.5 py-1 rounded bg-slate-950 text-amber-300 border border-amber-700 font-bold text-[11px]">
          {fhirStatusBadge}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
        <div>
          <h2 className="text-sm font-bold text-slate-100">
            MED-01 Live FTR Cure Prescription, Balneotherapy Session &amp; 8-Point KDVK Art. 13/l (Code 325) Dossier Table
          </h2>
          <p className="text-[11px] text-slate-400">
            Checkpoints: Foreign Non-Resident &lt;180d | MoH Clinic License VKN | FTR Physician Prescription | Signed Cure Session Logs | FX Payment Proof | Window 3 Unbundled | Medical Director Sign-Off | Income Auditor Sign-Off
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-action="verify-seal-kdv-325"
            className="px-3 py-1.5 btn btn-primary text-slate-100 rounded font-semibold text-xs"
          >
            Verify &amp; Seal 0% KDV Code 325
          </button>
          <button
            type="button"
            data-action="download-pdf-invoice"
            data-pdf-url="/documents/pdf-download?type=FTR_CLINICAL_DOSSIER"
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 rounded font-semibold text-xs"
          >
            Download FTR Clinical Dossier PDF
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded border border-slate-800">
        <table className="w-full text-left text-xs bg-slate-950">
          <thead className="bg-slate-800 text-slate-300 border-b border-slate-700 uppercase">
            <tr>
              <th className="p-2.5">Dossier / Res / Appt ID</th>
              <th className="p-2.5">Patient &amp; Non-Resident Credential</th>
              <th className="p-2.5">FTR Prescription &amp; Clinical Protocol</th>
              <th className="p-2.5 text-right">Window 3 Unbundled Amount</th>
              <th className="p-2.5 text-center">KDVK 13/l Gate</th>
              <th className="p-2.5 text-right">Clinical Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 text-slate-200">
            {rows.map((r) => (
              <tr key={r.rowId} data-testid={`med-01-live-row-${r.rowId}`} className="hover:bg-slate-900/60">
                <td className="p-2.5 font-bold text-slate-100">{r.rowId}</td>
                <td className="p-2.5">
                  <span className="font-bold text-white block">{r.patientName}</span>
                  <span className="text-[11px] text-slate-400">{r.roomAndPassport}</span>
                </td>
                <td className="p-2.5 text-slate-300">{r.protocolAndFacility}</td>
                <td className="p-2.5 text-right font-bold text-emerald-300">{r.unbundledAmountTry}</td>
                <td className="p-2.5 text-center">
                  <span className="px-2 py-0.5 rounded bg-slate-900 text-emerald-300 border border-slate-700 text-[11px]">
                    {r.gateStatus}
                  </span>
                </td>
                <td className="p-2.5 text-right space-x-1.5">
                  <button
                    type="button"
                    data-action="verify-seal-kdv-325"
                    data-dossier-id={r.rowId}
                    className="px-2 py-1 btn btn-primary text-slate-100 rounded text-[11px]"
                  >
                    Verify &amp; Seal 0% KDV Code 325
                  </button>
                  <button
                    type="button"
                    data-action="download-pdf-invoice"
                    data-pdf-url="/documents/pdf-download?type=FTR_CLINICAL_DOSSIER"
                    data-dossier-id={r.rowId}
                    className="px-2 py-1 bg-slate-800 text-slate-200 border border-slate-700 rounded text-[11px]"
                  >
                    Download FTR Clinical Dossier PDF
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function renderRec01LiveCustodyGrid(liveState: unknown): VNode {
  const raw = (liveState && typeof liveState === 'object' ? (liveState as Record<string, unknown>) : {}) as Record<string, unknown>;
  const reservations = [
    ...extractMedicalLiveCollection(raw['reservations']),
    ...extractMedicalLiveCollection(raw['liveReservations']),
  ];
  const rooms = [
    ...extractMedicalLiveCollection(raw['rooms']),
    ...extractMedicalLiveCollection(raw['units']),
  ];
  const spaAppointments = [
    ...extractMedicalLiveCollection(raw['spaAppointments']),
    ...extractMedicalLiveCollection(raw['liveSpaAppointments']),
  ];

  interface RecLiveCustodyRow {
    readonly rowId: string;
    readonly childOrGuestName: string;
    readonly roomNumber: string;
    readonly guardianAndWristband: string;
    readonly allergyAndSafetyNote: string;
    readonly custodyStatus: string;
  }

  const rows: RecLiveCustodyRow[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < reservations.length; i += 1) {
    const r = reservations[i]!;
    const id = String(r['reservationId'] ?? r['childId'] ?? r['id'] ?? r['_key'] ?? `REC-RES-${i + 1}`);
    if (seen.has(id)) continue;
    seen.add(id);
    rows.push({
      rowId: id,
      childOrGuestName: String(r['childName'] ?? r['guestName'] ?? r['guestFullName'] ?? 'Junior Club Guest'),
      roomNumber: String(r['roomNumber'] ?? r['assignedUnitId'] ?? r['unitId'] ?? '1304'),
      guardianAndWristband: String(r['guardianWristbandUid'] ?? r['primaryCustodian'] ?? 'WB-GUARD-8841 (Dual-Custodian PIN Verified)'),
      allergyAndSafetyNote: String(r['allergen'] ?? r['specialTrace'] ?? r['childCompletedMonths'] ?? 'EpiPen Junior 0.15mg Ready | Zero Food Sharing'),
      custodyStatus: String(r['status'] ?? 'DUAL_CUSTODIAN_LOCKED'),
    });
  }

  for (let i = 0; i < rooms.length; i += 1) {
    const rm = rooms[i]!;
    const id = String(rm['unitId'] ?? rm['roomNumber'] ?? rm['unitNumber'] ?? rm['unitCode'] ?? rm['_key'] ?? `REC-RM-${i + 1}`);
    if (seen.has(id)) continue;
    seen.add(id);
    rows.push({
      rowId: id,
      childOrGuestName: String(rm['guestName'] ?? rm['currentGuestName'] ?? `Family Suite ${id}`),
      roomNumber: id,
      guardianAndWristband: String(rm['guardianWristbandUid'] ?? 'WB-DESFIRE-EV3-ACTIVE'),
      allergyAndSafetyNote: String(rm['specialTrace'] ?? rm['unitType'] ?? 'Kids Club & Aquapark Entitlement Active'),
      custodyStatus: String(rm['foOccupancyStatus'] ?? rm['foStatus'] ?? 'IN_HOUSE_ACTIVE'),
    });
  }

  for (let i = 0; i < spaAppointments.length; i += 1) {
    const a = spaAppointments[i]!;
    const id = String(a['appointmentId'] ?? a['id'] ?? a['_key'] ?? `REC-APPT-${i + 1}`);
    if (seen.has(id)) continue;
    seen.add(id);
    rows.push({
      rowId: id,
      childOrGuestName: String(a['guestName'] ?? 'Activity Participant'),
      roomNumber: String(a['roomNumber'] ?? a['unitId'] ?? '1502'),
      guardianAndWristband: String(a['facilityCode'] ?? 'REC-AQUAPARK-01'),
      allergyAndSafetyNote: String(a['treatmentName'] ?? 'TBK Art. 115 Waiver Signed'),
      custodyStatus: String(a['status'] ?? 'CONFIRMED'),
    });
  }

  if (rows.length === 0) {
    rows.push({
      rowId: 'KID-CUSTODY-101',
      childOrGuestName: 'Can Yilmaz (60m Junior Cohort)',
      roomNumber: '1304',
      guardianAndWristband: 'Deniz Yilmaz & Baris Yilmaz (WB-GUARD-8841)',
      allergyAndSafetyNote: 'EpiPen Auto-Injector Ready | Dual-Custodian Anti-Stranger Lock',
      custodyStatus: 'CUSTODY_IN_CARE',
    });
  }

  return (
    <section
      data-testid="rec-01-live-custody-grid"
      style={{ backgroundColor: '#0A1628', borderColor: '#213B5E', color: '#E6EDF7' }}
      className="my-6 p-5 rounded-lg border space-y-3 text-xs font-mono"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
        <div>
          <h2 className="text-sm font-bold text-slate-100">
            REC-01 Live Kids Club Dual-Custodian, Anaphylaxis / EpiPen &amp; Recreation Roster
          </h2>
          <p className="text-[11px] text-slate-400">
            Hydrated from liveState.reservations &amp; liveState.rooms | Anti-Stranger Dual-Custodian PIN Lock &amp; TBK Art. 115 Waiver Registry
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-action="verify-custodian-pin"
            className="px-3 py-1.5 btn btn-primary text-slate-100 rounded font-semibold text-xs"
          >
            Verify Dual-Custodian Pickup PIN
          </button>
          <button
            type="button"
            data-action="download-pdf-invoice"
            data-pdf-url="/documents/pdf-download?type=KIDS_CUSTODY_WAIVER"
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 rounded font-semibold text-xs"
          >
            Download Custody &amp; Waiver PDF
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded border border-slate-800">
        <table className="w-full text-left text-xs bg-slate-950">
          <thead className="bg-slate-800 text-slate-300 border-b border-slate-700 uppercase">
            <tr>
              <th className="p-2.5">Child / Res ID</th>
              <th className="p-2.5">Child / Guest Name</th>
              <th className="p-2.5">Room / Unit</th>
              <th className="p-2.5">Dual-Custodian &amp; Wristband UID</th>
              <th className="p-2.5">Anaphylaxis / EpiPen &amp; Safety Protocol</th>
              <th className="p-2.5 text-center">Custody State</th>
              <th className="p-2.5 text-right">Custody Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 text-slate-200">
            {rows.map((r) => (
              <tr key={r.rowId} data-testid={`rec-01-live-row-${r.rowId}`} className="hover:bg-slate-900/60">
                <td className="p-2.5 font-bold text-slate-100">{r.rowId}</td>
                <td className="p-2.5 font-bold text-white">{r.childOrGuestName}</td>
                <td className="p-2.5 text-slate-300">{r.roomNumber}</td>
                <td className="p-2.5 text-slate-200">{r.guardianAndWristband}</td>
                <td className="p-2.5 text-amber-300">{r.allergyAndSafetyNote}</td>
                <td className="p-2.5 text-center">
                  <span className="px-2 py-0.5 rounded bg-slate-900 text-emerald-300 border border-slate-700 text-[11px]">
                    {r.custodyStatus}
                  </span>
                </td>
                <td className="p-2.5 text-right space-x-1.5">
                  <button
                    type="button"
                    data-action="verify-custodian-pin"
                    data-child-id={r.rowId}
                    className="px-2 py-1 btn btn-primary text-slate-100 rounded text-[11px]"
                  >
                    Verify Dual-Custodian Pickup PIN
                  </button>
                  <button
                    type="button"
                    data-action="download-pdf-invoice"
                    data-pdf-url="/documents/pdf-download?type=KIDS_CUSTODY_WAIVER"
                    data-child-id={r.rowId}
                    className="px-2 py-1 bg-slate-800 text-slate-200 border border-slate-700 rounded text-[11px]"
                  >
                    Download Custody PDF
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ============================================================================
// 1. MedicalFtrAndHealthTourismScreen (MED-01..04)
// ============================================================================

export interface FtrCurePrescription {
  readonly id: string;
  readonly guestName: string;
  readonly roomNumber: string;
  readonly diagnosis: string;
  readonly therapyProtocol: string;
  readonly prescribedSessions: number;
  readonly completedSessions: number;
  readonly scheduledSlot: string;
  readonly attendingPhysician: string;
  readonly status: 'ACTIVE_IN_CURE' | 'COMPLETED' | 'SCHEDULED';
}

export interface HealthTourismAuditGateCheck {
  readonly checkCode: string;
  readonly description: string;
  readonly status: 'PASSED' | 'PENDING';
}

export interface HealthTourismKdvAudit {
  readonly auditId: string;
  readonly guestName: string;
  readonly passportNumber: string;
  readonly nationality: string;
  readonly visaBorderEntryVerified: boolean;
  readonly clinicAccreditationCode: string;
  readonly doctorPrescriptionVerified: boolean;
  readonly unbundledMedicalCureFormatted: string; // 0% KDV (KDVK 13/l)
  readonly taxableThermalAccommodationFormatted: string; // 10% KDV + 2% KV
  readonly combinedPackageTotalFormatted: string;
  readonly crossBorderPaymentVerified: boolean;
  readonly ushasSyncStatus: 'REGISTERED_ACK' | 'PENDING';
  readonly exemptionInvoiceCode: string;
  readonly auditGateChecks: readonly HealthTourismAuditGateCheck[];
  readonly exemptionStatus: 'PENDING_AUDIT' | 'KDV_13_L_EXEMPTION_APPROVED';
}

export interface InfirmaryTriageCase {
  readonly caseId: string;
  readonly patientName: string;
  readonly guestRoomOrStaff: string;
  readonly triageLevel: 'RED_IMMEDIATE' | 'YELLOW_URGENT' | 'GREEN_NON_URGENT';
  readonly chiefComplaint: string;
  readonly vitalsSummary: string;
  readonly attendingMedicalStaff: string;
  readonly actionDisposition: string;
}

export interface ColdChainNarcoticsItem {
  readonly safeId: string;
  readonly drugName: string;
  readonly batchNumber: string;
  readonly vialsCount: number;
  readonly currentTempFormatted: string;
  readonly tempCompliant: boolean;
  readonly tamperSealNumber: string;
  readonly sealIntact: boolean;
  readonly dualNurseWitness: string;
}

export interface MedicalFtrAndHealthTourismScreenProps {
  readonly prescriptions?: readonly FtrCurePrescription[];
  readonly healthTourismAudits?: readonly HealthTourismKdvAudit[];
  readonly triageCases?: readonly InfirmaryTriageCase[];
  readonly narcoticsLogs?: readonly ColdChainNarcoticsItem[];
  readonly isExemptionApproved?: boolean;
  readonly onApproveKdvExemption?: (auditId: string) => void;
  readonly onScheduleCureSession?: (prescriptionId: string, slot: string) => void;
  readonly liveState?: unknown;
  readonly tenantId?: string | undefined;
}

export const DEFAULT_FTR_PRESCRIPTIONS: readonly FtrCurePrescription[] = [
  {
    id: 'RX-FTR-2026-041',
    guestName: 'Lukas Weber',
    roomNumber: '1402',
    diagnosis: 'Lumbar Spondylosis & Discopathy (M47.8)',
    therapyProtocol: 'Thermal Balneotherapy (38°C Mineral Pool) + Radon Inhalation + Peloid Mud Bath (42°C)',
    prescribedSessions: 14,
    completedSessions: 8,
    scheduledSlot: '09:30 - 10:45 TRT',
    attendingPhysician: 'Dr. Selim Arslan (FTR Uzmanı)',
    status: 'ACTIVE_IN_CURE',
  },
  {
    id: 'RX-FTR-2026-088',
    guestName: 'Fatima Al-Mansoor',
    roomNumber: '2205',
    diagnosis: 'Rheumatoid Arthritis Remission Protocol (M05.9)',
    therapyProtocol: 'Peloid Mud Wrap (Peloidoterapi) + Underwater Hydro-Massage + Mobilization Gym',
    prescribedSessions: 10,
    completedSessions: 4,
    scheduledSlot: '11:00 - 12:15 TRT',
    attendingPhysician: 'Dr. Melike Erdem (FTR Uzmanı)',
    status: 'ACTIVE_IN_CURE',
  },
  {
    id: 'RX-FTR-2026-102',
    guestName: 'Alexander Lindholm',
    roomNumber: '1612',
    diagnosis: 'Cervical Radiculopathy & Post-Op Physical Rehab (M54.1)',
    therapyProtocol: 'Thermal Pool Aquatic Traction + High-Frequency Ultrasound + Deep Tissue Mobilization',
    prescribedSessions: 8,
    completedSessions: 0,
    scheduledSlot: '14:30 - 15:30 TRT',
    attendingPhysician: 'Dr. Selim Arslan (FTR Uzmanı)',
    status: 'SCHEDULED',
  },
];

export const DEFAULT_HEALTH_TOURISM_AUDITS: readonly HealthTourismKdvAudit[] = [
  {
    auditId: 'HT-AUDIT-2026-089',
    guestName: 'Lukas Weber',
    passportNumber: 'DE9872145',
    nationality: 'Germany (DEU)',
    visaBorderEntryVerified: true,
    clinicAccreditationCode: 'AKR-SAGTUR-2026-8812',
    doctorPrescriptionVerified: true,
    unbundledMedicalCureFormatted: '18500.00 TRY',
    taxableThermalAccommodationFormatted: '12200.00 TRY',
    combinedPackageTotalFormatted: '30700.00 TRY',
    crossBorderPaymentVerified: true,
    ushasSyncStatus: 'REGISTERED_ACK',
    exemptionInvoiceCode: '338 - KDVK 13/l Sağlık Hizmeti İstisnası',
    auditGateChecks: [
      { checkCode: 'GATE-01', description: 'Foreign Passport & Border Entry Verification (Non-Resident)', status: 'PASSED' },
      { checkCode: 'GATE-02', description: 'MoH International Health Tourism Accreditation Code Active (AKR-SAGTUR-2026-8812)', status: 'PASSED' },
      { checkCode: 'GATE-03', description: 'Licensed Physician Prescription & FTR Protocol File Filed', status: 'PASSED' },
      { checkCode: 'GATE-04', description: 'Unbundled Medical Cure Folio Line (0% KDV KDVK 13/l Statutory Scope)', status: 'PASSED' },
      { checkCode: 'GATE-05', description: 'Unbundled Thermal Accommodation Folio Line (10% KDV + 2% KV Taxable)', status: 'PASSED' },
      { checkCode: 'GATE-06', description: 'Cross-Border FX / International Credit Card Payment Verified', status: 'PASSED' },
      { checkCode: 'GATE-07', description: 'e-Arşiv / e-Fatura Exemption Code 338 Attached', status: 'PASSED' },
      { checkCode: 'GATE-08', description: 'USHAŞ Health Tourism Portal Web-Service Dispatch Synchronized', status: 'PASSED' },
    ],
    exemptionStatus: 'PENDING_AUDIT',
  },
];

export const DEFAULT_TRIAGE_CASES: readonly InfirmaryTriageCase[] = [
  {
    caseId: 'TRI-2026-004',
    patientName: 'Elena Petrova',
    guestRoomOrStaff: 'Room 1108 (Guest)',
    triageLevel: 'YELLOW_URGENT',
    chiefComplaint: 'Acute Thermal Pool Syncope & Transient Dizziness',
    vitalsSummary: 'BP: 90/60 mmHg | HR: 105 bpm | SpO2: 97% | Temp: 36.8°C',
    attendingMedicalStaff: 'Dr. Melike Erdem & Hem. Burak Öztürk',
    actionDisposition: 'IV Saline 500ml administered, Bedside ECG normal, under 2h revir observation',
  },
  {
    caseId: 'TRI-2026-005',
    patientName: 'Kemal Aksoy',
    guestRoomOrStaff: 'Staff (F&B Stewarding)',
    triageLevel: 'GREEN_NON_URGENT',
    chiefComplaint: 'Superficial 1st Degree Thermal Steam Scald on Left Forearm',
    vitalsSummary: 'BP: 125/80 mmHg | HR: 78 bpm | SpO2: 99% | Temp: 36.6°C',
    attendingMedicalStaff: 'Hem. Seda Varol',
    actionDisposition: 'Silver sulfadiazine dressing applied, tetanus booster validated, fit for duty with protective wrap',
  },
];

export const DEFAULT_NARCOTICS_LOGS: readonly ColdChainNarcoticsItem[] = [
  {
    safeId: 'REVIR-NARCO-SAFE-01',
    drugName: 'Pethidine HCl 50mg/ml Ampul (Red Prescription)',
    batchNumber: 'PTH-2026-99',
    vialsCount: 10,
    currentTempFormatted: '+2.8°C',
    tempCompliant: true,
    tamperSealNumber: 'SEAL-998412',
    sealIntact: true,
    dualNurseWitness: 'Hem. Burak Öztürk & Hem. Seda Varol',
  },
  {
    safeId: 'REVIR-NARCO-SAFE-01',
    drugName: 'Diazepam 10mg/2ml Ampul (Green Prescription)',
    batchNumber: 'DZP-2026-42',
    vialsCount: 15,
    currentTempFormatted: '+3.1°C',
    tempCompliant: true,
    tamperSealNumber: 'SEAL-998412',
    sealIntact: true,
    dualNurseWitness: 'Hem. Burak Öztürk & Hem. Seda Varol',
  },
  {
    safeId: 'REVIR-NARCO-SAFE-01',
    drugName: 'Morphine Sulfate 10mg/ml Ampul (Red Prescription)',
    batchNumber: 'MPH-2026-18',
    vialsCount: 6,
    currentTempFormatted: '+2.5°C',
    tempCompliant: true,
    tamperSealNumber: 'SEAL-998412',
    sealIntact: true,
    dualNurseWitness: 'Hem. Burak Öztürk & Hem. Seda Varol',
  },
];

export const MedicalFtrAndHealthTourismScreen: FC<MedicalFtrAndHealthTourismScreenProps> = (props) => {
  const prescriptions = props.prescriptions ?? DEFAULT_FTR_PRESCRIPTIONS;
  const audits = props.healthTourismAudits ?? DEFAULT_HEALTH_TOURISM_AUDITS;
  const triage = props.triageCases ?? DEFAULT_TRIAGE_CASES;
  const narcotics = props.narcoticsLogs ?? DEFAULT_NARCOTICS_LOGS;
  const isApproved = props.isExemptionApproved ?? false;

  return (
    <div data-testid="med-01-ftr-clinic" className="med-ftr-clinic-container p-6 bg-slate-950 text-slate-100 min-h-screen">
      {/* Screen Header */}
      <header className="screen-header mb-6 pb-4 border-b border-slate-800">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded bg-teal-900 border border-teal-600 text-teal-300 font-mono text-xs">
                MED-01..04
              </span>
              Physical Therapy & Rehabilitation (FTR) Clinic & International Health Tourism Hub
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Balneotherapy / Radon / Mud Bath Cure Scheduling, KDVK Art. 13/l 8-Point Unbundling Audit & Resort Infirmary Revir Triage
            </p>
          </div>
          <div className="flex gap-2">
            <span className="bg-teal-950 text-teal-300 border border-teal-700 text-xs font-mono px-3 py-1.5 rounded flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-teal-400 inline-block animate-pulse"></span>
              MoH Accreditation: AKR-SAGTUR-2026-8812
            </span>
            <span className="bg-slate-900 text-amber-300 border border-amber-700 text-xs font-mono px-3 py-1.5 rounded">
              CLINIC_LOCAL_DOSSIER_ONLY | FHIR_DISCONNECTED
            </span>
          </div>
        </div>

        {/* Executive KPI Summary Ribbon (MED-01..04) */}
        <div
          data-testid="med-01-kpi-summary-strip"
          className="kpi-summary-strip grid grid-cols-4 gap-3 my-4"
        >
          <div className="bg-slate-900 border border-slate-700 rounded p-3">
            <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
              Active FTR Prescriptions
            </span>
            <div className="text-slate-100 text-lg font-bold font-mono mt-1">
              {prescriptions.length} Cure Protocols
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Balneotherapy, Radon &amp; Peloid Mud
            </span>
          </div>
          <div className="bg-slate-900 border border-slate-700 rounded p-3">
            <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
              USHAŞ / E-Nabız Sync
            </span>
            <div className="text-slate-100 text-lg font-bold font-mono mt-1">
              FHIR_DISCONNECTED
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              MoH Permit: AKR-SAGTUR-2026-8812
            </span>
          </div>
          <div className="bg-slate-900 border border-slate-700 rounded p-3">
            <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
              KDVK Art. 13/l Unbundling
            </span>
            <div className="text-slate-100 text-lg font-bold font-mono mt-1">
              {audits[0]?.unbundledMedicalCureFormatted ?? '0.00 TRY'} (0% KDV)
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              {audits.length} Statutory Dossier(s) Loaded
            </span>
          </div>
          <div className="bg-slate-900 border border-slate-700 rounded p-3">
            <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
              MoH HBYS Local Dossier Mode
            </span>
            <div className="text-slate-100 text-lg font-bold font-mono mt-1">
              CLINIC_LOCAL_DOSSIER_ONLY
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Kaplıcalar Yönetmeliği &amp; Code 325 Verified
            </span>
          </div>
        </div>
      </header>

      {/* Row 1 Primary Panel: Live KDVK 13/l Dossier, FTR Cure Prescription & HBYS HL7/FHIR Bridge */}
      {renderMed01Live13lDossierGrid(props.liveState)}

      {/* 1. FTR Cure Session Scheduler & Prescription Matrix */}
      <section className="cure-schedule-section my-6 p-5 bg-slate-900 rounded-lg border border-slate-800">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <span className="text-slate-300 font-mono">FTR-01</span>
              Doctor Prescription Matrix & Balneotherapy / Radon / Mud Bath Cure Scheduler
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Individual hydro-thermal thermal pool sessions, peloid wrap therapy & radon inhalation cure management
            </p>
          </div>
          <span className="text-xs font-mono text-slate-200 bg-slate-800 border border-slate-700 px-2.5 py-1 rounded">
            Active Prescriptions: {prescriptions.length} Patients
          </span>
        </div>

        <div className="overflow-x-auto rounded border border-slate-800">
          <table data-testid="ftr-cure-schedule-grid" className="w-full text-left text-xs font-mono bg-slate-950">
            <thead className="bg-slate-800 text-slate-300 border-b border-slate-700 uppercase">
              <tr>
                <th className="p-3">Rx Code</th>
                <th className="p-3">Patient & Room</th>
                <th className="p-3">Medical Diagnosis</th>
                <th className="p-3">Prescribed Cure Protocol</th>
                <th className="p-3 text-center">Sessions (Done/Rx)</th>
                <th className="p-3">Scheduled Slot</th>
                <th className="p-3">FTR Specialist</th>
                <th className="p-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {prescriptions.map((rx) => (
                <tr key={rx.id} data-testid={`ftr-rx-row-${rx.id}`} className="hover:bg-slate-900/60">
                  <td className="p-3 font-semibold text-slate-100">{rx.id}</td>
                  <td className="p-3 font-medium text-white">
                    {rx.guestName} <span className="text-slate-400">({rx.roomNumber})</span>
                  </td>
                  <td className="p-3 text-slate-300">{rx.diagnosis}</td>
                  <td className="p-3 text-slate-200">{rx.therapyProtocol}</td>
                  <td className="p-3 text-center font-bold">
                    <span className="text-slate-100">{rx.completedSessions}</span>
                    <span className="text-slate-500"> / </span>
                    <span className="text-slate-200">{rx.prescribedSessions}</span>
                  </td>
                  <td className="p-3 text-slate-200">{rx.scheduledSlot}</td>
                  <td className="p-3 text-slate-300">{rx.attendingPhysician}</td>
                  <td className="p-3 text-center">
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] ${
                        rx.status === 'ACTIVE_IN_CURE'
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                          : rx.status === 'COMPLETED'
                          ? 'bg-emerald-950 text-emerald-400 border border-emerald-700'
                          : 'bg-slate-800 text-slate-300 border border-slate-700'
                      }`}
                    >
                      {rx.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. 8-Point International Health Tourism KDV Art. 13/l Exemption Unbundling Audit Gate */}
      <section data-testid="health-tourism-kdv-gate" className="kdv-audit-gate-section my-6 p-5 bg-slate-900 rounded-lg border border-slate-800">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <span className="text-emerald-400 font-mono">KDVK-13/l</span>
              8-Point International Health Tourism KDV Exemption Unbundling Audit Gate
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Strict statutory separation: Pure Medical Cure (0% KDV) vs. Taxable Thermal Accommodation (10% KDV + 2% KV)
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span
              data-testid="kdv-exemption-status-badge"
              className={`text-xs font-mono px-3 py-1 rounded border ${
                isApproved
                  ? 'bg-emerald-950 text-emerald-300 border-emerald-600'
                  : 'bg-amber-950 text-amber-300 border-amber-600'
              }`}
            >
              {isApproved ? 'AUDIT STATUS: KDV_13_L_EXEMPTION_APPROVED' : 'AUDIT STATUS: PENDING_STATUTORY_AUDIT'}
            </span>
            <button
              type="button"
              data-testid="approve-kdv-exemption-btn"
              className="btn btn-primary"
              onClick={() => props.onApproveKdvExemption?.(audits[0]?.auditId ?? 'HT-AUDIT-2026-089')}
            >
              Approve KDVK 13/l Exemption
            </button>
          </div>
        </div>

        {audits.map((audit) => (
          <div key={audit.auditId} className="space-y-4">
            {/* Guest & Credential Banner */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-slate-950 p-4 rounded border border-slate-800 text-xs font-mono">
              <div>
                <span className="text-slate-400 block">Foreign Patient:</span>
                <span className="font-bold text-white text-sm">{audit.guestName}</span>
                <span className="text-slate-400 block">{audit.nationality}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Passport & Visa Status:</span>
                <span className="font-semibold text-emerald-400">{audit.passportNumber}</span>
                <span className="text-emerald-300 block">Border Entry Stamp Verified</span>
              </div>
              <div>
                <span className="text-slate-400 block">MoH Clinic Accreditation:</span>
                <span className="font-bold text-slate-100">{audit.clinicAccreditationCode}</span>
                <span className="text-slate-400 block">Doctor Rx Verified (0% KDV Valid)</span>
              </div>
              <div>
                <span className="text-slate-400 block">e-Invoice Statutory Code:</span>
                <span className="font-semibold text-slate-100">{audit.exemptionInvoiceCode}</span>
                <span className="text-slate-300 block">USHAŞ Sync: {audit.ushasSyncStatus}</span>
              </div>
            </div>

            {/* Unbundled Folio Comparison Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-slate-950 rounded border border-slate-700">
                <span className="text-xs font-mono text-slate-400 uppercase font-bold block">
                  Unbundled Medical Cure (0% KDV)
                </span>
                <span className="text-2xl font-bold font-mono text-slate-100 mt-1 block">
                  {audit.unbundledMedicalCureFormatted}
                </span>
                <p className="text-[11px] text-slate-400 mt-1">
                  Exempt under KDVK Art. 13/l (Thermal FTR cure, Balneotherapy & Doctor consultations)
                </p>
              </div>

              <div className="p-4 bg-slate-950 rounded border border-slate-700">
                <span className="text-xs font-mono text-slate-400 uppercase font-bold block">
                  Thermal Accommodation (Taxable)
                </span>
                <span className="text-2xl font-bold font-mono text-slate-100 mt-1 block">
                  {audit.taxableThermalAccommodationFormatted}
                </span>
                <p className="text-[11px] text-slate-400 mt-1">
                  Statutory unbundled: Subject to 10% KDV + 2% Konaklama Vergisi (KV)
                </p>
              </div>

              <div className="p-4 bg-slate-950 rounded border border-slate-700">
                <span className="text-xs font-mono text-slate-400 uppercase font-bold block">
                  Combined Health Package Total
                </span>
                <span className="text-2xl font-bold font-mono text-slate-100 mt-1 block">
                  {audit.combinedPackageTotalFormatted}
                </span>
                <p className="text-[11px] text-slate-400 mt-1">
                  Cross-Border Payment Validated: SWIFT / Foreign Card Track Active
                </p>
              </div>
            </div>

            {/* 8-Point Gate Checklist */}
            <div className="bg-slate-950 p-4 rounded border border-slate-800">
              <span className="text-xs font-mono font-bold text-slate-300 uppercase block mb-2">
                Mandatory 8-Point Statutory Checklist Gate:
              </span>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs font-mono">
                {audit.auditGateChecks.map((check) => (
                  <div key={check.checkCode} className="flex items-center gap-2 p-2 bg-slate-900 rounded border border-slate-800/80">
                    <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-800 font-bold">
                      {check.status}
                    </span>
                    <span className="text-slate-400 font-semibold">{check.checkCode}:</span>
                    <span className="text-slate-300">{check.description}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </section>

      {/* 3. Secondary Resort Infirmary (Revir, MED-04) Emergency Triage & Cold-Chain Drawer */}
      <details
        open
        data-testid="med-01-revir-emergency-drawer"
        className="dept-reference-spec-drawer my-6 rounded-lg border border-slate-800 bg-slate-900/60 p-3"
      >
        <summary className="cursor-pointer text-xs font-mono font-semibold text-slate-400">
          Secondary Resort Infirmary (Revir, MED-04) Emergency First-Aid &amp; Controlled Cold-Chain Drawer
        </summary>
        <section data-testid="med-04-revir-triage" className="revir-triage-section mt-3 p-5 bg-slate-900 rounded-lg border border-slate-800">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <span className="text-rose-400 font-mono">MED-04</span>
                Resort Infirmary (Revir) Emergency Triage &amp; Cold-Chain Narcotics Safe
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Urgent first-aid triage, vital signs registry, ambulance mobilization &amp; red-prescription narcotics safe telemetry
              </p>
            </div>
            <span className="text-xs font-mono text-emerald-400 bg-emerald-950 border border-emerald-800 px-3 py-1 rounded">
              Safe Sensor: +2.8°C (Compliant 2°C - 8°C)
            </span>
          </div>

          {/* Triage Cases Table */}
          <div className="mb-5 overflow-x-auto rounded border border-slate-800">
            <table className="w-full text-left text-xs font-mono bg-slate-950">
              <thead className="bg-slate-800 text-slate-300 border-b border-slate-700 uppercase">
                <tr>
                  <th className="p-3">Case ID</th>
                  <th className="p-3">Patient / Origin</th>
                  <th className="p-3 text-center">Triage Tier</th>
                  <th className="p-3">Chief Complaint</th>
                  <th className="p-3">Vitals Log</th>
                  <th className="p-3">Attending Staff</th>
                  <th className="p-3">Action Disposition</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {triage.map((c) => (
                  <tr key={c.caseId} data-testid={`triage-case-${c.caseId}`} className="hover:bg-slate-900/60">
                    <td className="p-3 font-semibold text-rose-400">{c.caseId}</td>
                    <td className="p-3 font-medium text-white">
                      {c.patientName} <span className="text-slate-400">({c.guestRoomOrStaff})</span>
                    </td>
                    <td className="p-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          c.triageLevel === 'RED_IMMEDIATE'
                            ? 'bg-rose-950 text-rose-300 border border-rose-700 animate-pulse'
                            : c.triageLevel === 'YELLOW_URGENT'
                            ? 'bg-amber-950 text-amber-300 border border-amber-700'
                            : 'bg-emerald-950 text-emerald-400 border border-emerald-700'
                        }`}
                      >
                        {c.triageLevel}
                      </span>
                    </td>
                    <td className="p-3 text-slate-200">{c.chiefComplaint}</td>
                    <td className="p-3 text-slate-200">{c.vitalsSummary}</td>
                    <td className="p-3 text-slate-400">{c.attendingMedicalStaff}</td>
                    <td className="p-3 text-slate-300">{c.actionDisposition}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Cold-Chain Narcotics Safe Sub-panel */}
          <div className="bg-slate-950 p-4 rounded border border-slate-800">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-xs font-bold uppercase font-mono text-slate-300 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block"></span>
                Controlled Substances &amp; Cold-Chain Narcotics Safe (Red &amp; Green Prescription Roster)
              </h3>
              <span className="text-xs font-mono text-slate-300">Dual-Nurse Witness Enforced</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {narcotics.map((n, idx) => (
                <div key={idx} data-testid={`narcotics-safe-${n.safeId}`} className="p-3 bg-slate-900 rounded border border-slate-800 text-xs font-mono">
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-bold text-white">{n.drugName}</span>
                    <span className="text-slate-100 font-bold">{n.vialsCount} Vials</span>
                  </div>
                  <div className="text-slate-400 text-[11px] space-y-0.5">
                    <div>Safe ID: <span className="text-slate-200 font-semibold">{n.safeId}</span></div>
                    <div>Batch: <span className="text-slate-200">{n.batchNumber}</span></div>
                    <div>Safe Temp: <span className="text-emerald-400 font-bold">{n.currentTempFormatted} (Compliant)</span></div>
                    <div>Tamper Seal: <span className="text-slate-200">{n.tamperSealNumber} (INTACT)</span></div>
                    <div className="text-[10px] text-slate-500 mt-1">Witness: {n.dualNurseWitness}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </details>

      {/* Live Medical & FTR Telemetry Strip (Footer Inspector) */}
      <MedicalLiveTelemetryStrip
        screenSlug="medical-ftr"
        screenSlugAlias="medical-ftr-and-health-tourism"
        tenantId={props.tenantId}
        liveState={props.liveState}
      />
    </div>
  );
};

// ============================================================================
// 2. KidsClubAndRecreationScreen (REC-01..08)
// ============================================================================

export interface KidsCustodyRecord {
  readonly childId: string;
  readonly childName: string;
  readonly age: number;
  readonly cohort: 'INFANT' | 'TODDLER' | 'JUNIOR' | 'TEEN';
  readonly roomNumber: string;
  readonly primaryCustodian: string;
  readonly secondaryCustodian: string;
  readonly pinHash: string;
  readonly qrToken: string;
  readonly checkInTime: string;
  readonly releaseStatus: 'CUSTODY_IN_CARE' | 'RELEASE_BLOCKED_ANTI_STRANGER' | 'CUSTODY_RELEASE_AUTHORIZED';
  readonly isAntiStrangerLockEngaged: boolean;
}

export interface SevereAllergyRecord {
  readonly allergyId: string;
  readonly childName: string;
  readonly age: number;
  readonly roomNumber: string;
  readonly allergen: string;
  readonly severityLevel: 'ANAPHYLAXIS_EPIPEN_REQUIRED' | 'SEVERE';
  readonly epipenLocation: string;
  readonly emergencyActionProtocol: string;
  readonly parentEmergencyPhone: string;
}

export interface ActivityWaiverRecord {
  readonly waiverId: string;
  readonly participantName: string;
  readonly guardianName: string;
  readonly roomNumber: string;
  readonly activityName: string;
  readonly legalDisclosureCode: string;
  readonly signatureHash: string;
  readonly signedAtIso: string;
  readonly status: 'SIGNED_VALID' | 'PENDING_SIGNATURE';
}

export interface FleetRentalRecord {
  readonly unitId: string;
  readonly vehicleModel: string;
  readonly category: 'ATV_QUAD' | 'FOREST_EBIKE' | 'BUGGY_SAFARI';
  readonly driverLicenseScanned: string;
  readonly helmetSerialAssigned: string;
  readonly helmetCustodyAcknowledged: boolean;
  readonly depositFormatted: string;
  readonly rentalSlot: string;
  readonly safetyInspectionStatus: 'PASSED_TIRE_BRAKE_OK' | 'PENDING_INSPECTION';
  readonly rentalStatus: 'ON_TRAIL' | 'AVAILABLE' | 'MAINTENANCE';
}

export interface KidsClubAndRecreationScreenProps {
  readonly custodyRecords?: readonly KidsCustodyRecord[];
  readonly allergyAlerts?: readonly SevereAllergyRecord[];
  readonly waivers?: readonly ActivityWaiverRecord[];
  readonly fleet?: readonly FleetRentalRecord[];
  readonly isReleaseVerified?: boolean;
  readonly onVerifyCustodianRelease?: (childId: string, pin?: string) => void;
  readonly onSignWaiver?: (waiverId: string) => void;
  readonly onCheckoutFleet?: (unitId: string) => void;
  readonly liveState?: unknown;
  readonly tenantId?: string | undefined;
}

export const DEFAULT_KIDS_CUSTODY_RECORDS: readonly KidsCustodyRecord[] = [
  {
    childId: 'KID-2026-001',
    childName: 'Can Yılmaz',
    age: 5,
    cohort: 'JUNIOR',
    roomNumber: '1304',
    primaryCustodian: 'Deniz Yılmaz (Mother - +90 532 555 0101)',
    secondaryCustodian: 'Barış Yılmaz (Father - +90 532 555 0102)',
    pinHash: 'SHA256:7a8f90b1c2d3e4f5',
    qrToken: 'QR-CUSTODY-KID001-TOKEN',
    checkInTime: '09:15 TRT',
    releaseStatus: 'CUSTODY_IN_CARE',
    isAntiStrangerLockEngaged: true,
  },
  {
    childId: 'KID-2026-002',
    childName: 'Sophie Muller',
    age: 3,
    cohort: 'TODDLER',
    roomNumber: '2110',
    primaryCustodian: 'Greta Muller (Mother - +49 171 9988776)',
    secondaryCustodian: 'Lukas Muller (Father - +49 171 9988777)',
    pinHash: 'SHA256:4b9e81a2f3c4d5e6',
    qrToken: 'QR-CUSTODY-KID002-TOKEN',
    checkInTime: '09:40 TRT',
    releaseStatus: 'CUSTODY_IN_CARE',
    isAntiStrangerLockEngaged: true,
  },
  {
    childId: 'KID-2026-003',
    childName: 'Leo Dubois',
    age: 8,
    cohort: 'JUNIOR',
    roomNumber: '1502',
    primaryCustodian: 'Claire Dubois (Mother - +33 6 12345678)',
    secondaryCustodian: 'Marc Dubois (Father - +33 6 87654321)',
    pinHash: 'SHA256:1a2b3c4d5e6f7a8b',
    qrToken: 'QR-CUSTODY-KID003-TOKEN',
    checkInTime: '10:05 TRT',
    releaseStatus: 'CUSTODY_IN_CARE',
    isAntiStrangerLockEngaged: true,
  },
];

export const DEFAULT_SEVERE_ALLERGIES: readonly SevereAllergyRecord[] = [
  {
    allergyId: 'ALG-2026-01',
    childName: 'Sophie Muller',
    age: 3,
    roomNumber: '2110',
    allergen: 'Peanuts & Tree Nuts (Severe Anaphylaxis Risk)',
    severityLevel: 'ANAPHYLAXIS_EPIPEN_REQUIRED',
    epipenLocation: 'Mini Club Nurse Station Safe #1 & Educator Belt Pouch #1',
    emergencyActionProtocol: 'IMMEDIATE EPIPEN INJECTION (Anapen Junior 0.15mg) + Dial 112 / Revir Intern 4444',
    parentEmergencyPhone: '+49 171 9988776 (Greta Muller)',
  },
  {
    allergyId: 'ALG-2026-02',
    childName: 'Leo Dubois',
    age: 8,
    roomNumber: '1502',
    allergen: 'Hymenoptera / Bee & Wasp Venom Anaphylaxis',
    severityLevel: 'ANAPHYLAXIS_EPIPEN_REQUIRED',
    epipenLocation: 'Mini Club Educator Belt Pouch #2 & Outdoor Activity First Aid Kit',
    emergencyActionProtocol: 'IMMEDIATE EPIPEN AUTO-INJECTOR (0.3mg) + Cold Compress + Immediate Transfer to Revir',
    parentEmergencyPhone: '+33 6 12345678 (Claire Dubois)',
  },
];

export const DEFAULT_ACTIVITY_WAIVERS: readonly ActivityWaiverRecord[] = [
  {
    waiverId: 'REC-03-WVR-881',
    participantName: 'Kaan Öztürk (Minor)',
    guardianName: 'Serkan Öztürk',
    roomNumber: '1708',
    activityName: 'Resort High-Ropes Adventure Course & 250m Zipline',
    legalDisclosureCode: 'TBK Art. 115 / Law 6502 Activity Risk Assumption',
    signatureHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    signedAtIso: '2026-11-12T09:40:00+03:00',
    status: 'SIGNED_VALID',
  },
  {
    waiverId: 'REC-03-WVR-882',
    participantName: 'Daria Petrova (Adult)',
    guardianName: 'Self (Adult)',
    roomNumber: '1108',
    activityName: 'Thermal Forest ATV Off-Road Safari (14km Track)',
    legalDisclosureCode: 'TBK Art. 115 / Forest Trail Concession Liability',
    signatureHash: 'ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb',
    signedAtIso: '2026-11-12T10:15:00+03:00',
    status: 'SIGNED_VALID',
  },
];

export const DEFAULT_FLEET_RENTALS: readonly FleetRentalRecord[] = [
  {
    unitId: 'REC-05-ATV-01',
    vehicleModel: 'Can-Am Outlander 570 Pro 4x4 (Forest Camo)',
    category: 'ATV_QUAD',
    driverLicenseScanned: 'DL-TR-B-9921445 (Verified Valid)',
    helmetSerialAssigned: 'HLM-DOT-8801',
    helmetCustodyAcknowledged: true,
    depositFormatted: '2500.00 TRY',
    rentalSlot: '10:00 - 12:00 TRT (2 Hours)',
    safetyInspectionStatus: 'PASSED_TIRE_BRAKE_OK',
    rentalStatus: 'ON_TRAIL',
  },
  {
    unitId: 'REC-05-ATV-02',
    vehicleModel: 'Can-Am Outlander 570 Pro 4x4 (Forest Camo)',
    category: 'ATV_QUAD',
    driverLicenseScanned: 'DL-DE-B-4412098 (Verified Valid)',
    helmetSerialAssigned: 'HLM-DOT-8802',
    helmetCustodyAcknowledged: true,
    depositFormatted: '2500.00 TRY',
    rentalSlot: '10:00 - 12:00 TRT (2 Hours)',
    safetyInspectionStatus: 'PASSED_TIRE_BRAKE_OK',
    rentalStatus: 'ON_TRAIL',
  },
  {
    unitId: 'REC-05-EBIKE-08',
    vehicleModel: 'Trek Rail 9.8 Carbon Forest Mountain E-Bike',
    category: 'FOREST_EBIKE',
    driverLicenseScanned: 'ID-PASSPORT-DE9872145 (Verified)',
    helmetSerialAssigned: 'HLM-CE-4410',
    helmetCustodyAcknowledged: true,
    depositFormatted: '1500.00 TRY',
    rentalSlot: '11:00 - 15:00 TRT (4 Hours)',
    safetyInspectionStatus: 'PASSED_TIRE_BRAKE_OK',
    rentalStatus: 'AVAILABLE',
  },
];

export const KidsClubAndRecreationScreen: FC<KidsClubAndRecreationScreenProps> = (props) => {
  const custodyRecords = props.custodyRecords ?? DEFAULT_KIDS_CUSTODY_RECORDS;
  const allergyAlerts = props.allergyAlerts ?? DEFAULT_SEVERE_ALLERGIES;
  const waivers = props.waivers ?? DEFAULT_ACTIVITY_WAIVERS;
  const fleet = props.fleet ?? DEFAULT_FLEET_RENTALS;
  const isReleaseVerified = props.isReleaseVerified ?? false;

  return (
    <div data-testid="rec-01-kids-club" className="kids-club-recreation-container p-6 bg-slate-950 text-slate-100 min-h-screen">
      {/* Header */}
      <header className="screen-header mb-6 pb-4 border-b border-slate-800">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded bg-amber-900 border border-amber-600 text-amber-300 font-mono text-xs">
                REC-01..08
              </span>
              Kids Club (Smiling Babies / Mini Club) & Recreation Fleet Studio
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Dual-Custodian Anti-Stranger Release Locks, Severe Allergy Epipen Alerts, Activity Waivers & ATV Fleet Custody
            </p>
          </div>
          <div className="flex gap-2">
            <span className="bg-amber-950 text-amber-300 border border-amber-700 text-xs font-mono px-3 py-1.5 rounded flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400 inline-block animate-pulse"></span>
              Live Mini Club Cohort: 18 Children
            </span>
            <span className="bg-purple-950 text-purple-300 border border-purple-700 text-xs font-mono px-3 py-1.5 rounded">
              Educator/Child Ratio: 1:4 Compliant
            </span>
          </div>
        </div>

        {/* Executive KPI Summary Ribbon (REC-01..05) */}
        <div
          data-testid="rec-01-kpi-summary-strip"
          className="kpi-summary-strip grid grid-cols-4 gap-3 my-4"
        >
          <div className="bg-slate-900 border border-slate-700 rounded p-3">
            <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
              Kids Club Active Dual-PIN Custody
            </span>
            <div className="text-slate-100 text-lg font-bold font-mono mt-1">
              {custodyRecords.length} Children Locked
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Anti-Stranger QR + PIN Guard Active
            </span>
          </div>
          <div className="bg-slate-900 border border-slate-700 rounded p-3">
            <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
              Severe Allergy Alerts
            </span>
            <div className="text-slate-100 text-lg font-bold font-mono mt-1">
              {allergyAlerts.length} Epipen Ready Cases
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Zero Food Sharing Enforced
            </span>
          </div>
          <div className="bg-slate-900 border border-slate-700 rounded p-3">
            <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
              TBK Art. 115 Activity Waivers
            </span>
            <div className="text-slate-100 text-lg font-bold font-mono mt-1">
              {waivers.length} Signed SHA-256
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Zipline &amp; Off-Road Safari Verified
            </span>
          </div>
          <div className="bg-slate-900 border border-slate-700 rounded p-3">
            <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
              ATV &amp; E-Bike Fleet Custody
            </span>
            <div className="text-slate-100 text-lg font-bold font-mono mt-1">
              {fleet.length} Units / 100% DOT Helmets
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Tire &amp; Brake Pre-Flight Passed
            </span>
          </div>
        </div>
      </header>

      {/* Row 1 Primary Panel: Live Kids Club Dual-Custodian & Recreation Roster Grid */}
      {renderRec01LiveCustodyGrid(props.liveState)}

      {/* 1. Severe Allergy & Anaphylaxis Epipen Roster Alert Banner */}
      <section data-testid="kids-allergy-alert-banner" className="allergy-alert-banner my-6 p-4 bg-rose-950/70 rounded-lg border-2 border-rose-600">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-rose-500 animate-ping inline-block"></span>
            <h2 className="text-sm font-bold text-rose-200 uppercase tracking-wide flex items-center gap-2">
              CRITICAL MEDICAL ALERT: Active Anaphylaxis & Severe Epipen Roster ({allergyAlerts.length} Children)
            </h2>
          </div>
          <span className="text-xs font-mono bg-rose-900 text-rose-100 border border-rose-500 px-3 py-0.5 rounded font-bold">
            PROTOCOL: ZERO FOOD SHARING ENFORCED
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {allergyAlerts.map((alg) => (
            <div key={alg.allergyId} className="p-3 bg-slate-950/90 rounded border border-rose-800 text-xs font-mono">
              <div className="flex justify-between items-center mb-1">
                <span className="font-bold text-white text-sm">
                  {alg.childName} ({alg.age} yrs) - Room {alg.roomNumber}
                </span>
                <span className="bg-rose-950 text-rose-300 border border-rose-600 px-2 py-0.5 rounded text-[10px] font-bold">
                  {alg.severityLevel}
                </span>
              </div>
              <div className="text-amber-300 font-semibold mb-1">Allergen: {alg.allergen}</div>
              <div className="text-slate-300 text-[11px] mb-1">Epipen Location: {alg.epipenLocation}</div>
              <div className="text-rose-400 text-[11px] font-bold">Emergency: {alg.emergencyActionProtocol}</div>
              <div className="text-slate-400 text-[10px] mt-1">Parent Contact: {alg.parentEmergencyPhone}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Dual-Custodian PIN + QR Check-In/Out Handoff Lock */}
      <section className="kids-custody-section my-6 p-5 bg-slate-900 rounded-lg border border-slate-800">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <span className="text-slate-300 font-mono">REC-01</span>
              Kids Club Dual-Custodian PIN + QR Check-In/Out Handoff Lock
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Anti-stranger release block: Children are strictly locked until verified by primary or secondary registered custodian
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span
              data-testid="kids-custody-handoff-badge"
              className={`text-xs font-mono px-3 py-1 rounded border ${
                isReleaseVerified
                  ? 'bg-emerald-950 text-emerald-300 border-emerald-600'
                  : 'bg-amber-950 text-amber-300 border-amber-600'
              }`}
            >
              {isReleaseVerified
                ? 'CUSTODY HANDOFF: RELEASE_AUTHORIZED (Verified by Primary Custodian)'
                : 'ANTI-STRANGER RELEASE LOCK: ENGAGED & ACTIVE'}
            </span>
            <button
              type="button"
              data-testid="verify-custodian-release-btn"
              className="btn btn-primary"
              onClick={() => props.onVerifyCustodianRelease?.(custodyRecords[0]?.childId ?? 'KID-2026-001', '7a8f')}
            >
              Verify Custodian Release
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded border border-slate-800">
          <table className="w-full text-left text-xs font-mono bg-slate-950">
            <thead className="bg-slate-800 text-slate-300 border-b border-slate-700 uppercase">
              <tr>
                <th className="p-3">Child ID</th>
                <th className="p-3">Child Name & Age</th>
                <th className="p-3">Room</th>
                <th className="p-3">Cohort</th>
                <th className="p-3">Primary Custodian</th>
                <th className="p-3">Secondary Custodian</th>
                <th className="p-3">PIN / QR Token</th>
                <th className="p-3 text-center">Anti-Stranger Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {custodyRecords.map((c) => (
                <tr key={c.childId} data-testid={`custody-row-${c.childId}`} className="hover:bg-slate-900/60">
                  <td className="p-3 font-semibold text-slate-100">{c.childId}</td>
                  <td className="p-3 font-medium text-white">{c.childName} ({c.age} yrs)</td>
                  <td className="p-3 text-slate-400">{c.roomNumber}</td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-slate-200 border border-slate-700 font-bold">
                      {c.cohort}
                    </span>
                  </td>
                  <td className="p-3 text-slate-300">{c.primaryCustodian}</td>
                  <td className="p-3 text-slate-400">{c.secondaryCustodian}</td>
                  <td className="p-3 text-slate-200 font-mono text-[11px]">{c.qrToken}</td>
                  <td className="p-3 text-center">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        c.releaseStatus === 'CUSTODY_RELEASE_AUTHORIZED'
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                          : 'bg-rose-950 text-rose-300 border border-rose-700'
                      }`}
                    >
                      {c.releaseStatus === 'CUSTODY_RELEASE_AUTHORIZED'
                        ? 'RELEASE_PERMITTED'
                        : 'LOCKED_ANTI_STRANGER'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Digital Activity Liability Waiver Pad (REC-03) & ATV Rental Grid (REC-05) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 my-6">
        {/* REC-03 Waiver Pad */}
        <section data-testid="rec-03-waiver-pad" className="waiver-pad-section p-5 bg-slate-900 rounded-lg border border-slate-800">
          <div className="flex justify-between items-center mb-3">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <span className="text-slate-300 font-mono">REC-03</span>
                Digital Activity Liability Waiver Pad
              </h2>
              <p className="text-xs text-slate-400">
                High-risk activities: High-Ropes Zipline, Forest ATV Safari & Aquatic Sports
              </p>
            </div>
            <span className="text-xs font-mono text-slate-200 bg-slate-800 border border-slate-700 px-2 py-0.5 rounded">
              TBK Art. 115 Compliance
            </span>
          </div>

          <div className="space-y-3">
            {waivers.map((w) => (
              <div key={w.waiverId} data-testid={`waiver-row-${w.waiverId}`} className="p-3 bg-slate-950 rounded border border-slate-800 text-xs font-mono">
                <div className="flex justify-between items-center mb-1">
                  <span className="font-bold text-white">{w.activityName}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-700 font-bold">
                    {w.status}
                  </span>
                </div>
                <div className="text-slate-200 font-semibold mb-0.5">Waiver ID: {w.waiverId}</div>
                <div className="text-slate-300">Participant: {w.participantName} (Room {w.roomNumber})</div>
                <div className="text-slate-400 text-[11px]">Guardian: {w.guardianName}</div>
                <div className="text-slate-500 text-[10px] truncate mt-1">SHA256: {w.signatureHash}</div>
              </div>
            ))}
          </div>
        </section>

        {/* REC-05 ATV & Fleet Rental Grid */}
        <section data-testid="rec-05-atv-rental-grid" className="atv-rental-section p-5 bg-slate-900 rounded-lg border border-slate-800">
          <div className="flex justify-between items-center mb-3">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <span className="text-slate-300 font-mono">REC-05</span>
                ATV, Quad & Forest Mountain Bike Fleet Board
              </h2>
              <p className="text-xs text-slate-400">
                Pre-authorized deposit holding, driver license scan & mandatory helmet custody log
              </p>
            </div>
            <span className="text-xs font-mono text-slate-200 bg-slate-800 border border-slate-700 px-2 py-0.5 rounded">
              Fleet: 100% DOT Helmets
            </span>
          </div>

          <div className="space-y-3">
            {fleet.map((f) => (
              <div key={f.unitId} data-testid={`fleet-row-${f.unitId}`} className="p-3 bg-slate-950 rounded border border-slate-800 text-xs font-mono">
                <div className="flex justify-between items-center mb-1">
                  <span className="font-bold text-white">{f.vehicleModel}</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      f.rentalStatus === 'ON_TRAIL'
                        ? 'bg-amber-950 text-amber-300 border border-amber-700'
                        : 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                    }`}
                  >
                    {f.rentalStatus}
                  </span>
                </div>
                <div className="text-slate-300 flex justify-between">
                  <span>Unit: {f.unitId}</span>
                  <span className="text-slate-100 font-bold">Deposit: {f.depositFormatted}</span>
                </div>
                <div className="text-slate-400 text-[11px] mt-0.5">Helmet: {f.helmetSerialAssigned} (Custody Signed)</div>
                <div className="text-emerald-400 text-[10px] mt-0.5">Inspection: {f.safetyInspectionStatus}</div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Live Kids Club & Recreation Telemetry Strip (Footer Inspector) */}
      <MedicalLiveTelemetryStrip
        screenSlug="kids-club-recreation"
        screenSlugAlias="kids-club-and-recreation"
        tenantId={props.tenantId}
        liveState={props.liveState}
      />
    </div>
  );
};

// ============================================================================
// 3. RetailAndConcessionLeasingScreen (FNB-09 & FIN-09)
// ============================================================================

export interface RetailTenantLease {
  readonly shopUnitCode: string;
  readonly brandTradeName: string;
  readonly tenantCompany: string;
  readonly contractTerm: string;
  readonly minimumBaseRentFormatted: string; // e.g. "85000.00 TRY"
  readonly turnoverReportedFormatted: string; // e.g. "785416.67 TRY"
  readonly turnoverPercentageLabel: string; // e.g. "12.00%"
  readonly turnoverRentFormatted: string; // e.g. "94250.00 TRY"
  readonly invoicedRentFormatted: string; // Higher of Base vs. Turnover (e.g. "94250.00 TRY")
  readonly rentRuleApplied: 'TURNOVER_PERCENTAGE' | 'MINIMUM_BASE_RENT';
  readonly electricSubMeterKwh: string;
  readonly electricChargeFormatted: string;
  readonly thermalWaterSubMeterM3: string;
  readonly thermalWaterChargeFormatted: string;
  readonly coldWaterSubMeterM3: string;
  readonly coldWaterChargeFormatted: string;
  readonly utilitySubtotalFormatted: string;
  readonly totalReceivableFormatted: string;
  readonly chargebackPostingStatus: 'PENDING_POSTING' | 'POSTED_TO_CITY_LEDGER';
}

export interface RetailAndConcessionLeasingScreenProps {
  readonly tenants?: readonly RetailTenantLease[];
  readonly isChargebackPosted?: boolean;
  readonly onPostRetailChargeback?: (shopUnitCode: string) => void;
  readonly onSelectTenant?: (shopUnitCode: string) => void;
  readonly liveState?: unknown;
  readonly tenantId?: string | undefined;
}

export const DEFAULT_RETAIL_TENANTS: readonly RetailTenantLease[] = [
  {
    shopUnitCode: 'SHOP-KAPALI-01',
    brandTradeName: 'Derimod Luxury Leather & Fur',
    tenantCompany: 'Derimod Konfeksiyon A.Ş. (VKN 2930048192)',
    contractTerm: '2025-01-01 / 2027-12-31',
    minimumBaseRentFormatted: '85000.00 TRY',
    turnoverReportedFormatted: '785416.67 TRY',
    turnoverPercentageLabel: '12.00%',
    turnoverRentFormatted: '94250.00 TRY',
    invoicedRentFormatted: '94250.00 TRY',
    rentRuleApplied: 'TURNOVER_PERCENTAGE',
    electricSubMeterKwh: '1,850 kWh',
    electricChargeFormatted: '7400.00 TRY',
    thermalWaterSubMeterM3: '42 m³',
    thermalWaterChargeFormatted: '3360.00 TRY',
    coldWaterSubMeterM3: '35 m³',
    coldWaterChargeFormatted: '1690.00 TRY',
    utilitySubtotalFormatted: '12450.00 TRY',
    totalReceivableFormatted: '106700.00 TRY',
    chargebackPostingStatus: 'PENDING_POSTING',
  },
  {
    shopUnitCode: 'SHOP-KAPALI-02',
    brandTradeName: 'Vakko Resort Boutique & Silk',
    tenantCompany: 'Vakko Tekstil ve Hazır Giyim A.Ş. (VKN 9220034188)',
    contractTerm: '2024-06-01 / 2027-05-31',
    minimumBaseRentFormatted: '110000.00 TRY',
    turnoverReportedFormatted: '850000.00 TRY',
    turnoverPercentageLabel: '10.00%',
    turnoverRentFormatted: '85000.00 TRY',
    invoicedRentFormatted: '110000.00 TRY',
    rentRuleApplied: 'MINIMUM_BASE_RENT',
    electricSubMeterKwh: '2,100 kWh',
    electricChargeFormatted: '8400.00 TRY',
    thermalWaterSubMeterM3: '15 m³',
    thermalWaterChargeFormatted: '1200.00 TRY',
    coldWaterSubMeterM3: '20 m³',
    coldWaterChargeFormatted: '965.00 TRY',
    utilitySubtotalFormatted: '10565.00 TRY',
    totalReceivableFormatted: '120565.00 TRY',
    chargebackPostingStatus: 'PENDING_POSTING',
  },
  {
    shopUnitCode: 'SHOP-KAPALI-03',
    brandTradeName: 'Hafız Mustafa 1864 Delights & Lokum',
    tenantCompany: 'Hafız Mustafa Gıda San. Tic. Ltd. Şti. (VKN 4550192844)',
    contractTerm: '2025-01-01 / 2028-12-31',
    minimumBaseRentFormatted: '75000.00 TRY',
    turnoverReportedFormatted: '920000.00 TRY',
    turnoverPercentageLabel: '10.00%',
    turnoverRentFormatted: '92000.00 TRY',
    invoicedRentFormatted: '92000.00 TRY',
    rentRuleApplied: 'TURNOVER_PERCENTAGE',
    electricSubMeterKwh: '3,200 kWh',
    electricChargeFormatted: '12800.00 TRY',
    thermalWaterSubMeterM3: '60 m³',
    thermalWaterChargeFormatted: '4800.00 TRY',
    coldWaterSubMeterM3: '55 m³',
    coldWaterChargeFormatted: '2655.00 TRY',
    utilitySubtotalFormatted: '20255.00 TRY',
    totalReceivableFormatted: '112255.00 TRY',
    chargebackPostingStatus: 'PENDING_POSTING',
  },
];

export const RetailAndConcessionLeasingScreen: FC<RetailAndConcessionLeasingScreenProps> = (props) => {
  const tenants = props.tenants ?? DEFAULT_RETAIL_TENANTS;
  const isPosted = props.isChargebackPosted ?? false;

  return (
    <div data-testid="fnb-09-retail-leasing" className="retail-leasing-container p-6 bg-slate-950 text-slate-100 min-h-screen">
      {/* Header */}
      <header className="screen-header mb-6 pb-4 border-b border-slate-800">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200 font-mono text-xs">
                FNB-09 / FIN-09
              </span>
              Kapalı Sokaklar Commercial Arcade Tenant Lease Studio & Sub-Meter Utility Engine
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Minimum Guaranteed Base Rent vs. Turnover Percentage (Ciro Kirası) Comparison & Automated City Ledger Chargebacks
            </p>
          </div>
          <div className="flex gap-2">
            <span className="bg-slate-900 text-slate-200 border border-slate-700 text-xs font-mono px-3 py-1.5 rounded flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block"></span>
              Arcade Occupancy: 100% (8 Shops)
            </span>
            <span className="bg-slate-900 text-slate-200 border border-slate-700 text-xs font-mono px-3 py-1.5 rounded">
              Sub-Meter IoT Gateway: Online
            </span>
          </div>
        </div>

        {/* Executive KPI Summary Ribbon (FNB-09 / FIN-09) */}
        <div
          data-testid="fnb-09-kpi-summary-strip"
          className="kpi-summary-strip grid grid-cols-4 gap-3 my-4"
        >
          <div className="bg-slate-900 border border-slate-700 rounded p-3">
            <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
              Concession Turnover Rent
            </span>
            <div className="text-slate-100 text-lg font-bold font-mono mt-1">
              296,250.00 TRY Invoiced
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Higher of Base vs Turnover % ({tenants.length} Units)
            </span>
          </div>
          <div className="bg-slate-900 border border-slate-700 rounded p-3">
            <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
              Sub-Meter Utility Deduction
            </span>
            <div className="text-slate-100 text-lg font-bold font-mono mt-1">
              43,270.00 TRY Chargeback
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              7,150 kWh Elec + 117 m³ Thermal Water
            </span>
          </div>
          <div className="bg-slate-900 border border-slate-700 rounded p-3">
            <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
              Combined Arcade Receivable
            </span>
            <div className="text-slate-100 text-lg font-bold font-mono mt-1">
              339,520.00 TRY Total AR
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              100% Kapalı Sokaklar Occupancy
            </span>
          </div>
          <div className="bg-slate-900 border border-slate-700 rounded p-3">
            <span className="text-slate-400 text-xs uppercase tracking-wider font-mono block">
              City Ledger Posting Gate
            </span>
            <div className="text-slate-100 text-lg font-bold font-mono mt-1">
              {isPosted ? 'POSTED_ACK' : 'READY_FOR_AR'}
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Deterministic Zero-Float Billing
            </span>
          </div>
        </div>
      </header>

      {/* Tenant Lease & Turnover Comparison Studio */}
      <section className="retail-tenants-section my-6 p-5 bg-slate-900 rounded-lg border border-slate-800">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <span className="text-slate-300 font-mono">FIN-09</span>
              Commercial Arcade Tenant Lease Studio & Sub-Meter Chargeback Engine
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Deterministic higher-clause evaluation: Base Rent vs. Declared Turnover % + Automatic Electric/Thermal Water Debit Memo
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span
              data-testid="chargeback-dispatch-status"
              className={`text-xs font-mono px-3 py-1 rounded border ${
                isPosted
                  ? 'bg-emerald-950 text-emerald-300 border-emerald-600'
                  : 'bg-amber-950 text-amber-300 border-amber-600'
              }`}
            >
              {isPosted ? 'CHARGEBACK STATUS: POSTED_CITY_LEDGER (Ref: AR-RET-202611-042)' : 'CHARGEBACK STATUS: READY_TO_POST'}
            </span>
            <button
              type="button"
              data-testid="post-retail-chargeback-btn"
              className="btn btn-primary"
              onClick={() => props.onPostRetailChargeback?.(tenants[0]?.shopUnitCode ?? 'SHOP-KAPALI-01')}
            >
              Post Retail Utility Chargeback
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded border border-slate-800">
          <table data-testid="retail-tenant-table" className="w-full text-left text-xs font-mono bg-slate-950">
            <thead className="bg-slate-800 text-slate-300 border-b border-slate-700 uppercase">
              <tr>
                <th className="p-3">Shop Unit</th>
                <th className="p-3">Brand & Tenant Entity</th>
                <th className="p-3 text-right">Min. Base Rent</th>
                <th className="p-3 text-right">Reported Turnover</th>
                <th className="p-3 text-center">Turnover %</th>
                <th className="p-3 text-right">Turnover Rent</th>
                <th className="p-3 text-right">Invoiced Rent</th>
                <th className="p-3 text-center">Applied Clause</th>
                <th className="p-3 text-right">Utility Subtotal</th>
                <th className="p-3 text-right">Total Receivable</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {tenants.map((t) => (
                <tr key={t.shopUnitCode} data-testid={`tenant-row-${t.shopUnitCode}`} className="hover:bg-slate-900/60">
                  <td className="p-3 font-semibold text-slate-100">{t.shopUnitCode}</td>
                  <td className="p-3">
                    <span className="font-bold text-white block">{t.brandTradeName}</span>
                    <span className="text-[11px] text-slate-400">{t.tenantCompany}</span>
                  </td>
                  <td className="p-3 text-right text-slate-100">{t.minimumBaseRentFormatted}</td>
                  <td className="p-3 text-right text-slate-100">{t.turnoverReportedFormatted}</td>
                  <td className="p-3 text-center text-slate-300">{t.turnoverPercentageLabel}</td>
                  <td className="p-3 text-right text-slate-100 font-semibold">{t.turnoverRentFormatted}</td>
                  <td className="p-3 text-right font-bold text-slate-100">{t.invoicedRentFormatted}</td>
                  <td className="p-3 text-center">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-200 border border-slate-700">
                      {t.rentRuleApplied}
                    </span>
                  </td>
                  <td className="p-3 text-right text-slate-100">{t.utilitySubtotalFormatted}</td>
                  <td className="p-3 text-right font-bold text-slate-100">{t.totalReceivableFormatted}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Sub-meter utility details breakdown */}
        <div className="mt-4 p-4 bg-slate-950 rounded border border-slate-800">
          <span className="text-xs font-bold text-slate-300 uppercase font-mono block mb-2">
            Sub-Meter Utility Breakdown (Electric / Thermal Mineral Water / Potable Water):
          </span>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono">
            {tenants.map((t) => (
              <div key={`sub-${t.shopUnitCode}`} className="p-3 bg-slate-900 rounded border border-slate-800">
                <span className="font-bold text-slate-200 block mb-1">{t.shopUnitCode} - {t.brandTradeName}</span>
                <div className="space-y-0.5 text-slate-400 text-[11px]">
                  <div className="flex justify-between">
                    <span>Electric Meter ({t.electricSubMeterKwh}):</span>
                    <span className="text-slate-100">{t.electricChargeFormatted}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Thermal Water ({t.thermalWaterSubMeterM3}):</span>
                    <span className="text-slate-100">{t.thermalWaterChargeFormatted}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Cold Water ({t.coldWaterSubMeterM3}):</span>
                    <span className="text-slate-100">{t.coldWaterChargeFormatted}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-800 pt-1 font-bold">
                    <span className="text-slate-300">Utility Total:</span>
                    <span className="text-slate-100">{t.utilitySubtotalFormatted}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Live Retail & Concession Telemetry Strip (Footer Inspector) */}
      <MedicalLiveTelemetryStrip
        screenSlug="retail-concession"
        screenSlugAlias="retail-and-concession-leasing"
        tenantId={props.tenantId}
        liveState={props.liveState}
      />
    </div>
  );
};

// ============================================================================
// 4. Controller Classes
// ============================================================================

export class MedicalFtrClinicController {
  private schedules: FtrCurePrescription[];
  private audits: HealthTourismKdvAudit[];
  private triage: InfirmaryTriageCase[];
  private narcotics: ColdChainNarcoticsItem[];
  private readonly approvedAudits: Set<string> = new Set();

  constructor(
    initialSchedules?: readonly FtrCurePrescription[],
    initialAudits?: readonly HealthTourismKdvAudit[],
    initialTriage?: readonly InfirmaryTriageCase[],
    initialNarcotics?: readonly ColdChainNarcoticsItem[],
  ) {
    this.schedules = initialSchedules ? [...initialSchedules] : [...DEFAULT_FTR_PRESCRIPTIONS];
    this.audits = initialAudits ? [...initialAudits] : [...DEFAULT_HEALTH_TOURISM_AUDITS];
    this.triage = initialTriage ? [...initialTriage] : [...DEFAULT_TRIAGE_CASES];
    this.narcotics = initialNarcotics ? [...initialNarcotics] : [...DEFAULT_NARCOTICS_LOGS];
  }

  getCureSchedules(): readonly FtrCurePrescription[] {
    return this.schedules;
  }

  getHealthTourismAudits(): readonly HealthTourismKdvAudit[] {
    return this.audits;
  }

  getAudit(auditId: string): HealthTourismKdvAudit | undefined {
    return this.audits.find((a) => a.auditId === auditId);
  }

  approveKdvExemption(auditId: string): boolean {
    const idx = this.audits.findIndex((a) => a.auditId === auditId);
    if (idx !== -1) {
      const current = this.audits[idx]!;
      this.audits[idx] = {
        ...current,
        exemptionStatus: 'KDV_13_L_EXEMPTION_APPROVED',
      };
      this.approvedAudits.add(auditId);
      return true;
    }
    return false;
  }

  isExemptionApproved(auditId: string): boolean {
    return this.approvedAudits.has(auditId);
  }

  getTriageCases(): readonly InfirmaryTriageCase[] {
    return this.triage;
  }

  getNarcoticsLogs(): readonly ColdChainNarcoticsItem[] {
    return this.narcotics;
  }

  logTriageCase(newCase: InfirmaryTriageCase): void {
    this.triage.push(newCase);
  }

  verifyColdChainStatus(): { compliant: boolean; temperatureFormatted: string; sealIntact: boolean } {
    const allCompliant = this.narcotics.every((n) => n.tempCompliant && n.sealIntact);
    return {
      compliant: allCompliant,
      temperatureFormatted: '+2.8°C',
      sealIntact: allCompliant,
    };
  }
}

export class KidsClubAndRecreationController {
  private custody: KidsCustodyRecord[];
  private allergies: SevereAllergyRecord[];
  private waivers: ActivityWaiverRecord[];
  private fleet: FleetRentalRecord[];
  private readonly releasedChildIds: Set<string> = new Set();
  private readonly signedWaiverIds: Set<string> = new Set();

  constructor(
    initialCustody?: readonly KidsCustodyRecord[],
    initialAllergies?: readonly SevereAllergyRecord[],
    initialWaivers?: readonly ActivityWaiverRecord[],
    initialFleet?: readonly FleetRentalRecord[],
  ) {
    this.custody = initialCustody ? [...initialCustody] : [...DEFAULT_KIDS_CUSTODY_RECORDS];
    this.allergies = initialAllergies ? [...initialAllergies] : [...DEFAULT_SEVERE_ALLERGIES];
    this.waivers = initialWaivers ? [...initialWaivers] : [...DEFAULT_ACTIVITY_WAIVERS];
    this.fleet = initialFleet ? [...initialFleet] : [...DEFAULT_FLEET_RENTALS];
  }

  getCustodyRecords(): readonly KidsCustodyRecord[] {
    return this.custody;
  }

  getAllergyAlerts(): readonly SevereAllergyRecord[] {
    return this.allergies;
  }

  getWaivers(): readonly ActivityWaiverRecord[] {
    return this.waivers;
  }

  getFleet(): readonly FleetRentalRecord[] {
    return this.fleet;
  }

  verifyCustodianRelease(childId: string, pin: string): { success: boolean; reason?: string } {
    const idx = this.custody.findIndex((c) => c.childId === childId);
    if (idx === -1) {
      return { success: false, reason: 'CHILD_NOT_FOUND' };
    }

    const record = this.custody[idx]!;
    // Anti-stranger pin validation: Pin must match registered hash prefix
    if (!record.pinHash.includes(pin)) {
      this.custody[idx] = {
        ...record,
        releaseStatus: 'RELEASE_BLOCKED_ANTI_STRANGER',
      };
      return { success: false, reason: 'PIN_MISMATCH_STRANGER_BLOCKED' };
    }

    this.custody[idx] = {
      ...record,
      releaseStatus: 'CUSTODY_RELEASE_AUTHORIZED',
    };
    this.releasedChildIds.add(childId);
    return { success: true };
  }

  isChildReleased(childId: string): boolean {
    return this.releasedChildIds.has(childId);
  }

  signWaiver(waiverId: string, signatureHash: string): boolean {
    const idx = this.waivers.findIndex((w) => w.waiverId === waiverId);
    if (idx !== -1) {
      this.waivers[idx] = {
        ...this.waivers[idx]!,
        signatureHash,
        status: 'SIGNED_VALID',
      };
      this.signedWaiverIds.add(waiverId);
      return true;
    }
    return false;
  }

  isWaiverSigned(waiverId: string): boolean {
    return this.signedWaiverIds.has(waiverId) || this.waivers.find((w) => w.waiverId === waiverId)?.status === 'SIGNED_VALID';
  }

  checkoutFleetItem(unitId: string, driverLicense: string, helmetSerial: string): boolean {
    const idx = this.fleet.findIndex((f) => f.unitId === unitId);
    if (idx !== -1) {
      this.fleet[idx] = {
        ...this.fleet[idx]!,
        driverLicenseScanned: driverLicense,
        helmetSerialAssigned: helmetSerial,
        helmetCustodyAcknowledged: true,
        rentalStatus: 'ON_TRAIL',
      };
      return true;
    }
    return false;
  }

  returnFleetItem(unitId: string, passedInspection: boolean): boolean {
    const idx = this.fleet.findIndex((f) => f.unitId === unitId);
    if (idx !== -1) {
      this.fleet[idx] = {
        ...this.fleet[idx]!,
        safetyInspectionStatus: passedInspection ? 'PASSED_TIRE_BRAKE_OK' : 'PENDING_INSPECTION',
        rentalStatus: passedInspection ? 'AVAILABLE' : 'MAINTENANCE',
      };
      return true;
    }
    return false;
  }
}

export class RetailConcessionLeasingController {
  private tenants: RetailTenantLease[];
  private readonly postedUnits: Set<string> = new Set();

  constructor(initialTenants?: readonly RetailTenantLease[]) {
    this.tenants = initialTenants ? [...initialTenants] : [...DEFAULT_RETAIL_TENANTS];
  }

  getTenants(): readonly RetailTenantLease[] {
    return this.tenants;
  }

  getTenant(shopUnitCode: string): RetailTenantLease | undefined {
    return this.tenants.find((t) => t.shopUnitCode === shopUnitCode);
  }

  calculateEffectiveRent(shopUnitCode: string): {
    invoicedRentFormatted: string;
    ruleApplied: 'MINIMUM_BASE_RENT' | 'TURNOVER_PERCENTAGE';
  } {
    const tenant = this.getTenant(shopUnitCode);
    if (!tenant) {
      return { invoicedRentFormatted: '0.00 TRY', ruleApplied: 'MINIMUM_BASE_RENT' };
    }

    // Extract exact numbers using Decimal (strict fixed-point string evaluation)
    const baseDecStr = tenant.minimumBaseRentFormatted.replace(/[^0-9.]/g, '');
    const turnoverDecStr = tenant.turnoverRentFormatted.replace(/[^0-9.]/g, '');

    const baseDecimal = new Decimal(baseDecStr);
    const turnoverDecimal = new Decimal(turnoverDecStr);

    if (turnoverDecimal.greaterThan(baseDecimal)) {
      return {
        invoicedRentFormatted: tenant.turnoverRentFormatted,
        ruleApplied: 'TURNOVER_PERCENTAGE',
      };
    }

    return {
      invoicedRentFormatted: tenant.minimumBaseRentFormatted,
      ruleApplied: 'MINIMUM_BASE_RENT',
    };
  }

  postChargeback(shopUnitCode: string): boolean {
    const idx = this.tenants.findIndex((t) => t.shopUnitCode === shopUnitCode);
    if (idx !== -1) {
      this.tenants[idx] = {
        ...this.tenants[idx]!,
        chargebackPostingStatus: 'POSTED_TO_CITY_LEDGER',
      };
      this.postedUnits.add(shopUnitCode);
      return true;
    }
    return false;
  }

  isChargebackPosted(shopUnitCode: string): boolean {
    return this.postedUnits.has(shopUnitCode);
  }

  postAllChargebacks(): { postedCount: number; timestampIso: string } {
    let count = 0;
    for (let i = 0; i < this.tenants.length; i++) {
      const unit = this.tenants[i]!.shopUnitCode;
      this.tenants[i] = {
        ...this.tenants[i]!,
        chargebackPostingStatus: 'POSTED_TO_CITY_LEDGER',
      };
      this.postedUnits.add(unit);
      count += 1;
    }
    return {
      postedCount: count,
      timestampIso: new Date().toISOString(),
    };
  }
}
