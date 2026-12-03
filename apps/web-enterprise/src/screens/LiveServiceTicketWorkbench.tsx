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
  label: `${label}`,
}));

export const LiveServiceTicketWorkbench: FC<LiveServiceTicketWorkbenchProps> = ({
  defaultInboundChannel = 'CALL_CENTER',
  defaultCategoryCode = 'GENERAL_SUPPORT',
  defaultTargetDeptNo = 6,
  title = 'Service Tickets & Dispatch',
}) => {
  const widgetId = `ticket-wb-${defaultInboundChannel.toLowerCase()}`;

  return (
    <div
      id={widgetId}
      data-service-ticket-workbench="true"
      style="background:var(--surface-1);border:1px solid var(--border-hairline);border-radius:var(--radius-md);overflow:hidden;box-shadow:var(--shadow-card);"
    >
      {/* Slim Header */}
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px;border-bottom:1px solid var(--border-hairline);">
        <div>
          <h3 style="margin:0;font-size:15px;font-weight:600;color:var(--text-primary);">{title}</h3>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <span
            data-ticket-actor-badge="true"
            style="font-size:12px;color:var(--text-muted);"
          >
            Active Queue
          </span>
          <button
            type="button"
            data-ticket-refresh-btn="true"
            class="neon-row-btn"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* Live Error Banner */}
      <div
        data-ticket-error-banner="true"
        role="alert"
        class="hidden"
        style="padding:10px 14px;background:var(--status-danger-bg);color:var(--status-crit-text);font-size:12.5px;border-bottom:1px solid var(--border-hairline);"
      />

      {/* Compact 4-Metric SLA Bar (Max 64px height) */}
      <div
        data-ticket-kpi-strip="true"
        class="neon-kpi-grid grid grid-cols-2 lg:grid-cols-4 gap-3 p-3"
        style="border-bottom:1px solid var(--border-hairline);"
      >
        <div class="kpi-card">
          <div class="kpi-label">Active Backlog</div>
          <div data-kpi-field="active_backlog" class="kpi-value">—</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Escalated</div>
          <div data-kpi-field="escalated_active" class="kpi-value" style="color:var(--status-crit-text) !important;">—</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Avg First Response (m)</div>
          <div data-kpi-field="avg_frt_minutes" class="kpi-value">—</div>
          <span data-kpi-field="avg_mttr_minutes" style="display:none;">—</span>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">SLA Compliance</div>
          <div data-kpi-field="sla_compliance_pct" class="kpi-value" style="color:var(--status-ok-text) !important;">—</div>
          <span data-kpi-field="bounce_rate_pct" style="display:none;">—</span>
        </div>
      </div>

      {/* Collapsible On-Demand New Ticket Form (Keeps Live Queue Visible Above the Fold!) */}
      <details class="neon-form-disclosure" style="margin:0;border:none;border-bottom:1px solid var(--border-hairline);border-radius:0;">
        <summary style="padding:10px 16px;background:var(--surface-2);">
          <span style="font-size:13px;font-weight:600;color:var(--accent-primary);">+ New Ticket</span>
          <span style="font-size:12px;color:var(--text-muted);">Create &amp; route a service request</span>
        </summary>
        <div class="neon-form-disclosure-body" style="background:var(--surface-1);">
          <form
            data-ticket-create-form="true"
            class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div class="neon-field">
              <label for={`${widgetId}-channel`}>Channel *</label>
              <select id={`${widgetId}-channel`} name="inboundChannel" defaultValue={defaultInboundChannel}>
                <option value="CALL_CENTER">Call Center</option>
                <option value="FRONT_DESK">Front Desk</option>
                <option value="RESTAURANT_POS">Restaurant POS</option>
                <option value="ROOM_SERVICE">Room Service</option>
                <option value="WHATSAPP">WhatsApp Concierge</option>
                <option value="STAFF_PWA">Staff Mobile</option>
                <option value="INSPECTION">Room Inspection</option>
              </select>
            </div>

            <div class="neon-field">
              <label for={`${widgetId}-category`}>Category *</label>
              <select id={`${widgetId}-category`} name="categoryCode" defaultValue={defaultCategoryCode}>
                <option value="GENERAL_SUPPORT">General Support</option>
                <option value="DEVREMULK_SALES_LEAD">Timeshare &amp; Co-Owner</option>
                <option value="RESERVATION_INQUIRY">Reservations</option>
                <option value="FNB_DISSATISFACTION">Dining &amp; Room Service</option>
                <option value="REPAIR_CMMS">Engineering &amp; Repair</option>
                <option value="HOUSEKEEPING">Housekeeping</option>
                <option value="SPA_MEDICAL">Thermal Spa &amp; Wellness</option>
                <option value="BILLING_FINANCE_DISPUTE">Folio &amp; Billing</option>
                <option value="VIP_RECOVERY">VIP Guest Recovery</option>
              </select>
            </div>

            <div class="neon-field">
              <label for={`${widgetId}-dept`}>Target Department *</label>
              <select id={`${widgetId}-dept`} name="targetDepartmentNo" defaultValue={String(defaultTargetDeptNo)}>
                {DEPT_ENTRIES.map((d) => (
                  <option key={d.num} value={String(d.num)}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            <div class="neon-field">
              <label for={`${widgetId}-scope`}>Visibility *</label>
              <select id={`${widgetId}-scope`} name="visibilityScope" defaultValue="DEPARTMENT_ALL">
                <option value="DEPARTMENT_ALL">Department Wide</option>
                <option value="DEPT_LEAD_ONLY">Department Lead Only</option>
                <option value="ASSIGNEE_AND_LEAD">Assignee &amp; Lead</option>
                <option value="EXECUTIVE_CONFIDENTIAL">Executive Confidential</option>
              </select>
            </div>

            <div class="neon-field">
              <label for={`${widgetId}-priority`}>Priority *</label>
              <select id={`${widgetId}-priority`} name="priorityCode" defaultValue="NORMAL">
                <option value="CRITICAL_VIP">Critical VIP (30m SLA)</option>
                <option value="HIGH">High (60m SLA)</option>
                <option value="NORMAL">Normal (4h SLA)</option>
                <option value="LOW">Low (24h SLA)</option>
              </select>
            </div>

            <div class="neon-field">
              <label for={`${widgetId}-caller`}>Guest / Caller Name</label>
              <input id={`${widgetId}-caller`} name="callerName" type="text" placeholder="Full name" />
            </div>

            <div class="neon-field">
              <label for={`${widgetId}-phone`}>Phone Number</label>
              <input id={`${widgetId}-phone`} name="callerPhoneE164" type="text" placeholder="+90 5XX XXX XX XX" />
            </div>

            <div class="neon-field">
              <label for={`${widgetId}-assignee`}>Assignee</label>
              <select id={`${widgetId}-assignee`} name="assigneeUserId" data-ticket-assignee-select="true" defaultValue="">
                <option value="">Unassigned (Department Queue)</option>
              </select>
            </div>

            <div class="neon-field">
              <label for={`${widgetId}-guest-vis`}>Guest Portal Visibility</label>
              <select id={`${widgetId}-guest-vis`} name="isGuestVisible" defaultValue="false">
                <option value="false">Internal Staff Only</option>
                <option value="true">Visible to Guest</option>
              </select>
            </div>

            <div class="neon-field sm:col-span-2">
              <label for={`${widgetId}-subject`}>Subject *</label>
              <input id={`${widgetId}-subject`} name="subject" type="text" required placeholder="Brief ticket summary" />
            </div>

            <div class="neon-field">
              <label for={`${widgetId}-desc`}>Details *</label>
              <input id={`${widgetId}-desc`} name="descriptionText" type="text" required placeholder="Room, table, or request notes" />
            </div>

            <div style="grid-column:1 / -1;display:flex;justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" style="min-height:38px;padding:0 18px;">
                Create Ticket
              </button>
            </div>
          </form>
        </div>
      </details>

      {/* Filter Chip Row */}
      <div
        data-ticket-filter-bar="true"
        style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px;border-bottom:1px solid var(--border-hairline);"
      >
        <div class="neon-scroll-chips" style="display:flex;align-items:center;gap:6px;">
          <button type="button" data-ticket-filter="ALL" class="neon-row-btn neon-row-btn--accent">
            All
          </button>
          <button type="button" data-ticket-filter="ACTIVE" class="neon-row-btn">
            Open
          </button>
          <button type="button" data-ticket-filter="ESCALATED" class="neon-row-btn">
            Escalated
          </button>
          <button type="button" data-ticket-filter="MINE" class="neon-row-btn">
            Mine
          </button>
        </div>
        <span data-ticket-count-badge="true" class="font-mono" style="font-size:12px;color:var(--text-muted);">
          —
        </span>
      </div>

      {/* Ticket Queue Table */}
      <div class="neon-responsive-table-wrap">
        <table class="neon-table">
          <thead>
            <tr>
              <th>Ticket</th>
              <th>Priority</th>
              <th>Channel / Category</th>
              <th>Department</th>
              <th>Subject &amp; Guest</th>
              <th>Status</th>
              <th style="text-align:right;">Actions</th>
            </tr>
          </thead>
          <tbody data-ticket-tbody="true">
            <tr>
              <td colSpan={7} style="padding:24px 16px;text-align:center;color:var(--text-muted);">
                Loading service tickets...
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
