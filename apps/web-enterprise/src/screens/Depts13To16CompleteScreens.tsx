import { h, Fragment, stripMarkdownSyntax, humanizeEnum, formatDisplayRef, type VNode, type FC } from '@panoptesh/ui';
import { renderLivePgPanelForScreen } from './screen-pg-table-map.js';
import {
  KidsClubAndRecreationScreen,
  RetailAndConcessionLeasingScreen,
} from './MedicalAndRecreationScreens.js';
import { DepartmentHubScreens } from './ExecutiveAndDeptScreens.js';
import {
  MultiVknFinanceAndGibScreen,
  BankPosAndLogoSyncScreen,
} from './FinanceAndStatutoryScreens.js';
import { NightAuditScreen } from './PMSScreens.js';
import {
  getRouterStateSynchronizer,
  getDefaultStatefulResortDb,
} from '@panoptesh/edge-api-server';

export { Fragment, type VNode };
void Fragment;

// ============================================================================
// Shared Screen Header & Chrome Helpers
// ============================================================================

export interface CanonicalHeaderProps {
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
// Interactive Control Bar & Workbench Component (Depts 13–16)
// ============================================================================

export interface Dept13To16InteractiveWorkbenchProps {
  departmentNumber: number;
  screenCode: string;
}

export const Dept13To16InteractiveWorkbench: FC<Dept13To16InteractiveWorkbenchProps> = ({
  departmentNumber,
  screenCode,
}) => {
  if (departmentNumber === 13) {
    return (
      <div
        data-testid={`interactive-workbench-${screenCode}`}
        className="mt-3 p-3.5 bg-slate-950/80 rounded-lg border border-slate-700 shadow-inner space-y-3"
      >
        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`interactive-form-${screenCode}`}
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-slate-400" />
              <span className="text-xs font-semibold text-emerald-200">
                Dept 13 Recreation, Kids Club Dual-Custody &amp; Activities Workstation
              </span>
            </div>
            <span className="font-mono text-[11px] text-slate-400">
              Target RPC Scope: {screenCode}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Child / Guest ID</label>
              <input
                type="text"
                name="childOrGuestId"
                defaultValue=""
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Guardian Wristband UID</label>
              <input
                type="text"
                name="guardianWristbandUid"
                defaultValue=""
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Custody Action</label>
              <select
                name="custodyAction"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 text-xs focus:ring-1 focus:ring-slate-500"
              >
                <option value="DUAL_CUSTODIAN_RELEASE">
                  Verify Dual-Custodian Biometric/PIN Release
                </option>
                <option value="CHECK_IN_KIDS_CLUB">
                  Register Kids Club Check-In &amp; Allergy Tag
                </option>
                <option value="BOOK_CABANA_SLOT">Reserve VIP Beach/Thermal Cabana</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-400">
              Biometric hash verification • Secondary guardian SMS PIN &amp; severe allergy guard active
            </span>
            <button
              type="submit"
              data-rpc-action="true"
              data-screen-code={screenCode}
              data-testid={`submit-action-${screenCode}`}
              className="px-3 py-1.5 btn btn-primary text-slate-100 rounded font-medium text-xs shadow transition-colors"
             data-action="submit-rpc-action">
              ⚡ Execute Recreation / Kids Club Custody RPC ({screenCode})
            </button>
          </div>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`secondary-form-dept13-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-800 text-xs"
        >
          <input type="hidden" name="router" value="blindReceivingThreeWayMatch" />
          <input type="hidden" name="procedure" value="submitBlindReceivingMatch" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">PO / Receiving Slip</label>
            <input
              type="text"
              name="poNumber"
              defaultValue="PO-WMS-01"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="confirm-blind-receiving"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Confirm Blind Receiving Slip
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`tertiary-form-fefo-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-800 text-xs"
        >
          <input type="hidden" name="router" value="wmsFefoAndButchery" />
          <input type="hidden" name="procedure" value="depleteFefoLot" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">FEFO Lot / SKU</label>
            <input
              type="text"
              name="skuCode"
              defaultValue="SKU-BEEF-01"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="execute-fefo-pick"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Execute FEFO Lot Pick
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`quaternary-form-cayma-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-800 text-xs"
        >
          <input type="hidden" name="router" value="devremulkContractCayma" />
          <input type="hidden" name="procedure" value="evaluateContractCayma" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Devremülk Contract No</label>
            <input
              type="text"
              name="contractNo"
              defaultValue="TS-KMK-2026-01"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="process-tkhk-cayma"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Process TKHK Art. 50 Cayma
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs pt-2 border-t border-slate-800">
          <span className="text-slate-400 font-semibold text-[11px]">Slide-Over Drawers:</span>
          <a
            href={`/?screen=${screenCode}&drawer=REC-02&entityId=EQ-101`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ REC-02 Equipment / Custody Drawer
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=REC-05&entityId=BERTH-01`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ REC-05 Marina / Cabana Berth
          </a>
          <a
            href="/?screen=GX-02&drawer=REC-02&entityId=EQ-101"
            className="px-2 py-0.5 rounded bg-slate-900/80 hover:bg-slate-800 text-slate-400 border border-slate-800 font-mono text-[11px]"
          >
            ↗ Global GX-02 REC-02
          </a>
          <a
            href="/?screen=GX-04&drawer=REC-05&entityId=BERTH-01"
            className="px-2 py-0.5 rounded bg-slate-900/80 hover:bg-slate-800 text-slate-400 border border-slate-800 font-mono text-[11px]"
          >
            ↗ Global GX-04 REC-05
          </a>
        </div>
      </div>
    );
  }

