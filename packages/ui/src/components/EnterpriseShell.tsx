/**
 * @panoptesh/ui — EnterpriseShell Component Suite
 *
 * Implements high-density hospitality UI surfaces for Panoptesh ERP:
 * - OmniboxModal: Cmd/Ctrl+K Instant Command Jumper across 192 screens, 32 reports, 58 tools with can() RBAC.
 * - WanPartitionAmberBanner: Persistent Edge Lease telemetry banner during campus WAN degradation/partitions.
 * - EightStepWaterfallCard: Reusable 8-step Turkish Hospitality Tax & Accommodation Waterfall breakdown card.
 * - UniversalScreenWorkspace: Universal TSX renderer for all 192 screens (158 workspaces + 34 drawers) and 32 reports.
 */

import { h, Fragment, type VNode, type FC, type VNodeChild } from '@panoptesh/ui';
import {
  SCREEN_CATALOGUE,
  REPORT_CATALOGUE,
  type ScreenDefinition,
  type ReportFamilyDefinition,
} from '@panoptesh/contracts';
import {
  can,
  Money,
  Decimal,
  computeEightStepHospitalityWaterfall,
  type ActorContext,
  type HospitalityWaterfallResult,
  type HospitalityWaterfallInput,
} from '@panoptesh/kernel';
import {
  OmniboxCommandJumper,
  type OmniboxSearchResult,
  type WanBannerAlertTone,
} from '../index.js';

// Ensure JSX Fragment and VNode types are actively utilized
void Fragment;
export type EnterpriseShellNode = VNode;

// ============================================================================
// 1. OmniboxModal (Cmd/Ctrl+K Instant Command Jumper)
// ============================================================================

export interface OmniboxModalProps {
  readonly isOpen?: boolean;
  readonly actor: ActorContext;
  readonly query?: string;
  readonly onQueryChange?: (q: string) => void;
  readonly onSelect?: (result: OmniboxSearchResult) => void;
  readonly onClose?: () => void;
  readonly jumper?: OmniboxCommandJumper;
  readonly results?: readonly OmniboxSearchResult[];
}

