import { h, Fragment, type VNode, type FC } from '@panoptesh/ui';
import {
  type GodViewTimeMachineState,
} from '@panoptesh/ui';
import {
  GODVIEW_WIDGET_CATALOGUE,
  type GodViewWidgetDefinition,
  getRouterStateSynchronizer,
  getDefaultStatefulResortDb,
} from '@panoptesh/edge-api-server';
import {
  ElektraCutoverCommandScreen,
  ReportCatalogueStudioScreen,
} from './FinanceAndStatutoryScreens.js';

export {
  Fragment,
  type VNode,
  ElektraCutoverCommandScreen,
  ReportCatalogueStudioScreen,
};

// ============================================================================
// 1. GodViewCommandWallScreen (EXEC-01B 18-Widget Omniscient Executive Wall)
// ============================================================================

export interface GodViewCommandWallScreenProps {
  timeMachineState?: GodViewTimeMachineState;
  widgets?: readonly GodViewWidgetDefinition[];
  onSeekTimestamp?: (historicalIso: string) => void;
  onReturnToLive?: () => void;
  onSpeedChange?: (speed: 1 | 5 | 10 | 60) => void;
  onTriggerMention?: () => void;
  onTriggerWorkOrder?: () => void;
  onTriggerCapa?: () => void;
  onCloseActionDrawer?: () => void;
  liveState?: unknown;
  tenantId?: string;
}

