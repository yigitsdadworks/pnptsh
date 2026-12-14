import { h, Fragment, stripMarkdownSyntax, humanizeEnum, formatDisplayRef, type VNode, type FC } from '@panoptesh/ui';
import { renderLivePgPanelForScreen } from './screen-pg-table-map.js';
import { TouchPosTerminalScreen, CoursePacedKdsScreen } from '@panoptesh/pos-kds-terminal';
import { DepartmentHubScreens } from './ExecutiveAndDeptScreens.js';
import {
  RetailAndConcessionLeasingScreen,
  MedicalFtrAndHealthTourismScreen,
} from './MedicalAndRecreationScreens.js';
import {
  getRouterStateSynchronizer,
  getDefaultStatefulResortDb,
} from '@panoptesh/edge-api-server';

export { Fragment, type VNode };
void Fragment;

// ============================================================================
// Shared Screen Header & Chrome Helpers
// ============================================================================

export interface Dept09To12InteractiveWorkbenchProps {
  departmentNumber: number;
  screenCode: string;
}

export const Dept09To12InteractiveWorkbench: FC<Dept09To12InteractiveWorkbenchProps> = ({
  departmentNumber,
  screenCode,
}) => {
  return (
    <div
      data-testid={`interactive-workbench-${screenCode}`}
      className="mt-3 p-3.5 bg-slate-800/90 rounded border border-slate-700 text-xs text-slate-200 space-y-3"
    >
      <div className="flex items-center justify-between pb-2 border-b border-slate-700/60">
        <span className="font-semibold text-slate-200 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-slate-400" />
          Interactive Workstation &amp; Live RPC Action Console ({screenCode})
        </span>
        <span className="text-[11px] font-mono text-slate-300 bg-slate-900 px-2 py-0.5 rounded border border-slate-700">
          Dept {departmentNumber} · Connected
        </span>
      </div>

      {departmentNumber === 9 && (
        <div className="space-y-3">
        <form
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`interactive-form-${screenCode}`}
          method="POST"
          action="/api/screen-action"
          className="space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Check ID / Adisyon
              </label>
              <input
                type="text"
                name="checkId"
                defaultValue="CHK-9001"
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                F&amp;B Outlet
              </label>
              <select
                name="outletId"
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              >
                <option value="OUTLET-MAIN-REST">Main Thermal Restaurant</option>
                <option value="OUTLET-POOL-BAR">Thermal Pool Bar</option>
                <option value="OUTLET-ROOM-SVC">In-Room Dining</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Settlement Tender / Posting Method
              </label>
              <select
                name="settlementMethod"
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              >
                <option value="ROOM_FOLIO_WINDOW_2">Post to Room Folio Window 2 (Extras)</option>
                <option value="WRISTBAND_DESFIRE_EV3">Charge MIFARE DESFire EV3 Wristband</option>
                <option value="GMP3_SPLIT_TENDER">GMP3 Split Tender (Card + Cash + E-Adisyon)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Gross Amount (TRY)
              </label>
              <input
                type="text"
                name="grossAmountTry"
                defaultValue="1450.00"
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-700/60">
            <button
              type="submit"
              data-rpc-action="true"
              data-screen-code={screenCode}
              data-testid={`submit-action-${screenCode}`}
              className="px-3 py-1.5 btn btn-primary hover:btn btn-primary rounded text-slate-100 font-semibold text-xs transition-colors"
             data-action="submit-rpc-action">
              ⚡ Settle Adisyon Check &amp; Fire KDS / Folio ({screenCode})
            </button>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-400">Contextual Drawers:</span>
              <a
                href={`/?screen=${screenCode}&drawer=FNB-11&entityId=CHK-9001`}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                FNB-11 POS Menu &amp; Flow
              </a>
              <a
                href={`/?screen=${screenCode}&drawer=FNB-12&entityId=VOID-01`}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                FNB-12 Z-Report &amp; Void
              </a>
              <a
                href={`/?screen=${screenCode}&drawer=FNB-13&entityId=TAB-01`}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                FNB-13 Buffet Cost &amp; Tab
              </a>
              <a
                href="/?screen=FNB-01&drawer=FNB-11&entityId=CHK-9001"
                className="px-2 py-1 bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-slate-300 rounded border border-slate-800 font-mono text-[11px] transition-colors"
              >
                Global FNB-11
              </a>
              <a
                href="/?screen=FNB-01&drawer=FNB-12&entityId=VOID-01"
                className="px-2 py-1 bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-slate-300 rounded border border-slate-800 font-mono text-[11px] transition-colors"
              >
                Global FNB-12
              </a>
              <a
                href="/?screen=FNB-01&drawer=FNB-13&entityId=TAB-01"
                className="px-2 py-1 bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-slate-300 rounded border border-slate-800 font-mono text-[11px] transition-colors"
              >
                Global FNB-13
              </a>
            </div>
          </div>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`secondary-form-dept09-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-700/60 text-xs"
        >
          <input type="hidden" name="router" value="kitchenCourseKds" />
          <input type="hidden" name="procedure" value="firePosCourseToKds" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">KDS Ticket / Course</label>
            <input
              type="text"
              name="ticketId"
              defaultValue=""
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="bump-kds-course"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Fire / Bump KDS Course
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`tertiary-form-spa5d-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-700/60 text-xs"
        >
          <input type="hidden" name="router" value="spaFiveDGrid" />
          <input type="hidden" name="procedure" value="bookFiveDSpaSlot" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Thermal Suite Slot</label>
            <input
              type="text"
              name="cabinCode"
              defaultValue="SUITE-TH-01"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="book-5d-spa-slot"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Book 5D Thermal Spa Slot
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`quaternary-form-ftr325-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-700/60 text-xs"
        >
          <input type="hidden" name="router" value="ftrClinic13l" />
          <input type="hidden" name="procedure" value="approveKdvk13lExemption" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Code 325 Dossier ID</label>
            <input
              type="text"
              name="dossierId"
              defaultValue=""
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="verify-seal-kdv-325"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Verify &amp; Seal KDV Code 325
          </button>
        </form>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t border-slate-700/60 text-xs">
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="checkId" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="settle-pos-check" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Settle POS Check</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="kdsTicketId" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="bump-kds-course" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Bump KDS Course</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="chargeAmountTry" defaultValue="450.00" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-charge-to-room-folio" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Post Charge to Room Folio</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="bathSuiteCode" defaultValue="BATH-SUITE-01" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="complete-spa-turnaround" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Complete Spa Turnaround</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="childProfileId" defaultValue="CHILD-CLUB-01" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="verify-custodian-pin" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Verify Custodian PIN</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="terminalId" defaultValue="OKC-GMP3-01" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-print-kc-fiscal-slip" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Print ÖKC Fiscal Slip</button>
          </form>
        </div>
        </div>
      )}

      {departmentNumber === 10 && (
        <div className="space-y-3">
        <form
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`interactive-form-${screenCode}`}
          method="POST"
          action="/api/screen-action"
          className="space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                KDS Ticket ID
              </label>
              <input
                type="text"
                name="ticketId"
                defaultValue=""
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Next Course Pacing State
              </label>
              <select
                name="nextCourseState"
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              >
                <option value="FIRED_TO_STATION">FIRED_TO_STATION (Fire Course 2 Mains)</option>
                <option value="PLATED">PLATED (Ready at Pass)</option>
                <option value="SERVED">SERVED (Runner Delivered)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Carcass Lot / Batch ID
              </label>
              <input
                type="text"
                name="carcassLotId"
                defaultValue="LOT-BEEF-01"
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Input Weight (kg)
              </label>
              <input
                type="text"
                name="inputWeightKg"
                defaultValue="120.00"
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-700/60">
            <button
              type="submit"
              data-rpc-action="true"
              data-screen-code={screenCode}
              data-testid={`submit-action-${screenCode}`}
              className="px-3 py-1.5 btn btn-primary hover:btn btn-primary rounded text-slate-100 font-semibold text-xs transition-colors"
             data-action="submit-rpc-action">
              ⚡ Execute Kitchen KDS / Butchery Yield RPC ({screenCode})
            </button>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-400">Contextual Drawers:</span>
              <a
                href={`/?screen=${screenCode}&drawer=FNB-04-WST&entityId=WST-LOT-01`}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                FNB-04-WST Kitchen Waste
              </a>
              <a
                href={`/?screen=${screenCode}&drawer=FNB-08-ALG&entityId=ALG-PURPLE-01`}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                FNB-08-ALG Allergy Guard
              </a>
              <a
                href="/?screen=FNB-02&drawer=FNB-04-WST&entityId=WST-LOT-01"
                className="px-2 py-1 bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-slate-300 rounded border border-slate-800 font-mono text-[11px] transition-colors"
              >
                Global FNB-04-WST
              </a>
              <a
                href="/?screen=FNB-02&drawer=FNB-08-ALG&entityId=ALG-PURPLE-01"
                className="px-2 py-1 bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-slate-300 rounded border border-slate-800 font-mono text-[11px] transition-colors"
              >
                Global FNB-08-ALG
              </a>
            </div>
          </div>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`secondary-form-dept09-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-700/60 text-xs"
        >
          <input type="hidden" name="router" value="kitchenCourseKds" />
          <input type="hidden" name="procedure" value="firePosCourseToKds" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">KDS Ticket / Course</label>
            <input
              type="text"
              name="ticketId"
              defaultValue=""
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="bump-kds-course"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Fire / Bump KDS Course
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`tertiary-form-spa5d-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-700/60 text-xs"
        >
          <input type="hidden" name="router" value="spaFiveDGrid" />
          <input type="hidden" name="procedure" value="bookFiveDSpaSlot" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Thermal Suite Slot</label>
            <input
              type="text"
              name="cabinCode"
              defaultValue="SUITE-TH-01"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="book-5d-spa-slot"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Book 5D Thermal Spa Slot
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`quaternary-form-ftr325-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-700/60 text-xs"
        >
          <input type="hidden" name="router" value="ftrClinic13l" />
          <input type="hidden" name="procedure" value="approveKdvk13lExemption" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Code 325 Dossier ID</label>
            <input
              type="text"
              name="dossierId"
              defaultValue=""
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="verify-seal-kdv-325"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Verify &amp; Seal KDV Code 325
          </button>
        </form>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t border-slate-700/60 text-xs">
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="checkId" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="settle-pos-check" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Settle POS Check</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="kdsTicketId" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="bump-kds-course" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Bump KDS Course</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="chargeAmountTry" defaultValue="450.00" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-charge-to-room-folio" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Post Charge to Room Folio</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="bathSuiteCode" defaultValue="BATH-SUITE-01" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="complete-spa-turnaround" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Complete Spa Turnaround</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="childProfileId" defaultValue="CHILD-CLUB-01" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="verify-custodian-pin" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Verify Custodian PIN</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="terminalId" defaultValue="OKC-GMP3-01" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-print-kc-fiscal-slip" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Print ÖKC Fiscal Slip</button>
          </form>
        </div>
        </div>
      )}

      {departmentNumber === 11 && (
        <div className="space-y-3">
        <form
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`interactive-form-${screenCode}`}
          method="POST"
          action="/api/screen-action"
          className="space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Appointment / Suite ID
              </label>
              <input
                type="text"
                name="appointmentOrSuiteId"
                defaultValue="BATH-SUITE-01"
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Assigned Therapist / Tellak
              </label>
              <select
                name="therapistId"
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              >
                <option value="THER-BALNEO-01">Balneologist (On Duty)</option>
                <option value="THER-TELLAK-01">Master Tellak (On Duty)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Aile Banyosu Suite Turnaround State
              </label>
              <select
                name="bathSuiteTransition"
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              >
                <option value="VACANT_SANITIZED">Complete Hydro-Ozone + UV Swab -&gt; VACANT_SANITIZED</option>
                <option value="DRAINING_THERMAL_POOL">Checkout -&gt; DRAINING_THERMAL_POOL</option>
                <option value="HYDRO_OZONE_SHOCK">Start HYDRO_OZONE_SHOCK</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                UV Swab ATP / RLU Reading
              </label>
              <input
                type="text"
                name="uvRluReading"
                defaultValue="12"
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-700/60">
            <button
              type="submit"
              data-rpc-action="true"
              data-screen-code={screenCode}
              data-testid={`submit-action-${screenCode}`}
              className="px-3 py-1.5 btn btn-primary hover:btn btn-primary rounded text-slate-100 font-semibold text-xs transition-colors"
             data-action="submit-rpc-action">
              ⚡ Commit 5D Spa / Aile Banyosu Turnaround RPC ({screenCode})
            </button>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-400">Contextual Drawers:</span>
              <a
                href={`/?screen=${screenCode}&drawer=SPA-03&entityId=THER-01`}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                SPA-03 Hydrotherapy
              </a>
              <a
                href={`/?screen=${screenCode}&drawer=SPA-06&entityId=RETAIL-01`}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                SPA-06 Retail Upsell
              </a>
              <a
                href={`/?screen=${screenCode}&drawer=SPA-08&entityId=POOL-01`}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                SPA-08 Hammam &amp; Water
              </a>
              <a
                href="/?screen=SPA-01&drawer=SPA-03&entityId=THER-01"
                className="px-2 py-1 bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-slate-300 rounded border border-slate-800 font-mono text-[11px] transition-colors"
              >
                Global SPA-03
              </a>
              <a
                href="/?screen=SPA-01&drawer=SPA-06&entityId=RETAIL-01"
                className="px-2 py-1 bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-slate-300 rounded border border-slate-800 font-mono text-[11px] transition-colors"
              >
                Global SPA-06
              </a>
              <a
                href="/?screen=SPA-01&drawer=SPA-08&entityId=POOL-01"
                className="px-2 py-1 bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-slate-300 rounded border border-slate-800 font-mono text-[11px] transition-colors"
              >
                Global SPA-08
              </a>
            </div>
          </div>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`secondary-form-dept09-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-700/60 text-xs"
        >
          <input type="hidden" name="router" value="kitchenCourseKds" />
          <input type="hidden" name="procedure" value="firePosCourseToKds" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">KDS Ticket / Course</label>
            <input
              type="text"
              name="ticketId"
              defaultValue=""
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="bump-kds-course"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Fire / Bump KDS Course
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`tertiary-form-spa5d-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-700/60 text-xs"
        >
          <input type="hidden" name="router" value="spaFiveDGrid" />
          <input type="hidden" name="procedure" value="bookFiveDSpaSlot" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Thermal Suite Slot</label>
            <input
              type="text"
              name="cabinCode"
              defaultValue="SUITE-TH-01"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="book-5d-spa-slot"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Book 5D Thermal Spa Slot
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`quaternary-form-ftr325-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-700/60 text-xs"
        >
          <input type="hidden" name="router" value="ftrClinic13l" />
          <input type="hidden" name="procedure" value="approveKdvk13lExemption" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Code 325 Dossier ID</label>
            <input
              type="text"
              name="dossierId"
              defaultValue=""
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="verify-seal-kdv-325"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Verify &amp; Seal KDV Code 325
          </button>
        </form>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t border-slate-700/60 text-xs">
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="checkId" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="settle-pos-check" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Settle POS Check</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="kdsTicketId" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="bump-kds-course" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Bump KDS Course</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="chargeAmountTry" defaultValue="450.00" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-charge-to-room-folio" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Post Charge to Room Folio</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="bathSuiteCode" defaultValue="BATH-SUITE-01" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="complete-spa-turnaround" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Complete Spa Turnaround</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="childProfileId" defaultValue="CHILD-CLUB-01" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="verify-custodian-pin" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Verify Custodian PIN</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="terminalId" defaultValue="OKC-GMP3-01" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-print-kc-fiscal-slip" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Print ÖKC Fiscal Slip</button>
          </form>
        </div>
        </div>
      )}

      {departmentNumber === 12 && (
        <div className="space-y-3">
        <form
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`interactive-form-${screenCode}`}
          method="POST"
          action="/api/screen-action"
          className="space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Medical Dossier ID
              </label>
              <input
                type="text"
                name="dossierId"
                defaultValue=""
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Passport / Origin Country
              </label>
              <input
                type="text"
                name="passportCountry"
                placeholder="—"
                required
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                KDVK 13/l Statutory Gate
              </label>
              <select
                name="kdvk13lGate"
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              >
                <option value="APPROVE_0_PERCENT_EXEMPT">Approve KDVK 13/l 0% VAT Exemption (Ministry + Non-Resident)</option>
                <option value="FALLBACK_10_PERCENT_VAT">Fallback to Standard 10% VAT</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                ICD-10 Diagnosis Code
              </label>
              <input
                type="text"
                name="icd10DiagnosisCode"
                defaultValue="M54.5"
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-700/60">
            <button
              type="submit"
              data-rpc-action="true"
              data-screen-code={screenCode}
              data-testid={`submit-action-${screenCode}`}
              className="px-3 py-1.5 btn btn-primary hover:btn btn-primary rounded text-slate-100 font-semibold text-xs transition-colors"
             data-action="submit-rpc-action">
              ⚡ Validate FTR Prescription &amp; KDVK 13/l Gate ({screenCode})
            </button>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-400">Contextual Drawers:</span>
              <a
                href={`/?screen=${screenCode}&drawer=MED-02&entityId=DOSSIER-801`}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                MED-02 Doctor Matrix
              </a>
              <a
                href={`/?screen=${screenCode}&drawer=MED-04&entityId=VAT-EXEMPT-01`}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                MED-04 KDV 13/l Exemption
              </a>
              <a
                href={`/?screen=${screenCode}&drawer=MED-05&entityId=GOP-CLAIM-01`}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                MED-05 GOP &amp; Balneotherapy
              </a>
              <a
                href="/?screen=SPA-02&drawer=MED-02&entityId=DOSSIER-801"
                className="px-2 py-1 bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-slate-300 rounded border border-slate-800 font-mono text-[11px] transition-colors"
              >
                Global MED-02
              </a>
              <a
                href="/?screen=SPA-02&drawer=MED-04&entityId=VAT-EXEMPT-01"
                className="px-2 py-1 bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-slate-300 rounded border border-slate-800 font-mono text-[11px] transition-colors"
              >
                Global MED-04
              </a>
              <a
                href="/?screen=SPA-02&drawer=MED-05&entityId=GOP-CLAIM-01"
                className="px-2 py-1 bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-slate-300 rounded border border-slate-800 font-mono text-[11px] transition-colors"
              >
                Global MED-05
              </a>
            </div>
          </div>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`secondary-form-dept09-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-700/60 text-xs"
        >
          <input type="hidden" name="router" value="kitchenCourseKds" />
          <input type="hidden" name="procedure" value="firePosCourseToKds" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">KDS Ticket / Course</label>
            <input
              type="text"
              name="ticketId"
              defaultValue=""
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="bump-kds-course"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Fire / Bump KDS Course
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`tertiary-form-spa5d-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-700/60 text-xs"
        >
          <input type="hidden" name="router" value="spaFiveDGrid" />
          <input type="hidden" name="procedure" value="bookFiveDSpaSlot" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Thermal Suite Slot</label>
            <input
              type="text"
              name="cabinCode"
              defaultValue="SUITE-TH-01"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="book-5d-spa-slot"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Book 5D Thermal Spa Slot
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`quaternary-form-ftr325-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-700/60 text-xs"
        >
          <input type="hidden" name="router" value="ftrClinic13l" />
          <input type="hidden" name="procedure" value="approveKdvk13lExemption" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Code 325 Dossier ID</label>
            <input
              type="text"
              name="dossierId"
              defaultValue=""
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="verify-seal-kdv-325"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Verify &amp; Seal KDV Code 325
          </button>
        </form>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t border-slate-700/60 text-xs">
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="checkId" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="settle-pos-check" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Settle POS Check</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="kdsTicketId" defaultValue="" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="bump-kds-course" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Bump KDS Course</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="chargeAmountTry" defaultValue="450.00" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-charge-to-room-folio" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Post Charge to Room Folio</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="bathSuiteCode" defaultValue="BATH-SUITE-01" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="complete-spa-turnaround" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Complete Spa Turnaround</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="childProfileId" defaultValue="CHILD-CLUB-01" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="verify-custodian-pin" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Verify Custodian PIN</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="terminalId" defaultValue="OKC-GMP3-01" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-print-kc-fiscal-slip" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Print ÖKC Fiscal Slip</button>
          </form>
        </div>
        </div>
      )}
    </div>
  );
};

