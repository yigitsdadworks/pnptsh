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
      }
    | undefined;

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

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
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
        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
          <div className="text-slate-400">Dead Letter</div>
          <div className="text-lg font-mono font-bold text-rose-400">
            {outboxStats?.deadLetterCount ?? 0}
          </div>
        </div>
      </div>

      <form
        method="get"
        action="/api/core-pms/integrations/gib/xml-preview"
        target="_blank"
        className="flex flex-wrap items-end gap-2 rounded-lg border border-slate-800 bg-slate-950/50 p-3 text-xs"
      >
        <div className="flex-1 min-w-[220px]">
          <label className="block text-slate-400 mb-1">
            UBL-TR 1.2 XML Preview / Download by Invoice UUID
          </label>
          <input
            type="text"
            name="invoiceId"
            required
            placeholder="Paste e_document_invoice UUID..."
            data-testid="fin02-xml-invoice-id-input"
            className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100 font-mono"
          />
        </div>
        <button
          type="submit"
          data-testid="fin02-download-xml-btn"
          className="rounded-lg bg-sky-600 px-3 py-1.5 font-semibold text-white hover:bg-sky-500"
        >
          Preview / Download UBL-TR XML
        </button>
      </form>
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