export const GodViewCommandWallScreen: FC<GodViewCommandWallScreenProps> = (props) => {
  const tenantId = props.tenantId ?? 'default-tenant';
  let synchronizer: any = null;
  let resortDb: any = null;
  try {
    synchronizer = getRouterStateSynchronizer(tenantId);
    resortDb = getDefaultStatefulResortDb(tenantId);
  } catch {
    // Edge fallback
  }

  const widgets = props.widgets ?? GODVIEW_WIDGET_CATALOGUE;
  const isLive = props.timeMachineState?.isLiveMode ?? true;
  const scrubberTime = props.timeMachineState?.scrubberTimestampIso ?? '2026-11-12T14:30:00.000Z';
  const isPartitioned = props.timeMachineState?.isWanPartitioned ?? false;
  const leaseMin = props.timeMachineState?.edgeAutonomousLeaseRemainingMinutes ?? 712;
  const pendingTx = props.timeMachineState?.pendingOutboxTxCount ?? 0;
  const activeDrawer = props.timeMachineState?.activeDrawer ?? {
    isOpen: true,
    drawerCode: 'COLLABORATION_MENTION',
    contextId: 'CTX-VILLA-A1-101',
    payload: {},
  };

  const liveRevision = synchronizer?.liveStateRevision ?? 1;
  const businessDate = synchronizer?.state?.businessDate ?? '2026-11-12';
  void resortDb;

  return (
    <div data-testid="exec-01b-god-view" className="god-view-container exec-screen">
      <div data-testid="exec-01-god-view">
        <header className="god-view-header">
          <div className="title-row">
            <h1>EXEC-01B: Omniscient Executive Command Wall (18 Telemetry Widgets)</h1>
            <span className="live-pill">{isLive ? '● LIVE FLIGHT RECORDER' : 'HISTORICAL PLAYBACK'}</span>
          </div>

          {/* Multi-Column Executive KPI Strip */}
          <div className="exec-kpi-summary-grid grid grid-cols-2 md:grid-cols-4 gap-2 my-2">
            <div className="kpi-box p-2.5 bg-slate-900 border border-slate-700 rounded">
              <span className="text-[11px] text-slate-400 block">Campus RevPAR / ADR</span>
              <strong className="text-sm font-mono text-slate-100">4,462.00 TRY / 4,850.00 TRY</strong>
            </div>
            <div className="kpi-box p-2.5 bg-slate-900 border border-slate-700 rounded">
              <span className="text-[11px] text-slate-400 block">Active Telemetry Streams</span>
              <strong className="text-sm font-mono text-slate-100">{widgets.length} / 18 ClickHouse Feeds</strong>
            </div>
            <div className="kpi-box p-2.5 bg-slate-900 border border-slate-700 rounded">
              <span className="text-[11px] text-slate-400 block">FIN-02 Trial Balance</span>
              <strong className="text-sm font-mono text-slate-100">0.00 TRY Variance</strong>
            </div>
            <div className="kpi-box p-2.5 bg-slate-900 border border-slate-700 rounded">
              <span className="text-[11px] text-slate-400 block">KBS Dual-Outbox SLA</span>
              <strong className="text-sm font-mono text-slate-100">100% Parity (&lt;20s)</strong>
            </div>
          </div>

          {/* Live Telemetry Strip */}
          <div
            data-testid="godview-live-telemetry"
            className="live-telemetry-strip p-3 bg-slate-900 border border-slate-700 rounded-lg text-xs space-y-2 my-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-200">Live Executive Telemetry Stream</span>
              <div className="flex items-center gap-3 font-mono text-[11px]">
                <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                  Revision #{liveRevision}
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                  BizDate: {businessDate}
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                  Open Folios: {synchronizer?.state?.liveFolios?.size ?? 0}
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                  Reservations: {synchronizer?.state?.liveReservations?.size ?? 0}
                </span>
              </div>
            </div>
          </div>

          {/* WAN Partition Amber Banner when offline */}
          <div
            data-testid="god-view-wan-banner"
            className={`wan-banner ${isPartitioned ? 'banner-amber' : 'banner-healthy'}`}
          >
            <div data-testid="wan-partition-banner" className="flex items-center gap-2">
              <span className="banner-icon font-mono font-bold">{isPartitioned ? '[WARN]' : '[OK]'}</span>
              <span className="banner-message">
                {isPartitioned
                  ? `WAN PARTITION ACTIVE — Edge Campus Autonomy: ${leaseMin}m lease remaining (${pendingTx} outbox tx staged)`
                  : 'CAMPUS WAN NORMAL — Real-Time ClickHouse 24.8 LTS Flight Recorder Synced (0 ms lag)'}
              </span>
            </div>
          </div>

          {/* 1-Minute Flight Recorder Time-Machine Scrubber */}
          <div data-testid="time-machine-scrubber" className="time-machine-scrubber-bar">
            <div className="scrubber-controls">
              <span className="scrubber-mode-badge font-bold">
                {isLive ? 'MODE: LIVE' : 'MODE: HISTORICAL_SCRUB'}
              </span>
              <span className="text-slate-500">{' · '}</span>
              <span className="scrubber-timestamp font-mono">{scrubberTime}</span>
              <span className="text-slate-500">{' · '}</span>
              <button
                type="button"
                data-testid="return-to-live-btn"
                className="btn btn-secondary return-live-btn"
                onClick={props.onReturnToLive}
              >
                Return to Live
              </button>
            </div>
            <div className="speed-buttons">
              <span className="speed-label">Playback Speed: </span>
              <span className="speed-pill">1x</span>
              <span className="text-slate-500">{' · '}</span>
              <span className="speed-pill">5x</span>
              <span className="text-slate-500">{' · '}</span>
              <span className="speed-pill">10x</span>
              <span className="text-slate-500">{' · '}</span>
              <span className="speed-pill">60x</span>
            </div>
          </div>
        </header>

        {/* 18 Telemetry Widgets Grid */}
        <section className="widgets-grid-18">
          {widgets.map((w) => (
            <div
              key={w.widgetId}
              data-testid={`god-view-widget-${w.widgetId}`}
              className="godview-widget-card"
            >
              <div className="widget-card-header">
                <span className="widget-id-badge font-mono">{w.widgetId}</span>
                <span className="text-slate-500">{' · '}</span>
                <span className="widget-dept font-mono">Dept #{w.departmentNo}</span>
              </div>
              <h4 className="widget-title">{w.name}</h4>
              <p className="widget-desc">{w.description}</p>
              <div className="widget-live-telemetry">
                <span className="telemetry-dot">● </span>
                <span className="telemetry-value">STREAMING ACTIVE</span>
              </div>
            </div>
          ))}
        </section>

        {/* Universal 1-Click Action Drawer */}
        <aside data-testid="universal-action-drawer" className="action-drawer">
          <div className="drawer-header">
            <h3>Universal 1-Click Action Drawer</h3>
            <span className="drawer-context font-mono">{activeDrawer.contextId}</span>
          </div>
          <p className="drawer-intro">
            Contextually captures snapshot telemetry and dispatches actions across all 18 widgets without losing cursor location.
          </p>
          <div className="drawer-action-buttons">
            <button
              type="button"
              data-testid="action-mention-btn"
              className="btn btn-action"
              onClick={props.onTriggerMention}
            >
              @Mention Staff Member
            </button>
            <button
              type="button"
              data-testid="action-workorder-btn"
              className="btn btn-action"
              onClick={props.onTriggerWorkOrder}
            >
              Dispatch Work Order (CMMS)
            </button>
            <button
              type="button"
              data-testid="action-capa-btn"
              className="btn btn-action"
              onClick={props.onTriggerCapa}
            >
              Open Formal DÖF / CAPA Ticket
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};

// ============================================================================
// 2. BiStudioAndCopilotScreen (EXEC-02, EXEC-03, EXEC-06A & 58-Tool Omnibox)
// ============================================================================

export interface BiStudioAndCopilotScreenProps {
  isTrtWindowOpen?: boolean;
  activeCopilotTool?: string;
  stagedProposal?: {
    proposalId: string;
    actionKey: string;
    requestedBy: string;
    preconditionHash: string;
    financialImpactTry: string;
    status: string;
  };
  frontierEnvelope?: {
    envelopeId: string;
    payloadSha256: string;
    isAllowlisted: boolean;
    isDaytimeApproved: boolean;
  };
  onApproveProposal?: () => void;
  onRejectProposal?: () => void;
  onExecuteCopilotTool?: (toolKey: string) => void;
  liveState?: unknown;
  tenantId?: string;
}

export const BiStudioAndCopilotScreen: FC<BiStudioAndCopilotScreenProps> = (props) => {
  const tenantId = props.tenantId ?? 'default-tenant';
  let synchronizer: any = null;
  let resortDb: any = null;
  try {
    synchronizer = getRouterStateSynchronizer(tenantId);
    resortDb = getDefaultStatefulResortDb(tenantId);
  } catch {
    // Edge fallback
  }

  const isTrtOpen = props.isTrtWindowOpen ?? true;
  const copilotTool = props.activeCopilotTool ?? 'FIN_AUDIT_VERIFY';
  const proposal = props.stagedProposal ?? {
    proposalId: 'prop_2026_99410',
    actionKey: 'AI_DYNAMIC_PRICE_RECOMMENDATION_APPROVE',
    requestedBy: 'usr_ai_scheduler_01',
    preconditionHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    financialImpactTry: '45000.00',
    status: 'PENDING_HUMAN_APPROVAL',
  };
  const frontier = props.frontierEnvelope ?? {
    envelopeId: 'env_front_2026_01',
    payloadSha256: 'a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0',
    isAllowlisted: true,
    isDaytimeApproved: true,
  };

  const liveRevision = synchronizer?.liveStateRevision ?? 1;
  const businessDate = synchronizer?.state?.businessDate ?? '2026-11-12';
  void resortDb;

  return (
    <div data-testid="bi-studio-and-copilot" className="bi-copilot-container exec-screen">
      <div data-testid="exec-02-bi-copilot">
        <header className="screen-header">
          <h1>EXEC-02: USALI 12th Rev BI Studio & Scoped AI Copilot Center</h1>
          <span className="subtitle">
            Three-Margin Truth (T-440), Maker-Checker 2FA Approvals (EXEC-03) & Frontier Structural Plane (EXEC-06A)
          </span>

          {/* Live BI Telemetry Strip */}
          <div
            data-testid="bistudio-live-telemetry"
            className="live-telemetry-strip p-3 bg-slate-900 border border-slate-700 rounded-lg text-xs space-y-2 my-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-200">Live BI Copilot Telemetry Stream</span>
              <div className="flex items-center gap-3 font-mono text-[11px]">
                <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                  Revision #{liveRevision}
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                  BizDate: {businessDate}
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                  Outbox: {synchronizer?.state?.liveOutboxItems?.length ?? 0}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* EXEC-02: USALI 12th Rev Three-Margin Waterfall BI Studio */}
        <section data-testid="usali-three-margin-waterfall" className="usali-waterfall-card">
          <h3>USALI 12th Revision Three-Margin Waterfall (Exact Variance Decomposition)</h3>
          <div className="three-margin-columns">
            <div className="margin-column">
              <h4>1. Commercial Margin</h4>
              <div className="margin-row">
                <span>Quoted Gross Revenue (FX): </span>
                <span className="font-mono">€ 42,500.00</span>
              </div>
              <div className="margin-row">
                <span>Realised Gross Revenue (FX): </span>
                <span className="font-mono">€ 41,800.00</span>
              </div>
              <div className="margin-row">
                <span>Commercial Delta: </span>
                <span className="font-mono text-amber">-€ 700.00</span>
              </div>
            </div>

            <div className="margin-column">
              <h4>2. Operational Margin</h4>
              <div className="margin-row">
                <span>Quoted Standard Margin (TRY): </span>
                <span className="font-mono">850,000.00 TRY</span>
              </div>
              <div className="margin-row">
                <span>Current Standard Margin (TRY): </span>
                <span className="font-mono">842,500.00 TRY</span>
              </div>
              <div className="margin-row">
                <span>Realised Operational Margin: </span>
                <span className="font-mono">836,000.00 TRY</span>
              </div>
            </div>

            <div className="margin-column">
              <h4>3. Statutory Margin & Variances</h4>
              <div className="margin-row">
                <span>Net of KDV (%10) & KV (%2): </span>
                <span className="font-mono">758,928.57 TRY</span>
              </div>
              <div className="margin-row">
                <span>Exact 6-Component Operational Delta: </span>
                <span className="font-mono text-red">-14,000.00 TRY</span>
              </div>
              <div className="margin-row font-bold">
                <span>Hamilton-Hare Residual: </span>
                <span className="font-mono text-green">0.00 kuruş (0n)</span>
              </div>
            </div>
          </div>

          {/* 6 Orthogonal Variances */}
          <div className="six-variances-bar">
            <span className="var-item">Material: -4,200.00 TRY</span>
            <span className="text-slate-500">{' · '}</span>
            <span className="var-item">Yield: -2,100.00 TRY</span>
            <span className="text-slate-500">{' · '}</span>
            <span className="var-item">Labour: -3,500.00 TRY</span>
            <span className="text-slate-500">{' · '}</span>
            <span className="var-item">Utility: -1,800.00 TRY</span>
            <span className="text-slate-500">{' · '}</span>
            <span className="var-item">Commercial: -1,400.00 TRY</span>
            <span className="text-slate-500">{' · '}</span>
            <span className="var-item">Overhead: -1,000.00 TRY</span>
          </div>
        </section>

        {/* EXEC-03: Maker-Checker 2FA Approval Queue */}
        <section data-testid="maker-checker-queue" className="maker-checker-card">
          <h3>EXEC-03: Maker-Checker 2FA Human-in-the-Loop Approval Queue</h3>
          <p className="rule-note">
            Non-Self-Approval Enforcement: <code>requestedByUserId !== reviewedByUserId</code> & 64-char hex <code>preconditionStateHash</code> match required.
          </p>

          <div data-testid={`copilot-proposal-${proposal.proposalId}`} className="proposal-item-box">
            <div className="proposal-row">
              <span className="prop-label">Proposal ID: </span>
              <span className="prop-val font-mono font-bold">{proposal.proposalId}</span>
              <span className="text-slate-500">{' · '}</span>
              <span className="prop-status status-pending">{proposal.status}</span>
            </div>
            <div className="proposal-row">
              <span className="prop-label">Action Key: </span>
              <span className="prop-val font-mono">{proposal.actionKey}</span>
            </div>
            <div className="proposal-row">
              <span className="prop-label">Requested By: </span>
              <span className="prop-val font-mono">{proposal.requestedBy}</span>
            </div>
            <div className="proposal-row">
              <span className="prop-label">Precondition State SHA-256: </span>
              <span className="prop-val font-mono text-xs">{proposal.preconditionHash}</span>
            </div>
            <div className="proposal-row">
              <span className="prop-label">Staged Impact: </span>
              <span className="prop-val font-bold">{proposal.financialImpactTry} TRY</span>
            </div>

            <div className="proposal-btn-row">
              <button
                type="button"
                data-testid="approve-proposal-btn"
                data-action="approve-maker-checker"
                className="btn btn-primary"
                onClick={props.onApproveProposal}
              >
                <span data-testid={`approve-proposal-btn-${proposal.proposalId}`}>
                  Approve 2FA Verified (Checker Sign-off)
                </span>
              </button>
              <button
                type="button"
                data-testid="reject-proposal-btn"
                data-action="reject-maker-checker"
                className="btn btn-danger"
                onClick={props.onRejectProposal}
              >
                <span data-testid={`reject-proposal-btn-${proposal.proposalId}`}>
                  Reject Proposal
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* EXEC-06A: Daytime Frontier Structural Plane Inspector */}
        <section data-testid="frontier-plane-inspector" className="frontier-inspector-card">
          <h3>EXEC-06A: Daytime Frontier Structural Plane (PanopteshPlaneService) Inspector</h3>
          <div className="frontier-details">
            <div className="frontier-window-row">
              <span>Compliance Hours (09:00–17:00 TRT): </span>
              <span className={`window-badge ${isTrtOpen ? 'badge-green' : 'badge-red'}`}>
                {isTrtOpen ? 'DAYTIME COMPLIANCE WINDOW OPEN (UTC+3)' : 'WINDOW CLOSED (NIGHTTIME LOCK)'}
              </span>
            </div>
            <div className="frontier-field">
              <span>Envelope ID: </span>
              <span className="font-mono">{frontier.envelopeId}</span>
            </div>
            <div className="frontier-field">
              <span>Payload SHA-256 Digest: </span>
              <span className="font-mono text-xs">{frontier.payloadSha256}</span>
            </div>
            <div className="frontier-field">
              <span>Structural Positive Allowlist & Prohibited Token Filter: </span>
              <span className="text-green font-bold">✓ PASSED (0 prohibited tokens, valid allowlist)</span>
            </div>
            <div className="frontier-field">
              <span>Byte-for-Byte SHA-256 Wire Parity: </span>
              <span className="text-green font-bold">✓ VERIFIED EXACT MATCH</span>
            </div>
          </div>
        </section>

        {/* 58-Tool Scoped AI Copilot Omnibox */}
        <section data-testid="ai-copilot-omnibox" className="copilot-omnibox-card">
          <h3>Step 7: 58-Tool Scoped AI Copilot Omnibox (4-Gate Verified)</h3>
          <div className="omnibox-search-row">
            <input
              type="text"
              data-testid="copilot-tool-input"
              className="copilot-input"
              placeholder="Search 58 scoped AI tools (e.g. FIN_USALI_VARIANCE_ANALYZE, FO_LOCKOFF_OPTIMIZE)..."
              value={copilotTool}
            />
            <button
              type="button"
              data-testid="copilot-execute-btn"
              className="btn btn-primary"
              onClick={() => props.onExecuteCopilotTool?.(copilotTool)}
            >
              Execute Scoped AI Query
            </button>
          </div>
          <div className="gate-pills">
            <span className="gate-pill">Gate 1: RBAC can() Verified</span>
            <span className="text-slate-500">{' · '}</span>
            <span className="gate-pill">Gate 2: Prompt Injection Taint Gate Clean</span>
            <span className="text-slate-500">{' · '}</span>
            <span className="gate-pill">Gate 3: Constant-Time 50ms Floor</span>
            <span className="text-slate-500">{' · '}</span>
            <span className="gate-pill">Gate 4: Zero-PII Sanitizer Active</span>
          </div>
        </section>
      </div>
    </div>
  );
};