export interface PrimaryLiveDomainGridDept09To12Props {
  screenCode: string;
  tenantId?: string | undefined;
  liveState?: unknown;
}

export const PrimaryLiveDomainGridDept09To12: FC<PrimaryLiveDomainGridDept09To12Props> = ({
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

const PrimaryLiveDomainGrid = PrimaryLiveDomainGridDept09To12;
void PrimaryLiveDomainGrid;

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
// Live State-Driven Operational Workbench for Departments 09–12 (Wave 59)
// ============================================================================

export interface Dept09To12LivePosCheckRecord {
  readonly checkId?: string;
  readonly id?: string;
  readonly table?: string;
  readonly tableNumber?: string;
  readonly outletId?: string;
  readonly outletName?: string;
  readonly sellerVkn?: string;
  readonly vkn?: string;
  readonly grossAmountTry?: string;
  readonly grossTry?: string;
  readonly totalTry?: string;
  readonly amountTry?: string;
  readonly status?: string;
  readonly settlementStatus?: string;
  readonly settlementMethod?: string;
  readonly guestName?: string;
  readonly roomNumber?: string;
  readonly wristbandUid?: string;
  readonly itemsSummary?: string;
  readonly [key: string]: unknown;
}

export interface Dept09To12LiveKdsTicketRecord {
  readonly ticketId?: string;
  readonly id?: string;
  readonly checkId?: string;
  readonly station?: string;
  readonly stationCode?: string;
  readonly courseState?: string;
  readonly nextCourseState?: string;
  readonly stage?: string;
  readonly status?: string;
  readonly slaAging?: string;
  readonly elapsedMinutes?: number | string;
  readonly slaStatus?: string;
  readonly tableNumber?: string;
  readonly table?: string;
  readonly carcassLotId?: string;
  readonly inputWeightKg?: string;
  readonly itemsSummary?: string;
  readonly [key: string]: unknown;
}

export interface Dept09To12LiveSpaAppointmentRecord {
  readonly appointmentId?: string;
  readonly id?: string;
  readonly guestName?: string;
  readonly roomNumber?: string;
  readonly unitId?: string;
  readonly cabinId?: string;
  readonly facilityCode?: string;
  readonly turnaroundState?: string;
  readonly bathSuiteTransition?: string;
  readonly therapistId?: string;
  readonly therapistName?: string;
  readonly therapistGender?: string;
  readonly fatigueMinutes?: string;
  readonly portableEquipment?: string;
  readonly equipmentId?: string;
  readonly hydroTubId?: string;
  readonly tubCode?: string;
  readonly geothermalHeaderStatus?: string;
  readonly status?: string;
  readonly [key: string]: unknown;
}

export interface Dept09To12LiveRoomRecord {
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

export interface Dept09To12LiveReservationRecord {
  readonly reservationId?: string;
  readonly dossierId?: string;
  readonly id?: string;
  readonly guestName?: string;
  readonly guestFullName?: string;
  readonly roomNumber?: string;
  readonly assignedUnitId?: string;
  readonly unitId?: string;
  readonly passportCountry?: string;
  readonly passportNumber?: string;
  readonly nationality?: string;
  readonly icd10DiagnosisCode?: string;
  readonly diagnosis?: string;
  readonly therapyProtocol?: string;
  readonly folioBalanceTry?: string;
  readonly balanceTryString?: string;
  readonly status?: string;
  readonly [key: string]: unknown;
}

export interface Dept09To12LiveFolioRecord {
  readonly folioId?: string;
  readonly id?: string;
  readonly reservationId?: string;
  readonly stayId?: string;
  readonly unitId?: string;
  readonly roomNumber?: string;
  readonly guestName?: string;
  readonly payerName?: string;
  readonly sellerVkn?: string;
  readonly balanceTryString?: string;
  readonly folioBalanceTry?: string;
  readonly balance?: string;
  readonly totalBalanceMoney?: { format?: () => string } | string;
  readonly status?: string;
  readonly [key: string]: unknown;
}

interface PortalLiveStateViewModel {
  readonly tenantId?: string;
  readonly businessDate?: string;
  readonly liveStateRevision?: number;
  readonly posChecks?:
    | readonly Dept09To12LivePosCheckRecord[]
    | Map<string, Dept09To12LivePosCheckRecord>
    | Record<string, Dept09To12LivePosCheckRecord>;
  readonly livePosChecks?:
    | readonly Dept09To12LivePosCheckRecord[]
    | Map<string, Dept09To12LivePosCheckRecord>
    | Record<string, Dept09To12LivePosCheckRecord>;
  readonly kdsTickets?:
    | readonly Dept09To12LiveKdsTicketRecord[]
    | Map<string, Dept09To12LiveKdsTicketRecord>
    | Record<string, Dept09To12LiveKdsTicketRecord>;
  readonly liveKdsTickets?:
    | readonly Dept09To12LiveKdsTicketRecord[]
    | Map<string, Dept09To12LiveKdsTicketRecord>
    | Record<string, Dept09To12LiveKdsTicketRecord>;
  readonly spaAppointments?:
    | readonly Dept09To12LiveSpaAppointmentRecord[]
    | Map<string, Dept09To12LiveSpaAppointmentRecord>
    | Record<string, Dept09To12LiveSpaAppointmentRecord>;
  readonly liveSpaAppointments?:
    | readonly Dept09To12LiveSpaAppointmentRecord[]
    | Map<string, Dept09To12LiveSpaAppointmentRecord>
    | Record<string, Dept09To12LiveSpaAppointmentRecord>;
  readonly rooms?:
    | readonly Dept09To12LiveRoomRecord[]
    | Map<string, Dept09To12LiveRoomRecord>
    | Record<string, Dept09To12LiveRoomRecord>;
  readonly units?:
    | readonly Dept09To12LiveRoomRecord[]
    | Map<string, Dept09To12LiveRoomRecord>
    | Record<string, Dept09To12LiveRoomRecord>;
  readonly reservations?:
    | readonly Dept09To12LiveReservationRecord[]
    | Map<string, Dept09To12LiveReservationRecord>
    | Record<string, Dept09To12LiveReservationRecord>;
  readonly liveReservations?:
    | readonly Dept09To12LiveReservationRecord[]
    | Map<string, Dept09To12LiveReservationRecord>
    | Record<string, Dept09To12LiveReservationRecord>;
  readonly folios?:
    | readonly Dept09To12LiveFolioRecord[]
    | Map<string, Dept09To12LiveFolioRecord>
    | Record<string, Dept09To12LiveFolioRecord>;
  readonly liveFolios?:
    | readonly Dept09To12LiveFolioRecord[]
    | Map<string, Dept09To12LiveFolioRecord>
    | Record<string, Dept09To12LiveFolioRecord>;
  readonly folioWindows?:
    | readonly Dept09To12LiveFolioRecord[]
    | Map<string, Dept09To12LiveFolioRecord>
    | Record<string, Dept09To12LiveFolioRecord>;
  readonly [key: string]: unknown;
}

export type Dept09To12LiveStateViewModel = PortalLiveStateViewModel;

let activeDept09To12LiveState: PortalLiveStateViewModel | undefined = undefined;

function extractDept09To12Collection<T extends Record<string, unknown>>(source: unknown): T[] {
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

function formatDept09To12TryLabel(rawVal: unknown, fallback = '0.00 TRY'): string {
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

function inferDept09To12DeptNo(screenCode: string, explicitDeptNumber?: number): number {
  if (
    explicitDeptNumber === 9 ||
    explicitDeptNumber === 10 ||
    explicitDeptNumber === 11 ||
    explicitDeptNumber === 12
  ) {
    return explicitDeptNumber;
  }
  const norm = (screenCode ?? '').trim().toUpperCase();
  if (
    norm === 'FNB-02' ||
    norm === 'FNB-05' ||
    norm === 'FNB-14' ||
    norm.startsWith('KDS-') ||
    norm.startsWith('FNB-02') ||
    norm.startsWith('FNB-04') ||
    norm.startsWith('WMS-')
  ) {
    return 10;
  }
  if (
    norm === 'SPA-02' ||
    norm === 'SPA-03' ||
    norm === 'SPA-04' ||
    norm === 'SPA-04B' ||
    norm.startsWith('MED-')
  ) {
    return 12;
  }
  if (norm === 'GX-04' || norm.startsWith('SPA-')) {
    return 11;
  }
  return 9;
}

export function renderLiveDept09To12OperationalSection(
  screenCode: string,
  liveState?: PortalLiveStateViewModel,
  explicitDepartmentNumber?: number,
): VNode | null {
  const effectiveState = liveState ?? activeDept09To12LiveState;
  const tenantId =
    typeof effectiveState?.tenantId === 'string' ? effectiveState.tenantId : 'default-tenant';
  const deptNo = inferDept09To12DeptNo(screenCode, explicitDepartmentNumber);
  const normScreen = (screenCode ?? '').trim().toUpperCase();

  let synchronizer: any = null;
  let resortDb: any = null;
  try {
    synchronizer = getRouterStateSynchronizer(tenantId);
    resortDb = getDefaultStatefulResortDb(tenantId);
  } catch {
    // fallback when edge synchronizer is unavailable
  }

  const rawPosChecks = extractDept09To12Collection<Dept09To12LivePosCheckRecord>(
    effectiveState?.posChecks ??
      effectiveState?.livePosChecks ??
      synchronizer?.state?.livePosChecks ??
      resortDb?.posChecks,
  );

  const rawKdsTickets = extractDept09To12Collection<Dept09To12LiveKdsTicketRecord>(
    effectiveState?.kdsTickets ??
      effectiveState?.liveKdsTickets ??
      synchronizer?.state?.liveKdsTickets ??
      resortDb?.kdsTickets,
  );

  const rawSpaAppointments = extractDept09To12Collection<Dept09To12LiveSpaAppointmentRecord>(
    effectiveState?.spaAppointments ??
      effectiveState?.liveSpaAppointments ??
      resortDb?.spaAppointments,
  );

  const rawRooms = extractDept09To12Collection<Dept09To12LiveRoomRecord>(
    effectiveState?.rooms ??
      effectiveState?.units ??
      synchronizer?.state?.units ??
      resortDb?.units,
  );

  const rawReservations = extractDept09To12Collection<Dept09To12LiveReservationRecord>(
    effectiveState?.reservations ??
      effectiveState?.liveReservations ??
      synchronizer?.state?.liveReservations ??
      resortDb?.reservations,
  );

  const rawFolios = extractDept09To12Collection<Dept09To12LiveFolioRecord>(
    effectiveState?.folios ??
      effectiveState?.liveFolios ??
      effectiveState?.folioWindows ??
      synchronizer?.state?.liveFolios ??
      resortDb?.folioWindows,
  );

  // DEPT 09: F&B Outlet Checks — strictly FNB-01
  if (deptNo === 9) {
    if (normScreen !== 'FNB-01') return null;

    interface FnbCheckLedgerRow {
      readonly rowKey: string;
      readonly checkId: string;
      readonly tableAndOutlet: string;
      readonly sellerVkn: string;
      readonly grossTry: string;
      readonly settlementStatus: string;
      readonly guestOrFolioRef: string;
    }

    const fnbRows: FnbCheckLedgerRow[] = [];
    const seenIds = new Set<string>();

    for (let idx = 0; idx < rawPosChecks.length; idx += 1) {
      const chk = rawPosChecks[idx]!;
      const checkId = String(chk.checkId ?? chk.id ?? chk['_key'] ?? `CHK-LIVE-${idx + 1}`);
      if (seenIds.has(checkId)) continue;
      seenIds.add(checkId);

      const tableLabel = String(chk.table ?? chk.tableNumber ?? '—');
      const outletLabel = String(chk.outletName ?? chk.outletId ?? 'Main Dining');
      const sellerVkn = String(chk.sellerVkn ?? chk.vkn ?? '—');
      const grossTry = formatDept09To12TryLabel(
        chk.grossAmountTry ?? chk.grossTry ?? chk.totalTry ?? chk.amountTry,
        '0.00 TRY',
      );
      const settlementStatus = String(
        chk.settlementStatus ?? chk.status ?? chk.settlementMethod ?? 'OPEN_CHECK',
      );
      const guestOrFolioRef = String(
        chk.guestName ??
          chk.roomNumber ??
          chk.wristbandUid ??
          chk.itemsSummary ??
          '—',
      );

      fnbRows.push({
        rowKey: `chk-${checkId}-${idx}`,
        checkId,
        tableAndOutlet: `${tableLabel} (${outletLabel})`,
        sellerVkn,
        grossTry,
        settlementStatus,
        guestOrFolioRef,
      });
    }

    return (
      <section
        data-testid="dept09-live-fnb-checks-grid"
        data-screen-code={screenCode}
        style="background:var(--surface-1);border:1px solid var(--border-hairline);color:var(--text-primary);"
        className="mt-3 p-4 rounded-lg space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2" style="border-bottom:1px solid var(--border-hairline);">
          <div>
            <h3 className="text-sm font-bold" style="color:var(--text-primary);">
              Outlet Checks, Room-Charge Settlement &amp; Wristband Ledger
            </h3>
            <p className="text-[11px]" style="color:var(--text-secondary);">
              Open Checks ({rawPosChecks.length}) · Folios ({rawFolios.length}) · Fiscal Settlement
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-action="settle-pos-check"
              data-check-id={fnbRows[0]?.checkId ?? ''}
              className="neon-row-btn neon-row-btn--accent"
            >
              Settle Check to Folio
            </button>
            <button
              type="button"
              data-action="download-pdf-invoice"
              data-pdf-url="/documents/pdf-download?type=E_ADISYON"
              className="neon-row-btn"
            >
              Download Adisyon PDF
            </button>
          </div>
        </div>

        <div className="neon-responsive-table-wrap" style="background:var(--surface-1);border:1px solid var(--border-hairline);border-radius:var(--radius-md);">
          <table className="neon-table">
            <thead>
              <tr>
                <th>Check ID</th>
                <th>Table &amp; Outlet</th>
                <th>Seller Tax ID</th>
                <th>Guest / Wristband</th>
                <th style="text-align:right;">Gross TRY</th>
                <th style="text-align:center;">Status</th>
                <th style="text-align:right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              {fnbRows.length === 0 ? (
                <tr>
                  <td colSpan={7} style="padding:18px;text-align:center;color:var(--text-muted);">
                    No active outlet checks open right now.
                  </td>
                </tr>
              ) : (
                fnbRows.map((row) => (
                  <tr key={row.rowKey} data-testid={`dept09-fnb-row-${row.checkId}`}>
                    <td className="font-mono font-bold">{formatDisplayRef(row.checkId)}</td>
                    <td>{row.tableAndOutlet}</td>
                    <td className="font-mono">{row.sellerVkn}</td>
                    <td>{row.guestOrFolioRef}</td>
                    <td className="font-mono font-bold" style="text-align:right;color:var(--accent-cypress);">{row.grossTry}</td>
                    <td style="text-align:center;">
                      <span className="neon-badge neon-badge--ok">{humanizeEnum(row.settlementStatus)}</span>
                    </td>
                    <td style="text-align:right;white-space:nowrap;">
                      <div style="display:inline-flex;align-items:center;gap:6px;">
                        <button
                          type="button"
                          data-action="settle-pos-check"
                          data-check-id={row.checkId}
                          className="neon-row-btn neon-row-btn--accent"
                        >
                          Settle
                        </button>
                        <button
                          type="button"
                          data-action="download-pdf-invoice"
                          data-pdf-url="/documents/pdf-download?type=E_ADISYON"
                          data-check-id={row.checkId}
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

  // DEPT 10: Course-Paced Kitchen KDS — strictly FNB-02
  if (deptNo === 10) {
    if (normScreen !== 'FNB-02') return null;

    interface KdsCulinaryRow {
      readonly rowKey: string;
      readonly ticketId: string;
      readonly station: string;
      readonly courseState: string;
      readonly slaAging: string;
      readonly tableAndYieldDetail: string;
    }

    const kdsRows: KdsCulinaryRow[] = [];
    const seenIds = new Set<string>();

    for (let idx = 0; idx < rawKdsTickets.length; idx += 1) {
      const t = rawKdsTickets[idx]!;
      const ticketId = String(t.ticketId ?? t.id ?? t['_key'] ?? `KDS-LIVE-${idx + 1}`);
      if (seenIds.has(ticketId)) continue;
      seenIds.add(ticketId);

      const station = String(t.station ?? t.stationCode ?? 'Main Pass');
      const courseState = String(t.courseState ?? t.nextCourseState ?? t.stage ?? t.status ?? 'PENDING');
      const slaAging = String(
        t.slaAging ??
          (t.elapsedMinutes !== undefined ? `${String(t.elapsedMinutes)}m / 15m SLA` : undefined) ??
          t.slaStatus ??
          '—',
      );
      const tableAndYieldDetail = String(
        t.itemsSummary ?? t.carcassLotId ?? t.tableNumber ?? t.table ?? t.checkId ?? '—',
      );

      kdsRows.push({
        rowKey: `kds-${ticketId}-${idx}`,
        ticketId,
        station,
        courseState,
        slaAging,
        tableAndYieldDetail,
      });
    }

    return (
      <section
        data-testid="dept10-live-culinary-kds-grid"
        data-screen-code={screenCode}
        style="background:var(--surface-1);border:1px solid var(--border-hairline);color:var(--text-primary);"
        className="mt-3 p-4 rounded-lg space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2" style="border-bottom:1px solid var(--border-hairline);">
          <div>
            <h3 className="text-sm font-bold" style="color:var(--text-primary);">
              Course-Paced Kitchen Display Queue
            </h3>
            <p className="text-[11px]" style="color:var(--text-secondary);">
              Active Kitchen Tickets ({rawKdsTickets.length}) · Allergen Verification Active
            </p>
          </div>
          <button
            type="button"
            data-action="bump-kds-course"
            data-ticket-id={kdsRows[0]?.ticketId ?? ''}
            className="neon-row-btn neon-row-btn--accent"
          >
            Bump KDS Course
          </button>
        </div>

        <div className="neon-responsive-table-wrap" style="background:var(--surface-1);border:1px solid var(--border-hairline);border-radius:var(--radius-md);">
          <table className="neon-table">
            <thead>
              <tr>
                <th>Ticket ID</th>
                <th>Kitchen Station</th>
                <th>Order / Course Detail</th>
                <th style="text-align:center;">Course State</th>
                <th style="text-align:center;">SLA Aging</th>
                <th style="text-align:right;">Pass Control</th>
              </tr>
            </thead>
            <tbody>
              {kdsRows.length === 0 ? (
                <tr>
                  <td colSpan={6} style="padding:18px;text-align:center;color:var(--text-muted);">
                    No active kitchen tickets in the KDS queue.
                  </td>
                </tr>
              ) : (
                kdsRows.map((row) => (
                  <tr key={row.rowKey} data-testid={`dept10-kds-row-${row.ticketId}`}>
                    <td className="font-mono font-bold">{formatDisplayRef(row.ticketId)}</td>
                    <td>{row.station}</td>
                    <td>{row.tableAndYieldDetail}</td>
                    <td style="text-align:center;">
                      <span className="neon-badge neon-badge--ok">{humanizeEnum(row.courseState)}</span>
                    </td>
                    <td className="font-mono" style="text-align:center;color:var(--accent-bronze);">{row.slaAging}</td>
                    <td style="text-align:right;">
                      <button
                        type="button"
                        data-action="bump-kds-course"
                        data-ticket-id={row.ticketId}
                        className="neon-row-btn neon-row-btn--accent"
                      >
                        Bump Course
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

  // DEPT 11: 5D Thermal Spa & Cabins — strictly SPA-01
  if (deptNo === 11) {
    if (normScreen !== 'SPA-01') return null;

    interface Spa5DGanttRow {
      readonly rowKey: string;
      readonly slotId: string;
      readonly guestAndRoom: string;
      readonly col1CabinTurnaround: string;
      readonly col2TherapistFatigue: string;
      readonly col3PortableEquip: string;
      readonly col4HydroPeloidTub: string;
      readonly col5GeothermalHeader: string;
    }

    const spaRows: Spa5DGanttRow[] = [];
    const seenIds = new Set<string>();

    for (let idx = 0; idx < rawSpaAppointments.length; idx += 1) {
      const a = rawSpaAppointments[idx]!;
      const slotId = String(a.appointmentId ?? a.id ?? a['_key'] ?? `SPA-APPT-${idx + 1}`);
      if (seenIds.has(slotId)) continue;
      seenIds.add(slotId);

      const guestName = String(a.guestName ?? 'Guest');
      const roomLabel = String(a.roomNumber ?? a.unitId ?? '—');
      const cabin = String(a.cabinId ?? a.facilityCode ?? 'Unassigned Cabin');
      const turnaround = String(a.turnaroundState ?? a.bathSuiteTransition ?? a.status ?? 'PENDING');
      const therapist = String(a.therapistName ?? a.therapistId ?? 'Unassigned');
      const fatigue = String(a.fatigueMinutes ?? '—');
      const equip = String(a.portableEquipment ?? a.equipmentId ?? '—');
      const tub = String(a.hydroTubId ?? a.tubCode ?? '—');
      const header = String(a.geothermalHeaderStatus ?? '—');

      spaRows.push({
        rowKey: `spa-appt-${slotId}-${idx}`,
        slotId,
        guestAndRoom: `${guestName} (Room ${roomLabel})`,
        col1CabinTurnaround: `${cabin} — ${humanizeEnum(turnaround)}`,
        col2TherapistFatigue: `${therapist} · ${fatigue}`,
        col3PortableEquip: equip,
        col4HydroPeloidTub: tub,
        col5GeothermalHeader: header,
      });
    }

    return (
      <section
        data-testid="dept11-live-5d-spa-gantt"
        data-screen-code={screenCode}
        style="background:var(--surface-1);border:1px solid var(--border-hairline);color:var(--text-primary);"
        className="mt-3 p-4 rounded-lg space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2" style="border-bottom:1px solid var(--border-hairline);">
          <div>
            <h3 className="text-sm font-bold" style="color:var(--text-primary);">
              5D Thermal Spa &amp; Aile Banyosu Cabin Schedule
            </h3>
            <p className="text-[11px]" style="color:var(--text-secondary);">
              Scheduled Treatments ({rawSpaAppointments.length}) · Physical Cabins &amp; Suites ({rawRooms.length})
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" data-action="book-5d-spa-slot" className="neon-row-btn neon-row-btn--accent">
              Book Spa Slot
            </button>
            <button type="button" data-action="complete-spa-turnaround" className="neon-row-btn">
              Complete 25m Turnaround
            </button>
          </div>
        </div>

        <div className="neon-responsive-table-wrap" style="background:var(--surface-1);border:1px solid var(--border-hairline);border-radius:var(--radius-md);">
          <table className="neon-table">
            <thead>
              <tr>
                <th>Appointment &amp; Guest</th>
                <th>Cabin + 25m Turnaround</th>
                <th>Therapist</th>
                <th>Equipment</th>
                <th>Hydro / Peloid Tub</th>
                <th>Geothermal Header</th>
                <th style="text-align:right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              {spaRows.length === 0 ? (
                <tr>
                  <td colSpan={7} style="padding:18px;text-align:center;color:var(--text-muted);">
                    No active spa appointments or thermal cabin sessions scheduled.
                  </td>
                </tr>
              ) : (
                spaRows.map((row) => (
                  <tr key={row.rowKey} data-testid={`dept11-spa-row-${row.slotId}`}>
                    <td>
                      <strong className="font-mono">{formatDisplayRef(row.slotId)}</strong>
                      <span className="block text-[11px]" style="color:var(--text-secondary);">{row.guestAndRoom}</span>
                    </td>
                    <td>{row.col1CabinTurnaround}</td>
                    <td>{row.col2TherapistFatigue}</td>
                    <td>{row.col3PortableEquip}</td>
                    <td style="color:var(--accent-cypress);">{row.col4HydroPeloidTub}</td>
                    <td>{row.col5GeothermalHeader}</td>
                    <td style="text-align:right;white-space:nowrap;">
                      <div style="display:inline-flex;align-items:center;gap:6px;">
                        <button type="button" data-action="book-5d-spa-slot" data-slot-id={row.slotId} className="neon-row-btn neon-row-btn--accent">
                          Book Slot
                        </button>
                        <button type="button" data-action="complete-spa-turnaround" data-slot-id={row.slotId} className="neon-row-btn">
                          Turnaround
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

  // DEPT 12: Medical Spa & Code 325 Exemption Verification — strictly SPA-02 / SPA-04
  if (normScreen !== 'SPA-02' && normScreen !== 'SPA-04') {
    return null;
  }

  interface Med13lDossierRow {
    readonly rowKey: string;
    readonly dossierId: string;
    readonly guestAndPassport: string;
    readonly prescriptionProtocol: string;
    readonly window3UnbundledTry: string;
    readonly status: string;
  }

  const medRows: Med13lDossierRow[] = [];
  const seenIds = new Set<string>();

  for (let idx = 0; idx < rawReservations.length; idx += 1) {
    const r = rawReservations[idx]!;
    const dossierId = String(r.dossierId ?? r.reservationId ?? r.id ?? r['_key'] ?? `MED-RES-${idx + 1}`);
    if (seenIds.has(dossierId)) continue;
    seenIds.add(dossierId);

    const guestName = String(r.guestName ?? r.guestFullName ?? 'Foreign Clinical Patient');
    const citizenship = String(r.passportNumber ?? r.passportCountry ?? r.nationality ?? 'INTL');
    const matchedFolio = rawFolios.find((f) => String(f.reservationId ?? f.stayId ?? '') === dossierId);
    const window3Val = formatDept09To12TryLabel(
      matchedFolio?.balanceTryString ?? matchedFolio?.folioBalanceTry ?? matchedFolio?.balance ?? r.folioBalanceTry ?? r.balanceTryString,
      '0.00 TRY',
    );

    medRows.push({
      rowKey: `med-res-${dossierId}-${idx}`,
      dossierId,
      guestAndPassport: `${guestName} (${citizenship})`,
      prescriptionProtocol: String(r.therapyProtocol ?? r.diagnosis ?? r.icd10DiagnosisCode ?? 'FTR Thermal Cure Protocol'),
      window3UnbundledTry: window3Val,
      status: String(r.status ?? 'PENDING_VERIFICATION'),
    });
  }

  const EIGHT_CHECKPOINTS = [
    'Foreign Non-Resident <180d',
    'MoH Clinic License VKN',
    'FTR Physician Prescription',
    'Signed Cure Session Logs',
    'FX Payment Proof',
    'Window 3 Unbundled',
    'Medical Director Sign-Off',
    'Income Auditor Sign-Off',
  ] as const;

  return (
    <section
      data-testid="dept12-live-med-13l-checklist"
      data-screen-code={screenCode}
      style="background:var(--surface-1);border:1px solid var(--border-hairline);color:var(--text-primary);"
      className="mt-3 p-4 rounded-lg space-y-3 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2" style="border-bottom:1px solid var(--border-hairline);">
        <div>
          <h3 className="text-sm font-bold" style="color:var(--text-primary);">
            8-Point KDVK Art. 13/l (Code 325) Clinical Verification &amp; FTR Dossiers
          </h3>
          <p className="text-[11px]" style="color:var(--text-secondary);">
            Guest Dossiers ({medRows.length}) · Folios ({rawFolios.length}) · Health Tourism Billing
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" data-action="verify-seal-kdv-325" className="neon-row-btn neon-row-btn--accent">
            Verify &amp; Seal 0% KDV Code 325
          </button>
          <button
            type="button"
            data-action="download-pdf-invoice"
            data-pdf-url="/documents/pdf-download?type=FTR_CLINICAL_DOSSIER"
            className="neon-row-btn"
          >
            Download Clinical Dossier PDF
          </button>
        </div>
      </div>

      {/* 8 Statutory Exemption Checkpoints Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-1.5 font-mono text-[10px]">
        {EIGHT_CHECKPOINTS.map((cp, idx) => (
          <div
            key={cp}
            data-testid={`dept12-checkpoint-${idx + 1}`}
            style="padding:8px;border-radius:var(--radius-sm);background:var(--surface-2);border:1px solid var(--border-hairline);color:var(--text-primary);"
            className="flex flex-col justify-between"
          >
            <span style="color:var(--text-muted);">Gate #{idx + 1}</span>
            <span className="font-bold">{cp}</span>
            <span style={`font-weight:600;color:${medRows.length > 0 ? 'var(--status-ok-text)' : 'var(--text-muted)'};`}>
              {medRows.length > 0 ? 'Active' : 'Pending'}
            </span>
          </div>
        ))}
      </div>

      <div className="neon-responsive-table-wrap" style="background:var(--surface-1);border:1px solid var(--border-hairline);border-radius:var(--radius-md);">
        <table className="neon-table">
          <thead>
            <tr>
              <th>Dossier / Folio</th>
              <th>Foreign Patient &amp; Non-Resident Proof</th>
              <th>FTR Cure Protocol</th>
              <th style="text-align:right;">Window 3 (0% KDV)</th>
              <th style="text-align:center;">8-Point Gate</th>
              <th style="text-align:right;">Actions</th>
            </tr>
          </thead>
          <tbody>
            {medRows.length === 0 ? (
              <tr>
                <td colSpan={6} style="padding:18px;text-align:center;color:var(--text-muted);">
                  No clinical health tourism dossiers staged at this time.
                </td>
              </tr>
            ) : (
              medRows.map((row) => (
                <tr key={row.rowKey} data-testid={`dept12-med-row-${row.dossierId}`}>
                  <td className="font-mono font-bold">{formatDisplayRef(row.dossierId)}</td>
                  <td>{row.guestAndPassport}</td>
                  <td style="color:var(--text-secondary);">{row.prescriptionProtocol}</td>
                  <td className="font-mono font-bold" style="text-align:right;color:var(--accent-cypress);">{row.window3UnbundledTry}</td>
                  <td style="text-align:center;">
                    <span className="neon-badge neon-badge--ok">{humanizeEnum(row.status)}</span>
                  </td>
                  <td style="text-align:right;white-space:nowrap;">
                    <div style="display:inline-flex;align-items:center;gap:6px;">
                      <button
                        type="button"
                        data-action="verify-seal-kdv-325"
                        data-dossier-id={row.dossierId}
                        className="neon-row-btn neon-row-btn--accent"
                      >
                        Verify Code 325
                      </button>
                      <button
                        type="button"
                        data-action="download-pdf-invoice"
                        data-pdf-url="/documents/pdf-download?type=FTR_CLINICAL_DOSSIER"
                        data-dossier-id={row.dossierId}
                        className="neon-row-btn"
                      >
                        Dossier PDF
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
// DEPARTMENT 09: Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets
// 9 Screens: FNB-01, FNB-10, FNB-03, FNB-06, FNB-07, FNB-09, FNB-11, FNB-12, FNB-13
// ============================================================================

// 1. FNB-01: Multi-Concept Touch Table & Counter POS (WORKSPACE)
export const Fnb01TouchPosScreen: FC = () => {
  const livePosChecks = extractDept09To12Collection<Dept09To12LivePosCheckRecord>(
    activeDept09To12LiveState?.posChecks ?? activeDept09To12LiveState?.livePosChecks,
  );
  return (
    <div data-testid="screen-FNB-01" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="FNB-01"
        screenTitle="Multi-Concept Touch Table & Counter POS"
        departmentNumber={9}
        departmentName="Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets"
        competitorBenchmark="Oracle *Simphony* / Adisyo / ElektraWeb *POS*"
        formFactor="WORKSPACE"
        targetRoles="Captain, Waiter, Bartender, Outlet Cashier"
        operationalSummary="Interactive floorplan map, touch PLU grid (with live portion countdowns), Course 1/2/3 grouping, Package Allowance drawdown, Policy-Toggled Allergy Guard, split check (by seat/item/1-N), and ÖKC + e-Adisyon settlement."
      />
      {/* Interactive Visual Floorplan Table Map (Bespoke FNB-01 Canvas) */}
      <section
        data-testid="fnb-01-interactive-floorplan"
        className="p-4 bg-slate-900/90 border border-slate-700 rounded-lg space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Live Restaurant &amp; Terrace Interactive Floorplan Map
            </h3>
            <p className="text-xs text-slate-400">
              Click any occupied table to fire courses to KDS (FNB-02) or settle directly to Multi-VKN Room Folio (PMS-05).
            </p>
          </div>
          <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-emerald-300">
            {livePosChecks.length} Active Tables · Course-Paced KDS Synced
          </span>
        </div>
        {livePosChecks.length === 0 ? (
          <div className="p-4 text-center text-xs text-slate-400 bg-slate-950/60 rounded border border-slate-800">
            No live restaurant tables or open checks in database.
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
            {livePosChecks.map((chk, idx) => {
              const checkId = String(chk.checkId ?? chk.id ?? chk['_key'] ?? `CHK-${idx + 1}`);
              const code = String(chk.table ?? chk.tableNumber ?? `TBL-${idx + 1}`);
              const zone = String(chk.outletName ?? chk.outletId ?? 'Main Outlet');
              const status = String(chk.settlementStatus ?? chk.status ?? 'OPEN CHECK');
              return (
                <div
                  key={checkId}
                  data-testid={`floorplan-table-${code}`}
                  className="p-2.5 rounded border border-sky-500/60 bg-sky-950/30 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between font-mono font-bold text-slate-100">
                      <span>{code}</span>
                      <span className="text-[10px] text-slate-300">{checkId}</span>
                    </div>
                    <div className="text-[11px] text-slate-400">{zone}</div>
                    <div className="mt-1 text-[10px] font-mono text-slate-200">{status}</div>
                  </div>
                  <button
                    type="button"
                    data-action="pos-fire-course"
                    data-check-id={checkId}
                    data-table-code={code}
                    data-course="2"
                    className="w-full px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] text-slate-100 font-medium"
                  >
                    Fire Course
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
      <TouchPosTerminalScreen
        terminalId="POS-TERM-MAIN-01"
        activeTable={String(livePosChecks[0]?.table ?? livePosChecks[0]?.tableNumber ?? 'No Active Table')}
        coverCount={livePosChecks.length}
        splitMode="SEAT"
        gmp3FiscalStatus="READY"
        offlineFloorLimitTry="0.00"
      />
      <CanonicalScreenFooter departmentNumber={9} screenCode="FNB-01" />
    </div>
  );
};

// 2. FNB-10: Restaurant Host Reservation, Meal-Plan Check & À-la-Carte Quota Console (WORKSPACE)
export const Fnb10HostReservationScreen: FC = () => {
  return (
    <div data-testid="screen-FNB-10" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="FNB-10"
        screenTitle="Restaurant Host Reservation, Meal-Plan Check & À-la-Carte Quota Console"
        departmentNumber={9}
        departmentName="Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets"
        competitorBenchmark="SevenRooms / ElektraWeb *Restoran Rezervasyon*"
        formFactor="WORKSPACE"
        targetRoles="Host / Hostess, Outlet Mgr"
        operationalSummary="15-minute turn-time pacing grid, wristband tap Meal-Plan (BB/HB/AI) entitlement check, À-la-Carte free-visit quota validator, VIP/Allergy banner from PMS-09, and walk-in waitlist notifier."
      />

      {/* KPI Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">In-House Guests</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Headcount</div>
          <div className="text-xs text-slate-400 mt-1">No live meal-plan breakdown in database</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Active Seated Covers</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 / 0 (0%)</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting live floorplan telemetry</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">À-la-Carte Quotas Redeemed</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 / 0 Slots</div>
          <div className="text-xs text-slate-400 mt-1">No live quota redemptions</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Avg Cover Turn-Time</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Minutes</div>
          <div className="text-xs text-slate-400 mt-1">Target Pace: &lt; 65 min</div>
        </div>
      </div>

      {/* Entitlement & Allergy Verifier */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">
            NFC Wristband Turnstile & Meal-Plan Entitlement Verifier
          </h3>
          <span className="px-2 py-0.5 rounded text-xs font-mono bg-slate-800 text-slate-300 border border-slate-700">
            NFC READER: STANDBY
          </span>
        </div>
        <div className="p-3 bg-slate-900 rounded border border-slate-700 text-xs text-slate-400">
          No active NFC wristband scan — awaiting live guest tap to verify meal-plan entitlement, à-la-carte quota, and allergy flags.
        </div>
      </div>

      {/* Interactive Tables Layout & Status */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700">
        <h3 className="text-sm font-semibold text-slate-200 mb-3">Live Restaurant Floorplan & Turn-Time Pacing</h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Table</th>
              <th className="py-2">Zone</th>
              <th className="py-2">Seats</th>
              <th className="py-2">Status</th>
              <th className="py-2">Guest / Resv</th>
              <th className="py-2">Turn Elapsed</th>
              <th className="py-2">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                No live restaurant floorplan or seating records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={9} screenCode="FNB-10" />
    </div>
  );
};

// 3. FNB-03: Minimarket, Deli & Weighed-Item Retail POS / Mobile Waiter Pad (WORKSPACE)
export const Fnb03RetailAndWaiterPadScreen: FC = () => {
  return (
    <div data-testid="screen-FNB-03" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="FNB-03"
        screenTitle="Minimarket, Deli & Weighed-Item Retail POS / Mobile Waiter Pad"
        departmentNumber={9}
        departmentName="Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets"
        competitorBenchmark="NCR / Ingenico Retail POS / Logo Perakende"
        formFactor="WORKSPACE"
        targetRoles="Minimarket Cashier, Poolside Waiter, Cabana Captain"
        operationalSummary="High-speed EAN-13 barcode & weighed-item label scanner, wristband room-charge, modifier matrix, course hold/fire, poolside cabana NFC reader, fiscal receipt printer."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Weighed Item & Barcode Scanner Panel */}
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-4">
          <h3 className="text-sm font-semibold text-slate-200">EAN-13 Barcode & Scale Weighed Input</h3>
          <div className="space-y-2">
            <label className="text-xs text-slate-400">Barcode Scanner Buffer</label>
            <input
              type="text"
              readOnly
              value=""
              placeholder="Awaiting EAN-13 scan..."
              className="w-full bg-slate-950 border border-slate-700 rounded px-3 py-1.5 font-mono text-sm text-emerald-400"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2 bg-slate-900 rounded border border-slate-700">
              <span className="text-slate-400">Scale Reading:</span>
              <div className="font-mono font-bold text-slate-100 mt-1">0.000 kg (Tare: 0.000)</div>
            </div>
            <div className="p-2 bg-slate-900 rounded border border-slate-700">
              <span className="text-slate-400">Unit Price:</span>
              <div className="font-mono font-bold text-slate-200 mt-1">0.00 TRY/kg</div>
            </div>
          </div>
          <div className="p-2 bg-slate-900 rounded border border-slate-700">
            <div className="text-xs text-slate-400">Item: No item scanned</div>
            <div className="text-lg font-bold text-slate-100 mt-1">0.00 TRY</div>
          </div>
          <button type="button" className="w-full py-2 btn btn-primary font-semibold rounded text-xs text-slate-100" data-action="dept-action-add-scanned-item-to-folio-basket">
            Add Scanned Item to Folio Basket
          </button>
        </div>

        {/* Poolside & Cabana Zone Dispatch */}
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-4">
          <h3 className="text-sm font-semibold text-slate-200">Poolside & Cabana Mobile Order Pad</h3>
          <div className="space-y-1">
            <label className="text-xs text-slate-400">Active Zone & Cabana</label>
            <div className="p-2.5 bg-slate-900 rounded border border-slate-700 font-bold text-slate-300 text-sm">
              No active zone or cabana selected
            </div>
          </div>
          <div className="space-y-2">
            <span className="text-xs text-slate-400">Course & Firing Control</span>
            <div className="flex gap-2">
              <button type="button" className="btn btn-secondary flex-1 py-1.5 bg-amber-800 hover:btn btn-primary text-amber-200 text-xs rounded font-semibold" data-action="dept-action-hold-course-1">
                Hold Course 1
              </button>
              <button type="button" className="btn btn-secondary flex-1 py-1.5 bg-emerald-800 hover:btn btn-primary text-emerald-200 text-xs rounded font-semibold" data-action="dept-action-fire-course-2">
                Fire Course 2
              </button>
            </div>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700 text-xs">
            <span className="font-semibold text-slate-300">Modifier & Allergy Alert</span>
            <div className="text-slate-400 mt-1">No active modifier or allergy alerts in database.</div>
          </div>
        </div>

        {/* Basket & Settlement Panel */}
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-4 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-200 mb-2">Folio Basket & Settlement</h3>
            <div className="space-y-2 text-xs">
              <div className="py-2 text-slate-400 border-b border-slate-700">
                No live items in basket.
              </div>
              <div className="flex justify-between py-1 font-bold text-slate-100 text-sm">
                <span>Total Due</span>
                <span className="font-mono text-emerald-400">0.00 TRY</span>
              </div>
            </div>
          </div>
          <div className="space-y-2">
            <button type="button" className="w-full py-2 btn btn-primary font-semibold rounded text-xs text-slate-100" data-action="dept-action-wristband-nfc-room-charge">
              Wristband NFC Room Charge
            </button>
            <button type="button" className="btn btn-secondary w-full py-2 bg-slate-700 hover:bg-slate-600 font-semibold rounded text-xs text-slate-300" data-action="dept-action-print-kc-fiscal-slip">
              Print ÖKC Fiscal Slip
            </button>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={9} screenCode="FNB-03" />
    </div>
  );
};

// 4. FNB-06: Bar Stock, Open-Bottle & Pour Variance Console & GMP-3 ÖKC Settlement (WORKSPACE)
export const Fnb06BarPourAndSettlementScreen: FC = () => {
  return (
    <div data-testid="screen-FNB-06" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="FNB-06"
        screenTitle="Bar Stock, Open-Bottle & Pour Variance Console & GMP-3 ÖKC Settlement"
        departmentNumber={9}
        departmentName="Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets"
        competitorBenchmark="Sculpture Hospitality / ElektraWeb *Bar Kontrol*"
        formFactor="WORKSPACE"
        targetRoles="Bar Mgr, Head Bartender, Cost Controller"
        operationalSummary="Shift-handover bottle count / weight audit, open-bottle & by-the-glass wine tracker, draft meter log, and bar pour-variance scorecard (comparing actual usage against POS sold recipes)."
      />

      <div className="p-4 bg-slate-800 rounded border border-slate-700 mb-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">
            Shift-Handover Bar Pour-Variance & Draft Meter Scorecard
          </h3>
          <span className="text-xs px-2 py-0.5 rounded bg-slate-900 text-slate-300 font-mono">
            TAPDK Banderole Audit: Awaiting Shift Count
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Draft Beer Flow Meter</span>
            <div className="font-mono font-bold text-slate-100 mt-0.5">0.0 L Poured / 0.0 L Sold</div>
            <div className="text-slate-400 mt-0.5">No live flow-meter telemetry</div>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Open-Bottle Liquor Scale</span>
            <div className="font-mono font-bold text-slate-100 mt-0.5">0 Bottles Weighed</div>
            <div className="text-slate-400 mt-0.5">Awaiting shift handover audit</div>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">By-The-Glass Wine Coravin</span>
            <div className="font-mono font-bold text-slate-100 mt-0.5">0 Glasses Poured</div>
            <div className="text-slate-400 mt-0.5">No live pour records in database</div>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">GMP-3 ÖKC Terminal Sync</span>
            <div className="font-mono font-bold text-emerald-400 mt-0.5">FISCAL READY</div>
            <div className="text-slate-400 mt-0.5">Offline Escrow Limit: 0.00 TRY</div>
          </div>
        </div>
      </div>

      <TouchPosTerminalScreen
        terminalId="POS-TERM-BAR-02"
        activeTable="No Active Bar Table"
        coverCount={0}
        splitMode="ITEM"
        gmp3FiscalStatus="READY"
        offlineFloorLimitTry="0.00"
      />
      <CanonicalScreenFooter departmentNumber={9} screenCode="FNB-06" />
    </div>
  );
};

// 5. FNB-07: In-Room Dining (Room Service) Delivery & Forest Villa Buggy Console (WORKSPACE)
export const Fnb07RoomServiceDeliveryScreen: FC = () => {
  return (
    <div data-testid="screen-FNB-07" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="FNB-07"
        screenTitle="In-Room Dining (Room Service) Delivery & Forest Villa Buggy Console"
        departmentNumber={9}
        departmentName="Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets"
        competitorBenchmark="HotSOS *Tray Tracker* / Simphony Room Service"
        formFactor="WORKSPACE"
        targetRoles="Room Service Coord, Runner, Buggy Dispatcher"
        operationalSummary="Order prep-to-delivery timer, thermal hot-box tracker, trolley/tray tracking, guest 'Clear My Tray' app notification receiver, forest villa buggy delivery route, floor corridor sweep alert, tray-pickup QR scan."
      />

      {/* Active Deliveries Queue */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3 overflow-x-auto">
        <h3 className="text-sm font-semibold text-slate-200">
          Live In-Room Dining & Buggy Delivery Radar
        </h3>
        <table className="w-full min-w-[760px] text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Order #</th>
              <th className="py-2">Destination</th>
              <th className="py-2">Hot-Box Temp</th>
              <th className="py-2">Elapsed / SLA</th>
              <th className="py-2">Courier / Buggy</th>
              <th className="py-2">Status</th>
              <th className="py-2">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                No live in-room dining or buggy delivery records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Corridor Sweep & "Clear My Tray" Queue */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200">Guest App 'Clear My Tray' Alerts</h3>
            <span className="px-2 py-0.5 rounded text-xs bg-slate-900 text-slate-300 font-bold">0 PENDING SWEEPS</span>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700 text-xs text-slate-400 text-center">
            No pending tray sweep requests in database.
          </div>
        </div>

        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">Tray Retrieval QR Verification</h3>
          <p className="text-xs text-slate-400">
            Scanning the QR code on the thermal tray seals the retrieval timestamp in HotSOS / PMS logs and clears corridor sweep notifications.
          </p>
          <div className="p-3 bg-slate-950 rounded border border-slate-700 font-mono text-xs text-slate-400">
            LAST SCANNED: No tray QR scans recorded today.
          </div>
          <button type="button" className="w-full py-2 btn btn-primary rounded text-xs font-semibold text-slate-100" data-action="dept-action-open-optical-scanner-camera">
            Open Optical Scanner Camera
          </button>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={9} screenCode="FNB-07" />
    </div>
  );
};

// 6. FNB-09: Kapalı Sokaklar Commercial Arcade & Concessionaire Lease Studio (WORKSPACE)
export const Fnb09ArcadeConcessionLeasingScreen: FC = () => {
  return (
    <div data-testid="screen-FNB-09" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="FNB-09"
        screenTitle="Kapalı Sokaklar Commercial Arcade & Concessionaire Lease Studio"
        departmentNumber={9}
        departmentName="Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets"
        competitorBenchmark="HotSOS *Tray Tracker* / Standalone Lease Software"
        formFactor="WORKSPACE"
        targetRoles="Room Service Coord, Retail Lease Mgr, Concessionaire Coordinator"
        operationalSummary="Order prep-to-delivery timer, trolley/tray tracking, commercial arcade tenant turnover rents, sub-meter billing, and guest app notifications."
      />
      <RetailAndConcessionLeasingScreen />
      <CanonicalScreenFooter departmentNumber={9} screenCode="FNB-09" />
    </div>
  );
};

// 7. FNB-11: POS Menu, PLU, Modifier, Happy-Hour & KDS Routing Configurator (WORKSPACE)
export const Fnb11MenuAndFlowMeterScreen: FC = () => {
  return (
    <div data-testid="screen-FNB-11" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="FNB-11"
        screenTitle="POS Menu, PLU, Modifier, Happy-Hour & KDS Routing Configurator"
        departmentNumber={9}
        departmentName="Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets"
        competitorBenchmark="Simphony *EMC* / ElektraWeb *POS Tanımları* / Sculpture Hospitality"
        formFactor="WORKSPACE"
        targetRoles="F&B Dir, Cost Controller, Bar Mgr, Platform Admin"
        operationalSummary="Central setup for outlet menus, PLU pricing tiers (Standard, Happy Hour, AI Included, Owner Discount), TAPDK banderole trace, draft flow-meter telemetry, pour cost %, cooking modifiers, printer/KDS station routing, and tax mappings."
      />

      {/* Outlet & TAPDK Registry */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">Active Outlet Profile</h3>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <div className="font-bold text-slate-300 text-sm">No active outlet selected</div>
            <div className="text-xs text-slate-400 mt-0.5">Select an outlet from live configuration</div>
          </div>
          <div className="text-xs space-y-1 text-slate-300">
            <div>Tax Mapping: Food 10% | Alcohol 20% | Tobacco 20%</div>
            <div>Currency: TRY (Primary) / EUR (Display)</div>
          </div>
        </div>

        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">TAPDK Banderole Registry</h3>
          <div className="p-3 bg-slate-900 rounded border border-slate-700 text-xs text-slate-400">
            No live TAPDK banderole records in database.
          </div>
        </div>

        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">Draft Flow-Meter Telemetry</h3>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <div className="text-xs text-slate-400">No active keg sensor</div>
            <div className="font-mono font-bold text-slate-100 text-base mt-1">0.0 L Poured / 0.0 L Sold</div>
            <div className="text-xs text-slate-400 mt-1">Pour Cost: 0.0%</div>
          </div>
        </div>
      </div>

      {/* PLU Pricing Tiers & Routing Grid */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700">
        <h3 className="text-sm font-semibold text-slate-200 mb-3">PLU Pricing Tiers & KDS Station Routing</h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">PLU Name</th>
              <th className="py-2">Category</th>
              <th className="py-2">Standard</th>
              <th className="py-2">Happy Hour</th>
              <th className="py-2">AI Package</th>
              <th className="py-2">Devremülk (15%)</th>
              <th className="py-2">Station Routing</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                No live PLU menu or pricing tier records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={9} screenCode="FNB-11" />
    </div>
  );
};

// 8. FNB-12: Outlet End-of-Day (Z-Report), Void/Comp & Internal Consumption Console (DRAWER)
export const Fnb12ZReportChargebackDrawer: FC = () => {
  return (
    <div data-testid="screen-FNB-12" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700">
      <CanonicalScreenHeader
        screenCode="FNB-12"
        screenTitle="Outlet End-of-Day (Z-Report), Void/Comp & Internal Consumption Console"
        departmentNumber={9}
        departmentName="Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets"
        competitorBenchmark="Simphony / Adisyo *Gün Sonu & İç Tüketim*"
        formFactor="DRAWER"
        targetRoles="Outlet Mgr, Income Auditor, F&B Dir"
        operationalSummary="Reconciles daily outlet sales by payment method, meal-plan allowance, waiter, PLU category, Internal Departmental Consumption / Officer Checks (İç Tüketim / Müdüriyet İkram & OPC Sales Tour Gift chargebacks) (740 / 760 GL cost-center routing), and pre/post-fire voids."
      />

      {/* Daily Settlement Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 font-semibold uppercase">Total Gross Outlet Sales</div>
          <div className="text-xl font-bold text-slate-100 mt-1">0.00 TRY</div>
          <div className="text-[11px] text-slate-400 mt-0.5">0 Transactions</div>
        </div>
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 font-semibold uppercase">Package Allowance Drawdown</div>
          <div className="text-xl font-bold text-slate-100 mt-1">0.00 TRY</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Meal-Plan AI/HB Billed</div>
        </div>
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 font-semibold uppercase">EFT-POS & Cash</div>
          <div className="text-xl font-bold text-slate-100 mt-1">0.00 TRY</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Cards: 0.00 | Cash: 0.00</div>
        </div>
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 font-semibold uppercase">Internal Dept Chargeback</div>
          <div className="text-xl font-bold text-slate-100 mt-1">0.00 TRY</div>
          <div className="text-[11px] text-slate-400 mt-0.5">GL 740 / 760 / 770 routed</div>
        </div>
      </div>

      {/* Internal Consumption & OPC Chargeback Routing Table */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">
          Internal Consumption (İç Tüketim) & İkram GL Cost-Center Allocation
        </h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Category</th>
              <th className="py-2">Beneficiary / Order Ref</th>
              <th className="py-2">GL Cost Center</th>
              <th className="py-2">Billed Amount</th>
              <th className="py-2">Approver</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={6} className="py-4 text-center text-slate-400">
                No live internal consumption or chargeback records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Pre/Post Fire Voids Audit */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700">
        <h3 className="text-sm font-semibold text-slate-200 mb-2">Manager Voids & Spoilage Write-Offs</h3>
        <div className="p-3 bg-slate-900 rounded border border-slate-700 text-xs text-slate-400 text-center">
          No live void or spoilage write-off records in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={9} screenCode="FNB-12" />
    </div>
  );
};

// 9. FNB-13: All-Inclusive (AI) & Buffet Cost-Per-Guest Consumption Monitor / Mini-Market (WORKSPACE)
export const Fnb13CostPerGuestAndMarketScreen: FC = () => {
  return (
    <div data-testid="screen-FNB-13" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="FNB-13"
        screenTitle="All-Inclusive (AI) & Buffet Cost-Per-Guest Consumption Monitor"
        departmentNumber={9}
        departmentName="Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets"
        competitorBenchmark="Manual cost controller spreadsheets / NCR Retail POS"
        formFactor="WORKSPACE"
        targetRoles="F&B Dir, Cost Controller, Exec Chef, Retail Cashier"
        operationalSummary="Combines buffet/bar zero-priced consumption, kitchen pan issues (FNB-05), and dining headcount to calculate daily food & beverage cost per occupied guest/nationality segment, EAN-13 scanner, Devremülk owner discount."
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Daily Actual Cost / Cover</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">No live cost telemetry in database</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Total F&B Cost Today</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">Food: 0.00 | Beverage: 0.00</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Dining Headcount</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Occupied Guests</div>
          <div className="text-xs text-slate-400 mt-1">Main Buffet: 0 | A-la-Carte: 0</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Buffet GN 1/1 Pans Issued</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Full Pans</div>
          <div className="text-xs text-slate-400 mt-1">Waste Loss: 0.0%</div>
        </div>
      </div>

      {/* Market Segment Cost Matrix */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">
          Daily Cost-Per-Guest Analysis by Guest Nationality & Market Segment
        </h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Market Segment</th>
              <th className="py-2">Guests</th>
              <th className="py-2">Buffet Food Cost</th>
              <th className="py-2">Bar Beverage Cost</th>
              <th className="py-2">Total Cost / Guest</th>
              <th className="py-2">Budget Target</th>
              <th className="py-2">Variance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                No live market segment cost-per-guest records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Campus Mini-Market Local Organic Produce Checkout */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">
            Campus Mini-Market: Local Organic Produce & Souvenir POS
          </h3>
          <span className="px-2 py-0.5 rounded text-xs bg-slate-900 text-slate-100 font-bold">
            Devremülk (Timeshare) 15% Owner Discount Policy
          </span>
        </div>
        <div className="p-3 bg-slate-900 rounded border border-slate-700 text-xs text-slate-400 text-center">
          No live mini-market SKU records in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={9} screenCode="FNB-13" />
    </div>
  );
};

// ============================================================================
// DEPARTMENT 10: Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding
// 7 Screens: FNB-02, WMS-10, FNB-05, WMS-05, WMS-06, WMS-07, FNB-14
// ============================================================================

// 10. FNB-02: Multi-Station Kitchen Display (KDS) & Pass Expo (WORKSPACE)
export const Fnb02KitchenDisplayScreen: FC = () => {
  return (
    <div data-testid="screen-FNB-02" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="FNB-02"
        screenTitle="Multi-Station Kitchen Display (KDS) & Pass Expo"
        departmentNumber={10}
        departmentName="Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding"
        competitorBenchmark="Oracle *Simphony KDS* / Toast *KDS*"
        formFactor="WORKSPACE"
        targetRoles="Outlet Sous Chef, Line Cook, Expo, Pastry Chef"
        operationalSummary="Station prep cards (Grill, Fish, Cold, Pastry, Expo), course hold/fire timers, recipe photo pop-up, and flashing red ALLERGY CLEAN-STATION protocol tickets."
      />
      <CoursePacedKdsScreen
        stationCode="KDS-EXPO-PASS"
        turnstileHeadcount={0}
      />
      <CanonicalScreenFooter departmentNumber={10} screenCode="FNB-02" />
    </div>
  );
};

// 11. WMS-10: Forecast-Driven Kitchen Production & Daily Prep-List Planner (WORKSPACE)
export const Wms10KitchenPrepPlannerScreen: FC = () => {
  return (
    <div data-testid="screen-WMS-10" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="WMS-10"
        screenTitle="Forecast-Driven Kitchen Production & Daily Prep-List Planner"
        departmentNumber={10}
        departmentName="Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding"
        competitorBenchmark="CrunchTime / Apicbase *Production*"
        formFactor="WORKSPACE"
        targetRoles="Exec Chef, Exec Sous Chef, Commissary Chef, Cost Controller"
        operationalSummary="Translates tomorrow's PMS occupancy, meal-plan mix (BB/HB/AI), and confirmed Banquet BEO covers into station-by-station prep quantities and warehouse pull requisitions. Standard vs Actual portion cost, 14-allergen matrix."
      />

      {/* Demand Forecast Inputs */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Tomorrow Breakfast</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Covers</div>
          <div className="text-xs text-slate-400 mt-1">No live forecast in database</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Tomorrow Lunch</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Covers</div>
          <div className="text-xs text-slate-400 mt-1">No live forecast in database</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Tomorrow Dinner</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Covers</div>
          <div className="text-xs text-slate-400 mt-1">No live forecast in database</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Banquet / BEO Covers</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Covers</div>
          <div className="text-xs text-slate-400 mt-1">No live BEO events in database</div>
        </div>
      </div>

      {/* Station Pull Requisitions */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">
            Automated Warehouse Pull Requisitions by Kitchen Station
          </h3>
          <button type="button" className="px-3 py-1 btn btn-primary rounded text-xs font-semibold text-slate-100" data-action="dept-action-dispatch-pull-requisitions-to-main-warehouse">
            Dispatch Pull Requisitions to Main Warehouse
          </button>
        </div>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Station</th>
              <th className="py-2">Item Description</th>
              <th className="py-2">Forecast Usage</th>
              <th className="py-2">Standard Yield %</th>
              <th className="py-2">Requisition Batch</th>
              <th className="py-2">Std Portion Cost</th>
              <th className="py-2">Allergens Flag</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                No live kitchen pull requisition records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={10} screenCode="WMS-10" />
    </div>
  );
};

// 12. FNB-05: Buffet Replenishment, Pan Counter & Severe Allergy Clean-Station Console (WORKSPACE)
export const Fnb05BuffetAllergyMonitorScreen: FC = () => {
  return (
    <div data-testid="screen-FNB-05" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="FNB-05"
        screenTitle="Buffet Replenishment, Pan Counter & Severe Allergy Clean-Station Console"
        departmentNumber={10}
        departmentName="Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding"
        competitorBenchmark="Manual kitchen runners / CrunchTime"
        formFactor="WORKSPACE"
        targetRoles="Buffet Chef, Buffet Runner, Allergen Station Lead"
        operationalSummary="Live restaurant headcount (from FNB-10 entrance checks), arrival wave forecast, 1-tap GN 1/1 pan refill requests, post-service buffet waste/leftover log, anaphylaxis purple-ticket isolation protocol, sous-chef allergy station sign-off."
      />

      {/* Severe Allergy Clean-Station Anaphylaxis Ticket */}
      <div className="p-4 bg-slate-900 rounded border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-slate-700 animate-pulse" />
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wide">
              Anaphylaxis Purple-Ticket Isolation Console
            </h3>
          </div>
          <span className="px-2.5 py-1 rounded text-xs font-mono font-bold bg-slate-900 text-slate-300 border border-slate-700">
            STANDBY
          </span>
        </div>
        <div className="p-4 bg-slate-950 rounded border border-slate-800 text-xs text-center text-slate-400">
          No active severe allergy isolation tickets in database.
        </div>
      </div>

      {/* Buffet Pan Counter & 1-Tap Refills */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">
            Live Open-Buffet Chafing Dish Pan Telemetry (GN 1/1)
          </h3>
          <span className="text-xs text-slate-400 font-mono">Awaiting live GN load-cell telemetry</span>
        </div>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
          No live open-buffet pan readings in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={10} screenCode="FNB-05" />
    </div>
  );
};

// 13. WMS-05: Nested Recipe BOM, Allergen Matrix & Central Production Studio (WORKSPACE)
export const Wms05RecipeBomMenuEngScreen: FC = () => {
  return (
    <div data-testid="screen-WMS-05" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="WMS-05"
        screenTitle="Nested Recipe BOM, Allergen Matrix & Central Production Studio"
        departmentNumber={10}
        departmentName="Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding"
        competitorBenchmark="Materials Control *Recipe* / ElektraWeb *Reçete*"
        formFactor="WORKSPACE"
        targetRoles="Exec Chef, Cost Controller, Dietitian, Production Chef"
        operationalSummary="Multi-level recipe tree (Sub-recipes -> Finished dishes), yield loss %, 14-allergen matrix, central kitchen production batch orders, outlet internal transfer requisitions, BCG Menu Engineering matrix."
      />

      {/* Multi-Level Recipe BOM Explorer */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">
            Multi-Tier Recipe BOM Explorer &amp; BCG Menu Engineering Matrix
          </h3>
          <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-900 text-slate-300">
            Awaiting live recipe BOM sync
          </span>
        </div>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
          No live multi-level recipes or central kitchen production batches in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={10} screenCode="WMS-05" />
    </div>
  );
};

// 14. WMS-06: Butchery Carcass Yield & Sub-Cut Cost Allocation Console (WORKSPACE)
export const Wms06ButcheryYieldCostingScreen: FC = () => {
  return (
    <div data-testid="screen-WMS-06" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="WMS-06"
        screenTitle="Butchery Carcass Yield & Sub-Cut Cost Allocation Console"
        departmentNumber={10}
        departmentName="Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding"
        competitorBenchmark="Custom ERP spreadsheets / Standalone Butchery ERP"
        formFactor="WORKSPACE"
        targetRoles="Master Butcher, Cost Controller"
        operationalSummary="Carcass/primal lot selector, sub-cut weight entry (scale or manual), relative market-value unit cost allocator, portion barcode label printer, and sub-cut breakdown costing."
      />

      <div className="p-4 bg-slate-800 rounded border border-slate-700 mb-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">
            Live Carcass Fabrication Breakdown
          </h3>
          <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-900 text-slate-300">
            Awaiting live carcass lot weigh-in
          </span>
        </div>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
          No live butchery carcass lots recorded in database.
        </div>
      </div>

      <DepartmentHubScreens />
      <CanonicalScreenFooter departmentNumber={10} screenCode="WMS-06" />
    </div>
  );
};

// 15. WMS-07: Daily Food Safety (HACCP), Cold-Room & 72h Witness Sample Suite (WORKSPACE)
export const Wms07FoodSafetyHaccpScreen: FC = () => {
  return (
    <div data-testid="screen-WMS-07" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="WMS-07"
        screenTitle="Daily Food Safety (HACCP), Cold-Room & 72h Witness Sample Suite"
        departmentNumber={10}
        departmentName="Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding"
        competitorBenchmark="Testo *Saveris* / Winnow / Leanpath / Paper HACCP binders"
        formFactor="WORKSPACE"
        targetRoles="Dietitian / Food Safety Officer, Exec Sous Chef, Sustainability Lead"
        operationalSummary="Daily fridge/freezer temperature checklists, cooking/reheating & frying-oil logs, blast-chiller curves, sanitation schedules, mandatory 72h Şahit Numune QR jar registry, food waste weight log (preparation waste, spoilage, guest plate waste in kg/cover)."
      />

      {/* 72h Witness Sample Registry */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">
            Statutory 72-Hour Witness Sample (Şahit Numune) QR Registry
          </h3>
          <span className="text-xs px-2 py-0.5 rounded bg-slate-900 text-slate-300 font-mono">
            Awaiting live jar scan
          </span>
        </div>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Jar QR</th>
              <th className="py-2">Dish Sampled</th>
              <th className="py-2">Meal Period</th>
              <th className="py-2">Core Sampling Temp</th>
              <th className="py-2">Sampled By</th>
              <th className="py-2">Retention Expiry</th>
              <th className="py-2">Locker Slot</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                No live 72h HACCP witness sample records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Cold-Room HACCP Telemetry & Sustainability Waste Log */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">HACCP Cold-Room IoT Telemetry</h3>
          <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
            No live cold-room sensor readings in database.
          </div>
        </div>

        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">Daily Food Waste Weight & Sustainability KPI</h3>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="p-2 bg-slate-900 rounded border border-slate-700">
              <span className="text-slate-400">Prep Waste:</span>
              <div className="font-mono font-bold text-slate-200 mt-1">0.0 kg</div>
            </div>
            <div className="p-2 bg-slate-900 rounded border border-slate-700">
              <span className="text-slate-400">Buffet Residual:</span>
              <div className="font-mono font-bold text-slate-200 mt-1">0.0 kg</div>
            </div>
            <div className="p-2 bg-slate-900 rounded border border-slate-700">
              <span className="text-slate-400">Plate Scrapings:</span>
              <div className="font-mono font-bold text-slate-200 mt-1">0.0 kg</div>
            </div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={10} screenCode="WMS-07" />
    </div>
  );
};

// 16. FNB-14: Stewarding Operating-Equipment (OE) Par, Breakage & Chemical Log (WORKSPACE)
export const Fnb14StewardingOeAndRinseScreen: FC = () => {
  return (
    <div data-testid="screen-FNB-14" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="FNB-14"
        screenTitle="Stewarding Operating-Equipment (OE) Par, Breakage & Chemical Log"
        departmentNumber={10}
        departmentName="Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding"
        competitorBenchmark="Materials Control *OE* / Ecolab Dishwasher telemetry / Paper logs"
        formFactor="WORKSPACE"
        targetRoles="Chief Steward, Food Safety Officer, Cost Controller"
        operationalSummary="Tracks porcelain, glassware, silverware, and chafing-dish par counts across outlets, logs shift breakage/loss, and records dishwasher temperature & chemical dosing checks (82°C sanitization check)."
      />

      {/* Commercial Dishwasher 82°C Sanitization Telemetry */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">
            Commercial Flight Dishwasher 82°C Thermal Sanitization Gate
          </h3>
          <span className="px-2.5 py-0.5 rounded text-xs font-mono font-bold bg-slate-800 text-slate-300 border border-slate-700">
            AWAITING SENSOR TELEMETRY
          </span>
        </div>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
          No live dishwasher temperature or chemical dosing readings in database.
        </div>
      </div>

      {/* OE Inventory Par & Shift Breakage Table */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">
          Operating Equipment (OE) Shift Breakage & Outlet Par Ledger
        </h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Equipment Category</th>
              <th className="py-2">Item Name</th>
              <th className="py-2">Circulation Par</th>
              <th className="py-2">On-Hand Clean</th>
              <th className="py-2">Broken Today</th>
              <th className="py-2">Unit Replacement</th>
              <th className="py-2">Breakage Cost Center</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                No live operating equipment par or breakage records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={10} screenCode="FNB-14" />
    </div>
  );
};

// ============================================================================
// DEPARTMENT 11: Wellness, Thermal Spa, Hammam & Private Family Bath Suites
// 11 Screens: SPA-01, SPA-05, SPA-06, SPA-07, SPA-08, SPA-09, SPA-10, SPA-11, SPA-12, SPA-13, GX-04
// ============================================================================

// 17. SPA-01: 4D Multi-Venue Spa & Treatment Scheduling Gantt (WORKSPACE — Atelier v2 Showcase)
const SPA_GANTT_HOURS = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00'] as const;

function parseSpaTimeMinutes(val: unknown): number | null {
  if (!val) return null;
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? null : val.getHours() * 60 + val.getMinutes();
  }
  const s = String(val).trim();
  const hmMatch = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (hmMatch) {
    return parseInt(hmMatch[1]!, 10) * 60 + parseInt(hmMatch[2]!, 10);
  }
  const parsed = new Date(s);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.getHours() * 60 + parsed.getMinutes();
}

function formatMinutesHm(totalMins: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMins)));
  const hh = String(Math.floor(clamped / 60)).padStart(2, '0');
  const mm = String(clamped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export const Spa01ThermalGanttScreen: FC<{ liveState?: PortalLiveStateViewModel | undefined }> = (props) => {
  const effectiveState = props.liveState ?? activeDept09To12LiveState;
  const effectiveStateRec = (effectiveState && typeof effectiveState === 'object'
    ? (effectiveState as Record<string, unknown>)
    : {}) as Record<string, unknown>;
  const pgTables = (effectiveStateRec['pgTables'] && typeof effectiveStateRec['pgTables'] === 'object'
    ? (effectiveStateRec['pgTables'] as Record<string, readonly Record<string, unknown>[]>)
    : {}) as Record<string, readonly Record<string, unknown>[]>;

  // Merge live bookings from PostgreSQL `spa_appointment_booking` + any direct liveState collection (deduped)
  const pgBookingRows = extractDept09To12Collection<Record<string, unknown>>(pgTables['spa_appointment_booking']);
  const directAppointments = extractDept09To12Collection<Dept09To12LiveSpaAppointmentRecord>(
    effectiveState?.spaAppointments ?? effectiveState?.liveSpaAppointments,
  );
  const allRawBookings: Array<Record<string, unknown>> = [];
  const seenBookingIds = new Set<string>();
  for (const row of [...pgBookingRows, ...directAppointments]) {
    const id = String(row['spa_booking_id'] ?? row['bookingId'] ?? row['appointmentId'] ?? row['id'] ?? row['_key'] ?? '');
    if (id && seenBookingIds.has(id)) continue;
    if (id) seenBookingIds.add(id);
    allRawBookings.push(row);
  }
  const activeBookings = allRawBookings.filter((b) => {
    const st = String(b['booking_status'] ?? b['status'] ?? 'BOOKED').toUpperCase();
    return st !== 'CANCELLED' && st !== 'NO_SHOW';
  });

  // Lookup maps from live PostgreSQL tables (zero hardcoded names)
  const pgCabins = extractDept09To12Collection<Record<string, unknown>>(pgTables['spa_cabin_resource']);
  const pgServices = extractDept09To12Collection<Record<string, unknown>>(pgTables['spa_service_menu_item']);
  const pgProfiles = extractDept09To12Collection<Record<string, unknown>>(
    effectiveStateRec['guestProfiles'] ?? pgTables['golden_profile'],
  );
  const pgStaff = extractDept09To12Collection<Record<string, unknown>>(
    effectiveStateRec['staffUsers'] ?? pgTables['iam_staff_user'],
  );
  const pgWaterLogs = extractDept09To12Collection<Record<string, unknown>>(pgTables['pool_thermal_water_quality_log']);
  const pgEngLogs = extractDept09To12Collection<Record<string, unknown>>(pgTables['engineering_legionella_and_energy_log']);
  const pgProfitCenters = extractDept09To12Collection<Record<string, unknown>>(pgTables['profit_center_facility']);
  const topologyUnits = (
    effectiveStateRec['facilityTopology'] &&
    typeof effectiveStateRec['facilityTopology'] === 'object' &&
    Array.isArray((effectiveStateRec['facilityTopology'] as Record<string, unknown>)['units'])
      ? ((effectiveStateRec['facilityTopology'] as Record<string, unknown>)['units'] as readonly Record<string, unknown>[])
      : []
  );

  const serviceNameById = new Map<string, { name: string; duration: number }>();
  for (const svc of pgServices) {
    const sid = String(svc['service_id'] ?? '');
    if (sid) {
      serviceNameById.set(sid, {
        name: String(svc['service_name_tr'] ?? svc['service_code'] ?? 'Thermal Session'),
        duration: Number(svc['duration_minutes'] ?? 60) || 60,
      });
    }
  }

  const profileNameById = new Map<string, string>();
  for (const prof of pgProfiles) {
    const pid = String(prof['profile_id'] ?? '');
    const full = `${String(prof['first_name'] ?? '').trim()} ${String(prof['last_name'] ?? '').trim()}`.trim();
    if (pid && full) profileNameById.set(pid, full);
  }

  const staffNameById = new Map<string, string>();
  for (const stf of pgStaff) {
    const uid = String(stf['user_id'] ?? '');
    const name = String(stf['full_name'] ?? stf['username'] ?? '').trim();
    if (uid && name) staffNameById.set(uid, name);
  }

  interface SpaCabinLane {
    readonly key: string;
    readonly cabinCode: string;
    readonly subtitle: string;
    readonly stateLabel: string;
    readonly bookings: Array<{
      readonly bookingId: string;
      readonly guestOrRef: string;
      readonly treatmentLabel: string;
      readonly therapistLabel: string;
      readonly durationMin: number;
      readonly timeRangeLabel: string;
      readonly status: string;
      readonly leftPct: number;
      readonly widthPct: number;
      readonly bufferLeftPct: number;
      readonly bufferWidthPct: number;
    }>;
  }

  const cabinMap = new Map<string, { cabinCode: string; subtitle: string; stateLabel: string }>();
  for (const c of pgCabins) {
    const id = String(c['cabin_id'] ?? c['cabin_code'] ?? '');
    const code = String(c['cabin_code'] ?? formatDisplayRef(id));
    if (!id) continue;
    const isFamily = Boolean(c['is_private_family_bath']);
    cabinMap.set(id, {
      cabinCode: code,
      subtitle: isFamily ? 'Private Family Bath (Aile Banyosu)' : 'Thermal Treatment Cabin',
      stateLabel: String(c['aile_banyosu_state'] ?? 'READY'),
    });
  }
  for (const u of topologyUnits) {
    const cat = String(u['category_code'] ?? '');
    const blk = String(u['block_code'] ?? '');
    const uNum = String(u['unit_number'] ?? '');
    if (/SPA|THERM|BATH|BANYO|CABIN|HAMMAM/i.test(`${cat} ${blk} ${uNum}`)) {
      const id = String(u['unit_id'] ?? uNum);
      if (id && !cabinMap.has(id)) {
        cabinMap.set(id, {
          cabinCode: uNum || formatDisplayRef(id),
          subtitle: `${blk || 'Thermal Wing'} · ${cat || 'Venue'}`,
          stateLabel: String(u['hk_condition_status'] ?? 'READY'),
        });
      }
    }
  }
  for (const pc of pgProfitCenters) {
    if (Number(pc['department_no'] ?? 0) === 11) {
      const id = String(pc['profit_center_id'] ?? pc['facility_code'] ?? '');
      const code = String(pc['facility_name_tr'] ?? pc['facility_code'] ?? '');
      if (id && code && !cabinMap.has(id)) {
        cabinMap.set(id, {
          cabinCode: String(pc['facility_code'] ?? code),
          subtitle: code,
          stateLabel: pc['is_active'] === false ? 'INACTIVE' : 'READY',
        });
      }
    }
  }

  const WINDOW_START_MIN = 9 * 60;  // 09:00
  const WINDOW_END_MIN = 22 * 60;   // 22:00
  const WINDOW_SPAN_MIN = WINDOW_END_MIN - WINDOW_START_MIN; // 780 mins (13 hours)
  const SANITIZATION_BUFFER_MIN = 25;

  const laneBookingsMap = new Map<string, SpaCabinLane['bookings']>();
  for (let idx = 0; idx < activeBookings.length; idx += 1) {
    const b = activeBookings[idx]!;
    const bookingId = String(b['spa_booking_id'] ?? b['bookingId'] ?? b['appointmentId'] ?? b['id'] ?? `SPA-${idx + 1}`);
    const rawCabinId = String(b['cabin_id'] ?? b['cabinId'] ?? b['facilityCode'] ?? `CABIN-${idx + 1}`);
    if (!cabinMap.has(rawCabinId)) {
      cabinMap.set(rawCabinId, {
        cabinCode: String(b['cabinCode'] ?? b['cabin_code'] ?? formatDisplayRef(rawCabinId)),
        subtitle: b['requires_thermal_refill'] ? 'Private Thermal Suite' : 'Treatment Cabin',
        stateLabel: String(b['turnaroundState'] ?? b['bathSuiteTransition'] ?? 'ACTIVE'),
      });
    }

    const svcInfo = b['service_id'] ? serviceNameById.get(String(b['service_id'])) : undefined;
    const rawStartMin = parseSpaTimeMinutes(b['appointment_start_ts'] ?? b['startAt'] ?? b['startTime']);
    const rawEndMin = parseSpaTimeMinutes(b['appointment_end_ts'] ?? b['endAt'] ?? b['endTime']);
    const durationMin =
      Number(b['service_duration_minutes'] ?? b['durationMinutes'] ?? 0) ||
      (rawStartMin !== null && rawEndMin !== null && rawEndMin > rawStartMin
        ? rawEndMin - rawStartMin
        : svcInfo?.duration ?? 60);
    const startMin = rawStartMin ?? WINDOW_START_MIN + (idx % 6) * 90;
    const endMin = startMin + durationMin;

    const clampedStart = Math.max(WINDOW_START_MIN, Math.min(WINDOW_END_MIN - 15, startMin));
    const clampedEnd = Math.max(clampedStart + 15, Math.min(WINDOW_END_MIN, endMin));
    const leftPct = ((clampedStart - WINDOW_START_MIN) / WINDOW_SPAN_MIN) * 100;
    const widthPct = ((clampedEnd - clampedStart) / WINDOW_SPAN_MIN) * 100;
    const bufEnd = Math.min(WINDOW_END_MIN, clampedEnd + SANITIZATION_BUFFER_MIN);
    const bufferLeftPct = ((clampedEnd - WINDOW_START_MIN) / WINDOW_SPAN_MIN) * 100;
    const bufferWidthPct = Math.max(0, ((bufEnd - clampedEnd) / WINDOW_SPAN_MIN) * 100);

    const guestProfileId = String(b['guest_profile_id'] ?? '');
    const guestOrRef =
      String(b['guestName'] ?? '').trim() ||
      (guestProfileId ? profileNameById.get(guestProfileId) : '') ||
      formatDisplayRef(bookingId);
    const treatmentLabel =
      String(b['treatmentName'] ?? b['serviceName'] ?? '').trim() ||
      svcInfo?.name ||
      (b['requires_thermal_refill'] ? 'Thermal Bath Suite' : 'Spa Treatment');
    const therapistId = String(b['therapist_user_id'] ?? b['therapistId'] ?? '');
    const therapistLabel =
      String(b['therapistName'] ?? '').trim() ||
      (therapistId ? staffNameById.get(therapistId) : '') ||
      'Assigned Therapist';
    const timeRangeLabel = `${formatMinutesHm(startMin)}–${formatMinutesHm(endMin)}`;

    const list = laneBookingsMap.get(rawCabinId) ?? [];
    list.push({
      bookingId,
      guestOrRef,
      treatmentLabel,
      therapistLabel,
      durationMin,
      timeRangeLabel,
      status: String(b['booking_status'] ?? b['status'] ?? 'BOOKED').toUpperCase(),
      leftPct,
      widthPct,
      bufferLeftPct,
      bufferWidthPct,
    });
    laneBookingsMap.set(rawCabinId, list);
  }

  const cabinLanes: SpaCabinLane[] = Array.from(cabinMap.entries()).map(([key, meta]) => ({
    key,
    cabinCode: meta.cabinCode,
    subtitle: meta.subtitle,
    stateLabel: meta.stateLabel,
    bookings: (laneBookingsMap.get(key) ?? []).sort((a, b) => a.leftPct - b.leftPct),
  }));

  const cleaningCount =
    activeBookings.filter((a) => {
      const st = String(a['turnaroundState'] ?? a['bathSuiteTransition'] ?? a['booking_status'] ?? a['status'] ?? '').toUpperCase();
      return st.includes('DRAIN') || st.includes('CLEAN') || st.includes('SANIT') || Boolean(a['requires_thermal_refill']);
    }).length ||
    pgCabins.filter((c) => {
      const st = String(c['aile_banyosu_state'] ?? '').toUpperCase();
      return st === 'DRAINING' || st === 'SANITIZING' || st === 'REFILLING';
    }).length;

  const latestWaterTemp = pgWaterLogs[0]?.['water_temp_celsius'] ?? pgEngLogs[0]?.['return_loop_temp_c'] ?? pgEngLogs[0]?.['boiler_or_source_temp_c'];
  const springTempDisplay = latestWaterTemp !== undefined && latestWaterTemp !== null && String(latestWaterTemp).trim() !== ''
    ? `${String(latestWaterTemp)}°C`
    : '—';

  return (
    <div data-testid="screen-SPA-01" className="dept-screen-wrapper v2-canvas v2-theme-thermal">
      {/* Canonical Single-Header Strip */}
      <header className="neon-page-header">
        <div className="neon-page-main">
          <div className="neon-page-title-row">
            <span className="neon-page-code ref-code">SPA-01</span>
            <h1 className="neon-page-title">Thermal Spa &amp; Aile Banyosu</h1>
            <span className="atelier-pill atelier-pill--ready">
              <span aria-hidden="true">●</span> Conflict Guard Active
            </span>
            <span className="atelier-pill atelier-pill--warm">
              25m Sanitization &amp; Refill Buffer
            </span>
          </div>
          <p className="neon-page-subtitle">
            Private thermal baths, treatment cabins, and therapist schedules with automated 25-minute drain &amp; refill buffers.
          </p>
        </div>

        <div className="neon-page-actions v2-action-bar">
          <button
            type="button"
            data-action="complete-25m-turnaround"
            data-screen-code="SPA-01"
            data-cabin-code={cabinLanes[0]?.cabinCode ?? 'CABIN-01'}
            className="v2-btn neon-row-btn"
          >
            Complete 25m Turnaround
          </button>
          <button
            type="button"
            data-action="book-5d-spa-slot"
            data-screen-code="SPA-01"
            data-cabin-code={cabinLanes[0]?.cabinCode ?? 'CABIN-01'}
            className="v2-btn neon-btn-primary"
          >
            + Book Thermal Slot
          </button>
        </div>
      </header>

      {/* Thermal Atelier 4-Tile KPI Strip */}
      <section className="v2-kpi-grid" aria-label="Thermal Spa Live Metrics">
        <div className="v2-kpi-card">
          <span className="v2-kpi-label">Scheduled Sessions</span>
          <span className="v2-kpi-value tabular-nums">{activeBookings.length}</span>
          <span className="v2-kpi-meta">{cabinLanes.length} configured cabins &amp; thermal venues</span>
        </div>
        <div className="v2-kpi-card">
          <span className="v2-kpi-label">Double-Booking Guard</span>
          <span className="v2-kpi-value">Active</span>
          <span className="v2-kpi-meta">GiST cabin, therapist &amp; bath exclusion</span>
        </div>
        <div className="v2-kpi-card">
          <span className="v2-kpi-label">Sanitization Buffer</span>
          <span className="v2-kpi-value tabular-nums">{cleaningCount}</span>
          <span className="v2-kpi-meta">25m drain · UV · geothermal refill</span>
        </div>
        <div className="v2-kpi-card">
          <span className="v2-kpi-label">Thermal Spring Loop</span>
          <span className="v2-kpi-value tabular-nums">{springTempDisplay}</span>
          <span className="v2-kpi-meta">Live spring sensor feed</span>
        </div>
      </section>

      {/* Hero Visual Cabin × Hour (09:00–22:00) Thermal Spa Gantt Timeline */}
      <section data-testid="spa-01-interactive-gantt" className="v2-panel">
        <div className="v2-panel-head">
          <div>
            <h2 className="v2-panel-title">Cabin &amp; Aile Banyosu Timeline (09:00–22:00)</h2>
            <p className="v2-panel-desc">
              Positioned treatments from live spa bookings, immediately followed by a hatched 25-minute sanitization &amp; thermal refill buffer.
            </p>
          </div>
          <div className="v2-eyebrow-row">
            <span className="v2-status-pill v2-status-pill--ok"><span aria-hidden="true">■</span> Booked Session</span>
            <span className="v2-status-pill v2-status-pill--warn"><span aria-hidden="true">▒</span> 25m Sanitize &amp; Refill</span>
            <span className="v2-status-pill"><span aria-hidden="true">+</span> Open 09:00–22:00</span>
          </div>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-label="Thermal Spa Cabin Hourly Gantt Timeline 09:00 to 22:00"
          className="spa-gantt-scroll"
          data-testid="spa-01-hourly-timeline-grid"
        >
          <div className="spa-gantt-grid">
            <div className="spa-gantt-header">
              <div className="spa-gantt-cabin-col">Cabin / Thermal Venue</div>
              <div className="spa-gantt-hours-track">
                {SPA_GANTT_HOURS.map((hr) => (
                  <div key={hr} className="spa-gantt-hour-cell">
                    {hr}
                  </div>
                ))}
              </div>
            </div>

            {cabinLanes.length === 0 ? (
              <div className="spa-gantt-row" data-testid="spa-01-empty-timeline">
                <div className="spa-gantt-cabin-col">
                  <strong style="font-size:12px;color:var(--text-primary);">No Cabins Configured</strong>
                  <span style="font-size:11px;color:var(--text-muted);">09:00–22:00 Grid Ready</span>
                </div>
                <div className="spa-gantt-lane">
                  {SPA_GANTT_HOURS.map((hr) => (
                    <div key={hr} className="spa-gantt-slot-bg" />
                  ))}
                  <div
                    style="position:absolute;inset:8px 14px;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 12px;border:1px dashed var(--border-strong);border-radius:var(--radius-sm);background:var(--bg-subtle);"
                  >
                    <span style="font-size:12px;color:var(--text-secondary);">
                      No thermal spa appointments booked for today across 09:00–22:00.
                    </span>
                    <button
                      type="button"
                      data-action="book-5d-spa-slot"
                      data-screen-code="SPA-01"
                      className="neon-row-btn neon-row-btn--accent"
                    >
                      + Book Thermal Slot
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              cabinLanes.map((lane) => (
                <div key={lane.key} className="spa-gantt-row" data-testid={`gantt-row-${lane.cabinCode}`}>
                  <div className="spa-gantt-cabin-col">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                      <strong className="ref-code" style="font-size:12.5px;color:var(--text-primary);">
                        {lane.cabinCode}
                      </strong>
                      <span className="atelier-pill atelier-pill--neutral" style="font-size:10.5px;">
                        {humanizeEnum(lane.stateLabel)}
                      </span>
                    </div>
                    <span style="font-size:11px;color:var(--text-secondary);">{lane.subtitle}</span>
                  </div>

                  <div className="spa-gantt-lane">
                    {SPA_GANTT_HOURS.map((hr) => (
                      <div key={hr} className="spa-gantt-slot-bg" />
                    ))}

                    {lane.bookings.length === 0 ? (
                      <div
                        style="position:absolute;inset:10px 12px;display:flex;align-items:center;justify-content:space-between;padding:0 10px;border:1px dashed var(--border-hairline);border-radius:var(--radius-sm);"
                      >
                        <span style="font-size:11px;color:var(--text-muted);">
                          Open 09:00–22:00
                        </span>
                        <button
                          type="button"
                          data-action="book-5d-spa-slot"
                          data-screen-code="SPA-01"
                          data-cabin-code={lane.cabinCode}
                          className="neon-row-btn"
                          style="font-size:11px;padding:2px 8px;"
                        >
                          + Book Thermal Slot
                        </button>
                      </div>
                    ) : (
                      lane.bookings.flatMap((bk) => {
                        const isDone = bk.status === 'COMPLETED';
                        const isInTreatment = bk.status === 'IN_TREATMENT' || bk.status === 'CHECKED_IN';
                        const blockModifier = isDone
                          ? 'spa-gantt-appt-block--done'
                          : isInTreatment
                            ? 'spa-gantt-appt-block--warm'
                            : '';
                        const items: VNode[] = [
                          <div
                            key={`${bk.bookingId}-appt`}
                            className={`spa-gantt-appt-block ${blockModifier}`}
                            style={`left:${bk.leftPct.toFixed(2)}%;width:${bk.widthPct.toFixed(2)}%;`}
                            data-testid={`spa-gantt-block-${bk.bookingId}`}
                            title={`${bk.guestOrRef} · ${bk.treatmentLabel} (${bk.durationMin}m · ${bk.timeRangeLabel}) · ${bk.therapistLabel}`}
                          >
                            <span style="overflow:hidden;text-overflow:ellipsis;">
                              {bk.guestOrRef} · {bk.treatmentLabel}
                            </span>
                            <span className="tabular-nums" style="opacity:0.9;font-size:10.5px;flex-shrink:0;">
                              {bk.durationMin}m
                            </span>
                          </div>,
                        ];
                        if (bk.bufferWidthPct > 0) {
                          items.push(
                            <div
                              key={`${bk.bookingId}-buf`}
                              className="spa-gantt-buffer-block atelier-sanitization-hatch"
                              style={`left:${bk.bufferLeftPct.toFixed(2)}%;width:${bk.bufferWidthPct.toFixed(2)}%;`}
                              data-testid={`spa-gantt-buffer-${bk.bookingId}`}
                              title="25-minute Sanitization & Thermal Refill Buffer"
                            >
                              25m
                            </div>,
                          );
                        }
                        return items;
                      })
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Secondary Clinical / Sub-Facility Controls */}
      <details className="v2-disclosure">
        <summary>Advanced Spa Diagnostics &amp; Configuration (SPA-01)</summary>
        <div className="v2-disclosure-body">
          <CanonicalScreenFooter departmentNumber={11} screenCode="SPA-01" />
        </div>
      </details>
    </div>
  );
};

// 18. SPA-05: Private Family Bath Suites (Aile Banyoları) Turnaround Board (WORKSPACE)
export const Spa05FamilyBathTurnaroundScreen: FC = () => {
  return (
    <div data-testid="screen-SPA-05" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="SPA-05"
        screenTitle="Private Family Bath Suites (Aile Banyoları) Turnaround Board"
        departmentNumber={11}
        departmentName="Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları)"
        competitorBenchmark="Manual timers / walkie-talkies"
        formFactor="WORKSPACE"
        targetRoles="Spa Receptionist, Suite Attendant, Spa Sup"
        operationalSummary="Live card grid for private thermal suites with session countdowns, policy-toggled walk-in guest ID / KBS check, drain/clean/refill state progression (Fill -> Occupied -> Drain -> UV/Ozone Sanitize -> Ready), attendant cleaning checklist, and supervisor override."
      />

      {/* Private Thermal Bath Suites Grid */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 text-xs text-center text-slate-400">
        No live private family bath suite turnaround records in database.
      </div>
      <CanonicalScreenFooter departmentNumber={11} screenCode="SPA-05" />
    </div>
  );
};

// 19. SPA-06: Spa Retail Upsell, Home-Care & Therapist Commission Console (WORKSPACE)
export const Spa06RetailTurnstileControllerScreen: FC = () => {
  return (
    <div data-testid="screen-SPA-06" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="SPA-06"
        screenTitle="Spa Retail Upsell, Home-Care & Therapist Commission Console"
        departmentNumber={11}
        departmentName="Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları)"
        competitorBenchmark="Book4Time *POS* / Zenoti"
        formFactor="WORKSPACE"
        targetRoles="Spa Receptionist, Retail Consultant, Spa Dir"
        operationalSummary="Therapist post-session product recommendation queue, barcode retail checkout (depleting Spa WMS Depot), tiered treatment/Couples split commission calculator, and retail bonus ledger (feeds HR-07), RFID locker controller & gender zone interlock."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">
            Therapist Post-Treatment Product Recommendations
          </h3>
          <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
            No live post-treatment retail recommendations in database.
          </div>
        </div>

        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">
            Therapist Tiered Commission Scoreboard (Feeds HR-07)
          </h3>
          <table className="w-full text-left text-xs text-slate-300">
            <thead>
              <tr className="border-b border-slate-700 text-slate-400">
                <th className="py-1.5">Therapist</th>
                <th className="py-1.5">Treatments</th>
                <th className="py-1.5">Retail Upsell</th>
                <th className="py-1.5">Accrued Commission</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/50">
              <tr>
                <td colSpan={4} className="py-4 text-center text-slate-400">
                  No live therapist commission records in database.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={11} screenCode="SPA-06" />
    </div>
  );
};

// 20. SPA-07: Locker, Towel & Bathrobe Custody Console (WORKSPACE)
export const Spa07LockerTowelFatigueRosterScreen: FC = () => {
  return (
    <div data-testid="screen-SPA-07" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="SPA-07"
        screenTitle="Locker, Towel & Bathrobe Custody Console"
        departmentNumber={11}
        departmentName="Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları)"
        competitorBenchmark="Gantner / Polytex Towel Manager / Zenoti"
        formFactor="WORKSPACE"
        targetRoles="Locker/Towel Attendant, Spa Receptionist"
        operationalSummary="Wristband tap locker assignment, towel/bathrobe issue & return counter, RFID linen gate telemetry, policy-toggled unreturned robe notification at hotel checkout, therapist fatigue guard and skill matrix."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-2">
          <div className="text-xs text-slate-400 uppercase font-semibold">Active Locker Allocation</div>
          <div className="text-2xl font-bold text-slate-100">0 / 0</div>
          <div className="text-xs text-slate-400">Awaiting live Gantner / RFID telemetry</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-2">
          <div className="text-xs text-slate-400 uppercase font-semibold">Bathrobes Issued Today</div>
          <div className="text-2xl font-bold text-slate-100">0 Issued</div>
          <div className="text-xs text-slate-400">0 Returned | 0 Active</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-2">
          <div className="text-xs text-slate-400 uppercase font-semibold">Unreturned Robe Checkout Lock</div>
          <div className="text-2xl font-bold text-slate-100">0.00 TRY</div>
          <div className="text-xs text-slate-400">Policy-configured replacement fee</div>
        </div>
      </div>

      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">
          UHF-RFID Linen Gate Telemetry & Wristband Interlock
        </h3>
        <div className="p-3 bg-slate-950 rounded border border-slate-700 font-mono text-xs text-slate-400">
          Awaiting live UHF-RFID gate events.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={11} screenCode="SPA-07" />
    </div>
  );
};

// 21. SPA-08: Pool & Thermal Basin Water Quality (pH / Cl) & Lifeguard Log (DRAWER)
export const Spa08PoolWaterQualityHammamDrawer: FC = () => {
  return (
    <div data-testid="screen-SPA-08" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700">
      <CanonicalScreenHeader
        screenCode="SPA-08"
        screenTitle="Pool & Thermal Basin Water Quality (pH / Cl) & Lifeguard Log"
        departmentNumber={11}
        departmentName="Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları)"
        competitorBenchmark="Paper pool logs / ElektraWeb Hammam"
        formFactor="DRAWER"
        targetRoles="Lifeguard, Pool Operator, Hammam Lead, Spa Sup"
        operationalSummary="Statutory 4-hour manual photometer water test entry form (Temp, Free Cl, pH), optional sensor feed view, Turkish Hammam Kese-Köpük schedule, Navel-Stone (Göbek Taşı) heated slab capacity slots, and lifeguard rotation/incident log."
      />

      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">
            Statutory 4-Hour Photometer Water Quality Verification
          </h3>
          <span className="text-xs px-2 py-0.5 rounded bg-slate-900 text-slate-300 font-mono">
            Awaiting live photometer log
          </span>
        </div>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Basin</th>
              <th className="py-2">Water Temp</th>
              <th className="py-2">Free Chlorine</th>
              <th className="py-2">pH Level</th>
              <th className="py-2">Tested At</th>
              <th className="py-2">Operator Stamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={6} className="py-4 text-center text-slate-400">
                No live water quality photometer readings in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">
          Turkish Hammam Göbek Taşı (Navel-Stone) Heated Slab Capacity
        </h3>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
          No live hammam slab occupancy records in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={11} screenCode="SPA-08" />
    </div>
  );
};

// 22. SPA-09: Multi-Day Wellness & Cure Package Progress Tracker (DRAWER)
export const Spa09WellnessPackageRedemptionDrawer: FC = () => {
  return (
    <div data-testid="screen-SPA-09" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700">
      <CanonicalScreenHeader
        screenCode="SPA-09"
        screenTitle="Multi-Day Wellness & Cure Package Progress Tracker"
        departmentNumber={11}
        departmentName="Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları)"
        competitorBenchmark="TAC *Package Series Tracker* / Mindbody"
        formFactor="DRAWER"
        targetRoles="Spa Receptionist, Guest Relations, Cure Doctor"
        operationalSummary="Lists in-house package guests, tracks completed vs. remaining unbooked sessions (so reception can schedule remaining slots before departure), monitors allowance utilization, multi-visit cure card redemption."
      />

      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">
          In-House Cure Guest Package Burn-Down & Unbooked Slots
        </h3>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
          No live multi-day cure package guests in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={11} screenCode="SPA-09" />
    </div>
  );
};

// 23. SPA-10: Therapist Skill Matrix, Gender-Rule & Fatigue-Point Roster (WORKSPACE)
export const Spa10TherapistMatrixRobeCounterScreen: FC = () => {
  return (
    <div data-testid="screen-SPA-10" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="SPA-10"
        screenTitle="Therapist Skill Matrix, Gender-Rule & Fatigue-Point Roster"
        departmentNumber={11}
        departmentName="Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları)"
        competitorBenchmark="Zenoti / Book4Time *Staff Scheduling*"
        formFactor="WORKSPACE"
        targetRoles="Spa Director, Head Therapist, Spa Sup"
        operationalSummary="Therapist certification tags, gender-match rules, daily Fatigue-Point Cap, and weekly shift/break grid synced with HR-01, thermal spa reception retail, robe/towel UHF-RFID issue & return counter."
      />

      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">
            Therapist Daily Fatigue-Point Cap Roster (Max 240 Mins Massage/Day)
          </h3>
          <span className="px-2 py-0.5 rounded text-xs bg-slate-900 text-emerald-300 font-bold">
            0 Fatigue Cap Breaches
          </span>
        </div>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Therapist</th>
              <th className="py-2">Gender</th>
              <th className="py-2">Certifications & Skills</th>
              <th className="py-2">Fatigue Points (Min)</th>
              <th className="py-2">Shift Timing</th>
              <th className="py-2">Gender Zone Lock</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={6} className="py-4 text-center text-slate-400">
                No live therapist fatigue or skill matrix records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={11} screenCode="SPA-10" />
    </div>
  );
};

// 24. SPA-11: Local Health-Club & Thermal Membership Console (DRAWER)
export const Spa11MembershipCabanaDayPassDrawer: FC = () => {
  return (
    <div data-testid="screen-SPA-11" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700">
      <CanonicalScreenHeader
        screenCode="SPA-11"
        screenTitle="Local Health-Club & Thermal Membership Console"
        departmentNumber={11}
        departmentName="Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları)"
        competitorBenchmark="Mindbody / Zenoti *Memberships*"
        formFactor="DRAWER"
        targetRoles="Retail Consultant, Spa Dir, Cabana Host"
        operationalSummary="Manages monthly/annual local resident gym & thermal spa memberships, recurring billing, membership freeze rules, turnstile access validity, thermal poolside cabana rentals, vitamin bar tabs, and day-pass (Günübirlik Termal) wristband issuance."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400">Active Resident Members</div>
          <div className="text-xl font-bold text-slate-100 mt-1">0 Members</div>
          <div className="text-xs text-slate-400 mt-0.5">Monthly Fee: 0.00 TRY total</div>
        </div>
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400">Day-Pass (Günübirlik Termal)</div>
          <div className="text-xl font-bold text-slate-100 mt-1">0 Sold Today</div>
          <div className="text-xs text-slate-400 mt-0.5">Awaiting live POS day-pass sales</div>
        </div>
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400">Poolside VIP Cabanas</div>
          <div className="text-xl font-bold text-slate-100 mt-1">0 Occupied</div>
          <div className="text-xs text-slate-400 mt-0.5">Awaiting live cabana bookings</div>
        </div>
      </div>

      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-2">
        <h3 className="text-sm font-semibold text-slate-200">Günübirlik Termal Wristband Issuance</h3>
        <p className="text-xs text-slate-400">
          Encode temporary Day-Pass MIFARE RFID wristband with turnstile and locker access until 22:00 TRT.
        </p>
        <button type="button" className="py-2 px-4 btn btn-primary rounded text-xs font-semibold text-slate-100" data-action="dept-action-encode-day-pass-wristband-open-turnstile">
          Encode Day-Pass Wristband & Open Turnstile
        </button>
      </div>
      <CanonicalScreenFooter departmentNumber={11} screenCode="SPA-11" />
    </div>
  );
};

// 25. SPA-12: Digital Spa Health Intake & Contraindication Consent Pad (DRAWER)
export const Spa12IntakeContraindicationDrawer: FC = () => {
  return (
    <div data-testid="screen-SPA-12" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700">
      <CanonicalScreenHeader
        screenCode="SPA-12"
        screenTitle="Digital Spa Health Intake & Contraindication Consent Pad"
        departmentNumber={11}
        departmentName="Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları)"
        competitorBenchmark="Book4Time *Digital Intake*"
        formFactor="DRAWER"
        targetRoles="Spa Receptionist, Therapist, Guest"
        operationalSummary="Captures pre-treatment guest health questionnaire (pregnancy, blood pressure, skin allergies, pressure preference) and digital signature before session start. High-blood-pressure / pregnancy thermal contra-indication & waiver."
      />

      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">Guest Medical Pre-Screening</h3>
          <span className="px-2 py-0.5 rounded text-xs bg-slate-900 text-slate-300 font-bold border border-slate-700">
            AWAITING GUEST INTAKE
          </span>
        </div>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
          No active guest intake or contraindication consent record selected.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={11} screenCode="SPA-12" />
    </div>
  );
};

// 26. SPA-13: Spa Service Menu, Resource Requirement & Buffer Configurator (DRAWER)
export const Spa13MenuEquipmentMudBOMDrawer: FC = () => {
  return (
    <div data-testid="screen-SPA-13" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700">
      <CanonicalScreenHeader
        screenCode="SPA-13"
        screenTitle="Spa Service Menu, Resource Requirement & Buffer Configurator"
        departmentNumber={11}
        departmentName="Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları)"
        competitorBenchmark="Book4Time / TAC *Setup*"
        formFactor="DRAWER"
        targetRoles="Spa Director, Platform Admin, Spa Warehouse Lead"
        operationalSummary="Configures treatments, duration tiers, required cabin types, therapist skill/count requirements, mobile equipment locks, cleanup buffers, and back-bar product BOMs (organic mud grams per treatment, essential oil ml per massage)."
      />

      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">
          Treatment Resource & Back-Bar Stock BOM Specifications
        </h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Treatment Ritual</th>
              <th className="py-2">Duration</th>
              <th className="py-2">Required Cabin</th>
              <th className="py-2">Turnaround Buffer</th>
              <th className="py-2">Back-Bar Consumption BOM</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={5} className="py-3 text-center text-slate-400">
                No treatment BOM specifications loaded. Configure via live PostgreSQL Spa Menu table.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={11} screenCode="SPA-13" />
    </div>
  );
};

// 27. GX-04: Gender-Segregated / Mixed Facility Schedule & Turnstile Controller (WORKSPACE)
export const Gx04GenderScheduleBatherRadarScreen: FC = () => {
  return (
    <div data-testid="screen-GX-04" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="GX-04"
        screenTitle="Gender-Segregated / Mixed Facility Schedule & Turnstile Controller"
        departmentNumber={11}
        departmentName="Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları)"
        competitorBenchmark="Manual turnstile switches / IoT capacity radar"
        formFactor="WORKSPACE"
        targetRoles="Spa Sup, Locker Attendant, Security, Lifeguard"
        operationalSummary="Weekly timetable (Women-Only / Transition Sweep / Men-Only / Mixed), automated turnstile access rule push, T-10m alert, live thermal pool, indoor aqua & sauna bather-load capacity radar, and attendant/supervisor [Transition Sweep Completed] sign-off."
      />

      {/* Timetable & Current Phase */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-2">
          <div className="text-xs text-slate-300 font-semibold uppercase">Zone A: Main Thermal Pool</div>
          <div className="text-xl font-bold text-slate-100">CURRENT: WOMEN-ONLY</div>
          <div className="text-xs text-slate-300">08:00 - 12:00 | Turnstile Interlock: Female RFID Only</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-2">
          <div className="text-xs text-amber-300 font-semibold uppercase">Next Transition Sweep</div>
          <div className="text-xl font-bold text-slate-100">12:00 - 12:30 (In 36 min)</div>
          <div className="text-xs text-slate-300">T-10 min automated chime & attendant sweep</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-2">
          <div className="text-xs text-emerald-300 font-semibold uppercase">Zone B: Aqua & Slide Basin</div>
          <div className="text-xl font-bold text-slate-100">MIXED FAMILY ALL DAY</div>
          <div className="text-xs text-slate-300">Open 08:00 - 22:00 (All welcome)</div>
        </div>
      </div>

      {/* IoT Bather-Load Capacity Radar */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">
          Live Thermal Pool, Indoor Aqua & Sauna Bather-Load Capacity Radar
        </h3>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
          No live turnstile bather-load telemetry in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={11} screenCode="GX-04" />
    </div>
  );
};

// ============================================================================
// DEPARTMENT 12: Medical Spa, Physical Therapy (FTR) & Health Tourism Coordination
// 4 Screens: SPA-02, SPA-03, SPA-04, SPA-04B
// ============================================================================

// 28. SPA-02: Cure Plan Scheduler, Thermal Safety Flag & HBYS Bridge (WORKSPACE)
export const Spa02CurePlanDoctorMatrixScreen: FC = () => {
  return (
    <div data-testid="screen-SPA-02" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="SPA-02"
        screenTitle="Cure Plan Scheduler, Thermal Safety Flag & HBYS Bridge"
        departmentNumber={12}
        departmentName="Medical Spa, Physical Therapy (FTR) & Health Tourism Coordination"
        competitorBenchmark="Hospital *HBYS* (Meddata / Bizmed)"
        formFactor="WORKSPACE"
        targetRoles="Physician, Medical Sec, Physiotherapist"
        operationalSummary="Multi-day recurring FTR/hydrotherapy session generator (pushed to SPA-01), high-temp thermal contraindication flag, two-way patient sync with external certified HBYS, FTR Specialist Doctor Assessment, Diagnosis & Cure Prescription Matrix."
      />
      <MedicalFtrAndHealthTourismScreen liveState={activeDept09To12LiveState} />
      <CanonicalScreenFooter departmentNumber={12} screenCode="SPA-02" />
    </div>
  );
};

// 29. SPA-03: Physiotherapy & Hydrotherapy Session Execution Tablet (WORKSPACE)
export const Spa03PhysioHydroExecutionScreen: FC = () => {
  return (
    <div data-testid="screen-SPA-03" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="SPA-03"
        screenTitle="Physiotherapy & Hydrotherapy Session Execution Tablet"
        departmentNumber={12}
        departmentName="Medical Spa, Physical Therapy (FTR) & Health Tourism Coordination"
        competitorBenchmark="Standalone clinic tablets"
        formFactor="WORKSPACE"
        targetRoles="Physiotherapist, Hydrotherapy Tech, Medical Secretary"
        operationalSummary="Daily patient queue, pre/post session vital-sign check (BP, HR), session completion sign-off, contraindication check, multi-day recurring session scheduler (Balneotherapy, Peloidotherapy, TENS Electrotherapy), automatic charge routing to the guest's Clinical Folio Window."
      />

      {/* Today's Clinical Patient Execution Queue */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">
            Today's Clinical Physical Therapy (FTR) Patient Queue
          </h3>
          <span className="text-xs px-2 py-0.5 rounded bg-slate-900 text-emerald-300 font-mono">
            Clinical Folio Window Routing: Active
          </span>
        </div>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Patient Name & Room</th>
              <th className="py-2">Scheduled Slot</th>
              <th className="py-2">Prescription Protocol</th>
              <th className="py-2">Pre-Session Vitals</th>
              <th className="py-2">Progress</th>
              <th className="py-2">Status</th>
              <th className="py-2">Clinical Sign-Off</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                No live clinical FTR patient sessions scheduled in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={12} screenCode="SPA-03" />
    </div>
  );
};

// 30. SPA-04: International Health Tourism KDV Exemption & Unbundling Gate (DRAWER)
export const Spa04HealthTourismKdvDrawer: FC = () => {
  return (
    <div data-testid="screen-SPA-04" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700">
      <CanonicalScreenHeader
        screenCode="SPA-04"
        screenTitle="International Health Tourism KDV Exemption & Unbundling Gate"
        departmentNumber={12}
        departmentName="Medical Spa, Physical Therapy (FTR) & Health Tourism Coordination"
        competitorBenchmark="Manual accounting folders / GİB Mevzuat"
        formFactor="DRAWER"
        targetRoles="Health Tourism Coord, Medical Dir, Accountant"
        operationalSummary="8-point documentary checklist (KDVK Art. 13/l, GİB Code 325), passport/entry-stamp upload, flight ticket validation, Ministry of Health clinic authorization code (325), strict unbundling validator (0% KDV medical treatment vs 10% KDV + 2% KV room accommodation & F&B), approval lock for Logo / Mikro e-Fatura export."
      />

      {/* 8-Point Statutory Checklist */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">
            8-Point Statutory Checklist (KDVK Art. 13/l, GİB Code 325)
          </h3>
          <span className="px-2 py-0.5 rounded text-xs bg-slate-900 text-emerald-300 font-bold">
            8 OF 8 DOCUMENTS VERIFIED
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
          <div className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
            <span>1. Foreign Passport MRZ & Non-Resident Status</span>
            <span className="text-emerald-400 font-bold">VERIFIED</span>
          </div>
          <div className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
            <span>2. Turkey Border Entry Stamp (&lt; 180 Days)</span>
            <span className="text-emerald-400 font-bold">VERIFIED</span>
          </div>
          <div className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
            <span>3. Ministry of Health Authorization Code #325</span>
            <span className="text-emerald-400 font-bold">CODE 325 ACTIVE</span>
          </div>
          <div className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
            <span>4. Specialist Doctor FTR Prescription & Epicrisis</span>
            <span className="text-emerald-400 font-bold">SIGNED</span>
          </div>
          <div className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
            <span>5. Foreign Currency Bank Wire / Slip (EUR/USD)</span>
            <span className="text-emerald-400 font-bold">MATCHED</span>
          </div>
          <div className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
            <span>6. Clinic Accreditation Certificate Seal</span>
            <span className="text-emerald-400 font-bold">VALID</span>
          </div>
          <div className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
            <span>7. Strict Unbundling Gate (0% Medical vs 10% Hotel)</span>
            <span className="text-emerald-400 font-bold">LOCKED</span>
          </div>
          <div className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
            <span>8. Sworn CPA (YMM) Certified Export Gate</span>
            <span className="text-emerald-400 font-bold">APPROVED</span>
          </div>
        </div>
      </div>

      {/* Unbundled Invoice Split Preview */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">
          Strict Unbundled Invoice Preview (Code 325 e-Fatura Gate)
        </h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Folio Window</th>
              <th className="py-2">Service Description</th>
              <th className="py-2">Tax Regime</th>
              <th className="py-2">Invoice Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={4} className="py-4 text-center text-slate-400">
                No live unbundled Code 325 invoice preview in database.
              </td>
            </tr>
          </tbody>
        </table>
        <button type="button" className="w-full py-2 btn btn-primary rounded font-semibold text-xs text-slate-100" data-action="dept-action-approve-code-325-e-fatura-lock-dispatch-to-g-b-p">
          Approve Code 325 e-Fatura Lock & Dispatch to GİB Portal
        </button>
      </div>
      <CanonicalScreenFooter departmentNumber={12} screenCode="SPA-04" />
    </div>
  );
};

// 31. SPA-04B: Foreign Patient Insurance, Assistance & Guarantee-of-Payment (GOP) Tracker (DRAWER)
export const Spa04BForeignPatientGopDrawer: FC = () => {
  return (
    <div data-testid="screen-SPA-04B" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700">
      <CanonicalScreenHeader
        screenCode="SPA-04B"
        screenTitle="Foreign Patient Insurance, Assistance & Guarantee-of-Payment (GOP) Tracker"
        departmentNumber={12}
        departmentName="Medical Spa, Physical Therapy (FTR) & Health Tourism Coordination"
        competitorBenchmark="Manual Excel trackers / Assistance company portals"
        formFactor="DRAWER"
        targetRoles="Health Tourism Coord, Medical Sec, AR Spec, Patient Concierge"
        operationalSummary="Tracks international insurance/assistance company guarantees (GOP from Allianz Worldwide, AXA Assistance, Bupa Global), pre-approvals, co-pay splits, VIP airport ambulance/van transfer coordination, multi-lingual medical interpreter roster, post-discharge tele-health follow-up schedule."
      />

      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">
          International Guarantee-of-Payment (GOP) Dossiers
        </h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">GOP Case #</th>
              <th className="py-2">Insurance / Assistance Provider</th>
              <th className="py-2">Patient Name</th>
              <th className="py-2">Approved Limit</th>
              <th className="py-2">Co-Pay</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={6} className="py-4 text-center text-slate-400">
                No live international GOP dossiers in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="p-4 bg-slate-800 rounded border border-slate-700 text-xs text-center text-slate-400">
        No live VIP airport transfers or medical interpreter assignments in database.
      </div>
      <CanonicalScreenFooter departmentNumber={12} screenCode="SPA-04B" />
    </div>
  );
};

// ============================================================================
// CANONICAL DISPATCHER: renderDept09To12Screen
// Maps all 31 Canonical Screens in Depts 09..12
// ============================================================================

export function renderDept09To12Screen(
  screenCode: string,
  liveState?: PortalLiveStateViewModel,
): VNode | null {
  const norm = (screenCode ?? '').trim().toUpperCase();
  const prevLiveState = activeDept09To12LiveState;
  activeDept09To12LiveState = liveState;

  try {
    let baseVNode: VNode | null = null;
    switch (norm) {
      // Dept 09: Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets (9 screens)
      case 'FNB-01': baseVNode = <Fnb01TouchPosScreen />; break;
      case 'FNB-10': baseVNode = <Fnb10HostReservationScreen />; break;
      case 'FNB-03': baseVNode = <Fnb03RetailAndWaiterPadScreen />; break;
      case 'FNB-06': baseVNode = <Fnb06BarPourAndSettlementScreen />; break;
      case 'FNB-07': baseVNode = <Fnb07RoomServiceDeliveryScreen />; break;
      case 'FNB-09': baseVNode = <Fnb09ArcadeConcessionLeasingScreen />; break;
      case 'FNB-11': baseVNode = <Fnb11MenuAndFlowMeterScreen />; break;
      case 'FNB-12': baseVNode = <Fnb12ZReportChargebackDrawer />; break;
      case 'FNB-13': baseVNode = <Fnb13CostPerGuestAndMarketScreen />; break;

      // Dept 10: Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding (7 screens)
      case 'FNB-02': baseVNode = <Fnb02KitchenDisplayScreen />; break;
      case 'WMS-10': baseVNode = <Wms10KitchenPrepPlannerScreen />; break;
      case 'FNB-05': baseVNode = <Fnb05BuffetAllergyMonitorScreen />; break;
      case 'WMS-05': baseVNode = <Wms05RecipeBomMenuEngScreen />; break;
      case 'WMS-06': baseVNode = <Wms06ButcheryYieldCostingScreen />; break;
      case 'WMS-07': baseVNode = <Wms07FoodSafetyHaccpScreen />; break;
      case 'FNB-14': baseVNode = <Fnb14StewardingOeAndRinseScreen />; break;

      // Dept 11: Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları) (11 screens)
      case 'SPA-01': baseVNode = <Spa01ThermalGanttScreen liveState={liveState} />; break;
      case 'SPA-05': baseVNode = <Spa05FamilyBathTurnaroundScreen />; break;
      case 'SPA-06': baseVNode = <Spa06RetailTurnstileControllerScreen />; break;
      case 'SPA-07': baseVNode = <Spa07LockerTowelFatigueRosterScreen />; break;
      case 'SPA-08': baseVNode = <Spa08PoolWaterQualityHammamDrawer />; break;
      case 'SPA-09': baseVNode = <Spa09WellnessPackageRedemptionDrawer />; break;
      case 'SPA-10': baseVNode = <Spa10TherapistMatrixRobeCounterScreen />; break;
      case 'SPA-11': baseVNode = <Spa11MembershipCabanaDayPassDrawer />; break;
      case 'SPA-12': baseVNode = <Spa12IntakeContraindicationDrawer />; break;
      case 'SPA-13': baseVNode = <Spa13MenuEquipmentMudBOMDrawer />; break;
      case 'GX-04': baseVNode = <Gx04GenderScheduleBatherRadarScreen />; break;

      // Dept 12: Medical Spa, Physical Therapy (FTR) & Health Tourism Coordination (4 screens)
      case 'SPA-02': baseVNode = <Spa02CurePlanDoctorMatrixScreen />; break;
      case 'SPA-03': baseVNode = <Spa03PhysioHydroExecutionScreen />; break;
      case 'SPA-04': baseVNode = <Spa04HealthTourismKdvDrawer />; break;
      case 'SPA-04B': baseVNode = <Spa04BForeignPatientGopDrawer />; break;

      default:
        return null;
    }

    if (!baseVNode) return null;

    const headerChild = baseVNode.children[0];
    const bodyChildren = baseVNode.children.slice(1);
    const livePgPanel = renderLivePgPanelForScreen(norm, liveState);
    const liveOperationalSection = renderLiveDept09To12OperationalSection(norm, liveState);

    return {
      ...baseVNode,
      props: {
        ...baseVNode.props,
        'data-testid': `screen-${norm}`,
      },
      children: [headerChild, ...bodyChildren, livePgPanel, liveOperationalSection].filter(Boolean),
    };
  } finally {
    activeDept09To12LiveState = prevLiveState;
  }
}
