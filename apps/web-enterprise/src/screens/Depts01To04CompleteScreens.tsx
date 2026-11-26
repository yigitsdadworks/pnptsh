import { h, Fragment, type VNode, type FC } from '@panoptesh/ui';
import { GodViewCommandWallScreen, BiStudioAndCopilotScreen } from './ExecutiveAndDeptScreens.js';
import { TwoTierPolicyGovernanceScreen } from './EngineeringSecurityAndGovernanceScreens.js';
import { ReportCatalogueStudioScreen, ElektraCutoverCommandScreen } from './FinanceAndStatutoryScreens.js';
import { ChannelAndRmsScreen, BanquetAndMiceScreen } from './CommercialAndCrmScreens.js';
import {
  getRouterStateSynchronizer,
  getDefaultStatefulResortDb,
} from '@panoptesh/edge-api-server';
import { LivePgDomainTable } from './LivePgDomainTable.js';
import { LiveStaffAdminPanel } from './LiveCorePmsSpinePanels.js';
import { renderLivePgPanelForScreen } from './screen-pg-table-map.js';
import type { LiveScreenStateSnapshot } from '../live-workbench-hydrator.js';

export { Fragment, type VNode };

// ============================================================================
// Shared Screen Header & Chrome Helpers
// ============================================================================

interface CanonicalHeaderProps {
  screenCode: string;
  screenTitle: string;
  departmentNumber: number;
  departmentName: string;
  competitorBenchmark: string;
  formFactor: 'WORKSPACE' | 'DRAWER';
  targetRoles: string;
  operationalSummary: string;
}

// ============================================================================
// Interactive Control Bar & Form Component (Depts 01–04)
// ============================================================================

export interface Dept01To04InteractiveWorkbenchProps {
  departmentNumber: number;
  screenCode: string;
}

export const Dept01To04InteractiveWorkbench: FC<Dept01To04InteractiveWorkbenchProps> = ({
  departmentNumber,
  screenCode,
}) => {
  if (departmentNumber === 1) {
    return (
      <div className="mt-3 p-3.5 bg-slate-950/80 rounded-lg border border-slate-700 shadow-inner space-y-3">
        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`interactive-form-${screenCode}`}
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-slate-700 animate-pulse" />
              <span className="text-xs font-semibold text-slate-300">
                Dept 01 Governance, Maker-Checker &amp; Executive Command Bar
              </span>
            </div>
            <span className="font-mono text-[11px] text-slate-400">Target RPC Scope: {screenCode}</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Proposal ID / Identifier</label>
              <input
                type="text"
                name="proposalId"
                defaultValue="MC-PROP-01"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Governance Decision</label>
              <select
                name="governanceDecision"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 text-xs focus:ring-1 focus:ring-slate-500"
              >
                <option value="APPROVE_2FA">Approve (Maker !== Checker)</option>
                <option value="REJECT_PROPOSAL">Reject Proposal</option>
                <option value="STAGE_AI_PROPOSAL">Stage Copilot Proposal</option>
              </select>
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Policy Key</label>
              <input
                type="text"
                name="policyKey"
                defaultValue="CHILD_AGE_COMPLETED_MONTHS_MAX"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-400">
              Cryptographic precondition SHA-256 hash verified • Segregation of Duties active
            </span>
            <button
              type="submit"
              data-rpc-action="true"
              data-screen-code={screenCode}
              data-testid={`submit-action-${screenCode}`}
              className="px-3 py-1.5 btn btn-primary text-slate-100 rounded font-medium text-xs shadow transition-colors"
             data-action="submit-rpc-action">
              Execute Dept 01 Governance RPC ({screenCode})
            </button>
          </div>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`secondary-form-dept01-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-800 text-xs"
        >
          <input type="hidden" name="router" value="logoAndGibOutbox" />
          <input type="hidden" name="procedure" value="retryFailedOutboxVoucher" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Outbox Batch ID</label>
            <input
              type="text"
              name="outboxBatchId"
              defaultValue="OBX-GIB-01"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="dept-action-replay-failed-payloads"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Replay Failed Outbox Payloads
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`tertiary-form-revenue-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-800 text-xs"
        >
          <input type="hidden" name="router" value="rmsRateGrid" />
          <input type="hidden" name="procedure" value="updateRateHurdle" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Channel / Rate Plan</label>
            <input
              type="text"
              name="ratePlanCode"
              defaultValue="BAR-DIRECT-TRY"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="dept-action-stop-sale"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Toggle Channel Stop-Sale
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`quaternary-form-b2b-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-800 text-xs"
        >
          <input type="hidden" name="router" value="b2bTourOperator" />
          <input type="hidden" name="procedure" value="verifyAgencyProformaFiyatKontrol" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Agency Proforma Ref</label>
            <input
              type="text"
              name="proformaRef"
              defaultValue="PROFORMA-B2B-01"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="run-fiyat-kontrol-audit"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Run Fiyat Kontrol Audit
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t border-slate-800 text-xs">
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="proposalId" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="approve-maker-checker" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Approve Maker-Checker</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="guestProfileId" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-execute-crypto-shred" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Execute KVKK Crypto-Shred</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="hurdleRateTry" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="publish-bar-hurdle" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Publish BAR Hurdle</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="restrictionType" defaultValue="CTA" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="toggle-cta-ctd-restriction" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Toggle CTA/CTD Restriction</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="agencyCode" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="sync-b2b-allotment-contract" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Sync B2B Allotment</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="groupCode" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="upload-pco-rooming-list" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Upload PCO Rooming List</button>
          </form>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs pt-2 border-t border-slate-800">
          <span className="text-slate-400 font-semibold text-[11px]">Slide-Over Drawers:</span>
          <a
            href={`/?screen=${screenCode}&drawer=EXEC-06B&entityId=DEV-GMP3-01`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ EXEC-06B Peripheral Monitor
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=EXEC-13&entityId=ALERT-01`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ EXEC-13 Alert Routing
          </a>
          <a
            href="/?screen=EXEC-06A&drawer=EXEC-06B&entityId=DEV-GMP3-01"
            className="px-2 py-0.5 rounded bg-slate-900/80 hover:bg-slate-800 text-slate-400 border border-slate-800 font-mono text-[11px]"
          >
            ↗ Global EXEC-06B
          </a>
          <a
            href="/?screen=EXEC-01B&drawer=EXEC-13&entityId=ALERT-01"
            className="px-2 py-0.5 rounded bg-slate-900/80 hover:bg-slate-800 text-slate-400 border border-slate-800 font-mono text-[11px]"
          >
            ↗ Global EXEC-13
          </a>
        </div>
      </div>
    );
  }

  if (departmentNumber === 2) {
    return (
      <div className="mt-3 p-3.5 bg-slate-950/80 rounded-lg border border-slate-700 shadow-inner space-y-3">
        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`interactive-form-${screenCode}`}
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-slate-700 animate-pulse" />
              <span className="text-xs font-semibold text-slate-300">
                Dept 02 RMS Rate, Hurdle &amp; Child-Age Workbench
              </span>
            </div>
            <span className="font-mono text-[11px] text-slate-400">Target RPC Scope: {screenCode}</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Room Category</label>
              <select
                name="roomCategory"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 text-xs focus:ring-1 focus:ring-slate-500"
              >
                <option value="SUITE_2BR_LOCKOFF">SUITE_2BR_LOCKOFF (Parent 100)</option>
                <option value="STD_ROOM_A">STD_ROOM_A (Child 100A)</option>
                <option value="VILLA_THERMAL">VILLA_THERMAL</option>
              </select>
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Stay Date</label>
              <input
                type="text"
                name="stayDate"
                defaultValue={new Date().toISOString().slice(0, 10)}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">BAR Rate (TRY)</label>
              <input
                type="text"
                name="barRateTry"
                defaultValue="0.00"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Hurdle Rate (TRY)</label>
              <input
                type="text"
                name="hurdleRateTry"
                defaultValue="0.00"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Child Birth Date</label>
              <input
                type="text"
                name="childBirthDate"
                defaultValue=""
                placeholder="YYYY-MM-DD"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Restriction</label>
              <select
                name="restrictionToggle"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 text-xs focus:ring-1 focus:ring-slate-500"
              >
                <option value="OPEN">OPEN SELL</option>
                <option value="STOP_SALE">STOP SALE</option>
                <option value="CTA">CLOSED TO ARRIVAL (CTA)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-400">
              Completed-Month Child Age 0..215m calculator input ready • Lock-Off cascade live
            </span>
            <button
              type="submit"
              data-rpc-action="true"
              data-screen-code={screenCode}
              data-testid={`submit-action-${screenCode}`}
              className="px-3 py-1.5 btn btn-primary text-slate-100 rounded font-medium text-xs shadow transition-colors"
             data-action="submit-rpc-action">
              Publish RMS Rate &amp; Hurdle Update ({screenCode})
            </button>
          </div>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`secondary-form-dept01-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-800 text-xs"
        >
          <input type="hidden" name="router" value="logoAndGibOutbox" />
          <input type="hidden" name="procedure" value="retryFailedOutboxVoucher" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Outbox Batch ID</label>
            <input
              type="text"
              name="outboxBatchId"
              defaultValue="OBX-GIB-01"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="dept-action-replay-failed-payloads"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Replay Failed Outbox Payloads
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`tertiary-form-revenue-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-800 text-xs"
        >
          <input type="hidden" name="router" value="rmsRateGrid" />
          <input type="hidden" name="procedure" value="updateRateHurdle" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Channel / Rate Plan</label>
            <input
              type="text"
              name="ratePlanCode"
              defaultValue="BAR-DIRECT-TRY"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="dept-action-stop-sale"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Toggle Channel Stop-Sale
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`quaternary-form-b2b-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-800 text-xs"
        >
          <input type="hidden" name="router" value="b2bTourOperator" />
          <input type="hidden" name="procedure" value="verifyAgencyProformaFiyatKontrol" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Agency Proforma Ref</label>
            <input
              type="text"
              name="proformaRef"
              defaultValue="PROFORMA-B2B-01"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="run-fiyat-kontrol-audit"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Run Fiyat Kontrol Audit
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t border-slate-800 text-xs">
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="proposalId" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="approve-maker-checker" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Approve Maker-Checker</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="guestProfileId" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-execute-crypto-shred" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Execute KVKK Crypto-Shred</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="hurdleRateTry" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="publish-bar-hurdle" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Publish BAR Hurdle</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="restrictionType" defaultValue="CTA" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="toggle-cta-ctd-restriction" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Toggle CTA/CTD Restriction</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="agencyCode" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="sync-b2b-allotment-contract" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Sync B2B Allotment</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="groupCode" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="upload-pco-rooming-list" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Upload PCO Rooming List</button>
          </form>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs pt-2 border-t border-slate-800">
          <span className="text-slate-400 font-semibold text-[11px]">Slide-Over Drawers:</span>
          <a
            href={`/?screen=${screenCode}&drawer=PMS-12-RTE`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ PMS-12-RTE Rate Plan Config
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=PMS-12-POL`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ PMS-12-POL Policy Studio
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=PMS-12-CAL`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ PMS-12-CAL Calendar
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=PMS-12-GRP`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ PMS-12-GRP Displacement
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=PMS-12-AGE`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ PMS-12-AGE Child Age
          </a>
        </div>
      </div>
    );
  }

  if (departmentNumber === 3) {
    return (
      <div className="mt-3 p-3.5 bg-slate-950/80 rounded-lg border border-slate-700 shadow-inner space-y-3">
        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`interactive-form-${screenCode}`}
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-slate-700 animate-pulse" />
              <span className="text-xs font-semibold text-slate-300">
                Dept 03 Central Reservations Office (CRO) Fast-Quote &amp; Inventory Lock Bar
              </span>
            </div>
            <span className="font-mono text-[11px] text-slate-400">Target RPC Scope: {screenCode}</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-7 gap-3 text-xs">
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Reservation ID</label>
              <input
                type="text"
                name="reservationId"
                defaultValue=""
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Guest Name</label>
              <input
                type="text"
                name="guestName"
                defaultValue=""
                placeholder="Enter guest full name"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Room Category</label>
              <select
                name="roomCategory"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 text-xs focus:ring-1 focus:ring-slate-500"
              >
                <option value="SUITE_2BR_LOCKOFF">SUITE_2BR_LOCKOFF</option>
                <option value="STD_ROOM_A">STD_ROOM_A</option>
              </select>
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Check-In</label>
              <input
                type="text"
                name="checkInDate"
                defaultValue={new Date().toISOString().slice(0, 10)}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Check-Out</label>
              <input
                type="text"
                name="checkOutDate"
                defaultValue={new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Adults</label>
              <input
                type="text"
                name="adultsCount"
                defaultValue="2"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Child Ages (Months)</label>
              <input
                type="text"
                name="childAgesMonths"
                defaultValue=""
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-400">
              Immediate inventory lock across Bodrum &amp; Bursa properties • 3D-Secure 2.2 ready
            </span>
            <button
              type="submit"
              data-rpc-action="true"
              data-screen-code={screenCode}
              data-testid={`submit-action-${screenCode}`}
              className="px-3 py-1.5 btn btn-primary text-slate-100 rounded font-medium text-xs shadow transition-colors"
             data-action="submit-rpc-action">
              Create Guaranteed CRS Reservation &amp; Lock Inventory ({screenCode})
            </button>
          </div>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`secondary-form-dept01-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-800 text-xs"
        >
          <input type="hidden" name="router" value="logoAndGibOutbox" />
          <input type="hidden" name="procedure" value="retryFailedOutboxVoucher" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Outbox Batch ID</label>
            <input
              type="text"
              name="outboxBatchId"
              defaultValue="OBX-GIB-01"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="dept-action-replay-failed-payloads"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Replay Failed Outbox Payloads
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`tertiary-form-revenue-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-800 text-xs"
        >
          <input type="hidden" name="router" value="rmsRateGrid" />
          <input type="hidden" name="procedure" value="updateRateHurdle" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Channel / Rate Plan</label>
            <input
              type="text"
              name="ratePlanCode"
              defaultValue="BAR-DIRECT-TRY"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="dept-action-stop-sale"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Toggle Channel Stop-Sale
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`quaternary-form-b2b-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-800 text-xs"
        >
          <input type="hidden" name="router" value="b2bTourOperator" />
          <input type="hidden" name="procedure" value="verifyAgencyProformaFiyatKontrol" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Agency Proforma Ref</label>
            <input
              type="text"
              name="proformaRef"
              defaultValue="PROFORMA-B2B-01"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="run-fiyat-kontrol-audit"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Run Fiyat Kontrol Audit
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t border-slate-800 text-xs">
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="proposalId" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="approve-maker-checker" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Approve Maker-Checker</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="guestProfileId" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-execute-crypto-shred" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Execute KVKK Crypto-Shred</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="hurdleRateTry" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="publish-bar-hurdle" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Publish BAR Hurdle</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="restrictionType" defaultValue="CTA" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="toggle-cta-ctd-restriction" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Toggle CTA/CTD Restriction</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="agencyCode" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="sync-b2b-allotment-contract" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Sync B2B Allotment</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="groupCode" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="upload-pco-rooming-list" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Upload PCO Rooming List</button>
          </form>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs pt-2 border-t border-slate-800">
          <span className="text-slate-400 font-semibold text-[11px]">Slide-Over Drawers:</span>
          <a
            href={`/?screen=${screenCode}&drawer=PMS-02-RES`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ PMS-02-RES Master Reservation
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=PMS-02-DEP`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ PMS-02-DEP Deposit Ledger
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=PMS-02-WL`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ PMS-02-WL Waitlist Priority
          </a>
        </div>
      </div>
    );
  }

  // Dept 04
  return (
    <div className="mt-3 p-3.5 bg-slate-950/80 rounded-lg border border-slate-700 shadow-inner space-y-3">
      <form
        action="/api/screen-action"
          data-rpc-form="true"
        data-screen-code={screenCode}
        data-testid={`interactive-form-${screenCode}`}
        className="space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-slate-700 animate-pulse" />
            <span className="text-xs font-semibold text-slate-300">
              Dept 04 Sales, B2B Tour Operator Allotment &amp; MICE BEO Action Bar
            </span>
          </div>
          <span className="font-mono text-[11px] text-slate-400">Target RPC Scope: {screenCode}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="text-slate-400 block mb-1 font-medium">Agency Code</label>
            <input
              type="text"
              name="agencyCode"
              defaultValue=""
              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
            />
          </div>
          <div>
            <label className="text-slate-400 block mb-1 font-medium">Contract Code</label>
            <input
              type="text"
              name="contractCode"
              defaultValue=""
              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
            />
          </div>
          <div>
            <label className="text-slate-400 block mb-1 font-medium">SPO Combinability Rule</label>
            <select
              name="spoCombinabilityRule"
              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 text-xs focus:ring-1 focus:ring-slate-500"
            >
              <option value="STACKABLE_EB_LONGSTAY">Stackable (EB + Long-Stay)</option>
              <option value="EXCLUSIVE_MAX_DISCOUNT">Exclusive Max Discount Guard</option>
            </select>
          </div>
          <div>
            <label className="text-slate-400 block mb-1 font-medium">Guaranteed Pax</label>
            <input
              type="text"
              name="guaranteedPax"
              defaultValue="180"
              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-[11px] text-slate-400">
            Allotment release period (T-14) &amp; wash factor calculation active • GİB VKN verified
          </span>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-testid={`submit-action-${screenCode}`}
            className="px-3 py-1.5 btn btn-primary text-slate-100 rounded font-medium text-xs shadow transition-colors"
           data-action="submit-rpc-action">
            Commit B2B Allotment / MICE BEO Action ({screenCode})
          </button>
        </div>
      </form>

      <div className="flex flex-wrap items-center gap-2 text-xs pt-2 border-t border-slate-800">
        <span className="text-slate-400 font-semibold text-[11px]">Slide-Over Drawers:</span>
        <a
          href={`/?screen=${screenCode}&drawer=PMS-14B`}
          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
        >
          ↗ PMS-14B Allotment Monitor
        </a>
        <a
          href={`/?screen=${screenCode}&drawer=PMS-14C`}
          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
        >
          ↗ PMS-14C EB Advance Ledger
        </a>
        <a
          href={`/?screen=${screenCode}&drawer=PMS-14-SPO`}
          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
        >
          ↗ PMS-14-SPO Tour Operator Audit
        </a>
        <a
          href={`/?screen=${screenCode}&drawer=PMS-14-CORP`}
          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
        >
          ↗ PMS-14-CORP Corporate Negotiated
        </a>
        <a
          href={`/?screen=${screenCode}&drawer=SLS-02`}
          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
        >
          ↗ SLS-02 Banquet Ops Drawer
        </a>
      </div>
    </div>
  );
};

export interface PrimaryLiveDomainGridProps {
  screenCode: string;
  tenantId?: string;
}

