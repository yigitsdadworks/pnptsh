/**
 * @panoptesh/web-enterprise — Sprint 10 Operational Action Workbenches
 *
 * Upgrades high-traffic secondary CRUD screens (`FIN-02`, `WMS-02`, `TS-05`)
 * into purpose-built PostgreSQL-backed operational workbenches with real
 * statutory/inventory/clawback actions.
 */

import { h, type VNode } from '@panoptesh/ui';
import type { LiveScreenStateSnapshot } from '../live-workbench-hydrator.js';

export function LiveFin02EDocumentWorkbench(props: {
  readonly liveState?: LiveScreenStateSnapshot;
}): VNode {
  const outboxStats = (props.liveState as Record<string, unknown> | undefined)?.['outboxSummary'] as
    | {
        stagedCount?: number;
        dispatchedCount?: number;
        ackLinkedCount?: number;
        failedPendingRetryCount?: number;
        deadLetterCount?: number;
        pendingExternalTransportCount?: number;
        uncertainDeliveryCount?: number;
      }
    | undefined;
  const uncertainOutboxItems = (
    ((props.liveState as Record<string, unknown> | undefined)?.['outboxItems'] as
      | Array<{
          outbox_id: string;
          target_system: string;
          idempotency_key: string;
          delivery_status: string;
          last_error_detail: string | null;
          created_at: string;
        }>
      | undefined) ?? []
  ).filter((it) => String(it.delivery_status).toUpperCase() === 'UNCERTAIN_DELIVERY');

  return (
    <section
      data-testid="workbench-fin02-edocument"
      className="rounded-xl border border-emerald-500/30 bg-slate-900/80 p-4 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
            FIN-02 OPERATIONAL WORKBENCH · GİB UBL-TR 1.2 &amp; LOGO OUTBOX
          </span>
          <h3 className="text-base font-semibold text-slate-100">
            E-Document Dispatch Hub (e-Fatura / e-Arşiv / KBS / Logo REST)
          </h3>
        </div>
        <div className="flex flex-wrap gap-2">
          <form
            method="post"
            action="/api/core-pms/integrations/outbox/dispatch"
            data-pg-crud-form="true"
            className="inline-flex gap-2"
          >
            <button
              type="submit"
              data-testid="fin02-dispatch-outbox-btn"
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              Dispatch Pending Outbox Batch
            </button>
          </form>
          <a
            href="/api/core-pms/integrations/outbox/status"
            target="_blank"
            rel="noreferrer"
            data-testid="fin02-outbox-json-link"
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            Inspect Live Outbox Queue JSON
          </a>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-6 gap-3 text-xs">
        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
          <div className="text-slate-400">Staged / Pending</div>
          <div className="text-lg font-mono font-bold text-amber-300">
            {outboxStats?.stagedCount ?? 0}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
          <div className="text-slate-400">Awaiting Transport</div>
          <div className="text-lg font-mono font-bold text-sky-300">
            {outboxStats?.pendingExternalTransportCount ?? 0}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
          <div className="text-slate-400">ACK Confirmed</div>
          <div className="text-lg font-mono font-bold text-emerald-400">
            {outboxStats?.ackLinkedCount ?? 0}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
          <div className="text-slate-400">Retry Backoff</div>
          <div className="text-lg font-mono font-bold text-orange-400">
            {outboxStats?.failedPendingRetryCount ?? 0}
          </div>
        </div>
        <div className="rounded-lg border border-amber-500/40 bg-slate-950/70 p-3">
          <div className="text-amber-300">Uncertain Delivery</div>
          <div className="text-lg font-mono font-bold text-amber-400">
            {outboxStats?.uncertainDeliveryCount ?? 0}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
          <div className="text-slate-400">Dead Letter</div>
          <div className="text-lg font-mono font-bold text-rose-400">
            {outboxStats?.deadLetterCount ?? 0}
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-amber-500/30 bg-slate-950/60 p-3 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-semibold text-amber-200">
              Uncertain delivery — verify at Logo/KBS before requeue
            </div>
            <div className="text-[11px] text-slate-400">
              Items from <code className="font-mono">GET /api/core-pms/integrations/outbox/status</code> filtered to{' '}
              <code className="font-mono">UNCERTAIN_DELIVERY</code>. Confirm with evidence or requeue after checking Logo/KBS.
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table
            data-testid="fin02-uncertain-outbox-table"
            className="w-full text-left border-collapse text-[11px]"
          >
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-1.5 pr-2">Outbox ID</th>
                <th className="py-1.5 pr-2">Target</th>
                <th className="py-1.5 pr-2">Idempotency Key</th>
                <th className="py-1.5 pr-2">Detail</th>
                <th className="py-1.5">Resolution</th>
              </tr>
            </thead>
            <tbody id="fin02-uncertain-outbox-tbody">
              {uncertainOutboxItems.map((item) => (
                <tr key={item.outbox_id} className="border-b border-slate-800/60 align-top">
                  <td className="py-2 pr-2 font-mono text-slate-300">{item.outbox_id.slice(0, 8)}</td>
                  <td className="py-2 pr-2 font-mono text-amber-300">{item.target_system}</td>
                  <td className="py-2 pr-2 font-mono text-slate-300">{item.idempotency_key}</td>
                  <td className="py-2 pr-2 text-slate-400">{item.last_error_detail ?? '—'}</td>
                  <td className="py-2 space-y-1.5">
                    <form
                      method="post"
                      action={`/api/core-pms/integrations/outbox/${encodeURIComponent(item.outbox_id)}/resolve`}
                      data-pg-crud-form="true"
                      className="flex flex-wrap gap-1"
                    >
                      <input type="hidden" name="resolution" value="CONFIRMED_FINAL" />
                      <input
                        type="text"
                        name="evidenceRef"
                        required
                        placeholder="Evidence ref (Logo/KBS)"
                        className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-slate-100 w-40"
                      />
                      <button
                        type="submit"
                        className="rounded bg-emerald-600 px-2 py-0.5 font-semibold text-white hover:bg-emerald-500"
                      >
                        Confirm delivered (evidence)
                      </button>
                    </form>
                    <form
                      method="post"
                      action={`/api/core-pms/integrations/outbox/${encodeURIComponent(item.outbox_id)}/resolve`}
                      data-pg-crud-form="true"
                      className="flex flex-wrap gap-1"
                    >
                      <input type="hidden" name="resolution" value="REQUEUE" />
                      <input
                        type="text"
                        name="evidenceRef"
                        required
                        placeholder="Verification note"
                        className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-slate-100 w-40"
                      />
                      <button
                        type="submit"
                        className="rounded bg-amber-600 px-2 py-0.5 font-semibold text-white hover:bg-amber-500"
                      >
                        Requeue
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-semibold text-slate-100">Logo Documents (Sole Legal Issuer — D7)</div>
            <div className="text-[11px] text-slate-400">
              Live queue from <code className="font-mono">GET /api/core-pms/e-documents</code>. Legal GİB numbers and ETTNs are issued by Logo ERP and recorded with evidence.
            </div>
          </div>
          <a
            href="/api/core-pms/e-documents"
            target="_blank"
            rel="noreferrer"
            data-testid="fin02-logo-documents-json-link"
            className="rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
          >
            Inspect Logo Documents JSON
          </a>
        </div>

        <div className="overflow-x-auto">
          <table
            data-testid="fin02-logo-documents-table"
            className="w-full text-left border-collapse text-[11px]"
          >
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-1.5 pr-2">Invoice ID</th>
                <th className="py-1.5 pr-2">Doc Type</th>
                <th className="py-1.5 pr-2">Business Date</th>
                <th className="py-1.5 pr-2">Logo Status</th>
                <th className="py-1.5 pr-2">Logo Ref</th>
                <th className="py-1.5 pr-2">GİB Invoice No</th>
                <th className="py-1.5 pr-2">Evidence / Reason</th>
                <th className="py-1.5">Actions</th>
              </tr>
            </thead>
            <tbody id="fin02-logo-documents-tbody">
              {((
                (props.liveState as Record<string, unknown> | undefined)?.['logoDocuments'] as
                  | Array<{
                      invoice_id: string;
                      document_type: string;
                      business_date: string;
                      logo_sync_status: string;
                      logo_logical_ref: number | null;
                      gib_invoice_number: string | null;
                      logo_status_evidence_ref: string | null;
                    }>
                  | undefined
              ) ?? []).map((doc) => (
                <tr key={doc.invoice_id} className="border-b border-slate-800/60 align-top">
                  <td className="py-2 pr-2 font-mono text-slate-300">{doc.invoice_id.slice(0, 8)}</td>
                  <td className="py-2 pr-2 text-slate-200">{doc.document_type}</td>
                  <td className="py-2 pr-2 font-mono text-slate-300">{doc.business_date}</td>
                  <td className="py-2 pr-2 font-mono text-emerald-300">{doc.logo_sync_status}</td>
                  <td className="py-2 pr-2 font-mono text-slate-300">{doc.logo_logical_ref ?? '—'}</td>
                  <td className="py-2 pr-2 font-mono text-slate-200">
                    {doc.gib_invoice_number ?? 'Logo düzenleyecek'}
                  </td>
                  <td className="py-2 pr-2 text-slate-400">{doc.logo_status_evidence_ref ?? '—'}</td>
                  <td className="py-2 space-y-1.5">
                    {doc.logo_sync_status === 'SENT_TO_LOGO' && (
                      <form
                        method="post"
                        action={`/api/core-pms/e-documents/${encodeURIComponent(doc.invoice_id)}/logo-status`}
                        data-pg-crud-form="true"
                        className="flex flex-wrap gap-1"
                      >
                        <input type="hidden" name="status" value="ISSUED" />
                        <input
                          type="text"
                          name="gibInvoiceNumber"
                          required
                          placeholder="GİB No (16 char)"
                          className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-slate-100 w-36"
                        />
                        <input
                          type="text"
                          name="gibEttnUuid"
                          required
                          placeholder="ETTN UUID"
                          className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-slate-100 w-44"
                        />
                        <input
                          type="text"
                          name="evidenceRef"
                          required
                          placeholder="Evidence ref"
                          className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-slate-100 w-32"
                        />
                        <button
                          type="submit"
                          className="rounded bg-emerald-600 px-2 py-0.5 font-semibold text-white hover:bg-emerald-500"
                        >
                          Record issued
                        </button>
                      </form>
                    )}
                    {(doc.logo_sync_status === 'QUEUED' || doc.logo_sync_status === 'SENT_TO_LOGO') && (
                      <form
                        method="post"
                        action={`/api/core-pms/e-documents/${encodeURIComponent(doc.invoice_id)}/logo-status`}
                        data-pg-crud-form="true"
                        className="flex flex-wrap gap-1"
                      >
                        <input type="hidden" name="status" value="REJECTED" />
                        <input
                          type="text"
                          name="evidenceRef"
                          required
                          placeholder="Rejection reason"
                          className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-slate-100 w-44"
                        />
                        <button
                          type="submit"
                          className="rounded bg-rose-600 px-2 py-0.5 font-semibold text-white hover:bg-rose-500"
                        >
                          Record rejected
                        </button>
                      </form>
                    )}
                    {doc.logo_sync_status === 'REJECTED' && (
                      <form
                        method="post"
                        action={`/api/core-pms/e-documents/${encodeURIComponent(doc.invoice_id)}/requeue`}
                        data-pg-crud-form="true"
                        className="inline-flex"
                      >
                        <button
                          type="submit"
                          className="rounded bg-amber-600 px-2 py-0.5 font-semibold text-white hover:bg-amber-500"
                        >
                          Requeue
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export function LiveWms02BlindReceivingWorkbench(): VNode {
  return (
    <section
      data-testid="workbench-wms02-blind-receiving"
      className="rounded-xl border border-sky-500/30 bg-slate-900/80 p-4 space-y-4"
    >
      <div className="border-b border-slate-800 pb-3">
        <span className="text-[10px] font-mono uppercase tracking-wider text-sky-400">
          WMS-02 OPERATIONAL WORKBENCH · BLIND RECEIVING &amp; FEFO LOT CREATION
        </span>
        <h3 className="text-base font-semibold text-slate-100">
          Blind Receiving Dock, PO Variance Gate &amp; Cold-Chain FEFO Lot Intake
        </h3>
      </div>

      <form
        method="post"
        action="/api/core-pms/wms/blind-receive-and-create-lot"
        data-pg-crud-form="true"
        data-testid="wms02-receive-lot-form"
        className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs"
      >
        <div>
          <label className="block text-slate-400 mb-1">SKU UUID</label>
          <input
            type="text"
            name="skuId"
            required
            placeholder="wms_sku_master UUID"
            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
          />
        </div>
        <div>
          <label className="block text-slate-400 mb-1">Depot Code</label>
          <input
            type="text"
            name="depotCode"
            required
            value="MAIN_KITCHEN"
            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
          />
        </div>
        <div>
          <label className="block text-slate-400 mb-1">PO Expected Qty</label>
          <input
            type="number"
            step="0.001"
            name="poExpectedQty"
            required
            placeholder="e.g. 50.000"
            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
          />
        </div>
        <div>
          <label className="block text-slate-400 mb-1">Actual Received Qty</label>
          <input
            type="number"
            step="0.001"
            name="actualReceivedQty"
            required
            placeholder="e.g. 48.500"
            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
          />
        </div>
        <div>
          <label className="block text-slate-400 mb-1">Unit Cost (TRY)</label>
          <input
            type="number"
            step="0.01"
            name="unitCostTry"
            required
            placeholder="e.g. 420.00"
            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
          />
        </div>
        <div>
          <label className="block text-slate-400 mb-1">SKT Expiry Date (FEFO)</label>
          <input
            type="date"
            name="expiryDateSkt"
            required
            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
          />
        </div>
        <div>
          <label className="block text-slate-400 mb-1">Truck / Core Temp (°C)</label>
          <input
            type="number"
            step="0.1"
            name="measuredTempCelsius"
            required
            placeholder="<= 4.0 chilled"
            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
          />
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            data-testid="wms02-commit-lot-btn"
            className="w-full rounded-lg bg-sky-600 px-3 py-1.5 font-semibold text-white hover:bg-sky-500"
          >
            Verify Variance &amp; Create FEFO Lot
          </button>
        </div>
      </form>
    </section>
  );
}

export function LiveTs05CaymaSenetWorkbench(): VNode {
  return (
    <section
      data-testid="workbench-ts05-cayma-senet"
      className="rounded-xl border border-amber-500/30 bg-slate-900/80 p-4 space-y-4"
    >
      <div className="border-b border-slate-800 pb-3">
        <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400">
          TS-05 OPERATIONAL WORKBENCH · TKHK ART. 50 14-DAY CAYMA &amp; SENET CLAWBACK
        </span>
        <h3 className="text-base font-semibold text-slate-100">
          Nama Yazılı Senet Vault, 14-Day Cooling-Off Countdown &amp; Rep Commission Clawback
        </h3>
      </div>

      <form
        method="post"
        action="/api/core-pms/timeshare/trigger-cayma-clawback"
        data-pg-crud-form="true"
        data-testid="ts05-cayma-clawback-form"
        className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs"
      >
        <div className="md:col-span-2">
          <label className="block text-slate-400 mb-1">Timeshare Contract UUID</label>
          <input
            type="text"
            name="tsContractId"
            required
            placeholder="timeshare_deed_contract UUID"
            data-testid="ts05-contract-id-input"
            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
          />
        </div>
        <div>
          <label className="block text-slate-400 mb-1">Cayma Notice Date</label>
          <input
            type="date"
            name="noticeDate"
            required
            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
          />
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            data-testid="ts05-trigger-cayma-btn"
            className="w-full rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-500"
          >
            Execute Cayma &amp; Void Senet + Clawback
          </button>
        </div>
      </form>
    </section>
  );
}

// =============================================================================
// Step W6-7.1 Operational Workbenches (SPA-01..06, FIN-04, FIN-13, PMS-08, PMS-14B, TS-01..14)
// =============================================================================

function normalizeWorkbenchAmount(raw: unknown): number {
  const cleaned = String(raw ?? '0').replace(/,/g, '').trim();
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

export function LiveSpaOperationalWorkbench(props: {
  readonly liveState?: LiveScreenStateSnapshot | undefined;
}): VNode {
  const spaSnap = props.liveState?.spaWorkbenchSnapshot;
  const pgTables = props.liveState?.pgTables ?? {};
  const bookings = pgTables['spa_appointment_booking'] ?? [];
  const cabins = pgTables['spa_cabin_resource'] ?? [];
  const services = pgTables['spa_service_menu_item'] ?? [];
  const therapists = spaSnap?.therapists ?? [];
  const commissions = spaSnap?.commissions ?? [];
  const hrLines = spaSnap?.hrCommissionLines ?? [];
  const guestProfiles = props.liveState?.guestProfiles ?? [];

  const serviceById = new Map(
    services.map((s) => [String(s['service_id'] ?? ''), s]),
  );
  const cabinById = new Map(
    cabins.map((c) => [String(c['cabin_id'] ?? ''), c]),
  );
  const therapistById = new Map(
    therapists.map((t) => [t.therapist_user_id, t]),
  );
  const guestById = new Map(
    guestProfiles.map((g) => [g.profile_id, `${g.first_name} ${g.last_name}`.trim()]),
  );

  const totalGrossTry = bookings.reduce((s, b) => {
    const svc = serviceById.get(String(b['service_id'] ?? ''));
    return s + normalizeWorkbenchAmount(svc?.['sale_price_try']);
  }, 0);
  const totalCommissionTry = commissions.reduce(
    (s, c) => s + normalizeWorkbenchAmount(c.commission_amount_try),
    0,
  );

  return (
    <section
      data-testid="workbench-spa-operational"
      className="rounded-xl border border-teal-500/30 bg-slate-900/80 p-4 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-teal-400">
            SPA-01..06 WORKBENCH · 4D THERMAL CABIN × THERAPIST &amp; COMMISSION PAYROLL
          </span>
          <h3 className="text-base font-semibold text-slate-100">
            Thermal Spa 4D Scheduling Grid, Commission Accrual &amp; Logo Bordro Export
          </h3>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-mono">
          <span className="rounded-md bg-slate-800 px-2.5 py-1 text-teal-300">
            Cabins: {cabins.length}
          </span>
          <span className="rounded-md bg-slate-800 px-2.5 py-1 text-cyan-300">
            Therapists: {therapists.length}
          </span>
          <span className="rounded-md bg-slate-800 px-2.5 py-1 text-slate-200">
            Bookings: {bookings.length} ({totalGrossTry.toFixed(2)} TRY)
          </span>
          <span className="rounded-md bg-emerald-950/60 border border-emerald-500/30 px-2.5 py-1 text-emerald-300">
            Accrued Comm: {totalCommissionTry.toFixed(2)} TRY ({hrLines.length} HR lines)
          </span>
        </div>
      </div>

      {/* Live 4D Cabin x Therapist Grid */}
      <div className="space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Live Cabin × Therapist Allocation Matrix
        </div>
        {cabins.length === 0 ? (
          <div className="rounded border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs text-slate-400">
            No live rows in public.spa_cabin_resource for this tenant.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
            {cabins.map((cab) => {
              const cabinId = String(cab['cabin_id'] ?? '');
              const cabinCode = String(cab['cabin_code'] ?? cabinId.slice(0, 8));
              const hygieneState = String(cab['aile_banyosu_state'] ?? 'READY_INSPECTED');
              const cabBookings = bookings.filter((b) => String(b['cabin_id'] ?? '') === cabinId);
              return (
                <div
                  key={cabinId}
                  data-testid={`spa-cabin-card-${cabinCode}`}
                  className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-teal-300">
                      {cabinCode}
                      {cab['is_private_family_bath'] ? ' · Aile Banyosu' : ' · Cabin'}
                    </span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-300">
                      {hygieneState}
                    </span>
                  </div>
                  {cabBookings.length === 0 ? (
                    <div className="text-[11px] text-slate-500">Available — no active slots booked</div>
                  ) : (
                    <ul className="space-y-1">
                      {cabBookings.slice(0, 4).map((b) => {
                        const bId = String(b['spa_booking_id'] ?? '');
                        const startStr = String(b['appointment_start_ts'] ?? '').slice(11, 16);
                        const svc = serviceById.get(String(b['service_id'] ?? ''));
                        const gName =
                          guestById.get(String(b['guest_profile_id'] ?? '')) ??
                          String(b['guest_profile_id'] ?? '').slice(0, 8);
                        return (
                          <li
                            key={bId}
                            className="flex items-center justify-between gap-2 rounded bg-slate-900 px-2 py-1 text-[11px]"
                          >
                            <span className="truncate text-slate-200">
                              {startStr} · {String(svc?.['service_name_tr'] ?? 'Treatment')} ({gName})
                            </span>
                            <span className="font-mono text-cyan-300 shrink-0">
                              {String(b['booking_status'] ?? '')}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Atomic Spa Booking Form */}
      <form
        method="post"
        action="/api/core-pms/spa/book"
        data-pg-crud-form="true"
        data-testid="spa-book-form"
        className="grid grid-cols-1 md:grid-cols-6 gap-2.5 text-xs border-t border-slate-800 pt-3"
      >
        <div>
          <label className="block text-slate-400 mb-1">Treatment Service</label>
          <select
            name="serviceId"
            required
            className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-slate-100"
          >
            {services.map((s) => (
              <option key={String(s['service_id'])} value={String(s['service_id'])}>
                {String(s['service_code'] ?? '')} · {String(s['service_name_tr'] ?? '')} ({String(s['sale_price_try'] ?? '0.00')} TRY)
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-slate-400 mb-1">Thermal Cabin</label>
          <select
            name="cabinId"
            required
            className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-slate-100"
          >
            {cabins.map((c) => (
              <option key={String(c['cabin_id'])} value={String(c['cabin_id'])}>
                {String(c['cabin_code'] ?? '')} ({String(c['aile_banyosu_state'] ?? 'READY')})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-slate-400 mb-1">Therapist</label>
          <select
            name="therapistUserId"
            required
            className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-slate-100"
          >
            {therapists.map((t) => (
              <option key={t.therapist_user_id} value={t.therapist_user_id}>
                {t.therapist_name} ({t.commission_rate_pct}% comm)
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-slate-400 mb-1">Guest Full Name</label>
          <input
            type="text"
            name="guestFullName"
            required
            placeholder="Guest Name"
            className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-slate-100"
          />
        </div>
        <div>
          <label className="block text-slate-400 mb-1">Slot Start (ISO UTC)</label>
          <input
            type="text"
            name="appointmentStartTs"
            required
            placeholder="YYYY-MM-DDTHH:MM:SSZ"
            className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 font-mono text-slate-100"
          />
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            data-testid="spa-book-submit-btn"
            className="w-full rounded-lg bg-teal-600 px-3 py-1.5 font-semibold text-white hover:bg-teal-500"
          >
            Book 4D Spa Session
          </button>
        </div>
      </form>

      {/* Active Bookings with Complete & Accrue Commission Actions */}
      {bookings.length > 0 ? (
        <div className="overflow-x-auto border-t border-slate-800 pt-3">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-mono">
                <th className="py-1.5 px-2">Booking / Service</th>
                <th className="py-1.5 px-2">Guest</th>
                <th className="py-1.5 px-2">Cabin / Therapist</th>
                <th className="py-1.5 px-2">Service Price</th>
                <th className="py-1.5 px-2">Status</th>
                <th className="py-1.5 px-2 text-right">Commission Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {bookings.slice(0, 15).map((b) => {
                const bookingId = String(b['spa_booking_id'] ?? '');
                const svc = serviceById.get(String(b['service_id'] ?? ''));
                const cab = cabinById.get(String(b['cabin_id'] ?? ''));
                const th = therapistById.get(String(b['therapist_user_id'] ?? ''));
                const gName =
                  guestById.get(String(b['guest_profile_id'] ?? '')) ??
                  String(b['guest_profile_id'] ?? '').slice(0, 8);
                const status = String(b['booking_status'] ?? '');
                return (
                  <tr key={bookingId}>
                    <td className="py-1.5 px-2 font-mono text-slate-200">
                      {String(svc?.['service_name_tr'] ?? 'Treatment')}
                      <div className="text-[10px] text-slate-500">
                        {String(b['appointment_start_ts'] ?? '')}
                      </div>
                    </td>
                    <td className="py-1.5 px-2 text-slate-200">{gName}</td>
                    <td className="py-1.5 px-2 text-slate-300 font-mono">
                      {String(cab?.['cabin_code'] ?? String(b['cabin_id'] ?? '').slice(0, 8))} ·{' '}
                      {th?.therapist_name ?? String(b['therapist_user_id'] ?? '').slice(0, 8)}
                    </td>
                    <td className="py-1.5 px-2 font-mono text-emerald-300">
                      {String(svc?.['sale_price_try'] ?? '0.00')} TRY
                    </td>
                    <td className="py-1.5 px-2 font-mono text-cyan-300">{status}</td>
                    <td className="py-1.5 px-2 text-right">
                      {status !== 'COMPLETED' && status !== 'CANCELLED' && status !== 'VOIDED' ? (
                        <form
                          method="post"
                          action={`/api/core-pms/spa/bookings/${encodeURIComponent(bookingId)}/complete`}
                          data-pg-crud-form="true"
                          className="inline-block"
                        >
                          <button
                            type="submit"
                            data-testid={`spa-complete-btn-${bookingId}`}
                            className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                          >
                            Complete &amp; Accrue Commission
                          </button>
                        </form>
                      ) : (
                        <span className="font-mono text-[11px] text-slate-500">Settled</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {/* HR Variable Earning Export Lines (Logo Bordro SPA_COMM) */}
      {hrLines.length > 0 ? (
        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs space-y-1.5">
          <div className="font-semibold text-emerald-300 font-mono">
            Live HR Payroll Variable Earning Accruals (public.hr_variable_earning_export_line)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {hrLines.slice(0, 6).map((hr) => (
              <div
                key={hr.earning_line_id}
                className="rounded bg-slate-900 px-2.5 py-1.5 font-mono text-[11px]"
              >
                <div className="text-slate-200">
                  EMP {hr.employee_id.slice(0, 8)} · {hr.amount_try} TRY
                </div>
                <div className="text-slate-400">
                  {hr.earning_source} · {hr.logo_bordro_earning_code} · {hr.payroll_month}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}

export function LiveFin04BankPosValorWorkbench(props: {
  readonly liveState?: LiveScreenStateSnapshot | undefined;
}): VNode {
  const rows = props.liveState?.pgTables?.['bank_pos_valor_settlement'] ?? [];
  const pendingRows = rows.filter((r) => {
    const s = String(r['reconciliation_status'] ?? r['settlement_status'] ?? r['status'] ?? 'PENDING').toUpperCase();
    return s === 'PENDING' || s === 'UNBATCHED';
  });
  const pendingGrossTry = pendingRows.reduce(
    (s, r) => s + normalizeWorkbenchAmount(r['gross_swipe_amt_try'] ?? r['gross_amount_try']),
    0,
  );
  const batchedCount = rows.length - pendingRows.length;

  return (
    <section
      data-testid="workbench-fin04-bankpos"
      className="rounded-xl border border-indigo-500/30 bg-slate-900/80 p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-indigo-400">
            FIN-04 OPERATIONAL WORKBENCH · BANK POS VALÖR &amp; LOGO GL CLEARING
          </span>
          <h3 className="text-base font-semibold text-slate-100">
            POS End-of-Day Terminal Batch Close &amp; MDR Commission Settlement
          </h3>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-mono">
          <span className="rounded-md bg-amber-950/60 border border-amber-500/30 px-2.5 py-1 text-amber-300">
            Pending/Unbatched: {pendingRows.length} ({pendingGrossTry.toFixed(2)} TRY)
          </span>
          <span className="rounded-md bg-emerald-950/60 border border-emerald-500/30 px-2.5 py-1 text-emerald-300">
            Batched/Settled: {batchedCount}
          </span>
        </div>
      </div>

      <form
        method="post"
        action="/api/core-pms/finance/bank-pos/close-batch"
        data-pg-crud-form="true"
        data-testid="fin04-close-batch-form"
        className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs"
      >
        <div>
          <label className="block text-slate-400 mb-1">Bank Terminal Filter (optional)</label>
          <input
            type="text"
            name="bankTerminalId"
            placeholder="Leave blank for all pending terminals"
            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
          />
        </div>
        <div>
          <label className="block text-slate-400 mb-1">Target Settlement Status</label>
          <select
            name="targetStatus"
            defaultValue="BATCHED"
            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
          >
            <option value="BATCHED">BATCHED (End-of-Day Terminal Cut)</option>
            <option value="SETTLED">SETTLED (Bank Valör Cleared)</option>
          </select>
        </div>
        <div>
          <label className="block text-slate-400 mb-1">MDR Commission % (optional override)</label>
          <input
            type="number"
            step="0.01"
            min="0"
            max="10"
            name="defaultMdrPct"
            placeholder="Use terminal MDR rate"
            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
          />
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            data-testid="fin04-close-batch-btn"
            className="w-full rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-500"
          >
            Close Bank POS Batch
          </button>
        </div>
      </form>
    </section>
  );
}

export function LiveFin13CityLedgerWorkbench(props: {
  readonly liveState?: LiveScreenStateSnapshot | undefined;
}): VNode {
  const aging = props.liveState?.cityLedgerAging;
  const agencies = aging?.agencies ?? [];
  const vukCountdown = aging?.vuk231SevenDayCountdownEntries ?? [];

  return (
    <section
      data-testid="workbench-fin13-cityledger"
      className="rounded-xl border border-sky-500/30 bg-slate-900/80 p-4 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-sky-400">
            FIN-13 OPERATIONAL WORKBENCH · CITY LEDGER AR AGING &amp; VUK 231 E-FATURA
          </span>
          <h3 className="text-base font-semibold text-slate-100">
            Corporate Receivable Aging (0-30 / 31-60 / 61-90 / 90+) &amp; VUK 231 7-Day Invoicing
          </h3>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-mono">
          <span className="rounded-md bg-slate-800 px-2.5 py-1 text-slate-200">
            Total Open AR: {aging?.totalArBalanceTry ?? '0.00'} TRY
          </span>
          <span className="rounded-md bg-emerald-950/60 border border-emerald-500/30 px-2.5 py-1 text-emerald-300">
            0-30d: {aging?.current0To30DaysTry ?? '0.00'}
          </span>
          <span className="rounded-md bg-amber-950/60 border border-amber-500/30 px-2.5 py-1 text-amber-300">
            31-60d: {aging?.aging31To60DaysTry ?? '0.00'}
          </span>
          <span className="rounded-md bg-orange-950/60 border border-orange-500/30 px-2.5 py-1 text-orange-300">
            61-90d: {aging?.aging61To90DaysTry ?? '0.00'}
          </span>
          <span className="rounded-md bg-rose-950/60 border border-rose-500/30 px-2.5 py-1 text-rose-300">
            90+d: {aging?.agingOver90DaysTry ?? '0.00'}
          </span>
        </div>
      </div>

      <form
        method="post"
        action="/api/core-pms/finance/vuk231-batch-invoice"
        data-pg-crud-form="true"
        data-testid="fin13-vuk231-batch-form"
        className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs"
      >
        <div className="md:col-span-2">
          <label className="block text-slate-400 mb-1">Target Agency / Corporate Cari Account</label>
          <select
            name="agencyCode"
            required
            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
          >
            {agencies.length === 0 ? (
              <option value="">No open B2B City Ledger accounts found</option>
            ) : (
              agencies.map((ag) => (
                <option key={ag.cariId ?? ag.agencyCode} value={ag.agencyCode}>
                  {ag.agencyCode} · {ag.legalTitle} (Open: {ag.totalArBalanceTry} TRY)
                </option>
              ))
            )}
          </select>
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            data-testid="fin13-generate-vuk231-btn"
            className="w-full rounded-lg bg-sky-600 px-3 py-1.5 font-semibold text-white hover:bg-sky-500"
          >
            Generate VUK 231 Batch e-Fatura
          </button>
        </div>
      </form>

      {agencies.length > 0 ? (
        <div className="overflow-x-auto border-t border-slate-800 pt-3">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-mono">
                <th className="py-1.5 px-2">Agency / Cari</th>
                <th className="py-1.5 px-2">Open AR TRY</th>
                <th className="py-1.5 px-2">0-30</th>
                <th className="py-1.5 px-2">31-60</th>
                <th className="py-1.5 px-2">61-90</th>
                <th className="py-1.5 px-2">90+</th>
                <th className="py-1.5 px-2">VUK 231 Deadline</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 font-mono">
              {agencies.map((ag) => {
                const vukEntry = vukCountdown.find((v) => v.agencyCode === ag.agencyCode);
                return (
                  <tr key={ag.cariId ?? ag.agencyCode}>
                    <td className="py-1.5 px-2 text-slate-200">
                      {ag.agencyCode} · {ag.legalTitle}
                    </td>
                    <td className="py-1.5 px-2 text-sky-300 font-semibold">{ag.totalArBalanceTry}</td>
                    <td className="py-1.5 px-2 text-emerald-300">{ag.current0To30DaysTry}</td>
                    <td className="py-1.5 px-2 text-amber-300">{ag.aging31To60DaysTry}</td>
                    <td className="py-1.5 px-2 text-orange-300">{ag.aging61To90DaysTry}</td>
                    <td className="py-1.5 px-2 text-rose-300">{ag.agingOver90DaysTry}</td>
                    <td className="py-1.5 px-2 text-amber-200">
                      {vukEntry
                        ? `${vukEntry.checkoutDate} (${vukEntry.daysRemainingToInvoice}d)`
                        : 'NONE'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

export function LivePms08GroupMasterWorkbench(props: {
  readonly liveState?: LiveScreenStateSnapshot | undefined;
}): VNode {
  const groups = props.liveState?.pgTables?.['group_block_master'] ?? [];

  return (
    <section
      data-testid="workbench-pms08-group-master"
      className="rounded-xl border border-violet-500/30 bg-slate-900/80 p-4 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-violet-400">
            PMS-08 OPERATIONAL WORKBENCH · GROUP BLOCK, W1-W8 FOLIO ROUTING &amp; ATOMIC ROOMING LIST
          </span>
          <h3 className="text-base font-semibold text-slate-100">
            Group Block Master, W1–W8 Charge Routing &amp; Atomic Bulk Rooming List Import
          </h3>
        </div>
        <span className="rounded-md bg-slate-800 px-2.5 py-1 text-xs font-mono text-violet-300">
          Active Group Blocks: {groups.length}
        </span>
      </div>

      {/* W1-W8 Master Folio Routing Toggles */}
      <form
        method="post"
        action="/api/core-pms/groups/selected/routing"
        data-pg-crud-form="true"
        data-testid="pms08-routing-form"
        className="space-y-3 border-b border-slate-800 pb-3 text-xs"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-slate-400 mb-1">Group Block</label>
            <select
              name="groupId"
              required
              className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
            >
              {groups.map((g) => (
                <option
                  key={String(g['group_id'])}
                  value={String(g['group_id'])}
                >
                  {String(g['group_code'])} · {String(g['group_name'])} (Allocated: {String(g['allocated_rooms'] ?? 0)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Master Routing Template</label>
            <select
              name="routingTemplateCode"
              defaultValue="W1_ROOM_MASTER_W2_EXTRAS_GUEST"
              className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
            >
              <option value="W1_ROOM_MASTER_W2_EXTRAS_GUEST">W1 Room Master · W2 Extras Guest</option>
              <option value="W1_W2_ALL_MASTER">W1-W2 All Charges to Group Master</option>
              <option value="CUSTOM_W1_W8">Custom W1-W8 Window Matrix</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              data-testid="pms08-save-routing-btn"
              className="w-full rounded-lg bg-violet-600 px-3 py-1.5 font-semibold text-white hover:bg-violet-500"
            >
              Update W1–W8 Master Routing
            </button>
          </div>
        </div>
        <div className="grid grid-cols-4 md:grid-cols-8 gap-2">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((w) => (
            <label
              key={w}
              className="flex flex-col rounded border border-slate-800 bg-slate-950/70 p-1.5 text-[10px] font-mono text-slate-300"
            >
              <span>Window W{w}</span>
              <select
                name={`w${w}Target`}
                defaultValue={w === 1 ? '1' : String(w)}
                className="mt-1 rounded bg-slate-900 px-1 py-0.5 text-slate-100"
              >
                <option value="1">W1 Master</option>
                <option value="2">W2 Incidentals</option>
                <option value="3">W3 Spa</option>
                <option value="4">W4 Agency</option>
                <option value="5">W5 Comp</option>
                <option value="6">W6 Medical</option>
                <option value="7">W7 Banquet</option>
                <option value="8">W8 Hold</option>
              </select>
            </label>
          ))}
        </div>
      </form>

      {/* Bulk CSV / JSON Rooming List Import */}
      <form
        method="post"
        action="/api/core-pms/groups/selected/rooming-import"
        data-pg-crud-form="true"
        data-testid="pms08-rooming-import-form"
        className="space-y-2.5 text-xs"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-slate-400 mb-1">Target Group Block</label>
            <select
              name="groupId"
              required
              className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
            >
              {groups.map((g) => (
                <option
                  key={String(g['group_id'])}
                  value={String(g['group_id'])}
                >
                  {String(g['group_code'])} · {String(g['group_name'])}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Import Payload Format</label>
            <select
              name="format"
              defaultValue="csv"
              className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
            >
              <option value="csv">CSV (firstName,lastName,checkInDate,checkOutDate,categoryCode,rateTry,tcknOrPassport)</option>
              <option value="json">JSON Array</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              data-testid="pms08-rooming-import-btn"
              className="w-full rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500"
            >
              Import Atomic Rooming List
            </button>
          </div>
        </div>
        <textarea
          name="roomingListText"
          rows={3}
          required
          placeholder="firstName,lastName,checkInDate,checkOutDate,categoryCode,rateTry,tcknOrPassport"
          className="w-full rounded border border-slate-700 bg-slate-950 p-2 font-mono text-slate-100"
        />
      </form>
    </section>
  );
}

export function LivePms14BAllotmentWorkbench(props: {
  readonly liveState?: LiveScreenStateSnapshot | undefined;
}): VNode {
  const allotments = props.liveState?.b2bAllotments ?? [];
  const expiredWithUnsold = allotments.filter(
    (a) => a.is_cutoff_expired && a.remaining_allotment > 0,
  );
  const totalRemainingReleasable = expiredWithUnsold.reduce(
    (s, a) => s + a.remaining_allotment,
    0,
  );

  return (
    <section
      data-testid="workbench-pms14b-allotment"
      className="rounded-xl border border-amber-500/30 bg-slate-900/80 p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400">
            PMS-14B OPERATIONAL WORKBENCH · AGENCY ALLOTMENT CUTOFF &amp; OTA ARI RELEASE
          </span>
          <h3 className="text-base font-semibold text-slate-100">
            Tour Operator Allotment Blocks, Cutoff Release &amp; Channel Inventory Return
          </h3>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-mono">
          <span className="rounded-md bg-slate-800 px-2.5 py-1 text-slate-200">
            Allotment Rows: {allotments.length}
          </span>
          <span className="rounded-md bg-rose-950/60 border border-rose-500/30 px-2.5 py-1 text-rose-300">
            Expired Cutoff Blocks: {expiredWithUnsold.length} ({totalRemainingReleasable} unsold rooms)
          </span>
        </div>
      </div>

      <form
        method="post"
        action="/api/core-pms/allotments/release-expired"
        data-pg-crud-form="true"
        data-testid="pms14b-release-form"
        className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs"
      >
        <div>
          <label className="block text-slate-400 mb-1">Cutoff Reference Date (optional)</label>
          <input
            type="date"
            name="asOfDate"
            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
          />
        </div>
        <div>
          <label className="block text-slate-400 mb-1">Contract Filter (optional UUID)</label>
          <input
            type="text"
            name="contractId"
            placeholder="All active contracts"
            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
          />
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            data-testid="pms14b-release-expired-btn"
            className="w-full rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-500"
          >
            Release Expired Allotments &amp; Push OTA ARI
          </button>
        </div>
      </form>
    </section>
  );
}

export function LiveTsAidatBatchWorkbench(props: {
  readonly liveState?: LiveScreenStateSnapshot | undefined;
}): VNode {
  const deeds = props.liveState?.pgTables?.['timeshare_deed_contract'] ?? [];
  const accruals = props.liveState?.pgTables?.['hoa_aidat_installment_accrual'] ?? [];
  const activeDeedsCount = deeds.filter((d) =>
    ['COOLING_OFF_LOCKED', 'TAPU_READY', 'ACTIVE_DEED', 'ACTIVE'].includes(
      String(d['contract_status'] ?? d['status'] ?? '').toUpperCase(),
    ),
  ).length;
  const totalAccruedTry = accruals.reduce(
    (s, a) =>
      s +
      normalizeWorkbenchAmount(
        a['principal_amount_try'] ?? a['accrued_amount_try'] ?? a['amount_try'],
      ),
    0,
  );

  return (
    <section
      data-testid="workbench-ts-aidat-batch"
      className="rounded-xl border border-emerald-500/30 bg-slate-900/80 p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
            TS-01..14 OPERATIONAL WORKBENCH · 634 KMK ART. 20 MONTHLY AIDAT ACCRUAL &amp; GL
          </span>
          <h3 className="text-base font-semibold text-slate-100">
            KMK Art. 20 Arsa Payı Aidat Accrual Batch &amp; Double-Entry HOA Journal Posting
          </h3>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-mono">
          <span className="rounded-md bg-slate-800 px-2.5 py-1 text-slate-200">
            Active Deeds: {activeDeedsCount} / {deeds.length}
          </span>
          <span className="rounded-md bg-emerald-950/60 border border-emerald-500/30 px-2.5 py-1 text-emerald-300">
            Aidat Accruals: {accruals.length} ({totalAccruedTry.toFixed(2)} TRY)
          </span>
        </div>
      </div>

      <form
        method="post"
        action="/api/core-pms/timeshare/aidat-accrual-batch"
        data-pg-crud-form="true"
        data-testid="ts-aidat-batch-form"
        className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs"
      >
        <div>
          <label className="block text-slate-400 mb-1">Fiscal Period (YYYY-MM)</label>
          <input
            type="text"
            name="fiscalPeriodCode"
            required
            pattern="\d{4}-\d{2}"
            placeholder="YYYY-MM"
            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
          />
        </div>
        <div>
          <label className="block text-slate-400 mb-1">Total Monthly Budget (TRY)</label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            name="totalMonthlyBudgetTry"
            required
            placeholder="0.00"
            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
          />
        </div>
        <div>
          <label className="block text-slate-400 mb-1">Payment Due Date</label>
          <input
            type="date"
            name="dueDate"
            required
            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
          />
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            data-testid="ts-run-aidat-batch-btn"
            className="w-full rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500"
          >
            Run Monthly Aidat Accrual Batch
          </button>
        </div>
      </form>
    </section>
  );
}

/**
 * Wave-7 Sprint 11 (W7-11.3): Printable Timeshare Owner Account Statement Launcher (TS-10).
 * Plain HTML GET form — no live state, no default dates.
 */
export function LiveTsOwnerStatementLauncher(): VNode {
  return (
    <section
      data-testid="ts-owner-statement-launcher"
      className="rounded-xl border border-cyan-500/30 bg-slate-900/90 p-5 space-y-4"
    >
      <div>
        <h3 className="text-sm font-semibold text-cyan-300">
          Owner Account Statement (Printable HTML)
        </h3>
        <p className="text-xs text-slate-400">
          Generate a dated timeshare owner statement (opening balance, aidat movements, delay compensation, senet, rental pool, points, and ledger control check).
        </p>
      </div>

      <form
        method="GET"
        action="/api/core-pms/timeshare/owner-statement"
        target="_blank"
        data-testid="ts-owner-statement-form"
        className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs"
      >
        <input type="hidden" name="format" value="html" />
        <div>
          <label className="block text-slate-400 mb-1">Contract Number</label>
          <input
            type="text"
            name="contractNo"
            required
            placeholder="TS-2026-0001"
            data-testid="ts-owner-statement-contract-no"
            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
          />
        </div>
        <div>
          <label className="block text-slate-400 mb-1">From Date</label>
          <input
            type="date"
            name="from"
            required
            data-testid="ts-owner-statement-from"
            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
          />
        </div>
        <div>
          <label className="block text-slate-400 mb-1">To Date</label>
          <input
            type="date"
            name="to"
            required
            data-testid="ts-owner-statement-to"
            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
          />
        </div>
        <div>
          <label className="block text-slate-400 mb-1">Language</label>
          <select
            name="lang"
            defaultValue="tr"
            data-testid="ts-owner-statement-lang"
            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
          >
            <option value="tr">Türkçe (tr)</option>
            <option value="en">English (en)</option>
          </select>
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            data-testid="ts-owner-statement-submit"
            className="w-full rounded-lg bg-cyan-600 px-3 py-1.5 font-semibold text-white hover:bg-cyan-500"
          >
            Open Statement
          </button>
        </div>
      </form>
    </section>
  );
}
