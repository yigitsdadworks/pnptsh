/**
 * @panoptesh/web-enterprise — Unified Inter-Departmental Communications & Service Ticket Workbench
 *
 * 100% live PostgreSQL-backed (zero hardcodes) via RBAC+RLS-gated /api/tickets/* endpoints:
 * - GET  /api/tickets
 * - POST /api/tickets
 * - GET  /api/tickets/kpi
 * - POST /api/tickets/:id/transition
 * - POST /api/tickets/:id/transfer
 * - POST /api/tickets/:id/comments
 */

import { h, type FC } from '@panoptesh/ui';
import { OPERATIONAL_TICKET_DEPARTMENTS } from '@panoptesh/contracts';

export interface LiveServiceTicketWorkbenchProps {
  readonly defaultInboundChannel?:
    | 'CALL_CENTER'
    | 'FRONT_DESK'
    | 'RESTAURANT_POS'
    | 'ROOM_SERVICE'
    | 'WHATSAPP'
    | 'STAFF_PWA'
    | 'INSPECTION';
  readonly defaultCategoryCode?:
    | 'REPAIR_CMMS'
    | 'FNB_DISSATISFACTION'
    | 'DEVREMULK_SALES_LEAD'
    | 'RESERVATION_INQUIRY'
    | 'BILLING_FINANCE_DISPUTE'
    | 'HOUSEKEEPING'
    | 'SPA_MEDICAL'
    | 'VIP_RECOVERY'
    | 'GENERAL_SUPPORT';
  readonly defaultTargetDeptNo?: number;
  readonly title?: string;
}

const DEPT_ENTRIES = Object.entries(OPERATIONAL_TICKET_DEPARTMENTS).map(([num, label]) => ({
  num: Number(num),
  label: `Dept ${String(num).padStart(2, '0')} — ${label}`,
}));