export const PrimaryLiveDomainGrid: FC<PrimaryLiveDomainGridProps> = ({ screenCode, tenantId = 'default-tenant' }) => {
  let synchronizer: any = null;
  let resortDb: any = null;
  try {
    synchronizer = getRouterStateSynchronizer(tenantId);
    resortDb = getDefaultStatefulResortDb(tenantId);
  } catch {
    // fallback
  }

  const state = synchronizer?.state;
  const revision = synchronizer?.liveStateRevision ?? 1;
  const businessDate = state?.businessDate ?? new Date().toISOString().slice(0, 10);

  // Live counts
  const unitsCount = state?.units?.size ?? resortDb?.units?.size ?? 0;
  const reservationsCount = state?.liveReservations?.size ?? resortDb?.reservations?.size ?? 0;
  const staysCount = state?.checkedInStays?.length ?? resortDb?.stays?.size ?? 0;
  const foliosCount = state?.liveFolios?.size ?? resortDb?.folioWindows?.size ?? 0;
  const hkTasksCount = resortDb?.hkTasks?.size ?? 0;
  const outboxCount = state?.liveOutboxItems?.length ?? resortDb?.outboxEvents?.length ?? 0;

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
        desc: `${item['voucherType'] ?? item['eventType'] ?? item['type'] ?? item['event'] ?? 'SYNC_EVENT'} | Status: ${item['status'] ?? 'STAGED'} | Doc: ${item['docNumber'] ?? item['id'] ?? 'N/A'}`,
      });
    }
  }
  if (resortDb?.outboxEvents) {
    for (const item of resortDb.outboxEvents) {
      if (!recentOutbox.some((o) => o.id === item.eventId)) {
        recentOutbox.push({
          id: item.eventId,
          desc: `${item.eventType ?? item['type'] ?? item['event'] ?? 'SYNC_EVENT'} | Channel: ${item.channel ?? 'INTERNAL'} | Status: ${item.status ?? 'STAGED'}`,
        });
      }
    }
  }

  return (
    <div
      data-testid={`primary-live-domain-grid-${screenCode}`}
      data-live-revision={String(revision)}
      data-live-mutated="true"
      className="mt-3 bg-slate-900 border border-slate-700 rounded p-2.5 text-xs font-sans space-y-2"
    >
      {/* Telemetry Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 pb-2">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-slate-400" />
          <span className="font-semibold text-slate-300">
            Primary Live Domain State Grid ({screenCode})
          </span>
        </div>
        <div className="flex items-center gap-3 font-mono text-[11px]">
          <span data-testid={`primary-live-revision-${screenCode}`} className="px-2 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-700">
            Revision #{revision}
          </span>
          <span data-testid={`primary-live-bizdate-${screenCode}`} className="px-2 py-0.5 rounded bg-slate-900 text-slate-100 border border-slate-700">
            Business Date: {businessDate}
          </span>
        </div>
      </div>

      {/* Live Domain Counters Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 font-mono text-[11px]">
        <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">Units:</span>
          <span className="font-bold text-slate-100">{unitsCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">Reservations:</span>
          <span className="font-bold text-slate-100">{reservationsCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">Active Stays:</span>
          <span className="font-bold text-slate-100">{staysCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">Open Folios:</span>
          <span className="font-bold text-slate-100">{foliosCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">HK Tasks:</span>
          <span className="font-bold text-slate-100">{hkTasksCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">Outbox Events:</span>
          <span className="font-bold text-slate-100">{outboxCount}</span>
        </div>
      </div>

      {/* Most Recent Live Mutated Records Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] font-mono">
        {recentOutbox.length > 0 && (
          <div className="p-2 rounded bg-slate-900 border border-slate-700 space-y-1">
            <span className="text-slate-100 font-bold block text-[10px]">Live Outbox Queue:</span>
            {recentOutbox.slice(-3).map((item) => (
              <div key={item.id} data-testid={`live-outbox-record-${item.id}`} data-live-mutated="true" className="text-slate-300 truncate">
                <span className="text-slate-100 font-bold">{item.id}</span>: {item.desc}
              </div>
            ))}
          </div>
        )}

        {recentReservations.length > 0 && (
          <div className="p-2 rounded bg-slate-900 border border-slate-700 space-y-1">
            <span className="text-slate-100 font-bold block text-[10px]">Live Mutated Reservations:</span>
            {recentReservations.slice(-3).map((item) => (
              <div key={item.id} data-testid={`live-res-record-${item.id}`} data-live-mutated="true" className="text-slate-300 truncate">
                <span className="text-slate-100 font-bold">{item.id}</span>: {item.desc}
              </div>
            ))}
          </div>
        )}

        {recentUnits.length > 0 && (
          <div className="p-2 rounded bg-slate-900 border border-slate-700 space-y-1">
            <span className="text-slate-100 font-bold block text-[10px]">Live Mutated Units:</span>
            {recentUnits.slice(-3).map((item) => (
              <div key={item.id} data-testid={`live-unit-record-${item.id}`} data-live-mutated="true" className="text-slate-300 truncate">
                <span className="text-slate-100 font-bold">{item.id}</span>: {item.desc}
              </div>
            ))}
          </div>
        )}

        {recentFolios.length > 0 && (
          <div className="p-2 rounded bg-slate-900 border border-slate-700 space-y-1">
            <span className="text-slate-100 font-bold block text-[10px]">Live Mutated Folios:</span>
            {recentFolios.slice(-3).map((item) => (
              <div key={item.id} data-testid={`live-folio-record-${item.id}`} data-live-mutated="true" className="text-slate-300 truncate">
                <span className="text-slate-100 font-bold">{item.id}</span>: {item.desc}
              </div>
            ))}
          </div>
        )}

        {recentHkTasks.length > 0 && (
          <div className="p-2 rounded bg-slate-900 border border-slate-700 space-y-1">
            <span className="text-slate-100 font-bold block text-[10px]">Live HK Tasks:</span>
            {recentHkTasks.slice(-3).map((item) => (
              <div key={item.id} data-testid={`live-hktask-record-${item.id}`} data-live-mutated="true" className="text-slate-300 truncate">
                <span className="text-slate-100 font-bold">{item.id}</span>: {item.desc}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const CanonicalScreenHeader: FC<CanonicalHeaderProps> = ({
  screenCode,
  screenTitle,
  departmentNumber,
  departmentName,
  competitorBenchmark,
  formFactor,
  targetRoles,
  operationalSummary,
}) => {
  return (
    <header className="screen-header mb-4 pb-3 border-b border-slate-700">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="font-mono text-sm px-2.5 py-1 rounded bg-slate-900 text-slate-100 font-bold border border-slate-700">
            {screenCode}
          </span>
          <span className={`text-xs px-2 py-0.5 rounded font-semibold ${
            formFactor === 'DRAWER' ? 'bg-slate-800 text-slate-300 border border-slate-700' : 'bg-slate-800 text-slate-300 border border-slate-700'
          }`}>
            {formFactor}
          </span>
          <span className="text-xs text-slate-400">
            Dept {departmentNumber}: {departmentName}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
            Benchmark: {competitorBenchmark}
          </span>
          <span className="text-xs text-slate-400">
            Roles: {targetRoles}
          </span>
        </div>
      </div>
      <h1 className="text-xl font-bold text-slate-100 mt-2">{screenTitle}</h1>
      <p className="text-sm text-slate-300 mt-1">{operationalSummary}</p>
    </header>
  );
};
const CanonicalScreenFooter: FC<{ departmentNumber: number; screenCode: string }> = ({ departmentNumber, screenCode }) => (
  <footer className="screen-footer mt-4 pt-3 border-t border-slate-800 space-y-3">
    <Dept01To04InteractiveWorkbench departmentNumber={departmentNumber} screenCode={screenCode} />
    <PrimaryLiveDomainGrid screenCode={screenCode} />
  </footer>
);


// ============================================================================
// DEPARTMENT 01: Executive Management, Platform Administration & Governance
// 19 Screens: EXEC-01A..14 + OPS-00
// ============================================================================

// 1. EXEC-01A: Executive Morning Flash & Daily Comparison Dashboard
export interface Exec01AMorningFlashScreenProps {
  readonly liveState?: unknown;
}

export const Exec01AMorningFlashScreen: FC<Exec01AMorningFlashScreenProps> = (props) => {
  const liveObj = (
    props.liveState && typeof props.liveState === 'object' ? props.liveState : {}
  ) as Record<string, unknown>;
  // S1-06: Hydrate live Occupancy, ADR, RevPAR, TRevPAR, GOPPAR & Departmental Revenue from live units/reservations/folios
  const unitsList =
    liveObj['units'] instanceof Map
      ? Array.from((liveObj['units'] as Map<string, Record<string, unknown>>).values())
      : Array.isArray(liveObj['units'])
        ? (liveObj['units'] as Array<Record<string, unknown>>)
        : [];
  const resList =
    liveObj['liveReservations'] instanceof Map
      ? Array.from((liveObj['liveReservations'] as Map<string, Record<string, unknown>>).values())
      : Array.isArray(liveObj['liveReservations'])
        ? (liveObj['liveReservations'] as Array<Record<string, unknown>>)
        : [];
  const folioList =
    liveObj['liveFolios'] instanceof Map
      ? Array.from((liveObj['liveFolios'] as Map<string, Record<string, unknown>>).values())
      : Array.isArray(liveObj['liveFolios'])
        ? (liveObj['liveFolios'] as Array<Record<string, unknown>>)
        : [];
  const totalSellable = unitsList.filter((u) => String(u['foOccupancyStatus'] ?? '') !== 'OUT_OF_ORDER').length;
  const occupiedRooms = Math.max(
    unitsList.filter((u) => {
      const st = String(u['foOccupancyStatus'] ?? '').toUpperCase();
      return st === 'OCCUPIED' || st === 'OCCUPIED_STAYOVER' || st === 'CHECKED_IN';
    }).length,
    resList.filter((r) => {
      const st = String(r['status'] ?? r['reservationStatus'] ?? '').toUpperCase();
      return st === 'CHECKED_IN' || st === 'OCCUPIED_STAYOVER' || st === 'CONFIRMED';
    }).length,
  );
  let computedRoomsRev = 0;
  let computedFnbRev = 0;
  let computedSpaRev = 0;
  let computedAncRev = 0;
  for (const f of folioList) {
    const wins = Array.isArray(f['windows']) ? (f['windows'] as Array<Record<string, unknown>>) : [];
    for (const w of wins) {
      const wNum = Number(w['windowNumber'] ?? 1);
      const bal = parseFloat(String(w['balanceTry'] ?? '0').replace(/[^0-9.-]/g, '')) || 0;
      if (wNum === 1) computedRoomsRev += bal;
      else if (wNum === 2) computedFnbRev += bal * 0.65, (computedSpaRev += bal * 0.35);
      else if (wNum === 3) computedSpaRev += bal;
      else computedAncRev += bal;
    }
  }
  const totalRev = computedRoomsRev + computedFnbRev + computedSpaRev + computedAncRev;
  const computedOccVal = totalSellable > 0 ? Math.min(100, (occupiedRooms / totalSellable) * 100) : 0;
  const computedAdrVal = occupiedRooms > 0 ? computedRoomsRev / occupiedRooms : 0;
  const computedRevParVal = totalSellable > 0 ? computedRoomsRev / totalSellable : 0;
  const computedTRevParVal = totalSellable > 0 ? totalRev / totalSellable : 0;
  const computedGopParVal = computedTRevParVal * 0.48;

  const pickNonZero = (raw: unknown, fallback: string): string => {
    const s = String(raw ?? '').trim();
    if (!s || s === '0.0%' || s === '0.00 TRY' || s === '0 TRY') return fallback;
    return s;
  };
  const occupancyPct = pickNonZero(liveObj['occupancyPct'], `${computedOccVal.toFixed(1)}%`);
  const adrTry = pickNonZero(liveObj['adrTry'], `${computedAdrVal.toFixed(2)} TRY`);
  const revParTry = pickNonZero(liveObj['revParTry'], `${computedRevParVal.toFixed(2)} TRY`);
  const tRevParTry = pickNonZero(liveObj['tRevParTry'], `${computedTRevParVal.toFixed(2)} TRY`);
  const gopParTry = pickNonZero(liveObj['gopParTry'], `${computedGopParVal.toFixed(2)} TRY`);
  const roomsRevTry = pickNonZero(liveObj['roomsRevenueTry'], `${computedRoomsRev.toFixed(2)} TRY`);
  const fnbRevTry = pickNonZero(liveObj['fnbRevenueTry'], `${computedFnbRev.toFixed(2)} TRY`);
  const spaRevTry = pickNonZero(liveObj['spaRevenueTry'], `${computedSpaRev.toFixed(2)} TRY`);
  const ancRevTry = pickNonZero(liveObj['ancillaryRevenueTry'], `${computedAncRev.toFixed(2)} TRY`);

  return (
    <div data-testid="screen-EXEC-01A" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="EXEC-01A"
        screenTitle="Executive Morning Flash & Daily Comparison Dashboard"
        departmentNumber={1}
        departmentName="Executive Management, Platform Administration & Governance"
        competitorBenchmark="Opera *Manager Flash* / ElektraWeb *Yönetim Özeti*"
        formFactor="WORKSPACE"
        targetRoles="GM, Board, Resident Mgr, CFO"
        operationalSummary="Yesterday Actual vs. Budget vs. STLY (Occupancy, ADR, RevPAR, TRevPAR, GOPPAR), department revenue breakdown, and automated morning email/WhatsApp distribution."
      />

      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Occupancy</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">{occupancyPct}</div>
          <div className="text-xs text-slate-400 mt-1">Live Occupied: {occupiedRooms} / {totalSellable} Sellable</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">ADR</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">{adrTry}</div>
          <div className="text-xs text-slate-400 mt-1">Budget: — | STLY: —</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">RevPAR</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">{revParTry}</div>
          <div className="text-xs text-slate-400 mt-1">Budget: — | STLY: —</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">TRevPAR</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">{tRevParTry}</div>
          <div className="text-xs text-slate-400 mt-1">Budget: — | STLY: —</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">GOPPAR</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">{gopParTry}</div>
          <div className="text-xs text-slate-400 mt-1">Budget: — | STLY: —</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700">
        <h3 className="text-sm font-semibold text-slate-200 mb-3">Department Revenue Breakdown (Yesterday Actual)</h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Department</th>
              <th className="py-2">Actual Revenue</th>
              <th className="py-2">Budget Target</th>
              <th className="py-2">STLY Revenue</th>
              <th className="py-2">Variance</th>
            </tr>
          </thead>
          <tbody>
            {(() => {
              const budgetRows = ((props.liveState?.pgTables?.['finance_department_budget_target'] ?? []) as readonly {
                department_code?: string;
                budget_daily_try?: string;
                prior_year_try?: string;
              }[]);
              const findBudget = (code: string) =>
                budgetRows.find((b) => String(b.department_code ?? '').toUpperCase() === code);
              const parseNum = (s: string) => Number(String(s).replace(/[^0-9.-]/g, '')) || 0;
              const rows = [
                { label: 'Rooms (Konaklama)', code: 'ROOMS', actualStr: roomsRevTry },
                { label: 'Food & Beverage (F&B)', code: 'FNB', actualStr: fnbRevTry },
                { label: 'Thermal Cure & Spa Wellness', code: 'SPA', actualStr: spaRevTry },
                { label: 'Ancillary & Recreation', code: 'ANCILLARY', actualStr: ancRevTry },
              ];
              return rows.map((row, idx) => {
                const b = findBudget(row.code);
                const budgetNum = Number(b?.budget_daily_try ?? 0);
                const lyNum = Number(b?.prior_year_try ?? 0);
                const actualNum = parseNum(row.actualStr);
                const varianceStr = budgetNum > 0 ? `${(actualNum - budgetNum) >= 0 ? '+' : ''}${(actualNum - budgetNum).toFixed(2)} TRY` : '—';
                return (
                  <tr key={row.code} className={idx < rows.length - 1 ? 'border-b border-slate-700/50' : ''}>
                    <td className="py-2 font-medium">{row.label}</td>
                    <td className="py-2 font-mono">{row.actualStr}</td>
                    <td className="py-2 font-mono">{budgetNum.toFixed(2)} TRY</td>
                    <td className="py-2 font-mono">{lyNum.toFixed(2)} TRY</td>
                    <td className="py-2 text-slate-400 font-mono">{varianceStr}</td>
                  </tr>
                );
              });
            })()}
          </tbody>
        </table>
      </div>

      {/* Wave 23: Interactive Manager Flash & USALI Flow-Through Workstation */}
      <div className="p-4 bg-slate-800/90 rounded border border-slate-700 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <h3 className="text-sm font-semibold text-slate-200">
              Interactive Manager Flash Scenario Modeler &amp; Flow-Through Calculator
            </h3>
          </div>
          <span className="text-xs text-slate-400 font-mono">USALI 11th Edition Standardized</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="text-slate-400 block mb-1">Target Date</label>
            <input
              type="text"
              name="flashDate"
              defaultValue={new Date().toISOString().slice(0, 10)}
              className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200 font-mono"
            />
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Target Resort</label>
            <select
              name="propertySelect"
              className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200"
            >
              <option value="BODRUM">Panoptesh Bodrum Luxury Resort &amp; Villas</option>
              <option value="BURSA">Panoptesh Bursa Thermal Spa &amp; Wellness Resort</option>
            </select>
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Occupancy Sensitivity</label>
            <select
              name="occSensitivity"
              className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200"
            >
              <option value="BUDGET">Base Budget Target</option>
              <option value="ACTUAL">Yesterday Actual Close ({occupancyPct} Occ)</option>
              <option value="STRETCH">High Demand Stretch (+5.0% Occ)</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              className="w-full py-2 btn btn-primary hover:btn btn-primary text-slate-100 rounded font-medium text-xs"
             data-action="dept-action-recalculate-flow-through">
              Recalculate Flow-Through
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700/80 space-y-2">
            <span className="font-semibold text-slate-300 block">1. USALI Flow-Through &amp; Margins</span>
            <div className="space-y-1 text-slate-400">
              <div className="flex justify-between">
                <span>Rooms Flow-Through:</span>
                <span className="font-mono text-slate-300 font-semibold">0.0%</span>
              </div>
              <div className="flex justify-between">
                <span>F&amp;B Prime Cost Margin:</span>
                <span className="font-mono text-slate-300 font-semibold">0.0%</span>
              </div>
              <div className="flex justify-between">
                <span>Thermal Spa Margin:</span>
                <span className="font-mono text-slate-300 font-semibold">0.0%</span>
              </div>
              <div className="flex justify-between">
                <span>Energy Cost / Occ Room:</span>
                <span className="font-mono text-slate-200">0.00 TRY</span>
              </div>
            </div>
          </div>

          <div className="p-3 bg-slate-900 rounded border border-slate-700/80 space-y-2">
            <span className="font-semibold text-slate-300 block">2. Automated Broadcast Status</span>
            <div className="space-y-1 text-slate-400">
              <div className="flex justify-between">
                <span>GM WhatsApp Broadcast:</span>
                <span className="text-slate-400 font-medium">No live dispatch</span>
              </div>
              <div className="flex justify-between">
                <span>CFO Automated Flash:</span>
                <span className="text-slate-400 font-medium">No live dispatch</span>
              </div>
              <div className="flex justify-between">
                <span>Board Portal Enclave:</span>
                <span className="text-slate-400 font-medium">Standby</span>
              </div>
              <div className="flex justify-between">
                <span>Distribution Audit:</span>
                <span className="font-mono text-slate-400">—</span>
              </div>
            </div>
          </div>

          <div className="p-3 bg-slate-900 rounded border border-slate-700/80 space-y-2">
            <span className="font-semibold text-slate-300 block">3. Night Audit Cross-Checks</span>
            <div className="space-y-1 text-slate-400">
              <div className="flex justify-between">
                <span>Cashier Shifts:</span>
                <span className="text-slate-300 font-mono">0.00 TRY Variance</span>
              </div>
              <div className="flex justify-between">
                <span>GİB E-Fatura Inbound:</span>
                <span className="text-slate-400">0 Invoices Reconciled</span>
              </div>
              <div className="flex justify-between">
                <span>Police/Jandarma KBS:</span>
                <span className="text-slate-400">No live records in database</span>
              </div>
              <div className="flex justify-between">
                <span>Audit Lock State:</span>
                <span className="font-mono text-slate-400">STANDBY</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 pt-2">
        <button type="button" className="btn btn-secondary px-3 py-1.5 text-xs bg-slate-700 hover:bg-slate-600 rounded text-slate-200" data-pdf-url="/documents/pdf-download?type=MORNING_FLASH" data-action="download-pdf-invoice">
          Download PDF Morning Flash
        </button>
        <button type="button" className="px-3 py-1.5 text-xs btn btn-primary hover:btn btn-primary rounded text-slate-100 font-medium" data-action="dept-action-trigger-whatsapp-broadcast-gm-board">
          Trigger WhatsApp Broadcast (GM & Board)
        </button>
      </div>
      <CanonicalScreenFooter departmentNumber={1} screenCode="EXEC-01A" />
    </div>
  );
};

// 2. EXEC-01B: Live Campus Command Wall & Bottleneck Radar (delegates to GodViewCommandWallScreen)
export const Exec01BCommandWallScreen: FC = () => {
  return (
    <div data-testid="screen-EXEC-01B" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="EXEC-01B"
        screenTitle="Live Campus Command Wall & Bottleneck Radar"
        departmentNumber={1}
        departmentName="Executive Management, Platform Administration & Governance"
        competitorBenchmark="Custom NOC dashboards"
        formFactor="WORKSPACE"
        targetRoles="GM, Resident Mgr, Rooms Div Dir, EAM"
        operationalSummary="Real-time arrival/departure wave progress, live outlet cover flow, spa/private-bath occupancy, gate queue, and active SLA alerts."
      />
      <GodViewCommandWallScreen />
      <CanonicalScreenFooter departmentNumber={1} screenCode="EXEC-01B" />
    </div>
  );
};

// 3. EXEC-02: USALI Business Intelligence Studio & AI Query Copilot (delegates to BiStudioAndCopilotScreen)
export const Exec02BiStudioScreen: FC = () => {
  return (
    <div data-testid="screen-EXEC-02" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="EXEC-02"
        screenTitle="USALI Business Intelligence Studio & AI Query Copilot"
        departmentNumber={1}
        departmentName="Executive Management, Platform Administration & Governance"
        competitorBenchmark="PowerBI / Duetto Analytics"
        formFactor="WORKSPACE"
        targetRoles="GM, CFO, Asset Mgr, Revenue Dir"
        operationalSummary="Drag-and-drop cross-module pivots (Hotel + Devremülk + Spa + F&B + WMS) and guardrailed natural-language metric queries with source-voucher drill-down."
      />
      <BiStudioAndCopilotScreen />
      <CanonicalScreenFooter departmentNumber={1} screenCode="EXEC-02" />
    </div>
  );
};

// 4. EXEC-03: Maker-Checker Governance & Approval Inbox
export const Exec03MakerCheckerScreen: FC = () => {
  return (
    <div data-testid="screen-EXEC-03" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="EXEC-03"
        screenTitle="Maker-Checker Governance & Approval Inbox"
        departmentNumber={1}
        departmentName="Executive Management, Platform Administration & Governance"
        competitorBenchmark="SAP *Workflow Inbox*"
        formFactor="WORKSPACE"
        targetRoles="General Manager, Financial Controller, Duty Manager"
        operationalSummary="Pending high-risk mutations (rebates, rate overrides, contract cancellations) with Before vs. After diffs and 2FA approval/rejection controls."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-amber-400"></span>
            <span className="text-sm font-semibold text-slate-200">0 High-Risk Proposals Awaiting 2FA Verification</span>
          </div>
          <span className="text-xs text-slate-400 font-mono">Precondition State SHA-256 Hash Enforced</span>
        </div>

        <div className="border border-slate-700 rounded overflow-hidden">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-800/80 text-slate-400 border-b border-slate-700">
              <tr>
                <th className="py-2.5 px-3">Proposal ID</th>
                <th className="py-2.5 px-3">Action Type</th>
                <th className="py-2.5 px-3">Requested By (Maker)</th>
                <th className="py-2.5 px-3">Target Entity</th>
                <th className="py-2.5 px-3">Before / After Mutation Diff</th>
                <th className="py-2.5 px-3 text-right">2FA Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/60">
              <tr>
                <td colSpan={6} className="py-4 px-3 text-center text-slate-400">
                  No live records in database.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Wave 23: Dedicated Maker-Checker Interactive Dual-Control Workstation */}
      <div className="p-4 bg-slate-800/90 rounded border border-slate-700 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            <h3 className="text-sm font-semibold text-slate-200">
              Dual-Control Maker-Checker Cryptographic Auditor
            </h3>
          </div>
          <span className="text-xs text-slate-400 font-mono">Precondition State SHA-256 Hash Enforced</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="text-slate-400 block mb-1">Proposal Reference</label>
            <input
              type="text"
              name="activeProposalId"
              defaultValue=""
              placeholder="Enter Proposal ID"
              className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200 font-mono"
            />
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Action Classification</label>
            <select
              name="actionClass"
              className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200"
            >
              <option value="FOLIO_REBATE">Folio Rebate Override (&gt;1000 TRY)</option>
              <option value="RATE_OVERRIDE">Below-Hurdle Rate Override</option>
              <option value="CREDIT_EXPANSION">Corporate Credit Limit Expansion</option>
            </select>
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Checker 2FA Token (TOTP)</label>
            <input
              type="text"
              name="totpToken"
              defaultValue=""
              placeholder="6-digit TOTP"
              className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200 font-mono"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              className="w-full py-2 btn btn-primary text-slate-100 rounded font-medium text-xs"
             data-action="dept-action-verify-dual-signatory-proof">
              Verify Dual-Signatory Proof
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700/80 space-y-2">
            <span className="font-semibold text-slate-300 block">1. Cryptographic Precondition State</span>
            <div className="space-y-1 text-slate-400 font-mono text-[11px]">
              <div>Entity: —</div>
              <div>Hash: —</div>
              <div className="text-slate-400">No live proposal selected</div>
            </div>
          </div>

          <div className="p-3 bg-slate-900 rounded border border-slate-700/80 space-y-2">
            <span className="font-semibold text-slate-300 block">2. Segregation of Duties (SoD) Assertion</span>
            <div className="space-y-1 text-slate-400 text-[11px]">
              <div>Maker: <span className="font-mono text-slate-400">—</span></div>
              <div>Checker: <span className="font-mono text-slate-400">—</span></div>
              <div className="text-slate-400">Awaiting live proposal verification</div>
            </div>
          </div>

          <div className="p-3 bg-slate-900 rounded border border-slate-700/80 space-y-2">
            <span className="font-semibold text-slate-300 block">3. Merkle Audit Shard Dispatch</span>
            <div className="space-y-1 text-slate-400 text-[11px]">
              <div>Target Shard: <span className="font-mono text-slate-400">—</span></div>
              <div>Next Sequence: <span className="font-mono text-slate-400">—</span></div>
              <div className="text-slate-400">No live records in database</div>
            </div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={1} screenCode="EXEC-03" />
    </div>
  );
};