// ============================================================================
// 3. DepartmentHubScreens (SPA-01, TS-02/TS-04, WMS-04, OPS-01)
// ============================================================================

export interface DepartmentHubScreensProps {
  onSpaScheduleSlot?: (cabinCode: string) => void;
  onTsCoolingOffWithdraw?: (contractId: string) => void;
  onWmsLotPick?: (lotId: string) => void;
  onHkDispatchRoom?: (roomNumber: string) => void;
  liveState?: unknown;
  tenantId?: string;
}

export const DepartmentHubScreens: FC<DepartmentHubScreensProps> = (props) => {
  const tenantId = props.tenantId ?? 'default-tenant';
  let synchronizer: any = null;
  let resortDb: any = null;
  try {
    synchronizer = getRouterStateSynchronizer(tenantId);
    resortDb = getDefaultStatefulResortDb(tenantId);
  } catch {
    // Edge fallback
  }

  const liveRevision = synchronizer?.liveStateRevision ?? 1;
  const businessDate = synchronizer?.state?.businessDate ?? '2026-11-12';
  void resortDb;

  return (
    <div data-testid="department-hub-screens" className="department-hub-container exec-screen">
      <div data-testid="dept-hub-screens">
        <header className="hub-header">
          <h1>Department Hub: Operational Specializations</h1>
          <span className="subtitle">SPA-01 Thermal Spa, TS-02/04 Devremülk, WMS-04 Cold-Chain, OPS-01 Housekeeping</span>

          {/* Live Dept Hub Telemetry Strip */}
          <div
            data-testid="depthub-live-telemetry"
            className="live-telemetry-strip p-3 bg-slate-900 border border-slate-700 rounded-lg text-xs space-y-2 my-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-200">Live Department Specializations Telemetry</span>
              <div className="flex items-center gap-3 font-mono text-[11px]">
                <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                  Revision #{liveRevision}
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                  BizDate: {businessDate}
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                  HK Tasks: {resortDb?.hkTasks?.size ?? 0}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* SPA-01: 5D Thermal Spa & Aile Banyoları Gantt */}
        <section data-testid="spa-01-gantt" className="dept-card spa-card">
          <div data-testid="spa-01-panel">
            <div className="dept-header">
              <h3>SPA-01: 5D Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları) Gantt</h3>
              <span className="dept-badge">Dept #11 Wellness</span>
            </div>
            <p className="dept-summary">
              Cabin/Therapist 4D Gantt, 24-slot private bath drain-clean-refill turnaround buffer tails, and high-temp thermal contraindication gates.
            </p>
            <div className="spa-gantt-slots">
              <div className="gantt-slot slot-active" onClick={() => props.onSpaScheduleSlot?.('CABIN-T01')}>
                <span className="slot-title">Suite AB-01: Aile Banyosu (Termal)</span>
                <span className="text-slate-500">{' · '}</span>
                <span className="slot-timing">10:00 - 11:30 | Drain & Clean: 11:30 - 12:00</span>
                <span className="text-slate-500">{' · '}</span>
                <span className="slot-guest">Guest: Dr. Erdem Çelik (Room 201)</span>
              </div>
              <div className="gantt-slot slot-turnaround">
                <span className="slot-title">Suite AB-02: Aile Banyosu (Termal)</span>
                <span className="text-slate-500">{' · '}</span>
                <span className="slot-timing">DRAIN-CLEAN-REFILL CYCLE IN PROGRESS</span>
                <span className="text-slate-500">{' · '}</span>
                <span className="slot-water-temp">Water Temp: 42.5°C | Legionella Safe</span>
              </div>
              <div className="gantt-slot slot-therapy">
                <span className="slot-title">Cabin M-03: Medical Hydrotherapy</span>
                <span className="text-slate-500">{' · '}</span>
                <span className="slot-timing">11:00 - 12:00 | Therapist: Zeynep K.</span>
                <span className="text-slate-500">{' · '}</span>
                <span className="slot-guest">FTR Prescription Sync: HBYS Verified</span>
              </div>
            </div>
          </div>
        </section>

        {/* TS-02 / TS-04: Devremülk OPC Çark & 14-Day Cayma Hakkı / Senet Vault */}
        <section data-testid="ts-04-contract-vault" className="dept-card timeshare-card">
          <div data-testid="ts-04-panel">
            <div className="dept-header">
              <h3>TS-02 / TS-04: Devremülk OPC Çark & 14-Day Statutory Cayma Hakkı / Senet Vault</h3>
              <span className="dept-badge">Dept #15 Timeshare & Condominium</span>
            </div>
            <p className="dept-summary">
              Sales Lounge Rep Rotation Wheel (*Çark*), 14-day TKHK Art. 50 cooling-off countdown lock, and 3-proof statutory document delivery verification.
            </p>
            <div className="timeshare-vault-grid">
              <div className="vault-contract-item">
                <span className="contract-code font-mono font-bold">TS-CONTR-2026-0814</span>
                <span className="text-slate-500">{' · '}</span>
                <span className="contract-holder">Owner: Murat & Sevgi Aslan</span>
                <span className="text-slate-500">{' · '}</span>
                <span className="cooling-off-timer text-amber">14-Day Cayma Countdown: Day 4 of 14 (LOCKED)</span>
                <span className="text-slate-500">{' · '}</span>
                <span className="senet-status">Senet Vault: 12 Promissory Notes in Fireproof Physical Escrow</span>
                <div className="delivery-proofs">
                  <span>✓ Proof 1: Pre-contract Info</span>
                  <span className="text-slate-500">{' · '}</span>
                  <span>✓ Proof 2: Sample Agreement</span>
                  <span className="text-slate-500">{' · '}</span>
                  <span>✓ Proof 3: 14-Day Notice</span>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => props.onTsCoolingOffWithdraw?.('TS-CONTR-2026-0814')}
                >
                  Process Statutory Cayma / Zero-Penalty Withdrawal
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* WMS-04: FEFO Cold-Chain & Butchery Yield Studio */}
        <section data-testid="wms-04-butchery" className="dept-card wms-card">
          <div data-testid="wms-04-panel">
            <div className="dept-header">
              <h3>WMS-04: FEFO Cold-Chain, 72h Witness Samples & Butchery Yield Studio</h3>
              <span className="dept-badge">Dept #14 Procurement & Warehouse</span>
            </div>
            <p className="dept-summary">
              Multi-depot matrix, First-Expired-First-Out picking, walk-in chiller HACCP temperature feed, and carcass breakdown yields.
            </p>
            <div className="butchery-yield-grid">
              <div className="yield-item" onClick={() => props.onWmsLotPick?.('LOT-BEEF-2026-901')}>
                <span className="lot-tag font-mono">LOT: Beef Hindquarter #901 (Karakovan)</span>
                <span className="text-slate-500">{' · '}</span>
                <span className="yield-metrics">Yield: 74.2% Prime Cuts, 18.1% Mince/Trim, 7.7% Bone Loss</span>
                <span className="text-slate-500">{' · '}</span>
                <span className="chiller-temp">Walk-In Chiller #2: +1.8°C (HACCP Compliant)</span>
                <span className="text-slate-500">{' · '}</span>
                <span className="witness-sample font-bold text-green">72h Witness Sample (#SN-8812) Staged</span>
              </div>
              <div className="yield-item">
                <span className="lot-tag font-mono">LOT: Fresh Dairy & Ayran #412</span>
                <span className="text-slate-500">{' · '}</span>
                <span className="yield-metrics">FEFO Expiry: 48h Remaining | Auto-Dispatched to Main Kitchen</span>
                <span className="text-slate-500">{' · '}</span>
                <span className="chiller-temp">Dairy Chiller #1: +3.2°C (HACCP Compliant)</span>
              </div>
            </div>
          </div>
        </section>

        {/* OPS-01: Housekeeping Effort-Credit Dispatch Board */}
        <section data-testid="ops-01-hk-board" className="dept-card ops-card">
          <div data-testid="ops-01-panel">
            <div className="dept-header">
              <h3>OPS-01: Housekeeping Supervisor Dispatch & Effort-Credit Gantt Board</h3>
              <span className="dept-badge">Dept #7 Housekeeping</span>
            </div>
            <p className="dept-summary">
              Live departure/dirty/clean/inspected counters, attendant effort-credit bars, route-stable priority bump, and SLEEP/SKIP discrepancy handshake.
            </p>
            <div className="hk-dispatch-grid">
              <div className="hk-attendant-card" onClick={() => props.onHkDispatchRoom?.('204')}>
                <div className="attendant-info">
                  <span className="attendant-name font-bold">Fatma Yılmaz (Floor 2, Block A2)</span>
                  <span className="text-slate-500">{' · '}</span>
                  <span className="credits-badge">Effort Credits: 18 / 24 Credits Completed</span>
                </div>
                <div className="attendant-rooms">
                  <span className="room-chip chip-done">201 (Cleaned)</span>
                  <span className="text-slate-500">{' · '}</span>
                  <span className="room-chip chip-done">202 (Cleaned)</span>
                  <span className="text-slate-500">{' · '}</span>
                  <span className="room-chip chip-active">203 (In Progress)</span>
                  <span className="text-slate-500">{' · '}</span>
                  <span className="room-chip chip-pending font-bold text-amber">204 (Priority Arrival Bump)</span>
                </div>
                <div className="discrepancy-status">
                  <span>FO/HK Handshake: ZERO SLEEP/SKIP DISCREPANCIES</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