  if (departmentNumber === 14) {
    return (
      <div
        data-testid={`interactive-workbench-${screenCode}`}
        className="mt-3 p-3.5 bg-slate-950/80 rounded-lg border border-slate-700 shadow-inner space-y-3"
      >
        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`interactive-form-${screenCode}`}
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-slate-400" />
              <span className="text-xs font-semibold text-amber-200">
                Dept 14 Procurement, WMS FEFO &amp; Blind Receiving Dock Console
              </span>
            </div>
            <span className="font-mono text-[11px] text-slate-400">
              Target RPC Scope: {screenCode}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="text-slate-400 block mb-1 font-medium">PO / Lot Identifier</label>
              <input
                type="text"
                name="poOrLotId"
                defaultValue="PO-2026-401"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Blind Count Physical Qty</label>
              <input
                type="text"
                name="blindCountQty"
                defaultValue="250.00"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">WMS Dock Operation</label>
              <select
                name="wmsOperation"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 text-xs focus:ring-1 focus:ring-slate-500"
              >
                <option value="VERIFY_3WAY_MATCH">
                  Verify Blind Dock 3-Way Match (PO vs GRN vs e-İrsaliye)
                </option>
                <option value="PICK_EARLIEST_FEFO_LOT">
                  Pick Earliest-Expiring FEFO Stock Lot
                </option>
                <option value="TRANSFER_INTER_DEPOT">
                  Commit Inter-Warehouse Requisition Transfer
                </option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-400">
              Blind dock count isolation • Temperature cold-chain guard (&lt; 4.0°C) • Zero float arithmetic
            </span>
            <button
              type="submit"
              data-rpc-action="true"
              data-screen-code={screenCode}
              data-testid={`submit-action-${screenCode}`}
              className="px-3 py-1.5 btn btn-primary text-slate-100 rounded font-medium text-xs shadow transition-colors"
             data-action="submit-rpc-action">
              ⚡ Commit WMS FEFO / Blind Receiving Match ({screenCode})
            </button>
          </div>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`secondary-form-dept13-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-800 text-xs"
        >
          <input type="hidden" name="router" value="blindReceivingThreeWayMatch" />
          <input type="hidden" name="procedure" value="submitBlindReceivingMatch" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">PO / Receiving Slip</label>
            <input
              type="text"
              name="poNumber"
              defaultValue="PO-WMS-01"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="confirm-blind-receiving"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Confirm Blind Receiving Slip
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`tertiary-form-fefo-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-800 text-xs"
        >
          <input type="hidden" name="router" value="wmsFefoAndButchery" />
          <input type="hidden" name="procedure" value="depleteFefoLot" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">FEFO Lot / SKU</label>
            <input
              type="text"
              name="skuCode"
              defaultValue="SKU-BEEF-01"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="execute-fefo-pick"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Execute FEFO Lot Pick
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`quaternary-form-cayma-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-800 text-xs"
        >
          <input type="hidden" name="router" value="devremulkContractCayma" />
          <input type="hidden" name="procedure" value="evaluateContractCayma" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Devremülk Contract No</label>
            <input
              type="text"
              name="contractNo"
              defaultValue="TS-KMK-2026-01"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="process-tkhk-cayma"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Process TKHK Art. 50 Cayma
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs pt-2 border-t border-slate-800">
          <span className="text-slate-400 font-semibold text-[11px]">Slide-Over Drawers:</span>
          <a
            href={`/?screen=${screenCode}&drawer=WMS-01-RFQ`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ WMS-01-RFQ Bid Matrix
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=WMS-03`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ WMS-03 3-Way Match
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=WMS-05-CNT`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ WMS-05-CNT Stock Take
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=WMS-06-DSP`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ WMS-06-DSP Dispatch
          </a>
        </div>
      </div>
    );
  }

  if (departmentNumber === 15) {
    return (
      <div
        data-testid={`interactive-workbench-${screenCode}`}
        className="mt-3 p-3.5 bg-slate-950/80 rounded-lg border border-slate-700 shadow-inner space-y-3"
      >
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
                Dept 15 Devremülk, TKHK Art. 19 Senet Vault &amp; HOA Arsa Payı Console
              </span>
            </div>
            <span className="font-mono text-[11px] text-slate-400">
              Target RPC Scope: {screenCode}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Contract ID</label>
              <input
                type="text"
                name="contractId"
                defaultValue="CNT-DEV-2026-099"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Senet Serial / ID</label>
              <input
                type="text"
                name="senetId"
                defaultValue="SNT-2026-001"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Statutory Devremülk Action</label>
              <select
                name="devremulkAction"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 text-xs focus:ring-1 focus:ring-slate-500"
              >
                <option value="EXERCISE_14D_CAYMA">
                  Exercise Statutory 14-Day Cayma &amp; Cancel Linked Senets
                </option>
                <option value="COLLECT_PROMISSORY_SENET">
                  Record Nama Yazılı Senet Collection / Bank İskonto
                </option>
                <option value="EXECUTE_RENTAL_POOL_MAHSUP">
                  Execute Rental Pool Revenue -&gt; HOA Aidat Mahsup Offset
                </option>
                <option value="CAST_ARSA_PAYI_VOTE">
                  Cast KMK Weighted Arsa Payı Assembly Vote
                </option>
              </select>
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">KMK Arsa Payı Ratio</label>
              <input
                type="text"
                name="arsaPayiShare"
                defaultValue="240/240000"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-400">
              6502 TKHK Art. 19 nama yazılı senet protection • WebTapu e-Devlet staging active
            </span>
            <button
              type="submit"
              data-rpc-action="true"
              data-screen-code={screenCode}
              data-testid={`submit-action-${screenCode}`}
              className="px-3 py-1.5 btn btn-primary text-slate-100 rounded font-medium text-xs shadow transition-colors"
             data-action="submit-rpc-action">
              ⚡ Execute Devremülk / Senet / HOA Statutory RPC ({screenCode})
            </button>
          </div>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`secondary-form-dept13-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-800 text-xs"
        >
          <input type="hidden" name="router" value="blindReceivingThreeWayMatch" />
          <input type="hidden" name="procedure" value="submitBlindReceivingMatch" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">PO / Receiving Slip</label>
            <input
              type="text"
              name="poNumber"
              defaultValue="PO-WMS-01"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="confirm-blind-receiving"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Confirm Blind Receiving Slip
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`tertiary-form-fefo-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-800 text-xs"
        >
          <input type="hidden" name="router" value="wmsFefoAndButchery" />
          <input type="hidden" name="procedure" value="depleteFefoLot" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">FEFO Lot / SKU</label>
            <input
              type="text"
              name="skuCode"
              defaultValue="SKU-BEEF-01"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="execute-fefo-pick"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Execute FEFO Lot Pick
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`quaternary-form-cayma-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-800 text-xs"
        >
          <input type="hidden" name="router" value="devremulkContractCayma" />
          <input type="hidden" name="procedure" value="evaluateContractCayma" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Devremülk Contract No</label>
            <input
              type="text"
              name="contractNo"
              defaultValue="TS-KMK-2026-01"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="process-tkhk-cayma"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Process TKHK Art. 50 Cayma
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs pt-2 border-t border-slate-800">
          <span className="text-slate-400 font-semibold text-[11px]">Slide-Over Drawers:</span>
          <a
            href={`/?screen=${screenCode}&drawer=TS-02-CRK`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ TS-02-CRK OPC Çark Desk
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=TS-03-TAPU`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ TS-03-TAPU WebTapu Registry
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=TS-04-CAY`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ TS-04-CAY 14-Day Cayma
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=TS-06-RCI`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ TS-06-RCI Exchange Desk
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=TS-11-PRT`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ TS-11-PRT Title Deed Protocol
          </a>
        </div>
      </div>
    );
  }

  // Dept 16: Operational Finance, Multi-VKN GİB E-Fatura, City Ledger AR, 3-Date Kur Farkı, Ana Kasa & Logo REST Bridge
  return (
    <div
      data-testid={`interactive-workbench-${screenCode}`}
      className="mt-3 p-3.5 bg-slate-950/80 rounded-lg border border-slate-700 shadow-inner space-y-3"
    >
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
              Dept 16 Operational Finance, Multi-VKN GİB &amp; Logo Bridge Console
            </span>
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            Target RPC Scope: {screenCode}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="text-slate-400 block mb-1 font-medium">Multi-VKN Entity</label>
            <input
              type="text"
              name="vknEntityId"
              placeholder="Legal Entity VKN (from DB)"
              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
            />
          </div>
          <div>
            <label className="text-slate-400 block mb-1 font-medium">Invoice / Voucher ETTN</label>
            <input
              type="text"
              name="invoiceOrVoucherId"
              placeholder="Invoice No / ETTN UUID"
              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
            />
          </div>
          <div>
            <label className="text-slate-400 block mb-1 font-medium">Finance Action</label>
            <select
              name="financeAction"
              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 text-xs focus:ring-1 focus:ring-slate-500"
            >
              <option value="DISPATCH_LOGO_REST_BATCH">
                Dispatch Idempotent Logo REST API GL Voucher Batch
              </option>
              <option value="POST_3DATE_KUR_FARKI">
                Post 3-Date TCMB Kur Farkı Settlement Invoice
              </option>
              <option value="VERIFY_ANA_KASA_DROP">
                Verify Blind Cashier Drop to Ana Kasa
              </option>
            </select>
          </div>
          <div>
            <label className="text-slate-400 block mb-1 font-medium">Settlement Amount (TRY)</label>
            <input
              type="text"
              name="settlementAmountTry"
              defaultValue="14250.00"
              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-[11px] text-slate-400">
            GİB e-Fatura / e-Arşiv XML validation • Idempotent DOC_NUMBER hash • 2% Konaklama &amp; 0.5% TGA
          </span>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-testid={`submit-action-${screenCode}`}
            className="px-3 py-1.5 btn btn-primary text-slate-100 rounded font-medium text-xs shadow transition-colors"
           data-action="submit-rpc-action">
            ⚡ Commit Multi-VKN Finance / Logo / GİB RPC ({screenCode})
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t border-slate-800 text-xs">
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
          <input type="text" name="poNumber" defaultValue="PO-2026-0412" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="confirm-blind-receiving" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Confirm Blind Receiving</button>
        </form>
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
          <input type="text" name="lotNumber" defaultValue="LOT-FEFO-09" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="execute-fefo-pick" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Execute FEFO Pick</button>
        </form>
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
          <input type="text" name="contractNo" defaultValue="DM-2026-001" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="process-tkhk-cayma" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Process TKHK Cayma</button>
        </form>
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
          <input type="text" name="rciWeekNo" defaultValue="WK-28-2026" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-deposit-week-into-rci" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Deposit Week Into RCI</button>
        </form>
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
          <input type="text" name="agencyVkn" placeholder="Agency VKN (10 digits)" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-generate-batch-e-fatura" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Generate Batch e-Fatura</button>
        </form>
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
          <input type="text" name="taxPeriod" defaultValue={new Date().toISOString().slice(0, 7)} className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-export-tax-return-to-logo" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Export Tax Return to Logo</button>
        </form>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs pt-2 border-t border-slate-800">
        <span className="text-slate-400 font-semibold text-[11px]">Slide-Over Drawers:</span>
        <a
          href={`/?screen=${screenCode}&drawer=FIN-03-REC`}
          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
        >
          ↗ FIN-03-REC Reconciliation
        </a>
        <a
          href={`/?screen=${screenCode}&drawer=FIN-05-DSP`}
          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
        >
          ↗ FIN-05-DSP Dispute Resolution
        </a>
        <a
          href={`/?screen=${screenCode}&drawer=FIN-07-KF`}
          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
        >
          ↗ FIN-07-KF Kur Farkı Settle
        </a>
        <a
          href={`/?screen=${screenCode}&drawer=FIN-08-CON`}
          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
        >
          ↗ FIN-08-CON Consolidation
        </a>
        <a
          href={`/?screen=${screenCode}&drawer=FIN-11-TAX`}
          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
        >
          ↗ FIN-11-TAX Tourism Levy
        </a>
      </div>
    </div>
  );
};

export interface PrimaryLiveDomainGridDept13To16Props {
  screenCode: string;
  tenantId?: string | undefined;
  liveState?: unknown;
}

export const PrimaryLiveDomainGridDept13To16: FC<PrimaryLiveDomainGridDept13To16Props> = ({
  screenCode,
  tenantId = 'default-tenant',
}) => {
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

  // Live entity counters
  const unitsCount = state?.units?.size ?? resortDb?.units?.size ?? 0;
  const reservationsCount = state?.liveReservations?.size ?? resortDb?.reservations?.size ?? 0;
  const staysCount = state?.checkedInStays?.length ?? resortDb?.stays?.size ?? 0;
  const foliosCount = state?.liveFolios?.size ?? resortDb?.folioWindows?.size ?? 0;
  const posChecksCount = state?.livePosChecks?.size ?? resortDb?.posChecks?.size ?? 0;
  const kdsTicketsCount = state?.liveKdsTickets?.size ?? resortDb?.kdsTickets?.size ?? 0;
  const hkTasksCount = resortDb?.hkTasks?.size ?? 0;
  const spaAppointmentsCount = resortDb?.spaAppointments?.size ?? 0;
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

  const recentPosChecks: Array<{ id: string; desc: string }> = [];
  if (state?.livePosChecks) {
    for (const [id, c] of state.livePosChecks.entries()) {
      recentPosChecks.push({
        id,
        desc: `POS Check ${id} | Outlet: ${c.outletId ?? 'Outlet'} | Status: ${c.status ?? 'OPEN'}`,
      });
    }
  }

  const recentKdsTickets: Array<{ id: string; desc: string }> = [];
  if (state?.liveKdsTickets) {
    for (const [id, t] of state.liveKdsTickets.entries()) {
      recentKdsTickets.push({
        id,
        desc: `KDS Ticket ${id} | Table: ${t['tableNumber'] ?? t['table'] ?? 'Table'} | Stage: ${t['stage'] ?? t['status'] ?? 'COOKING'}`,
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

  const recentSpaAppointments: Array<{ id: string; desc: string }> = [];
  if (resortDb?.spaAppointments) {
    for (const [id, a] of resortDb.spaAppointments.entries()) {
      recentSpaAppointments.push({
        id,
        desc: `Spa Appt ${id} | Guest: ${a.guestName ?? 'Guest'} | Facility: ${a.facilityCode ?? 'SPA'} | Status: ${a.status ?? 'CONFIRMED'}`,
      });
    }
  }

  const recentSenetNotes: Array<{ id: string; desc: string }> = [];
  if (resortDb?.senetNotes) {
    for (const [id, s] of resortDb.senetNotes.entries()) {
      recentSenetNotes.push({
        id: s.senetId ?? id,
        desc: `Senet ${s.senetId ?? id} | Debtor: ${s.debtorName ?? 'Debtor'} | Status: ${s.status ?? 'ACTIVE'}`,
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
          <span
            data-testid={`primary-live-revision-${screenCode}`}
            className="px-2 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-700"
          >
            Revision #{revision}
          </span>
          <span
            data-testid={`primary-live-bizdate-${screenCode}`}
            className="px-2 py-0.5 rounded bg-slate-900 text-slate-100 border border-slate-700"
          >
            Business Date: {businessDate}
          </span>
        </div>
      </div>

      {/* Live Domain Counters Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-9 gap-2 font-mono text-[11px]">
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
          <span className="text-slate-400 block text-[10px]">POS Checks:</span>
          <span className="font-bold text-slate-100">{posChecksCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">KDS Tickets:</span>
          <span className="font-bold text-slate-100">{kdsTicketsCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">HK Tasks:</span>
          <span className="font-bold text-slate-100">{hkTasksCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">Spa Appts:</span>
          <span className="font-bold text-slate-100">{spaAppointmentsCount}</span>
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

        {recentPosChecks.length > 0 && (
          <div className="p-2 rounded bg-slate-900 border border-slate-700 space-y-1">
            <span className="text-slate-100 font-bold block text-[10px]">Live POS Checks:</span>
            {recentPosChecks.slice(-3).map((item) => (
              <div key={item.id} data-testid={`live-pos-record-${item.id}`} data-live-mutated="true" className="text-slate-300 truncate">
                <span className="text-slate-100 font-bold">{item.id}</span>: {item.desc}
              </div>
            ))}
          </div>
        )}

        {recentKdsTickets.length > 0 && (
          <div className="p-2 rounded bg-slate-900 border border-slate-700 space-y-1">
            <span className="text-slate-100 font-bold block text-[10px]">Live KDS Tickets:</span>
            {recentKdsTickets.slice(-3).map((item) => (
              <div key={item.id} data-testid={`live-kds-record-${item.id}`} data-live-mutated="true" className="text-slate-300 truncate">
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

        {recentSpaAppointments.length > 0 && (
          <div className="p-2 rounded bg-slate-900 border border-slate-700 space-y-1">
            <span className="text-slate-100 font-bold block text-[10px]">Live Spa Appointments:</span>
            {recentSpaAppointments.slice(-3).map((item) => (
              <div key={item.id} data-testid={`live-spa-record-${item.id}`} data-live-mutated="true" className="text-slate-300 truncate">
                <span className="text-slate-100 font-bold">{item.id}</span>: {item.desc}
              </div>
            ))}
          </div>
        )}

        {recentSenetNotes.length > 0 && (
          <div className="p-2 rounded bg-slate-900 border border-slate-700 space-y-1">
            <span className="text-slate-100 font-bold block text-[10px]">Live Senet Notes:</span>
            {recentSenetNotes.slice(-3).map((item) => (
              <div key={item.id} data-testid={`live-senet-record-${item.id}`} data-live-mutated="true" className="text-slate-300 truncate">
                <span className="text-slate-100 font-bold">{item.id}</span>: {item.desc}
              </div>
            ))}
          </div>
        )}

        {recentWorkOrders.length > 0 && (
          <div className="p-2 rounded bg-slate-900 border border-slate-700 space-y-1">
            <span className="text-slate-100 font-bold block text-[10px]">Live Work Orders:</span>
            {recentWorkOrders.slice(-3).map((item) => (
              <div key={item.id} data-testid={`live-wo-record-${item.id}`} data-live-mutated="true" className="text-slate-300 truncate">
                <span className="text-slate-100 font-bold">{item.id}</span>: {item.desc}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const PrimaryLiveDomainGrid = PrimaryLiveDomainGridDept13To16;
void PrimaryLiveDomainGrid;

export const CanonicalScreenHeader: FC<CanonicalHeaderProps> = ({
  screenCode,
  screenTitle,
  departmentNumber,
  departmentName,
  competitorBenchmark,
  formFactor,
  targetRoles,
  operationalSummary,
}) => {
  void competitorBenchmark;
  void formFactor;
  void targetRoles;
  void departmentNumber;
  const cleanTitle = stripMarkdownSyntax(screenTitle).replace(/\s*\(PostgreSQL\)/gi, '').trim();
  const cleanSummary = stripMarkdownSyntax(operationalSummary).replace(/\s*\(PostgreSQL\)/gi, '').trim();
  const cleanDept = stripMarkdownSyntax(departmentName);
  return (
    <header className="neon-page-header">
      <div className="neon-page-main">
        <div className="neon-page-title-row">
          <span className="neon-page-code">{screenCode}</span>
          <h1 className="neon-page-title">{cleanTitle}</h1>
        </div>
        {cleanSummary && <p className="neon-page-subtitle">{cleanSummary}</p>}
      </div>
      <div className="neon-page-actions">
        <span className="atelier-pill atelier-pill--neutral neon-desktop-only">{cleanDept}</span>
      </div>
    </header>
  );
};
const CanonicalScreenFooter: FC<{
  departmentNumber: number;
  screenCode: string;
  liveState?: PortalLiveStateViewModel | undefined;
}> = ({ departmentNumber, screenCode, liveState }) => {
  void departmentNumber;
  void screenCode;
  void liveState;
  return null;
};

// ============================================================================
// Live State-Driven Operational Workbench for Departments 13–16 (Wave 59)
// ============================================================================

export interface Dept13To16LiveReservationRecord {
  readonly reservationId?: string;
  readonly childId?: string;
  readonly id?: string;
  readonly guestName?: string;
  readonly guestFullName?: string;
  readonly childName?: string;
  readonly roomNumber?: string;
  readonly assignedUnitId?: string;
  readonly unitId?: string;
  readonly guardianWristbandUid?: string;
  readonly primaryCustodian?: string;
  readonly allergen?: string;
  readonly specialTrace?: string;
  readonly childCompletedMonths?: string | number;
  readonly status?: string;
  readonly [key: string]: unknown;
}

export interface Dept13To16LiveRoomRecord {
  readonly unitId?: string;
  readonly roomNumber?: string;
  readonly unitNumber?: string;
  readonly unitCode?: string;
  readonly unitType?: string;
  readonly categoryCode?: string;
  readonly foOccupancyStatus?: string;
  readonly foStatus?: string;
  readonly hkConditionStatus?: string;
  readonly hkCondition?: string;
  readonly guestName?: string;
  readonly currentGuestName?: string;
  readonly [key: string]: unknown;
}

export interface Dept13To16LiveWmsFefoRecord {
  readonly lotId?: string;
  readonly poOrLotId?: string;
  readonly poId?: string;
  readonly id?: string;
  readonly itemName?: string;
  readonly skuCode?: string;
  readonly expiryDate?: string;
  readonly blindCountQty?: string | number;
  readonly dockTempCelsius?: string | number;
  readonly witnessSampleId?: string;
  readonly matchStatus?: string;
  readonly status?: string;
  readonly [key: string]: unknown;
}

export interface Dept13To16LiveDevremulkContractRecord {
  readonly contractId?: string;
  readonly id?: string;
  readonly senetId?: string;
  readonly buyerName?: string;
  readonly guestName?: string;
  readonly debtorName?: string;
  readonly tapuParcel?: string;
  readonly arsaPayiShare?: string;
  readonly weekPeriod?: string;
  readonly contractAmountTry?: string;
  readonly senetType?: string;
  readonly coolingOffStatus?: string;
  readonly caymaStatus?: string;
  readonly status?: string;
  readonly [key: string]: unknown;
}

export interface Dept13To16LiveFolioRecord {
  readonly folioId?: string;
  readonly id?: string;
  readonly reservationId?: string;
  readonly stayId?: string;
  readonly unitId?: string;
  readonly roomNumber?: string;
  readonly guestName?: string;
  readonly payerName?: string;
  readonly sellerVkn?: string;
  readonly vknEntityId?: string;
  readonly balanceTryString?: string;
  readonly folioBalanceTry?: string;
  readonly balance?: string;
  readonly totalBalanceMoney?: { format?: () => string } | string;
  readonly kurFarkiAccount?: string;
  readonly status?: string;
  readonly [key: string]: unknown;
}

export interface Dept13To16LiveOutboxRecord {
  readonly eventId?: string;
  readonly id?: string;
  readonly docNumber?: string;
  readonly invoiceOrVoucherId?: string;
  readonly eventType?: string;
  readonly voucherType?: string;
  readonly type?: string;
  readonly channel?: string;
  readonly sellerVkn?: string;
  readonly vknEntityId?: string;
  readonly amountTry?: string;
  readonly status?: string;
  readonly summary?: string;
  readonly [key: string]: unknown;
}

interface PortalLiveStateViewModel {
  readonly tenantId?: string;
  readonly businessDate?: string;
  readonly liveStateRevision?: number;
  readonly reservations?:
    | readonly Dept13To16LiveReservationRecord[]
    | Map<string, Dept13To16LiveReservationRecord>
    | Record<string, Dept13To16LiveReservationRecord>;
  readonly liveReservations?:
    | readonly Dept13To16LiveReservationRecord[]
    | Map<string, Dept13To16LiveReservationRecord>
    | Record<string, Dept13To16LiveReservationRecord>;
  readonly rooms?:
    | readonly Dept13To16LiveRoomRecord[]
    | Map<string, Dept13To16LiveRoomRecord>
    | Record<string, Dept13To16LiveRoomRecord>;
  readonly units?:
    | readonly Dept13To16LiveRoomRecord[]
    | Map<string, Dept13To16LiveRoomRecord>
    | Record<string, Dept13To16LiveRoomRecord>;
  readonly wmsLots?:
    | readonly Dept13To16LiveWmsFefoRecord[]
    | Map<string, Dept13To16LiveWmsFefoRecord>
    | Record<string, Dept13To16LiveWmsFefoRecord>;
  readonly fefoLots?:
    | readonly Dept13To16LiveWmsFefoRecord[]
    | Map<string, Dept13To16LiveWmsFefoRecord>
    | Record<string, Dept13To16LiveWmsFefoRecord>;
  readonly devremulkContracts?:
    | readonly Dept13To16LiveDevremulkContractRecord[]
    | Map<string, Dept13To16LiveDevremulkContractRecord>
    | Record<string, Dept13To16LiveDevremulkContractRecord>;
  readonly senetNotes?:
    | readonly Dept13To16LiveDevremulkContractRecord[]
    | Map<string, Dept13To16LiveDevremulkContractRecord>
    | Record<string, Dept13To16LiveDevremulkContractRecord>;
  readonly folios?:
    | readonly Dept13To16LiveFolioRecord[]
    | Map<string, Dept13To16LiveFolioRecord>
    | Record<string, Dept13To16LiveFolioRecord>;
  readonly liveFolios?:
    | readonly Dept13To16LiveFolioRecord[]
    | Map<string, Dept13To16LiveFolioRecord>
    | Record<string, Dept13To16LiveFolioRecord>;
  readonly folioWindows?:
    | readonly Dept13To16LiveFolioRecord[]
    | Map<string, Dept13To16LiveFolioRecord>
    | Record<string, Dept13To16LiveFolioRecord>;
  readonly outboxQueue?:
    | readonly Dept13To16LiveOutboxRecord[]
    | Map<string, Dept13To16LiveOutboxRecord>
    | Record<string, Dept13To16LiveOutboxRecord>;
  readonly outboxEvents?:
    | readonly Dept13To16LiveOutboxRecord[]
    | Map<string, Dept13To16LiveOutboxRecord>
    | Record<string, Dept13To16LiveOutboxRecord>;
  readonly liveOutboxItems?:
    | readonly Dept13To16LiveOutboxRecord[]
    | Map<string, Dept13To16LiveOutboxRecord>
    | Record<string, Dept13To16LiveOutboxRecord>;
  readonly [key: string]: unknown;
}

export type Dept13To16LiveStateViewModel = PortalLiveStateViewModel;

let activeDept13To16LiveState: PortalLiveStateViewModel | undefined = undefined;

function extractDept13To16Collection<T extends Record<string, unknown>>(source: unknown): T[] {
  if (!source) return [];
  if (Array.isArray(source)) {
    return source.filter((item): item is T => Boolean(item && typeof item === 'object'));
  }
  if (source instanceof Map) {
    const out: T[] = [];
    for (const [key, val] of source.entries()) {
      if (val && typeof val === 'object') {
        out.push({ _key: String(key), ...(val as Record<string, unknown>) } as unknown as T);
      }
    }
    return out;
  }
  if (typeof source === 'object') {
    const out: T[] = [];
    for (const [key, val] of Object.entries(source as Record<string, unknown>)) {
      if (val && typeof val === 'object') {
        out.push({ _key: key, ...(val as Record<string, unknown>) } as unknown as T);
      }
    }
    return out;
  }
  return [];
}

function formatDept13To16TryLabel(rawVal: unknown, fallback = '0.00 TRY'): string {
  if (rawVal === undefined || rawVal === null || rawVal === '') {
    return fallback;
  }
  if (typeof rawVal === 'object' && rawVal !== null) {
    const maybeFormat = (rawVal as { format?: () => string }).format;
    if (typeof maybeFormat === 'function') {
      const formatted = String(maybeFormat.call(rawVal));
      return formatted.toUpperCase().includes('TRY') ? formatted : `${formatted} TRY`;
    }
  }
  const str = String(rawVal).trim();
  if (!str) return fallback;
  return str.toUpperCase().includes('TRY') ? str : `${str} TRY`;
}

function inferDept13To16DeptNo(screenCode: string, explicitDeptNumber?: number): number {
  if (
    explicitDeptNumber === 13 ||
    explicitDeptNumber === 14 ||
    explicitDeptNumber === 15 ||
    explicitDeptNumber === 16
  ) {
    return explicitDeptNumber;
  }
  const norm = (screenCode ?? '').trim().toUpperCase();
  if (norm.startsWith('WMS-')) return 14;
  if (norm.startsWith('TS-')) return 15;
  if (norm.startsWith('FIN-')) return 16;
  return 13;
}

export function renderLiveDept13To16OperationalSection(
  screenCode: string,
  liveState?: PortalLiveStateViewModel,
  explicitDepartmentNumber?: number,
): VNode | null {
  const effectiveState = liveState ?? activeDept13To16LiveState;
  const tenantId =
    typeof effectiveState?.tenantId === 'string' ? effectiveState.tenantId : 'default-tenant';
  const deptNo = inferDept13To16DeptNo(screenCode, explicitDepartmentNumber);
  const normScreen = (screenCode ?? '').trim().toUpperCase();

  let synchronizer: any = null;
  let resortDb: any = null;
  try {
    synchronizer = getRouterStateSynchronizer(tenantId);
    resortDb = getDefaultStatefulResortDb(tenantId);
  } catch {
    // fallback when edge synchronizer is unavailable
  }

  const effectivePgTables = (
    (effectiveState as Record<string, unknown> | undefined)?.['pgTables'] as Record<string, unknown> | undefined
  );
  const rawPgKids = extractDept13To16Collection<Record<string, unknown>>(
    effectivePgTables?.['kids_club_custody_session'],
  );

  const rawWmsLots = extractDept13To16Collection<Dept13To16LiveWmsFefoRecord>(
    effectiveState?.wmsLots ??
      effectiveState?.fefoLots ??
      effectiveState?.['inventoryLots'] ??
      effectiveState?.['purchaseOrders'] ??
      effectivePgTables?.['wms_depot_physical_lot'],
  );

  const rawDevremulkContracts = extractDept13To16Collection<Dept13To16LiveDevremulkContractRecord>(
    effectiveState?.devremulkContracts ??
      effectiveState?.senetNotes ??
      resortDb?.senetNotes,
  );

  const rawFolios = extractDept13To16Collection<Dept13To16LiveFolioRecord>(
    effectiveState?.folios ??
      effectiveState?.liveFolios ??
      effectiveState?.folioWindows ??
      synchronizer?.state?.liveFolios ??
      resortDb?.folioWindows,
  );

  const rawOutboxQueue = extractDept13To16Collection<Dept13To16LiveOutboxRecord>(
    effectiveState?.outboxQueue ??
      effectiveState?.outboxEvents ??
      effectiveState?.liveOutboxItems ??
      synchronizer?.state?.liveOutboxItems ??
      resortDb?.outboxEvents,
  );

  // DEPT 13: Kids Club Custody — strictly GX-02 with real Kids Club records only (never rooms!)
  if (deptNo === 13) {
    if (normScreen !== 'GX-02') return null;

    interface RecRosterRow {
      readonly rowKey: string;
      readonly childOrResId: string;
      readonly childAndGuestName: string;
      readonly roomNumber: string;
      readonly custodianAndWristband: string;
      readonly anaphylaxisEpipenStatus: string;
      readonly custodyState: string;
    }

    const recRows: RecRosterRow[] = [];
    const seenIds = new Set<string>();

    for (let idx = 0; idx < rawPgKids.length; idx += 1) {
      const k = rawPgKids[idx]!;
      const childOrResId = String(k['custody_session_id'] ?? k['child_id'] ?? `KID-${idx + 1}`);
      if (seenIds.has(childOrResId)) continue;
      seenIds.add(childOrResId);

      recRows.push({
        rowKey: `rec-kid-${childOrResId}-${idx}`,
        childOrResId,
        childAndGuestName: String(k['child_full_name'] ?? k['child_name'] ?? 'Registered Child'),
        roomNumber: String(k['unit_number'] ?? k['room_number'] ?? '—'),
        custodianAndWristband: String(k['guardian_wristband_uid'] ?? k['authorized_guardian_name'] ?? '—'),
        anaphylaxisEpipenStatus: String(k['allergy_notes'] ?? 'None recorded'),
        custodyState: String(k['custody_status'] ?? 'CHECKED_IN'),
      });
    }

    return (
      <section
        data-testid="dept13-live-recreation-roster"
        data-screen-code={screenCode}
        style="background:var(--surface-1);border:1px solid var(--border-hairline);color:var(--text-primary);"
        className="mt-3 p-4 rounded-lg space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2" style="border-bottom:1px solid var(--border-hairline);">
          <div>
            <h3 className="text-sm font-bold" style="color:var(--text-primary);">
              Kids Club Dual-Custodian &amp; Anaphylaxis Safety Roster
            </h3>
            <p className="text-[11px]" style="color:var(--text-secondary);">
              Active Kids Club Sessions ({recRows.length}) · Dual-Custodian Pickup Verification
            </p>
          </div>
          <button
            type="button"
            data-action="verify-custodian-pin"
            className="neon-row-btn neon-row-btn--accent"
          >
            Verify Dual-Custodian Pickup PIN
          </button>
        </div>

        <div className="neon-responsive-table-wrap" style="background:var(--surface-1);border:1px solid var(--border-hairline);border-radius:var(--radius-md);">
          <table className="neon-table">
            <thead>
              <tr>
                <th>Session ID</th>
                <th>Child &amp; Family Guest</th>
                <th>Room</th>
                <th>Authorized Guardians &amp; Wristband</th>
                <th>Allergy / EpiPen Protocol</th>
                <th style="text-align:center;">Custody Status</th>
                <th style="text-align:right;">Release Gate</th>
              </tr>
            </thead>
            <tbody>
              {recRows.length === 0 ? (
                <tr>
                  <td colSpan={7} style="padding:18px;text-align:center;color:var(--text-muted);">
                    No children currently checked into the Kids Club.
                  </td>
                </tr>
              ) : (
                recRows.map((row) => (
                  <tr key={row.rowKey} data-testid={`dept13-rec-row-${row.childOrResId}`}>
                    <td className="font-mono font-bold">{formatDisplayRef(row.childOrResId)}</td>
                    <td>{row.childAndGuestName}</td>
                    <td className="font-mono">{row.roomNumber}</td>
                    <td>{row.custodianAndWristband}</td>
                    <td style="color:var(--accent-bronze);">{row.anaphylaxisEpipenStatus}</td>
                    <td style="text-align:center;">
                      <span className="neon-badge neon-badge--ok">{humanizeEnum(row.custodyState)}</span>
                    </td>
                    <td style="text-align:right;">
                      <button
                        type="button"
                        data-action="verify-custodian-pin"
                        data-child-id={row.childOrResId}
                        className="neon-row-btn neon-row-btn--accent"
                      >
                        Verify Pickup PIN
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  // DEPT 14: WMS Blind Dock & 3-Way Match — strictly WMS-02 / WMS-03
  if (deptNo === 14) {
    if (normScreen !== 'WMS-02' && normScreen !== 'WMS-03') return null;

    interface WmsFefoRow {
      readonly rowKey: string;
      readonly lotOrPoId: string;
      readonly itemAndSupplier: string;
      readonly expiryAndFefoRank: string;
      readonly dockTempAndWitness: string;
      readonly matchStatus: string;
    }

    const wmsRows: WmsFefoRow[] = [];
    const seenIds = new Set<string>();

    for (let idx = 0; idx < rawWmsLots.length; idx += 1) {
      const lot = rawWmsLots[idx]!;
      const lotOrPoId = String(
        lot.lotId ??
          lot.poOrLotId ??
          lot.poId ??
          lot['lot_code'] ??
          lot.id ??
          lot['_key'] ??
          `LOT-FEFO-${idx + 1}`,
      );
      if (seenIds.has(lotOrPoId)) continue;
      seenIds.add(lotOrPoId);

      const itemAndSupplier = String(
        lot.itemName ?? lot.skuCode ?? lot['sku_code'] ?? '—',
      );
      const expiryAndFefoRank = String(
        lot.expiryDate ?? lot['expiry_date'] ?? (lot.blindCountQty !== undefined ? `Blind Qty: ${String(lot.blindCountQty)}` : '—'),
      );
      const dockTempAndWitness = String(
        lot.witnessSampleId ?? (lot.dockTempCelsius !== undefined ? `${String(lot.dockTempCelsius)}°C` : '—'),
      );
      const matchStatus = String(lot.matchStatus ?? lot.status ?? 'PENDING');

      wmsRows.push({
        rowKey: `wms-lot-${lotOrPoId}-${idx}`,
        lotOrPoId,
        itemAndSupplier,
        expiryAndFefoRank,
        dockTempAndWitness,
        matchStatus,
      });
    }

    return (
      <section
        data-testid="dept14-live-wms-fefo-grid"
        data-screen-code={screenCode}
        style="background:var(--surface-1);border:1px solid var(--border-hairline);color:var(--text-primary);"
        className="mt-3 p-4 rounded-lg space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2" style="border-bottom:1px solid var(--border-hairline);">
          <div>
            <h3 className="text-sm font-bold" style="color:var(--text-primary);">
              {normScreen === 'WMS-02' ? 'Blind Receiving Dock & Cold-Chain Inspection' : '3-Way Match Verification (PO ↔ Receiving ↔ e-İrsaliye)'}
            </h3>
            <p className="text-[11px]" style="color:var(--text-secondary);">
              Active Dock Lots ({wmsRows.length}) · Cold-Chain Gate (&lt;4.0°C) · Shelf-Life FEFO Control
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" data-action="execute-fefo-pick" className="neon-row-btn neon-row-btn--accent">
              Execute FEFO Lot Pick
            </button>
            <button type="button" data-action="confirm-blind-receiving" className="neon-row-btn">
              Confirm Blind Receiving
            </button>
          </div>
        </div>

        <div className="neon-responsive-table-wrap" style="background:var(--surface-1);border:1px solid var(--border-hairline);border-radius:var(--radius-md);">
          <table className="neon-table">
            <thead>
              <tr>
                <th>PO / FEFO Lot</th>
                <th>Item &amp; Supplier</th>
                <th>FEFO Expiry / Qty</th>
                <th>Cold-Chain &amp; Witness</th>
                <th style="text-align:center;">Match Status</th>
                <th style="text-align:right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              {wmsRows.length === 0 ? (
                <tr>
                  <td colSpan={6} style="padding:18px;text-align:center;color:var(--text-muted);">
                    No pending dock lots or match items right now.
                  </td>
                </tr>
              ) : (
                wmsRows.map((row) => (
                  <tr key={row.rowKey} data-testid={`dept14-wms-row-${row.lotOrPoId}`}>
                    <td className="font-mono font-bold">{formatDisplayRef(row.lotOrPoId)}</td>
                    <td>{row.itemAndSupplier}</td>
                    <td className="font-mono">{row.expiryAndFefoRank}</td>
                    <td className="font-mono" style="color:var(--accent-cypress);">{row.dockTempAndWitness}</td>
                    <td style="text-align:center;">
                      <span className="neon-badge neon-badge--ok">{humanizeEnum(row.matchStatus)}</span>
                    </td>
                    <td style="text-align:right;white-space:nowrap;">
                      <div style="display:inline-flex;align-items:center;gap:6px;">
                        <button type="button" data-action="execute-fefo-pick" data-lot-id={row.lotOrPoId} className="neon-row-btn neon-row-btn--accent">
                          Pick FEFO
                        </button>
                        <button type="button" data-action="confirm-blind-receiving" data-lot-id={row.lotOrPoId} className="neon-row-btn">
                          Confirm Dock
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  // DEPT 15: Timeshare / Devremülk Contracts — strictly TS-01 / TS-05
  if (deptNo === 15) {
    if (normScreen !== 'TS-01' && normScreen !== 'TS-05') return null;

    interface DevremulkSenetRow {
      readonly rowKey: string;
      readonly contractId: string;
      readonly buyerAndDeedRef: string;
      readonly senetSerialAndType: string;
      readonly contractAmountTry: string;
      readonly coolingOffState: string;
    }

    const tsRows: DevremulkSenetRow[] = [];
    const seenIds = new Set<string>();

    for (let idx = 0; idx < rawDevremulkContracts.length; idx += 1) {
      const c = rawDevremulkContracts[idx]!;
      const contractId = String(
        c.contractId ?? c.senetId ?? c.id ?? c['_key'] ?? `CNT-DEV-2026-${99 + idx}`,
      );
      if (seenIds.has(contractId)) continue;
      seenIds.add(contractId);

      const buyerName = String(c.buyerName ?? c.guestName ?? c.debtorName ?? 'Unassigned Owner');
      const arsaPayi = String(c.arsaPayiShare ?? c.tapuParcel ?? '—');
      const senetSerial = String(c.senetId ?? '—');
      const senetType = String(c.senetType ?? 'NAMA_YAZILI');
      const amountTry = formatDept13To16TryLabel(
        c.contractAmountTry ?? c['amountTry'] ?? c['balanceTryString'],
        '0.00 TRY',
      );
      const coolingOffState = String(
        c.coolingOffStatus ?? c.caymaStatus ?? c.status ?? 'PENDING',
      );

      tsRows.push({
        rowKey: `ts-cnt-${contractId}-${idx}`,
        contractId,
        buyerAndDeedRef: `${buyerName} (${arsaPayi})`,
        senetSerialAndType: `${senetSerial} — ${senetType}`,
        contractAmountTry: amountTry,
        coolingOffState,
      });
    }

    return (
      <section
        data-testid="dept15-live-devremulk-senet-grid"
        data-screen-code={screenCode}
        style="background:var(--surface-1);border:1px solid var(--border-hairline);color:var(--text-primary);"
        className="mt-3 p-4 rounded-lg space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2" style="border-bottom:1px solid var(--border-hairline);">
          <div>
            <h3 className="text-sm font-bold" style="color:var(--text-primary);">
              Devremülk Deed Contracts, TKHK Cooling-Off &amp; Senet Portfolio
            </h3>
            <p className="text-[11px]" style="color:var(--text-secondary);">
              Active Ownership Contracts ({tsRows.length}) · Law 6502 Art. 50 Compliance
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" data-action="process-tkhk-cayma" className="neon-row-btn neon-row-btn--accent">
              Process 14-Day Cooling-Off
            </button>
            <button
              type="button"
              data-action="download-pdf-invoice"
              data-pdf-url="/documents/pdf-download?type=CAYMA_FORM"
              className="neon-row-btn"
            >
              Download Notary Pack PDF
            </button>
          </div>
        </div>

        <div className="neon-responsive-table-wrap" style="background:var(--surface-1);border:1px solid var(--border-hairline);border-radius:var(--radius-md);">
          <table className="neon-table">
            <thead>
              <tr>
                <th>Contract</th>
                <th>Owner &amp; Deed Share</th>
                <th>Promissory Note</th>
                <th className="num-col">Value (TRY)</th>
                <th>Cooling-Off</th>
                <th style="text-align:right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              {tsRows.length === 0 ? (
                <tr>
                  <td colSpan={6} style="padding:20px;text-align:center;color:var(--text-muted);">
                    No active ownership contracts.
                  </td>
                </tr>
              ) : (
                tsRows.map((row) => (
                  <tr key={row.rowKey} data-testid={`dept15-devremulk-row-${row.contractId}`} data-contract-id={row.contractId}>
                    <td className="font-mono" title={row.contractId}>{formatDisplayRef(row.contractId)}</td>
                    <td>{formatDisplayRef(row.buyerAndDeedRef)}</td>
                    <td style="color:var(--text-secondary);">{humanizeEnum(row.senetSerialAndType)}</td>
                    <td className="num-col font-semibold">{row.contractAmountTry}</td>
                    <td>
                      <span className="neon-badge neon-badge--ok">
                        {humanizeEnum(row.coolingOffState)}
                      </span>
                    </td>
                    <td style="text-align:right;white-space:nowrap;">
                      <div style="display:inline-flex;align-items:center;gap:6px;">
                        <button
                          type="button"
                          data-action="process-tkhk-cayma"
                          data-contract-id={row.contractId}
                          className="neon-row-btn neon-row-btn--accent"
                        >
                          Cayma
                        </button>
                        <button
                          type="button"
                          data-action="download-pdf-invoice"
                          data-pdf-url="/documents/pdf-download?type=CAYMA_FORM"
                          data-contract-id={row.contractId}
                          className="neon-row-btn"
                        >
                          ↓ Pack
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  // DEPT 16: GİB UBL-TR Outbox — strictly FIN-02
  if (normScreen !== 'FIN-02') {
    return null;
  }

  interface FinanceOutboxRow {
    readonly rowKey: string;
    readonly docOrFolioId: string;
    readonly vknEntity: string;
    readonly counterpartyAndChannel: string;
    readonly kurFarkiAndTaxSplit: string;
    readonly amountTry: string;
    readonly gibStatus: string;
  }

  const finRows: FinanceOutboxRow[] = [];
  const seenFinIds = new Set<string>();

  for (let idx = 0; idx < rawOutboxQueue.length; idx += 1) {
    const o = rawOutboxQueue[idx]!;
    const docId = String(
      o.eventId ?? o.docNumber ?? o.invoiceOrVoucherId ?? o.id ?? o['_key'] ?? `GIB-ETTN-2026-00${idx + 1}`,
    );
    if (seenFinIds.has(docId)) continue;
    seenFinIds.add(docId);

    const vkn = String(o.sellerVkn ?? o.vknEntityId ?? '—');
    const channel = String(o.channel ?? o.eventType ?? o.voucherType ?? o.type ?? '—');
    const summary = String(o.summary ?? '—');
    const amountTry = formatDept13To16TryLabel(o.amountTry ?? o['grossTry'], '0.00 TRY');
    const gibStatus = String(o.status ?? 'PENDING');

    finRows.push({
      rowKey: `fin-outbox-${docId}-${idx}`,
      docOrFolioId: docId,
      vknEntity: vkn,
      counterpartyAndChannel: channel,
      kurFarkiAndTaxSplit: summary,
      amountTry,
      gibStatus,
    });
  }

  for (let idx = 0; idx < rawFolios.length; idx += 1) {
    const f = rawFolios[idx]!;
    const folioId = String(f.folioId ?? f.id ?? f['_key'] ?? `FOLIO-FIN-${idx + 1}`);
    if (seenFinIds.has(folioId)) continue;
    seenFinIds.add(folioId);

    const vkn = String(f.sellerVkn ?? f.vknEntityId ?? '—');
    const holder = String(f.guestName ?? f.payerName ?? `Room ${String(f.roomNumber ?? f.unitId ?? '—')} Folio`);
    const kurFarki = String(f.kurFarkiAccount ?? '—');
    const amountTry = formatDept13To16TryLabel(
      f.balanceTryString ?? f.folioBalanceTry ?? f.balance ?? f.totalBalanceMoney,
      '0.00 TRY',
    );
    const gibStatus = String(f.status ?? 'OPEN');

    finRows.push({
      rowKey: `fin-folio-${folioId}-${idx}`,
      docOrFolioId: folioId,
      vknEntity: vkn,
      counterpartyAndChannel: holder,
      kurFarkiAndTaxSplit: kurFarki,
      amountTry,
      gibStatus,
    });
  }

  return (
    <section
      data-testid="dept16-live-finance-outbox-grid"
      data-screen-code={screenCode}
      style="background:var(--surface-1);border:1px solid var(--border-hairline);color:var(--text-primary);"
      className="mt-3 p-4 rounded-lg space-y-3 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2" style="border-bottom:1px solid var(--border-hairline);">
        <div>
          <h3 className="text-sm font-bold" style="color:var(--text-primary);">
            Multi-VKN Folio, FX Variance &amp; GİB UBL-TR Outbox
          </h3>
          <p className="text-[11px]" style="color:var(--text-secondary);">
            Active Folios ({rawFolios.length}) · GİB Outbox ({rawOutboxQueue.length}) · Statutory Tax Entity Isolation
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-action="gib-retry-doc"
            data-doc-id={finRows[0]?.docOrFolioId ?? ''}
            className="neon-row-btn neon-row-btn--accent"
          >
            Retry GİB / Logo
          </button>
          <button
            type="button"
            data-action="gib-void-doc"
            data-doc-id={finRows[0]?.docOrFolioId ?? ''}
            className="neon-row-btn"
          >
            Void Document
          </button>
          <button
            type="button"
            data-action="download-pdf-invoice"
            data-pdf-url="/documents/pdf-download?type=UBL_EFATURA"
            className="neon-row-btn"
          >
            Download UBL-TR PDF
          </button>
        </div>
      </div>

      <div className="neon-responsive-table-wrap" style="background:var(--surface-1);border:1px solid var(--border-hairline);border-radius:var(--radius-md);">
        <table className="neon-table">
          <thead>
            <tr>
              <th>ETTN / Folio / Doc</th>
              <th>Seller Tax Entity</th>
              <th>Counterparty / Channel</th>
              <th>Tax &amp; FX Details</th>
              <th style="text-align:right;">Amount (TRY)</th>
              <th style="text-align:center;">Outbox Status</th>
              <th style="text-align:right;">Actions</th>
            </tr>
          </thead>
          <tbody>
            {finRows.length === 0 ? (
              <tr>
                <td colSpan={7} style="padding:18px;text-align:center;color:var(--text-muted);">
                  No GİB e-Document outbox events pending.
                </td>
              </tr>
            ) : (
              finRows.map((row) => (
                <tr key={row.rowKey} data-testid={`dept16-fin-row-${row.docOrFolioId}`}>
                  <td className="font-mono font-bold">{formatDisplayRef(row.docOrFolioId)}</td>
                  <td className="font-mono">{row.vknEntity}</td>
                  <td>{row.counterpartyAndChannel}</td>
                  <td style="color:var(--text-secondary);">{row.kurFarkiAndTaxSplit}</td>
                  <td className="font-mono font-bold" style="text-align:right;color:var(--accent-cypress);">{row.amountTry}</td>
                  <td style="text-align:center;">
                    <span className="neon-badge neon-badge--ok">{humanizeEnum(row.gibStatus)}</span>
                  </td>
                  <td style="text-align:right;white-space:nowrap;">
                    <div style="display:inline-flex;align-items:center;gap:6px;">
                      <button type="button" data-action="gib-retry-doc" data-doc-id={row.docOrFolioId} className="neon-row-btn neon-row-btn--accent">
                        Retry
                      </button>
                      <button type="button" data-action="gib-void-doc" data-doc-id={row.docOrFolioId} className="neon-row-btn">
                        Void
                      </button>
                      <button
                        type="button"
                        data-action="download-pdf-invoice"
                        data-pdf-url="/documents/pdf-download?type=UBL_EFATURA"
                        data-doc-id={row.docOrFolioId}
                        className="neon-row-btn"
                      >
                        PDF
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}


// ============================================================================
// DEPARTMENT 13: RECREATION, KIDS CLUB, ADVENTURE PARK, SPORTS, RENTALS & ENTERTAINMENT (8 screens)
// ============================================================================

// 1. GX-02: Kids Club Dual-Custodian Check-In/Out & Allergy Guard (delegates to KidsClubAndRecreationScreen)
export const Gx02KidsClubScreen: FC = () => {
  return (
    <div data-testid="screen-GX-02" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="GX-02"
        screenTitle="Multi-Tier Kids Club Custody, Allergy & Educator Ratio Console"
        departmentNumber={13}
        departmentName="Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment"
        competitorBenchmark="KidCheck / ElektraWeb *Mini Club*"
        formFactor="WORKSPACE"
        targetRoles="Kids Club Mgr, Educator"
        operationalSummary="Live age-tier headcount vs. staff ratio bar, child photo & severe allergy banner, authorized guardian gallery, and policy-toggled Guardian Wristband / Photo pick-up verification."
      />
      <KidsClubAndRecreationScreen liveState={activeDept13To16LiveState} />
      <CanonicalScreenFooter departmentNumber={13} screenCode="GX-02" />
    </div>
  );
};

// 2. GX-03: Adventure Park, Zipline, Climbing Wall & Digital Liability Waiver Studio
export const Gx03AdventureParkScreen: FC = () => {
  return (
    <div
      data-testid="screen-GX-03"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="GX-03"
        screenTitle="Adventure Park & Activity Risk Acknowledgement Console"
        departmentNumber={13}
        departmentName="Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment"
        competitorBenchmark="Smartwaiver / Roller"
        formFactor="WORKSPACE"
        targetRoles="Adventure Safety Master, Instructor"
        operationalSummary="Activity slot capacity grid (Zipline, ATV, Climbing, Archery), participant weight/age check, and digital signature pad with automatic < 216 months Parent/Guardian Co-Signature gate."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Zipline Canopy</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">PENDING</div>
          <div className="text-xs text-slate-400 mt-1">No live lane status</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Climbing Tower</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Active</div>
          <div className="text-xs text-slate-400 mt-1">No live lane telemetry</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Harness Inspection Log</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Inspected</div>
          <div className="text-xs text-slate-400 mt-1">No live inspections logged</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Parent Co-Signature Lock</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">&lt; 216m LOCKED</div>
          <div className="text-xs text-slate-400 mt-1">Minor guardian gate enforced</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          Harness &amp; Carabiner Daily Torque &amp; Fall-Arrest Log
        </h3>
        <table className="w-full text-xs text-left">
          <thead className="text-slate-400 border-b border-slate-700">
            <tr>
              <th className="py-2">Harness ID</th>
              <th className="py-2">Type / Brand</th>
              <th className="py-2">Carabiner Torque</th>
              <th className="py-2">Dynamic Fall Count</th>
              <th className="py-2">Inspector Badge</th>
              <th className="py-2 text-right">Inspection Result</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={6} className="py-4 text-center text-slate-400">
                No live records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          Participant Waiver Queue &amp; Minor Age Gate (&lt; 216 Months)
        </h3>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs space-y-2">
          <div className="text-slate-400">No live participant waiver records in database.</div>
          <div className="flex gap-2">
            <button
              type="button"
              className="px-2 py-1 btn btn-primary rounded text-slate-100 font-semibold"
              data-action="dept-action-sign-on-tablet"
            >
              Sign on Tablet
            </button>
            <button
              type="button"
              className="btn btn-secondary px-2 py-1 bg-slate-700 hover:bg-slate-600 rounded text-slate-200"
              data-action="dept-action-verify-id"
            >
              Verify ID
            </button>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={13} screenCode="GX-03" />
    </div>
  );
};

// 3. GX-05: Daily Animation, Amphitheater Show & Sports Tournament Schedule Board
export const Gx05EntertainmentScheduleScreen: FC = () => {
  return (
    <div
      data-testid="screen-GX-05"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="GX-05"
        screenTitle="Daily Entertainment Schedule, Tournaments & Campus Trails Console"
        departmentNumber={13}
        departmentName="Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment"
        competitorBenchmark="Resort digital signage / paper boards"
        formFactor="WORKSPACE"
        targetRoles="Entertainment Dir, Animator, DJ/Tech"
        operationalSummary="Daily activity/show publisher (pushes live to Guest App APP-01 & Smart TVs), animator shift roster, tournament bracket generator, and optional QR campus nature trail setup."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Guest App Broadcast</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">STANDBY</div>
          <div className="text-xs text-slate-400 mt-1">APP-01 &amp; In-Room IPTVs</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Amphitheater Show</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">—</div>
          <div className="text-xs text-slate-400 mt-1">No live show scheduled</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Animators on Duty</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Staff</div>
          <div className="text-xs text-slate-400 mt-1">No live shift records</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Tournaments Active</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Brackets</div>
          <div className="text-xs text-slate-400 mt-1">No active brackets</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          Daily Activity &amp; Amphitheater Schedule
        </h3>
        <table className="w-full text-xs text-left">
          <thead className="text-slate-400 border-b border-slate-700">
            <tr>
              <th className="py-2">Time</th>
              <th className="py-2">Activity / Event</th>
              <th className="py-2">Location</th>
              <th className="py-2">Lead Animator</th>
              <th className="py-2">Target Demographic</th>
              <th className="py-2 text-right">App Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={6} className="py-4 text-center text-slate-400">
                No live records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-2">
          <h4 className="text-xs font-semibold text-slate-300 uppercase">
            Tournament Bracket Generator
          </h4>
          <div className="text-xs text-slate-400">
            No live tournament brackets in database.
          </div>
          <button
            type="button"
            className="px-3 py-1.5 text-xs btn btn-primary rounded text-slate-100 font-semibold"
           data-action="dept-action-generate-new-bracket">
            Generate New Bracket
          </button>
        </div>
        <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-2">
          <h4 className="text-xs font-semibold text-slate-300 uppercase">
            QR Campus Nature Trail Setup
          </h4>
          <div className="text-xs text-slate-400">
            No live trail checkpoints configured in database.
          </div>
          <button
            type="button"
            className="btn btn-secondary px-3 py-1.5 text-xs bg-slate-700 hover:bg-slate-600 rounded text-slate-200 font-semibold"
           data-action="dept-action-manage-trail-checkpoints">
            Manage Trail Checkpoints
          </button>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={13} screenCode="GX-05" />
    </div>
  );
};

// 4. GX-06: Interactive VIP Cabana, Pavilion & Beach Sunbed Booking Map
export const Gx06CabanaSunbedMapScreen: FC = () => {
  return (
    <div
      data-testid="screen-GX-06"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="GX-06"
        screenTitle="Interactive VIP Cabana, Pavilion & Beach Sunbed Booking Map"
        departmentNumber={13}
        departmentName="Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment"
        competitorBenchmark="SevenRooms *Cabana* / Poolside maps"
        formFactor="WORKSPACE"
        targetRoles="Cabana Supervisor, Concierge, Guest App"
        operationalSummary="Interactive map of pool/beach/thermal cabanas, dynamic day-rate pricing, villa complimentary inclusion matcher, and live Cabana F&B waiter call-button feed."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">VIP Cabanas Total</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Units</div>
          <div className="text-xs text-slate-400 mt-1">0 Occupied Today</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Day Rate Pricing</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">No live tariff loaded</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Villa Inclusions</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Comp Matched</div>
          <div className="text-xs text-slate-400 mt-1">No live inclusions</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Active Call-Buttons</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Pending</div>
          <div className="text-xs text-slate-400 mt-1">No active F&amp;B calls</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          Interactive 2D Cabana &amp; Forest Gazebo Map
        </h3>
        <div className="p-4 bg-slate-900 border border-slate-700 rounded text-xs space-y-2">
          <div className="text-slate-400">No live cabana or gazebo records in database.</div>
          <button
            type="button"
            className="px-2 py-0.5 btn btn-primary rounded text-slate-100 font-semibold"
            data-action="dept-action-book-now"
          >
            Book Now
          </button>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={13} screenCode="GX-06" />
    </div>
  );
};

// 5. GX-07: Excursion Bus Seat-Map, Kumanya & Tour Concession Console
export const Gx07ExcursionBusScreen: FC = () => {
  return (
    <div
      data-testid="screen-GX-07"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="GX-07"
        screenTitle="Excursion Bus Seat-Map, *Kumanya* & Tour Concession Console"
        departmentNumber={13}
        departmentName="Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment"
        competitorBenchmark="Standalone tour agency sheets"
        formFactor="WORKSPACE"
        targetRoles="Excursion Coord, Concierge"
        operationalSummary="Coach seat picker (19/27/45 seats), automated kitchen box-lunch (Kumanya) order trigger, licensed TÜRSAB tour agency commission/manifest handoff, and driver return roll-call checklist."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Active Tour</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">—</div>
          <div className="text-xs text-slate-400 mt-1">No live excursion scheduled</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Coach Capacity</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0/0 Booked</div>
          <div className="text-xs text-slate-400 mt-1">No coach assigned</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Kumanya Box-Lunches</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Ordered</div>
          <div className="text-xs text-slate-400 mt-1">No live orders</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">TÜRSAB Manifest</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">PENDING</div>
          <div className="text-xs text-slate-400 mt-1">No agency handoff staged</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          Coach 45-Seat Passenger Manifest &amp; Kitchen Kumanya Trigger
        </h3>
        <table className="w-full text-xs text-left">
          <thead className="text-slate-400 border-b border-slate-700">
            <tr>
              <th className="py-2">Seat</th>
              <th className="py-2">Guest Name</th>
              <th className="py-2">Room</th>
              <th className="py-2">Dietary / Kumanya</th>
              <th className="py-2">Passport / TCKN</th>
              <th className="py-2 text-right">Roll-Call</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={6} className="py-4 text-center text-slate-400">
                No live records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={13} screenCode="GX-07" />
    </div>
  );
};

// 6. GX-09: Bike, ATV & Sports Equipment Rental Shop Console
export const Gx09EquipmentRentalScreen: FC = () => {
  return (
    <div
      data-testid="screen-GX-09"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="GX-09"
        screenTitle="Bike, ATV & Sports Equipment Rental Shop Console"
        departmentNumber={13}
        departmentName="Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment"
        competitorBenchmark="Rentrax / Resort Rental POS"
        formFactor="WORKSPACE"
        targetRoles="Rental Shop Mgr, Equipment Tech"
        operationalSummary="Guest wristband scan, serialized barcode checkout (Bikes, E-Bikes, ATVs, Helmets, Sports Gear), waiver verification link (GX-03), locker assignment, and checkout return alert."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Fleet in Custody</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Active</div>
          <div className="text-xs text-slate-400 mt-1">No active rentals</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Helmet Pre-Check</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">PENDING</div>
          <div className="text-xs text-slate-400 mt-1">No live inspections</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Waiver Link (GX-03)</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">PENDING</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting live riders</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Hourly Folio Post</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">0.00 TRY/hr</div>
          <div className="text-xs text-slate-400 mt-1">No live charges posted</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          Serialized Rental Fleet Checkout &amp; Return Custody
        </h3>
        <table className="w-full text-xs text-left">
          <thead className="text-slate-400 border-b border-slate-700">
            <tr>
              <th className="py-2">Unit Code</th>
              <th className="py-2">Description</th>
              <th className="py-2">Helmet Serial</th>
              <th className="py-2">Guest / Wristband</th>
              <th className="py-2">Hourly Rate</th>
              <th className="py-2">Due Return</th>
              <th className="py-2 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                No live records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={13} screenCode="GX-09" />
    </div>
  );
};

// 7. GX-15: Sports Court, Tee-Time & Group Class Booking Grid (DRAWER)
export const Gx15SportsCourtDrawer: FC = () => {
  return (
    <div
      data-testid="screen-GX-15"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="GX-15"
        screenTitle="Sports Court, Tee-Time & Group Class Booking Grid"
        departmentNumber={13}
        departmentName="Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment"
        competitorBenchmark="Mindbody / Club booking tools"
        formFactor="DRAWER"
        targetRoles="Sports Instructor, Concierge, Receptionist"
        operationalSummary="Books tennis/padel/basketball courts, football pitches, and group fitness classes using the shared multi-resource scheduling engine."
      />

      <div className="p-4 bg-slate-800 rounded border border-slate-700 text-xs space-y-2">
        <div className="text-slate-400">No live sports court or class bookings in database.</div>
        <button
          type="button"
          className="px-2 py-1 btn btn-primary rounded text-slate-100 text-xs font-semibold"
          data-action="dept-action-quick-reserve"
        >
          Quick Reserve
        </button>
      </div>
      <CanonicalScreenFooter departmentNumber={13} screenCode="GX-15" />
    </div>
  );
};

// 8. GX-16: Vetted Babysitting & Private Childcare Booking Console (DRAWER)
export const Gx16BabysittingDrawer: FC = () => {
  return (
    <div
      data-testid="screen-GX-16"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="GX-16"
        screenTitle="Vetted Babysitting & Private Childcare Booking Console"
        departmentNumber={13}
        departmentName="Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment"
        competitorBenchmark="Alice / Concierge logs"
        formFactor="DRAWER"
        targetRoles="Babysitting Coord, Kids Club Mgr, Concierge"
        operationalSummary="Matches vetted educators/babysitters to in-room childcare requests, enforces age/sibling limits, logs parent contact instructions, and posts hourly charges to the guest folio."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          In-Room Vetted Childcare Booking &amp; Folio Charging
        </h3>
        <div className="p-3 bg-slate-900 rounded border border-slate-700 text-xs text-slate-400">
          No live childcare bookings in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={13} screenCode="GX-16" />
    </div>
  );
};

// ============================================================================
// DEPARTMENT 14: PROCUREMENT, CENTRAL WAREHOUSE (WMS), RECEIVING & COST CONTROL (11 screens)
// ============================================================================

// 9. WMS-01A: Department Purchase Request (PR) & Store Pull Request Console
export const Wms01APurchaseRequisitionScreen: FC = () => {
  return (
    <div
      data-testid="screen-WMS-01A"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="WMS-01A"
        screenTitle="Departmental Purchase Requisition & Store Pull Request Console"
        departmentNumber={14}
        departmentName="Procurement, Central Warehouse (`WMS`), Receiving & Cost Control"
        competitorBenchmark="Materials Control / ElektraWeb *Talep Fişi*"
        formFactor="WORKSPACE"
        targetRoles="All Dept Heads, Exec Chef, Housekeeper, Chief Eng"
        operationalSummary="Allows departments to request stock from the Central Warehouse (Store Transfer) or request external purchasing (Purchase Requisition) against budget pars."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Monthly F&amp;B Budget</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">No live budget loaded</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Committed PR Spend</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">0.0% ceiling utilized</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Available Spend</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting live allocation</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Pending Requisitions</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Awaiting HOD</div>
          <div className="text-xs text-slate-400 mt-1">No live requisitions</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          Departmental Requisition Ledger &amp; Par Validation
        </h3>
        <table className="w-full text-xs text-left">
          <thead className="text-slate-400 border-b border-slate-700">
            <tr>
              <th className="py-2">PR Ref</th>
              <th className="py-2">Dept / Requestor</th>
              <th className="py-2">Item Description</th>
              <th className="py-2">Qty Requested</th>
              <th className="py-2">Estimated Value</th>
              <th className="py-2">Type</th>
              <th className="py-2 text-right">Approval Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                No live records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={14} screenCode="WMS-01A" />
    </div>
  );
};

// 10. WMS-01B: Supplier RFQ, Sealed-Bid Comparison Matrix & Purchase Order (PO) Studio
export const Wms01BPurchaseOrderStudioScreen: FC = () => {
  return (
    <div
      data-testid="screen-WMS-01B"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="WMS-01B"
        screenTitle="Purchasing RFQ, 3-Quote Bid Matrix & Purchase Order (`PO`) Studio"
        departmentNumber={14}
        departmentName="Procurement, Central Warehouse (`WMS`), Receiving & Cost Control"
        competitorBenchmark="Materials Control / BirchStreet / ElektraWeb *Satınalma*"
        formFactor="WORKSPACE"
        targetRoles="Purchasing Dir, Category Buyer"
        operationalSummary="Consolidates approved requisitions, collects supplier bids, normalizes cash vs. credit payment terms, and issues approved Purchase Orders."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          Sealed-Bid 3-Quote Comparison Matrix
        </h3>
        <div className="p-4 bg-slate-900 border border-slate-700 rounded text-xs text-slate-400">
          No live supplier quotes in database.
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          Approved Purchase Order (PO) Generator
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Generated PO Number</span>
            <div className="font-mono font-bold text-slate-100 mt-1">—</div>
            <div className="text-slate-400 mt-1">No live PO staged</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Total PO Value</span>
            <div className="font-mono font-bold text-slate-100 mt-1">0.00 TRY</div>
            <div className="text-slate-400 mt-1">Awaiting bid selection</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Delivery Receiving Dock</span>
            <div className="font-bold text-slate-200 mt-1">—</div>
            <div className="text-slate-400 mt-1">Not scheduled</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700 flex flex-col justify-center">
            <button
              type="button"
              className="px-3 py-2 btn btn-primary rounded text-slate-100 font-bold"
             data-action="dept-action-1-click-issue-po-to-supplier">
              1-Click Issue PO to Supplier
            </button>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={14} screenCode="WMS-01B" />
    </div>
  );
};

// 11. WMS-02: Blind Receiving Dock, Truck Scale & Cold-Chain Temp Acceptance Console
export const Wms02BlindReceivingDockScreen: FC = () => {
  return (
    <div
      data-testid="screen-WMS-02"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="WMS-02"
        screenTitle="Blind Receiving Dock, Cold-Chain & Lot Barcode Console"
        departmentNumber={14}
        departmentName="Procurement, Central Warehouse (`WMS`), Receiving & Cost Control"
        competitorBenchmark="Materials Control *Receiving* / ElektraWeb *Tesellüm*"
        formFactor="WORKSPACE"
        targetRoles="Receiving Clerk, Receiving Sup"
        operationalSummary="Supplier delivery queue, policy-toggled Blind SKU list (PO quantities hidden), weight/count entry (scale or manual), core temperature log, and FEFO expiry (SKT) barcode printer."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Blind Dock Policy</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">ACTIVE</div>
          <div className="text-xs text-slate-400 mt-1">PO quantities hidden from dock clerk</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Truck Scale Reading</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">0.00 kg</div>
          <div className="text-xs text-slate-400 mt-1">No live scale reading</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Cold-Chain Temperature</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">—</div>
          <div className="text-xs text-amber-400 mt-1">&gt; 4.0°C reject lock active</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">FEFO Barcodes Printed</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Lots</div>
          <div className="text-xs text-slate-400 mt-1">No live lots printed</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          Dock Delivery Verification Queue (PO Quantity Hidden)
        </h3>
        <table className="w-full text-xs text-left">
          <thead className="text-slate-400 border-b border-slate-700">
            <tr>
              <th className="py-2">Item Code</th>
              <th className="py-2">Description</th>
              <th className="py-2">PO Target Qty</th>
              <th className="py-2">Clerk Counted Qty</th>
              <th className="py-2">Core Temp (°C)</th>
              <th className="py-2">FEFO Expiry (SKT)</th>
              <th className="py-2 text-right">Acceptance Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                No live records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={14} screenCode="WMS-02" />
    </div>
  );
};

// 12. WMS-03: 3-Way Match (PO <-> GİB e-İrsaliye <-> e-Fatura) & Price/Qty Tolerance Workbench
export const Wms03ThreeWayMatchScreen: FC = () => {
  return (
    <div
      data-testid="screen-WMS-03"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="WMS-03"
        screenTitle="Automated 3-Way Match (`PO <-> Receiving <-> e-İrsaliye / e-Fatura`)"
        departmentNumber={14}
        departmentName="Procurement, Central Warehouse (`WMS`), Receiving & Cost Control"
        competitorBenchmark="SAP *MIRO* / Logo *Fatura Eşleştirme*"
        formFactor="WORKSPACE"
        targetRoles="Cost Controller, AP Accountant, Purchasing"
        operationalSummary="Side-by-side comparison of PO Price/Qty, Dock Count/Weight, and Supplier e-İrsaliye / e-Fatura; 1-click approval for Logo / Mikro AP voucher export or discrepancy claim (e-İade / Red)."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Column 1: PO */}
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-2">
          <div className="text-xs font-bold text-slate-100 uppercase">
            1. Purchase Order
          </div>
          <div className="text-xs text-slate-400">No live PO selected in database.</div>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">PO Quantity:</span>
              <span className="font-mono font-bold text-slate-200">0.00</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Contract Unit Price:</span>
              <span className="font-mono font-bold text-slate-200">0.00 TRY</span>
            </div>
            <div className="flex justify-between border-t border-slate-700 pt-1">
              <span className="text-slate-400 font-bold">Total PO Amount:</span>
              <span className="font-mono font-bold text-slate-100">0.00 TRY</span>
            </div>
          </div>
        </div>

        {/* Column 2: Dock Receiving */}
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-2">
          <div className="text-xs font-bold text-slate-200 uppercase">
            2. Receiving Dock Scale
          </div>
          <div className="text-xs text-slate-400">No live receiving slip in database.</div>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Actual Counted:</span>
              <span className="font-mono font-bold text-slate-200">0.00</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Net Weight Scale:</span>
              <span className="font-mono font-bold text-slate-200">0.00 kg</span>
            </div>
            <div className="flex justify-between border-t border-slate-700 pt-1">
              <span className="text-slate-400 font-bold">Quantity Variance:</span>
              <span className="font-mono font-bold text-slate-300">—</span>
            </div>
          </div>
        </div>

        {/* Column 3: GİB E-Invoice */}
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-2">
          <div className="text-xs font-bold text-amber-400 uppercase">
            3. GİB e-Fatura
          </div>
          <div className="text-xs text-slate-400">No live e-Fatura linked in database.</div>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Invoiced Quantity:</span>
              <span className="font-mono font-bold text-slate-200">0.00</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Invoiced Unit Price:</span>
              <span className="font-mono font-bold text-slate-200">0.00 TRY</span>
            </div>
            <div className="flex justify-between border-t border-slate-700 pt-1">
              <span className="text-slate-400 font-bold">Total Invoiced:</span>
              <span className="font-mono font-bold text-slate-200">0.00 TRY</span>
            </div>
          </div>
        </div>
      </div>

      <div className="p-4 bg-slate-800 rounded border border-slate-700 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold text-slate-200 uppercase">
            3-Way Match Workbench Ready
          </div>
          <div className="text-xs text-slate-400 mt-1">
            No live 3-way match records in database.
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className="px-3 py-1.5 btn btn-primary rounded text-slate-100 text-xs font-bold"
           data-action="dept-action-export-ap-voucher-to-logo-mikro">
            Export AP Voucher to Logo / Mikro
          </button>
          <button
            type="button"
            className="btn btn-secondary px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded text-slate-200 text-xs"
           data-action="dept-action-claim-discrepancy-e-ade">
            Claim Discrepancy (e-İade)
          </button>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={14} screenCode="WMS-03" />
    </div>
  );
};

// 13. WMS-04: Multi-Warehouse FEFO Lot/Batch Inventory & Inter-Depot Transfer Studio
// (delegates to DepartmentHubScreens)
export const Wms04MultiDepotFefoScreen: FC = () => {
  return (
    <div data-testid="screen-WMS-04" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="WMS-04"
        screenTitle="Multi-Depot `FEFO` Stock Ledger, Wine Bin & Inter-Depot Transfers"
        departmentNumber={14}
        departmentName="Procurement, Central Warehouse (`WMS`), Receiving & Cost Control"
        competitorBenchmark="Materials Control *Stores* / ElektraWeb *Stok & Ambar*"
        formFactor="WORKSPACE"
        targetRoles="Warehouse Keeper, Cost Controller"
        operationalSummary="Multi-depot inventory matrix (Main Store, Cold Rooms, Wine Cellar Bins, Kitchens, Bars, HK, Spa, Technical), FEFO lot picking, par-level alerts, and inter-depot transfer slips."
      />
      <DepartmentHubScreens />
      <CanonicalScreenFooter departmentNumber={14} screenCode="WMS-04" />
    </div>
  );
};

// 14. WMS-08: Monthly Physical Stocktake, Blind Count Sheet & AvT (Actual vs Theoretical) Food Cost Variance Studio
export const Wms08AvtCostVarianceScreen: FC = () => {
  return (
    <div
      data-testid="screen-WMS-08"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="WMS-08"
        screenTitle="Monthly Actual vs. Theoretical (`AvT`) Cost Variance & Staff Meal Workbench"
        departmentNumber={14}
        departmentName="Procurement, Central Warehouse (`WMS`), Receiving & Cost Control"
        competitorBenchmark="Materials Control *AvT* / CrunchTime"
        formFactor="WORKSPACE"
        targetRoles="Cost Controller, Exec Chef, F&B Dir"
        operationalSummary="Physical stock-take comparison against Theoretical usage (POS + Buffet + BEO + Waste + Staff Cafeteria Meals), unexplained shrinkage ranking by SKU/outlet, and period close export to Logo / Mikro."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Actual Food Cost %</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.0%</div>
          <div className="text-xs text-slate-400 mt-1">No live period closed</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Theoretical Depletion</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">Recipe POS + Buffet + BEO</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Staff Cafeteria Meals</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">Allocated to 770 HR cost center</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Unexplained Shrinkage</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">No live variance recorded</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          Top Unexplained Shrinkage Ranking (High-Value Ingredients)
        </h3>
        <table className="w-full text-xs text-left">
          <thead className="text-slate-400 border-b border-slate-700">
            <tr>
              <th className="py-2">SKU</th>
              <th className="py-2">Item Description</th>
              <th className="py-2">Opening + Inbound</th>
              <th className="py-2">Actual Count</th>
              <th className="py-2">Theoretical POS</th>
              <th className="py-2">Variance Delta</th>
              <th className="py-2 text-right">Cost Impact</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                No live records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={14} screenCode="WMS-08" />
    </div>
  );
};

// 15. WMS-09A: Spoilage, Breakage & Ullage (Zayi) Drawer (DRAWER)
export const Wms09ASpoilageBreakageDrawer: FC = () => {
  return (
    <div
      data-testid="screen-WMS-09A"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="WMS-09A"
        screenTitle="Spoilage, Expiration & Equipment Breakage Write-Off Console"
        departmentNumber={14}
        departmentName="Procurement, Central Warehouse (`WMS`), Receiving & Cost Control"
        competitorBenchmark="Manual write-off forms"
        formFactor="DRAWER"
        targetRoles="Cost Controller, Warehouse Keeper, Chief Steward"
        operationalSummary="Logs expired/spoiled food lots and broken operating equipment with photo evidence and supervisor sign-off."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <span className="text-xs text-slate-400 uppercase">Food Spoilage Write-Off</span>
          <div className="text-base font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-slate-400">No live records in database.</div>
          <div className="text-xs text-slate-300 mt-1">GL Account: 740.03 Waste</div>
        </div>
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <span className="text-xs text-slate-400 uppercase">Beverage Ullage (Zayi)</span>
          <div className="text-base font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-slate-400">No live records in database.</div>
          <div className="text-xs text-slate-300 mt-1">GL Account: 740.04 Ullage</div>
        </div>
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <span className="text-xs text-slate-400 uppercase">Chinaware / Glass Breakage</span>
          <div className="text-base font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-slate-400">No live records in database.</div>
          <div className="text-xs text-slate-300 mt-1">Awaiting supervisor sign-off</div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={14} screenCode="WMS-09A" />
    </div>
  );
};

// 16. WMS-09B: Consignment Stock, Returnable Keg/Crate/Pallet Deposit (Depozito) Drawer (DRAWER)
export const Wms09BReturnToVendorDrawer: FC = () => {
  return (
    <div
      data-testid="screen-WMS-09B"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="WMS-09B"
        screenTitle="Return-to-Vendor (`RTV`) & Outbound `e-İrsaliye` Console"
        departmentNumber={14}
        departmentName="Procurement, Central Warehouse (`WMS`), Receiving & Cost Control"
        competitorBenchmark="Logo *Satınalma İade*"
        formFactor="DRAWER"
        targetRoles="Receiving Sup, Warehouse Keeper, AP Spec"
        operationalSummary="Processes damaged/rejected supplier goods, generates outbound Return e-İrsaliye / e-İade Faturası drafts, and deducts vendor balances."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Returnable Kegs, Beverage Crates &amp; Euro-Pallet Deposit Ledger
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Euro-Pallets in Yard</span>
            <div className="font-bold text-slate-200 mt-1">0 Pallets On Loan</div>
            <div className="text-slate-400 mt-1 font-mono">Deposit Value: 0.00 TRY</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Beer Kegs (50L Stainless)</span>
            <div className="font-bold text-slate-200 mt-1">0 Empty Kegs Due Return</div>
            <div className="text-slate-400 mt-1 font-mono">Deposit Value: 0.00 TRY</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Outbound e-İrsaliye Draft</span>
            <div className="font-mono font-bold text-slate-100 mt-1">—</div>
            <button
              type="button"
              className="mt-2 px-2 py-1 btn btn-primary rounded text-slate-100 font-bold"
             data-action="dept-action-sign-and-dispatch-to-g-b">
              Sign &amp; Dispatch to GİB
            </button>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={14} screenCode="WMS-09B" />
    </div>
  );
};

// 17. WMS-11: Fixed Asset (ATİK / Demirbaş) Acquisition, Barcode Tagging & Custody Transfer Studio
export const Wms11ItemMasterContractScreen: FC = () => {
  return (
    <div
      data-testid="screen-WMS-11"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="WMS-11"
        screenTitle="Item Master, UoM Conversions, Approved Vendors & Price Contracts"
        departmentNumber={14}
        departmentName="Procurement, Central Warehouse (`WMS`), Receiving & Cost Control"
        competitorBenchmark="Materials Control *Master Data* / Logo *Malzeme Kartları*"
        formFactor="WORKSPACE"
        targetRoles="Cost Controller, Category Buyer, Platform Admin"
        operationalSummary="Manages SKU cards, multi-tier Unit-of-Measure conversions (Case -> Kg -> Portion), Logo / Mikro GL account mappings, vendor hygiene docs, and contracted price lists."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Item Master SKUs</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Cards</div>
          <div className="text-xs text-slate-400 mt-1">No live SKUs loaded</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Fixed Assets (Demirbaş)</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 ATİK Assets</div>
          <div className="text-xs text-slate-400 mt-1">Barcode &amp; RFID Tagged</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Active Price Contracts</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Suppliers</div>
          <div className="text-xs text-slate-400 mt-1">No live contracts loaded</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">UoM Conversion Tiers</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">3-Tier Matrix</div>
          <div className="text-xs text-slate-400 mt-1">Case -&gt; Kg -&gt; Portion</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          Fixed Asset (ATİK) Registry &amp; Departmental Custody Transfer
        </h3>
        <table className="w-full text-xs text-left">
          <thead className="text-slate-400 border-b border-slate-700">
            <tr>
              <th className="py-2">Barcode Tag</th>
              <th className="py-2">Asset Description</th>
              <th className="py-2">Acquisition Date</th>
              <th className="py-2">Current Custodian</th>
              <th className="py-2">Department Location</th>
              <th className="py-2 text-right">Book Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={6} className="py-4 text-center text-slate-400">
                No live records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={14} screenCode="WMS-11" />
    </div>
  );
};

// 18. WMS-12: Approved Vendor List (AVL), Halal/ISO Certificate Expiry & Performance Scorecard Drawer (DRAWER)
export const Wms12MobileStockTakeDrawer: FC = () => {
  return (
    <div
      data-testid="screen-WMS-12"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="WMS-12"
        screenTitle="Mobile Handheld Stock-Take & Cycle-Count App"
        departmentNumber={14}
        departmentName="Procurement, Central Warehouse (`WMS`), Receiving & Cost Control"
        competitorBenchmark="Handheld inventory apps"
        formFactor="DRAWER"
        targetRoles="Warehouse Keeper, Cost Controller, Bar Mgr"
        operationalSummary="Offline-capable shelf barcode scanner and blind count entry app feeding directly into WMS-08 month-end and mid-month cycle counts."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Approved Vendor List (AVL) Hygiene &amp; Halal / ISO Certification Expiry
        </h3>
        <div className="p-3 bg-slate-900 rounded border border-slate-700 text-xs space-y-2">
          <div className="text-slate-400">No live vendor certification or cycle-count records in database.</div>
          <button
            type="button"
            className="px-2 py-1 btn btn-primary rounded text-slate-100 font-bold"
           data-action="dept-action-sync-handheld-count">
            Sync Handheld Count
          </button>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={14} screenCode="WMS-12" />
    </div>
  );
};

// 19. WMS-13: Emergency Direct-to-Outlet Local Market Purchase (Avans Alım) Drawer (DRAWER)
export const Wms13DailyMarketListDrawer: FC = () => {
  return (
    <div
      data-testid="screen-WMS-13"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="WMS-13"
        screenTitle="Daily Fresh Perishables Market List (*Günlük Pazar Listesi*)"
        departmentNumber={14}
        departmentName="Procurement, Central Warehouse (`WMS`), Receiving & Cost Control"
        competitorBenchmark="Hotel Excel market lists"
        formFactor="DRAWER"
        targetRoles="Exec Chef, Category Buyer"
        operationalSummary="Rapid daily ordering & 3-supplier quote sheet for fresh produce, fish, dairy, and bakery items with next-morning dock routing."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Emergency Direct-to-Outlet Local Market Purchase (Avans Alım)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Advance Ref &amp; Requestor</span>
            <div className="font-bold text-slate-200 mt-1">—</div>
            <div className="text-slate-400 mt-1 font-mono">Disbursed: 0.00 TRY</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Local Market Expense Receipt</span>
            <div className="font-bold text-slate-200 mt-1">No live records in database.</div>
            <div className="text-slate-400 font-mono mt-1">Spent: 0.00 TRY</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Cash Return to Safe</span>
            <div className="font-mono font-bold text-slate-100 mt-1">0.00 TRY Returned</div>
            <button
              type="button"
              className="mt-2 px-2 py-1 btn btn-primary rounded text-slate-100 font-bold"
             data-action="dept-action-close-and-post-avans-al-m">
              Close &amp; Post Avans Alım
            </button>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={14} screenCode="WMS-13" />
    </div>
  );
};

// ============================================================================
// DEPARTMENT 15: DEEDED TIMESHARE (DEVREMÜLK), VACATION CLUB & HOA (SITE YÖNETİMİ) (14 screens)
// ============================================================================

// 20. TS-01: Annual Devremülk Dönem Takvimi, Staggered Fri/Sat/Sun Changeover & 53rd Maintenance Week Matrix
function formatShortPeriodDate(val: unknown): string {
  if (!val) return '';
  const iso = val instanceof Date
    ? (Number.isNaN(val.getTime()) ? '' : val.toISOString().slice(0, 10))
    : String(val).trim().slice(0, 10);
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const mIdx = Math.max(0, Math.min(11, parseInt(match[2]!, 10) - 1));
  return `${months[mIdx]} ${match[3]}`;
}

export const Ts01PeriodCalendarMatrixScreen: FC<{ liveState?: PortalLiveStateViewModel | undefined }> = (props) => {
  const effectiveState = props.liveState ?? activeDept13To16LiveState;
  const effectiveRec = (effectiveState && typeof effectiveState === 'object'
    ? (effectiveState as Record<string, unknown>)
    : {}) as Record<string, unknown>;
  const pgTables = (effectiveRec['pgTables'] && typeof effectiveRec['pgTables'] === 'object'
    ? (effectiveRec['pgTables'] as Record<string, readonly Record<string, unknown>[]>)
    : {}) as Record<string, readonly Record<string, unknown>[]>;

  const periodRows = extractDept13To16Collection<Record<string, unknown>>(pgTables['ts_period_calendar_master']);
  const contractRows = extractDept13To16Collection<Record<string, unknown>>(pgTables['timeshare_deed_contract']);
  const electionRows = extractDept13To16Collection<Record<string, unknown>>(pgTables['ts_annual_usage_election']);
  const topologyUnits = (
    effectiveRec['facilityTopology'] &&
    typeof effectiveRec['facilityTopology'] === 'object' &&
    Array.isArray((effectiveRec['facilityTopology'] as Record<string, unknown>)['units'])
      ? ((effectiveRec['facilityTopology'] as Record<string, unknown>)['units'] as readonly Record<string, unknown>[])
      : []
  );

  const rciContractIds = new Set<string>();
  for (const el of electionRows) {
    const path = String(el['election_path'] ?? '').toUpperCase();
    const cid = String(el['ts_contract_id'] ?? '');
    if (cid && (path === 'RCI_EXCHANGE' || path === 'CLUB_POINTS_DEPOSIT' || path.includes('RCI'))) {
      rciContractIds.add(cid);
    }
  }

  const activeContracts = contractRows.filter((c) => {
    const st = String(c['contract_status'] ?? '').toUpperCase();
    return st !== 'RESCINDED_CAYMA' && st !== 'CANCELLED';
  });

  const periodByNo = new Map<number, Record<string, unknown>>();
  const extraMaintPeriods: Array<Record<string, unknown>> = [];
  for (const pRow of periodRows) {
    const pNo = Number(pRow['annual_period_no'] ?? 0);
    if (pNo >= 1 && pNo <= 24) {
      if (!periodByNo.has(pNo)) periodByNo.set(pNo, pRow);
    } else if (pNo > 24) {
      extraMaintPeriods.push(pRow);
    }
  }

  const contractsByPeriod = new Map<number, { assigned: number; rci: number }>();
  for (const c of activeContracts) {
    const pNo = Number(c['annual_period_no'] ?? 0);
    if (pNo <= 0) continue;
    const cid = String(c['ts_contract_id'] ?? c['contract_id'] ?? '');
    const cur = contractsByPeriod.get(pNo) ?? { assigned: 0, rci: 0 };
    cur.assigned += 1;
    if (cid && rciContractIds.has(cid)) {
      cur.rci += 1;
    }
    contractsByPeriod.set(pNo, cur);
  }

  const totalDeedableUnits = topologyUnits.length;
  const configuredStatutoryCount = Array.from(periodByNo.keys()).length;
  const maintenanceCount = periodRows.filter(
    (r) => Boolean(r['is_annual_bakim_period']) || String(r['season_band'] ?? '').toUpperCase() === 'MAINTENANCE_LOCK',
  ).length;
  const totalRciCount = Array.from(contractsByPeriod.values()).reduce((sum, v) => sum + v.rci, 0);

  const quarters = [
    {
      id: 'Q1',
      title: 'Q1 · Winter Thermal',
      seasonClass: 'ts-season--winter',
      defaultSeasonLabel: 'Winter Thermal',
      periods: [1, 2, 3, 4, 5, 6],
    },
    {
      id: 'Q2',
      title: 'Q2 · Spring',
      seasonClass: 'ts-season--spring',
      defaultSeasonLabel: 'Spring',
      periods: [7, 8, 9, 10, 11, 12],
    },
    {
      id: 'Q3',
      title: 'Q3 · Summer Platinum',
      seasonClass: 'ts-season--summer',
      defaultSeasonLabel: 'Summer Platinum',
      periods: [13, 14, 15, 16, 17, 18],
    },
    {
      id: 'Q4',
      title: 'Q4 · Autumn',
      seasonClass: 'ts-season--autumn',
      defaultSeasonLabel: 'Autumn',
      periods: [19, 20, 21, 22, 23, 24],
    },
  ] as const;

  return (
    <div
      data-testid="screen-TS-01"
      className="dept-screen-wrapper space-y-5"
    >
      <CanonicalScreenHeader
        screenCode="TS-01"
        screenTitle="4D Fractional Deed Inventory & Period Calendar (Dönem Takvimi) Matrix"
        departmentNumber={15}
        departmentName="Deeded Timeshare (Devremülk), Vacation Club Sales & Condominium / HOA (Site Yönetimi)"
        competitorBenchmark="Riser / SPI Timeshare Inventory"
        formFactor="WORKSPACE"
        targetRoles="Sales Dir, Contract Officer, Owner Services"
        operationalSummary="Visual 24-period statutory KMK Art. 59 calendar matrix (15-day minimum periods), live deeded ownership allocation, RCI/Club deposits, and maintenance lock periods."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="v2-kpi-card" style="background:var(--bg-surface);border:1px solid var(--border-hairline);border-radius:var(--radius-md);padding:14px;">
          <div style="font-size:11px;font-weight:600;text-transform:uppercase;color:var(--text-muted);">Configured Periods</div>
          <div className="tabular-nums" style="font-size:22px;font-weight:700;color:var(--text-primary);margin-top:4px;">
            {configuredStatutoryCount} / 24
          </div>
          <div style="font-size:11.5px;color:var(--text-secondary);margin-top:2px;">KMK Art. 59 (&gt;= 15-day statutory)</div>
        </div>
        <div className="v2-kpi-card" style="background:var(--bg-surface);border:1px solid var(--border-hairline);border-radius:var(--radius-md);padding:14px;">
          <div style="font-size:11px;font-weight:600;text-transform:uppercase;color:var(--text-muted);">Active Deed Contracts</div>
          <div className="tabular-nums" style="font-size:22px;font-weight:700;color:var(--accent-cypress);margin-top:4px;">
            {activeContracts.length}
          </div>
          <div style="font-size:11.5px;color:var(--text-secondary);margin-top:2px;">Live deeds across {totalDeedableUnits} property units</div>
        </div>
        <div className="v2-kpi-card" style="background:var(--bg-surface);border:1px solid var(--border-hairline);border-radius:var(--radius-md);padding:14px;">
          <div style="font-size:11px;font-weight:600;text-transform:uppercase;color:var(--text-muted);">RCI / Club Deposits</div>
          <div className="tabular-nums" style="font-size:22px;font-weight:700;color:var(--accent-bronze);margin-top:4px;">
            {totalRciCount}
          </div>
          <div style="font-size:11.5px;color:var(--text-secondary);margin-top:2px;">Elected into exchange / points pool</div>
        </div>
        <div className="v2-kpi-card" style="background:var(--bg-surface);border:1px solid var(--border-hairline);border-radius:var(--radius-md);padding:14px;">
          <div style="font-size:11px;font-weight:600;text-transform:uppercase;color:var(--text-muted);">Maintenance Lock</div>
          <div className="tabular-nums" style="font-size:22px;font-weight:700;color:var(--text-primary);margin-top:4px;">
            {maintenanceCount}
          </div>
          <div style="font-size:11.5px;color:var(--text-secondary);margin-top:2px;">Bakım Haftası / HOA reserve periods</div>
        </div>
      </div>

      {/* Visual Annual 24-Period Devremülk Matrix (100% Live PostgreSQL) */}
      <section className="ts-matrix-panel" data-testid="ts-01-annual-period-matrix" aria-label="24-Period Annual Devremülk Matrix">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
          <div>
            <h2 style="margin:0;font-size:15px;font-weight:600;color:var(--text-primary);">
              Annual 24-Period Devremülk Matrix (KMK Art. 59 · 15-Day Periods)
            </h2>
            <p style="margin:3px 0 0;font-size:12px;color:var(--text-secondary);">
              Hydrated from live period calendar master, timeshare deed contracts, and annual usage elections.
            </p>
          </div>
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">
            <span className="atelier-pill atelier-pill--ready">Assigned</span>
            <span className="atelier-pill atelier-pill--neutral">Available</span>
            <span className="atelier-pill atelier-pill--bronze">RCI Deposited</span>
            <span className="atelier-pill atelier-pill--warm">Maintenance Lock</span>
          </div>
        </div>

        <div className="ts-quarter-grid">
          {quarters.map((q) => (
            <div key={q.id} className="ts-quarter-card" data-testid={`ts-quarter-${q.id}`}>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <strong style="font-size:12.5px;color:var(--text-primary);">{q.title}</strong>
                <span style="font-size:11px;color:var(--text-muted);">6 × 15-day periods</span>
              </div>
              <div className="ts-period-grid">
                {q.periods.map((pNo) => {
                  const cfg = periodByNo.get(pNo);
                  const counts = contractsByPeriod.get(pNo) ?? { assigned: 0, rci: 0 };
                  const isMaint = Boolean(
                    cfg &&
                      (Boolean(cfg['is_annual_bakim_period']) ||
                        String(cfg['season_band'] ?? '').toUpperCase() === 'MAINTENANCE_LOCK'),
                  );
                  const startLbl = cfg ? formatShortPeriodDate(cfg['period_start_date']) : '';
                  const endLbl = cfg ? formatShortPeriodDate(cfg['period_end_date']) : '';
                  const nightsLbl = cfg ? `${Number(cfg['period_nights'] ?? 15)}n` : '15n';
                  const seasonText = cfg && cfg['season_band']
                    ? humanizeEnum(String(cfg['season_band']))
                    : q.defaultSeasonLabel;
                  const availableCount = totalDeedableUnits > 0
                    ? Math.max(0, totalDeedableUnits - counts.assigned)
                    : null;

                  return (
                    <div
                      key={pNo}
                      className={`ts-period-cell ${isMaint ? 'ts-season--maint' : q.seasonClass}`}
                      data-testid={`ts-period-cell-${pNo}`}
                    >
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
                        <span className="ref-code" style="font-size:12px;font-weight:700;color:var(--text-primary);">
                          P{String(pNo).padStart(2, '0')}
                        </span>
                        <span style="font-size:10.5px;font-weight:600;color:var(--text-secondary);">
                          {seasonText}
                        </span>
                      </div>
                      <div style="font-size:11px;color:var(--text-muted);" className="tabular-nums">
                        {startLbl && endLbl ? `${startLbl} – ${endLbl} · ${nightsLbl}` : 'Not configured in calendar'}
                      </div>
                      <div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:2px;">
                        <span
                          className={`atelier-pill ${counts.assigned > 0 ? 'atelier-pill--ready' : 'atelier-pill--neutral'}`}
                          style="font-size:10px;padding:1px 6px;"
                        >
                          Assigned: {counts.assigned}
                        </span>
                        <span
                          className="atelier-pill atelier-pill--neutral"
                          style="font-size:10px;padding:1px 6px;"
                        >
                          Avail: {availableCount !== null ? availableCount : '—'}
                        </span>
                        {counts.rci > 0 && (
                          <span
                            className="atelier-pill atelier-pill--bronze"
                            style="font-size:10px;padding:1px 6px;"
                          >
                            RCI: {counts.rci}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {extraMaintPeriods.length > 0 && (
          <div style="display:flex;flex-wrap:wrap;gap:8px;padding-top:4px;border-top:1px solid var(--border-hairline);">
            {extraMaintPeriods.map((mp, idx) => {
              const pNo = Number(mp['annual_period_no'] ?? 53);
              const sLbl = formatShortPeriodDate(mp['period_start_date']);
              const eLbl = formatShortPeriodDate(mp['period_end_date']);
              return (
                <div
                  key={`maint-${pNo}-${idx}`}
                  className="ts-period-cell ts-season--maint"
                  style="min-width:220px;"
                  data-testid={`ts-period-cell-${pNo}`}
                >
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                    <span className="ref-code" style="font-size:12px;font-weight:700;color:var(--text-primary);">
                      P{String(pNo).padStart(2, '0')} · Maintenance
                    </span>
                    <span className="atelier-pill atelier-pill--warm" style="font-size:10px;">Bakım Haftası</span>
                  </div>
                  <div style="font-size:11px;color:var(--text-secondary);">
                    {sLbl && eLbl ? `${sLbl} – ${eLbl}` : 'Maintenance Reserve'}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <CanonicalScreenFooter departmentNumber={15} screenCode="TS-01" />
    </div>
  );
};

// 21. TS-13: OPC Field Lead Capture, Tour Qualification & Çark Gift Voucher Drawer (DRAWER)
export const Ts13OpcLeadTourDeskDrawer: FC = () => {
  return (
    <div
      data-testid="screen-TS-13"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="TS-13"
        screenTitle="OPC Lead Qualification, Tour Invitation & Gift Voucher Desk"
        departmentNumber={15}
        departmentName="Deeded Timeshare (*Devremülk*), Vacation Club Sales & Condominium / HOA (*Site Yönetimi*)"
        competitorBenchmark="SPI *Marketing / OPC*"
        formFactor="DRAWER"
        targetRoles="OPC Mgr, Sales Host"
        operationalSummary="Logs in-house/local tour prospects, schedules tour slots, issues tour attendance gift vouchers (Spa/Dining with Marketing İkram cost-center & tax chargeback), and tracks lead-to-tour conversion."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          OPC Lead Capture &amp; Çark Gift Voucher Desk (760 Marketing Cost Center)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Prospect Couple</span>
            <div className="font-bold text-slate-200 mt-1">Murat &amp; Aslı Yılmaz</div>
            <div className="text-slate-300">Qualified: Married, Homeowner, 35-55 yo</div>
            <div className="text-slate-400 mt-1">Assigned OPC Agent (Beach Walk)</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Tour Slot &amp; Assigned Table</span>
            <div className="font-bold text-slate-100 mt-1">Scheduled Tour Slot</div>
            <div className="text-slate-300">Assigned Sales Rep</div>
            <div className="text-emerald-400 mt-1">Check-in confirmed in lounge</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Çark Gift Voucher Issued</span>
            <div className="font-bold text-amber-400 mt-1 font-mono">Configured Spa Pass</div>
            <div className="text-slate-400">760 Marketing Cost Center Chargeback</div>
            <button
              type="button"
              className="mt-2 px-2 py-1 btn btn-primary rounded text-slate-100 font-bold"
             data-action="dept-action-print-gift-voucher">
              Print Gift Voucher
            </button>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={15} screenCode="TS-13" />
    </div>
  );
};

// 22. TS-02: Sales Deck Presentation, Unit/Period Availability & Pricing Calculator Studio
export const Ts02SalesTourReceptionScreen: FC = () => {
  return (
    <div
      data-testid="screen-TS-02"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="TS-02"
        screenTitle="Sales Tour Reception, Prospect Check-In & Rep Rotation (*Çark*) Lounge"
        departmentNumber={15}
        departmentName="Deeded Timeshare (*Devremülk*), Vacation Club Sales & Condominium / HOA (*Site Yönetimi*)"
        competitorBenchmark="SPI *Tour Reception*"
        formFactor="WORKSPACE"
        targetRoles="Sales Host, Sales Director, T.O. Mgr"
        operationalSummary="Prospect arrival check-in, automated fair rep rotation wheel (Çark), live table timer, and T.O. closing manager call button."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Active Tour Tables</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">Live Tables</div>
          <div className="text-xs text-emerald-400 mt-1">8 Reps on Presentation</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Fair Rep Rotation (Çark)</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">NEXT: Rep #04</div>
          <div className="text-xs text-slate-400 mt-1">Assigned Closer (Top Closer)</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">T.O. Closer Stage</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">3 Active</div>
          <div className="text-xs text-slate-400 mt-1">T.O. Manager on table</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Unit Pricing Par</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">2BR High Summer Period</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          Live Sales Floor Table Timer &amp; T.O. Manager Dispatch
        </h3>
        <table className="w-full text-xs text-left">
          <thead className="text-slate-400 border-b border-slate-700">
            <tr>
              <th className="py-2">Table</th>
              <th className="py-2">Sales Rep</th>
              <th className="py-2">Prospect Family</th>
              <th className="py-2">Elapsed Time</th>
              <th className="py-2">Current Presentation Stage</th>
              <th className="py-2 text-right">T.O. Manager Button</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td className="py-2 font-mono font-bold text-slate-200">Table 01</td>
              <td className="py-2">Assigned Rep</td>
              <td className="py-2">Prospect Party</td>
              <td className="py-2 font-mono text-amber-400">65 mins</td>
              <td className="py-2">Unit &amp; Thermal Facility Tour Completed</td>
              <td className="py-2 text-right">
                <button
                  type="button"
                  className="px-2.5 py-1 btn btn-primary rounded text-slate-100 font-bold"
                 data-action="dept-action-call-t-o-closer">
                  CALL T.O. CLOSER
                </button>
              </td>
            </tr>
            <tr>
              <td className="py-2 font-mono font-bold text-slate-200">Table 04</td>
              <td className="py-2">Assigned Closer</td>
              <td className="py-2">Dr. Melis Tekin &amp; Spouse</td>
              <td className="py-2 font-mono text-emerald-400">25 mins</td>
              <td className="py-2">Video Deck &amp; Ownership Concept</td>
              <td className="py-2 text-right text-slate-400">Presentation in progress</td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={15} screenCode="TS-02" />
    </div>
  );
};

// 23. TS-03: Contract Generation, Notary Power-of-Attorney (Vekalet) & WebTapu Title-Deed Transfer Tracker
export const Ts03StatutoryContractScreen: FC = () => {
  return (
    <div
      data-testid="screen-TS-03"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="TS-03"
        screenTitle="Statutory Contract & Pre-Information Generator (`KMK` vs. `TKHK`)"
        departmentNumber={15}
        departmentName="Deeded Timeshare (*Devremülk*), Vacation Club Sales & Condominium / HOA (*Site Yönetimi*)"
        competitorBenchmark="Custom Word/PDF templates"
        formFactor="WORKSPACE"
        targetRoles="Contract Officer, Compliance"
        operationalSummary="Legal instrument selector (with building permit & Decree 32 FX residency check), automated Pre-Information Form (Ön Bilgilendirme), acknowledgment capture, and Dynamic 14-Day Cooling-Off Lock initialization."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Statutory Legal Instrument</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">634 KMK / 6502 TKHK</div>
          <div className="text-xs text-slate-400 mt-1">Dual legal framework selector</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Pre-Info (Ön Bilgilendirme)</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">GENERATED</div>
          <div className="text-xs text-slate-400 mt-1">14-day statutory disclosure</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Decree 32 FX Gate</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">TRY COMPLIANT</div>
          <div className="text-xs text-slate-400 mt-1">TR resident Turkish Lira lock</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">WebTapu Application</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">STAGED</div>
          <div className="text-xs text-slate-400 mt-1">Notary POA &amp; Parcel Registry</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          Contract Instrument Generator &amp; Mandatory 14-Day Cooling-Off Gate
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 bg-slate-900 rounded border border-slate-700 space-y-2">
            <span className="font-bold text-slate-100 uppercase text-sm">
              Buyer Details &amp; Legal Instrument
            </span>
            <div className="flex justify-between">
              <span className="text-slate-400">Buyer Name:</span>
              <span className="font-bold text-slate-200">Registered Owner</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">TCKN:</span>
              <span className="font-mono text-slate-200">—</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Selected Unit:</span>
              <span className="font-bold text-slate-200">Block B Unit 204 (Period 18)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Contract Total Price:</span>
              <span className="font-mono font-bold text-emerald-400">0.00 TRY</span>
            </div>
          </div>
          <div className="p-4 bg-slate-900 rounded border border-slate-700 space-y-2">
            <span className="font-bold text-amber-400 uppercase text-sm">
              Notary &amp; Cooling-Off Protocol
            </span>
            <div className="text-slate-300">
              Notary Power-of-Attorney (Vekalet) staged for WebTapu official transfer upon Day 15+
              escrow release.
            </div>
            <div className="p-2 bg-slate-900 border border-slate-700 rounded text-amber-300">
              Zero down-payment or promissory note collection permitted until 14-day statutory
              cooling-off period elapses.
            </div>
            <button
              type="button"
              className="w-full py-2 btn btn-primary rounded text-slate-100 font-bold"
             data-action="dept-action-issue-statutory-contract-and-initialize-14-day-l">
              Issue Statutory Contract &amp; Initialize 14-Day Lock
            </button>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={15} screenCode="TS-03" />
    </div>
  );
};

// 24. TS-04: TKHK Art. 50 14-Day Statutory Cayma Hakkı (Cooling-Off) Escrow & Cancellation Vault
// (delegates to DepartmentHubScreens)
export const Ts04CoolingOffTrackerScreen: FC = () => {
  return (
    <div data-testid="screen-TS-04" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="TS-04"
        screenTitle="14-Day Statutory Cooling-Off (*Cayma*) & Cancellation Tracker"
        departmentNumber={15}
        departmentName="Deeded Timeshare (*Devremülk*), Vacation Club Sales & Condominium / HOA (*Site Yönetimi*)"
        competitorBenchmark="Manual Excel tracking"
        formFactor="WORKSPACE"
        targetRoles="Compliance Officer, Contract Officer"
        operationalSummary="Dynamic 14-day countdown queue (gated on 3 statutory document delivery proofs), 1-click zero-penalty withdrawal (including post-unlock Day-14 dispatch reversal), early wire refund trigger, and Day 15 payment unlock."
      />
      <DepartmentHubScreens />
      <CanonicalScreenFooter departmentNumber={15} screenCode="TS-04" />
    </div>
  );
};

// 25. TS-14: Sales Rep, Closer & OPC Commission Clawback & Escrow Release Drawer (DRAWER)
export const Ts14QaCommissionClawbackDrawer: FC = () => {
  return (
    <div
      data-testid="screen-TS-14"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="TS-14"
        screenTitle="Post-Sale QA Verification Call, Rep Commission & Clawback Console"
        departmentNumber={15}
        departmentName="Deeded Timeshare (*Devremülk*), Vacation Club Sales & Condominium / HOA (*Site Yönetimi*)"
        competitorBenchmark="SPI *Commissions* / Excel"
        formFactor="DRAWER"
        targetRoles="QA Verification Officer, Sales Dir, HR/Finance"
        operationalSummary="Post-signing buyer verification checklist, tiered sales rep/T.O. commission calculator (Accrued Unpaid -> Released post-Day-15), and automatic commission cancel/clawback on withdrawal or default."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Commission Escrow Status &amp; Automatic Clawback Triggers
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Contract #TS-2026-089</span>
            <div className="font-bold text-slate-200 mt-1">Sale: 0.00 TRY</div>
            <div className="text-slate-300">Sales Rep Share (4%): 0.00 TRY</div>
            <div className="text-slate-300">T.O. Closer Share (2%): 0.00 TRY</div>
            <div className="text-amber-400 mt-1 font-semibold">STATUS: ACCRUED_LOCKED_DAY_15</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Day 15 Escrow Release Rule</span>
            <div className="font-bold text-emerald-400 mt-1">Release on Day 15+</div>
            <div className="text-slate-400 mt-1">
              No withdrawal notice within 14 days required before payroll disbursement.
            </div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Clawback Protocol</span>
            <div className="font-bold text-rose-400 mt-1">Automatic Cancellation</div>
            <div className="text-slate-400 mt-1">
              If buyer exercises Cayma Hakkı, commission is 100% clawed back from rep ledger.
            </div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={15} screenCode="TS-14" />
    </div>
  );
};

// 26. TS-05: TKHK Art. 18 Nama Yazılı Senet Physical Vault, Bank Collection (Tahsil Cirosu) & Protesto Tracker
export const Ts05InstallmentSenetVaultScreen: FC = () => {
  return (
    <div
      data-testid="screen-TS-05"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="TS-05"
        screenTitle="Installment Schedule, *Nama Yazılı Senet* Vault & Bank Recall Console"
        departmentNumber={15}
        departmentName="Deeded Timeshare (*Devremülk*), Vacation Club Sales & Condominium / HOA (*Site Yönetimi*)"
        competitorBenchmark="Logo *Çek/Senet* / Riser *Loan Servicing*"
        formFactor="WORKSPACE"
        targetRoles="Collections Officer, Finance"
        operationalSummary="Unlocks on Day 15+: down-payment collection, TKHK Art. 4(5) 1-note-per-installment Nama Yazılı Senet printer, TKHK Art. 19 acceleration guard, In Safe <-> Deposited at Bank custody tracker, and pre-protest bank recall alert when Logo REST API syncs a wire payment."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Physical Senet in Vault</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">Active Notes</div>
          <div className="text-xs text-emerald-400 mt-1">TKHK Art. 4(5) Nama Yazılı</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Bank Collection (Tahsil)</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">Deposited at Garanti / İşbank</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">TKHK Art. 19 Guard</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">ENFORCED</div>
          <div className="text-xs text-slate-400 mt-1">2 defaults + 30-day notice</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Pre-Protest Bank Recall</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">1 Note Recalled</div>
          <div className="text-xs text-slate-400 mt-1">Logo wire payment synced</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          Nama Yazılı Senet Physical Vault &amp; Bank Custody Tracking
        </h3>
        <table className="w-full text-xs text-left">
          <thead className="text-slate-400 border-b border-slate-700">
            <tr>
              <th className="py-2">Senet Serial</th>
              <th className="py-2">Debtor Name</th>
              <th className="py-2">Maturity Date</th>
              <th className="py-2">Face Value</th>
              <th className="py-2">Current Custody Location</th>
              <th className="py-2 text-right">Bank Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td className="py-2 font-mono font-bold text-slate-200">Note #1</td>
              <td className="py-2">Registered Owner</td>
              <td className="py-2 font-mono">Due Date</td>
              <td className="py-2 font-mono text-emerald-400 font-bold">0.00 TRY</td>
              <td className="py-2">Configured Bank Vault (Tahsil)</td>
              <td className="py-2 text-right text-slate-300 font-semibold">
                DEPOSITED_FOR_COLLECTION
              </td>
            </tr>
            <tr>
              <td className="py-2 font-mono font-bold text-slate-200">Note #2</td>
              <td className="py-2">Registered Owner</td>
              <td className="py-2 font-mono">Due Date</td>
              <td className="py-2 font-mono text-emerald-400 font-bold">0.00 TRY</td>
              <td className="py-2">Hotel Central Safe (Ana Kasa)</td>
              <td className="py-2 text-right text-emerald-400 font-semibold">IN_PHYSICAL_SAFE</td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={15} screenCode="TS-05" />
    </div>
  );
};

// 27. TS-06: Owner Annual Stay Reservation, Split-Week & Misafir Kullandırım (Guest Certificate) Console
export const Ts06OwnerAnnualUsageScreen: FC = () => {
  return (
    <div
      data-testid="screen-TS-06"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="TS-06"
        screenTitle="Owner Annual Usage Election, Split-Week & Guest Authorization Desk"
        departmentNumber={15}
        departmentName="Deeded Timeshare (*Devremülk*), Vacation Club Sales & Condominium / HOA (*Site Yönetimi*)"
        competitorBenchmark="SPI *Owner Reservations*"
        formFactor="WORKSPACE"
        targetRoles="Owner Services Agent, Receptionist"
        operationalSummary="Annual election selector (Full Stay, 3N+4N Split-Week, Misafir Kullandırım Guest Authorization with KBS, Owner Day-Use [Günübirlik], ClubPoints, Rental Pool), Lock-Off assignment, and estate escrow hold."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Annual Owner Elections</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">84% Completed</div>
          <div className="text-xs text-emerald-400 mt-1">2027 Usage Cycle</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Split-Week (3N + 4N)</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">Live Requests</div>
          <div className="text-xs text-slate-400 mt-1">Weekend / Midweek splits</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Misafir Kullandırım</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">Issued Certificates</div>
          <div className="text-xs text-slate-400 mt-1">KBS identity registered</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Aidat Clearance Gate</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-emerald-400 mt-1">Zero dues arrears verified</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          Owner Stay Election &amp; Misafir Kullandırım Authorization
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 bg-slate-900 rounded border border-slate-700 space-y-2">
            <span className="font-bold text-slate-100 uppercase text-sm">
              Owner Deed Dossier: Registered Owner
            </span>
            <div className="text-slate-300">Deed: Ada 142 / Parsel 8 | Block A Unit 104</div>
            <div className="text-slate-300">Period: Week 32 (Aug 07 - Aug 21, 15 Days)</div>
            <div className="text-emerald-400 font-semibold">2026/2027 HOA Aidat: PAID (0.00 TRY Arrears)</div>
          </div>
          <div className="p-4 bg-slate-900 rounded border border-slate-700 space-y-2">
            <span className="font-bold text-amber-400 uppercase text-sm">
              Selected Usage Mode: Misafir Kullandırım (Guest Pass)
            </span>
            <div className="text-slate-300">Authorized Guest: Selim &amp; Hande Gündüz</div>
            <div className="text-slate-400">KBS Statutory Security Dispatch: Configured</div>
            <button
              type="button"
              className="mt-2 px-3 py-1.5 btn btn-primary rounded text-slate-100 font-bold"
             data-action="dept-action-issue-guest-certificate-and-lock-pms-reservation">
              Issue Guest Certificate &amp; Lock PMS Reservation
            </button>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={15} screenCode="TS-06" />
    </div>
  );
};

// 28. TS-07: Owner Day-Use (Günübirlik Termal & Sosyal Tesis) Quota & Turnstile Entitlement Drawer (DRAWER)
export const Ts07ClubPointsExchangeDrawer: FC = () => {
  return (
    <div
      data-testid="screen-TS-07"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="TS-07"
        screenTitle="Vacation Club Points (`ClubPoints`), Season Multipliers & Exchange Desk"
        departmentNumber={15}
        departmentName="Deeded Timeshare (*Devremülk*), Vacation Club Sales & Condominium / HOA (*Site Yönetimi*)"
        competitorBenchmark="Hilton Grand Vacations / RCI Bridge"
        formFactor="DRAWER"
        targetRoles="Owner Services Agent"
        operationalSummary="Internal season/unit point valuation matrix, point banking/borrowing rules, cross-season reservation conversion, and external exchange (RCI / Interval) tracking."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Owner Day-Use (Günübirlik) Quota &amp; RCI / Interval Exchange
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Day-Use Thermal Quota</span>
            <div className="font-bold text-emerald-400 mt-1">12/15 Passes Remaining</div>
            <div className="text-slate-300">Turnstile NFC Wristband: Active</div>
            <div className="text-slate-400">Thermal Pool &amp; Turkish Bath Access</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">ClubPoints Balance</span>
            <div className="font-bold text-slate-100 mt-1 font-mono">24,500 ClubPoints</div>
            <div className="text-slate-300">Banked from 2026: 5,000 pts</div>
            <div className="text-slate-400">Borrow Limit: 15,000 pts</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">External Exchange Deposit</span>
            <div className="font-bold text-slate-200 mt-1">RCI Spacebank / Interval</div>
            <div className="text-emerald-400 mt-1 font-mono">Deposit ID: RCI-TR-99412</div>
            <button
              type="button"
              className="mt-2 px-2 py-1 btn btn-primary rounded text-slate-100 font-bold"
             data-action="dept-action-deposit-week-into-rci">
              Deposit Week into RCI
            </button>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={15} screenCode="TS-07" />
    </div>
  );
};

// 29. TS-08A: Internal Season/Unit Upgrade Exchange & RCI / Interval External Deposit Studio
export const Ts08AHoaOperatingBudgetScreen: FC = () => {
  return (
    <div
      data-testid="screen-TS-08A"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="TS-08A"
        screenTitle="`634 KMK` HOA Annual Operating Budget & Share Apportionment Studio"
        departmentNumber={15}
        departmentName="Deeded Timeshare (*Devremülk*), Vacation Club Sales & Condominium / HOA (*Site Yönetimi*)"
        competitorBenchmark="Apsiyon *İşletme Projesi*"
        formFactor="WORKSPACE"
        targetRoles="HOA Manager, CFO, Board"
        operationalSummary="Builds annual site operating & reserve budgets, apportions dues by deeded fraction and land share (Arsa Payı), and tracks 7-day İşletme Projesi notification & finality (Kesinleşme)."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Annual Operating Budget</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">2027 İletme Projesi</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Major Reserve Fund</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">Thermal plant &amp; roofs</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Exact Arsa Payı Base</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">Per Deed Share</div>
          <div className="text-xs text-emerald-400 mt-1">Law 634 KMK Apportionment</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Statutory 7-Day Window</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">FINALIZED</div>
          <div className="text-xs text-slate-400 mt-1">İşletme Projesi Kesinleşti</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          Departmental Expense Allocation &amp; Arsa Payı Apportionment
        </h3>
        <table className="w-full text-xs text-left">
          <thead className="text-slate-400 border-b border-slate-700">
            <tr>
              <th className="py-2">Cost Center</th>
              <th className="py-2">Description</th>
              <th className="py-2">Annual Total</th>
              <th className="py-2">Apportionment Basis</th>
              <th className="py-2 text-right">Per Period Dues</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td className="py-2 font-mono font-bold text-slate-200">CC-ENERGY-01</td>
              <td className="py-2">Thermal Water Deep-Well &amp; Electricity</td>
              <td className="py-2 font-mono text-slate-200">0.00 TRY</td>
              <td className="py-2 font-mono">Arsa Payı (Per Deed)</td>
              <td className="py-2 text-right font-mono text-emerald-400 font-bold">0.00 TRY</td>
            </tr>
            <tr>
              <td className="py-2 font-mono font-bold text-slate-200">CC-MAINT-02</td>
              <td className="py-2">Campus Security, Cleaning &amp; Landscaping</td>
              <td className="py-2 font-mono text-slate-200">0.00 TRY</td>
              <td className="py-2 font-mono">Arsa Payı (Per Deed)</td>
              <td className="py-2 text-right font-mono text-emerald-400 font-bold">0.00 TRY</td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={15} screenCode="TS-08A" />
    </div>
  );
};

// 30. TS-08B: Secondary Market Authorized Resale (İkinci El Devir) & Right-of-First-Refusal Drawer
export const Ts08BAidatCollectionScreen: FC<{ readonly liveState?: PortalLiveStateViewModel | undefined }> = (
  props,
) => {
  const effectiveLiveState = props.liveState ?? activeDept13To16LiveState;
  const pgTables = (effectiveLiveState?.['pgTables'] ?? {}) as Readonly<
    Record<string, readonly Record<string, unknown>[]>
  >;
  const aidatRows = pgTables['hoa_aidat_installment_accrual'] ?? [];
  return (
    <div
      data-testid="screen-TS-08B"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="TS-08B"
        screenTitle="HOA *Aidat* Billing, Delay Compensation & Arrears Collection Ledger"
        departmentNumber={15}
        departmentName="Deeded Timeshare (*Devremülk*), Vacation Club Sales & Condominium / HOA (*Site Yönetimi*)"
        competitorBenchmark="Apsiyon *Aidat Takip*"
        formFactor="WORKSPACE"
        targetRoles="HOA Accountant, Owner Services, FO Cashier"
        operationalSummary="Dual-mode HOA billing (Non-KDV Aidat Makbuzu vs. Mgmt Co KDV e-Fatura), statutory KMK Art. 20 simple delay compensation calculator, Logo REST API bank collection sync, and policy-toggled check-in arrears prompt."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Dual-Mode Billing</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">Non-KDV / e-Fatura</div>
          <div className="text-xs text-slate-400 mt-1">Aidat Makbuzu vs KDV split</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Statutory Late Interest</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">Aylık %5 Gecikme</div>
          <div className="text-xs text-slate-400 mt-1">KMK Art. 20 compensation</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Logo Bank Sync</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">REAL-TIME</div>
          <div className="text-xs text-slate-400 mt-1">Wire transfer auto-reconcile</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Check-In Arrears Prompt</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">INTERCEPT ON</div>
          <div className="text-xs text-slate-400 mt-1">Front desk cashier warning</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          HOA Aidat Overdue Ledger &amp; Aylık %5 Delay Compensation
        </h3>
        <table className="w-full text-xs text-left">
          <thead className="text-slate-400 border-b border-slate-700">
            <tr>
              <th className="py-2">Owner Name</th>
              <th className="py-2">Deed Unit</th>
              <th className="py-2">Principal Dues</th>
              <th className="py-2">Overdue Months</th>
              <th className="py-2">Aylık %5 Interest</th>
              <th className="py-2 text-right">Total Payable</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            {aidatRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-3 text-center text-slate-400">
                  No Aidat accrual rows currently open in PostgreSQL public.hoa_aidat_installment_accrual.
                </td>
              </tr>
            ) : (
              aidatRows.slice(0, 20).map((r) => {
                const principal = Number(r['principal_amount_try'] ?? 0);
                const paid = Number(r['paid_principal_try'] ?? 0);
                const delay = Number(r['simple_delay_comp_try'] ?? 0);
                const paidDelay = Number(r['paid_delay_comp_try'] ?? 0);
                const totalPayable = Math.max(0, principal - paid + delay - paidDelay);
                return (
                  <tr key={String(r['aidat_id'] ?? r['ts_contract_id'])}>
                    <td className="py-2 font-mono text-slate-200">
                      {String(r['ts_contract_id'] ?? '').slice(0, 12)}
                    </td>
                    <td className="py-2 font-mono">{String(r['billing_year_month'] ?? r['due_date'] ?? '')}</td>
                    <td className="py-2 font-mono text-slate-300">{principal.toFixed(2)} TRY</td>
                    <td className="py-2 font-mono text-amber-400">{String(r['accrual_status'] ?? 'OPEN')}</td>
                    <td className="py-2 font-mono text-rose-400">{delay.toFixed(2)} TRY</td>
                    <td className="py-2 text-right font-mono text-rose-400 font-bold">
                      {totalPayable.toFixed(2)} TRY
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={15} screenCode="TS-08B" />
    </div>
  );
};

// 31. TS-10: Owner Rental Pool (Kira Havuzu) Enrollment, Revenue Share & Automatic Aidat Mahsup Offset Studio
export const Ts10RentalPoolPayoutScreen: FC = () => {
  return (
    <div
      data-testid="screen-TS-10"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="TS-10"
        screenTitle="Owner Rental Pool (*Kiralama Havuzu*), *Aidat Mahsup* & Payout Console"
        departmentNumber={15}
        departmentName="Deeded Timeshare (*Devremülk*), Vacation Club Sales & Condominium / HOA (*Site Yönetimi*)"
        competitorBenchmark="Manual accounting spreadsheets"
        formFactor="WORKSPACE"
        targetRoles="Rental Pool Coord, HOA Accountant"
        operationalSummary="Releases consigned owner weeks (with lock-date guard) into PMS-11 / CRS, deducts OTA commission + HK fee + management share + mandate-authorized HOA Aidat / utility arrears (Aidat Mahsup) + per-payee tax (Stopaj Detail vs. KDV Invoice), and exports payouts to Logo."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Consigned Pool Weeks</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">Active Weeks</div>
          <div className="text-xs text-emerald-400 mt-1">PMS-11 Inventory Synced</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Gross Pool Revenue</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">Per-unit gross realization</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Mandate Aidat Mahsup</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">Auto-offset against dues</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Net Owner Payout</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-emerald-400 mt-1">Logo voucher exported</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          Rental Pool Revenue Share &amp; Statutory Waterfall
        </h3>
        <div className="space-y-2 text-xs">
          <div className="flex justify-between p-2 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Gross Realized Stay Revenue:</span>
            <span className="font-mono font-bold text-slate-200">0.00 TRY</span>
          </div>
          <div className="flex justify-between p-2 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">OTA Commission (15%):</span>
            <span className="font-mono font-bold text-rose-400">0.00 TRY</span>
          </div>
          <div className="flex justify-between p-2 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Housekeeping &amp; Linen Turnover Fee:</span>
            <span className="font-mono font-bold text-rose-400">0.00 TRY</span>
          </div>
          <div className="flex justify-between p-2 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Hotel Management Share (30% Net):</span>
            <span className="font-mono font-bold text-rose-400">0.00 TRY</span>
          </div>
          <div className="flex justify-between p-2 bg-slate-900 rounded border border-slate-700">
            <span className="text-amber-400 font-bold">Mandate-Authorized Aidat Mahsup Offset:</span>
            <span className="font-mono font-bold text-amber-400">-0.00 TRY</span>
          </div>
          <div className="flex justify-between p-2 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Withholding Tax (Stopaj):</span>
            <span className="font-mono font-bold text-rose-400">0.00 TRY</span>
          </div>
          <div className="flex justify-between p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-emerald-300 font-bold text-sm">Net Payable to Owner Bank Account:</span>
            <span className="font-mono font-bold text-emerald-400 text-base">0.00 TRY</span>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={15} screenCode="TS-10" />
    </div>
  );
};

// 32. TS-11: Law 634 KMK HOA Annual Budget (İşletme Projesi), Aidat Billing & Late-Interest Drawer (DRAWER)
export const Ts11TitleDeedTransferDrawer: FC = () => {
  return (
    <div
      data-testid="screen-TS-11"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="TS-11"
        screenTitle="Title Deed Transfer (*Tapu Devri*), Secondary Resale & Encumbrance Desk"
        departmentNumber={15}
        departmentName="Deeded Timeshare (*Devremülk*), Vacation Club Sales & Condominium / HOA (*Site Yönetimi*)"
        competitorBenchmark="Manual legal dossiers"
        formFactor="DRAWER"
        targetRoles="Contract & *Tapu* Specialist, Legal"
        operationalSummary="4-gate transfer readiness checklist (Cooling-off passed, Installments cleared, 0.00 Aidat arrears, No stay conflict), WebTapu deed registration log, and Seller -> Buyer share handover."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          4-Gate WebTapu Title Deed Transfer Readiness Checklist
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Gate 1: Cooling-Off</span>
            <div className="font-bold text-emerald-400 mt-1">PASSED (Day 18)</div>
            <div className="text-slate-400">14-Day Cayma elapsed</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Gate 2: Promissory Notes</span>
            <div className="font-bold text-emerald-400 mt-1">CLEARED</div>
            <div className="text-slate-400">Down-payment + notes bank verified</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Gate 3: Aidat Arrears</span>
            <div className="font-bold text-emerald-400 mt-1 font-mono">0.00 TRY</div>
            <div className="text-slate-400">Zero dues balance</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Gate 4: Stay Conflict</span>
            <div className="font-bold text-emerald-400 mt-1">NO CONFLICT</div>
            <div className="text-slate-400">Unit vacant &amp; ready</div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={15} screenCode="TS-11" />
    </div>
  );
};

// 33. TS-12: 634 KMK General Assembly (Kat Malikleri Kurulu) Proxy & Exact Per Deed Arsa Payı Weighted Live Voting Drawer (DRAWER)
export const Ts12GeneralAssemblyVotingDrawer: FC = () => {
  return (
    <div
      data-testid="screen-TS-12"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="TS-12"
        screenTitle="`634 KMK Art. 31` General Assembly Quorum, Proxy & Voting Tally Console"
        departmentNumber={15}
        departmentName="Deeded Timeshare (*Devremülk*), Vacation Club Sales & Condominium / HOA (*Site Yönetimi*)"
        competitorBenchmark="Paper proxy binders + Excel"
        formFactor="DRAWER"
        targetRoles="HOA Manager, Legal Counsel"
        operationalSummary="Attendance & proxy verifier enforcing statutory KMK Art. 31 voting caps (1/3 [33.33%] single-owner cap; max 2 proxies if <= 40 units; max 5% proxy cap if > 40 units) and paper-ballot resolution tallying."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          General Assembly Live Quorum &amp; Exact Per Deed Arsa Payı Weighted Tally
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Statutory Quorum (Headcount)</span>
            <div className="font-bold text-slate-200 mt-1">0 Attending</div>
            <div className="text-slate-400">Live KMK Art. 31 roll synced from PostgreSQL</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Arsa Payı Weighted Quorum</span>
            <div className="font-bold text-slate-200 mt-1 font-mono">0 Shares</div>
            <div className="text-slate-400">Awaiting live assembly check-in</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">KMK Art. 31 Voting Caps</span>
            <div className="font-bold text-slate-200 mt-1">ENFORCED</div>
            <div className="text-slate-400">Single owner capped at max 33.33%</div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={15} screenCode="TS-12" />
    </div>
  );
};

// ============================================================================
// DEPARTMENT 16: OPERATIONAL FINANCE, CITY LEDGER (AR), COST ALLOCATION & ACCOUNTING BRIDGE (12 screens)
// ============================================================================

// 34. FIN-01: Multi-VKN Consolidated Operational Ledger & GİB E-Document Studio
// (delegates to MultiVknFinanceAndGibScreen)
export const Fin01UsaliMultiVknSyncHubScreen: FC = () => {
  return (
    <div data-testid="screen-FIN-01" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="FIN-01"
        screenTitle="USALI 12th Ed. Departmental P&L, `TCMB` FX & `Logo REST API` Sync Hub"
        departmentNumber={16}
        departmentName="Operational Finance, City Ledger (`AR`), Cost Allocation & `Logo / Mikro` Accounting Bridge"
        competitorBenchmark="SunSystems / PMI + ElektraWeb *Muhasebe Entegrasyonu*"
        formFactor="WORKSPACE"
        targetRoles="CFO, Controller, Chief Accountant"
        operationalSummary="Live USALI 12th Ed. P&L (Schedules 1–16 + All-Inclusive) with source-folio drill-down, Daily TCMB FX Rate Manager, GL mapping table, idempotent operational voucher push (respecting Logo e-Defter period locks), and reverse Logo overhead/payroll/bank-collection pull."
      />
      <MultiVknFinanceAndGibScreen />
      <CanonicalScreenFooter departmentNumber={16} screenCode="FIN-01" />
    </div>
  );
};

// 35. FIN-02: USALI 12th Rev. Departmental P&L, Three-Margin Waterfall & GOPPAR Studio
// (delegates to NightAuditScreen)
export const Fin02EDocumentSeriesHubScreen: FC = () => {
  return (
    <div data-testid="screen-FIN-02" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="FIN-02"
        screenTitle="E-Document (`e-Fatura, e-Arşiv, e-İrsaliye, e-Adisyon`), Series & Multi-VKN Hub"
        departmentNumber={16}
        departmentName="Operational Finance, City Ledger (`AR`), Cost Allocation & `Logo / Mikro` Accounting Bridge"
        competitorBenchmark="Sovos / Logo / Uyumsoft / QNB eFinans Bridge"
        formFactor="WORKSPACE"
        targetRoles="Chief Accountant, Income Auditor, AR/AP"
        operationalSummary="Gapless Fiscal Series Registry (per VKN × Edge/Cloud/Logo), Multi-VKN routing & 136 <-> 336 clearing, outbound/inbound e-document queue (exported to Logo with locked GİB ETTN), commercial 8-day Accept/Reject controls, and buyer e-İade matching."
      />
      <NightAuditScreen />
      <CanonicalScreenFooter departmentNumber={16} screenCode="FIN-02" />
    </div>
  );
};

// 36. FIN-12: 2-Way Logo Tiger / J-Platform / Mikro REST Bridge (10-char SPECODE, DOC_NUMBER idempotency)
export const Fin12GeneralCashierAnaKasaScreen: FC = () => {
  return (
    <div
      data-testid="screen-FIN-12"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="FIN-12"
        screenTitle="General Cashier (*Ana Kasa*): House Floats, Shift Drop Verification & Bank Deposit"
        departmentNumber={16}
        departmentName="Operational Finance, City Ledger (`AR`), Cost Allocation & `Logo / Mikro` Accounting Bridge"
        competitorBenchmark="Opera *General Cashier* / ElektraWeb *Ana Kasa*"
        formFactor="WORKSPACE"
        targetRoles="General Cashier, Controller"
        operationalSummary="Reconciles daily blind cash/FX drops from Front Office (PMS-06-CLS) and F&B (FNB-07) against counted physical cash, tracks house floats, and generates daily bank deposit vouchers for Logo."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">2-Way Logo / Mikro Bridge</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">CONNECTED</div>
          <div className="text-xs text-slate-400 mt-1">10-char SPECODE mapped</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">DOC_NUMBER Idempotency</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">GUARANTEED</div>
          <div className="text-xs text-slate-400 mt-1">Zero duplicate voucher risk</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Physical Main Safe (Kasa)</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">Plus 0.00 EUR count</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Bank Cash Sweep</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">STAGED</div>
          <div className="text-xs text-slate-400 mt-1">Armored transport pickup</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          Daily Blind Shift Drop Verification Ledger (PMS-06-CLS vs Ana Kasa)
        </h3>
        <table className="w-full text-xs text-left">
          <thead className="text-slate-400 border-b border-slate-700">
            <tr>
              <th className="py-2">Shift Drop ID</th>
              <th className="py-2">Terminal / Station</th>
              <th className="py-2">Declared Blind Drop</th>
              <th className="py-2">Ana Kasa Counted</th>
              <th className="py-2">Variance Delta</th>
              <th className="py-2 text-right">Verification Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td className="py-2 font-mono font-bold text-slate-200">Shift Drop #1</td>
              <td className="py-2">Front Desk Terminal A (PMS-06)</td>
              <td className="py-2 font-mono">0.00 TRY</td>
              <td className="py-2 font-mono text-emerald-400">0.00 TRY</td>
              <td className="py-2 font-mono text-emerald-400 font-bold">0.00 TRY</td>
              <td className="py-2 text-right text-emerald-400 font-bold">VERIFIED_MATCH</td>
            </tr>
            <tr>
              <td className="py-2 font-mono font-bold text-slate-200">Shift Drop #2</td>
              <td className="py-2">Sunset Lounge Bar Station 2</td>
              <td className="py-2 font-mono">0.00 TRY</td>
              <td className="py-2 font-mono text-emerald-400">0.00 TRY</td>
              <td className="py-2 font-mono text-emerald-400 font-bold">0.00 TRY</td>
              <td className="py-2 text-right text-emerald-400 font-bold">VERIFIED_MATCH</td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={16} screenCode="FIN-12" />
    </div>
  );
};

// 37. FIN-05: B2B City Ledger (AR), Agency Mutabakat & Batch Invoicing Studio
// (delegates to BankPosAndLogoSyncScreen)
export const Fin05CityLedgerArAgingScreen: FC = () => {
  return (
    <div data-testid="screen-FIN-05" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="FIN-05"
        screenTitle="City Ledger (`AR`) Aging, Batch Agency Billing & *Kur Farkı* Console"
        departmentNumber={16}
        departmentName="Operational Finance, City Ledger (`AR`), Cost Allocation & `Logo / Mikro` Accounting Bridge"
        competitorBenchmark="Opera *AR* + ElektraWeb *Cari & Toplu Fatura*"
        formFactor="WORKSPACE"
        targetRoles="AR Specialist, Chief Accountant"
        operationalSummary="Agency/corporate credit-limit & aging buckets, VUK 231/5 7-Day Batch Agency Invoicing (Toplu Acenta Faturası), consolidated B2C Muhtelif Müşteriler vs. 1:1 B2B Cari sync, inbound Logo REST API bank-wire settlement sync, and pro-rata tax FX Difference (Kur Farkı) e-Fatura calculator."
      />
      <BankPosAndLogoSyncScreen />
      <CanonicalScreenFooter departmentNumber={16} screenCode="FIN-05" />
    </div>
  );
};

// 38. FIN-12A: Three-Date Foreign Exchange (Kur Farkı Faturası) & Internal KDV Disaggregation Studio
export const Fin12ATourOperatorOtaReconScreen: FC = () => {
  return (
    <div
      data-testid="screen-FIN-12A"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="FIN-12A"
        screenTitle="Tour Operator & OTA Reconciliation (*Acenta & OTA Mutabakat*) & Commission Desk"
        departmentNumber={16}
        departmentName="Operational Finance, City Ledger (`AR`), Cost Allocation & `Logo / Mikro` Accounting Bridge"
        competitorBenchmark="ElektraWeb *Acenta Mutabakat* / Excel"
        formFactor="WORKSPACE"
        targetRoles="AR & B2B Finance Spec, Res Mgr"
        operationalSummary="Reconciles stayed reservations and EB advance deductions (PMS-14C) against Tour Operator monthly statements and Global OTA / VCC Commission statements (including Foreign OTA Reverse-Charge KDV-2 calculation for Logo)."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Three-Date FX Engine</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">TCMB EFEKTİF</div>
          <div className="text-xs text-slate-400 mt-1">Stay vs Invoice vs Pay</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Kur Farkı Faturası</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">FX difference e-invoice</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Foreign OTA KDV-2</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">20% REVERSE</div>
          <div className="text-xs text-slate-400 mt-1">Booking.com / Expedia</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Early Booking (EB) Deduct</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">MATCHED</div>
          <div className="text-xs text-slate-400 mt-1">PMS-14C advance cleared</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          Three-Date TCMB FX Reconciliation (Booking.com B.V. &amp; TUI Mutabakat)
        </h3>
        <table className="w-full text-xs text-left">
          <thead className="text-slate-400 border-b border-slate-700">
            <tr>
              <th className="py-2">Channel / Agency</th>
              <th className="py-2">Original FX</th>
              <th className="py-2">Stay Date Rate</th>
              <th className="py-2">Payment Date Rate</th>
              <th className="py-2">Calculated Kur Farkı</th>
              <th className="py-2 text-right">KDV-2 Withholding</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td className="py-2 font-bold text-slate-200">Agency / Tour Operator #1</td>
              <td className="py-2 font-mono">0.00 EUR</td>
              <td className="py-2 font-mono">— TRY</td>
              <td className="py-2 font-mono">— TRY</td>
              <td className="py-2 font-mono text-emerald-400 font-bold">0.00 TRY</td>
              <td className="py-2 text-right font-mono text-slate-300">N/A (B2B Export)</td>
            </tr>
            <tr>
              <td className="py-2 font-bold text-slate-200">OTA Channel #2</td>
              <td className="py-2 font-mono">0.00 EUR Comm</td>
              <td className="py-2 font-mono">— TRY</td>
              <td className="py-2 font-mono">— TRY</td>
              <td className="py-2 font-mono text-emerald-400 font-bold">0.00 TRY</td>
              <td className="py-2 text-right font-mono text-amber-400 font-bold">0.00 TRY</td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={16} screenCode="FIN-12A" />
    </div>
  );
};

// 39. FIN-04: Turkish Bank Virtual POS, Physical GMP-3 ÖKC & Credit Card Valör Settlement Reconciliation
// (delegates to BankPosAndLogoSyncScreen)
export const Fin04BankPosValorReconScreen: FC = () => {
  return (
    <div data-testid="screen-FIN-04" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="FIN-04"
        screenTitle="Bank POS *Valör* Settlement Calendar & Chargeback Defense Studio"
        departmentNumber={16}
        departmentName="Operational Finance, City Ledger (`AR`), Cost Allocation & `Logo / Mikro` Accounting Bridge"
        competitorBenchmark="Payten / Bank POS Portals"
        formFactor="WORKSPACE"
        targetRoles="Treasury Spec, Income Auditor"
        operationalSummary="Tracks bank POS settlement release dates (Valör), audits bank MDR commission deductions, and generates 1-click Chargeback Defense Evidence PDFs (ID scan + KBS + lock read + 3DS proof)."
      />
      <BankPosAndLogoSyncScreen />
      <CanonicalScreenFooter departmentNumber={16} screenCode="FIN-04" />
    </div>
  );
};

// 40. FIN-13: 2% Konaklama Vergisi & 0.50% TGA Statutory Tax Return Drawer (DRAWER)
export const Fin13ApInvoiceQueueDrawer: FC = () => {
  return (
    <div
      data-testid="screen-FIN-13"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="FIN-13"
        screenTitle="Operational `AP` Invoice Queue & `Logo / Mikro` Export Console"
        departmentNumber={16}
        departmentName="Operational Finance, City Ledger (`AR`), Cost Allocation & `Logo / Mikro` Accounting Bridge"
        competitorBenchmark="Logo *Satınalma Faturaları*"
        formFactor="DRAWER"
        targetRoles="AP Specialist, Cost Controller"
        operationalSummary="Queues verified 3-Way Matched supplier invoices (WMS-03), utility bills, and subcontractor progress certificates for approval and clean export into Logo / Mikro AP ledgers."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Statutory 2% Konaklama Vergisi &amp; 0.50% TGA Tourism Tax Return
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Monthly Accommodation Revenue Base</span>
            <div className="font-mono font-bold text-slate-200 mt-1">0.00 TRY</div>
            <div className="text-slate-400">Excludes F&amp;B and extra service charges</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Effective-Dated Konaklama Vergisi (1% May–Dec 2026 / 2% Std)</span>
            <div className="font-mono font-bold text-emerald-400 mt-1">0.00 TRY</div>
            <div className="text-slate-400">GİB Declaration Due: 26th of month</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">0.25% Thermal/Health TGA (0.50% Standard Tier)</span>
            <div className="font-mono font-bold text-slate-100 mt-1">0.00 TRY</div>
            <div className="text-slate-400">Law 7183 statutory monthly levy (excludes FTR clinic &amp; HOA Aidat)</div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={16} screenCode="FIN-13" />
    </div>
  );
};

// 41. FIN-15: Multi-VKN Inter-Company Clearing (136 <-> 336 Due To / Due From) & Month-End Straddle Accrual Drawer (DRAWER)
export const Fin15PettyCashExpenseDrawer: FC = () => {
  return (
    <div
      data-testid="screen-FIN-15"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="FIN-15"
        screenTitle="Property Petty Cash (*İş Avansı*) & Staff Expense Claim Console"
        departmentNumber={16}
        departmentName="Operational Finance, City Ledger (`AR`), Cost Allocation & `Logo / Mikro` Accounting Bridge"
        competitorBenchmark="Standalone expense tools"
        formFactor="DRAWER"
        targetRoles="General Cashier, AP Spec, Dept Heads"
        operationalSummary="Tracks departmental petty-cash floats, receipt photo uploads, supervisor approvals, and expense voucher exports to Logo / Mikro."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Multi-VKN Inter-Company Clearing (136 &lt;-&gt; 336) &amp; Straddle Accrual (Ters Kayıt)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">VKN-1 Hotel Operations (136 Other Debtors)</span>
            <div className="font-mono font-bold text-slate-200 mt-1">0.00 TRY Due From</div>
            <div className="text-slate-400">Cross-entity guest F&amp;B charges</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">VKN-2 Thermal Spa &amp; Clinic (336 Payables)</span>
            <div className="font-mono font-bold text-slate-200 mt-1">0.00 TRY Due To</div>
            <div className="text-emerald-400 mt-1 font-semibold">100% BALANCED ZERO NET</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Month-End Straddle Accrual</span>
            <div className="font-bold text-slate-100 mt-1">Ters Kayıt Automated</div>
            <div className="text-slate-400">Reverses on Day 1 of following month</div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={16} screenCode="FIN-15" />
    </div>
  );
};

// 42. FIN-09: Kapalı Sokaklar Commercial Tenant Minimum Rent vs Ciro Kirası Billing Studio
// (delegates to RetailAndConcessionLeasingScreen)
export const Fin09UsaliBudgetForecastScreen: FC = () => {
  return (
    <div data-testid="screen-FIN-09" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="FIN-09"
        screenTitle="USALI Departmental Budget, Rolling Forecast & `POR / PAR` Studio"
        departmentNumber={16}
        departmentName="Operational Finance, City Ledger (`AR`), Cost Allocation & `Logo / Mikro` Accounting Bridge"
        competitorBenchmark="PMI (d2o) / Fairmas / Otelier"
        formFactor="WORKSPACE"
        targetRoles="Financial Controller, CFO, GM, Dept Heads"
        operationalSummary="Departmental budget vs. actual vs. prior year matrix with automatic Per-Occupied-Room (POR) and Per-Available-Room (PAR) KPI ratios."
      />
      <RetailAndConcessionLeasingScreen />
      <CanonicalScreenFooter departmentNumber={16} screenCode="FIN-09" />
    </div>
  );
};

// 43. FIN-16: Travel Agent Commission, Kickback & KDV-2 Reverse-Charge Withholding Drawer (DRAWER)
export const Fin16ManagementFeeReportDrawer: FC = () => {
  return (
    <div
      data-testid="screen-FIN-16"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="FIN-16"
        screenTitle="Management Contract Fee (`Base / Incentive`) & Owner Reporting Pack"
        departmentNumber={16}
        departmentName="Operational Finance, City Ledger (`AR`), Cost Allocation & `Logo / Mikro` Accounting Bridge"
        competitorBenchmark="Custom asset-manager spreadsheets"
        formFactor="DRAWER"
        targetRoles="Financial Controller, Asset Mgr, CFO"
        operationalSummary="Calculates hotel operator Base Fees (% of TRev), Incentive Fees (% of GOP/AGOP), and FF&E Reserve contributions; generates monthly ownership board packs."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Hotel Management Contract Fees &amp; KDV-2 Tevkifat Withholding
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Base Operator Fee (3%)</span>
            <div className="font-mono font-bold text-slate-200 mt-1">0.00 TRY</div>
            <div className="text-slate-400">3% of Total Revenue</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Incentive Fee (10% of GOP)</span>
            <div className="font-mono font-bold text-emerald-400 mt-1">0.00 TRY</div>
            <div className="text-slate-400">10% of GOP milestone</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">FF&amp;E Reserve (4%)</span>
            <div className="font-mono font-bold text-slate-100 mt-1">0.00 TRY</div>
            <div className="text-slate-400">Dedicated capital escrow</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">KDV-2 Tevkifat Withholding</span>
            <div className="font-bold text-amber-400 mt-1">9/10 Rate Applied</div>
            <div className="text-slate-400">Statutory reverse charge</div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={16} screenCode="FIN-16" />
    </div>
  );
};

// 44. FIN-17: Central Main Safe (Ana Kasa), Bank Sweep, Petty Cash & Check/Promissory Portfolio Studio
export const Fin17CommercialTenantLeasingScreen: FC = () => {
  return (
    <div
      data-testid="screen-FIN-17"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="FIN-17"
        screenTitle="Commercial Retail Tenant Leasing (`Models A / B / C`) & Clearing Console"
        departmentNumber={16}
        departmentName="Operational Finance, City Ledger (`AR`), Cost Allocation & `Logo / Mikro` Accounting Bridge"
        competitorBenchmark="Mall/Retail leasing modules"
        formFactor="WORKSPACE"
        targetRoles="Commercial Leasing Spec, Controller"
        operationalSummary="Manages on-campus third-party shops/concessions: Model A (Independent VKN room-charge pass-through clearing), Model B (Consignment rev-share), and Model C (Minimum Guaranteed vs. % Turnover Rent + TS-09 utility billing)."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Commercial Tenants</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">Active Tenants</div>
          <div className="text-xs text-emerald-400 mt-1">Models A, B &amp; C Active</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Minimum Guaranteed Rent</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">Floor rent billing</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Ciro Kirası (Turnover %)</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">8.5% Share</div>
          <div className="text-xs text-emerald-400 mt-1">Billed when &gt; min rent</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Sub-Meter Utility Clearing</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">TS-09 sub-meter billed</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          Kapalı Sokaklar Tenant Clearing &amp; Room-Charge Pass-Through
        </h3>
        <table className="w-full text-xs text-left">
          <thead className="text-slate-400 border-b border-slate-700">
            <tr>
              <th className="py-2">Unit</th>
              <th className="py-2">Shop Brand</th>
              <th className="py-2">Lease Model</th>
              <th className="py-2">Minimum Rent</th>
              <th className="py-2">Room Charges Cleared</th>
              <th className="py-2 text-right">Net Settlement</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={6} className="py-3 text-center text-slate-400">
                No commercial tenant lease records loaded. Manage active leases in the live PostgreSQL panel.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={16} screenCode="FIN-17" />
    </div>
  );
};

// 45. FIN-03: Outbound GİB e-Fatura / e-Arşiv / e-İrsaliye Locked ETTN Monitor & Tax Drawer (DRAWER)
export const Fin03TaxTourismLevySummaryDrawer: FC = () => {
  return (
    <div
      data-testid="screen-FIN-03"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="FIN-03"
        screenTitle="Operational Tax & Tourism Levy Summary Worksheet (`Konaklama Vergisi & TGA`)"
        departmentNumber={16}
        departmentName="Operational Finance, City Ledger (`AR`), Cost Allocation & `Logo / Mikro` Accounting Bridge"
        competitorBenchmark="ElektraWeb *Konaklama Vergisi Raporu*"
        formFactor="DRAWER"
        targetRoles="Chief Accountant, Sworn CPA (`YMM`)"
        operationalSummary="Reconciles monthly operational revenue bases for KDV, Konaklama Vergisi, TGA Turizm Payı, and Rental Pool withholding to assist the accountant's filings in Logo / Mikro."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Locked GİB ETTN Queue &amp; Inbound Invoice 8-Day Commercial Reject Monitor
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Outbound GİB Locked ETTNs</span>
            <div className="font-bold text-slate-200 mt-1">0 Invoices Staged</div>
            <div className="text-slate-400 font-mono">GİB ETTN Outbox Queue</div>
            <div className="text-slate-300">Live PostgreSQL status</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Inbound Supplier 8-Day Reject Window</span>
            <div className="font-bold text-slate-200 mt-1">0 Invoices in Review</div>
            <div className="text-slate-300">Commercial 8-Day Window Monitor</div>
            <div className="text-slate-400">No pending rejections</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Monthly Tax Bases Summary</span>
            <div className="font-bold text-slate-200 mt-1">Konaklama &amp; TGA Reconciled</div>
            <div className="text-slate-300 font-mono">Total Tax: 0.00 TRY</div>
            <button
              type="button"
              className="mt-2 px-2 py-1 btn btn-primary rounded text-slate-100 font-bold"
             data-action="dept-action-export-tax-return-to-logo">
              Export Tax Return to Logo
            </button>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={16} screenCode="FIN-03" />
    </div>
  );
};

// ============================================================================
// CANONICAL DISPATCHER: renderDept13To16Screen
// Maps all 45 Canonical Screens in Depts 13..16
// ============================================================================

export function renderDept13To16Screen(
  screenCode: string,
  liveState?: PortalLiveStateViewModel,
): VNode | null {
  const norm = (screenCode ?? '').trim().toUpperCase();
  const prevLiveState = activeDept13To16LiveState;
  activeDept13To16LiveState = liveState;

  try {
    let baseVNode: VNode | null = null;
    switch (norm) {
      // Dept 13: Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment (8 screens)
      case 'GX-02':
      case 'REC-01':
      case 'REC-03':
      case 'REC-05':
        baseVNode = <Gx02KidsClubScreen />;
        break;
      case 'GX-03':
        baseVNode = <Gx03AdventureParkScreen />;
        break;
      case 'GX-05':
        baseVNode = <Gx05EntertainmentScheduleScreen />;
        break;
      case 'GX-06':
        baseVNode = <Gx06CabanaSunbedMapScreen />;
        break;
      case 'GX-07':
        baseVNode = <Gx07ExcursionBusScreen />;
        break;
      case 'GX-09':
        baseVNode = <Gx09EquipmentRentalScreen />;
        break;
      case 'GX-15':
        baseVNode = <Gx15SportsCourtDrawer />;
        break;
      case 'GX-16':
        baseVNode = <Gx16BabysittingDrawer />;
        break;

      // Dept 14: Procurement, Central Warehouse (WMS), Receiving & Cost Control (11 screens)
      case 'WMS-01A':
        baseVNode = <Wms01APurchaseRequisitionScreen />;
        break;
      case 'WMS-01B':
        baseVNode = <Wms01BPurchaseOrderStudioScreen />;
        break;
      case 'WMS-02':
        baseVNode = <Wms02BlindReceivingDockScreen />;
        break;
      case 'WMS-03':
        baseVNode = <Wms03ThreeWayMatchScreen />;
        break;
      case 'WMS-04':
        baseVNode = <Wms04MultiDepotFefoScreen />;
        break;
      case 'WMS-08':
        baseVNode = <Wms08AvtCostVarianceScreen />;
        break;
      case 'WMS-09A':
        baseVNode = <Wms09ASpoilageBreakageDrawer />;
        break;
      case 'WMS-09B':
        baseVNode = <Wms09BReturnToVendorDrawer />;
        break;
      case 'WMS-11':
        baseVNode = <Wms11ItemMasterContractScreen />;
        break;
      case 'WMS-12':
        baseVNode = <Wms12MobileStockTakeDrawer />;
        break;
      case 'WMS-13':
        baseVNode = <Wms13DailyMarketListDrawer />;
        break;

      // Dept 15: Deeded Timeshare (Devremülk), Vacation Club & HOA (Site Yönetimi) (14 screens)
      case 'TS-01':
        baseVNode = <Ts01PeriodCalendarMatrixScreen liveState={liveState} />;
        break;
      case 'TS-13':
        baseVNode = <Ts13OpcLeadTourDeskDrawer />;
        break;
      case 'TS-02':
        baseVNode = <Ts02SalesTourReceptionScreen />;
        break;
      case 'TS-03':
        baseVNode = <Ts03StatutoryContractScreen />;
        break;
      case 'TS-04':
        baseVNode = <Ts04CoolingOffTrackerScreen />;
        break;
      case 'TS-14':
        baseVNode = <Ts14QaCommissionClawbackDrawer />;
        break;
      case 'TS-05':
        baseVNode = <Ts05InstallmentSenetVaultScreen />;
        break;
      case 'TS-06':
        baseVNode = <Ts06OwnerAnnualUsageScreen />;
        break;
      case 'TS-07':
        baseVNode = <Ts07ClubPointsExchangeDrawer />;
        break;
      case 'TS-08A':
        baseVNode = <Ts08AHoaOperatingBudgetScreen />;
        break;
      case 'TS-08B':
        baseVNode = <Ts08BAidatCollectionScreen liveState={liveState} />;
        break;
      case 'TS-10':
        baseVNode = <Ts10RentalPoolPayoutScreen />;
        break;
      case 'TS-11':
        baseVNode = <Ts11TitleDeedTransferDrawer />;
        break;
      case 'TS-12':
        baseVNode = <Ts12GeneralAssemblyVotingDrawer />;
        break;

      // Dept 16: Operational Finance, City Ledger (AR), Cost Allocation & Accounting Bridge (12 screens)
      case 'FIN-01':
        baseVNode = <Fin01UsaliMultiVknSyncHubScreen />;
        break;
      case 'FIN-02':
        baseVNode = <Fin02EDocumentSeriesHubScreen />;
        break;
      case 'FIN-12':
        baseVNode = <Fin12GeneralCashierAnaKasaScreen />;
        break;
      case 'FIN-05':
        baseVNode = <Fin05CityLedgerArAgingScreen />;
        break;
      case 'FIN-12A':
        baseVNode = <Fin12ATourOperatorOtaReconScreen />;
        break;
      case 'FIN-04':
        baseVNode = <Fin04BankPosValorReconScreen />;
        break;
      case 'FIN-13':
        baseVNode = <Fin13ApInvoiceQueueDrawer />;
        break;
      case 'FIN-15':
        baseVNode = <Fin15PettyCashExpenseDrawer />;
        break;
      case 'FIN-09':
        baseVNode = <Fin09UsaliBudgetForecastScreen />;
        break;
      case 'FIN-16':
        baseVNode = <Fin16ManagementFeeReportDrawer />;
        break;
      case 'FIN-17':
        baseVNode = <Fin17CommercialTenantLeasingScreen />;
        break;
      case 'FIN-03':
        baseVNode = <Fin03TaxTourismLevySummaryDrawer />;
        break;

      default:
        return null;
    }

    if (!baseVNode) return null;

    const headerChild = baseVNode.children[0];
    const bodyChildren = baseVNode.children.slice(1);
    const livePgPanel = renderLivePgPanelForScreen(norm, liveState);
    const liveOperationalSection = renderLiveDept13To16OperationalSection(norm, liveState);

    return {
      ...baseVNode,
      props: {
        ...baseVNode.props,
        'data-testid': `screen-${norm}`,
      },
      children: [headerChild, ...bodyChildren, livePgPanel, liveOperationalSection].filter(Boolean),
    };
  } finally {
    activeDept13To16LiveState = prevLiveState;
  }
}