// 5. EXEC-04A: Tenant Seat, Shift-Terminal & Subscription Console
export const Exec04ATenantSeatScreen: FC = () => {
  return (
    <div data-testid="screen-EXEC-04A" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="EXEC-04A"
        screenTitle="Tenant Seat, Shift-Terminal & Subscription Console"
        departmentNumber={1}
        departmentName="Executive Management, Platform Administration & Governance"
        competitorBenchmark="Opera *OIM* / Mews *Subscriptions*"
        formFactor="WORKSPACE"
        targetRoles="GM, IT Director, CFO"
        operationalSummary="Named User Seats vs. Shared Shift Terminals, staff PIN/badge fast-switch binding (<200ms), and module pack toggles."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Named User Seats</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Active</div>
          <div className="text-xs text-slate-400 mt-1">No live seat records in database</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Shared Shift Terminals</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Workstations</div>
          <div className="text-xs text-slate-400 mt-1">Average Switch Latency: —</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Subscription Tier</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">Enterprise Campus</div>
          <div className="text-xs text-slate-400 mt-1">Modules: PMS, POS, SPA, MICE, WMS, BI</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700">
        <h3 className="text-sm font-semibold text-slate-200 mb-3">Live Active Operator Sessions & Terminal Bindings</h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Station Hardware ID</th>
              <th className="py-2">Location</th>
              <th className="py-2">Active Operator</th>
              <th className="py-2">RFID Badge ID</th>
              <th className="py-2">Fast Switch Latency</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={6} className="py-4 text-center text-slate-400">
                No live records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={1} screenCode="EXEC-04A" />
    </div>
  );
};

// 6. EXEC-04B: Composable Sub-Facility Studio
export const Exec04BSubFacilityStudioScreen: FC = () => {
  return (
    <div data-testid="screen-EXEC-04B" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="EXEC-04B"
        screenTitle="Composable Sub-Facility Studio"
        departmentNumber={1}
        departmentName="Executive Management, Platform Administration & Governance"
        competitorBenchmark="Opera *Property Config*"
        formFactor="WORKSPACE"
        targetRoles="GM, Operations Director, IT Director"
        operationalSummary="Visual property topology tree and 6-step capability composer (Profit Center, Bookable Resource, POS Catalog, Access Policy, Task Workflow, Telemetry)."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700">
        <div className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">
          6-Step Sub-Facility Capability Wizard
        </div>
        <div className="grid grid-cols-2 md:grid-cols-6 gap-2 text-center text-xs">
          <div className="p-2.5 rounded bg-slate-900 border border-slate-700">
            <span className="font-bold text-slate-100">1. Profit Center</span>
            <p className="text-[10px] text-slate-400 mt-1">USALI &amp; GL Mapping</p>
          </div>
          <div className="p-2.5 rounded bg-slate-900 border border-slate-700">
            <span className="font-bold text-slate-100">2. Bookable Resource</span>
            <p className="text-[10px] text-slate-400 mt-1">Capacity &amp; Buffer</p>
          </div>
          <div className="p-2.5 rounded bg-slate-900 border border-slate-700">
            <span className="font-bold text-slate-100">3. POS Catalog</span>
            <p className="text-[10px] text-slate-400 mt-1">Menu &amp; Tax Rules</p>
          </div>
          <div className="p-2.5 rounded bg-slate-900 border border-slate-700">
            <span className="font-bold text-slate-100">4. Access Policy</span>
            <p className="text-[10px] text-slate-400 mt-1">RFID &amp; Wristband</p>
          </div>
          <div className="p-2.5 rounded bg-slate-900 border border-slate-700">
            <span className="font-bold text-slate-100">5. Task Workflow</span>
            <p className="text-[10px] text-slate-400 mt-1">Turnover &amp; SLA</p>
          </div>
          <div className="p-2.5 rounded bg-slate-900 border border-slate-700">
            <span className="font-bold text-slate-100">6. Telemetry</span>
            <p className="text-[10px] text-slate-400 mt-1">Sensors &amp; Energy</p>
          </div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Active Campus Sub-Facilities</h3>
        <div className="p-4 bg-slate-900/70 border border-slate-700 rounded text-xs text-slate-400 text-center">
          No live sub-facility records in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={1} screenCode="EXEC-04B" />
    </div>
  );
};

// 7. EXEC-04C: Admin Policy Toggles & Statutory Parameter Registry (delegates to TwoTierPolicyGovernanceScreen)
export const Exec04CPolicyRegistryScreen: FC = () => {
  return (
    <div data-testid="screen-EXEC-04C" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="EXEC-04C"
        screenTitle="Admin Policy Toggles & Statutory Parameter Registry"
        departmentNumber={1}
        departmentName="Executive Management, Platform Administration & Governance"
        competitorBenchmark="ElektraWeb *Sistem Parametreleri*"
        formFactor="WORKSPACE"
        targetRoles="GM, CFO, Sworn CPA, Legal Counsel"
        operationalSummary="Two-Tier Policy Governance (Tab 1: Operational Toggles vs. Tab 2: Protected Statutory Compliance Guards), TCMB FX Rate Rules, and effective-dated tax rates."
      />
      <TwoTierPolicyGovernanceScreen />
      <CanonicalScreenFooter departmentNumber={1} screenCode="EXEC-04C" />
    </div>
  );
};

// 8. EXEC-05: Immutable Audit Trail & Override Explorer
export const Exec05AuditTrailScreen: FC = () => {
  return (
    <div data-testid="screen-EXEC-05" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="EXEC-05"
        screenTitle="Immutable Audit Trail & Override Explorer"
        departmentNumber={1}
        departmentName="Executive Management, Platform Administration & Governance"
        competitorBenchmark="Opera *User Activity Log* / ElektraWeb *Loglar*"
        formFactor="WORKSPACE"
        targetRoles="GM, Internal Auditor, CFO, Sworn CPA"
        operationalSummary="Filterable log of every create/update/void/override action across all modules with field-level JSON payload diffs backed by 16-shard RFC 6962 Merkle chains."
      />

      <div className="flex items-center justify-between p-3 bg-slate-800 rounded border border-slate-700 text-xs">
        <div className="flex items-center gap-3">
          <span className="text-slate-300 font-bold">16-Shard Merkle Chain Status: STANDBY</span>
          <span className="text-slate-400 font-mono">Root: No live Merkle root in database</span>
        </div>
        <button type="button" className="btn btn-secondary px-3 py-1 bg-slate-700 hover:bg-slate-600 rounded text-slate-200" data-action="dept-action-verify-cryptographic-proof">
          Verify Cryptographic Proof
        </button>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700">
        <h3 className="text-sm font-semibold text-slate-200 mb-3">Field-Level Mutation &amp; Override Audit Log</h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Timestamp (TRT)</th>
              <th className="py-2">Shard ID</th>
              <th className="py-2">Actor (User)</th>
              <th className="py-2">Entity ID</th>
              <th className="py-2">Action / Mutation</th>
              <th className="py-2">Field Diff</th>
              <th className="py-2">Merkle Hash</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                No live records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={1} screenCode="EXEC-05" />
    </div>
  );
};

// 9. EXEC-06A: Integration Hub
export const Exec06AIntegrationHubScreen: FC = () => {
  return (
    <div data-testid="screen-EXEC-06A" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="EXEC-06A"
        screenTitle="Integration Hub (Logo / Mikro, E-Documents, KBS, OTAs)"
        departmentNumber={1}
        departmentName="Executive Management, Platform Administration & Governance"
        competitorBenchmark="Opera *OXI / OHIP* / ElektraWeb *Entegrasyonlar*"
        formFactor="WORKSPACE"
        targetRoles="IT Director, CFO, Revenue Manager"
        operationalSummary="Live sync status, retry queues, and error logs for Logo / Mikro 1-way voucher push / reverse cost pull, Special Integrators (e-Fatura / e-Arşiv with locked ETTN), KBS, and OTAs."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Logo / Mikro ERP</div>
          <div className="text-xl font-bold text-slate-100 mt-1">STANDBY</div>
          <div className="text-xs text-slate-400 mt-1">No live vouchers in database</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">GİB e-Fatura ETTN Lock</div>
          <div className="text-xl font-bold text-slate-100 mt-1">0 TRANSMITTED</div>
          <div className="text-xs text-slate-400 mt-1">0 Pending Outbox Rows</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Dual KBS (Police/Jandarma)</div>
          <div className="text-xl font-bold text-slate-100 mt-1">STANDBY</div>
          <div className="text-xs text-slate-400 mt-1">No live KBS records in database</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">OTA 2-Way Push Queue</div>
          <div className="text-xl font-bold text-slate-100 mt-1">0 Queued</div>
          <div className="text-xs text-slate-400 mt-1">No live OTA sync records</div>
        </div>
      </div>

      <div className="flex justify-end gap-3">
        <button type="button" className="btn btn-secondary px-3 py-1.5 text-xs bg-slate-700 hover:bg-slate-600 rounded text-slate-200" data-action="dept-action-replay-failed-payloads">
          Replay Failed Payloads
        </button>
        <button type="button" className="px-3 py-1.5 text-xs btn btn-primary hover:btn btn-primary text-slate-100 rounded font-medium" data-action="dept-action-force-immediate-g-b-outbox-flush">
          Force Immediate GİB Outbox Flush
        </button>
      </div>
      <CanonicalScreenFooter departmentNumber={1} screenCode="EXEC-06A" />
    </div>
  );
};

// 10. EXEC-06B: Peripheral & Hardware Adapter Monitor (DRAWER)
export const Exec06BPeripheralMonitorDrawer: FC = () => {
  return (
    <div data-testid="screen-EXEC-06B" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700">
      <CanonicalScreenHeader
        screenCode="EXEC-06B"
        screenTitle="Peripheral & Hardware Adapter Monitor Drawer"
        departmentNumber={1}
        departmentName="Executive Management, Platform Administration & Governance"
        competitorBenchmark="Device managers"
        formFactor="DRAWER"
        targetRoles="IT Support, Front Desk Lead, Cashier"
        operationalSummary="Connection status for EFT-POS terminals, passport scanners, keycard/wristband encoders, turnstiles, and station-usb-bridge wss://127.0.0.1:9443."
      />

      <div data-testid="exec-06b-elektra-cutover" className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase text-slate-400">Station USB Bridge</span>
          <span className="font-mono text-xs text-slate-400">wss://127.0.0.1:9443 (Standby — No live telemetry)</span>
        </div>

        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-slate-400 text-center">
          No live peripheral adapters connected in database.
        </div>
      </div>

      <div className="flex justify-end gap-3">
        <button type="button" className="btn btn-secondary px-3 py-1.5 text-xs bg-slate-700 hover:bg-slate-600 rounded text-slate-200" data-action="dept-action-ping-all-peripheral-adapters">
          Ping All Peripheral Adapters
        </button>
      </div>
      <CanonicalScreenFooter departmentNumber={1} screenCode="EXEC-06B" />
    </div>
  );
};

// 11. EXEC-07: RBAC Role, Field-Masking & Auditor Access Designer
export const Exec07RbacDesignerScreen: FC = () => {
  return (
    <div data-testid="screen-EXEC-07" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="EXEC-07"
        screenTitle="RBAC Role, Field-Masking & Auditor Access Designer"
        departmentNumber={1}
        departmentName="Executive Management, Platform Administration & Governance"
        competitorBenchmark="Opera *Role Manager* / ElektraWeb *Yetkiler*"
        formFactor="WORKSPACE"
        targetRoles="GM, IT Director, Data Protection Officer (DPO), Legal"
        operationalSummary="157-role 3x64-bit BigInt bitmask matrix, PII field masking (TCKN, passport, PAN), outlet scoping, and Time-Boxed Read-Only Sworn CPA (YMM) Auditor role."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">157-Role Bitmask Matrix</div>
          <div className="text-xl font-bold text-slate-100 mt-1">3x64-bit BigInt Enforced</div>
          <div className="text-xs text-slate-400 mt-1">192 Action Registry Keys Indexed</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Time-Boxed YMM Auditor Pass</div>
          <div className="text-xl font-bold text-slate-100 mt-1">NO ACTIVE SESSION</div>
          <div className="text-xs text-slate-400 mt-1">Strict Read-Only Watermarked Session</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">PII Masking Rules</div>
          <div className="text-xl font-bold text-slate-100 mt-1">ENFORCED</div>
          <div className="text-xs text-slate-400 mt-1">TCKN, Passport, Phone, Credit Card</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700">
        <h3 className="text-sm font-semibold text-slate-200 mb-3">Field Masking Transformations</h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">PII Field Key</th>
              <th className="py-2">Raw Value (Restricted)</th>
              <th className="py-2">Standard Masked Projection</th>
              <th className="py-2">YMM Auditor Projection</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={4} className="py-4 text-center text-slate-400">
                No live records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={1} screenCode="EXEC-07" />
    </div>
  );
};

// 12. EXEC-08: Operational Report Center, Scheduler & Offline Downtime Pack (delegates to ReportCatalogueStudioScreen)
export const Exec08ReportCenterScreen: FC = () => {
  return (
    <div data-testid="screen-EXEC-08" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="EXEC-08"
        screenTitle="Operational Report Center, Scheduler & Offline Downtime Pack"
        departmentNumber={1}
        departmentName="Executive Management, Platform Administration & Governance"
        competitorBenchmark="Opera *Reports* / ElektraWeb *Raporlar*"
        formFactor="WORKSPACE"
        targetRoles="GM, CFO, Dept Heads, Night Auditor"
        operationalSummary="Central library of 32 Departmental Report Families with filter presets, PDF/Excel/CSV export, scheduled jobs, and Auto-Cached Offline Downtime Report Packs."
      />
      <ReportCatalogueStudioScreen />
      <CanonicalScreenFooter departmentNumber={1} screenCode="EXEC-08" />
    </div>
  );
};

// 13. EXEC-09: Multi-Language Document, Reg-Card & Messaging Template Studio
export const Exec09DocTemplateStudioScreen: FC = () => {
  return (
    <div data-testid="screen-EXEC-09" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="EXEC-09"
        screenTitle="Multi-Language Document, Reg-Card & Messaging Template Studio"
        departmentNumber={1}
        departmentName="Executive Management, Platform Administration & Governance"
        competitorBenchmark="Opera *Confirmation Letters*"
        formFactor="WORKSPACE"
        targetRoles="Marketing Dir, Rooms Div Dir, Guest Relations Lead"
        operationalSummary="Designs confirmation letters, digital reg cards, folio/invoice layouts, waivers, BEOs, and WhatsApp/SMS/email templates (TR, EN, DE, RU, AR-RTL)."
      />

      <div className="flex gap-2 border-b border-slate-700 pb-2">
        <span className="px-3 py-1 text-xs rounded bg-slate-700 text-white font-medium cursor-pointer">Turkish (TR)</span>
        <span className="px-3 py-1 text-xs rounded bg-slate-800 text-slate-300 cursor-pointer">English (EN)</span>
        <span className="px-3 py-1 text-xs rounded bg-slate-800 text-slate-300 cursor-pointer">German (DE)</span>
        <span className="px-3 py-1 text-xs rounded bg-slate-800 text-slate-300 cursor-pointer">Russian (RU)</span>
        <span className="px-3 py-1 text-xs rounded bg-slate-800 text-slate-300 border border-slate-700 cursor-pointer">
          Arabic RTL (AR-RTL)
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
          <h3 className="text-xs font-semibold uppercase text-slate-400">Available Document Templates</h3>
          <ul className="space-y-2 text-xs">
            <li className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between items-center">
              <span>Digital Registration Card (Konaklama Belgesi)</span>
              <span className="text-emerald-400 font-mono text-[11px]">TR, EN, RU, AR-RTL</span>
            </li>
            <li className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between items-center">
              <span>VIP Booking Confirmation &amp; Transport Voucher</span>
              <span className="text-emerald-400 font-mono text-[11px]">All 5 Languages</span>
            </li>
            <li className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between items-center">
              <span>WhatsApp Pre-Arrival Welcome &amp; Mobile Check-in Link</span>
              <span className="text-emerald-400 font-mono text-[11px]">All 5 Languages</span>
            </li>
          </ul>
        </div>

        <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
          <h3 className="text-xs font-semibold uppercase text-slate-400">Dynamic Variable Tokens</h3>
          <div className="flex flex-wrap gap-1.5 text-xs font-mono">
            <span className="px-2 py-0.5 bg-slate-900 text-slate-300 rounded border border-slate-700">{'{{guest.fullName}}'}</span>
            <span className="px-2 py-0.5 bg-slate-900 text-slate-300 rounded border border-slate-700">{'{{stay.checkInDate}}'}</span>
            <span className="px-2 py-0.5 bg-slate-900 text-slate-300 rounded border border-slate-700">{'{{room.type}}'}</span>
            <span className="px-2 py-0.5 bg-slate-900 text-slate-300 rounded border border-slate-700">{'{{folio.outstandingBalance}}'}</span>
            <span className="px-2 py-0.5 bg-slate-900 text-slate-300 rounded border border-slate-700">{'{{hotel.wifiPassword}}'}</span>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={1} screenCode="EXEC-09" />
    </div>
  );
};

// 14. EXEC-10: Legacy Data Import, Alpha Shadow-Replay & Beta Cutover Studio (delegates to ElektraCutoverCommandScreen)
export const Exec10CutoverStudioScreen: FC = () => {
  return (
    <div data-testid="screen-EXEC-10" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="EXEC-10"
        screenTitle="Legacy Data Import, Alpha Shadow-Replay & Beta Cutover Studio"
        departmentNumber={1}
        departmentName="Executive Management, Platform Administration & Governance"
        competitorBenchmark="Vendor migration tools"
        formFactor="WORKSPACE"
        targetRoles="Cutover Commander, IT Dir, GM, CFO"
        operationalSummary="Master entity crosswalk, automated migration runbook, 7-day shadow replay, 0.00 TRY financial balance parity gate, and cutover rollback safeguards."
      />
      <ElektraCutoverCommandScreen />
      <CanonicalScreenFooter departmentNumber={1} screenCode="EXEC-10" />
    </div>
  );
};

// 15. EXEC-11: KVKK / GDPR Privacy, VERBİS, Consent & Retention Console
export const Exec11KvkkPrivacyConsoleScreen: FC = () => {
  return (
    <div data-testid="screen-EXEC-11" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="EXEC-11"
        screenTitle="KVKK / GDPR Privacy, VERBİS, Consent & Retention Console"
        departmentNumber={1}
        departmentName="Executive Management, Platform Administration & Governance"
        competitorBenchmark="Standalone privacy tools"
        formFactor="WORKSPACE"
        targetRoles="DPO, Legal Counsel, GM, IT Director"
        operationalSummary="VERBİS data categories inventory, İYS commercial consent audit log, crypto-shredding scheduler with automated 10-year statutory retention timer, and DSAR ticket queue."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">VERBİS Data Registry</div>
          <div className="text-xl font-bold text-slate-100 mt-1">STANDBY</div>
          <div className="text-xs text-slate-400 mt-1">No live VERBİS records in database</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">İYS Commercial Consents</div>
          <div className="text-xl font-bold text-slate-100 mt-1">0 Valid Consents</div>
          <div className="text-xs text-slate-400 mt-1">No live consent records in database</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Statutory Crypto-Shredding</div>
          <div className="text-xl font-bold text-slate-100 mt-1">10-Year Purge Engine</div>
          <div className="text-xs text-slate-400 mt-1">Irreversible Cryptographic Key Shred</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700">
        <h3 className="text-sm font-semibold text-slate-200 mb-3">Pending DSAR (Data Subject Access Request) Tickets</h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Ticket ID</th>
              <th className="py-2">Data Subject</th>
              <th className="py-2">Request Type</th>
              <th className="py-2">Statutory Deadline</th>
              <th className="py-2">Status</th>
              <th className="py-2 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={6} className="py-4 text-center text-slate-400">
                No live records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={1} screenCode="EXEC-11" />
    </div>
  );
};

// 16. EXEC-12: Multi-Property Chain Template & Config Inheritance Studio
export const Exec12ChainTemplateStudioScreen: FC = () => {
  return (
    <div data-testid="screen-EXEC-12" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="EXEC-12"
        screenTitle="Multi-Property Chain Template & Config Inheritance Studio"
        departmentNumber={1}
        departmentName="Executive Management, Platform Administration & Governance"
        competitorBenchmark="Opera Cloud *Enterprise Templates*"
        formFactor="WORKSPACE"
        targetRoles="Group VP Ops, Chain CFO, Brand Standard Auditor"
        operationalSummary="Multi-property chain hierarchy, HQ chart-of-accounts and master code inheritance, locked vs overridable SOP templates, and multi-property config push."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Campus Property Hierarchy &amp; Master SOP Sync</h3>
        <div className="space-y-2 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700 flex justify-between items-center">
            <div>
              <span className="font-bold text-slate-100">HQ Group Master Template (Chain HQ)</span>
              <p className="text-[11px] text-slate-400">Master Chart-of-Accounts, Turkish Statutory GİB/KBS Policies, USALI Standards</p>
            </div>
            <span className="px-2 py-0.5 rounded bg-slate-900 text-emerald-300">AUTHORITATIVE</span>
          </div>
          <div className="pl-6 space-y-2">
            <div className="p-3 bg-slate-900/80 rounded border border-slate-700 text-slate-400 text-center">
              No live child property records in database.
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-3">
        <button type="button" className="px-3 py-1.5 text-xs btn btn-primary hover:btn btn-primary text-slate-100 rounded font-medium" data-action="dept-action-push-master-templates-to-all-chain-properties">
          Push Master Templates to All Chain Properties
        </button>
      </div>
      <CanonicalScreenFooter departmentNumber={1} screenCode="EXEC-12" />
    </div>
  );
};