export const OmniboxModal: FC<OmniboxModalProps> = ({
  isOpen = true,
  actor,
  query = '',
  onQueryChange,
  onSelect,
  onClose,
  jumper,
  results: precomputedResults,
}) => {
  if (!isOpen) {
    return null;
  }

  const activeJumper = jumper ?? new OmniboxCommandJumper();
  const searchResults: readonly OmniboxSearchResult[] =
    precomputedResults ?? (query.trim() ? activeJumper.search(actor, query) : []);

  return (
    <div data-testid="omnibox-modal" class="omnibox-modal-overlay">
      <div class="omnibox-modal-dialog">
        <div class="omnibox-header">
          <span data-testid="omnibox-hint" class="omnibox-hint-badge">
            Cmd/Ctrl + K Instant Command Jumper
          </span>
          <button
            type="button"
            data-testid="omnibox-close-btn"
            class="omnibox-close-btn"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div class="omnibox-input-wrapper">
          <input
            type="text"
            data-testid="omnibox-input"
            class="omnibox-search-input"
            value={query}
            placeholder="Type a screen, report, tool, #room, or PNR..."
            autoFocus={true}
            onInput={(e: unknown) => {
              const target = e as { target?: { value?: string } };
              if (target?.target?.value !== undefined && onQueryChange) {
                onQueryChange(target.target.value);
              }
            }}
          />
        </div>

        <div data-testid="omnibox-results-list" class="omnibox-results-container">
          {searchResults.length === 0 && query.trim().length > 0 ? (
            <div data-testid="omnibox-empty" class="omnibox-empty-state">
              No accessible commands or screens matching "{query}"
            </div>
          ) : (
            searchResults.map((item) => (
              <div
                key={item.id}
                data-testid={`omnibox-item-${item.id}`}
                class={`omnibox-item omnibox-item-${item.type.toLowerCase()}`}
                onClick={() => onSelect?.(item)}
              >
                <div class="omnibox-item-badge-col">
                  <span
                    data-testid={`badge-${item.type}`}
                    class={`badge badge-${item.type.toLowerCase()}`}
                  >
                    {item.type}
                  </span>
                </div>
                <div class="omnibox-item-content">
                  <div class="omnibox-item-line1">
                    <span data-testid="omnibox-item-code" class="item-code">
                      {item.code}
                    </span>
                    <span data-testid="omnibox-item-title" class="item-title">
                      {item.title}
                    </span>
                  </div>
                  <div class="omnibox-item-line2">
                    <span data-testid="omnibox-item-category" class="item-category">
                      {item.category}
                    </span>
                    <span data-testid="omnibox-item-target" class="item-target">
                      {item.targetUrl}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. WanPartitionAmberBanner (Edge Lease Offline Telemetry)
// ============================================================================

export interface WanPartitionAmberBannerProps {
  readonly isPartitioned: boolean;
  readonly partitionDurationMinutes?: number;
  readonly edgeAutonomousLeaseRemainingMinutes?: number;
  readonly pendingOutboxTxCount?: number;
  readonly bannerTone?: WanBannerAlertTone;
  readonly onForceSync?: () => void;
}

export const WanPartitionAmberBanner: FC<WanPartitionAmberBannerProps> = ({
  isPartitioned,
  partitionDurationMinutes = 0,
  edgeAutonomousLeaseRemainingMinutes = 720,
  pendingOutboxTxCount = 0,
  bannerTone,
  onForceSync,
}) => {
  let effectiveTone: WanBannerAlertTone = bannerTone ?? 'NORMAL';
  if (isPartitioned && (!bannerTone || bannerTone === 'NORMAL')) {
    effectiveTone =
      edgeAutonomousLeaseRemainingMinutes < 60
        ? 'CRITICAL_LEASE_EXPIRING'
        : 'AMBER_PARTITION_ACTIVE';
  }

  const toneClass =
    effectiveTone === 'CRITICAL_LEASE_EXPIRING'
      ? 'wan-banner-critical'
      : isPartitioned
        ? 'wan-banner-amber'
        : 'wan-banner-online';

  return (
    <div
      data-testid="wan-partition-banner"
      class={`wan-partition-banner ${toneClass}`}
      data-partitioned={String(isPartitioned)}
      data-tone={effectiveTone}
    >
      <div class="wan-banner-content">
        <span
          data-testid="wan-status-badge"
          class={`badge ${isPartitioned ? 'badge-amber' : 'badge-green'}`}
        >
          {isPartitioned ? 'WAN PARTITION ACTIVE (CAMPUS EDGE LEASE)' : 'WAN ONLINE (SYNCHRONIZED)'}
        </span>

        <span data-testid="edge-lease-telemetry" class="telemetry-pill tabular-nums">
          Lease: {edgeAutonomousLeaseRemainingMinutes} min remaining
        </span>

        <span data-testid="partition-duration" class="telemetry-pill tabular-nums">
          Partition Duration: {partitionDurationMinutes} min
        </span>

        <span data-testid="pending-outbox-count" class="telemetry-pill tabular-nums">
          Pending Outbox: {pendingOutboxTxCount} tx queued
        </span>

        <span data-testid="banner-tone-pill" class="telemetry-pill">
          {effectiveTone}
        </span>

        {isPartitioned && onForceSync && (
          <button
            type="button"
            data-testid="force-sync-btn"
            class="force-sync-btn"
            onClick={onForceSync}
          >
            Force WAN Sync
          </button>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 3. EightStepWaterfallCard (Turkish Hospitality Tax Breakdown)
// ============================================================================

export interface EightStepWaterfallCardProps {
  readonly waterfall?: HospitalityWaterfallResult;
  readonly input?: HospitalityWaterfallInput;
  readonly title?: string;
}

export const EightStepWaterfallCard: FC<EightStepWaterfallCardProps> = ({
  waterfall: explicitWaterfall,
  input,
  title = '8-Step Turkish Hospitality Tax Waterfall',
}) => {
  const waterfallResult: HospitalityWaterfallResult =
    explicitWaterfall ??
    computeEightStepHospitalityWaterfall(
      input ?? {
        baseContractRate: Money.from('0.00', 'TRY'),
        earlyBirdDiscountPercent: new Decimal('0.00'),
        campaignDiscountPercent: new Decimal('0.00'),
        stayDate: new Date().toISOString().slice(0, 10),
        kdvRate: new Decimal('0.10'),
      },
    );

  const kvRateDisplay = `${waterfallResult.step6KvRate.times(new Decimal('100')).toString()}%`;
  const kdvRateDisplay = `${waterfallResult.step7KdvRate.times(new Decimal('100')).toString()}%`;

  return (
    <div data-testid="eight-step-waterfall-card" class="waterfall-card">
      <div class="waterfall-card-header">
        <h3 class="waterfall-title">{title}</h3>
        <span class="waterfall-currency-badge">
          {waterfallResult.step8GrossFolioTotal.currency}
        </span>
      </div>

      <div class="waterfall-steps-list">
        {/* Step 1: Base Contract Rate */}
        <div data-testid="waterfall-step-1" class="waterfall-row step-1">
          <span class="step-num tabular-nums">Step 1</span>
          <span class="step-label">Base Contract Rate</span>
          <span class="step-value tabular-nums">{waterfallResult.step1BaseRate.format()}</span>
        </div>

        {/* Step 2: Early-Bird Discount */}
        <div data-testid="waterfall-step-2" class="waterfall-row step-2">
          <span class="step-num tabular-nums">Step 2</span>
          <span class="step-label">Early-Bird Discount</span>
          <span class="step-value discount tabular-nums">
            -{waterfallResult.step2EarlyBirdDiscount.format()}
          </span>
        </div>

        {/* Step 3: Campaign / Sequential Discount */}
        <div data-testid="waterfall-step-3" class="waterfall-row step-3">
          <span class="step-num tabular-nums">Step 3</span>
          <span class="step-label">Campaign / Sequential Discount</span>
          <span class="step-value discount tabular-nums">
            -{waterfallResult.step3CampaignDiscount.format()}
          </span>
        </div>

        {/* Step 4: Child Tier Supplements */}
        <div data-testid="waterfall-step-4" class="waterfall-row step-4">
          <span class="step-num tabular-nums">Step 4</span>
          <span class="step-label">Completed-Month Child Supplements</span>
          <span class="step-value tabular-nums">
            +{waterfallResult.step4ChildSupplementsTotal.format()}
          </span>
        </div>

        {/* Step 5: Net Accommodation Matrah */}
        <div data-testid="waterfall-step-5" class="waterfall-row step-5 matrah">
          <span class="step-num tabular-nums">Step 5</span>
          <span class="step-label">Net Accommodation Base (Matrah)</span>
          <span class="step-value bold tabular-nums">
            {waterfallResult.step5NetAccommodationBase.format()}
          </span>
        </div>

        {/* Step 6: Konaklama Vergisi */}
        <div data-testid="waterfall-step-6" class="waterfall-row step-6 tax">
          <span class="step-num tabular-nums">Step 6</span>
          <span class="step-label">
            Konaklama Vergisi (KV Law 7194) ({kvRateDisplay})
          </span>
          <span class="step-value tabular-nums">
            +{waterfallResult.step6KonaklamaVergisi.format()}
          </span>
        </div>

        {/* Step 7: Statutory KDV */}
        <div data-testid="waterfall-step-7" class="waterfall-row step-7 tax">
          <span class="step-num tabular-nums">Step 7</span>
          <span class="step-label">Statutory KDV ({kdvRateDisplay})</span>
          <span class="step-value tabular-nums">+{waterfallResult.step7Kdv.format()}</span>
        </div>

        {/* Step 8: Gross Folio Total */}
        <div data-testid="waterfall-step-8" class="waterfall-row step-8 gross-total">
          <span class="step-num tabular-nums">Step 8</span>
          <span class="step-label">Gross Folio Total</span>
          <span class="step-value grand-total tabular-nums">
            {waterfallResult.step8GrossFolioTotal.format()}
          </span>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 4. UniversalScreenWorkspace (All 192 Screens & 32 Reports RBAC Renderer)
// ============================================================================

export interface ScreenToolbarAction {
  readonly label: string;
  readonly actionKey?: string;
  readonly onClick?: () => void;
}

export interface UniversalScreenWorkspaceProps {
  readonly screenId?: string;
  readonly reportCode?: string;
  readonly actor: ActorContext;
  readonly requiredAction?: string;
  readonly syncClass?: string;
  readonly children?: VNodeChild;
  readonly actions?: readonly ScreenToolbarAction[];
}

export const UniversalScreenWorkspace: FC<UniversalScreenWorkspaceProps> = ({
  screenId,
  reportCode,
  actor,
  requiredAction,
  syncClass,
  children,
  actions,
}) => {
  const targetId = (screenId ?? reportCode ?? '').trim();
  const normalizedUpper = targetId.toUpperCase();

  // 1. Locate Screen or Report definition
  const screenDef: ScreenDefinition | undefined = SCREEN_CATALOGUE.find(
    (s) => s.code.toUpperCase() === normalizedUpper,
  );

  const reportDef: ReportFamilyDefinition | undefined = screenDef
    ? undefined
    : REPORT_CATALOGUE.find(
        (r) =>
          r.code.toUpperCase() === normalizedUpper ||
          r.familyId.toUpperCase() === normalizedUpper,
      );

  // 2. RBAC Policy Evaluation
  const actionToEvaluate = requiredAction ?? screenDef?.requiredPermissionKey;

  let isAuthorized = true;
  let denialReason = 'ALLOWED';

  // Gate A: Mandatory SGK & Active employment check
  if (!actor.isActive || !actor.sgkVerified) {
    isAuthorized = false;
    denialReason = !actor.isActive ? 'DENIED_INACTIVE_ACTOR' : 'DENIED_SGK_NOT_VERIFIED';
  } else if (actionToEvaluate) {
    const authResult = can(actor, actionToEvaluate);
    if (!authResult.allowed && !authResult.requiresMakerChecker) {
      isAuthorized = false;
      denialReason = authResult.reason;
    }
  }

  // 3. 403 Access Denied Boundary
  if (!isAuthorized) {
    return (
      <div
        data-testid={`universal-screen-${targetId}`}
        class="universal-screen-boundary access-denied-boundary"
        data-access-denied="true"
      >
        <div data-testid="access-denied-boundary" class="access-denied-card">
          <div class="access-denied-header">
            <span class="denied-icon">403</span>
            <h2 class="denied-title">403 Access Denied</h2>
          </div>
          <div class="access-denied-details">
            <p data-testid="access-denied-message" class="denied-message">
              Actor '{actor.id}' with role '{actor.roleCode}' lacks clearance for screen/action '{targetId}'.
            </p>
            <p data-testid="access-denied-reason" class="denied-reason">
              Denial Reason: {denialReason}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 4. Authorized Screen / Report Canonical Surface
  const isDrawer = screenDef?.type === 'DRAWER';
  const isReport = Boolean(reportDef);

  const codeDisplay = screenDef?.code ?? reportDef?.code ?? targetId;
  const titleDisplay = screenDef?.name ?? reportDef?.familyName ?? targetId;
  const deptNoDisplay = screenDef?.departmentNo ?? reportDef?.departmentNo ?? 1;
  const deptNameDisplay =
    screenDef?.departmentName ?? reportDef?.departmentName ?? 'Platform Management';
  const summaryDisplay =
    screenDef?.operationalSummary ?? reportDef?.description ?? 'Canonical Hospitality Surface';

  const effectiveSyncClass =
    syncClass ??
    (isReport
      ? 'CLASS_2_CLOUD_MASTER'
      : screenDef?.departmentNo === 5 || screenDef?.departmentNo === 3
        ? 'CLASS_1_EDGE_MASTER'
        : 'CLASS_1_EDGE_MASTER');

  return (
    <div
      data-testid={`universal-screen-${targetId}`}
      class={`universal-screen-workspace ${isDrawer ? 'screen-drawer' : 'screen-page'}`}
      data-screen-type={screenDef?.type ?? (isReport ? 'REPORT' : 'WORKSPACE')}
    >
      {/* Canonical Screen Header */}
      <header class="canonical-screen-header">
        <div class="header-main">
          <span data-testid="screen-code" class="screen-code-badge">
            {codeDisplay}
          </span>
          <h1 data-testid="screen-title" class="screen-title">
            {titleDisplay}
          </h1>
          <div
            data-testid="department-badge"
            class="department-badge"
            data-department-no={deptNoDisplay}
          >
            Dept {deptNoDisplay}: {deptNameDisplay}
          </div>
          <div
            data-testid="sync-class-badge"
            class={`sync-class-badge sync-${effectiveSyncClass.toLowerCase()}`}
          >
            {effectiveSyncClass}
          </div>
        </div>

        <p data-testid="screen-summary" class="screen-summary">
          {summaryDisplay}
        </p>
      </header>

      {/* Action Toolbar */}
      <nav data-testid="screen-action-toolbar" class="screen-action-toolbar">
        <div class="toolbar-actions-left">
          <button type="button" data-testid="action-refresh" class="btn btn-secondary">
            Refresh
          </button>
          <button type="button" data-testid="action-export" class="btn btn-secondary">
            Export
          </button>
          <button type="button" data-testid="action-audit-log" class="btn btn-secondary">
            Audit Log
          </button>
          {actions?.map((act, idx) => (
            <button
              key={`act-${idx}`}
              type="button"
              data-testid={`action-custom-${idx}`}
              class="btn btn-primary"
              onClick={act.onClick}
            >
              {act.label}
            </button>
          ))}
        </div>
      </nav>

      {/* Workspace Body */}
      <main data-testid="screen-workspace-body" class="screen-workspace-body">
        {children ?? (
          <div class="default-screen-content">
            {screenDef && (
              <div class="screen-meta-grid">
                <div class="meta-item">
                  <span class="meta-label">Target Roles:</span>
                  <span class="meta-val">{screenDef.targetRoles}</span>
                </div>
                <div class="meta-item">
                  <span class="meta-label">Form Factor:</span>
                  <span class="meta-val">{screenDef.formFactor}</span>
                </div>
                <div class="meta-item">
                  <span class="meta-label">Benchmark:</span>
                  <span class="meta-val">{screenDef.competitorBenchmark}</span>
                </div>
              </div>
            )}
            {reportDef && (
              <div class="report-meta-grid">
                <div class="meta-item">
                  <span class="meta-label">Views ({reportDef.viewCount}):</span>
                  <ul class="views-list">
                    {reportDef.views.map((v, i) => (
                      <li key={`view-${i}`}>{v}</li>
                    ))}
                  </ul>
                </div>
                <div class="meta-item">
                  <span class="meta-label">Source Tables:</span>
                  <span class="meta-val">{reportDef.sourceTables.join(', ')}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
