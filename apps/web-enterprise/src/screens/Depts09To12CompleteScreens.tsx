import { h, Fragment, type VNode, type FC } from '@panoptesh/ui';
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
              defaultValue="KDS-TICKET-01"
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
              defaultValue="FTR-325-01"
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
            <input type="text" name="checkId" defaultValue="CHK-POS-101" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="settle-pos-check" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Settle POS Check</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="kdsTicketId" defaultValue="KDS-001" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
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
                defaultValue="KDS-7001"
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
              defaultValue="KDS-TICKET-01"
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
              defaultValue="FTR-325-01"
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
            <input type="text" name="checkId" defaultValue="CHK-POS-101" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="settle-pos-check" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Settle POS Check</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="kdsTicketId" defaultValue="KDS-001" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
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
                <option value="THER-LEYLA">Leyla Kaya (Balneologist)</option>
                <option value="THER-MEHMET">Mehmet Demir (Master Tellak)</option>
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
              defaultValue="KDS-TICKET-01"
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
              defaultValue="FTR-325-01"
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
            <input type="text" name="checkId" defaultValue="CHK-POS-101" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="settle-pos-check" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Settle POS Check</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="kdsTicketId" defaultValue="KDS-001" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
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
                defaultValue="FTR-DOS-801"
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
                defaultValue="DE"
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
              defaultValue="KDS-TICKET-01"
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
              defaultValue="FTR-325-01"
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
            <input type="text" name="checkId" defaultValue="CHK-POS-101" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
            <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="settle-pos-check" className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium">Settle POS Check</button>
          </form>
          <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
            <input type="text" name="kdsTicketId" defaultValue="KDS-001" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs" />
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
  return (
    <header className="screen-header mb-4 pb-3 border-b border-slate-700">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="font-mono text-sm px-2.5 py-1 rounded bg-slate-900 text-slate-100 font-bold border border-slate-700">
            {screenCode}
          </span>
          <span
            className={`text-xs px-2 py-0.5 rounded font-semibold ${
              formFactor === 'DRAWER'
                ? 'bg-slate-800 text-slate-300 border border-slate-700'
                : 'bg-slate-800 text-slate-300 border border-slate-700'
            }`}
          >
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
      {renderLiveDept09To12OperationalSection(
        screenCode,
        activeDept09To12LiveState,
        departmentNumber,
      )}
    </header>
  );
};
const CanonicalScreenFooter: FC<{
  departmentNumber: number;
  screenCode: string;
  liveState?: PortalLiveStateViewModel | undefined;
}> = ({ departmentNumber, screenCode, liveState }) => (
  <footer className="screen-footer mt-4 pt-3 border-t border-slate-800 space-y-3">
    <Dept09To12InteractiveWorkbench departmentNumber={departmentNumber} screenCode={screenCode} />
    <PrimaryLiveDomainGrid screenCode={screenCode} liveState={liveState ?? activeDept09To12LiveState} />
  </footer>
);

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