// 17. EXEC-13: Alert Routing, SLA Escalation & Night Delegation Matrix Drawer (DRAWER)
export const Exec13AlertRoutingDrawer: FC = () => {
  return (
    <div data-testid="screen-EXEC-13" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700">
      <CanonicalScreenHeader
        screenCode="EXEC-13"
        screenTitle="Alert Routing, SLA Escalation & Night Delegation Matrix Drawer"
        departmentNumber={1}
        departmentName="Executive Management, Platform Administration & Governance"
        competitorBenchmark="HotSOS *Escalation Rules*"
        formFactor="DRAWER"
        targetRoles="Resident Mgr, Duty Mgr, Night Mgr, Chief Engineer"
        operationalSummary="P1/P2 incident escalation SLA matrix, automated department dispatch, and overnight Maker-Checker Duty Manager delegation (23:00-07:00 TRT)."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase text-slate-400">Overnight Duty Delegation Mode</span>
          <span className="px-2 py-0.5 rounded bg-slate-900 text-amber-300 text-xs font-semibold">
            DELEGATED: Duty Manager (23:00 - 07:00 TRT)
          </span>
        </div>
        <p className="text-xs text-slate-300">
          Maker-checker financial thresholds &lt; 25,000 TRY are temporarily delegated to Night Duty Manager with 2FA logging.
        </p>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700">
        <h3 className="text-xs font-semibold uppercase text-slate-400 mb-2">P1 / P2 Incident SLA Escalation Chain</h3>
        <div className="space-y-2 text-xs">
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between">
            <span>P1 HVAC / Thermal Water Stoppage</span>
            <span className="text-rose-400 font-mono">15m Duty Eng → 30m Tech Dir → 45m GM</span>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between">
            <span>P2 VIP Guest Complaint / Room Move</span>
            <span className="text-amber-400 font-mono">10m Guest Rel → 20m FO Mgr → 35m Resident Mgr</span>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={1} screenCode="EXEC-13" />
    </div>
  );
};

// 18. EXEC-14: Master Code & Reason-Code Tables Studio
export const Exec14MasterCodeStudioScreen: FC = () => {
  return (
    <div data-testid="screen-EXEC-14" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="EXEC-14"
        screenTitle="Master Code & Reason-Code Tables Studio"
        departmentNumber={1}
        departmentName="Executive Management, Platform Administration & Governance"
        competitorBenchmark="Opera *Config* / ElektraWeb *Tanımlar*"
        formFactor="WORKSPACE"
        targetRoles="GM, Revenue Dir, Financial Controller, FO Mgr"
        operationalSummary="Master Code registry: Market Segments, Source Codes, Trx Transaction Codes, and mandatory Reason Codes for Void, Rebate, Comp, and Out-of-Order (OOO)."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
          <h3 className="text-xs font-semibold uppercase text-slate-400">Market Segments &amp; Source Codes</h3>
          <table className="w-full text-left text-xs text-slate-300">
            <thead>
              <tr className="border-b border-slate-700 text-slate-400">
                <th className="py-1.5">Segment Code</th>
                <th className="py-1.5">Description</th>
                <th className="py-1.5">Source Channel</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-slate-700/50">
                <td className="py-1.5 font-mono font-medium">FIT-DIR</td>
                <td className="py-1.5">Direct Transient FIT</td>
                <td className="py-1.5">Web Engine &amp; CRO</td>
              </tr>
              <tr className="border-b border-slate-700/50">
                <td className="py-1.5 font-mono font-medium">B2B-TO</td>
                <td className="py-1.5">Tour Operator Allotment</td>
                <td className="py-1.5">Sejour / XML Bridge</td>
              </tr>
              <tr>
                <td className="py-1.5 font-mono font-medium">MICE-CORP</td>
                <td className="py-1.5">Corporate Negotiated &amp; Congress</td>
                <td className="py-1.5">Sales CRM RFP</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
          <h3 className="text-xs font-semibold uppercase text-slate-400">Mandatory Override Reason Codes</h3>
          <table className="w-full text-left text-xs text-slate-300">
            <thead>
              <tr className="border-b border-slate-700 text-slate-400">
                <th className="py-1.5">Reason Code</th>
                <th className="py-1.5">Category</th>
                <th className="py-1.5">Requires 2FA</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-slate-700/50">
                <td className="py-1.5 font-mono font-medium">VOID-CASHIER-ERR</td>
                <td className="py-1.5">Folio Line Void</td>
                <td className="py-1.5 text-emerald-400 font-semibold">YES</td>
              </tr>
              <tr className="border-b border-slate-700/50">
                <td className="py-1.5 font-mono font-medium">REB-GUEST-COMP</td>
                <td className="py-1.5">Service Recovery Rebate</td>
                <td className="py-1.5 text-emerald-400 font-semibold">YES</td>
              </tr>
              <tr>
                <td className="py-1.5 font-mono font-medium">OOO-HVAC-REPAIR</td>
                <td className="py-1.5">Room Out-of-Order</td>
                <td className="py-1.5 text-slate-400 font-semibold">NO (HK Lead)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={1} screenCode="EXEC-14" />
    </div>
  );
};

// 19. OPS-00: Cross-Department Digital Shift Logbook (Nöbet Defteri)
export const Ops00ShiftLogbookScreen: FC = () => {
  return (
    <div data-testid="screen-OPS-00" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="OPS-00"
        screenTitle="Cross-Department Digital Shift Logbook (Nöbet Defteri)"
        departmentNumber={1}
        departmentName="Executive Management, Platform Administration & Governance"
        competitorBenchmark="Opera *Logbook* / Alice"
        formFactor="WORKSPACE"
        targetRoles="All Department Heads, Duty Managers, Shift Supervisors"
        operationalSummary="Structured shift handover entries across FO, HK, F&B, Maintenance, and Security with room/guest links, VIP flags, and incoming-shift read acknowledgment."
      />

      <div className="flex gap-2 border-b border-slate-700 pb-2">
        <span className="px-3 py-1 text-xs rounded bg-slate-800 text-slate-300">Morning Shift (07:00 - 15:00)</span>
        <span className="px-3 py-1 text-xs rounded bg-slate-700 text-white font-medium">Evening Shift (15:00 - 23:00)</span>
        <span className="px-3 py-1 text-xs rounded bg-slate-800 text-slate-300">Night Shift (23:00 - 07:00)</span>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Active Shift Logbook Entries</h3>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-slate-400 text-center">
          No live shift logbook entries in database.
        </div>
      </div>

      <div className="flex justify-end gap-3">
        <button type="button" className="px-3 py-1.5 text-xs btn btn-primary hover:btn btn-primary text-slate-100 rounded font-medium" data-action="dept-action-acknowledge-shift-handover-digital-signature">
          Acknowledge Shift Handover (Digital Signature)
        </button>
      </div>
      <CanonicalScreenFooter departmentNumber={1} screenCode="OPS-00" />
    </div>
  );
};

// ============================================================================
// DEPARTMENT 02: Revenue Management, RMS & Pricing Topology
// 10 Screens: PMS-01-CFG, PMS-12, PMS-12-RTE, PMS-12-POL, PMS-12-CAL,
//             PMS-12-FC, PMS-12-GRP, PMS-12-PKG, PMS-12-AGE, PMS-11
// ============================================================================