export const LiveServiceTicketWorkbench: FC<LiveServiceTicketWorkbenchProps> = ({
  defaultInboundChannel = 'CALL_CENTER',
  defaultCategoryCode = 'GENERAL_SUPPORT',
  defaultTargetDeptNo = 6,
  title = 'Unified Inter-Departmental Communications & Service Ticket Dispatch (RBAC + RLS)',
}) => {
  const widgetId = `ticket-wb-${defaultInboundChannel.toLowerCase()}`;

  return (
    <div
      id={widgetId}
      data-service-ticket-workbench="true"
      className="my-4 rounded-xl border border-indigo-200 bg-white shadow-sm overflow-hidden text-slate-900"
    >
      {/* Header & Live KPI Ribbon */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-200 bg-indigo-950 px-4 py-3 text-white">
        <div>
          <h3 className="text-sm font-bold">{title}</h3>
          <p className="text-[11px] text-indigo-200">
            Strict PostgreSQL 17.11 Forced Actor/Department RLS · Selectable Visibility Gatekeeper (Dept All / Lead Only / Assignee+Lead / Exec Confidential)
          </p>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          <span
            data-ticket-actor-badge="true"
            className="rounded-full bg-indigo-800 px-2.5 py-0.5 font-mono text-indigo-100"
          >
            Loading RBAC Scope...
          </span>
          <button
            type="button"
            data-ticket-refresh-btn="true"
            className="rounded bg-indigo-600 px-2.5 py-1 font-semibold text-white hover:bg-indigo-500"
          >
            Refresh Live Queue
          </button>
        </div>
      </div>

      {/* Live Error Banner (populated whenever any /api/tickets/* fetch fails) */}
      <div
        data-ticket-error-banner="true"
        role="alert"
        className="hidden border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-800"
      />

      {/* Live Response-Time KPI Strip (Hydrated from GET /api/tickets/kpi) */}
      <div
        data-ticket-kpi-strip="true"
        className="grid grid-cols-2 gap-2 border-b border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-3 lg:grid-cols-6"
      >
        <div className="rounded border border-slate-200 bg-white p-2">
          <div className="text-[10px] uppercase text-slate-500">Active Backlog</div>
          <div data-kpi-field="active_backlog" className="text-base font-bold text-slate-900">—</div>
        </div>
        <div className="rounded border border-slate-200 bg-white p-2">
          <div className="text-[10px] uppercase text-slate-500">Escalated (L1–L3)</div>
          <div data-kpi-field="escalated_active" className="text-base font-bold text-rose-700">—</div>
        </div>
        <div className="rounded border border-slate-200 bg-white p-2">
          <div className="text-[10px] uppercase text-slate-500">Avg FRT (min)</div>
          <div data-kpi-field="avg_frt_minutes" className="text-base font-bold text-indigo-700">—</div>
        </div>
        <div className="rounded border border-slate-200 bg-white p-2">
          <div className="text-[10px] uppercase text-slate-500">Avg MTTR (min)</div>
          <div data-kpi-field="avg_mttr_minutes" className="text-base font-bold text-slate-900">—</div>
        </div>
        <div className="rounded border border-slate-200 bg-white p-2">
          <div className="text-[10px] uppercase text-slate-500">SLA Compliance</div>
          <div data-kpi-field="sla_compliance_pct" className="text-base font-bold text-emerald-700">—</div>
        </div>
        <div className="rounded border border-slate-200 bg-white p-2">
          <div className="text-[10px] uppercase text-slate-500">Bounce Rate</div>
          <div data-kpi-field="bounce_rate_pct" className="text-base font-bold text-amber-700">—</div>
        </div>
      </div>

      {/* Create & Forward Ticket Form (POST /api/tickets) */}
      <form
        data-ticket-create-form="true"
        className="grid grid-cols-1 gap-2 border-b border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-700">
          <span>Inbound Channel *</span>
          <select
            name="inboundChannel"
            defaultValue={defaultInboundChannel}
            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
          >
            <option value="CALL_CENTER">CALL_CENTER (CRO Telephony)</option>
            <option value="FRONT_DESK">FRONT_DESK (Reception)</option>
            <option value="RESTAURANT_POS">RESTAURANT_POS (F&B Outlet)</option>
            <option value="ROOM_SERVICE">ROOM_SERVICE (In-Room Dining)</option>
            <option value="WHATSAPP">WHATSAPP (Concierge)</option>
            <option value="STAFF_PWA">STAFF_PWA (Mobile Field)</option>
            <option value="INSPECTION">INSPECTION (QA / HK Audit)</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-700">
          <span>Category *</span>
          <select
            name="categoryCode"
            defaultValue={defaultCategoryCode}
            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
          >
            <option value="GENERAL_SUPPORT">GENERAL_SUPPORT (Customer Support)</option>
            <option value="DEVREMULK_SALES_LEAD">DEVREMULK_SALES_LEAD (Devremülk Sales)</option>
            <option value="RESERVATION_INQUIRY">RESERVATION_INQUIRY (Reservations)</option>
            <option value="FNB_DISSATISFACTION">FNB_DISSATISFACTION (F&B / Room Service)</option>
            <option value="REPAIR_CMMS">REPAIR_CMMS (Technical Repair)</option>
            <option value="HOUSEKEEPING">HOUSEKEEPING (HK Request)</option>
            <option value="SPA_MEDICAL">SPA_MEDICAL (Thermal Spa / FTR)</option>
            <option value="BILLING_FINANCE_DISPUTE">BILLING_FINANCE_DISPUTE (Finance / Folio)</option>
            <option value="VIP_RECOVERY">VIP_RECOVERY (Guest Recovery)</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-700">
          <span>Route to Target Department *</span>
          <select
            name="targetDepartmentNo"
            defaultValue={String(defaultTargetDeptNo)}
            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
          >
            {DEPT_ENTRIES.map((d) => (
              <option key={d.num} value={String(d.num)}>
                {d.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-700">
          <span>RBAC Visibility Gatekeeper *</span>
          <select
            name="visibilityScope"
            defaultValue="DEPARTMENT_ALL"
            className="rounded border border-indigo-300 bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-950"
          >
            <option value="DEPARTMENT_ALL">DEPARTMENT_ALL (All Target Dept Staff + Lead)</option>
            <option value="DEPT_LEAD_ONLY">DEPT_LEAD_ONLY (Target Dept Lead ONLY)</option>
            <option value="ASSIGNEE_AND_LEAD">ASSIGNEE_AND_LEAD (Assignee + Dept Lead)</option>
            <option value="EXECUTIVE_CONFIDENTIAL">EXECUTIVE_CONFIDENTIAL (GM / Exec ONLY)</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-700">
          <span>Priority *</span>
          <select
            name="priorityCode"
            defaultValue="NORMAL"
            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
          >
            <option value="CRITICAL_VIP">CRITICAL_VIP (5m FRT / 30m SLA)</option>
            <option value="HIGH">HIGH (15m FRT / 60m SLA)</option>
            <option value="NORMAL">NORMAL (30m FRT / 4h SLA)</option>
            <option value="LOW">LOW (2h FRT / 24h SLA)</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-700">
          <span>Caller / Guest Name</span>
          <input
            name="callerName"
            type="text"
            placeholder="Full name"
            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
          />
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-700">
          <span>Caller Phone (E.164)</span>
          <input
            name="callerPhoneE164"
            type="text"
            placeholder="+905XXXXXXXXX"
            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
          />
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-700">
          <span>Assignee Staff (Live IAM)</span>
          <select
            name="assigneeUserId"
            data-ticket-assignee-select="true"
            defaultValue=""
            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
          >
            <option value="">Unassigned (Department Queue)</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-700">
          <span>Guest Visible in SuperApp?</span>
          <select
            name="isGuestVisible"
            defaultValue="false"
            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
          >
            <option value="false">false (Internal Staff Only)</option>
            <option value="true">true (Visible to Guest)</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-700 sm:col-span-2">
          <span>Subject *</span>
          <input
            name="subject"
            type="text"
            required
            placeholder="Concise ticket summary"
            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
          />
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-700 sm:col-span-2">
          <span>Details / Caller Notes *</span>
          <input
            name="descriptionText"
            type="text"
            required
            placeholder="Full request details, room/table/contract context"
            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
          />
        </label>

        <div className="flex items-end sm:col-span-2 lg:col-span-4">
          <button
            type="submit"
            className="rounded bg-indigo-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800"
          >
            + Create &amp; Route Ticket to Department
          </button>
        </div>
      </form>

      {/* Filter Bar (All Visible / Active / Escalated L1–L3 / Assigned to Me) */}
      <div
        data-ticket-filter-bar="true"
        className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold uppercase text-slate-500 mr-1">Queue Filter:</span>
          <button
            type="button"
            data-ticket-filter="ALL"
            className="rounded border border-indigo-600 bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white"
          >
            All Visible
          </button>
          <button
            type="button"
            data-ticket-filter="ACTIVE"
            className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
          >
            Active
          </button>
          <button
            type="button"
            data-ticket-filter="ESCALATED"
            className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
          >
            Escalated L1–L3
          </button>
          <button
            type="button"
            data-ticket-filter="MINE"
            className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
          >
            Assigned to Me
          </button>
        </div>
        <span data-ticket-count-badge="true" className="text-[11px] font-mono text-slate-500">
          —
        </span>
      </div>

      {/* Live RBAC-Scoped Ticket Queue Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-100 text-[11px] uppercase text-slate-600">
            <tr>
              <th className="px-3 py-2 font-semibold">Ticket #</th>
              <th className="px-3 py-2 font-semibold">Priority / SLA</th>
              <th className="px-3 py-2 font-semibold">Channel / Category</th>
              <th className="px-3 py-2 font-semibold">Dept / Scope</th>
              <th className="px-3 py-2 font-semibold">Subject &amp; Caller</th>
              <th className="px-3 py-2 font-semibold">Status</th>
              <th className="px-3 py-2 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody data-ticket-tbody="true" className="divide-y divide-slate-100">
            <tr>
              <td colSpan={7} className="px-3 py-5 text-center text-slate-400">
                Loading RBAC-scoped live tickets from PostgreSQL...
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