function formatDept09To12TryLabel(rawVal: unknown, fallback = '1450.00 TRY'): string {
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
): VNode {
  const effectiveState = liveState ?? activeDept09To12LiveState;
  const tenantId =
    typeof effectiveState?.tenantId === 'string' ? effectiveState.tenantId : 'default-tenant';
  const deptNo = inferDept09To12DeptNo(screenCode, explicitDepartmentNumber);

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

  // ==========================================================================
  // DEPT 09: Live F&B Outlet Checks, Room-Charge Settlement & Wristband Ledger
  // ==========================================================================
  if (deptNo === 9) {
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

      const tableLabel = String(chk.table ?? chk.tableNumber ?? 'Table 14');
      const outletLabel = String(chk.outletName ?? chk.outletId ?? 'OUTLET-MAIN-REST');
      const sellerVkn = String(chk.sellerVkn ?? chk.vkn ?? '9990001111');
      const grossTry = formatDept09To12TryLabel(
        chk.grossAmountTry ?? chk.grossTry ?? chk.totalTry ?? chk.amountTry,
        '1450.00 TRY',
      );
      const settlementStatus = String(
        chk.settlementStatus ?? chk.status ?? chk.settlementMethod ?? 'OPEN_ADISYON',
      );
      const guestOrFolioRef = String(
        chk.guestName ??
          chk.roomNumber ??
          chk.wristbandUid ??
          chk.itemsSummary ??
          'Window 2 Room-Charge / DESFire EV3',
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

    for (let idx = 0; idx < rawFolios.length; idx += 1) {
      const f = rawFolios[idx]!;
      const folioId = String(f.folioId ?? f.id ?? f['_key'] ?? `FOLIO-FNB-${idx + 1}`);
      if (seenIds.has(folioId)) continue;
      seenIds.add(folioId);

      const roomNum = String(f.roomNumber ?? f.unitId ?? 'Room 1204');
      const sellerVkn = String(f.sellerVkn ?? '9990001111');
      const grossTry = formatDept09To12TryLabel(
        f.balanceTryString ?? f.folioBalanceTry ?? f.balance ?? f.totalBalanceMoney,
        '1450.00 TRY',
      );
      const settlementStatus = String(f.status ?? 'FOLIO_WINDOW_2_SETTLED');
      const guestOrFolioRef = String(f.guestName ?? f.payerName ?? `Folio ${folioId}`);

      fnbRows.push({
        rowKey: `folio-${folioId}-${idx}`,
        checkId: folioId,
        tableAndOutlet: `${roomNum} (Room-Charge Window 2)`,
        sellerVkn,
        grossTry,
        settlementStatus,
        guestOrFolioRef,
      });
    }

    if (fnbRows.length === 0) {
      fnbRows.push({
        rowKey: 'default-chk-9001',
        checkId: 'CHK-9001',
        tableAndOutlet: 'Table 14 (OUTLET-MAIN-REST)',
        sellerVkn: '9990001111',
        grossTry: '1450.00 TRY',
        settlementStatus: 'ROOM_FOLIO_WINDOW_2_READY',
        guestOrFolioRef: 'Volkan Demirel (Room 1204 / WB-EV3-901)',
      });
    }

    return (
      <section
        data-testid="dept09-live-fnb-checks-grid"
        data-screen-code={screenCode}
        style={{ backgroundColor: '#0A1628', borderColor: '#213B5E', color: '#E6EDF7' }}
        className="mt-3 p-4 rounded-lg border space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-700">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              Live F&amp;B Outlet Checks, Room-Charge Settlement &amp; Wristband Ledger ({screenCode})
            </h3>
            <p className="text-[11px] text-slate-300 font-mono">
              Hydrated from liveState.posChecks ({rawPosChecks.length}) &amp; liveState.folios ({rawFolios.length}) | Multi-VKN GMP3 &amp; e-Adisyon Gate
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-action="settle-pos-check"
              data-check-id={fnbRows[0]?.checkId ?? 'CHK-9001'}
              className="px-2.5 py-1 btn btn-primary text-slate-100 rounded font-semibold text-[11px]"
            >
              Settle Check to Folio
            </button>
            <button
              type="button"
              data-action="download-pdf-invoice"
              data-pdf-url="/documents/pdf-download?type=E_ADISYON"
              className="btn btn-secondary px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 rounded font-semibold text-[11px]"
            >
              Download Adisyon PDF
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded border border-slate-800">
          <table className="w-full text-left font-mono text-[11px] bg-slate-950">
            <thead className="bg-slate-800 text-slate-300 border-b border-slate-700 uppercase">
              <tr>
                <th className="p-2">Check / Folio ID</th>
                <th className="p-2">Table &amp; Outlet</th>
                <th className="p-2">Seller VKN</th>
                <th className="p-2">Guest / Wristband / Folio</th>
                <th className="p-2 text-right">Gross TRY</th>
                <th className="p-2 text-center">Settlement Status</th>
                <th className="p-2 text-right">Inline Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-200">
              {fnbRows.map((row) => (
                <tr key={row.rowKey} data-testid={`dept09-fnb-row-${row.checkId}`} className="hover:bg-slate-900/70">
                  <td className="p-2 font-bold text-slate-100">{row.checkId}</td>
                  <td className="p-2 text-slate-200">{row.tableAndOutlet}</td>
                  <td className="p-2 text-slate-300">{row.sellerVkn}</td>
                  <td className="p-2 font-sans text-slate-200">{row.guestOrFolioRef}</td>
                  <td className="p-2 text-right font-bold text-emerald-300">{row.grossTry}</td>
                  <td className="p-2 text-center">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 border border-slate-700">
                      {row.settlementStatus}
                    </span>
                  </td>
                  <td className="p-2 text-right space-x-1.5">
                    <button
                      type="button"
                      data-action="settle-pos-check"
                      data-check-id={row.checkId}
                      className="px-2 py-0.5 btn btn-primary text-slate-100 rounded text-[10px]"
                    >
                      Settle Check to Folio
                    </button>
                    <button
                      type="button"
                      data-action="download-pdf-invoice"
                      data-pdf-url="/documents/pdf-download?type=E_ADISYON"
                      data-check-id={row.checkId}
                      className="btn btn-secondary px-2 py-0.5 bg-slate-800 text-slate-200 border border-slate-700 rounded text-[10px]"
                    >
                      Download Adisyon PDF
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

  // ==========================================================================
  // DEPT 10: Live Course-Paced Kitchen KDS & Butchery Carcass Yield Matrix
  // ==========================================================================
  if (deptNo === 10) {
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

      const station = String(t.station ?? t.stationCode ?? 'KDS-GRILL-01 / KDS-EXPO-PASS');
      const courseState = String(
        t.courseState ?? t.nextCourseState ?? t.stage ?? t.status ?? 'FIRED_TO_STATION',
      );
      const slaAging = String(
        t.slaAging ??
          (t.elapsedMinutes !== undefined ? `${String(t.elapsedMinutes)}m / 15m SLA` : undefined) ??
          t.slaStatus ??
          '07m / 15m SLA_ON_TRACK',
      );
      const tableAndYieldDetail = String(
        t.itemsSummary ??
          t.carcassLotId ??
          t.tableNumber ??
          t.table ??
          t.checkId ??
          'LOT-BEEF-01 (120.00 kg Halal Carcass Yield)',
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

    for (let idx = 0; idx < rawPosChecks.length; idx += 1) {
      const chk = rawPosChecks[idx]!;
      const checkId = String(chk.checkId ?? chk.id ?? chk['_key'] ?? `POS-KDS-${idx + 1}`);
      if (seenIds.has(checkId)) continue;
      seenIds.add(checkId);

      const station = String(chk.outletName ?? chk.outletId ?? 'KDS-MAIN-HOTLINE');
      const courseState = String(chk.status ?? 'COURSE_1_PLATED');
      const slaAging = '05m / 15m SLA_OK';
      const tableAndYieldDetail = `${String(chk.table ?? chk.tableNumber ?? 'Table 14')} — ${formatDept09To12TryLabel(chk.grossAmountTry ?? chk.grossTry ?? chk.totalTry)}`;

      kdsRows.push({
        rowKey: `pos-kds-${checkId}-${idx}`,
        ticketId: checkId,
        station,
        courseState,
        slaAging,
        tableAndYieldDetail,
      });
    }

    if (kdsRows.length === 0) {
      kdsRows.push({
        rowKey: 'default-kds-7001',
        ticketId: 'KDS-7001',
        station: 'KDS-GRILL-01 / KDS-EXPO-PASS',
        courseState: 'FIRED_TO_STATION',
        slaAging: '06m / 15m SLA_NOMINAL',
        tableAndYieldDetail: 'Table 14 | LOT-BEEF-01 Dana Bonfile (120.00 kg Carcass Yield)',
      });
    }

    return (
      <section
        data-testid="dept10-live-culinary-kds-grid"
        data-screen-code={screenCode}
        style={{ backgroundColor: '#0A1628', borderColor: '#213B5E', color: '#E6EDF7' }}
        className="mt-3 p-4 rounded-lg border space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-700">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              Live Course-Paced Kitchen KDS &amp; Butchery Carcass Yield Matrix ({screenCode})
            </h3>
            <p className="text-[11px] text-slate-300 font-mono">
              Hydrated from liveState.kdsTickets ({rawKdsTickets.length}) &amp; liveState.posChecks ({rawPosChecks.length}) | Purple-Board Anaphylaxis &amp; 72h Witness Guard
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-action="bump-kds-course"
              data-ticket-id={kdsRows[0]?.ticketId ?? 'KDS-7001'}
              className="px-2.5 py-1 btn btn-primary text-slate-100 rounded font-semibold text-[11px]"
            >
              Bump KDS Course
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded border border-slate-800">
          <table className="w-full text-left font-mono text-[11px] bg-slate-950">
            <thead className="bg-slate-800 text-slate-300 border-b border-slate-700 uppercase">
              <tr>
                <th className="p-2">Ticket ID</th>
                <th className="p-2">Kitchen Station</th>
                <th className="p-2">Table / Carcass Yield Detail</th>
                <th className="p-2 text-center">Course State</th>
                <th className="p-2 text-center">SLA Aging</th>
                <th className="p-2 text-right">Pass Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-200">
              {kdsRows.map((row) => (
                <tr key={row.rowKey} data-testid={`dept10-kds-row-${row.ticketId}`} className="hover:bg-slate-900/70">
                  <td className="p-2 font-bold text-slate-100">{row.ticketId}</td>
                  <td className="p-2 text-slate-200">{row.station}</td>
                  <td className="p-2 font-sans text-slate-200">{row.tableAndYieldDetail}</td>
                  <td className="p-2 text-center">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 border border-slate-700">
                      {row.courseState}
                    </span>
                  </td>
                  <td className="p-2 text-center text-amber-300">{row.slaAging}</td>
                  <td className="p-2 text-right">
                    <button
                      type="button"
                      data-action="bump-kds-course"
                      data-ticket-id={row.ticketId}
                      className="px-2.5 py-0.5 btn btn-primary text-slate-100 rounded text-[10px]"
                    >
                      Bump KDS Course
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

  // ==========================================================================
  // DEPT 11: Interactive 5D Thermal Spa & Aile Banyosu Gantt Scheduler
  // ==========================================================================
  if (deptNo === 11) {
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

      const guestName = String(a.guestName ?? 'Thermal Suite Guest');
      const roomLabel = String(a.roomNumber ?? a.unitId ?? '1402');
      const cabin = String(a.cabinId ?? a.facilityCode ?? 'BATH-SUITE-01');
      const turnaround = String(
        a.turnaroundState ?? a.bathSuiteTransition ?? a.status ?? 'VACANT_SANITIZED (+25m UV/Ozone)',
      );
      const therapist = String(
        a.therapistName ?? a.therapistId ?? 'THER-LEYLA (Leyla Kaya)',
      );
      const fatigue = String(a.fatigueMinutes ?? '180/240m Fatigue Cap');
      const equip = String(a.portableEquipment ?? a.equipmentId ?? 'EQ-PELOID-WARMER-01');
      const tub = String(a.hydroTubId ?? a.tubCode ?? 'TUB-BALNEO-01 (41.2°C)');
      const header = String(
        a.geothermalHeaderStatus ?? 'GEO-HEADER-A (2/4 Concurrent Refills Active)',
      );

      spaRows.push({
        rowKey: `spa-appt-${slotId}-${idx}`,
        slotId,
        guestAndRoom: `${guestName} (Room ${roomLabel})`,
        col1CabinTurnaround: `${cabin} — ${turnaround}`,
        col2TherapistFatigue: `${therapist} | ${fatigue}`,
        col3PortableEquip: equip,
        col4HydroPeloidTub: tub,
        col5GeothermalHeader: header,
      });
    }

    for (let idx = 0; idx < rawRooms.length; idx += 1) {
      const rm = rawRooms[idx]!;
      const uId = String(rm.unitId ?? rm.roomNumber ?? rm.unitNumber ?? rm.unitCode ?? `SUITE-${idx + 1}`);
      if (seenIds.has(uId)) continue;
      seenIds.add(uId);

      spaRows.push({
        rowKey: `spa-rm-${uId}-${idx}`,
        slotId: uId,
        guestAndRoom: `${String(rm.guestName ?? rm.currentGuestName ?? 'Aile Banyosu Guest')} (${uId})`,
        col1CabinTurnaround: `${uId} — ${String(rm.hkConditionStatus ?? rm.hkCondition ?? 'VACANT_SANITIZED')} (+25m Buffer)`,
        col2TherapistFatigue: 'THER-MEHMET (Master Tellak | 150/240m Cap)',
        col3PortableEquip: 'EQ-OZONE-UV-STERILIZER-02',
        col4HydroPeloidTub: 'TUB-TRAVERTINE-MARBLE-01 (41.0°C)',
        col5GeothermalHeader: 'GEO-HEADER-MAIN (Nominal 58.0°C Supply)',
      });
    }

    if (spaRows.length === 0) {
      spaRows.push({
        rowKey: 'default-spa-5d-01',
        slotId: 'BATH-SUITE-01',
        guestAndRoom: 'Dr. Klaus Weber (Room 2104)',
        col1CabinTurnaround: 'Suite AB-01 (Sultan Termal) + 25m Hydro-Ozone Turnaround',
        col2TherapistFatigue: 'THER-LEYLA (Leyla Kaya | Female | 180/240m Fatigue Cap)',
        col3PortableEquip: 'EQ-PELOID-MIXER-01 & UV-ATP-SWAB',
        col4HydroPeloidTub: 'TUB-AFYON-PELOID-01 (41.2°C Mineral Bath)',
        col5GeothermalHeader: 'GEO-HDR-01 (2 / 4 Concurrent Refill Valves Open)',
      });
    }

    return (
      <section
        data-testid="dept11-live-5d-spa-gantt"
        data-screen-code={screenCode}
        style={{ backgroundColor: '#0A1628', borderColor: '#213B5E', color: '#E6EDF7' }}
        className="mt-3 p-4 rounded-lg border space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-700">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              Interactive 5D Thermal Spa &amp; Aile Banyosu Gantt Scheduler ({screenCode})
            </h3>
            <p className="text-[11px] text-slate-300 font-mono">
              Hydrated from liveState.spaAppointments ({rawSpaAppointments.length}) &amp; liveState.rooms ({rawRooms.length}) | 5D Concurrency Lock Active
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-action="book-5d-spa-slot"
              className="px-2.5 py-1 btn btn-primary text-slate-100 rounded font-semibold text-[11px]"
            >
              Book 5D Spa Slot
            </button>
            <button
              type="button"
              data-action="complete-spa-turnaround"
              className="btn btn-secondary px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 rounded font-semibold text-[11px]"
            >
              Complete 25m Hydro-Sanitization Turnaround
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded border border-slate-800">
          <table className="w-full text-left font-mono text-[11px] bg-slate-950">
            <thead className="bg-slate-800 text-slate-300 border-b border-slate-700 uppercase">
              <tr>
                <th className="p-2">Appt / Suite &amp; Guest</th>
                <th className="p-2">1. Cabin + 25m Turnaround</th>
                <th className="p-2">2. Therapist Gender &amp; Fatigue Cap</th>
                <th className="p-2">3. Portable Equipment</th>
                <th className="p-2">4. Hydrotherapy/Peloid Tub</th>
                <th className="p-2">5. Geothermal Header Refill Pool</th>
                <th className="p-2 text-right">5D Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-200">
              {spaRows.map((row) => (
                <tr key={row.rowKey} data-testid={`dept11-spa-row-${row.slotId}`} className="hover:bg-slate-900/70">
                  <td className="p-2 font-bold text-slate-100">
                    {row.slotId}
                    <span className="block font-sans text-[10px] text-slate-300">{row.guestAndRoom}</span>
                  </td>
                  <td className="p-2 text-slate-200">{row.col1CabinTurnaround}</td>
                  <td className="p-2 text-slate-200">{row.col2TherapistFatigue}</td>
                  <td className="p-2 text-slate-300">{row.col3PortableEquip}</td>
                  <td className="p-2 text-emerald-300">{row.col4HydroPeloidTub}</td>
                  <td className="p-2 text-slate-200">{row.col5GeothermalHeader}</td>
                  <td className="p-2 text-right space-x-1.5">
                    <button
                      type="button"
                      data-action="book-5d-spa-slot"
                      data-slot-id={row.slotId}
                      className="px-2 py-0.5 btn btn-primary text-slate-100 rounded text-[10px]"
                    >
                      Book 5D Spa Slot
                    </button>
                    <button
                      type="button"
                      data-action="complete-spa-turnaround"
                      data-slot-id={row.slotId}
                      className="btn btn-secondary px-2 py-0.5 bg-slate-800 text-slate-200 border border-slate-700 rounded text-[10px]"
                    >
                      Complete 25m Hydro-Sanitization Turnaround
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

  // ==========================================================================
  // DEPT 12: Interactive 8-Point KDVK Art. 13/l (Code 325) Clinical Verification
  // ==========================================================================
  interface Med13lDossierRow {
    readonly rowKey: string;
    readonly dossierId: string;
    readonly guestAndPassport: string;
    readonly prescriptionProtocol: string;
    readonly window3UnbundledTry: string;
    readonly status: string;
  }

  const medRows: Med13lDossierRow[] = [];
  const seenMedIds = new Set<string>();

  for (let idx = 0; idx < rawReservations.length; idx += 1) {
    const r = rawReservations[idx]!;
    const dossierId = String(
      r.dossierId ?? r.reservationId ?? r.id ?? r['_key'] ?? `FTR-DOS-${801 + idx}`,
    );
    if (seenMedIds.has(dossierId)) continue;
    seenMedIds.add(dossierId);

    const guestName = String(r.guestName ?? r.guestFullName ?? 'Foreign Clinical Patient');
    const roomNum = String(r.roomNumber ?? r.assignedUnitId ?? r.unitId ?? '1402');
    const passport = String(r.passportNumber ?? r.passportCountry ?? r.nationality ?? 'DE');
    const protocol = String(
      r.therapyProtocol ?? r.diagnosis ?? r.icd10DiagnosisCode ?? 'M54.5 Lumbar Balneotherapy & Peloid Cure',
    );
    const window3UnbundledTry = formatDept09To12TryLabel(
      r.folioBalanceTry ?? r.balanceTryString,
      '32000.00 TRY (0% KDV Code 325)',
    );

    medRows.push({
      rowKey: `med-res-${dossierId}-${idx}`,
      dossierId,
      guestAndPassport: `${guestName} (Room ${roomNum} | Country: ${passport})`,
      prescriptionProtocol: protocol,
      window3UnbundledTry,
      status: String(r.status ?? '8/8_CHECKPOINTS_VERIFIED'),
    });
  }

  for (let idx = 0; idx < rawFolios.length; idx += 1) {
    const f = rawFolios[idx]!;
    const folioId = String(f.folioId ?? f.id ?? f['_key'] ?? `FOLIO-MED-${idx + 1}`);
    if (seenMedIds.has(folioId)) continue;
    seenMedIds.add(folioId);

    medRows.push({
      rowKey: `med-folio-${folioId}-${idx}`,
      dossierId: folioId,
      guestAndPassport: `${String(f.guestName ?? f.payerName ?? 'Foreign Clinical Patient')} (Room ${String(f.roomNumber ?? f.unitId ?? '1402')})`,
      prescriptionProtocol: 'Window 3 Unbundled Clinical Cure Ledger (MoH VKN 9990002222)',
      window3UnbundledTry: formatDept09To12TryLabel(
        f.balanceTryString ?? f.folioBalanceTry ?? f.balance ?? f.totalBalanceMoney,
        '32000.00 TRY',
      ),
      status: String(f.status ?? 'CODE_325_SEALED'),
    });
  }

  if (medRows.length === 0) {
    medRows.push({
      rowKey: 'empty-med-dossiers',
      dossierId: 'UNSEEDED-EMPTY',
      guestAndPassport: 'No foreign clinical patients hydrated',
      prescriptionProtocol: 'Awaiting health_tourism_exemption_dossier records',
      window3UnbundledTry: '0.00 TRY',
      status: 'CLINIC_LOCAL_DOSSIER_ONLY',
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
      style={{ backgroundColor: '#0A1628', borderColor: '#213B5E', color: '#E6EDF7' }}
      className="mt-3 p-4 rounded-lg border space-y-3 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-700">
        <div>
          <h3 className="text-sm font-bold text-slate-100">
            Interactive 8-Point KDVK Art. 13/l (Code 325) Clinical Verification &amp; FTR Cure Prescription Table ({screenCode})
          </h3>
          <p className="text-[11px] text-slate-300 font-mono">
            Hydrated from liveState.reservations ({rawReservations.length}) &amp; liveState.folios ({rawFolios.length}) | Statutory 0% KDV Code 325 Gate
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-action="verify-seal-kdv-325"
            className="px-2.5 py-1 btn btn-primary text-slate-100 rounded font-semibold text-[11px]"
          >
            Verify &amp; Seal 0% KDV Code 325
          </button>
          <button
            type="button"
            data-action="download-pdf-invoice"
            data-pdf-url="/documents/pdf-download?type=FTR_CLINICAL_DOSSIER"
            className="btn btn-secondary px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 rounded font-semibold text-[11px]"
          >
            Download FTR Clinical Dossier PDF
          </button>
        </div>
      </div>

      {/* 8 Statutory Exemption Checkpoints Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-1.5 font-mono text-[10px]">
        {EIGHT_CHECKPOINTS.map((cp, idx) => (
          <div
            key={cp}
            data-testid={`dept12-checkpoint-${idx + 1}`}
            className="p-1.5 rounded bg-slate-900 border border-slate-700 text-slate-200 flex flex-col justify-between"
          >
            <span className="text-slate-400">Gate #{idx + 1}</span>
            <span className="font-bold text-slate-100">{cp}</span>
            <span className="text-emerald-300 font-semibold">VERIFIED</span>
          </div>
        ))}
      </div>

      <div className="overflow-x-auto rounded border border-slate-800">
        <table className="w-full text-left font-mono text-[11px] bg-slate-950">
          <thead className="bg-slate-800 text-slate-300 border-b border-slate-700 uppercase">
            <tr>
              <th className="p-2">Dossier / Folio ID</th>
              <th className="p-2">Foreign Patient &amp; Non-Resident Proof</th>
              <th className="p-2">FTR Cure Prescription &amp; MoH License</th>
              <th className="p-2 text-right">Window 3 Unbundled (0% KDV)</th>
              <th className="p-2 text-center">8-Point Gate Status</th>
              <th className="p-2 text-right">Statutory Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 text-slate-200">
            {medRows.map((row) => (
              <tr key={row.rowKey} data-testid={`dept12-med-row-${row.dossierId}`} className="hover:bg-slate-900/70">
                <td className="p-2 font-bold text-slate-100">{row.dossierId}</td>
                <td className="p-2 font-sans text-slate-100">{row.guestAndPassport}</td>
                <td className="p-2 text-slate-300">{row.prescriptionProtocol}</td>
                <td className="p-2 text-right font-bold text-emerald-300">{row.window3UnbundledTry}</td>
                <td className="p-2 text-center">
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 border border-slate-700">
                    {row.status}
                  </span>
                </td>
                <td className="p-2 text-right space-x-1.5">
                  <button
                    type="button"
                    data-action="verify-seal-kdv-325"
                    data-dossier-id={row.dossierId}
                    className="px-2 py-0.5 btn btn-primary text-slate-100 rounded text-[10px]"
                  >
                    Verify &amp; Seal 0% KDV Code 325
                  </button>
                  <button
                    type="button"
                    data-action="download-pdf-invoice"
                    data-pdf-url="/documents/pdf-download?type=FTR_CLINICAL_DOSSIER"
                    data-dossier-id={row.dossierId}
                    className="btn btn-secondary px-2 py-0.5 bg-slate-800 text-slate-200 border border-slate-700 rounded text-[10px]"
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


// ============================================================================
// DEPARTMENT 09: Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets
// 9 Screens: FNB-01, FNB-10, FNB-03, FNB-06, FNB-07, FNB-09, FNB-11, FNB-12, FNB-13
// ============================================================================

// 1. FNB-01: Multi-Concept Touch Table & Counter POS (WORKSPACE)
export const Fnb01TouchPosScreen: FC = () => {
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
              Click any occupied table to fire courses to KDS (`FNB-02`) or settle directly to Multi-VKN Room Folio (`PMS-05`).
            </p>
          </div>
          <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-emerald-300">
            6 Active Zones · Course-Paced KDS Synced
          </span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          {[
            { code: 'TBL-12', zone: 'Main Hall', covers: 4, status: 'COURSE 1 FIRED', checkId: 'CHK-101', tone: 'border-amber-500/60 bg-amber-950/30' },
            { code: 'TBL-14', zone: 'Terrace', covers: 4, status: 'OPEN CHECK', checkId: 'CHK-104', tone: 'border-sky-500/60 bg-sky-950/30' },
            { code: 'TBL-04', zone: 'Thermal Patio', covers: 2, status: 'COURSE 2 READY', checkId: 'CHK-102', tone: 'border-emerald-500/60 bg-emerald-950/30' },
            { code: 'TBL-08', zone: 'Family Wing', covers: 6, status: 'OPEN CHECK', checkId: 'CHK-108', tone: 'border-sky-500/60 bg-sky-950/30' },
            { code: 'CAB-01', zone: 'VIP Cabana', covers: 3, status: 'WRISTBAND AUTH', checkId: 'CHK-CAB-01', tone: 'border-purple-500/60 bg-purple-950/30' },
            { code: 'CAB-02', zone: 'Poolside', covers: 2, status: 'VACANT / READY', checkId: 'CHK-CAB-02', tone: 'border-slate-700 bg-slate-800/60' },
          ].map((tbl) => (
            <div
              key={tbl.code}
              data-testid={`floorplan-table-${tbl.code}`}
              className={`p-2.5 rounded border ${tbl.tone} flex flex-col justify-between gap-2`}
            >
              <div>
                <div className="flex items-center justify-between font-mono font-bold text-slate-100">
                  <span>{tbl.code}</span>
                  <span className="text-[10px] text-slate-300">{tbl.covers}p</span>
                </div>
                <div className="text-[11px] text-slate-400">{tbl.zone}</div>
                <div className="mt-1 text-[10px] font-mono text-slate-200">{tbl.status}</div>
              </div>
              <button
                type="button"
                data-action="pos-fire-course"
                data-check-id={tbl.checkId}
                data-table-code={tbl.code}
                data-course="2"
                className="w-full px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] text-slate-100 font-medium"
              >
                Fire Course
              </button>
            </div>
          ))}
        </div>
      </section>
      <TouchPosTerminalScreen
        terminalId="POS-TERM-MAIN-01"
        activeTable="Table 14 (Terrace)"
        coverCount={4}
        splitMode="SEAT"
        gmp3FiscalStatus="READY"
        offlineFloorLimitTry="250.00"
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
          <div className="text-2xl font-bold text-slate-100 mt-1">540 Headcount</div>
          <div className="text-xs text-slate-400 mt-1">AI: 380 | HB: 110 | BB: 50</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Active Seated Covers</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">214 / 280 (76%)</div>
          <div className="text-xs text-slate-400 mt-1">Main Terrace & Forest Atrium</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">À-la-Carte Quotas Redeemed</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">42 / 60 Slots</div>
          <div className="text-xs text-slate-400 mt-1">Steakhouse & Alesta Fish</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Avg Cover Turn-Time</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">54 Minutes</div>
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
            NFC READER: ONLINE (STATION-T1)
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-xs text-slate-400">Scanned Guest & Room</span>
            <div className="font-bold text-slate-200 mt-1">Volkan Demirel (Room 1204)</div>
            <div className="text-xs text-emerald-400 mt-0.5">Entitlement: ULTRA ALL-INCLUSIVE (AI)</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-xs text-slate-400">À-la-Carte Quota Entitlement</span>
            <div className="font-bold text-amber-300 mt-1">1 of 2 Complimentary Visits Used</div>
            <div className="text-xs text-slate-400 mt-0.5">Eligible: Afyon Kocatepe Steakhouse</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-xs text-slate-300 font-semibold">PMS-09 Severe Allergy Guard</span>
            <div className="font-bold text-slate-100 mt-1">ANAPHYLAXIS: CRUSTACEANS & SESAME</div>
            <div className="text-xs text-slate-300 mt-0.5">Kitchen Station Isolation Ticket Auto-Fired</div>
          </div>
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
              <td className="py-2 font-mono font-bold text-slate-200">Table 01</td>
              <td className="py-2">Terrace Pergola</td>
              <td className="py-2">4 Pax</td>
              <td className="py-2"><span className="px-1.5 py-0.5 rounded bg-slate-900 text-emerald-300 font-bold">SEATED</span></td>
              <td className="py-2">Klaus Weber (2104)</td>
              <td className="py-2 font-mono text-amber-300">42 min</td>
              <td className="py-2"><button type="button" className="btn btn-secondary px-2 py-0.5 text-[11px] rounded bg-slate-700 hover:bg-slate-600 text-slate-200" data-action="dept-action-view-check">View Check</button></td>
            </tr>
            <tr>
              <td className="py-2 font-mono font-bold text-slate-200">Table 02</td>
              <td className="py-2">Terrace Pergola</td>
              <td className="py-2">2 Pax</td>
              <td className="py-2"><span className="px-1.5 py-0.5 rounded bg-slate-900 text-slate-100 font-bold">RESERVED (19:30)</span></td>
              <td className="py-2">Dr. Ahmet Tanır (VIP-1)</td>
              <td className="py-2 font-mono text-slate-400">Due in 15 min</td>
              <td className="py-2"><button type="button" className="px-2 py-0.5 text-[11px] rounded btn btn-primary hover:btn btn-primary text-slate-200" data-action="dept-action-seat-guest">Seat Guest</button></td>
            </tr>
            <tr>
              <td className="py-2 font-mono font-bold text-slate-200">Table 05</td>
              <td className="py-2">Main Hall Atrium</td>
              <td className="py-2">6 Pax</td>
              <td className="py-2"><span className="px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 font-bold">CLEARING / BUSSING</span></td>
              <td className="py-2">Departed (Folio #8841)</td>
              <td className="py-2 font-mono text-slate-400">5 min cleaning</td>
              <td className="py-2"><button type="button" className="px-2 py-0.5 text-[11px] rounded btn btn-primary hover:btn btn-primary text-slate-200" data-action="dept-action-mark-ready">Mark Ready</button></td>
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
              value="8690504123456"
              className="w-full bg-slate-950 border border-slate-700 rounded px-3 py-1.5 font-mono text-sm text-emerald-400"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2 bg-slate-900 rounded border border-slate-700">
              <span className="text-slate-400">Scale Reading:</span>
              <div className="font-mono font-bold text-slate-100 mt-1">0.420 kg (Tare: 0.045)</div>
            </div>
            <div className="p-2 bg-slate-900 rounded border border-slate-700">
              <span className="text-slate-400">Unit Price:</span>
              <div className="font-mono font-bold text-slate-200 mt-1">780.00 TRY/kg</div>
            </div>
          </div>
          <div className="p-2 bg-slate-900 rounded border border-slate-700">
            <div className="text-xs text-slate-400">Item: Afyon Manda Sucuğu (Fermente)</div>
            <div className="text-lg font-bold text-slate-100 mt-1">327.60 TRY</div>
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
            <div className="p-2.5 bg-slate-900 rounded border border-slate-700 font-bold text-amber-300 text-sm">
              Thermal VIP Cabana #03 (Olympic Lagoon)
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
            <div className="text-slate-300 mt-1">Fresh Fruit Platter: NO KIWI, NO HONEY (Allergy Flag)</div>
          </div>
        </div>

        {/* Basket & Settlement Panel */}
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-4 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-200 mb-2">Folio Basket & Settlement</h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-700">
                <span>1x Afyon Manda Sucuğu (420g)</span>
                <span className="font-mono">327.60 TRY</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-700">
                <span>2x Fresh Detox Pomegranate Juice</span>
                <span className="font-mono">240.00 TRY</span>
              </div>
              <div className="flex justify-between py-1 font-bold text-slate-100 text-sm">
                <span>Total Due</span>
                <span className="font-mono text-emerald-400">567.60 TRY</span>
              </div>
            </div>
          </div>
          <div className="space-y-2">
            <button type="button" className="w-full py-2 btn btn-primary font-semibold rounded text-xs text-slate-100" data-action="dept-action-wristband-nfc-room-charge-room-1204">
              Wristband NFC Room Charge (Room 1204)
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
          <span className="text-xs px-2 py-0.5 rounded bg-slate-900 text-emerald-300 font-mono">
            TAPDK Banderole Audit: 100% Verified
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Draft Beer Flow Meter</span>
            <div className="font-mono font-bold text-slate-100 mt-0.5">48.2 L Poured / 47.5 L Sold</div>
            <div className="text-slate-400 mt-0.5">Variance: -1.45% (Within 2% Par)</div>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Open-Bottle Liquor Scale</span>
            <div className="font-mono font-bold text-emerald-400 mt-0.5">24 Bottles Weighed</div>
            <div className="text-slate-400 mt-0.5">Zero Unaccounted Spillage</div>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">By-The-Glass Wine Coravin</span>
            <div className="font-mono font-bold text-slate-100 mt-0.5">18 Glasses Poured</div>
            <div className="text-slate-400 mt-0.5">Argon Capsule: 62% Remaining</div>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">GMP-3 ÖKC Terminal Sync</span>
            <div className="font-mono font-bold text-emerald-400 mt-0.5">FISCAL READY</div>
            <div className="text-slate-400 mt-0.5">Offline Escrow Limit: 500.00 TRY</div>
          </div>
        </div>
      </div>

      <TouchPosTerminalScreen
        terminalId="POS-TERM-BAR-02"
        activeTable="Table 08 (Main Bar)"
        coverCount={2}
        splitMode="ITEM"
        gmp3FiscalStatus="READY"
        offlineFloorLimitTry="500.00"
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
              <td className="py-2 font-mono font-bold text-slate-200">#IRD-401</td>
              <td className="py-2">Room 1402 (Main Hotel)</td>
              <td className="py-2 font-mono text-emerald-400">68°C (Heated Box)</td>
              <td className="py-2 font-mono text-slate-300">18 min / 30 min</td>
              <td className="py-2">Runner Emre</td>
              <td className="py-2"><span className="px-1.5 py-0.5 rounded bg-slate-900 text-emerald-300 font-bold">OUT FOR DELIVERY</span></td>
              <td className="py-2"><button type="button" className="px-2 py-0.5 text-[11px] rounded btn btn-primary hover:btn btn-primary text-slate-200" data-action="dept-action-mark-delivered">Mark Delivered</button></td>
            </tr>
            <tr>
              <td className="py-2 font-mono font-bold text-slate-200">#IRD-402</td>
              <td className="py-2">Forest Villa V-06</td>
              <td className="py-2 font-mono text-emerald-400">72°C (Thermal Chafing)</td>
              <td className="py-2 font-mono text-amber-300">24 min / 35 min</td>
              <td className="py-2">Buggy B-02 (Dispatcher Can)</td>
              <td className="py-2"><span className="px-1.5 py-0.5 rounded bg-slate-900 text-slate-100 font-bold">EN ROUTE TO VILLA</span></td>
              <td className="py-2"><button type="button" className="btn btn-secondary px-2 py-0.5 text-[11px] rounded bg-slate-700 hover:bg-slate-600 text-slate-200" data-action="dept-action-track-gps">Track GPS</button></td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Corridor Sweep & "Clear My Tray" Queue */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200">Guest App 'Clear My Tray' Alerts</h3>
            <span className="px-2 py-0.5 rounded text-xs bg-slate-900 text-amber-300 font-bold">2 PENDING SWEEPS</span>
          </div>
          <div className="space-y-2 text-xs">
            <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between items-center">
              <div>
                <div className="font-bold text-slate-200">Room 412 (Corridor 4-East)</div>
                <div className="text-slate-400 text-[11px]">Requested 12 min ago via SuperApp</div>
              </div>
              <button type="button" className="px-2.5 py-1 rounded btn btn-primary hover:btn btn-primary text-slate-100 font-semibold" data-action="dept-action-scan-tray-qr">
                Scan Tray QR
              </button>
            </div>
            <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between items-center">
              <div>
                <div className="font-bold text-slate-200">Forest Villa V-02 (Veranda)</div>
                <div className="text-slate-400 text-[11px]">Requested 5 min ago via SuperApp</div>
              </div>
              <button type="button" className="btn btn-secondary px-2.5 py-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 font-semibold" data-action="dept-action-dispatch-buggy">
                Dispatch Buggy
              </button>
            </div>
          </div>
        </div>

        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">Tray Retrieval QR Verification</h3>
          <p className="text-xs text-slate-400">
            Scanning the QR code on the thermal tray seals the retrieval timestamp in HotSOS / PMS logs and clears corridor sweep notifications.
          </p>
          <div className="p-3 bg-slate-950 rounded border border-slate-700 font-mono text-xs text-emerald-400">
            LAST SCANNED: TRAY-QR-401-RM1402 (CLEARED 11:15 TRT BY RUNNER EMRE)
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
            <div className="font-bold text-slate-200 text-sm">Sunset Lounge & Vitamin Bar</div>
            <div className="text-xs text-slate-400 mt-0.5">Outlet Code: OUT-BAR-02</div>
          </div>
          <div className="text-xs space-y-1 text-slate-300">
            <div>Tax Mapping: Food 10% | Alcohol 20% | Tobacco 20%</div>
            <div>Currency: TRY (Primary) / EUR (Display)</div>
          </div>
        </div>

        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">TAPDK Banderole Registry</h3>
          <div className="space-y-1.5 text-xs">
            <div className="p-2 bg-slate-900 rounded border border-slate-700">
              <span className="text-slate-400">Yeni Rakı Âlâ 70cl:</span>
              <div className="font-mono text-emerald-400 mt-0.5">TR-2026-TAPDK-991204 (Active)</div>
            </div>
            <div className="p-2 bg-slate-900 rounded border border-slate-700">
              <span className="text-slate-400">Chivas Regal 12Y 100cl:</span>
              <div className="font-mono text-emerald-400 mt-0.5">TR-2026-TAPDK-441829 (Active)</div>
            </div>
          </div>
        </div>

        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">Draft Flow-Meter Telemetry</h3>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <div className="text-xs text-slate-400">Efes Pilsen Keg 50L #04</div>
            <div className="font-mono font-bold text-slate-100 text-base mt-1">48.2 L Poured / 47.5 L Sold</div>
            <div className="text-xs text-emerald-400 mt-1">Pour Cost: 18.2% (Target: &lt; 20%)</div>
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
              <td className="py-2 font-bold text-slate-200">Dana Antrikot Izgara (250g)</td>
              <td className="py-2">Main Kitchen</td>
              <td className="py-2 font-mono">680.00 TRY</td>
              <td className="py-2 font-mono">544.00 TRY</td>
              <td className="py-2 font-mono text-amber-400">Supplement 250.00 TRY</td>
              <td className="py-2 font-mono">578.00 TRY</td>
              <td className="py-2 font-mono text-slate-300">KDS-GRILL-01</td>
            </tr>
            <tr>
              <td className="py-2 font-bold text-slate-200">Efes Pilsen Draft 50cl</td>
              <td className="py-2">Beverage</td>
              <td className="py-2 font-mono">180.00 TRY</td>
              <td className="py-2 font-mono">140.00 TRY</td>
              <td className="py-2 font-mono text-emerald-400">0.00 TRY (Included)</td>
              <td className="py-2 font-mono">153.00 TRY</td>
              <td className="py-2 font-mono text-slate-300">PRN-BAR-LOBBY</td>
            </tr>
            <tr>
              <td className="py-2 font-bold text-slate-200">Termal Haşhaşlı Tatlı</td>
              <td className="py-2">Pastry</td>
              <td className="py-2 font-mono">190.00 TRY</td>
              <td className="py-2 font-mono">160.00 TRY</td>
              <td className="py-2 font-mono text-emerald-400">0.00 TRY (Included)</td>
              <td className="py-2 font-mono">161.50 TRY</td>
              <td className="py-2 font-mono text-slate-300">KDS-PASTRY-01</td>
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
          <div className="text-xl font-bold text-slate-100 mt-1">148500.00 TRY</div>
          <div className="text-[11px] text-slate-400 mt-0.5">384 Transactions</div>
        </div>
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 font-semibold uppercase">Package Allowance Drawdown</div>
          <div className="text-xl font-bold text-slate-100 mt-1">62400.00 TRY</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Meal-Plan AI/HB Billed</div>
        </div>
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 font-semibold uppercase">EFT-POS & Cash</div>
          <div className="text-xl font-bold text-slate-100 mt-1">62000.00 TRY</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Cards: 58200.00 | Cash: 3800.00</div>
        </div>
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 font-semibold uppercase">Internal Dept Chargeback</div>
          <div className="text-xl font-bold text-slate-100 mt-1">24100.00 TRY</div>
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
              <td className="py-2 font-semibold text-slate-200">İç Tüketim (Duty Meals)</td>
              <td className="py-2">Kitchen & Stewarding Shift Staff</td>
              <td className="py-2 font-mono text-slate-300">GL 740.12 (Direct Culinary Expense)</td>
              <td className="py-2 font-mono">3450.00 TRY</td>
              <td className="py-2">Exec Sous Chef</td>
              <td className="py-2 text-emerald-400">POSTED</td>
            </tr>
            <tr>
              <td className="py-2 font-semibold text-slate-200">Müdüriyet İkram (Officer Comp)</td>
              <td className="py-2">GM Hosted VIP Delegation Table</td>
              <td className="py-2 font-mono text-slate-300">GL 770.08 (General Administration)</td>
              <td className="py-2 font-mono">1850.00 TRY</td>
              <td className="py-2">General Manager</td>
              <td className="py-2 text-emerald-400">POSTED</td>
            </tr>
            <tr>
              <td className="py-2 font-semibold text-slate-200">OPC Devremülk Sales Tour Gift</td>
              <td className="py-2">Timeshare Presentation Complimentary Lunch</td>
              <td className="py-2 font-mono text-amber-400">GL 760.15 (Sales & Marketing OPC)</td>
              <td className="py-2 font-mono">4200.00 TRY</td>
              <td className="py-2">Sales Dir Canan K.</td>
              <td className="py-2 text-emerald-400">POSTED</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Pre/Post Fire Voids Audit */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700">
        <h3 className="text-sm font-semibold text-slate-200 mb-2">Manager Voids & Spoilage Write-Offs</h3>
        <div className="space-y-2 text-xs">
          <div className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between items-center">
            <div>
              <span className="font-bold text-slate-200">Pre-Fire Void (Table 12 - Mistake Entry)</span>
              <div className="text-slate-400 text-[11px]">2x Dana Antrikot cancelled before kitchen firing | Waiter: Ali K.</div>
            </div>
            <div className="text-right font-mono">
              <span className="text-slate-300">1360.00 TRY</span>
              <div className="text-[10px] text-emerald-400">Zero Food Waste</div>
            </div>
          </div>
          <div className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between items-center">
            <div>
              <span className="font-bold text-slate-200">Post-Fire Kitchen Spoilage (Table 04 - Overcooked)</span>
              <div className="text-slate-400 text-[11px]">1x Kuzu İncik remade | Chef Auth: Mehmet Usta</div>
            </div>
            <div className="text-right font-mono">
              <span className="text-rose-400">420.00 TRY</span>
              <div className="text-[10px] text-amber-400">Logged in WMS-07 Waste</div>
            </div>
          </div>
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
          <div className="text-2xl font-bold text-slate-100 mt-1">412.50 TRY</div>
          <div className="text-xs text-emerald-400 mt-1">-5.2% vs Budget (435.00 TRY)</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Total F&B Cost Today</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">222750.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">Food: 172000.00 | Beverage: 50750.00</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Dining Headcount</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">540 Occupied Guests</div>
          <div className="text-xs text-slate-400 mt-1">Main Buffet: 440 | A-la-Carte: 100</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Buffet GN 1/1 Pans Issued</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">64 Full Pans</div>
          <div className="text-xs text-slate-400 mt-1">Waste Loss: 3.2% (Low)</div>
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
              <td className="py-2 font-bold text-slate-200">TR Domestic Leisure & Thermal</td>
              <td className="py-2 font-mono">240</td>
              <td className="py-2 font-mono">310.00 TRY</td>
              <td className="py-2 font-mono">85.00 TRY</td>
              <td className="py-2 font-mono font-bold text-emerald-400">395.00 TRY</td>
              <td className="py-2 font-mono">420.00 TRY</td>
              <td className="py-2 text-emerald-400">-5.9%</td>
            </tr>
            <tr>
              <td className="py-2 font-bold text-slate-200">DE / DACH Medical Spa & Cure</td>
              <td className="py-2 font-mono">150</td>
              <td className="py-2 font-mono">345.00 TRY</td>
              <td className="py-2 font-mono">95.00 TRY</td>
              <td className="py-2 font-mono font-bold text-emerald-400">440.00 TRY</td>
              <td className="py-2 font-mono">450.00 TRY</td>
              <td className="py-2 text-emerald-400">-2.2%</td>
            </tr>
            <tr>
              <td className="py-2 font-bold text-slate-200">GCC Health Tourism VIP</td>
              <td className="py-2 font-mono">60</td>
              <td className="py-2 font-mono">380.00 TRY</td>
              <td className="py-2 font-mono">85.00 TRY</td>
              <td className="py-2 font-mono font-bold text-amber-400">465.00 TRY</td>
              <td className="py-2 font-mono">480.00 TRY</td>
              <td className="py-2 text-emerald-400">-3.1%</td>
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
            Devremülk (Timeshare) 15% Owner Discount Active
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <div className="font-bold text-slate-200">Afyon Hakiki Manda Kaymağı (200g)</div>
            <div className="text-slate-400 mt-0.5">EAN: 8690504100128</div>
            <div className="font-mono text-emerald-400 font-bold mt-1">180.00 TRY (Owner: 153.00 TRY)</div>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <div className="font-bold text-slate-200">Geleneksel Afyon Vişne Reçeli (450g)</div>
            <div className="text-slate-400 mt-0.5">EAN: 8690504200456</div>
            <div className="font-mono text-emerald-400 font-bold mt-1">120.00 TRY (Owner: 102.00 TRY)</div>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <div className="font-bold text-slate-200">Şifalı Termal Kükürtlü Sabun (3'lü Paket)</div>
            <div className="text-slate-400 mt-0.5">EAN: 8690504300789</div>
            <div className="font-mono text-emerald-400 font-bold mt-1">95.00 TRY (Owner: 80.75 TRY)</div>
          </div>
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
        turnstileHeadcount={280}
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
          <div className="text-2xl font-bold text-slate-100 mt-1">620 Covers</div>
          <div className="text-xs text-slate-400 mt-1">92% AI / HB Buffet</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Tomorrow Lunch</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">310 Covers</div>
          <div className="text-xs text-slate-400 mt-1">Snack & A-la-Carte</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Tomorrow Dinner</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">740 Covers</div>
          <div className="text-xs text-slate-400 mt-1">450 Buffet + 290 A-la-Carte</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Banquet / BEO Covers</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">250 Covers</div>
          <div className="text-xs text-slate-400 mt-1">Cardiology Summit Gala</div>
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
              <td className="py-2 font-mono text-slate-300">Hot Main Line</td>
              <td className="py-2 font-bold text-slate-200">Kuzu Gerdan & İncik (Fresh Halal)</td>
              <td className="py-2 font-mono">180 kg</td>
              <td className="py-2 font-mono">78% (Bone loss 22%)</td>
              <td className="py-2 font-mono font-bold text-emerald-400">230.8 kg Pull</td>
              <td className="py-2 font-mono">142.50 TRY</td>
              <td className="py-2 text-slate-400">None</td>
            </tr>
            <tr>
              <td className="py-2 font-mono text-emerald-400">Cold Larder</td>
              <td className="py-2 font-bold text-slate-200">Ezine Peyniri & Organik Yeşillik</td>
              <td className="py-2 font-mono">65 kg</td>
              <td className="py-2 font-mono">94%</td>
              <td className="py-2 font-mono font-bold text-emerald-400">69.1 kg Pull</td>
              <td className="py-2 font-mono">48.20 TRY</td>
              <td className="py-2 text-amber-300 font-semibold">Milk (Lactose)</td>
            </tr>
            <tr>
              <td className="py-2 font-mono text-slate-300">Pastry & Bakery</td>
              <td className="py-2 font-bold text-slate-200">Afyon Haşhaş Ezmesi & Un</td>
              <td className="py-2 font-mono">45 kg</td>
              <td className="py-2 font-mono">98%</td>
              <td className="py-2 font-mono font-bold text-emerald-400">46.0 kg Pull</td>
              <td className="py-2 font-mono">32.00 TRY</td>
              <td className="py-2 text-slate-300 font-semibold">Gluten, Sesame</td>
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
          <span className="px-2.5 py-1 rounded text-xs font-mono font-bold bg-slate-900 text-slate-100 border border-slate-700">
            ISOLATION PROTOCOL ACTIVE
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-2.5 bg-slate-900/80 rounded border border-slate-700">
            <span className="text-slate-400">Guest & Location:</span>
            <div className="font-bold text-slate-100 mt-0.5">Elena Rostova (Room 2208, Table 18)</div>
            <div className="text-slate-300 font-semibold mt-0.5">Severe Peanut & Sesame Anaphylaxis</div>
          </div>
          <div className="p-2.5 bg-slate-900/80 rounded border border-slate-700">
            <span className="text-slate-400">Station Sterilization Status:</span>
            <div className="font-bold text-emerald-400 mt-0.5">PURPLE SANITIZED CUTTING BOARD #3</div>
            <div className="text-slate-300 mt-0.5">Dedicated virgin fryer oil verified</div>
          </div>
          <div className="p-2.5 bg-slate-900/80 rounded border border-slate-700 flex flex-col justify-between">
            <span className="text-slate-400">Sous-Chef Sign-off:</span>
            <div className="font-bold text-emerald-300 mt-0.5">APPROVED: İBRAHİM KAYA (11:22 TRT)</div>
            <button type="button" className="btn btn-secondary mt-1 py-1 px-2 bg-slate-700 hover:btn btn-primary rounded text-[11px] font-semibold text-slate-100" data-action="dept-action-print-purple-isolation-pass-ticket">
              Print Purple Isolation Pass Ticket
            </button>
          </div>
        </div>
      </div>

      {/* Buffet Pan Counter & 1-Tap Refills */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">
            Live Open-Buffet Chafing Dish Pan Telemetry (GN 1/1)
          </h3>
          <span className="text-xs text-slate-400 font-mono">Headcount Influx: +42 covers last 15 min</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700 space-y-2">
            <div className="flex justify-between items-center">
              <span className="font-bold text-slate-200">Pan #01: Kuzu Gerdan Güveç</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-900 text-emerald-300 font-mono">70% FULL</span>
            </div>
            <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
              <div className="bg-emerald-500 h-full w-[70%]" />
            </div>
            <div className="text-slate-400 text-[11px]">Core Chafing Temp: 74.5°C | Pan Age: 25 min</div>
          </div>

          <div className="p-3 bg-slate-900 rounded border border-slate-700 space-y-2">
            <div className="flex justify-between items-center">
              <span className="font-bold text-slate-200">Pan #02: Levrek Buğulama</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 font-mono">18% CRITICAL</span>
            </div>
            <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
              <div className="bg-amber-500 h-full w-[18%]" />
            </div>
            <button type="button" className="w-full py-1.5 btn btn-primary rounded text-slate-900 font-bold text-xs" data-action="dept-action-1-tap-request-kitchen-refill-gn-1-1">
              1-Tap Request Kitchen Refill (GN 1/1)
            </button>
          </div>

          <div className="p-3 bg-slate-900 rounded border border-slate-700 space-y-2">
            <div className="flex justify-between items-center">
              <span className="font-bold text-slate-200">Pan #03: Kıymalı Su Böreği</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-900 text-emerald-300 font-mono">60% FULL</span>
            </div>
            <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
              <div className="bg-emerald-500 h-full w-[60%]" />
            </div>
            <div className="text-slate-400 text-[11px]">Core Chafing Temp: 68.2°C | Pan Age: 15 min</div>
          </div>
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
            Multi-Tier Recipe BOM Tree: Dana Bonfile Trüflü Patates Püresi ile
          </h3>
          <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-900 text-emerald-300">
            Portion Cost: 185.40 TRY | Menu Price: 650.00 TRY | Cost %: 28.52%
          </span>
        </div>
        <div className="space-y-2 text-xs">
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between items-center">
            <div>
              <span className="font-bold text-slate-200">Level 0 (Finished Dish): Dana Bonfile (220g)</span>
              <div className="text-slate-400 text-[11px]">Cooked to order (Grill Station) | 14-Allergens: Milk (in purée)</div>
            </div>
            <span className="font-mono text-slate-300">Total BOM Cost: 185.40 TRY</span>
          </div>

          <div className="pl-6 space-y-2 border-l-2 border-slate-700">
            <div className="p-2 bg-slate-900/80 rounded border border-slate-700 flex justify-between items-center">
              <div>
                <span className="font-semibold text-slate-200">Level 1 Sub-Recipe: Dana Demi-Glace Sos (50 ml)</span>
                <div className="text-slate-400 text-[11px]">Central Kitchen 24h bone simmer | Yield: 68%</div>
              </div>
              <span className="font-mono text-slate-300">Sub-BOM: 28.40 TRY</span>
            </div>
            <div className="p-2 bg-slate-900/80 rounded border border-slate-700 flex justify-between items-center">
              <div>
                <span className="font-semibold text-slate-200">Level 1 Sub-Recipe: Trüflü Patates Püresi (120 g)</span>
                <div className="text-slate-400 text-[11px]">Agria potato, butter, cream, truffle oil | Yield: 85%</div>
              </div>
              <span className="font-mono text-slate-300">Sub-BOM: 34.00 TRY</span>
            </div>
            <div className="p-2 bg-slate-900/80 rounded border border-slate-700 flex justify-between items-center">
              <div>
                <span className="font-semibold text-slate-200">Level 1 Raw Cut: Prime Dana Tenderloin Cleaned (220 g)</span>
                <div className="text-slate-400 text-[11px]">Fabricated from carcass (WMS-06) | Butchery Yield: 72%</div>
              </div>
              <span className="font-mono text-slate-300">Cut Cost: 123.00 TRY</span>
            </div>
          </div>
        </div>
      </div>

      {/* BCG Menu Engineering & Central Production Dispatch */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">BCG Menu Engineering Matrix</h3>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
              <div className="font-bold text-emerald-300">STARS (High Pop / High Margin)</div>
              <div className="text-slate-300 mt-1">Dana Bonfile, Kuzu İncik, Afyon Sucuk Izgara</div>
            </div>
            <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
              <div className="font-bold text-slate-100">PLOWHORSES (High Pop / Low Margin)</div>
              <div className="text-slate-300 mt-1">Açık Büfe Köfte, Tavuk Şiş, Karışık Pide</div>
            </div>
            <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
              <div className="font-bold text-amber-300">PUZZLES (Low Pop / High Margin)</div>
              <div className="text-slate-300 mt-1">Ördek Konfi, Deniz Mahsulleri Güveç</div>
            </div>
            <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
              <div className="font-bold text-rose-300">DOGS (Low Pop / Low Margin)</div>
              <div className="text-slate-300 mt-1">Revani Mini Cup (Marked for redesign)</div>
            </div>
          </div>
        </div>

        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">Central Kitchen Requisition Dispatch</h3>
          <p className="text-xs text-slate-400">
            Dispatch central batch production orders (Merkez Mutfak) directly to outlet satellite kitchens.
          </p>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700 text-xs space-y-1">
            <div className="flex justify-between font-bold text-slate-200">
              <span>Batch #CK-2026-88: 50L Demi-Glace</span>
              <span className="text-emerald-400">READY TO DISPATCH</span>
            </div>
            <div className="text-slate-400 text-[11px]">Destinations: Steakhouse (30L), Room Service (20L)</div>
          </div>
          <button type="button" className="w-full py-2 btn btn-primary rounded text-xs font-semibold text-slate-100" data-action="dept-action-dispatch-batch-to-outlets">
            Dispatch Batch to Outlets
          </button>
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
            Live Carcass Fabrication Breakdown: Afyon Dana Karkas #LOT-2026-992
          </h3>
          <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-900 text-slate-300">
            Hanging Gross Weight: 284.5 kg | Fabricated Yield: 74.2%
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Prime Cuts (Bonfile/Antrikot/Kontrfile)</span>
            <div className="font-mono font-bold text-emerald-400 mt-1">42.8 kg (15.0%)</div>
            <div className="text-slate-400 mt-0.5">Allocated Unit Cost: 580.00 TRY/kg</div>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Roasting & Braising (Gerdan/Kol/Tranç)</span>
            <div className="font-mono font-bold text-slate-100 mt-1">98.5 kg (34.6%)</div>
            <div className="text-slate-400 mt-0.5">Allocated Unit Cost: 380.00 TRY/kg</div>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Ground Meat & Trimmings (Kıyma)</span>
            <div className="font-mono font-bold text-amber-400 mt-1">69.7 kg (24.5%)</div>
            <div className="text-slate-400 mt-0.5">Allocated Unit Cost: 310.00 TRY/kg</div>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Soup Bones & Tallow Fat (By-Products)</span>
            <div className="font-mono font-bold text-slate-100 mt-1">73.5 kg (25.8%)</div>
            <div className="text-slate-400 mt-0.5">Transferred to Stock Simmer</div>
          </div>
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
          <span className="text-xs px-2 py-0.5 rounded bg-slate-900 text-emerald-300 font-mono">
            Ministry Audit Ready: 100% Jar Seals Valid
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
              <td className="py-2 font-mono font-bold text-slate-100">SN-2026-1112-01</td>
              <td className="py-2 font-bold text-slate-200">Kuzu Gerdan Güveç</td>
              <td className="py-2">Lunch Buffet</td>
              <td className="py-2 font-mono text-emerald-400">74.2°C</td>
              <td className="py-2">Dyt. Selin Vural</td>
              <td className="py-2 font-mono text-slate-300">2026-11-15 12:45 TRT</td>
              <td className="py-2 font-mono">Box A - Slot 04</td>
            </tr>
            <tr>
              <td className="py-2 font-mono font-bold text-slate-100">SN-2026-1112-02</td>
              <td className="py-2 font-bold text-slate-200">Tavuk Külbastı</td>
              <td className="py-2">Lunch Buffet</td>
              <td className="py-2 font-mono text-emerald-400">76.5°C</td>
              <td className="py-2">Dyt. Selin Vural</td>
              <td className="py-2 font-mono text-slate-300">2026-11-15 12:50 TRT</td>
              <td className="py-2 font-mono">Box A - Slot 05</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Cold-Room HACCP Telemetry & Sustainability Waste Log */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">HACCP Cold-Room IoT Telemetry</h3>
          <div className="space-y-2 text-xs">
            <div className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
              <span>Walk-In Meat Chiller #01</span>
              <span className="font-mono text-emerald-400 font-bold">+2.1°C (Par: 0..+4°C)</span>
            </div>
            <div className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
              <span>Walk-In Fish Chiller #02</span>
              <span className="font-mono text-emerald-400 font-bold">+1.4°C (Par: 0..+2°C)</span>
            </div>
            <div className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
              <span>Main Deep Freezer #01</span>
              <span className="font-mono text-emerald-400 font-bold">-21.5°C (Par: &lt; -18°C)</span>
            </div>
            <div className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
              <span>Blast Chiller Rapid Cycle</span>
              <span className="font-mono text-emerald-400 font-bold">+65°C to +3°C in 88 min (PASSED)</span>
            </div>
          </div>
        </div>

        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">Daily Food Waste Weight & Sustainability KPI</h3>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="p-2 bg-slate-900 rounded border border-slate-700">
              <span className="text-slate-400">Prep Waste:</span>
              <div className="font-mono font-bold text-slate-200 mt-1">18.6 kg</div>
            </div>
            <div className="p-2 bg-slate-900 rounded border border-slate-700">
              <span className="text-slate-400">Buffet Residual:</span>
              <div className="font-mono font-bold text-amber-400 mt-1">32.4 kg</div>
            </div>
            <div className="p-2 bg-slate-900 rounded border border-slate-700">
              <span className="text-slate-400">Plate Scrapings:</span>
              <div className="font-mono font-bold text-rose-400 mt-1">24.1 kg</div>
            </div>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700 text-xs">
            <div className="flex justify-between items-center font-bold">
              <span>Waste Metric: 0.139 kg / Cover</span>
              <span className="text-emerald-400">13.1% BELOW BENCHMARK</span>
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
            STATUTORY 82°C SANITIZATION VERIFIED
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Flight Machine 01 (Main Culinary)</span>
            <div className="font-mono font-bold text-emerald-400 text-base mt-1">Wash: 66°C | Rinse: 84.8°C</div>
            <div className="text-slate-400 text-[11px] mt-0.5">Ecolab Solid Power XL Dosing: 2.4 ml/rack</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Undercounter Glasswasher 02 (Bar)</span>
            <div className="font-mono font-bold text-emerald-400 text-base mt-1">Wash: 62°C | Rinse: 83.2°C</div>
            <div className="text-slate-400 text-[11px] mt-0.5">Rinse-Aid Neutralizer: 1.1 ml/rack</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Pot & Pan Washer 03 (Butchery)</span>
            <div className="font-mono font-bold text-emerald-400 text-base mt-1">Wash: 71°C | Rinse: 86.0°C</div>
            <div className="text-slate-400 text-[11px] mt-0.5">Heavy-Duty Degreaser Dosing: Active</div>
          </div>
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
              <td className="py-2 font-bold text-slate-200">Glassware</td>
              <td className="py-2">Bormioli Rocco Wine Goblet (45cl)</td>
              <td className="py-2 font-mono">1200 pcs</td>
              <td className="py-2 font-mono text-emerald-400">1142 pcs</td>
              <td className="py-2 font-mono text-rose-400 font-bold">14 pcs</td>
              <td className="py-2 font-mono">85.00 TRY</td>
              <td className="py-2 font-mono text-slate-300">GL 740.18 (Main F&B)</td>
            </tr>
            <tr>
              <td className="py-2 font-bold text-slate-200">Porcelain</td>
              <td className="py-2">Bonna Gourmet Flat Plate (27cm)</td>
              <td className="py-2 font-mono">2400 pcs</td>
              <td className="py-2 font-mono text-emerald-400">2384 pcs</td>
              <td className="py-2 font-mono text-rose-400 font-bold">6 pcs</td>
              <td className="py-2 font-mono">145.00 TRY</td>
              <td className="py-2 font-mono text-slate-300">GL 740.18 (Buffet)</td>
            </tr>
            <tr>
              <td className="py-2 font-bold text-slate-200">Silverware</td>
              <td className="py-2">Hisar Elegant Table Fork 18/10</td>
              <td className="py-2 font-mono">3500 pcs</td>
              <td className="py-2 font-mono text-emerald-400">3488 pcs</td>
              <td className="py-2 font-mono text-amber-400 font-bold">12 missing</td>
              <td className="py-2 font-mono">75.00 TRY</td>
              <td className="py-2 font-mono text-slate-300">GL 740.18 (Banquet)</td>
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
export const Spa01ThermalGanttScreen: FC = () => {
  return (
    <div data-testid="screen-SPA-01" className="dept-screen-wrapper v2-canvas v2-theme-thermal">
      {/* Atelier v2 Compact Single-Row Command Hero */}
      <header className="v2-hero">
        <div className="v2-hero-heading">
          <div className="v2-eyebrow-row">
            <span className="v2-code-pill">SPA-01</span>
            <span className="v2-status-pill v2-status-pill--ok">
              <span aria-hidden="true">●</span> GIST Overlap Lock Active
            </span>
            <span className="v2-status-pill v2-status-pill--warn">
              <span aria-hidden="true">◔</span> 25m Hydro-Sanitization Enforced
            </span>
          </div>
          <h1 className="v2-hero-title">Thermal Spa &amp; Aile Banyosu Schedule</h1>
          <p className="v2-hero-subtitle">
            5D multi-venue cabin, therapist &amp; private thermal bath Gantt with automated drain, UV/ozone, and refill buffers.
          </p>
        </div>

        <div className="v2-action-bar">
          <button
            type="button"
            data-action="complete-25m-turnaround"
            data-screen-code="SPA-01"
            data-cabin-code="CABIN-01"
            className="v2-btn"
          >
            ✓ Complete 25m Turnaround
          </button>
          <button
            type="button"
            data-action="book-5d-spa-slot"
            data-screen-code="SPA-01"
            data-cabin-code="CABIN-01"
            className="v2-btn v2-btn--primary"
          >
            + Book 5D Spa Slot
          </button>
        </div>
      </header>

      {/* Atelier v2 4-Tile Thermal KPI Strip */}
      <section className="v2-kpi-grid" aria-label="Thermal Spa Live Metrics">
        <div className="v2-kpi-card v2-kpi-card--copper">
          <span className="v2-kpi-label">Active Thermal Suites</span>
          <span className="v2-kpi-value">3 / 3</span>
          <span className="v2-kpi-meta">Sultan · Hürrem · Köroğlu</span>
        </div>
        <div className="v2-kpi-card v2-kpi-card--emerald">
          <span className="v2-kpi-label">Open Slots Today</span>
          <span className="v2-kpi-value">6</span>
          <span className="v2-kpi-meta">Click any green block to book</span>
        </div>
        <div className="v2-kpi-card v2-kpi-card--amber">
          <span className="v2-kpi-label">25m Sanitization Queue</span>
          <span className="v2-kpi-value">3</span>
          <span className="v2-kpi-meta">Drain · UV/Ozone · Geothermal refill</span>
        </div>
        <div className="v2-kpi-card v2-kpi-card--rose">
          <span className="v2-kpi-label">Natural Spring Temp</span>
          <span className="v2-kpi-value">40.5°C</span>
          <span className="v2-kpi-meta">pH 7.3 · Free Cl 1.85 ppm</span>
        </div>
      </section>

      {/* Hero Interactive 5D Scheduling Gantt (Sticky Semantic Responsive Table) */}
      <section data-testid="spa-01-interactive-gantt" className="v2-panel">
        <div className="v2-panel-head">
          <div>
            <h2 className="v2-panel-title">5D Thermal Cabin &amp; Aile Banyosu Live Gantt</h2>
            <p className="v2-panel-desc">
              Green slots book immediately via PostgreSQL GIST lock; amber buffers complete the 25-minute sanitization turnaround.
            </p>
          </div>
          <div className="v2-eyebrow-row">
            <span className="v2-status-pill v2-status-pill--ok"><span aria-hidden="true">+</span> Available</span>
            <span className="v2-status-pill v2-status-pill--warn"><span aria-hidden="true">✓</span> 25m Sanitize</span>
            <span className="v2-status-pill"><span aria-hidden="true">●</span> Booked</span>
          </div>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-label="5D Thermal Cabin Scheduling Gantt"
          className="v2-table-region"
        >
          <table className="v2-table">
            <thead>
              <tr>
                <th scope="col">Thermal Cabin / Suite</th>
                <th scope="col">10:00 – 11:00</th>
                <th scope="col">11:30 – 12:30</th>
                <th scope="col">13:00 – 14:00</th>
                <th scope="col">14:30 – 15:30</th>
              </tr>
            </thead>
            <tbody>
              {[
                {
                  cabin: 'CABIN-01',
                  label: 'Sultan Aile Banyosu #1',
                  temp: '40.5°C',
                  slots: [
                    { time: '10:00', state: 'BOOKED', guest: 'Selin Kaya · Suite 402' },
                    { time: '11:30', state: 'CLEANING', guest: '25m Hydro-Sanitize' },
                    { time: '13:00', state: 'AVAILABLE', guest: 'Book 13:00' },
                    { time: '14:30', state: 'AVAILABLE', guest: 'Book 14:30' },
                  ],
                },
                {
                  cabin: 'CABIN-02',
                  label: 'Hürrem VIP Termal Havuz',
                  temp: '39.0°C',
                  slots: [
                    { time: '10:00', state: 'AVAILABLE', guest: 'Book 10:00' },
                    { time: '11:30', state: 'BOOKED', guest: 'Mehmet Demir · Villa 308' },
                    { time: '13:00', state: 'CLEANING', guest: '25m Hydro-Sanitize' },
                    { time: '14:30', state: 'AVAILABLE', guest: 'Book 14:30' },
                  ],
                },
                {
                  cabin: 'CABIN-03',
                  label: 'Köroğlu Hammam Suite #3',
                  temp: '41.0°C',
                  slots: [
                    { time: '10:00', state: 'CLEANING', guest: '25m Hydro-Sanitize' },
                    { time: '11:30', state: 'AVAILABLE', guest: 'Book 11:30' },
                    { time: '13:00', state: 'AVAILABLE', guest: 'Book 13:00' },
                    { time: '14:30', state: 'BOOKED', guest: 'FTR Clinic Group #4' },
                  ],
                },
              ].map((row) => (
                <tr key={row.cabin} data-testid={`gantt-row-${row.cabin}`}>
                  <th scope="row">
                    <div>{row.label}</div>
                    <div style="font-size:11px;font-weight:500;color:var(--v2-text-muted);font-family:var(--font-mono);">
                      {row.cabin} · {row.temp}
                    </div>
                  </th>
                  {row.slots.map((slot) => (
                    <td key={`${row.cabin}-${slot.time}`}>
                      {slot.state === 'AVAILABLE' ? (
                        <button
                          type="button"
                          data-action="book-5d-spa-slot"
                          data-screen-code="SPA-01"
                          data-cabin-code={row.cabin}
                          data-slot-time={slot.time}
                          className="v2-slot-btn v2-slot-btn--available"
                        >
                          <span aria-hidden="true">+</span> {slot.guest}
                        </button>
                      ) : slot.state === 'CLEANING' ? (
                        <button
                          type="button"
                          data-action="complete-25m-turnaround"
                          data-screen-code="SPA-01"
                          data-cabin-code={row.cabin}
                          data-slot-time={slot.time}
                          className="v2-slot-btn v2-slot-btn--cleaning"
                        >
                          <span aria-hidden="true">✓</span> {slot.guest}
                        </button>
                      ) : (
                        <div className="v2-slot-booked" title={slot.guest}>
                          <span aria-hidden="true">●</span> {slot.guest}
                        </div>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Progressive Disclosure: Secondary Hubs & Statutory RPC Controls (content-first-noise-reduction) */}
      <details className="v2-disclosure">
        <summary>Department Operations Hub (Spa, Housekeeping, F&amp;B &amp; Clinical Panels)</summary>
        <div className="v2-disclosure-body">
          <DepartmentHubScreens />
        </div>
      </details>

      <details className="v2-disclosure">
        <summary>Advanced RPC Forms, Drawers &amp; Benchmark Metadata (SPA-01)</summary>
        <div className="v2-disclosure-body">
          <CanonicalScreenHeader
            screenCode="SPA-01"
            screenTitle="4D Multi-Venue Spa & Treatment Scheduling Gantt"
            departmentNumber={11}
            departmentName="Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları)"
            competitorBenchmark="Book4Time / TAC / ElektraWeb *Spa*"
            formFactor="WORKSPACE"
            targetRoles="Spa Receptionist, Spa Dir, Concierge"
            operationalSummary="Pivotable Gantt (by Cabin, Therapist, or Equipment), shaded turnaround buffer tails, Couples / Multi-Therapist booking, Walk-In Day-Pass folio & Pre-Paid Wristband Top-Up/Refund, and Package Allowance drawdown."
          />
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

      {/* 6 Private Thermal Bath Suites Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Suite 1 */}
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <div className="flex justify-between items-center">
            <span className="font-bold text-slate-100">Suite AB-01 (Sultan Termal)</span>
            <span className="px-2 py-0.5 rounded text-xs bg-slate-900 text-emerald-300 font-bold">OCCUPIED</span>
          </div>
          <div className="text-xs space-y-1 text-slate-300">
            <div>Guests: Dr. Klaus Weber + Family (Room 2104)</div>
            <div>Session: 10:00 - 11:30 | Remaining: 24 min</div>
            <div className="font-mono text-emerald-400">Natural Spring Basin Temp: 41.2°C</div>
          </div>
          <button type="button" className="btn btn-secondary w-full py-1.5 bg-slate-700 hover:bg-slate-600 rounded text-xs text-slate-200 font-semibold" data-action="dept-action-session-details-extension">
            Session Details & Extension
          </button>
        </div>

        {/* Suite 2 */}
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <div className="flex justify-between items-center">
            <span className="font-bold text-slate-100">Suite AB-02 (Hürrem Hamam)</span>
            <span className="px-2 py-0.5 rounded text-xs bg-slate-900 text-amber-300 font-bold">DRAIN & CLEAN</span>
          </div>
          <div className="text-xs space-y-1 text-slate-300">
            <div>Attendant: Fatma K. | Started: 11:05 TRT</div>
            <div className="text-amber-300 font-semibold">UV / Ozone Automated Sanitization Active</div>
            <div className="font-mono text-slate-400">Drain ETA: 8 min remaining</div>
          </div>
          <button type="button" className="w-full py-1.5 btn btn-primary hover:btn btn-primary rounded text-xs text-slate-100 font-semibold" data-action="dept-action-advance-state-refill-spring">
            Advance State: Refill Spring
          </button>
        </div>

        {/* Suite 3 */}
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <div className="flex justify-between items-center">
            <span className="font-bold text-slate-100">Suite AB-03 (Şifa Termal)</span>
            <span className="px-2 py-0.5 rounded text-xs bg-slate-900 text-slate-100 font-bold">REFILLING</span>
          </div>
          <div className="text-xs space-y-1 text-slate-300">
            <div>Filling Natural 42°C Mineral Water (85%)</div>
            <div>Automated Level Sensor: 8 min to full</div>
            <div className="font-mono text-slate-300">Next Guest: Room 1308 (12:00)</div>
          </div>
          <button type="button" className="w-full py-1.5 btn btn-primary hover:btn btn-primary rounded text-xs text-slate-100 font-semibold" data-action="dept-action-mark-ready-for-inspection">
            Mark Ready for Inspection
          </button>
        </div>

        {/* Suite 4 */}
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <div className="flex justify-between items-center">
            <span className="font-bold text-slate-100">Suite AB-04 (Frigya Mermer)</span>
            <span className="px-2 py-0.5 rounded text-xs bg-slate-900 text-emerald-400 font-bold border border-slate-700">READY</span>
          </div>
          <div className="text-xs space-y-1 text-slate-300">
            <div>Inspected & Sealed by Supervisor Leyla</div>
            <div>Water Temp: 41.5°C | Ozone Certified</div>
            <div className="text-emerald-400 font-semibold">Available for Walk-In / Booking</div>
          </div>
          <button type="button" className="w-full py-1.5 btn btn-primary rounded text-xs text-slate-100 font-semibold" data-action="dept-action-assign-walk-in-guest-kbs-check">
            Assign Walk-In Guest (KBS Check)
          </button>
        </div>

        {/* Suite 5 */}
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <div className="flex justify-between items-center">
            <span className="font-bold text-slate-100">Suite AB-05 (Afyon Konak)</span>
            <span className="px-2 py-0.5 rounded text-xs bg-slate-900 text-slate-100 font-bold">RESERVED</span>
          </div>
          <div className="text-xs space-y-1 text-slate-300">
            <div>Reserved for Dr. Ahmet Tanır (12:30 TRT)</div>
            <div>KBS Identity Verified: TCKK Optical Scan</div>
            <div className="text-slate-400">Rate: 1850.00 TRY / 90 min</div>
          </div>
          <button type="button" className="btn btn-secondary w-full py-1.5 bg-slate-700 hover:bg-slate-600 rounded text-xs text-slate-200 font-semibold" data-action="dept-action-view-reservation-folio">
            View Reservation Folio
          </button>
        </div>

        {/* Suite 6 */}
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <div className="flex justify-between items-center">
            <span className="font-bold text-slate-100">Suite AB-06 (Kocatepe VIP)</span>
            <span className="px-2 py-0.5 rounded text-xs bg-slate-700 text-slate-300 font-bold">MAINTENANCE</span>
          </div>
          <div className="text-xs space-y-1 text-slate-300">
            <div>Scheduled Descaling & Filter Backwash</div>
            <div>Work Order: WO-CMMS-9941</div>
            <div className="text-slate-400">Estimated Return: 15:00 TRT</div>
          </div>
          <button type="button" className="btn btn-secondary w-full py-1.5 bg-slate-700 hover:bg-slate-600 rounded text-xs text-slate-200 font-semibold" data-action="dept-action-view-cmms-work-order">
            View CMMS Work Order
          </button>
        </div>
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
        {/* Post-Session Product Recommendations */}
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">
            Therapist Post-Treatment Product Recommendations
          </h3>
          <div className="p-3 bg-slate-900 rounded border border-slate-700 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="font-bold text-slate-200">Guest: Sara Jenkins (Room 1502)</span>
              <span className="text-slate-400 font-mono">Therapist: Leyla K.</span>
            </div>
            <div className="text-slate-300">
              Recommended: Afyon Natural Peloid Mud Tub (500g) + Organic Rose Hydrosol (200ml)
            </div>
            <div className="flex justify-between items-center pt-2 border-t border-slate-800">
              <span className="font-mono text-emerald-400 font-bold">Total: 730.00 TRY</span>
              <button type="button" className="px-3 py-1 btn btn-primary rounded text-slate-100 font-semibold" data-action="dept-action-charge-to-room-folio">
                Charge to Room Folio
              </button>
            </div>
          </div>
        </div>

        {/* Therapist Commission Scoreboard */}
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
                <td className="py-1.5 font-bold text-slate-200">Leyla Kaya (Balneologist)</td>
                <td className="py-1.5">14 sessions</td>
                <td className="py-1.5 font-mono text-emerald-400">3 items (8% fee)</td>
                <td className="py-1.5 font-mono font-bold text-emerald-400">1420.00 TRY</td>
              </tr>
              <tr>
                <td className="py-1.5 font-bold text-slate-200">Mehmet Demir (Master Tellak)</td>
                <td className="py-1.5">18 sessions</td>
                <td className="py-1.5 font-mono text-emerald-400">5 items (8% fee)</td>
                <td className="py-1.5 font-mono font-bold text-emerald-400">1680.00 TRY</td>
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
          <div className="text-2xl font-bold text-slate-100">198 / 300</div>
          <div className="text-xs text-slate-400">Men: 94 / 150 | Women: 104 / 150</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-2">
          <div className="text-xs text-slate-400 uppercase font-semibold">Bathrobes Issued Today</div>
          <div className="text-2xl font-bold text-slate-100">342 Issued</div>
          <div className="text-xs text-slate-400">318 Returned | 24 Active in Cabins</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-2">
          <div className="text-xs text-slate-400 uppercase font-semibold">Unreturned Robe Checkout Lock</div>
          <div className="text-2xl font-bold text-slate-100">750.00 TRY</div>
          <div className="text-xs text-slate-400">Auto-Billed to Folio if Not Returned</div>
        </div>
      </div>

      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">
          UHF-RFID Linen Gate Telemetry & Wristband Interlock
        </h3>
        <div className="p-3 bg-slate-950 rounded border border-slate-700 font-mono text-xs text-emerald-400">
          GATE-02 (SPA MAIN EXIT): DETECTED ROBE #ROBE-TR-9941 (GUEST: ROOM 1204). TOWEL RETURN STATION CONFIRMED.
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
          <span className="text-xs px-2 py-0.5 rounded bg-slate-900 text-emerald-300 font-mono">
            Ministry of Health Compliant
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
              <td className="py-2 font-bold text-slate-200">Thermal Main Spring (Basin 1)</td>
              <td className="py-2 font-mono text-emerald-400">39.5°C</td>
              <td className="py-2 font-mono">1.2 mg/L</td>
              <td className="py-2 font-mono">7.35</td>
              <td className="py-2 font-mono">10:00 TRT</td>
              <td className="py-2 text-emerald-400">SIGNED (Serdar T.)</td>
            </tr>
            <tr>
              <td className="py-2 font-bold text-slate-200">Semi-Olympic Indoor Aqua</td>
              <td className="py-2 font-mono text-emerald-400">27.8°C</td>
              <td className="py-2 font-mono">1.8 mg/L</td>
              <td className="py-2 font-mono">7.20</td>
              <td className="py-2 font-mono">10:05 TRT</td>
              <td className="py-2 text-emerald-400">SIGNED (Serdar T.)</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">
          Turkish Hammam Göbek Taşı (Navel-Stone) Heated Slab Capacity
        </h3>
        <div className="grid grid-cols-4 gap-2 text-xs">
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700 text-center">
            <span className="font-bold text-slate-200">Slab 01 (Men)</span>
            <div className="text-emerald-400 mt-1 font-semibold">Kese-Köpük in progress</div>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700 text-center">
            <span className="font-bold text-slate-200">Slab 02 (Men)</span>
            <div className="text-emerald-400 mt-1 font-semibold">Kese-Köpük in progress</div>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700 text-center">
            <span className="font-bold text-slate-200">Slab 03 (Men)</span>
            <div className="text-slate-400 mt-1">Available (Ready)</div>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700 text-center">
            <span className="font-bold text-slate-200">Slab 04 (Men)</span>
            <div className="text-slate-400 mt-1">Available (Ready)</div>
          </div>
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
        <div className="space-y-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700 space-y-2">
            <div className="flex justify-between items-center">
              <div>
                <span className="font-bold text-slate-100 text-sm">Dr. Klaus Weber (Room 2104)</span>
                <div className="text-slate-400 text-[11px]">14-Day Afyon Thermal Cure Package | Departs in 3 Days</div>
              </div>
              <span className="px-2 py-0.5 rounded bg-slate-900 text-amber-300 font-bold">2 UNBOOKED SLOTS</span>
            </div>
            <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
              <div className="bg-emerald-500 h-full w-[85%]" />
            </div>
            <div className="flex justify-between text-slate-400 text-[11px]">
              <span>12 of 14 sessions completed</span>
              <button type="button" className="btn btn-secondary text-slate-300 hover:underline font-semibold" data-action="dept-action-book-remaining-slots">Book Remaining Slots</button>
            </div>
          </div>

          <div className="p-3 bg-slate-900 rounded border border-slate-700 space-y-2">
            <div className="flex justify-between items-center">
              <div>
                <span className="font-bold text-slate-100 text-sm">Ayşe Yılmaz (Room 1108)</span>
                <div className="text-slate-400 text-[11px]">7-Day Detox & Balneo Pack | Departs in 2 Days</div>
              </div>
              <span className="px-2 py-0.5 rounded bg-slate-900 text-emerald-300 font-bold">ON SCHEDULE</span>
            </div>
            <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
              <div className="bg-emerald-500 h-full w-[71%]" />
            </div>
            <div className="flex justify-between text-slate-400 text-[11px]">
              <span>5 of 7 sessions completed (All scheduled)</span>
              <span>Next: Peloid Mud at 15:00 TRT</span>
            </div>
          </div>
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
              <td className="py-2 font-bold text-slate-200">Leyla Kaya</td>
              <td className="py-2">Female</td>
              <td className="py-2 font-mono text-slate-300">Balneology, Deep Tissue, Lymphatic</td>
              <td className="py-2 font-mono text-emerald-400">180 / 240 min (OK)</td>
              <td className="py-2">09:00 - 17:30</td>
              <td className="py-2"><span className="px-1.5 py-0.5 rounded bg-slate-900 text-slate-300">WOMEN ONLY ZONE</span></td>
            </tr>
            <tr>
              <td className="py-2 font-bold text-slate-200">Burak Tan</td>
              <td className="py-2">Male</td>
              <td className="py-2 font-mono text-slate-300">Medical FTR, Shiatsu, Sports</td>
              <td className="py-2 font-mono text-amber-300">210 / 240 min (Near Cap)</td>
              <td className="py-2">10:00 - 18:30</td>
              <td className="py-2"><span className="px-1.5 py-0.5 rounded bg-slate-900 text-slate-300">MEN ONLY / MIXED</span></td>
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
          <div className="text-xl font-bold text-slate-100 mt-1">184 Members</div>
          <div className="text-xs text-slate-400 mt-0.5">Monthly Fee: 245000.00 TRY total</div>
        </div>
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400">Day-Pass (Günübirlik Termal)</div>
          <div className="text-xl font-bold text-slate-100 mt-1">850.00 TRY / Pax</div>
          <div className="text-xs text-slate-400 mt-0.5">38 Day-Passes Sold Today</div>
        </div>
        <div className="p-3 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400">Poolside VIP Cabanas</div>
          <div className="text-xl font-bold text-slate-100 mt-1">1500.00 TRY / Day</div>
          <div className="text-xs text-slate-400 mt-0.5">7 of 8 Cabanas Occupied</div>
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
          <span className="px-2 py-0.5 rounded text-xs bg-slate-900 text-rose-300 font-bold border border-slate-700">
            HIGH THERMAL CONTRAINDICATION
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Guest:</span>
            <div className="font-bold text-slate-200 mt-0.5">Zeynep Demir (Room 1308)</div>
            <div className="text-rose-400 font-bold mt-1">Blood Pressure: 148 / 92 mmHg (Stage 1)</div>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Interlock Action:</span>
            <div className="text-rose-300 font-semibold mt-0.5">42°C Thermal Basin Bath: BLOCKED</div>
            <div className="text-slate-300 mt-1">Permitted: Gentle Normothermic 34°C Hydro-Jet</div>
          </div>
        </div>
        <div className="p-3 bg-slate-950 rounded border border-slate-700">
          <span className="text-xs text-slate-400">Digital Touchscreen Signature Canvas</span>
          <div className="h-16 flex items-center justify-center font-mono text-xs text-emerald-400 border border-dashed border-slate-700 rounded mt-1">
            [DIGITAL SIGNATURE VERIFIED: ZEYNEP DEMIR 2026-11-12 11:24 TRT]
          </div>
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
              <td className="py-2 font-bold text-slate-200">Afyon Peloid Mud Body Wrap</td>
              <td className="py-2 font-mono">50 min</td>
              <td className="py-2">Wet Hydrotherapy Cabin</td>
              <td className="py-2 font-mono text-amber-300">20 min flush</td>
              <td className="py-2 font-mono text-emerald-400">350g Peloid Mud + 20ml Eucalyptus Oil</td>
            </tr>
            <tr>
              <td className="py-2 font-bold text-slate-200">Ottoman Royal Hammam Kese-Köpük</td>
              <td className="py-2 font-mono">60 min</td>
              <td className="py-2">Turkish Hammam Marble Slab</td>
              <td className="py-2 font-mono text-amber-300">15 min wash</td>
              <td className="py-2 font-mono text-emerald-400">100g Olive Oil Soap + 1 Kese Mitt</td>
            </tr>
            <tr>
              <td className="py-2 font-bold text-slate-200">Deep Tissue Balneo Massage</td>
              <td className="py-2 font-mono">50 min</td>
              <td className="py-2">Dry Massage Cabin</td>
              <td className="py-2 font-mono text-amber-300">15 min air</td>
              <td className="py-2 font-mono text-emerald-400">30ml Organic Argan Oil</td>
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
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700 space-y-1">
            <div className="flex justify-between font-bold text-slate-200">
              <span>Main Thermal Basin A</span>
              <span className="text-emerald-400 font-mono">38 / 50 Bathers (76%)</span>
            </div>
            <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
              <div className="bg-emerald-500 h-full w-[76%]" />
            </div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700 space-y-1">
            <div className="flex justify-between font-bold text-slate-200">
              <span>Panoramic Finnish Sauna</span>
              <span className="text-emerald-400 font-mono">9 / 12 Bathers (75%)</span>
            </div>
            <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
              <div className="bg-emerald-500 h-full w-[75%]" />
            </div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700 space-y-1">
            <div className="flex justify-between font-bold text-slate-200">
              <span>Bio-Thermal Steam Room</span>
              <span className="text-amber-300 font-mono">11 / 12 Bathers (91%)</span>
            </div>
            <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
              <div className="bg-amber-500 h-full w-[91%]" />
            </div>
          </div>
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
              <td className="py-2 font-bold text-slate-200">Lukas Weber (1402)</td>
              <td className="py-2 font-mono">10:00 TRT</td>
              <td className="py-2 font-mono text-slate-300">Peloid Mud 42°C + TENS L4-L5</td>
              <td className="py-2 font-mono text-emerald-400">BP 122/80 | HR 72</td>
              <td className="py-2 font-mono">Session 9 of 14</td>
              <td className="py-2"><span className="px-1.5 py-0.5 rounded bg-slate-900 text-emerald-300 font-bold">READY</span></td>
              <td className="py-2"><button type="button" className="px-2 py-0.5 text-[11px] rounded btn btn-primary hover:btn btn-primary text-slate-100 font-semibold" data-action="dept-action-sign-bill">Sign & Bill</button></td>
            </tr>
            <tr>
              <td className="py-2 font-bold text-slate-200">Svetlana Ivanova (2304)</td>
              <td className="py-2 font-mono">10:45 TRT</td>
              <td className="py-2 font-mono text-slate-300">Underwater Traction & Jet</td>
              <td className="py-2 font-mono text-emerald-400">BP 118/76 | HR 68</td>
              <td className="py-2 font-mono">Session 4 of 10</td>
              <td className="py-2"><span className="px-1.5 py-0.5 rounded bg-slate-900 text-slate-100 font-bold">IN PROGRESS</span></td>
              <td className="py-2"><button type="button" className="btn btn-secondary px-2 py-0.5 text-[11px] rounded bg-slate-700 hover:bg-slate-600 text-slate-200" data-action="dept-action-record-post-bp">Record Post-BP</button></td>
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
              <td className="py-2 font-mono font-bold text-slate-100">Window #3 (Medical)</td>
              <td className="py-2 font-bold text-slate-200">Physiotherapy & Thermal Balneotherapy Package</td>
              <td className="py-2 font-mono text-emerald-400 font-bold">0% KDV (Art. 13/l Code 325)</td>
              <td className="py-2 font-mono">32000.00 TRY (850.00 EUR)</td>
            </tr>
            <tr>
              <td className="py-2 font-mono font-bold text-slate-100">Window #1 (Room)</td>
              <td className="py-2 font-bold text-slate-200">Forest Villa Accommodation (7 Nights)</td>
              <td className="py-2 font-mono text-slate-300">10% KDV + 2% Konaklama Vergisi</td>
              <td className="py-2 font-mono">24000.00 TRY</td>
            </tr>
            <tr>
              <td className="py-2 font-mono font-bold text-amber-400">Window #2 (F&B / Extra)</td>
              <td className="py-2 font-bold text-slate-200">A-la-Carte Steakhouse & Spa Retail</td>
              <td className="py-2 font-mono text-slate-300">10% KDV</td>
              <td className="py-2 font-mono">6500.00 TRY</td>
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
              <td className="py-2 font-mono font-bold text-slate-100">GOP-2026-092</td>
              <td className="py-2 font-bold text-slate-200">Allianz Partners Global (Ref: ALZ-TR-8812)</td>
              <td className="py-2">Fatima Al-Mansoor</td>
              <td className="py-2 font-mono text-emerald-400 font-bold">12500.00 EUR</td>
              <td className="py-2 font-mono">0% (100% Direct)</td>
              <td className="py-2"><span className="px-1.5 py-0.5 rounded bg-slate-900 text-emerald-300 font-bold">PRE-AUTH ACTIVE</span></td>
            </tr>
            <tr>
              <td className="py-2 font-mono font-bold text-slate-100">GOP-2026-104</td>
              <td className="py-2 font-bold text-slate-200">AXA Assistance Deutschland</td>
              <td className="py-2">Lukas Weber</td>
              <td className="py-2 font-mono text-emerald-400 font-bold">8000.00 EUR</td>
              <td className="py-2 font-mono text-amber-300">10% Co-Pay</td>
              <td className="py-2"><span className="px-1.5 py-0.5 rounded bg-slate-900 text-slate-100 font-bold">BILLING STAGED</span></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-2 text-xs">
          <h3 className="text-sm font-semibold text-slate-200">VIP Airport Transfer Logistics</h3>
          <div className="p-2 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Transfer Vehicle:</span>
            <div className="font-bold text-slate-200 mt-0.5">Mercedes Sprinter VIP-01 (Zafer Airport)</div>
            <div className="text-emerald-400 text-[11px] mt-0.5">Hydraulic wheelchair hoist & medical kit equipped</div>
          </div>
        </div>

        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-2 text-xs">
          <h3 className="text-sm font-semibold text-slate-200">Multi-Lingual Medical Interpreter Roster</h3>
          <div className="p-2 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Assigned Interpreters:</span>
            <div className="font-bold text-slate-200 mt-0.5">Leyla Demir (Arabic) | Klaus Becker (German)</div>
            <div className="text-slate-400 text-[11px] mt-0.5">Russian & English on-call 24/7</div>
          </div>
        </div>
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
      case 'SPA-01': baseVNode = <Spa01ThermalGanttScreen />; break;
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
    const hasFooter = baseVNode.children.length >= 2;
    const footerChild = hasFooter ? baseVNode.children[baseVNode.children.length - 1] : null;
    const middleChildren = hasFooter
      ? baseVNode.children.slice(1, -1)
      : baseVNode.children.slice(1);
    const referenceSpecDrawer = (
      <details
        open
        className="dept-reference-spec-drawer mt-4 rounded border border-[#213B5E] bg-[#0A1628]/60 p-3"
        data-testid="dept-reference-spec-drawer"
      >
        <summary className="cursor-pointer text-xs font-semibold text-[#7F92AD]">
          Reference Templates &amp; Field Specifications ({norm})
        </summary>
        <div className="mt-3 space-y-4">{middleChildren}</div>
      </details>
    );

    return {
      ...baseVNode,
      props: {
        ...baseVNode.props,
        'data-testid': `screen-${norm}`,
      },
      children: headerChild
        ? footerChild
          ? [headerChild, footerChild, referenceSpecDrawer]
          : [headerChild, referenceSpecDrawer]
        : [referenceSpecDrawer],
    };
  } finally {
    activeDept09To12LiveState = prevLiveState;
  }
}