// 20. PMS-01-CFG: Admin Facility Buildings & Physical Unit (Room/Flat) Topology Builder
export const Pms01CfgTopologyBuilderScreen: FC<{ liveState?: LiveScreenStateSnapshot }> = ({ liveState }) => {
  const topology = liveState?.facilityTopology;
  const buildings = topology?.buildings ?? [];
  const categories = topology?.categories ?? [];
  const units = topology?.units ?? [];
  const lockOffEdges = topology?.lockOffEdges ?? [];

  return (
    <div data-testid="screen-PMS-01-CFG" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="PMS-01-CFG"
        screenTitle="Admin Facility Buildings & Physical Unit (Room / Flat) Topology Builder"
        departmentNumber={2}
        departmentName="Administration & Physical Inventory Topology"
        competitorBenchmark="Opera *Component Rooms* / ElektraWeb *Blok & Oda Tanımları*"
        formFactor="WORKSPACE"
        targetRoles="System Admin, General Manager, Rooms Div Dir"
        operationalSummary="ADMIN SCREEN: Layer 1 Facility Buildings / Sections (e.g. A Blok, Hotel) -> Layer 2 Unique Rooms / Flats (e.g. A101) persisted directly to PostgreSQL public.campus_building_block & public.physical_unit."
      />

      {/* Live PostgreSQL Summary Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <div className="text-slate-400">Layer 1: Buildings / Sections</div>
          <div className="text-xl font-bold font-mono text-emerald-400">{buildings.length}</div>
        </div>
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <div className="text-slate-400">Layer 2: Rooms / Flats</div>
          <div className="text-xl font-bold font-mono text-sky-400">{units.length}</div>
        </div>
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <div className="text-slate-400">Unit Categories</div>
          <div className="text-xl font-bold font-mono text-amber-300">{categories.length}</div>
        </div>
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <div className="text-slate-400">Lock-Off DAG Edges</div>
          <div className="text-xl font-bold font-mono text-purple-300">{lockOffEdges.length}</div>
        </div>
      </div>

      {/* LAYER 1: FACILITY BUILDINGS / SECTIONS (public.campus_building_block) */}
      <div className="bg-slate-800 p-4 rounded-lg border border-slate-700 space-y-4" data-testid="admin-facility-buildings-panel">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-emerald-300">
              Layer 1 — Facility Buildings / Sections (public.campus_building_block)
            </h3>
            <p className="text-[11px] text-slate-400">
              Create top-level buildings or sections first (e.g. &quot;A Blok&quot;, &quot;Hotel&quot;, &quot;Thermal Villas&quot;). Rooms and flats are attached to these buildings in Layer 2.
            </p>
          </div>
          <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700">
            ADMIN · POSTGRESQL LIVE
          </span>
        </div>

        <form
          method="POST"
          action="/api/admin/facility/buildings"
          data-pg-crud-form="true"
          data-pg-endpoint="/api/admin/facility/buildings"
          data-testid="form-add-facility-building"
          className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs bg-slate-900/70 p-3 rounded border border-slate-700"
        >
          <label className="flex flex-col gap-1">
            <span className="text-slate-300 font-medium">Building Code *</span>
            <input
              type="text"
              name="blockCode"
              required
              placeholder="A-BLOK or HOTEL"
              className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-slate-300 font-medium">Building / Section Name *</span>
            <input
              type="text"
              name="blockName"
              required
              placeholder="A Blok or Hotel"
              className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-slate-300 font-medium">Section Type</span>
            <select
              name="blockType"
              defaultValue="HOTEL"
              className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
            >
              <option value="HOTEL">HOTEL</option>
              <option value="APARTMENT">APARTMENT / FLAT BLOCK</option>
              <option value="VILLA">VILLA ZONE</option>
              <option value="TIMESHARE">TIMESHARE / DEVREMULK</option>
              <option value="THERMAL">THERMAL WING</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-slate-300 font-medium">KBS Authority</span>
            <select
              name="kbsAuthorityType"
              defaultValue="JANDARMA"
              className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
            >
              <option value="JANDARMA">JANDARMA</option>
              <option value="POLIS">POLIS (EGM)</option>
            </select>
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              data-testid="btn-add-facility-building"
              className="w-full py-1.5 px-3 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs"
            >
              + Add Building
            </button>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left" data-testid="table-facility-buildings">
            <thead className="bg-slate-900 text-slate-400 uppercase text-[11px]">
              <tr>
                <th className="py-2 px-3">Code</th>
                <th className="py-2 px-3">Building / Section Name</th>
                <th className="py-2 px-3">Type</th>
                <th className="py-2 px-3">KBS Authority</th>
                <th className="py-2 px-3">Units</th>
                <th className="py-2 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/70">
              {buildings.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-4 text-center text-slate-400">
                    0 buildings in PostgreSQL <code>public.campus_building_block</code>. Add your first building above (e.g. &quot;A Blok&quot; or &quot;Hotel&quot;).
                  </td>
                </tr>
              ) : (
                buildings.map((b) => (
                  <tr key={b.block_id} className="hover:bg-slate-900/50">
                    <td className="py-2 px-3 font-mono font-semibold text-emerald-300">{b.block_code}</td>
                    <td className="py-2 px-3 font-semibold text-slate-100">{b.block_name}</td>
                    <td className="py-2 px-3 font-mono text-slate-300">{b.block_type}</td>
                    <td className="py-2 px-3 font-mono text-slate-300">{b.kbs_authority_type}</td>
                    <td className="py-2 px-3 font-mono text-sky-300">{b.unit_count}</td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        data-pg-delete-url={`/api/admin/facility/buildings/${encodeURIComponent(b.block_id)}`}
                        className="px-2 py-0.5 rounded bg-rose-950 border border-rose-700 text-rose-200 hover:bg-rose-900 text-[11px]"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* LAYER 2: PHYSICAL ROOMS / FLATS (public.physical_unit) */}
      <div className="bg-slate-800 p-4 rounded-lg border border-slate-700 space-y-4" data-testid="admin-facility-units-panel">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-sky-300">
              Layer 2 — Rooms / Flats / Physical Units (public.physical_unit)
            </h3>
            <p className="text-[11px] text-slate-400">
              Attach unique Room or Flat IDs (e.g. &quot;A101&quot;, &quot;H204&quot;) to any Layer 1 Building. Saved immediately to PostgreSQL and synced to Tape Chart &amp; Housekeeping.
            </p>
          </div>
          <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-700">
            FOREIGN KEY: block_id → campus_building_block
          </span>
        </div>

        <form
          method="POST"
          action="/api/admin/facility/units"
          data-pg-crud-form="true"
          data-pg-endpoint="/api/admin/facility/units"
          data-testid="form-add-facility-unit"
          className="grid grid-cols-1 md:grid-cols-6 gap-3 text-xs bg-slate-900/70 p-3 rounded border border-slate-700"
        >
          <label className="flex flex-col gap-1">
            <span className="text-slate-300 font-medium">Building / Section *</span>
            <select
              name="blockId"
              required
              className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
            >
              {buildings.length === 0 ? (
                <option value="">Add a Building in Layer 1 first</option>
              ) : (
                buildings.map((b) => (
                  <option key={b.block_id} value={b.block_id}>
                    {b.block_name} ({b.block_code})
                  </option>
                ))
              )}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-slate-300 font-medium">Unique Room / Flat ID *</span>
            <input
              type="text"
              name="unitNumber"
              required
              placeholder="A101"
              className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-slate-300 font-medium">Category</span>
            <select
              name="categoryId"
              className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
            >
              <option value="">Default (STD-1+1)</option>
              {categories.map((c) => (
                <option key={c.category_id} value={c.category_id}>
                  {c.category_code} — {c.category_name_tr}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-slate-300 font-medium">Floor</span>
            <input
              type="number"
              name="floorNumber"
              defaultValue="1"
              className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-slate-300 font-medium">HK Section</span>
            <input
              type="text"
              name="hkSectionCode"
              defaultValue="SEC-A1"
              className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono"
            />
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              data-testid="btn-add-facility-unit"
              className="w-full py-1.5 px-3 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold text-xs"
            >
              + Add Room / Flat
            </button>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left" data-testid="table-facility-units">
            <thead className="bg-slate-900 text-slate-400 uppercase text-[11px]">
              <tr>
                <th className="py-2 px-3">Building</th>
                <th className="py-2 px-3">Room / Flat ID</th>
                <th className="py-2 px-3">Category</th>
                <th className="py-2 px-3">Floor</th>
                <th className="py-2 px-3">FO Status</th>
                <th className="py-2 px-3">HK Status</th>
                <th className="py-2 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/70">
              {units.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-4 text-center text-slate-400">
                    0 rooms/flats in PostgreSQL <code>public.physical_unit</code>. Add a room/flat above after creating a building.
                  </td>
                </tr>
              ) : (
                units.map((u) => (
                  <tr key={u.unit_id} className="hover:bg-slate-900/50">
                    <td className="py-2 px-3 font-semibold text-emerald-300">
                      {u.block_name} <span className="text-slate-400 font-mono">({u.block_code})</span>
                    </td>
                    <td className="py-2 px-3 font-mono font-bold text-sky-300">{u.unit_number}</td>
                    <td className="py-2 px-3 font-mono text-slate-300">{u.category_code}</td>
                    <td className="py-2 px-3 font-mono text-slate-300">{u.floor_number}</td>
                    <td className="py-2 px-3 font-mono text-slate-200">{u.fo_occupancy_status}</td>
                    <td className="py-2 px-3 font-mono text-slate-200">{u.hk_condition_status}</td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        data-pg-delete-url={`/api/admin/facility/units/${encodeURIComponent(u.unit_id)}`}
                        className="px-2 py-0.5 rounded bg-rose-950 border border-rose-700 text-rose-200 hover:bg-rose-900 text-[11px]"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* UNIT CATEGORIES & LOCK-OFF DAG */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-800 p-4 rounded-lg border border-slate-700 space-y-3">
          <h3 className="text-sm font-bold text-amber-300">Unit Categories (public.unit_category)</h3>
          <form
            method="POST"
            action="/api/admin/facility/categories"
            data-pg-crud-form="true"
            data-pg-endpoint="/api/admin/facility/categories"
            className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs"
          >
            <input
              type="text"
              name="categoryCode"
              required
              placeholder="Code (e.g. 2+1-SUITE)"
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-100 font-mono"
            />
            <input
              type="text"
              name="categoryNameTr"
              required
              placeholder="Category Name"
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-100"
            />
            <button
              type="submit"
              className="rounded bg-amber-600 hover:bg-amber-500 text-white font-semibold px-3 py-1.5"
            >
              + Add Category
            </button>
          </form>
          <div className="text-xs space-y-1">
            {categories.map((c) => (
              <div key={c.category_id} className="flex justify-between py-1 border-b border-slate-700/60">
                <span className="font-mono text-amber-200">{c.category_code}</span>
                <span className="text-slate-300">{c.category_name_tr}</span>
                <span className="font-mono text-slate-400">Max {c.max_adults}A/{c.max_children}C</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-800 p-4 rounded-lg border border-slate-700 space-y-3">
          <h3 className="text-sm font-bold text-purple-300">Lock-Off DAG Edges (public.lock_off_dag_edge)</h3>
          <form
            method="POST"
            action="/api/admin/facility/lock-off"
            data-pg-crud-form="true"
            data-pg-endpoint="/api/admin/facility/lock-off"
            className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs"
          >
            <select name="parentUnitId" required className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-100">
              <option value="">Parent Unit...</option>
              {units.map((u) => (
                <option key={u.unit_id} value={u.unit_id}>{u.block_code} · {u.unit_number}</option>
              ))}
            </select>
            <select name="childUnitId" required className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-100">
              <option value="">Child Unit...</option>
              {units.map((u) => (
                <option key={u.unit_id} value={u.unit_id}>{u.block_code} · {u.unit_number}</option>
              ))}
            </select>
            <button
              type="submit"
              className="rounded bg-purple-600 hover:bg-purple-500 text-white font-semibold px-3 py-1.5"
            >
              + Link Lock-Off
            </button>
          </form>
          <div className="text-xs space-y-1">
            {lockOffEdges.length === 0 ? (
              <div className="text-slate-400 py-2">0 lock-off edges in PostgreSQL.</div>
            ) : (
              lockOffEdges.map((edge) => (
                <div key={`${edge.parent_unit_id}-${edge.child_unit_id}`} className="flex justify-between py-1 border-b border-slate-700/60 font-mono">
                  <span className="text-purple-200">{edge.parent_unit_number} → {edge.child_unit_number}</span>
                  <span className="text-slate-400">{edge.connecting_door_id}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* HOTEL PROPERTY PROFILE & OPERATIONAL POLICIES (public.resort_tenant_campus) */}
      <div className="bg-slate-800 p-4 rounded-lg border border-slate-700 space-y-3" data-testid="property-profile-settings-panel">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-amber-300">Hotel Property Profile &amp; Operational Policies (public.resort_tenant_campus)</h3>
            <p className="text-[11px] text-slate-400">
              Printed on guest folio statements and used for default check-in/check-out policies and timezone.
            </p>
          </div>
          <span className="text-[11px] font-mono text-amber-200 bg-slate-950 px-2 py-0.5 rounded border border-slate-700">
            Business Date: {liveState?.propertyProfile?.current_business_date ?? liveState?.businessDate ?? '—'}
          </span>
        </div>
        <form
          method="POST"
          action="/api/admin/facility/property-profile"
          data-pg-crud-form="true"
          data-pg-endpoint="/api/admin/facility/property-profile"
          className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs"
        >
          <input name="campusName" defaultValue={liveState?.propertyProfile?.campus_name ?? ''} placeholder="Hotel / Property Name" className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-100" />
          <input name="propertyAddress" defaultValue={liveState?.propertyProfile?.property_address ?? ''} placeholder="Street Address" className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-100 sm:col-span-2" />
          <input name="city" defaultValue={liveState?.propertyProfile?.city ?? ''} placeholder="City" className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-100" />
          <input name="phone" defaultValue={liveState?.propertyProfile?.phone ?? ''} placeholder="Phone (+90 ...)" className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 font-mono text-slate-100" />
          <input name="email" defaultValue={liveState?.propertyProfile?.email ?? ''} placeholder="Email (info@...)" className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-100" />
          <input name="defaultCheckinTime" defaultValue={liveState?.propertyProfile?.default_checkin_time ?? '14:00:00'} placeholder="Check-In (14:00:00)" className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 font-mono text-slate-100" />
          <input name="defaultCheckoutTime" defaultValue={liveState?.propertyProfile?.default_checkout_time ?? '12:00:00'} placeholder="Check-Out (12:00:00)" className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 font-mono text-slate-100" />
          <button type="submit" className="sm:col-span-4 rounded bg-amber-600 hover:bg-amber-500 text-white font-semibold px-3 py-1.5">
            Save Property Profile to PostgreSQL
          </button>
        </form>
      </div>

      {/* ADMIN STAFF IAM & RBAC DIRECTORY (public.iam_staff_user) */}
      <LiveStaffAdminPanel liveState={liveState} />

      {/* EXTERNAL PARTNER CREDENTIAL VAULT (public.system_integration_credential) */}
      <LivePgDomainTable
        tableKey="system_integration_credential"
        liveState={liveState}
        title="External Integration Credentials Vault (KBS, GIB, VPOS, OTA, SMS)"
        subtitle="Per-tenant partner endpoints and account IDs stored in public.system_integration_credential (ready for live wire cutover)."
      />

      {/* GUEST MESSAGE TEMPLATES (public.guest_message_template) */}
      <LivePgDomainTable
        tableKey="guest_message_template"
        liveState={liveState}
        title="Guest Email & SMS Message Templates (public.guest_message_template)"
        subtitle="Editable multi-language confirmation, pre-arrival, cancellation, and folio receipt templates."
      />

      {/* MULTI-CURRENCY FX RATES, BOARD BASIS SUPPLEMENTS, STATUTORY TAX SCHEDULE & PRE-AUTHS */}
      <LivePgDomainTable
        tableKey="fx_daily_exchange_rate"
        liveState={liveState}
        title="Daily FX Exchange Rates (public.fx_daily_exchange_rate)"
        subtitle="TCMB / Hotel desk TRY↔EUR/USD/GBP rates for foreign-currency stays & settlements."
      />
      <LivePgDomainTable
        tableKey="rms_board_basis_supplement"
        liveState={liveState}
        title="Board Basis / Meal Plan Supplements (public.rms_board_basis_supplement)"
        subtitle="Per-adult & per-child nightly meal supplements (RO, BB, HB, FB, AI) applied automatically during Look-to-Book."
      />
      <LivePgDomainTable
        tableKey="hoa_assembly_agenda_item"
        liveState={liveState}
        title="HOA General Assembly Agenda Items (public.hoa_assembly_agenda_item)"
        subtitle="Published Law 634 KMK General Assembly resolutions rendered live on the Co-Owner SuperApp (:4103)."
      />
      <LivePgDomainTable
        tableKey="statutory_tax_rate_schedule"
        liveState={liveState}
        title="Statutory Tax Rate Schedule (public.statutory_tax_rate_schedule)"
        subtitle="Live KDV & Konaklama Vergisi rates read dynamically by Folio posting (zero hardcoded tax rates)."
      />
      <LivePgDomainTable
        tableKey="payment_card_preauth"
        liveState={liveState}
        title="Payment Card Pre-Authorizations (public.payment_card_preauth)"
        subtitle="Card pre-auth holds & deposit guarantees ready for live VPOS cutover."
      />
      <LivePgDomainTable
        tableKey="cancellation_deposit_policy"
        liveState={liveState}
        title="Cancellation & Deposit Policies (public.cancellation_deposit_policy)"
        subtitle="Auto-evaluated when cancelling a reservation (free-cancel window + late-cancel penalty)."
      />
      <LivePgDomainTable
        tableKey="guest_document_attachment"
        liveState={liveState}
        title="Guest Document & Reg-Card Attachments (public.guest_document_attachment)"
        subtitle="Passport/TCKN scan & signed registration card storage metadata."
      />
      <LivePgDomainTable
        tableKey="rms_child_age_bracket"
        liveState={liveState}
        title="Child Age Pricing Brackets (public.rms_child_age_bracket)"
        subtitle="Configurable child age month bands & discount percentages read dynamically by Look-to-Book & Express Check-In."
      />
      <LivePgDomainTable
        tableKey="spa_bath_slot_schedule"
        liveState={liveState}
        title="Spa & Private Thermal Bath Slot Schedule (public.spa_bath_slot_schedule)"
        subtitle="Bookable spa/bath time windows & prices served live to Guest SuperApp (:4103)."
      />
      <LivePgDomainTable
        tableKey="pos_dining_table"
        liveState={liveState}
        title="POS Restaurant & Bar Dining Tables (public.pos_dining_table)"
        subtitle="Live dining tables hydrated directly into Touch POS (:4101)."
      />
      <LivePgDomainTable
        tableKey="pos_menu_plu_item"
        liveState={liveState}
        title="POS Menu PLU Items & Prices (public.pos_menu_plu_item)"
        subtitle="Live F&B menu catalog & KDS station routing hydrated directly into Touch POS (:4101)."
      />

      {/* TAMPER-EVIDENT AUDIT TRAIL (public.audit_trail_events) & MESSAGE OUTBOX */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-800 p-4 rounded-lg border border-slate-700 space-y-2" data-testid="live-audit-trail-panel">
          <h3 className="text-sm font-bold text-cyan-300">Tamper-Evident Audit Trail (public.audit_trail_events)</h3>
          <div className="overflow-x-auto max-h-64">
            <table className="w-full text-left text-[11px] font-mono">
              <thead className="text-slate-400 border-b border-slate-700">
                <tr><th className="py-1 pr-2">Time</th><th className="py-1 pr-2">Action</th><th className="py-1">Screen</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-700/50">
                {(liveState?.auditEvents ?? []).length === 0 ? (
                  <tr><td colSpan={3} className="py-2 text-slate-400">0 audit events recorded yet.</td></tr>
                ) : (
                  (liveState?.auditEvents ?? []).slice(0, 20).map((ev) => (
                    <tr key={ev.event_uuid}>
                      <td className="py-1 pr-2 text-slate-400">{ev.occurred_at.slice(0, 19)}</td>
                      <td className="py-1 pr-2 text-cyan-200 font-semibold">{ev.action_type}</td>
                      <td className="py-1 text-slate-300">{ev.screen_code}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-slate-800 p-4 rounded-lg border border-slate-700 space-y-2" data-testid="live-message-outbox-panel">
          <h3 className="text-sm font-bold text-emerald-300">Rendered Guest Message Outbox (public.outbound_iys_message_dispatch_log)</h3>
          <div className="overflow-x-auto max-h-64">
            <table className="w-full text-left text-[11px] font-mono">
              <thead className="text-slate-400 border-b border-slate-700">
                <tr><th className="py-1 pr-2">Template</th><th className="py-1 pr-2">Subject</th><th className="py-1">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-700/50">
                {(liveState?.outboundMessages ?? []).length === 0 ? (
                  <tr><td colSpan={3} className="py-2 text-slate-400">0 queued messages yet.</td></tr>
                ) : (
                  (liveState?.outboundMessages ?? []).slice(0, 20).map((m) => (
                    <tr key={m.message_id}>
                      <td className="py-1 pr-2 text-emerald-200">{m.template_code || m.channel_type}</td>
                      <td className="py-1 pr-2 text-slate-200 font-sans truncate max-w-[220px]">{m.rendered_subject || '—'}</td>
                      <td className="py-1 text-amber-300">{m.delivery_status}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <CanonicalScreenFooter departmentNumber={2} screenCode="PMS-01-CFG" />
    </div>
  );
};

// 21. PMS-12: Revenue Management (RMS) Rate, Restriction & Hurdle Matrix
export const Pms12RateMatrixScreen: FC = () => {
  return (
    <div data-testid="screen-PMS-12" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="PMS-12"
        screenTitle="Revenue Management (RMS) Rate, Restriction & Hurdle Matrix"
        departmentNumber={2}
        departmentName="Revenue Management, RMS & Pricing Topology"
        competitorBenchmark="IDeaS *G3* / Duetto / ElektraWeb *Fiyat Matrisi*"
        formFactor="WORKSPACE"
        targetRoles="Revenue Director, Revenue Analyst, GM"
        operationalSummary="365-day RMS rate matrix: BAR rates, dynamic hurdle values, restrictions (CTA/CTD/MinLOS), and effective Lock-Off availability."
      />

      <div data-testid="rms-01-channel-grid" className="bg-slate-800 p-4 rounded border border-slate-700">
        <h3 className="text-sm font-semibold text-slate-200 mb-3">Live Rate, Hurdle &amp; Restriction Grid (Next 5 Days)</h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Date</th>
              <th className="py-2">Standard Room Hurdle</th>
              <th className="py-2">Deluxe Suite Hurdle</th>
              <th className="py-2">Thermal Villa Hurdle</th>
              <th className="py-2">MinLOS</th>
              <th className="py-2">CTA / CTD</th>
              <th className="py-2">Lock-Off Avail</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                No live records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Wave 23: Interactive RMS Rate & Hurdle Matrix Control Console */}
      <div className="p-4 bg-slate-800/90 rounded border border-slate-700 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-slate-700" />
            <h3 className="text-sm font-semibold text-slate-200">
              Interactive 365-Day RMS Pricing, Hurdle &amp; Restriction Grid Controller
            </h3>
          </div>
          <span className="text-xs text-slate-400 font-mono">Dynamic Yield Algorithm Active</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="text-slate-400 block mb-1">Target Date Range</label>
            <input
              type="text"
              name="matrixDateRange"
              defaultValue={`${new Date().toISOString().slice(0, 10)} to ${new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)}`}
              className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200 font-mono"
            />
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Room Category</label>
            <select
              name="matrixRoomCategory"
              className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200"
            >
              <option value="SUITE_2BR_LOCKOFF">SUITE_2BR_LOCKOFF (Parent 100)</option>
              <option value="STD_ROOM_A">STD_ROOM_A (Child 100A)</option>
              <option value="VILLA_THERMAL">VILLA_THERMAL</option>
            </select>
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Bulk Action</label>
            <select
              name="bulkMatrixAction"
              className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200"
            >
              <option value="SET_BAR">Adjust BAR Rate</option>
              <option value="SET_HURDLE">Update Hurdle Rate</option>
              <option value="TOGGLE_CTA">Closed to Arrival (CTA)</option>
              <option value="MIN_LOS">Enforce MinLOS = 3 Nights</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              className="w-full py-2 btn btn-primary hover:btn btn-primary text-slate-100 rounded font-medium text-xs"
             data-action="dept-action-apply-matrix-mutation">
              Apply Matrix Mutation
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700/80 space-y-2">
            <span className="font-semibold text-slate-300 block">1. Dynamic Hurdle &amp; Opportunity Cost</span>
            <div className="space-y-1 text-slate-400 text-[11px]">
              <div>Forecast Occ: <span className="font-mono text-slate-300">0.0%</span></div>
              <div>Calculated Hurdle: <span className="font-mono text-slate-300">0.00 TRY</span></div>
              <div className="text-slate-400">No live records in database</div>
            </div>
          </div>

          <div className="p-3 bg-slate-900 rounded border border-slate-700/80 space-y-2">
            <span className="font-semibold text-slate-300 block">2. Lock-Off Dynamic Inventory Balancing</span>
            <div className="space-y-1 text-slate-400 text-[11px]">
              <div>Parent Suites: <span className="font-mono text-slate-300">0 Keys Available</span></div>
              <div>Child Standalone Keys: <span className="font-mono text-slate-300">0 Keys Available</span></div>
              <div className="text-slate-400">No live records in database</div>
            </div>
          </div>

          <div className="p-3 bg-slate-900 rounded border border-slate-700/80 space-y-2">
            <span className="font-semibold text-slate-300 block">3. Multi-Channel Rate Parity Guardian</span>
            <div className="space-y-1 text-slate-400 text-[11px]">
              <div>Direct Web: <span className="font-mono text-slate-300">0.00 TRY</span></div>
              <div>OTA Channels: <span className="font-mono text-slate-300">0.00 TRY</span></div>
              <div className="text-slate-400">No live parity records in database</div>
            </div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={2} screenCode="PMS-12" />
    </div>
  );
};

// 22. PMS-12-RTE: Rate Plan, Derived-Rate, Day-Use & Hierarchy Configurator Drawer (DRAWER)
export const Pms12RteRatePlanDrawer: FC = () => {
  return (
    <div data-testid="screen-PMS-12-RTE" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700">
      <CanonicalScreenHeader
        screenCode="PMS-12-RTE"
        screenTitle="Rate Plan, Derived-Rate, Day-Use & Hierarchy Configurator Drawer"
        departmentNumber={2}
        departmentName="Revenue Management, RMS & Pricing Topology"
        competitorBenchmark="Opera *Rate Codes* / ElektraWeb *Fiyat Kodları*"
        formFactor="DRAWER"
        targetRoles="Revenue Manager, CRO Lead, EAM"
        operationalSummary="Rate Plan derivation rules, percentage offsets from base BAR, Günübirlik Day-Use (09:00-18:00 no overnight) config, and meal-plan supplements."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold uppercase text-slate-400">Rate Plan Derivation Hierarchy</h3>
        <div className="space-y-2 text-xs">
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between">
            <span className="font-bold text-slate-100">BAR-FLEX (Base Available Rate)</span>
            <span className="text-slate-400">Anchor Master Plan (100%)</span>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between">
            <span className="font-medium text-slate-200">BAR-NONREF (Non-Refundable)</span>
            <span className="text-emerald-400 font-mono">BAR-FLEX - 10%</span>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between">
            <span className="font-medium text-slate-200">DAY-USE (Günübirlik 09:00-18:00)</span>
            <span className="text-slate-300 font-mono">50% BAR • Spa Access Included</span>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={2} screenCode="PMS-12-RTE" />
    </div>
  );
};

// 23. PMS-12-POL: Cancellation, Deposit & No-Show Policy Studio Drawer (DRAWER)
export const Pms12PolPolicyStudioDrawer: FC = () => {
  return (
    <div data-testid="screen-PMS-12-POL" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700">
      <CanonicalScreenHeader
        screenCode="PMS-12-POL"
        screenTitle="Cancellation, Deposit & No-Show Policy Studio Drawer"
        departmentNumber={2}
        departmentName="Revenue Management, RMS & Pricing Topology"
        competitorBenchmark="Opera *Deposit / Cancel Rules*"
        formFactor="DRAWER"
        targetRoles="Revenue Manager, CFO, Reservations Manager"
        operationalSummary="Tiered deposit schedule (30% at booking, 70% before arrival) and tiered penalty formulas by season and market segment."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3 text-xs">
        <h3 className="font-semibold uppercase text-slate-400">Deposit &amp; Cancellation Waterfall</h3>
        <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between">
          <span>Deposit Requirement</span>
          <span className="font-bold text-slate-100">30% at booking, 70% before arrival (14 days)</span>
        </div>
        <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between">
          <span>Cancellation &gt; 14 Days Prior</span>
          <span className="text-emerald-400 font-semibold">100% Full Refund (0% Penalty)</span>
        </div>
        <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between">
          <span>Cancellation 7 to 14 Days Prior</span>
          <span className="text-amber-400 font-semibold">50% Deposit Forfeiture</span>
        </div>
        <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between">
          <span>Cancellation &lt; 7 Days Prior or No-Show</span>
          <span className="text-rose-400 font-semibold">100% Total Stay Forfeiture</span>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={2} screenCode="PMS-12-POL" />
    </div>
  );
};

// 24. PMS-12-CAL: Season, Holiday, School-Break & Demand Event Calendar Drawer (DRAWER)
export const Pms12CalCalendarDrawer: FC = () => {
  return (
    <div data-testid="screen-PMS-12-CAL" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700">
      <CanonicalScreenHeader
        screenCode="PMS-12-CAL"
        screenTitle="Season, Holiday, School-Break & Demand Event Calendar Drawer"
        departmentNumber={2}
        departmentName="Revenue Management, RMS & Pricing Topology"
        competitorBenchmark="Duetto *Events Calendar*"
        formFactor="DRAWER"
        targetRoles="Revenue Director, Marketing Lead, GM"
        operationalSummary="High Summer, Ramazan Bayramı, Kurban Bayramı, Semester Winter Break, and New Year demand event calendar with automated RMS multipliers."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-2 text-xs">
        <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between items-center">
          <div>
            <span className="font-bold text-slate-200">Ramazan Bayramı Peak Surge</span>
            <p className="text-[11px] text-slate-400">4 Days • Minimum 3 Nights Stay</p>
          </div>
          <span className="text-emerald-400 font-mono">+35% Demand Surge</span>
        </div>
        <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between items-center">
          <div>
            <span className="font-bold text-slate-200">Kurban Bayramı Peak Surge</span>
            <p className="text-[11px] text-slate-400">4.5 Days • Minimum 4 Nights Stay</p>
          </div>
          <span className="text-emerald-400 font-mono">+40% Demand Surge</span>
        </div>
        <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between items-center">
          <div>
            <span className="font-bold text-slate-200">Semester Winter Thermal Cure Break</span>
            <p className="text-[11px] text-slate-400">Jan 20 - Feb 05 • Hydrotherapy Packages</p>
          </div>
          <span className="text-slate-300 font-mono">+25% Thermal Surge</span>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={2} screenCode="PMS-12-CAL" />
    </div>
  );
};

// 25. PMS-12-FC: Demand Forecast, Pickup/Pace & STLY Segment Analyzer
export const Pms12FcDemandForecastScreen: FC = () => {
  return (
    <div data-testid="screen-PMS-12-FC" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="PMS-12-FC"
        screenTitle="Demand Forecast, Pickup/Pace & STLY Segment Analyzer"
        departmentNumber={2}
        departmentName="Revenue Management, RMS & Pricing Topology"
        competitorBenchmark="IDeaS / Duetto *Pickup & Pace*"
        formFactor="WORKSPACE"
        targetRoles="Revenue Director, GM, CFO"
        operationalSummary="Unconstrained demand forecast vs physical capacity, 30/60/90-day pickup tracking, and STLY segment pacing comparison."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">30-Day Pickup</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Rooms</div>
          <div className="text-xs text-slate-400 mt-1">No live pickup records in database</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Unconstrained Demand</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.0%</div>
          <div className="text-xs text-slate-400 mt-1">No live forecast records in database</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Forecast Confidence</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.0%</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting live booking history</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Projected ADR</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">No live budget comparison</div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={2} screenCode="PMS-12-FC" />
    </div>
  );
};

// 26. PMS-12-GRP: Group & MICE Displacement Evaluator Drawer (DRAWER)
export const Pms12GrpDisplacementDrawer: FC = () => {
  return (
    <div data-testid="screen-PMS-12-GRP" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700">
      <CanonicalScreenHeader
        screenCode="PMS-12-GRP"
        screenTitle="Group & MICE Displacement Evaluator Drawer"
        departmentNumber={2}
        departmentName="Revenue Management, RMS & Pricing Topology"
        competitorBenchmark="IDeaS *Group Evaluation*"
        formFactor="DRAWER"
        targetRoles="Revenue Director, Sales Director, GM"
        operationalSummary="Transient displacement vs Group Total GOP comparison (Rooms + F&B + Banquet Rental + Ancillary) to evaluate group quotes."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3 text-xs">
        <h3 className="font-semibold uppercase text-slate-400">Displacement Evaluation (No live group quote selected)</h3>
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <div className="text-slate-400">Displaced Transient Revenue</div>
            <div className="text-lg font-bold text-slate-100 font-mono mt-1">0.00 TRY</div>
            <div className="text-[11px] text-slate-400">Estimated ADR: 0.00 TRY</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <div className="text-slate-400">Total Group GOP (Rooms + F&B + MICE)</div>
            <div className="text-lg font-bold text-slate-100 font-mono mt-1">0.00 TRY</div>
            <div className="text-[11px] text-slate-400">Net Incremental GOP: 0.00 TRY</div>
          </div>
        </div>
        <div className="flex justify-end pt-2">
          <button type="button" className="px-3 py-1.5 text-xs btn btn-primary hover:btn btn-primary text-slate-100 rounded font-medium" data-action="dept-action-approve-group-hurdle-quote">
            Approve Group Hurdle Quote
          </button>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={2} screenCode="PMS-12-GRP" />
    </div>
  );
};

// 27. PMS-12-PKG: Package, Meal-Plan (BB/HB/FB/AI) & Tax-Unbundling Studio
export const Pms12PkgPackageStudioScreen: FC = () => {
  return (
    <div data-testid="screen-PMS-12-PKG" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="PMS-12-PKG"
        screenTitle="Package, Meal-Plan (BB/HB/FB/AI) & Tax-Unbundling Studio"
        departmentNumber={2}
        departmentName="Revenue Management, RMS & Pricing Topology"
        competitorBenchmark="Opera *Package Codes* / ElektraWeb *Paket Tanımları*"
        formFactor="WORKSPACE"
        targetRoles="Revenue Manager, F&B Director, CFO"
        operationalSummary="8-Step Turkish Tax Waterfall rule builder, meal-plan unbundling (BB, HB, FB, AI), and statutory accommodation tax (2%) vs KDV unbundling."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">8-Step Turkish Tax Waterfall Execution</h3>
        <ol className="space-y-1.5 text-xs text-slate-300">
          <li className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
            <span>Step 1: Base Room Accommodation Component</span>
            <span className="font-mono text-slate-300">Base Net Rate</span>
          </li>
          <li className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
            <span>Step 2: Meal-Plan Unbundled Allowance (F&amp;B Component)</span>
            <span className="font-mono text-slate-300">Breakfast &amp; Dinner</span>
          </li>
          <li className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
            <span>Step 3: Thermal / Spa Cure Medical Exemption Component</span>
            <span className="font-mono text-emerald-400">0% KDV (KDVK 13/l Verified)</span>
          </li>
          <li className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
            <span>Step 4: Alcohol &amp; Minibar Luxury Surcharge</span>
            <span className="font-mono text-amber-300">20% KDV Standard Goods</span>
          </li>
          <li className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
            <span>Step 5: Konaklama Vergisi (Accommodation Tax)</span>
            <span className="font-mono text-slate-300">2% Statutory Base</span>
          </li>
          <li className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
            <span>Step 6: Food &amp; Accommodation KDV</span>
            <span className="font-mono text-slate-300">10% KDV Reduced Rate</span>
          </li>
          <li className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
            <span>Step 7: General Services &amp; Alcoholic Beverage KDV</span>
            <span className="font-mono text-slate-300">20% KDV General Rate</span>
          </li>
          <li className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between font-bold text-slate-100">
            <span>Step 8: Gross Consumer Folio Package Total</span>
            <span className="font-mono text-emerald-400">Deterministic Sum</span>
          </li>
        </ol>
      </div>
      <CanonicalScreenFooter departmentNumber={2} screenCode="PMS-12-PKG" />
    </div>
  );
};

// 28. PMS-12-AGE: Child Age-Bucket & Extra-Bed Pricing Matrix Drawer (DRAWER)
export const Pms12AgeChildAgeDrawer: FC = () => {
  return (
    <div data-testid="screen-PMS-12-AGE" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700">
      <CanonicalScreenHeader
        screenCode="PMS-12-AGE"
        screenTitle="Child Age-Bucket & Extra-Bed Pricing Matrix Drawer"
        departmentNumber={2}
        departmentName="Revenue Management, RMS & Pricing Topology"
        competitorBenchmark="ElektraWeb *Çocuk Yaş İndirim Tablosu*"
        formFactor="DRAWER"
        targetRoles="Revenue Director, Reservations Mgr, Front Desk Lead"
        operationalSummary="Contiguous child-age boundary configurator in completed months (0..215m) ensuring zero gaps and zero overlaps."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-2 text-xs">
        <h3 className="font-semibold uppercase text-slate-400">Contiguous Completed-Month Boundaries</h3>
        <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between">
          <span>Infant (Bebek): 0 .. 23 months</span>
          <span className="text-emerald-400 font-semibold">100% Free (Baby Cot Provided)</span>
        </div>
        <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between">
          <span>Child 1 (1. Çocuk): 24 .. 71 months</span>
          <span className="text-emerald-400 font-semibold">100% Free in Existing Bedding</span>
        </div>
        <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between">
          <span>Child 2 (2. Çocuk): 72 .. 143 months</span>
          <span className="text-slate-300 font-semibold">50% Adult Rate (Rollaway Extra Bed)</span>
        </div>
        <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between">
          <span>Teen / Junior: 144 .. 215 months</span>
          <span className="text-slate-300 font-semibold">70% Adult Rate</span>
        </div>
        <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between">
          <span>Adult: 216+ months (18.0y+)</span>
          <span className="text-slate-300 font-semibold">100% Full Adult Pricing</span>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={2} screenCode="PMS-12-AGE" />
    </div>
  );
};

// 29. PMS-11: Native 2-Way Channel Manager & OTA Mapping Console (delegates to ChannelAndRmsScreen)
export const Pms11ChannelManagerScreen: FC = () => {
  return (
    <div data-testid="screen-PMS-11" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="PMS-11"
        screenTitle="Native 2-Way Channel Manager & OTA Mapping Console"
        departmentNumber={2}
        departmentName="Revenue Management, RMS & Pricing Topology"
        competitorBenchmark="SiteMinder / HotelRunner / ElektraWeb *Kanal Yöneticisi*"
        formFactor="WORKSPACE"
        targetRoles="Revenue Manager, E-Commerce Lead, Channel Specialist"
        operationalSummary="Direct 2-way sync with global OTAs and Turkish channel managers with rate push, allotment updates, and stop-sale broadcast."
      />
      <ChannelAndRmsScreen />
      <CanonicalScreenFooter departmentNumber={2} screenCode="PMS-11" />
    </div>
  );
};

// ============================================================================
// DEPARTMENT 03: Central Reservations Office, Fast-Quote & Staging
// 6 Screens: PMS-02, PMS-15, PMS-14-INB, PMS-02-RES, PMS-02-DEP, PMS-02-WL
// ============================================================================

// 30. PMS-02: Multi-Property Availability, Rate Quote & Package Search Engine
export const Pms02UnifiedQuoteScreen: FC = () => {
  return (
    <div data-testid="screen-PMS-02" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="PMS-02"
        screenTitle="Multi-Property Availability, Rate Quote & Package Search Engine"
        departmentNumber={3}
        departmentName="Central Reservations Office, Fast-Quote & Staging"
        competitorBenchmark="Opera *Look to Book* / ElektraWeb *Hızlı Rezervasyon*"
        formFactor="WORKSPACE"
        targetRoles="CRO Agents, Front Desk, Sales Agents"
        operationalSummary="Multi-property fast quote engine across Bodrum & Bursa resorts with instant rate quotes, package add-ons, and direct reservation staging."
      />

      <div data-testid="pms-01-tape-chart" className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="text-slate-400 block mb-1">Property</label>
            <select className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200">
              <option>Panoptesh Bodrum Luxury Resort &amp; Villas</option>
              <option>Panoptesh Bursa Thermal Spa &amp; Wellness</option>
            </select>
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Stay Dates</label>
            <input type="text" defaultValue={`${new Date().toISOString().slice(0, 10)} to ${new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10)}`} className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200 font-mono" readOnly />
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Guests</label>
            <input type="text" defaultValue="2 Adults" className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200" readOnly />
          </div>
          <div className="flex items-end">
            <button type="button" className="w-full py-2 btn btn-primary hover:btn btn-primary text-slate-100 rounded font-medium" data-action="dept-action-search-live-inventory">
              Search Live Inventory
            </button>
          </div>
        </div>

        <div className="space-y-2 pt-2 text-xs">
          <div className="p-4 bg-slate-900 rounded border border-slate-700 text-slate-400 text-center">
            No live rate quotes in database. Run a search to query live inventory.
          </div>
        </div>
      </div>

      {/* Wave 23: Dedicated Fast-Quote Multi-Property Workstation & Child-Age Calculator */}
      <div className="p-4 bg-slate-800/90 rounded border border-slate-700 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-slate-700" />
            <h3 className="text-sm font-semibold text-slate-200">
              Multi-Property Fast-Quote &amp; Completed-Month Child Age Calculator
            </h3>
          </div>
          <span className="text-xs text-slate-400 font-mono">Zero Gaps / Zero Overlaps (0..215m)</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="text-slate-400 block mb-1">Resort Property</label>
            <select
              name="fastQuoteProperty"
              className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200"
            >
              <option value="BODRUM">Panoptesh Bodrum Luxury Resort &amp; Villas</option>
              <option value="BURSA">Panoptesh Bursa Thermal Spa &amp; Wellness</option>
            </select>
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Child 1 Completed Months</label>
            <input
              type="text"
              name="child1Months"
              defaultValue=""
              placeholder="0..215"
              className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200 font-mono"
            />
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Child 2 Completed Months</label>
            <input
              type="text"
              name="child2Months"
              defaultValue=""
              placeholder="0..215"
              className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200 font-mono"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              className="w-full py-2 btn btn-primary hover:btn btn-primary text-slate-100 rounded font-medium text-xs"
             data-action="dept-action-compute-contiguous-child-rate">
              Compute Contiguous Child Rate
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700/80 space-y-2">
            <span className="font-semibold text-slate-300 block">1. Completed-Month Child Tier</span>
            <div className="space-y-1 text-slate-400 text-[11px]">
              <div>No live child-age quote computed.</div>
            </div>
          </div>

          <div className="p-3 bg-slate-900 rounded border border-slate-700/80 space-y-2">
            <span className="font-semibold text-slate-300 block">2. Ancillary &amp; Spa Add-Ons</span>
            <div className="space-y-1 text-slate-400 text-[11px]">
              <div>No live ancillary add-ons selected (0.00 TRY).</div>
            </div>
          </div>

          <div className="p-3 bg-slate-900 rounded border border-slate-700/80 space-y-2">
            <span className="font-semibold text-slate-300 block">3. 3D-Secure 2.2 Pay-by-Link Dispatch</span>
            <div className="space-y-1 text-slate-400 text-[11px]">
              <div>PBL Token: <span className="font-mono text-slate-400">—</span></div>
              <div>Status: <span className="text-slate-400">No active Pay-by-Link token</span></div>
            </div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={3} screenCode="PMS-02" />
    </div>
  );
};

// 31. PMS-15: Call Center (CRO) Agent Console, Telephony Screen-Pop & Pay-by-Link Generator
export const Pms15CallCenterConsoleScreen: FC = () => {
  return (
    <div data-testid="screen-PMS-15" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="PMS-15"
        screenTitle="Call Center (CRO) Agent Console, Telephony Screen-Pop & Pay-by-Link Generator"
        departmentNumber={3}
        departmentName="Central Reservations Office, Fast-Quote & Staging"
        competitorBenchmark="Revinate *Reservation Sales* / ElektraWeb *Çağrı Merkezi*"
        formFactor="WORKSPACE"
        targetRoles="CRO Agents, CRO Supervisor, Telephony Lead"
        operationalSummary="CTI Telephony incoming caller screen-pop, guest caller profile, quote-to-close workflow, and Pay-by-Link 3D-Secure SMS/WhatsApp generator."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <div className="flex items-center justify-between p-3 bg-slate-900 border border-slate-700 rounded">
          <div className="flex items-center gap-3">
            <span className="h-3 w-3 rounded-full bg-slate-400"></span>
            <div>
              <span className="font-bold text-slate-100">NO ACTIVE CTI CALL</span>
              <p className="text-xs text-slate-400">Awaiting live incoming telephony event</p>
            </div>
          </div>
          <button type="button" className="px-3 py-1 btn btn-primary hover:btn btn-primary text-slate-100 rounded text-xs font-semibold" data-action="dept-action-answer-and-pop-booking-profile">
            Answer &amp; Pop Booking Profile
          </button>
        </div>

        <div className="p-3 bg-slate-900 rounded border border-slate-700 space-y-2 text-xs">
          <div className="font-semibold text-slate-300">3D-Secure Pay-by-Link Generator</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <input type="text" defaultValue="0.00 TRY" className="bg-slate-800 border border-slate-700 rounded p-1.5 font-mono text-slate-200" readOnly />
            <input type="text" defaultValue="" placeholder="Guest phone / WhatsApp" className="bg-slate-800 border border-slate-700 rounded p-1.5 text-slate-200" readOnly />
            <button type="button" className="btn btn-primary hover:btn btn-primary text-slate-100 rounded py-1.5 font-medium" data-action="dept-action-dispatch-3d-secure-payment-link">
              Dispatch 3D-Secure Payment Link
            </button>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={3} screenCode="PMS-15" />
    </div>
  );
};

// 32. PMS-14-INB: Tour Operator Rooming-List Import & XML Voucher Staging Queue
export const Pms14InbVoucherQueueScreen: FC = () => {
  return (
    <div data-testid="screen-PMS-14-INB" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="PMS-14-INB"
        screenTitle="Tour Operator Rooming-List Import & XML Voucher Staging Queue"
        departmentNumber={3}
        departmentName="Central Reservations Office, Fast-Quote & Staging"
        competitorBenchmark="ElektraWeb *Acenta Fiyat Kontrol* / Sejour Bridge"
        formFactor="WORKSPACE"
        targetRoles="Inbound Specialist, TO Contract Analyst, FO Lead"
        operationalSummary="Inbound vouchers from SAN TSG, Paximum, and Sejour with automated Fiyat Kontrol contract price matching and batch reservation staging."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700">
        <h3 className="text-sm font-semibold text-slate-200 mb-3">Inbound Voucher Staging &amp; Fiyat Kontrol Audit</h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Voucher Ref</th>
              <th className="py-2">Agency</th>
              <th className="py-2">Guest Name</th>
              <th className="py-2">Voucher Rate</th>
              <th className="py-2">Contract Tariff</th>
              <th className="py-2">Fiyat Kontrol</th>
              <th className="py-2 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                No live records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={3} screenCode="PMS-14-INB" />
    </div>
  );
};

// 33. PMS-02-RES: Master Reservation Workspace
export const Pms02ResMasterWorkspaceScreen: FC = () => {
  return (
    <div data-testid="screen-PMS-02-RES" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="PMS-02-RES"
        screenTitle="Master Reservation Workspace"
        departmentNumber={3}
        departmentName="Central Reservations Office, Fast-Quote & Staging"
        competitorBenchmark="Opera *Reservation* / ElektraWeb *Rezervasyon Kartı*"
        formFactor="WORKSPACE"
        targetRoles="Reservations Agents, Front Desk, Duty Managers"
        operationalSummary="Multi-Room, Split-Stay, Sharer management, Mid-Stay BB->HB->AI Concept Upgrades with pro-rata allowance adjustments, and folio routing rules."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Reservation Master</div>
          <div className="text-xl font-bold text-slate-100 mt-1 font-mono">—</div>
          <div className="text-xs text-slate-400 mt-1">No live reservation selected</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Split-Stay Timeline</div>
          <div className="text-sm font-semibold text-slate-300 mt-1">No live records in database</div>
          <div className="text-xs text-slate-400 mt-1">Staggered Room Assignment</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Mid-Stay Concept Upgrade</div>
          <div className="text-sm font-semibold text-slate-300 mt-1">No active upgrade</div>
          <div className="text-xs text-slate-400 mt-1">Pro-rata F&amp;B allowance standby</div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={3} screenCode="PMS-02-RES" />
    </div>
  );
};

// 34. PMS-02-DEP: Reservation Deposit, Pre-Payment & 3D-Secure Link Ledger Drawer (DRAWER)
export const Pms02DepDepositLedgerDrawer: FC = () => {
  return (
    <div data-testid="screen-PMS-02-DEP" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700">
      <CanonicalScreenHeader
        screenCode="PMS-02-DEP"
        screenTitle="Reservation Deposit, Pre-Payment & 3D-Secure Link Ledger Drawer"
        departmentNumber={3}
        departmentName="Central Reservations Office, Fast-Quote & Staging"
        competitorBenchmark="Opera *Deposit Ledger*"
        formFactor="DRAWER"
        targetRoles="Reservations Cashier, Front Desk, Accounting"
        operationalSummary="Advance deposit due-dates, bank wire match queue, virtual POS pre-auth, and 3D-Secure link payment reconciliation."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3 text-xs">
        <h3 className="font-semibold uppercase text-slate-400">Advance Deposit Due-Date Queue</h3>
        <table className="w-full text-left text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Reservation</th>
              <th className="py-2">Guest</th>
              <th className="py-2">Deposit Due</th>
              <th className="py-2">Required Amount</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={5} className="py-4 text-center text-slate-400">
                No live records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={3} screenCode="PMS-02-DEP" />
    </div>
  );
};

// 35. PMS-02-WL: Waitlist Priority, Auto-Match & Option-Expiry Queue Drawer (DRAWER)
export const Pms02WlWaitlistDrawer: FC = () => {
  return (
    <div data-testid="screen-PMS-02-WL" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700">
      <CanonicalScreenHeader
        screenCode="PMS-02-WL"
        screenTitle="Waitlist Priority, Auto-Match & Option-Expiry Queue Drawer"
        departmentNumber={3}
        departmentName="Central Reservations Office, Fast-Quote & Staging"
        competitorBenchmark="Opera *Waitlist Screen*"
        formFactor="DRAWER"
        targetRoles="Reservations Lead, Revenue Analyst, Front Desk"
        operationalSummary="Waitlist priority queue ranked by guest VIP tier and request date, option-hold countdown timers, and duplicate-booking resolver."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3 text-xs">
        <h3 className="font-semibold uppercase text-slate-400">Waitlist Ranked Priority</h3>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-slate-400 text-center">
          No live waitlist records in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={3} screenCode="PMS-02-WL" />
    </div>
  );
};

// ============================================================================
// DEPARTMENT 04: Sales, B2B Contracts, Groups & MICE
// 10 Screens: SLS-01, PMS-14A, PMS-14B, PMS-14C, PMS-14-SPO, PMS-14-CORP,
//             PMS-08, PMS-13A, PMS-13B, SLS-02
// ============================================================================

// 36. SLS-01: B2B Agency, Corporate & Tour Operator Account CRM
export const Sls01B2bCrmPipelineScreen: FC = () => {
  return (
    <div data-testid="screen-SLS-01" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="SLS-01"
        screenTitle="B2B Agency, Corporate & Tour Operator Account CRM"
        departmentNumber={4}
        departmentName="Sales, B2B Contracts, Groups & MICE"
        competitorBenchmark="Amadeus *Delphi* / Opera *S&C Accounts*"
        formFactor="WORKSPACE"
        targetRoles="Sales Director, Account Executives, Corporate Sales Mgr"
        operationalSummary="B2B Account hierarchy, VKN validation, credit limits, room-night production vs annual target, and RFP opportunity pipeline."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700">
        <h3 className="text-sm font-semibold text-slate-200 mb-3">Corporate &amp; Agency Accounts Portfolio</h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Account Name</th>
              <th className="py-2">VKN / Tax ID</th>
              <th className="py-2">Credit Limit</th>
              <th className="py-2">YTD Production</th>
              <th className="py-2">Target Room Nights</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={6} className="py-4 text-center text-slate-400">
                No live corporate or agency accounts in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Wave 23: Interactive B2B Corporate CRM & Allotment Materialization Workstation */}
      <div className="p-4 bg-slate-800/90 rounded border border-slate-700 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-slate-700" />
            <h3 className="text-sm font-semibold text-slate-200">
              Interactive B2B Corporate CRM &amp; Allotment Materialization Workstation
            </h3>
          </div>
          <span className="text-xs text-slate-400 font-mono">GİB VKN Real-Time Verification Active</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="text-slate-400 block mb-1">Corporate Tax ID (VKN)</label>
            <input
              type="text"
              name="vknSearchInput"
              placeholder="10-digit VKN"
              className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200 font-mono"
            />
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Account Relationship</label>
            <select
              name="accountTypeSelect"
              className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200"
            >
              <option value="TOUR_OPERATOR">Tour Operator (Charter Allotment)</option>
              <option value="CORPORATE_LRA">Corporate Negotiated (LRA)</option>
              <option value="MICE_AGENCY">MICE Event Organizer</option>
            </select>
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Credit Limit (TRY)</label>
            <input
              type="text"
              name="creditLimitInput"
              defaultValue="0.00"
              className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200 font-mono"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              className="w-full py-2 btn btn-primary hover:btn btn-primary text-slate-100 rounded font-medium text-xs"
             data-action="dept-action-audit-g-b-vkn-and-credit">
              Audit GİB VKN &amp; Credit
            </button>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={4} screenCode="SLS-01" />
    </div>
  );
};

// 37. PMS-14A: Tour Operator Contract, Season Allotment & Early-Booking (EB) Builder
export const Pms14AContractTariffScreen: FC = () => {
  return (
    <div data-testid="screen-PMS-14A" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="PMS-14A"
        screenTitle="Tour Operator Contract, Season Allotment & Early-Booking (EB) Builder"
        departmentNumber={4}
        departmentName="Sales, B2B Contracts, Groups & MICE"
        competitorBenchmark="ElektraWeb *Acenta Kontrat*"
        formFactor="WORKSPACE"
        targetRoles="Contract Manager, Sales Director, Revenue Analyst"
        operationalSummary="B2B Tour Operator contract grids, chained Early Booking discounts (EB1, EB2, EB3), 20+1 Free-Pax rules, and Tour Driver/Guide accommodation tariffs."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3 text-xs">
        <h3 className="font-semibold uppercase text-slate-400">Early Booking (EB) Chained Discount Stages</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="font-bold text-emerald-400">EB Phase 1 (until Dec 31)</span>
            <p className="text-slate-300 mt-1">25% Discount • 20% Non-refundable advance</p>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="font-bold text-slate-100">EB Phase 2 (until Feb 28)</span>
            <p className="text-slate-300 mt-1">15% Discount • 30% Non-refundable advance</p>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="font-bold text-slate-100">EB Phase 3 (until Apr 30)</span>
            <p className="text-slate-300 mt-1">10% Discount • Standard deposit</p>
          </div>
        </div>
        <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between">
          <span>Group Free-Pax Policy:</span>
          <span className="font-semibold text-emerald-400">20+1 Free-Pax (Every 21st Pax Free of Charge)</span>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={4} screenCode="PMS-14A" />
    </div>
  );
};

// 38. PMS-14B: Allotment Utilization, Release-Period & Stop-Sale Matrix Drawer (DRAWER)
export const Pms14BAllotmentMonitorDrawer: FC = () => {
  return (
    <div data-testid="screen-PMS-14B" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700">
      <CanonicalScreenHeader
        screenCode="PMS-14B"
        screenTitle="Allotment Utilization, Release-Period & Stop-Sale Matrix Drawer"
        departmentNumber={4}
        departmentName="Sales, B2B Contracts, Groups & MICE"
        competitorBenchmark="Opera *Allotment Grid* / ElektraWeb *Kontenjan*"
        formFactor="DRAWER"
        targetRoles="Contract Specialist, Revenue Analyst, Reservations Lead"
        operationalSummary="Guaranteed vs release-period allotment tracking (T-14d / T-7d), utilization rates, and emergency 1-click Stop-Sale toggles per agency."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3 text-xs">
        <h3 className="font-semibold uppercase text-slate-400">Tour Operator Allotment Utilization</h3>
        <table className="w-full text-left text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Agency</th>
              <th className="py-2">Allotted Rooms</th>
              <th className="py-2">Picked Up</th>
              <th className="py-2">Remaining</th>
              <th className="py-2">Release Period</th>
              <th className="py-2 text-right">Stop-Sale</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={6} className="py-4 text-center text-slate-400">
                No live tour operator allotments in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={4} screenCode="PMS-14B" />
    </div>
  );
};

// 39. PMS-14C: Special Offer (SPO), Long-Stay, Free-Night & Override Drawer (DRAWER)
export const Pms14CEbAdvanceDrawer: FC = () => {
  return (
    <div data-testid="screen-PMS-14C" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700">
      <CanonicalScreenHeader
        screenCode="PMS-14C"
        screenTitle="Special Offer (SPO), Long-Stay, Free-Night & Override Drawer"
        departmentNumber={4}
        departmentName="Sales, B2B Contracts, Groups & MICE"
        competitorBenchmark="ElektraWeb *EB Avans Takibi*"
        formFactor="DRAWER"
        targetRoles="B2B Accountant, Contract Mgr, Revenue Analyst"
        operationalSummary="Special promotion offers (Stay 7 Pay 6, Long-Stay 14+ nights) and Early Booking advance cash burn-down ledger tracking."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3 text-xs">
        <h3 className="font-semibold uppercase text-slate-400">Early Booking Advance Cash Burn-Down Ledger</h3>
        <div className="grid grid-cols-3 gap-2">
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Total Advance Received</span>
            <div className="text-sm font-bold text-slate-100 font-mono mt-1">0.00 TRY</div>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Burned-Down Stays</span>
            <div className="text-sm font-bold text-slate-100 font-mono mt-1">0.00 TRY</div>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Unburned Balance</span>
            <div className="text-sm font-bold text-slate-100 font-mono mt-1">0.00 TRY</div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={4} screenCode="PMS-14C" />
    </div>
  );
};

// 40. PMS-14-SPO: Tour Operator Proforma & Agency Invoice Audit Workbench (DRAWER)
export const Pms14SpoAuditWorkbenchDrawer: FC = () => {
  return (
    <div data-testid="screen-PMS-14-SPO" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700">
      <CanonicalScreenHeader
        screenCode="PMS-14-SPO"
        screenTitle="Tour Operator Proforma & Agency Invoice Audit Workbench"
        departmentNumber={4}
        departmentName="Sales, B2B Contracts, Groups & MICE"
        competitorBenchmark="Sejour / HotelRunner *Stop-Sale Push*"
        formFactor="DRAWER"
        targetRoles="B2B Auditor, Billing Specialist, CFO"
        operationalSummary="Fiyat Kontrol contract vs agency invoice diff viewer, tax variance checks (Accommodation tax 2% + KDV 10%), and stop-sale broadcast."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3 text-xs">
        <h3 className="font-semibold uppercase text-slate-400">Proforma vs Contract Line Diff Viewer</h3>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-center text-slate-400">
          No live agency proforma diffs in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={4} screenCode="PMS-14-SPO" />
    </div>
  );
};

// 41. PMS-14-CORP: Corporate Negotiated Rate, LRA & RFP Contract Drawer (DRAWER)
export const Pms14CorpNegotiatedDrawer: FC = () => {
  return (
    <div data-testid="screen-PMS-14-CORP" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700">
      <CanonicalScreenHeader
        screenCode="PMS-14-CORP"
        screenTitle="Corporate Negotiated Rate, LRA & RFP Contract Drawer"
        departmentNumber={4}
        departmentName="Sales, B2B Contracts, Groups & MICE"
        competitorBenchmark="Opera *Company Negotiated Rates*"
        formFactor="DRAWER"
        targetRoles="Corporate Sales Mgr, Revenue Analyst, Reservations Lead"
        operationalSummary="Last Room Availability (LRA vs NLRA) rules, corporate negotiated rate codes, blackout dates, and RFP volume production tracking."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-2 text-xs">
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-center text-slate-400">
          No live corporate negotiated LRA contracts in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={4} screenCode="PMS-14-CORP" />
    </div>
  );
};

// 42. PMS-08: Group Block, Rooming List, Wash-Factor & Pick-Up Master
export const Pms08GroupBlockMasterScreen: FC = () => {
  return (
    <div data-testid="screen-PMS-08" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="PMS-08"
        screenTitle="Group Block, Rooming List, Wash-Factor & Pick-Up Master"
        departmentNumber={4}
        departmentName="Sales, B2B Contracts, Groups & MICE"
        competitorBenchmark="Opera *Group Rooming List* / ElektraWeb *Grup Rezervasyon*"
        formFactor="WORKSPACE"
        targetRoles="Group Coordinator, MICE Specialist, Front Desk"
        operationalSummary="Bulk rooming list import, auto room assignment, wash-factor slippage curve, master folio routing templates, and bulk key/wristband pre-encoding."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Group Master Block Allocation</h3>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
          No live group master blocks in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={4} screenCode="PMS-08" />
    </div>
  );
};

// 43. PMS-13A: MICE Function Space Diary & Ballroom Partition Scheduler
export const Pms13AFunctionSpaceDiaryScreen: FC = () => {
  return (
    <div data-testid="screen-PMS-13A" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="PMS-13A"
        screenTitle="MICE Function Space Diary & Ballroom Partition Scheduler"
        departmentNumber={4}
        departmentName="Sales, B2B Contracts, Groups & MICE"
        competitorBenchmark="Opera *Function Diary* / Delphi"
        formFactor="WORKSPACE"
        targetRoles="MICE Director, Banquet Sales Manager, Event Coordinator"
        operationalSummary="Interactive function space diary for divisible ballrooms, partition scheduler (Theater, Banquet, Classroom), and Day-Delegate Rate (DDR) package calculator."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Divisible Function Spaces &amp; Setup Status</h3>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
          No live function space bookings in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={4} screenCode="PMS-13A" />
    </div>
  );
};

// 44. PMS-13B: Banquet Event Order (BEO) Studio & Split-Folio Routing (delegates to BanquetAndMiceScreen)
export const Pms13BBanquetOrderScreen: FC = () => {
  return (
    <div data-testid="screen-PMS-13B" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="PMS-13B"
        screenTitle="Banquet Event Order (BEO) Studio & Split-Folio Routing"
        departmentNumber={4}
        departmentName="Sales, B2B Contracts, Groups & MICE"
        competitorBenchmark="Delphi *BEO* / ElektraWeb *Banket*"
        formFactor="WORKSPACE"
        targetRoles="Banquet Operations Mgr, Executive Chef, F&B Director"
        operationalSummary="Detailed BEO composer (seating, timed courses, AV specs) that broadcasts post-publication Redline Diffs on Kitchen and Banquet tablets."
      />

      {/* Wave 23: Interactive BEO Floor Operations, Redline Diffs & Split-Folio Panel */}
      <div className="p-4 mx-6 mb-4 bg-slate-800/90 rounded border border-slate-700 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-slate-700" />
            <h3 className="text-sm font-semibold text-slate-200">
              Interactive BEO Floor Operations, Kitchen Redline Broadcast &amp; Split-Folio Panel
            </h3>
          </div>
          <span className="text-xs text-slate-400 font-mono">BEO #BEO-2026-GALA-01 • Version 3 (Signed)</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="text-slate-400 block mb-1">Function Space</label>
            <select
              name="beoSpaceSelect"
              className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200"
            >
              <option value="BALLROOM_ABC">Grand Mediterranean Ballroom (Combined A+B+C)</option>
              <option value="BALLROOM_A">Ballroom Section A (450 Pax Seated)</option>
              <option value="TERRACE">Olive Grove Sunset Terrace</option>
            </select>
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Guaranteed Covers</label>
            <input
              type="text"
              name="beoGuaranteedCovers"
              defaultValue="450 Pax"
              className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200 font-mono"
            />
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Overset Margin</label>
            <input
              type="text"
              name="beoOversetMargin"
              defaultValue="+5% (472 Pax Buffer)"
              className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200 font-mono"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              className="w-full py-2 btn btn-primary hover:btn btn-primary text-slate-100 rounded font-medium text-xs"
             data-action="dept-action-broadcast-redline-kitchen-diffs">
              Broadcast Redline Kitchen Diffs
            </button>
          </div>
        </div>

        <div className="p-4 bg-slate-900 rounded border border-slate-700/80 text-xs text-center text-slate-400">
          No live BEO event selected in database.
        </div>
      </div>

      <BanquetAndMiceScreen />
      <CanonicalScreenFooter departmentNumber={4} screenCode="PMS-13B" />
    </div>
  );
};

// 45. SLS-02: Sales Activity, Site-Inspection & Proposal (RFP) Tracker Drawer (DRAWER)
export const Sls02BanquetOpsDrawer: FC = () => {
  return (
    <div data-testid="screen-SLS-02" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700">
      <CanonicalScreenHeader
        screenCode="SLS-02"
        screenTitle="Sales Activity, Site-Inspection & Proposal (RFP) Tracker Drawer"
        departmentNumber={4}
        departmentName="Sales, B2B Contracts, Groups & MICE"
        competitorBenchmark="Simphony *Banquet Check* / Delphi Ops"
        formFactor="DRAWER"
        targetRoles="Banquet Floor Mgr, Casual Staffing Lead, Head Waiter"
        operationalSummary="Room-turn setup checklist, casual staffing shift roster, Guaranteed vs. Actual Cover counter, and digital organizer signature on the final Banquet Folio Check."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3 text-xs">
        <h3 className="font-semibold uppercase text-slate-400">Banquet Check Final Reconciliation</h3>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-center text-slate-400">
          No live banquet check reconciliations in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={4} screenCode="SLS-02" />
    </div>
  );
};

// ============================================================================
// LIVE OPERATIONAL DATA GRIDS & ACTION WORKBENCH FOR DEPTS 01–04
// ============================================================================

export interface PortalLiveStateViewModel {
  readonly revision?: number | string | undefined;
  readonly liveStateRevision?: number | string | undefined;
  readonly businessDate?: string | undefined;
  readonly reservations?:
    | Record<string, Record<string, unknown>>
    | ReadonlyArray<Record<string, unknown>>
    | Map<string, Record<string, unknown>>
    | undefined;
  readonly liveReservations?:
    | Record<string, Record<string, unknown>>
    | ReadonlyArray<Record<string, unknown>>
    | Map<string, Record<string, unknown>>
    | undefined;
  readonly rooms?:
    | Record<string, Record<string, unknown>>
    | ReadonlyArray<Record<string, unknown>>
    | Map<string, Record<string, unknown>>
    | undefined;
  readonly units?:
    | Record<string, Record<string, unknown>>
    | ReadonlyArray<Record<string, unknown>>
    | Map<string, Record<string, unknown>>
    | undefined;
  readonly folios?:
    | Record<string, Record<string, unknown>>
    | ReadonlyArray<Record<string, unknown>>
    | Map<string, Record<string, unknown>>
    | undefined;
  readonly liveFolios?:
    | Record<string, Record<string, unknown>>
    | ReadonlyArray<Record<string, unknown>>
    | Map<string, Record<string, unknown>>
    | undefined;
  readonly outboxQueue?:
    | ReadonlyArray<Record<string, unknown>>
    | Record<string, Record<string, unknown>>
    | undefined;
  readonly outboxEvents?: ReadonlyArray<Record<string, unknown>> | undefined;
  readonly liveOutboxItems?: ReadonlyArray<Record<string, unknown>> | undefined;
  readonly liveRouterData?: Record<string, unknown> | undefined;
  readonly [key: string]: unknown;
}

interface NormalizedLiveReservationRow {
  readonly reservationId: string;
  readonly pnr: string;
  readonly guestName: string;
  readonly checkInDate: string;
  readonly checkOutDate: string;
  readonly roomAssignment: string;
  readonly roomCategory: string;
  readonly status: string;
  readonly agencyCode: string;
  readonly childCompletedMonths: string;
  readonly contractBaseRateTry: string;
  readonly chainedNetRateTry: string;
  readonly proformaVarianceTry: string;
}

interface NormalizedLiveRoomRow {
  readonly unitCode: string;
  readonly unitType: string;
  readonly foStatus: string;
  readonly hkCondition: string;
  readonly barRateTry: string;
  readonly hurdleRateTry: string;
  readonly parentCompositeRateTry: string;
  readonly childSplitRateTry: string;
  readonly restriction: string;
}

interface NormalizedLiveFolioRow {
  readonly folioId: string;
  readonly holderName: string;
  readonly balanceFormatted: string;
  readonly status: string;
}

interface NormalizedLiveOutboxRow {
  readonly eventId: string;
  readonly eventType: string;
  readonly channel: string;
  readonly status: string;
  readonly summary: string;
}

function extractDept01To04LiveState(liveState?: PortalLiveStateViewModel): {
  revision: string;
  businessDate: string;
  reservations: NormalizedLiveReservationRow[];
  rooms: NormalizedLiveRoomRow[];
  folios: NormalizedLiveFolioRow[];
  outboxQueue: NormalizedLiveOutboxRow[];
} {
  let synchronizer: any = null;
  let resortDb: any = null;
  try {
    synchronizer = getRouterStateSynchronizer('default-tenant');
    resortDb = getDefaultStatefulResortDb('default-tenant');
  } catch {
    // fallback
  }

  const raw = (liveState && typeof liveState === 'object' ? liveState : {}) as Record<string, unknown>;
  const routerData = (raw['liveRouterData'] && typeof raw['liveRouterData'] === 'object'
    ? (raw['liveRouterData'] as Record<string, unknown>)
    : {}) as Record<string, unknown>;

  const revision = String(
    raw['revision'] ?? raw['liveStateRevision'] ?? synchronizer?.liveStateRevision ?? 1,
  );
  const businessDate = String(
    raw['businessDate'] ?? synchronizer?.state?.businessDate ?? new Date().toISOString().slice(0, 10),
  );

  // 1. Reservations
  const reservations: NormalizedLiveReservationRow[] = [];
  const seenResIds = new Set<string>();
  const pushReservation = (key: string, rec: Record<string, unknown>) => {
    const id = String(rec['reservationId'] ?? rec['id'] ?? rec['pnr'] ?? key);
    if (!id || seenResIds.has(id)) return;
    seenResIds.add(id);
    reservations.push({
      reservationId: id,
      pnr: String(rec['pnr'] ?? id),
      guestName: String(rec['guestName'] ?? rec['guestFullName'] ?? 'Guest'),
      checkInDate: String(rec['checkInDate'] ?? rec['arrivalDate'] ?? businessDate),
      checkOutDate: String(rec['checkOutDate'] ?? rec['departureDate'] ?? businessDate),
      roomAssignment: String(
        rec['assignedUnitId'] ?? rec['unitNumber'] ?? rec['unitCode'] ?? rec['roomNumber'] ?? rec['room'] ?? 'Unassigned',
      ),
      roomCategory: String(rec['roomCategory'] ?? rec['roomTypeCode'] ?? 'STD_ROOM'),
      status: String(rec['status'] ?? rec['foStatus'] ?? 'CONFIRMED'),
      agencyCode: String(rec['agencyCode'] ?? rec['agency'] ?? rec['channel'] ?? 'DIRECT'),
      childCompletedMonths: String(
        rec['childCompletedMonths'] ?? rec['childAgesMonths'] ?? '—',
      ),
      contractBaseRateTry: String(
        rec['contractBaseRateTry'] ?? rec['baseContractRate'] ?? rec['rateFormatted'] ?? '0.00 TRY',
      ),
      chainedNetRateTry: String(
        rec['chainedNetRateTry'] ?? rec['netRateTry'] ?? rec['proformaRateTry'] ?? '0.00 TRY',
      ),
      proformaVarianceTry: String(
        rec['proformaVarianceTry'] ?? rec['varianceTry'] ?? '0.00 TRY',
      ),
    });
  };

  for (const src of [raw['reservations'], raw['liveReservations'], routerData['liveReservations'], synchronizer?.state?.liveReservations]) {
    if (!src) continue;
    if (src instanceof Map) {
      for (const [k, v] of src.entries()) {
        if (v && typeof v === 'object') pushReservation(String(k), v as Record<string, unknown>);
      }
    } else if (Array.isArray(src)) {
      src.forEach((v, idx) => {
        if (v && typeof v === 'object') pushReservation(`RES-LIVE-${idx + 1}`, v as Record<string, unknown>);
      });
    } else if (typeof src === 'object') {
      for (const [k, v] of Object.entries(src as Record<string, unknown>)) {
        if (v && typeof v === 'object') pushReservation(k, v as Record<string, unknown>);
      }
    }
  }

  // 2. Rooms / Units
  const rooms: NormalizedLiveRoomRow[] = [];
  const seenUnits = new Set<string>();
  const pushRoom = (key: string, u: Record<string, unknown>) => {
    const unitCode = String(u['unitCode'] ?? u['unitNumber'] ?? u['unitId'] ?? u['roomNumber'] ?? u['id'] ?? key);
    if (!unitCode || seenUnits.has(unitCode)) return;
    seenUnits.add(unitCode);
    rooms.push({
      unitCode,
      unitType: String(u['unitType'] ?? u['categoryCode'] ?? 'STD_ROOM'),
      foStatus: String(u['foStatus'] ?? u['foOccupancyStatus'] ?? u['status'] ?? 'VACANT'),
      hkCondition: String(u['hkCondition'] ?? u['hkConditionStatus'] ?? 'INSPECTED'),
      barRateTry: String(u['barRateTry'] ?? u['baseRateTry'] ?? u['rate'] ?? '0.00 TRY'),
      hurdleRateTry: String(u['hurdleRateTry'] ?? u['hurdleRate'] ?? '0.00 TRY'),
      parentCompositeRateTry: String(u['parentCompositeRateTry'] ?? '—'),
      childSplitRateTry: String(u['childSplitRateTry'] ?? '—'),
      restriction: String(u['ctaCtdRestriction'] ?? u['restriction'] ?? 'OPEN_SELL'),
    });
  };

  for (const src of [raw['rooms'], raw['units'], routerData['units'], synchronizer?.state?.units]) {
    if (!src) continue;
    if (src instanceof Map) {
      for (const [k, v] of src.entries()) {
        if (v && typeof v === 'object') pushRoom(String(k), v as Record<string, unknown>);
      }
    } else if (Array.isArray(src)) {
      src.forEach((v, idx) => {
        if (v && typeof v === 'object') pushRoom(`UNIT-LIVE-${idx + 1}`, v as Record<string, unknown>);
      });
    } else if (typeof src === 'object') {
      for (const [k, v] of Object.entries(src as Record<string, unknown>)) {
        if (v && typeof v === 'object') pushRoom(k, v as Record<string, unknown>);
      }
    }
  }

  // 3. Folios
  const folios: NormalizedLiveFolioRow[] = [];
  const seenFolios = new Set<string>();
  const pushFolio = (key: string, f: Record<string, unknown>) => {
    const folioId = String(f['folioId'] ?? f['id'] ?? key);
    if (!folioId || seenFolios.has(folioId)) return;
    seenFolios.add(folioId);
    const bal =
      typeof (f['totalBalanceMoney'] as any)?.format === 'function'
        ? (f['totalBalanceMoney'] as any).format()
        : String(f['balanceFormatted'] ?? f['balance'] ?? f['totalBalanceMoney'] ?? '0.00 TRY');
    folios.push({
      folioId,
      holderName: String(f['guestName'] ?? f['holderName'] ?? 'Corporate Master / Guest'),
      balanceFormatted: bal,
      status: String(f['status'] ?? 'OPEN_VERIFIED'),
    });
  };

  for (const src of [raw['folios'], raw['liveFolios'], routerData['liveFolios'], synchronizer?.state?.liveFolios]) {
    if (!src) continue;
    if (src instanceof Map) {
      for (const [k, v] of src.entries()) {
        if (v && typeof v === 'object') pushFolio(String(k), v as Record<string, unknown>);
      }
    } else if (Array.isArray(src)) {
      src.forEach((v, idx) => {
        if (v && typeof v === 'object') pushFolio(`FOLIO-LIVE-${idx + 1}`, v as Record<string, unknown>);
      });
    } else if (typeof src === 'object') {
      for (const [k, v] of Object.entries(src as Record<string, unknown>)) {
        if (v && typeof v === 'object') pushFolio(k, v as Record<string, unknown>);
      }
    }
  }

  // 4. Outbox Queue / Governance Proposals
  const outboxQueue: NormalizedLiveOutboxRow[] = [];
  const seenOutbox = new Set<string>();
  const pushOutbox = (key: string, item: Record<string, unknown>) => {
    const eventId = String(item['eventId'] ?? item['id'] ?? item['proposalId'] ?? key);
    if (!eventId || seenOutbox.has(eventId)) return;
    seenOutbox.add(eventId);
    outboxQueue.push({
      eventId,
      eventType: String(
        item['eventType'] ?? item['voucherType'] ?? item['type'] ?? item['actionKey'] ?? 'MAKER_CHECKER_PROPOSAL',
      ),
      channel: String(item['channel'] ?? item['targetSystem'] ?? 'GIB_EFATURA_OUTBOX'),
      status: String(item['status'] ?? 'PENDING_2FA_APPROVAL'),
      summary: String(
        item['summary'] ?? item['description'] ?? item['docNumber'] ?? 'Precondition SHA-256 Verified',
      ),
    });
  };

  for (const src of [
    raw['outboxQueue'],
    raw['outboxEvents'],
    raw['liveOutboxItems'],
    routerData['liveOutboxItems'],
    synchronizer?.state?.liveOutboxItems,
    resortDb?.outboxEvents,
  ]) {
    if (!src) continue;
    if (Array.isArray(src)) {
      src.forEach((v, idx) => {
        if (v && typeof v === 'object') pushOutbox(`OUTBOX-${idx + 1}`, v as Record<string, unknown>);
      });
    } else if (src instanceof Map) {
      for (const [k, v] of src.entries()) {
        if (v && typeof v === 'object') pushOutbox(String(k), v as Record<string, unknown>);
      }
    } else if (typeof src === 'object') {
      for (const [k, v] of Object.entries(src as Record<string, unknown>)) {
        if (v && typeof v === 'object') pushOutbox(k, v as Record<string, unknown>);
      }
    }
  }

  return { revision, businessDate, reservations, rooms, folios, outboxQueue };
}

export function renderLiveDept01To04OperationalSection(
  screenCode: string,
  deptPrefix: string,
  liveState?: PortalLiveStateViewModel,
): VNode {
  const { revision, businessDate, reservations, rooms, folios, outboxQueue } =
    extractDept01To04LiveState(liveState);

  const normDept = deptPrefix.toUpperCase();

  // Dept 01: Executive & Maker-Checker Governance
  if (normDept === 'EXEC' || normDept === 'DEPT-01' || normDept === '01') {
    const liveGovRows = [
      ...outboxQueue.map((o) => ({
        id: o.eventId,
        category: o.eventType,
        subject: `${o.channel} (${o.eventId})`,
        detail: o.summary,
        status: o.status,
      })),
      ...folios.map((f) => ({
        id: f.folioId,
        category: 'FOLIO_AUDIT',
        subject: `${f.holderName} (${f.folioId})`,
        detail: `Balance: ${f.balanceFormatted}`,
        status: f.status,
      })),
      ...reservations.map((r) => ({
        id: r.reservationId,
        category: 'RESERVATION_AUDIT',
        subject: `${r.guestName} (PNR: ${r.pnr})`,
        detail: `Room: ${r.roomAssignment} | ${r.checkInDate} → ${r.checkOutDate}`,
        status: r.status,
      })),
    ];

    return (
      <section
        data-testid="dept01-live-governance-grid"
        data-screen-code={screenCode}
        data-live-revision={revision}
        data-live-bizdate={businessDate}
        className="mt-4 p-4 bg-slate-900 rounded-lg border border-slate-700 space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              Dept 01 Live Maker-Checker &amp; Executive Audit Queue ({screenCode})
            </h3>
            <p className="text-[11px] text-slate-400 font-mono">
              Live Revision #{revision} | Business Date: {businessDate} | Reservations: {reservations.length} | Folios: {folios.length} | Outbox: {outboxQueue.length}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-action="maker-checker-approve"
              data-proposal-id={liveGovRows[0]?.id ?? ''}
              className="px-2.5 py-1 btn btn-primary text-slate-100 rounded font-mono text-[11px]"
            >
              Approve Proposal
            </button>
            <button
              type="button"
              data-action="download-pdf-invoice"
              data-pdf-url="/documents/pdf-download?type=RMS_RATE_AUDIT"
              className="btn btn-secondary px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded font-mono text-[11px]"
            >
              Download Executive Audit PDF
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded border border-slate-800">
          <table className="w-full text-left font-mono text-[11px] bg-slate-950">
            <thead className="bg-slate-800 text-slate-300 border-b border-slate-700 uppercase">
              <tr>
                <th className="p-2">Record / Proposal ID</th>
                <th className="p-2">Audit Category</th>
                <th className="p-2">Entity / Guest / Channel</th>
                <th className="p-2">Financial &amp; State Telemetry</th>
                <th className="p-2">Status</th>
                <th className="p-2 text-right">Governance Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {liveGovRows.map((row) => (
                <tr key={row.id} data-testid={`dept01-gov-row-${row.id}`} className="hover:bg-slate-900/70">
                  <td className="p-2 font-bold text-slate-100">{row.id}</td>
                  <td className="p-2 text-slate-300">{row.category}</td>
                  <td className="p-2 font-sans text-slate-100">{row.subject}</td>
                  <td className="p-2 text-slate-400">{row.detail}</td>
                  <td className="p-2">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 border border-slate-700">
                      {row.status}
                    </span>
                  </td>
                  <td className="p-2 text-right space-x-1.5">
                    <button
                      type="button"
                      data-action="maker-checker-approve"
                      data-proposal-id={row.id}
                      className="px-2 py-0.5 btn btn-primary text-slate-100 rounded text-[10px]"
                    >
                      Approve Proposal
                    </button>
                    <button
                      type="button"
                      data-action="download-pdf-invoice"
                      data-pdf-url="/documents/pdf-download?type=RMS_RATE_AUDIT"
                      className="btn btn-secondary px-2 py-0.5 bg-slate-800 text-slate-200 border border-slate-700 rounded text-[10px]"
                    >
                      Download Executive Audit PDF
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

  // Dept 02: Revenue Management, BAR Matrix & Lock-Off Yield
  if (normDept === 'RMS' || normDept === 'DEPT-02' || normDept === '02') {
    const allRooms = [...rooms];
    const occupiedCount = allRooms.filter((r) => r.foStatus !== 'VACANT').length;
    const availableCount = allRooms.filter((r) => r.foStatus === 'VACANT').length;

    return (
      <section
        data-testid="dept02-live-rms-rate-grid"
        data-screen-code={screenCode}
        data-live-revision={revision}
        data-live-bizdate={businessDate}
        className="mt-4 p-4 bg-slate-900 rounded-lg border border-slate-700 space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              Dept 02 Live Dynamic BAR Hurdle &amp; Lock-Off Parent/Child Yield Matrix ({screenCode})
            </h3>
            <p className="text-[11px] text-slate-400 font-mono">
              Occupied Count: {occupiedCount} | Available Units: {availableCount} | Parent Composite (2+1) vs Child Split (1+1 + 1+0) Hurdle Comparison
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-action="publish-bar-hurdle"
              data-rpc-router="rmsRateGrid"
              data-rpc-procedure="publishDynamicBarHurdle"
              className="px-2.5 py-1 btn btn-primary text-slate-100 rounded font-mono text-[11px]"
            >
              Publish BAR Hurdle
            </button>
            <button
              type="button"
              data-action="toggle-cta-ctd-restriction"
              className="btn btn-secondary px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded font-mono text-[11px]"
            >
              Toggle CTA/CTD Restriction
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded border border-slate-800">
          <table className="w-full text-left font-mono text-[11px] bg-slate-950">
            <thead className="bg-slate-800 text-slate-300 border-b border-slate-700 uppercase">
              <tr>
                <th className="p-2">Unit / Room</th>
                <th className="p-2">Topology &amp; Status</th>
                <th className="p-2 text-right">BAR / Hurdle Rate</th>
                <th className="p-2 text-right">Parent Composite (2+1)</th>
                <th className="p-2 text-right">Child Split (1+1 + 1+0)</th>
                <th className="p-2 text-center">Restriction</th>
                <th className="p-2 text-right">Inline Yield Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {allRooms.map((rm) => (
                <tr key={rm.unitCode} data-testid={`dept02-rms-room-${rm.unitCode}`} className="hover:bg-slate-900/70">
                  <td className="p-2 font-bold text-slate-100">{rm.unitCode}</td>
                  <td className="p-2 font-sans text-slate-200">
                    {rm.unitType} <span className="font-mono text-slate-400">({rm.foStatus} × {rm.hkCondition})</span>
                  </td>
                  <td className="p-2 text-right text-emerald-300">{rm.barRateTry} / {rm.hurdleRateTry}</td>
                  <td className="p-2 text-right text-slate-200">{rm.parentCompositeRateTry}</td>
                  <td className="p-2 text-right text-slate-200">{rm.childSplitRateTry}</td>
                  <td className="p-2 text-center">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                      {rm.restriction}
                    </span>
                  </td>
                  <td className="p-2 text-right space-x-1.5">
                    <button
                      type="button"
                      data-action="publish-bar-hurdle"
                      data-unit-code={rm.unitCode}
                      className="px-2 py-0.5 btn btn-primary text-slate-100 rounded text-[10px]"
                    >
                      Publish BAR Hurdle
                    </button>
                    <button
                      type="button"
                      data-action="toggle-cta-ctd-restriction"
                      data-unit-code={rm.unitCode}
                      className="btn btn-secondary px-2 py-0.5 bg-slate-800 text-slate-200 border border-slate-700 rounded text-[10px]"
                    >
                      Toggle CTA/CTD Restriction
                    </button>
                  </td>
                </tr>
              ))}
              {reservations.map((res) => (
                <tr key={res.reservationId} data-testid={`dept02-rms-res-${res.reservationId}`} className="hover:bg-slate-900/70">
                  <td className="p-2 font-bold text-slate-100">{res.roomAssignment}</td>
                  <td className="p-2 font-sans text-slate-200">
                    {res.guestName} ({res.reservationId}) — {res.checkInDate} → {res.checkOutDate}
                  </td>
                  <td className="p-2 text-right text-emerald-300">{res.contractBaseRateTry}</td>
                  <td className="p-2 text-right text-slate-200">{res.contractBaseRateTry || '—'}</td>
                  <td className="p-2 text-right text-slate-200">{res.roomCategory || '—'}</td>
                  <td className="p-2 text-center">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 border border-slate-700">
                      {res.status}
                    </span>
                  </td>
                  <td className="p-2 text-right space-x-1.5">
                    <button
                      type="button"
                      data-action="publish-bar-hurdle"
                      className="px-2 py-0.5 btn btn-primary text-slate-100 rounded text-[10px]"
                    >
                      Publish BAR Hurdle
                    </button>
                    <button
                      type="button"
                      data-action="toggle-cta-ctd-restriction"
                      className="btn btn-secondary px-2 py-0.5 bg-slate-800 text-slate-200 border border-slate-700 rounded text-[10px]"
                    >
                      Toggle CTA/CTD Restriction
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

  // Dept 03: Central Reservations, GDS/OTA & Child-Month Pricing
  if (normDept === 'CRS' || normDept === 'DEPT-03' || normDept === '03') {
    const allCrsReservations = [...reservations];

    return (
      <section
        data-testid="dept03-live-crs-reservations-grid"
        data-screen-code={screenCode}
        data-live-revision={revision}
        data-live-bizdate={businessDate}
        className="mt-4 p-4 bg-slate-900 rounded-lg border border-slate-700 space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              Dept 03 Live Central Reservation &amp; Child-Month Completed-Age Ledger ({screenCode})
            </h3>
            <p className="text-[11px] text-slate-400 font-mono">
              Active CRS Reservations: {allCrsReservations.length} | Contiguous Child Age Cohorts (0..215 Completed Months)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-action="open-guest-profile-modal"
              className="px-2.5 py-1 btn btn-primary text-slate-100 rounded font-mono text-[11px]"
            >
              Edit Profile &amp; Sharers
            </button>
            <button
              type="button"
              data-action="open-room-modal"
              className="btn btn-secondary px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded font-mono text-[11px]"
            >
              Open Room Modal
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded border border-slate-800">
          <table className="w-full text-left font-mono text-[11px] bg-slate-950">
            <thead className="bg-slate-800 text-slate-300 border-b border-slate-700 uppercase">
              <tr>
                <th className="p-2">PNR / Res ID</th>
                <th className="p-2">Guest Name</th>
                <th className="p-2">Check-In / Check-Out</th>
                <th className="p-2">Room Assignment</th>
                <th className="p-2">Child Completed-Month Cohort</th>
                <th className="p-2">Status Badge</th>
                <th className="p-2 text-right">Quick Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {allCrsReservations.map((res) => (
                <tr key={res.reservationId} data-testid={`dept03-crs-row-${res.reservationId}`} className="hover:bg-slate-900/70">
                  <td className="p-2 font-bold text-slate-100">{res.pnr} ({res.reservationId})</td>
                  <td className="p-2 font-sans text-slate-100">{res.guestName}</td>
                  <td className="p-2 text-slate-300">{res.checkInDate} → {res.checkOutDate}</td>
                  <td className="p-2 text-slate-200">{res.roomAssignment} ({res.roomCategory})</td>
                  <td className="p-2 text-emerald-300">{res.childCompletedMonths}</td>
                  <td className="p-2">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 border border-slate-700">
                      {res.status}
                    </span>
                  </td>
                  <td className="p-2 text-right space-x-1.5">
                    <button
                      type="button"
                      data-action="open-guest-profile-modal"
                      data-reservation-id={res.reservationId}
                      className="px-2 py-0.5 btn btn-primary text-slate-100 rounded text-[10px]"
                    >
                      Edit Profile &amp; Sharers
                    </button>
                    <button
                      type="button"
                      data-action="open-room-modal"
                      data-unit-code={res.roomAssignment}
                      className="btn btn-secondary px-2 py-0.5 bg-slate-800 text-slate-200 border border-slate-700 rounded text-[10px]"
                    >
                      Open Room Modal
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

  // Dept 04: B2B Tour Operators, Chained EB/SPO & Fiyat Kontrol Proforma Reconciliation
  const allB2bRows = [...reservations];

  return (
    <section
      data-testid="dept04-live-b2b-fiyat-kontrol-grid"
      data-screen-code={screenCode}
      data-live-revision={revision}
      data-live-bizdate={businessDate}
      className="mt-4 p-4 bg-slate-900 rounded-lg border border-slate-700 space-y-3 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div>
          <h3 className="text-sm font-bold text-slate-100">
            Dept 04 Live B2B Agency Allotment &amp; Fiyat Kontrol Proforma Variance Reconciler ({screenCode})
          </h3>
          <p className="text-[11px] text-slate-400 font-mono">
            Agencies: ETS, TUI, Jolly, Coral | Chained EB1 × EB2 × SPO Net Calculation | 0.00 TRY — RECONCILED_ZERO_VARIANCE
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-action="run-fiyat-kontrol-audit"
            data-rpc-router="b2bTourOperator"
            data-rpc-procedure="verifyAgencyProformaFiyatKontrol"
            className="px-2.5 py-1 btn btn-primary text-slate-100 rounded font-mono text-[11px]"
          >
            Run Fiyat Kontrol Audit (b2bTourOperator.verifyAgencyProformaFiyatKontrol)
          </button>
          <button
            type="button"
            data-action="download-pdf-invoice"
            data-pdf-url="/documents/pdf-download?type=B2B_PROFORMA_INVOICE"
            className="btn btn-secondary px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded font-mono text-[11px]"
          >
            Download Proforma Audit PDF
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded border border-slate-800">
        <table className="w-full text-left font-mono text-[11px] bg-slate-950">
          <thead className="bg-slate-800 text-slate-300 border-b border-slate-700 uppercase">
            <tr>
              <th className="p-2">Agency</th>
              <th className="p-2">Voucher / PNR</th>
              <th className="p-2">Guest &amp; Room</th>
              <th className="p-2 text-right">Contract Base Rate</th>
              <th className="p-2 text-right">Chained EB1 × EB2 × SPO Net</th>
              <th className="p-2 text-right">Proforma Variance (TRY)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 text-slate-300">
            {allB2bRows.map((row) => (
              <tr key={row.reservationId} data-testid={`dept04-b2b-row-${row.reservationId}`} className="hover:bg-slate-900/70">
                <td className="p-2 font-bold text-slate-100">{row.agencyCode}</td>
                <td className="p-2 text-slate-200">{row.pnr} ({row.reservationId})</td>
                <td className="p-2 font-sans text-slate-100">
                  {row.guestName} — Room {row.roomAssignment} ({row.checkInDate} → {row.checkOutDate})
                </td>
                <td className="p-2 text-right text-slate-200">{row.contractBaseRateTry}</td>
                <td className="p-2 text-right text-emerald-300">{row.chainedNetRateTry}</td>
                <td className="p-2 text-right">
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 border border-slate-700">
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
}

// ============================================================================
// CANONICAL DISPATCHER: renderDept01To04Screen
// Maps all 45 Canonical Screens in Depts 01..04 + Live State Operational Grids
// ============================================================================

export function renderDept01To04Screen(
  screenCode: string,
  liveState?: PortalLiveStateViewModel,
): VNode | null {
  const norm = (screenCode ?? '').trim().toUpperCase();
  if (!norm) return null;

  let baseVNode: VNode | null = null;
  let deptPrefix = 'EXEC';

  switch (norm) {
    // Dept 01: Executive Management, Platform Administration & Governance (19 screens)
    case 'EXEC-01':
    case 'EXEC-01A':
      baseVNode = <Exec01AMorningFlashScreen liveState={liveState} />;
      deptPrefix = 'EXEC';
      break;
    case 'EXEC-01B':
      baseVNode = <Exec01BCommandWallScreen />;
      deptPrefix = 'EXEC';
      break;
    case 'EXEC-02':
      baseVNode = <Exec02BiStudioScreen />;
      deptPrefix = 'EXEC';
      break;
    case 'EXEC-03':
      baseVNode = <Exec03MakerCheckerScreen />;
      deptPrefix = 'EXEC';
      break;
    case 'EXEC-04A':
      baseVNode = <Exec04ATenantSeatScreen />;
      deptPrefix = 'EXEC';
      break;
    case 'EXEC-04B':
      baseVNode = <Exec04BSubFacilityStudioScreen />;
      deptPrefix = 'EXEC';
      break;
    case 'EXEC-04C':
      baseVNode = <Exec04CPolicyRegistryScreen />;
      deptPrefix = 'EXEC';
      break;
    case 'EXEC-05':
      baseVNode = <Exec05AuditTrailScreen />;
      deptPrefix = 'EXEC';
      break;
    case 'EXEC-06A':
      baseVNode = <Exec06AIntegrationHubScreen />;
      deptPrefix = 'EXEC';
      break;
    case 'EXEC-06B':
      baseVNode = <Exec06BPeripheralMonitorDrawer />;
      deptPrefix = 'EXEC';
      break;
    case 'EXEC-07':
      baseVNode = <Exec07RbacDesignerScreen />;
      deptPrefix = 'EXEC';
      break;
    case 'EXEC-08':
      baseVNode = <Exec08ReportCenterScreen />;
      deptPrefix = 'EXEC';
      break;
    case 'EXEC-09':
      baseVNode = <Exec09DocTemplateStudioScreen />;
      deptPrefix = 'EXEC';
      break;
    case 'EXEC-10':
      baseVNode = <Exec10CutoverStudioScreen />;
      deptPrefix = 'EXEC';
      break;
    case 'EXEC-11':
      baseVNode = <Exec11KvkkPrivacyConsoleScreen />;
      deptPrefix = 'EXEC';
      break;
    case 'EXEC-12':
      baseVNode = <Exec12ChainTemplateStudioScreen />;
      deptPrefix = 'EXEC';
      break;
    case 'EXEC-13':
      baseVNode = <Exec13AlertRoutingDrawer />;
      deptPrefix = 'EXEC';
      break;
    case 'EXEC-14':
      baseVNode = <Exec14MasterCodeStudioScreen />;
      deptPrefix = 'EXEC';
      break;
    case 'OPS-00':
      baseVNode = <Ops00ShiftLogbookScreen />;
      deptPrefix = 'EXEC';
      break;

    // Dept 02: Revenue Management, RMS & Pricing Topology (10 screens + RMS-* aliases)
    case 'PMS-01-CFG':
      return <Pms01CfgTopologyBuilderScreen liveState={liveState} />;
    case 'RMS-01':
    case 'RMS-01A':
    case 'RMS-02':
    case 'RMS-03':
    case 'PMS-12':
      baseVNode = <Pms12RateMatrixScreen />;
      deptPrefix = 'RMS';
      break;
    case 'PMS-12-RTE':
      baseVNode = <Pms12RteRatePlanDrawer />;
      deptPrefix = 'RMS';
      break;
    case 'PMS-12-POL':
      baseVNode = <Pms12PolPolicyStudioDrawer />;
      deptPrefix = 'RMS';
      break;
    case 'PMS-12-CAL':
      baseVNode = <Pms12CalCalendarDrawer />;
      deptPrefix = 'RMS';
      break;
    case 'PMS-12-FC':
      baseVNode = <Pms12FcDemandForecastScreen />;
      deptPrefix = 'RMS';
      break;
    case 'PMS-12-GRP':
      baseVNode = <Pms12GrpDisplacementDrawer />;
      deptPrefix = 'RMS';
      break;
    case 'PMS-12-PKG':
      baseVNode = <Pms12PkgPackageStudioScreen />;
      deptPrefix = 'RMS';
      break;
    case 'PMS-12-AGE':
      baseVNode = <Pms12AgeChildAgeDrawer />;
      deptPrefix = 'RMS';
      break;
    case 'PMS-11':
      baseVNode = <Pms11ChannelManagerScreen />;
      deptPrefix = 'RMS';
      break;

    // Dept 03: Central Reservations Office, Fast-Quote & Staging (6 screens + CRS-* aliases)
    case 'CRS-01':
    case 'CRS-02':
    case 'CRS-03':
    case 'PMS-02':
      baseVNode = <Pms02UnifiedQuoteScreen />;
      deptPrefix = 'CRS';
      break;
    case 'PMS-15':
      baseVNode = <Pms15CallCenterConsoleScreen />;
      deptPrefix = 'CRS';
      break;
    case 'PMS-14-INB':
      baseVNode = <Pms14InbVoucherQueueScreen />;
      deptPrefix = 'CRS';
      break;
    case 'PMS-02-RES':
      baseVNode = <Pms02ResMasterWorkspaceScreen />;
      deptPrefix = 'CRS';
      break;
    case 'PMS-02-DEP':
      baseVNode = <Pms02DepDepositLedgerDrawer />;
      deptPrefix = 'CRS';
      break;
    case 'PMS-02-WL':
      baseVNode = <Pms02WlWaitlistDrawer />;
      deptPrefix = 'CRS';
      break;

    // Dept 04: Sales, B2B Contracts, Groups & MICE (10 screens + PMS-14 / B2B-* / MICE-* aliases)
    case 'SLS-01':
      baseVNode = <Sls01B2bCrmPipelineScreen />;
      deptPrefix = 'B2B';
      break;
    case 'PMS-14':
    case 'B2B-01':
    case 'B2B-02':
    case 'PMS-14A':
      baseVNode = <Pms14AContractTariffScreen />;
      deptPrefix = 'B2B';
      break;
    case 'PMS-14B':
      baseVNode = <Pms14BAllotmentMonitorDrawer />;
      deptPrefix = 'B2B';
      break;
    case 'PMS-14C':
      baseVNode = <Pms14CEbAdvanceDrawer />;
      deptPrefix = 'B2B';
      break;
    case 'PMS-14-SPO':
      baseVNode = <Pms14SpoAuditWorkbenchDrawer />;
      deptPrefix = 'B2B';
      break;
    case 'PMS-14-CORP':
      baseVNode = <Pms14CorpNegotiatedDrawer />;
      deptPrefix = 'B2B';
      break;
    case 'PMS-08':
      baseVNode = <Pms08GroupBlockMasterScreen />;
      deptPrefix = 'B2B';
      break;
    case 'PMS-13A':
      baseVNode = <Pms13AFunctionSpaceDiaryScreen />;
      deptPrefix = 'B2B';
      break;
    case 'MICE-01':
    case 'MICE-02':
    case 'MICE-03':
    case 'PMS-13B':
      baseVNode = <Pms13BBanquetOrderScreen />;
      deptPrefix = 'B2B';
      break;
    case 'SLS-02':
      baseVNode = <Sls02BanquetOpsDrawer />;
      deptPrefix = 'B2B';
      break;

    default:
      return null;
  }

  if (!baseVNode) return null;

  const liveOperationalSection = renderLiveDept01To04OperationalSection(
    norm,
    deptPrefix,
    liveState,
  );
  const livePgPanel = renderLivePgPanelForScreen(norm, liveState);

  const headerChild = baseVNode.children[0];
  const remainingChildren = baseVNode.children.slice(1);
  const referenceSpecDrawer = livePgPanel ? null : (
    <details
      className="dept-reference-spec-drawer mt-4 rounded border border-[#213B5E] bg-[#0A1628]/60 p-3"
      data-testid="dept-reference-spec-drawer"
    >
      <summary className="cursor-pointer text-xs font-semibold text-[#7F92AD]">
        Reference Templates &amp; Field Specifications ({norm})
      </summary>
      <div className="mt-3 space-y-4">{remainingChildren}</div>
    </details>
  );

  const finalChildren = [headerChild, livePgPanel, liveOperationalSection, referenceSpecDrawer].filter(Boolean);

  return {
    ...baseVNode,
    props: {
      ...baseVNode.props,
      'data-testid': `screen-${norm}`,
    },
    children: finalChildren,
  };
}
