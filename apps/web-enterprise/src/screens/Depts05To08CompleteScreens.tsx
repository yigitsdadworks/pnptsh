import { h, Fragment, stripMarkdownSyntax, humanizeEnum, formatDisplayRef, type VNode, type FC } from '@panoptesh/ui';
import { renderLivePgPanelForScreen } from './screen-pg-table-map.js';
import {
  TapeChartScreen,
  ExpressCheckInScreen,
  NWindowFolioScreen,
  NightAuditScreen,
} from './PMSScreens.js';
import { MaidRoomTurnoverScreen } from '@panoptesh/staff-mobile-pwa';
import {
  CmmsAndUtilityPlantScreen,
  IndustrialLaundryAndDemirbasScreen,
} from './EngineeringSecurityAndGovernanceScreens.js';

export { Fragment, type VNode };
void Fragment;

// ============================================================================
// Shared Screen Header & Chrome Helpers
// ============================================================================

export interface Dept05To08InteractiveWorkbenchProps {
  departmentNumber: number;
  screenCode: string;
  liveState?: PortalLiveStateViewModel;
}

export const Dept05To08InteractiveWorkbench: FC<Dept05To08InteractiveWorkbenchProps> = ({
  departmentNumber,
  screenCode,
  liveState,
}) => {
  const effectiveLiveState = liveState ?? activeDept05To08LiveState;
  const liveUnits = extractLiveCollection<Dept05To08LiveRoomRecord>(
    effectiveLiveState?.rooms ?? effectiveLiveState?.units,
  );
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

      {departmentNumber === 5 && (
        <div className="space-y-3">
        <form
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`interactive-form-${screenCode}`}
          method="POST"
          action="/api/screen-action"
          className="space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Reservation ID
              </label>
              <input
                type="text"
                name="reservationId"
                placeholder="PNR / Reservation ID"
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Target Room / Unit
              </label>
              <select
                name="targetUnitId"
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              >
                {liveUnits.length === 0 ? (
                  <option value="">No rooms configured (add in PMS-01-CFG)</option>
                ) : (
                  liveUnits.map((u, idx) => {
                    const uNo = String(u.unitNumber ?? u.roomNumber ?? u.unitCode ?? u.unitId ?? idx);
                    const cat = String(u.categoryCode ?? u.roomType ?? 'UNIT');
                    return (
                      <option key={String(u.unitId ?? uNo)} value={uNo}>
                        {uNo} ({cat})
                      </option>
                    );
                  })
                )}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Folio Window
              </label>
              <select
                name="folioWindowNo"
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              >
                <option value="1">Window 1 — B2B Agency / Room &amp; Tax</option>
                <option value="2">Window 2 — Guest Personal Extras</option>
                <option value="3">Window 3 — Thermal FTR KDVK 13/l</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Gross Amount (TRY)
              </label>
              <input
                type="text"
                name="grossAmountTry"
                defaultValue=""
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                KBS Jurisdiction
              </label>
              <select
                name="kbsJurisdiction"
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              >
                <option value="EGM_POLIS">EGM Polis KBS</option>
                <option value="JANDARMA">Jandarma KBS</option>
              </select>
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
              ⚡ Commit Front Office / Folio / Audit RPC ({screenCode})
            </button>
          </div>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`secondary-form-dept05-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-700/60 text-xs"
        >
          <input type="hidden" name="router" value="hkEffortCredit" />
          <input type="hidden" name="procedure" value="inspectAndClearRoom" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Room Inspection Code</label>
            <input
              type="text"
              name="roomNumber"
              defaultValue=""
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="mark-room-inspected"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Mark Room Inspected (Queue Ready)
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`tertiary-form-checkin-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-700/60 text-xs"
        >
          <input type="hidden" name="router" value="frontDeskCheckIn" />
          <input type="hidden" name="procedure" value="executeExpressCheckIn" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Arrival PNR</label>
            <input
              type="text"
              name="reservationId"
              defaultValue=""
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="complete-express-checkin"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Complete Express Check-In
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`quaternary-form-cmms-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-700/60 text-xs"
        >
          <input type="hidden" name="router" value="cmmsAndLegionella" />
          <input type="hidden" name="procedure" value="createMaintenanceWorkOrder" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Asset / Room Fault</label>
            <input
              type="text"
              name="assetCode"
              defaultValue=""
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="dispatch-cmms-engineer"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Dispatch CMMS Engineer
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-700/60">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-400">Contextual Drawers:</span>
              <a
                href="/?screen=PMS-03&drawer=PMS-04&entityId=WB-MIFARE-01"
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                PMS-04 Wristband
              </a>
              <a
                href="/?screen=PMS-05&drawer=PMS-05-HIST&entityId="
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                PMS-05-HIST Folio History
              </a>
              <a
                href="/?screen=PMS-05&drawer=PMS-06&entityId=GMP3-01"
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                PMS-06 Fiscal Cashier
              </a>
              <a
                href="/?screen=PMS-03&drawer=PMS-16&entityId=REG-1001"
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                PMS-16 Reg Card
              </a>
            </div>
          </div>
        </div>
      )}

      {departmentNumber === 6 && (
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
                Guest Profile ID
              </label>
              <input
                type="text"
                name="guestProfileId"
                defaultValue=""
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                VIP Tier Status
              </label>
              <select
                name="vipTier"
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              >
                <option value="VIP1_PRESIDENTIAL">VIP-1 Presidential</option>
                <option value="VIP2_REPEAT_OWNER">VIP-2 Repeat Devremülk Owner</option>
                <option value="HONEYMOON">Honeymoon Setup</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Valet Ticket No
              </label>
              <input
                type="text"
                name="valetTicketNo"
                defaultValue=""
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Vehicle Plate
              </label>
              <input
                type="text"
                name="vehiclePlate"
                defaultValue=""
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
              ⚡ Dispatch Guest Relations / Valet Action ({screenCode})
            </button>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-400">Contextual Drawers:</span>
              <a
                href={`/?screen=${screenCode}&drawer=CRM-01-360&entityId=`}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                CRM-01-360 Golden Profile
              </a>
              <a
                href={`/?screen=${screenCode}&drawer=CRM-02-CMP&entityId=`}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                CRM-02-CMP Guest Relations
              </a>
              <a
                href={`/?screen=${screenCode}&drawer=OPS-09-LUG&entityId=`}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                OPS-09-LUG Luggage Transfer
              </a>
              <a
                href={`/?screen=${screenCode}&drawer=OPS-09-TRN&entityId=`}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                OPS-09-TRN Chauffeur &amp; Transfer
              </a>
            </div>
          </div>
        </form>
      )}

      {departmentNumber === 7 && (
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
                Room Number
              </label>
              <select
                name="roomNumber"
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              >
                <option value="101">Room 101 (Queued Arrival P1)</option>
                <option value="100A">Room 100A (Lock-Off Child)</option>
                <option value="102">Room 102 (Stayover)</option>
                <option value="201">Villa 201 (Deep Clean)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                New HK Status
              </label>
              <select
                name="newStatus"
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              >
                <option value="INSPECTED">INSPECTED (Auto-Activate Queue Keycard)</option>
                <option value="CLEAN">CLEAN (Awaiting Supervisor)</option>
                <option value="IN_PROGRESS">IN_PROGRESS (Maid In Room)</option>
                <option value="DIRTY">DIRTY</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Attendant ID
              </label>
              <input
                type="text"
                name="attendantId"
                defaultValue=""
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Effort Credits
              </label>
              <input
                type="text"
                name="effortCredits"
                defaultValue="2.5"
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
              ⚡ Transition Room HK Stage &amp; Ripple Queue ({screenCode})
            </button>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-400">Contextual Drawers:</span>
              <a
                href={`/?screen=${screenCode}&drawer=OPS-01-INSP&entityId=UNIT-101`}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                OPS-01-INSP Room Inspection
              </a>
              <a
                href={`/?screen=${screenCode}&drawer=OPS-03-MB&entityId=UNIT-101`}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                OPS-03-MB Minibar Replenishment
              </a>
              <a
                href={`/?screen=${screenCode}&drawer=OPS-03-LF&entityId=UNIT-101`}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                OPS-03-LF Linen &amp; Laundry
              </a>
            </div>
          </div>
        </form>
      )}

      {departmentNumber === 8 && (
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
                Work Order ID
              </label>
              <input
                type="text"
                name="workOrderId"
                defaultValue=""
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Target Physical Unit / Asset
              </label>
              <select
                name="targetUnitId"
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              >
                <option value="UNIT-STD-102">Room 102</option>
                <option value="THERMAL-LOOP-A">Thermal Loop A (55°C Guard)</option>
                <option value="VILLA-BLOCK-B">Villa Block B (53rd Week)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Maintenance Action
              </label>
              <select
                name="maintenanceAction"
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs focus:outline-none focus:border-slate-700"
              >
                <option value="THERMAL_PAST_70C_SHOCK">Trigger 70°C Thermal Legionella Flush</option>
                <option value="PLACE_OOO_HOLD">Place Physical Unit on OOO Hold</option>
                <option value="POST_SUBMETER_DELTA">Post Utility Sub-Meter Delta to Folio</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Return Temp (°C)
              </label>
              <input
                type="text"
                name="returnTempCelsius"
                defaultValue="56.4"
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
              ⚡ Execute CMMS / Legionella / Sub-Meter RPC ({screenCode})
            </button>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-400">Contextual Drawers:</span>
              <a
                href={`/?screen=${screenCode}&drawer=OPS-05-WO&entityId=`}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                OPS-05-WO Work Order
              </a>
              <a
                href={`/?screen=${screenCode}&drawer=OPS-05-OOO&entityId=UNIT-STD-102`}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                OPS-05-OOO Out-Of-Order Hold
              </a>
              <a
                href={`/?screen=${screenCode}&drawer=OPS-05-PM&entityId=THERMAL-LOOP-A`}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-slate-300 rounded border border-slate-700 font-mono text-[11px] transition-colors"
              >
                OPS-05-PM Preventative Maintenance
              </a>
            </div>
          </div>
        </form>
      )}

      {screenCode === 'PMS-05' && (
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-800 items-end">
          <input type="text" name="folioId" defaultValue="" className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <input type="text" name="splitAmountTry" defaultValue="" className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="generate-pay-by-link" className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded text-xs font-semibold">Split Folio Window</button>
        </form>
      )}
      {screenCode === 'OPS-02' && (
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-800 items-end">
          <input type="text" name="unitId" defaultValue="" className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <input type="text" name="inspectorId" defaultValue="SUP-HK-01" className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-inspect-room" className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded text-xs font-semibold">Approve Room Inspection</button>
        </form>
      )}
      {screenCode === 'ENG-01' && (
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-800 items-end">
          <input type="text" name="assetCode" defaultValue="THERMAL-LOOP-A" className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <input type="text" name="tempCelsius" defaultValue="70.5" className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-thermal-flush" className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded text-xs font-semibold">Log Thermal Shock Flush</button>
        </form>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t border-slate-800 text-xs">
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
          <input type="text" name="reservationId" defaultValue="" className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="complete-express-checkin" className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded text-xs font-semibold">Complete Express Check-In</button>
        </form>
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
          <input type="text" name="unitNumber" defaultValue="" className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="mark-room-inspected" className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded text-xs font-semibold">Mark Room Inspected</button>
        </form>
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
          <input type="text" name="wristbandUid" defaultValue="" className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-encode-and-bind-wrist-tag" className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded text-xs font-semibold">Bind NFC Wristband</button>
        </form>
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
          <input type="text" name="primaryProfileId" defaultValue="" className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-merge-into-golden-record" className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded text-xs font-semibold">Merge Golden Profile</button>
        </form>
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
          <input type="text" name="unitOrAssetCode" defaultValue="BOILER-THM-02" className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dispatch-cmms-engineer" className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded text-xs font-semibold">Dispatch CMMS Engineer</button>
        </form>
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
          <input type="text" name="pickupZone" defaultValue="LOBBY-A" className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-dispatch-buggy" className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded text-xs font-semibold">Dispatch Campus Buggy</button>
        </form>
      </div>
    </div>
  );
};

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

export interface PrimaryLiveDomainGridDept05To08Props {
  screenCode: string;
  tenantId?: string;
  liveState?: PortalLiveStateViewModel;
}

export const PrimaryLiveDomainGridDept05To08: FC<PrimaryLiveDomainGridDept05To08Props> = ({
  screenCode,
  liveState,
}) => {
  const effectiveState = liveState ?? activeDept05To08LiveState;
  const revision = Number(effectiveState?.liveStateRevision ?? effectiveState?.revision ?? 1);
  const businessDate = String(effectiveState?.businessDate ?? new Date().toISOString().slice(0, 10));

  const liveUnits = extractLiveCollection<Dept05To08LiveRoomRecord>(
    effectiveState?.rooms ?? effectiveState?.units,
  );
  const liveReservations = extractLiveCollection<Dept05To08LiveReservationRecord>(
    effectiveState?.reservations ?? effectiveState?.liveReservations,
  );
  const liveFolios = extractLiveCollection<Record<string, unknown>>(
    effectiveState?.folios ?? effectiveState?.liveFolios,
  );
  const liveHkTasks = extractLiveCollection<Record<string, unknown>>(
    effectiveState?.hkTasks ?? effectiveState?.liveHkTasks,
  );
  const liveOutbox = extractLiveCollection<Record<string, unknown>>(
    effectiveState?.outboxItems ?? effectiveState?.liveOutboxItems,
  );

  // Live counts strictly from PostgreSQL snapshot
  const unitsCount = liveUnits.length;
  const reservationsCount = liveReservations.length;
  const staysCount = liveReservations.filter(
    (r) => String(r.status ?? r.reservationStatus ?? '').toUpperCase() === 'CHECKED_IN',
  ).length;
  const foliosCount = liveFolios.length;
  const hkTasksCount = liveHkTasks.length;
  const outboxCount = liveOutbox.length;

  // Extract recent live mutated records
  const recentReservations: Array<{ id: string; desc: string }> = liveReservations.slice(0, 8).map((r, idx) => {
    const id = String(r.reservationId ?? r.id ?? r['_key'] ?? `RES-${idx + 1}`);
    return {
      id,
      desc: `${String(r.guestName ?? r.guestFullName ?? 'Guest')} | ${String(r.roomNumber ?? r.assignedUnitId ?? r.categoryCode ?? 'Unit')}`,
    };
  });

  const recentUnits: Array<{ id: string; desc: string }> = liveUnits
    .filter((u) => Boolean(u.assignedReservationId) || String(u.foOccupancyStatus ?? 'VACANT').toUpperCase() !== 'VACANT')
    .slice(0, 8)
    .map((u, idx) => {
      const id = String(u.unitId ?? u.unitNumber ?? `U-${idx + 1}`);
      return {
        id,
        desc: `Unit ${String(u.unitNumber ?? u.roomNumber ?? id)}: ${String(u.foOccupancyStatus ?? 'VACANT')} × ${String(u.hkConditionStatus ?? 'CLEAN')} ${u.assignedReservationId ? `(Res: ${String(u.assignedReservationId)})` : ''}`,
      };
    });

  const recentFolios: Array<{ id: string; desc: string }> = liveFolios.slice(0, 8).map((f, idx) => {
    const id = String(f['folioId'] ?? f['folio_id'] ?? f['id'] ?? `FOL-${idx + 1}`);
    const bal = String(f['totalBalanceTry'] ?? f['balance_try'] ?? f['balance'] ?? '0.00 TRY');
    return {
      id,
      desc: `Folio ${id} | ${Array.isArray(f['windows']) ? f['windows'].length : 1} windows | ${bal}`,
    };
  });

  const recentHkTasks: Array<{ id: string; desc: string }> = liveHkTasks.slice(0, 8).map((t, idx) => {
    const id = String(t['hkTaskId'] ?? t['hk_task_id'] ?? t['id'] ?? `HK-${idx + 1}`);
    return {
      id,
      desc: `HK Task ${id} | Unit: ${String(t['unitNumber'] ?? t['unit_number'] ?? t['unitId'] ?? id)} | Stage: ${String(t['taskStatus'] ?? t['task_status'] ?? t['status'] ?? 'ACTIVE')}`,
    };
  });

  const recentOutbox: Array<{ id: string; desc: string }> = liveOutbox.slice(0, 8).map((item, idx) => {
    const id = String(item['outboxId'] ?? item['eventId'] ?? item['id'] ?? `OUTBOX-${idx + 1}`);
    return {
      id,
      desc: `${String(item['eventType'] ?? item['voucherType'] ?? item['type'] ?? 'SYNC_EVENT')} | Status: ${String(item['status'] ?? item['outbox_status'] ?? 'STAGED')} | Doc: ${String(item['docNumber'] ?? id)}`,
    };
  });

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

// ============================================================================
// Live State-Driven Operational Workbench for Departments 05–08 (Wave 58)
// ============================================================================

export interface Dept05To08LiveRoomRecord {
  readonly unitId?: string;
  readonly unitNumber?: string;
  readonly roomNumber?: string;
  readonly unitCode?: string;
  readonly categoryCode?: string;
  readonly unitType?: string;
  readonly role?: string;
  readonly foOccupancyStatus?: string;
  readonly foStatus?: string;
  readonly hkConditionStatus?: string;
  readonly hkCondition?: string;
  readonly hkStatus?: string;
  readonly assignedReservationId?: string;
  readonly reservationId?: string;
  readonly currentGuestName?: string;
  readonly guestName?: string;
  readonly folioBalanceTry?: string;
  readonly balanceTryString?: string;
  readonly attendantId?: string;
  readonly maidId?: string;
  readonly effortCreditMultiplier?: string;
  readonly [key: string]: unknown;
}

export interface Dept05To08LiveReservationRecord {
  readonly reservationId?: string;
  readonly id?: string;
  readonly guestName?: string;
  readonly guestFullName?: string;
  readonly assignedUnitId?: string;
  readonly unitId?: string;
  readonly roomNumber?: string;
  readonly categoryCode?: string;
  readonly status?: string;
  readonly vipTier?: string;
  readonly vipStatus?: string;
  readonly specialTrace?: string;
  readonly trace?: string;
  readonly specialRequests?: string;
  readonly notes?: string;
  readonly valetTicketNo?: string;
  readonly agreedNightlyRateTryString?: string;
  readonly folioBalanceTry?: string;
  readonly balanceTryString?: string;
  readonly [key: string]: unknown;
}

export interface Dept05To08LiveFolioRecord {
  readonly folioId?: string;
  readonly id?: string;
  readonly stayId?: string;
  readonly reservationId?: string;
  readonly unitId?: string;
  readonly roomNumber?: string;
  readonly guestName?: string;
  readonly payerName?: string;
  readonly balanceTryString?: string;
  readonly folioBalanceTry?: string;
  readonly balance?: string;
  readonly totalBalanceMoney?: { format?: () => string } | string;
  readonly status?: string;
  readonly [key: string]: unknown;
}

export interface Dept05To08LiveHkTaskRecord {
  readonly taskId?: string;
  readonly id?: string;
  readonly unitId?: string;
  readonly unitNumber?: string;
  readonly roomNumber?: string;
  readonly attendantId?: string;
  readonly maidId?: string;
  readonly assignedMaidId?: string;
  readonly cleaningStage?: string;
  readonly stage?: string;
  readonly hkStatus?: string;
  readonly status?: string;
  readonly checkoutDirtyCredits?: number | string;
  readonly effortCredits?: number | string;
  readonly effortCreditMultiplier?: string;
  readonly priorityEscalated?: boolean;
  readonly isLockOffVilla?: boolean;
  readonly unitType?: string;
  readonly [key: string]: unknown;
}

export interface Dept05To08LiveCmmsWorkOrderRecord {
  readonly workOrderId?: string;
  readonly id?: string;
  readonly unitId?: string;
  readonly poolId?: string;
  readonly loopId?: string;
  readonly roomNumber?: string;
  readonly issueType?: string;
  readonly description?: string;
  readonly priority?: string;
  readonly severity?: string;
  readonly slaStatus?: string;
  readonly status?: string;
  readonly returnTempCelsius?: number | string;
  readonly oooHoldApplied?: boolean;
  readonly technician?: string;
  readonly [key: string]: unknown;
}

interface PortalLiveStateViewModel {
  readonly tenantId?: string;
  readonly businessDate?: string;
  readonly liveStateRevision?: number;
  readonly rooms?:
    | readonly Dept05To08LiveRoomRecord[]
    | Map<string, Dept05To08LiveRoomRecord>
    | Record<string, Dept05To08LiveRoomRecord>;
  readonly units?:
    | readonly Dept05To08LiveRoomRecord[]
    | Map<string, Dept05To08LiveRoomRecord>
    | Record<string, Dept05To08LiveRoomRecord>;
  readonly reservations?:
    | readonly Dept05To08LiveReservationRecord[]
    | Map<string, Dept05To08LiveReservationRecord>
    | Record<string, Dept05To08LiveReservationRecord>;
  readonly liveReservations?:
    | readonly Dept05To08LiveReservationRecord[]
    | Map<string, Dept05To08LiveReservationRecord>
    | Record<string, Dept05To08LiveReservationRecord>;
  readonly folios?:
    | readonly Dept05To08LiveFolioRecord[]
    | Map<string, Dept05To08LiveFolioRecord>
    | Record<string, Dept05To08LiveFolioRecord>;
  readonly liveFolios?:
    | readonly Dept05To08LiveFolioRecord[]
    | Map<string, Dept05To08LiveFolioRecord>
    | Record<string, Dept05To08LiveFolioRecord>;
  readonly folioWindows?:
    | readonly Dept05To08LiveFolioRecord[]
    | Map<string, Dept05To08LiveFolioRecord>
    | Record<string, Dept05To08LiveFolioRecord>;
  readonly hkTasks?:
    | readonly Dept05To08LiveHkTaskRecord[]
    | Map<string, Dept05To08LiveHkTaskRecord>
    | Record<string, Dept05To08LiveHkTaskRecord>;
  readonly hkTaskBoard?:
    | readonly Dept05To08LiveHkTaskRecord[]
    | Map<string, Dept05To08LiveHkTaskRecord>
    | Record<string, Dept05To08LiveHkTaskRecord>;
  readonly cmmsWorkOrders?:
    | readonly Dept05To08LiveCmmsWorkOrderRecord[]
    | Map<string, Dept05To08LiveCmmsWorkOrderRecord>
    | Record<string, Dept05To08LiveCmmsWorkOrderRecord>;
  readonly workOrders?:
    | readonly Dept05To08LiveCmmsWorkOrderRecord[]
    | Map<string, Dept05To08LiveCmmsWorkOrderRecord>
    | Record<string, Dept05To08LiveCmmsWorkOrderRecord>;
  readonly liveWorkOrders?:
    | readonly Dept05To08LiveCmmsWorkOrderRecord[]
    | Map<string, Dept05To08LiveCmmsWorkOrderRecord>
    | Record<string, Dept05To08LiveCmmsWorkOrderRecord>;
  readonly [key: string]: unknown;
}

export type Dept05To08LiveStateViewModel = PortalLiveStateViewModel;

let activeDept05To08LiveState: PortalLiveStateViewModel | undefined = undefined;

function extractLiveCollection<T extends Record<string, unknown>>(source: unknown): T[] {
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

function formatTryCurrencyLabel(rawBalance: unknown, fallback = '0.00 TRY'): string {
  if (rawBalance === undefined || rawBalance === null || rawBalance === '') {
    return fallback;
  }
  if (typeof rawBalance === 'object' && rawBalance !== null) {
    const maybeFormat = (rawBalance as { format?: () => string }).format;
    if (typeof maybeFormat === 'function') {
      const formatted = String(maybeFormat.call(rawBalance));
      return formatted.toUpperCase().includes('TRY') ? formatted : `${formatted} TRY`;
    }
  }
  const str = String(rawBalance).trim();
  if (!str) return fallback;
  return str.toUpperCase().includes('TRY') ? str : `${str} TRY`;
}

function inferDepartmentNumberFromCode(screenCode: string, explicitDeptNumber?: number): number {
  if (explicitDeptNumber === 5 || explicitDeptNumber === 6 || explicitDeptNumber === 7 || explicitDeptNumber === 8) {
    return explicitDeptNumber;
  }
  const norm = (screenCode ?? '').trim().toUpperCase();
  if (norm === 'PMS-09' || norm === 'OPS-03A' || norm === 'OPS-03B' || norm.startsWith('GX-')) {
    return 6;
  }
  if (norm === 'TS-09' || norm.startsWith('OPS-05') || norm.startsWith('ENG-')) {
    return 8;
  }
  if (norm.startsWith('OPS-')) {
    return 7;
  }
  return 5;
}

export function renderLiveDept05To08OperationalSection(
  screenCode: string,
  liveState?: PortalLiveStateViewModel,
  explicitDepartmentNumber?: number,
): VNode | null {
  const effectiveState = liveState ?? activeDept05To08LiveState;
  const deptNo = inferDepartmentNumberFromCode(screenCode, explicitDepartmentNumber);
  const normScreen = (screenCode ?? '').trim().toUpperCase();
  void formatTryCurrencyLabel;

  // DEPT 06: Live VIP Guest Relations — strictly on PMS-09 in Light Warm Travertine
  if (deptNo === 6 && normScreen === 'PMS-09') {
    const rawRooms = extractLiveCollection<Dept05To08LiveRoomRecord>(
      effectiveState?.rooms ?? effectiveState?.units,
    );

    const rawReservations = extractLiveCollection<Dept05To08LiveReservationRecord>(
      effectiveState?.reservations ?? effectiveState?.liveReservations,
    );

    interface ConciergeTraceRow {
      readonly rowKey: string;
      readonly reservationId: string;
      readonly guestName: string;
      readonly vipTier: string;
      readonly roomNumber: string;
      readonly stayState: string;
      readonly specialTrace: string;
    }

    const conciergeRows: ConciergeTraceRow[] = [];
    const seenRooms = new Set<string>();

    for (let idx = 0; idx < rawReservations.length; idx += 1) {
      const r = rawReservations[idx]!;
      const resId = String(r.reservationId ?? r.id ?? r['_key'] ?? `RES-GX-${idx + 1}`);
      const roomNum = String(
        r.roomNumber ?? r.assignedUnitId ?? r.unitId ?? r.categoryCode ?? `RM-${idx + 1}`,
      );
      seenRooms.add(roomNum);

      const matchedRoom = rawRooms.find((rm) => {
        const uId = String(rm.unitId ?? '');
        const rNo = String(rm.roomNumber ?? rm.unitNumber ?? rm.unitCode ?? '');
        return (
          (uId !== '' && uId === roomNum) ||
          (rNo !== '' && rNo === roomNum) ||
          (rm.assignedReservationId && String(rm.assignedReservationId) === resId)
        );
      });
      if (matchedRoom) {
        if (matchedRoom.unitId) seenRooms.add(String(matchedRoom.unitId));
        if (matchedRoom.roomNumber) seenRooms.add(String(matchedRoom.roomNumber));
        if (matchedRoom.unitNumber) seenRooms.add(String(matchedRoom.unitNumber));
      }

      const displayRoom =
        matchedRoom?.roomNumber && matchedRoom.unitId && matchedRoom.roomNumber !== matchedRoom.unitId
          ? `${matchedRoom.roomNumber} (${matchedRoom.unitId})`
          : roomNum;

      conciergeRows.push({
        rowKey: `gx-res-${resId}-${idx}`,
        reservationId: resId,
        guestName: String(
          r.guestName ?? r.guestFullName ?? matchedRoom?.guestName ?? matchedRoom?.currentGuestName ?? 'VIP Guest',
        ),
        vipTier: String(r.vipTier ?? r.vipStatus ?? 'VIP_GOLD'),
        roomNumber: displayRoom,
        stayState: String(r.status ?? matchedRoom?.foOccupancyStatus ?? 'IN_HOUSE'),
        specialTrace: String(
          r.specialTrace ??
            r.trace ??
            r.specialRequests ??
            r.notes ??
            r.valetTicketNo ??
            'VIP Welcome & Valet Trace Active',
        ),
      });
    }

    return (
      <section
        data-testid="dept06-live-concierge-grid"
        data-screen-code={screenCode}
        style="background:var(--surface-1);border:1px solid var(--border-hairline);color:var(--text-primary);"
        className="mt-3 p-4 rounded-lg space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2" style="border-bottom:1px solid var(--border-hairline);">
          <div>
            <h3 className="text-sm font-bold" style="color:var(--text-primary);">
              VIP Guest Relations &amp; In-House Trace Board
            </h3>
            <p className="text-[11px]" style="color:var(--text-secondary);">
              Active Reservations ({rawReservations.length}) · Physical Units ({rawRooms.length})
            </p>
          </div>
          <span className="neon-badge neon-badge--muted font-mono">
            VIP &amp; Concierge Trace Matrix
          </span>
        </div>

        <div className="neon-responsive-table-wrap" style="background:var(--surface-1);border:1px solid var(--border-hairline);border-radius:var(--radius-md);">
          <table className="neon-table">
            <thead>
              <tr>
                <th>Guest &amp; Reservation</th>
                <th>VIP Tier</th>
                <th>Room / Unit</th>
                <th>Stay Status</th>
                <th>Preferences &amp; Traces</th>
                <th style="text-align:right;">Action</th>
              </tr>
            </thead>
            <tbody>
              {conciergeRows.length === 0 ? (
                <tr>
                  <td colSpan={6} style="padding:18px;text-align:center;color:var(--text-muted);">
                    No active VIP guest relations or trace records at this time.
                  </td>
                </tr>
              ) : (
                conciergeRows.map((row) => (
                  <tr key={row.rowKey} data-testid={`dept06-concierge-row-${row.reservationId}`}>
                    <td>
                      <span className="font-semibold" style="color:var(--text-primary);">{row.guestName}</span>
                      <span className="ml-1.5 font-mono text-[11px]" style="color:var(--text-muted);">({formatDisplayRef(row.reservationId)})</span>
                    </td>
                    <td><span className="neon-badge neon-badge--warm">{humanizeEnum(row.vipTier)}</span></td>
                    <td className="font-mono font-bold">{row.roomNumber}</td>
                    <td><span className="neon-badge neon-badge--muted">{humanizeEnum(row.stayState)}</span></td>
                    <td style="color:var(--text-secondary);">{row.specialTrace}</td>
                    <td style="text-align:right;">
                      <button
                        type="button"
                        data-action="open-guest-profile-modal"
                        data-reservation-id={row.reservationId}
                        data-guest-name={row.guestName}
                        data-room-id={row.roomNumber}
                        data-testid={`dept06-profile-btn-${row.reservationId}`}
                        className="neon-row-btn neon-row-btn--accent"
                      >
                        Update Trace / Profile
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

  return null;
}

const CanonicalScreenFooter: FC<{
  departmentNumber: number;
  screenCode: string;
  liveState?: PortalLiveStateViewModel | undefined;
}> = ({ departmentNumber, screenCode, liveState: _liveState }) => {
  void departmentNumber;
  void screenCode;
  return null;
};


// ============================================================================
// DEPARTMENT 05: FRONT OFFICE, RECEPTION, CASHIERING & NIGHT AUDIT (13 screens)
// ============================================================================

// 1. PMS-01: Interactive Tape Chart & Room Rack (delegates to TapeChartScreen)
export const Pms01TapeChartScreen: FC = () => {
  return (
    <div data-testid="screen-PMS-01" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="PMS-01"
        screenTitle="Interactive Hybrid & Lock-Off Tape Chart (Room Rack)"
        departmentNumber={5}
        departmentName="Front Office, Reception, Cashiering & Night Audit"
        competitorBenchmark="Opera *Room Plan* / Mews *Timeline* / ElektraWeb *Oda Rack*"
        formFactor="WORKSPACE"
        targetRoles="Receptionist, FOM, Duty Mgr, Night Mgr"
        operationalSummary="Hierarchical Block/Floor/Lock-Off timeline, drag-and-drop room assignment, live HK status pills, SLEEP/SKIP discrepancy bar, and 4-step Mid-Stay Room Move & Paid Upsell vs. Comp Upgrade Drawer."
      />
      <TapeChartScreen />
      <CanonicalScreenFooter departmentNumber={5} screenCode="PMS-01" />
    </div>
  );
};

// 2. PMS-03: Express Arrival Check-In, MRZ/TCKK & Key Encoder (delegates to ExpressCheckInScreen)
export const Pms03ExpressCheckInScreen: FC = () => {
  return (
    <div data-testid="screen-PMS-03" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="PMS-03"
        screenTitle="Express Family, Staggered-Sharer & Day-Use Check-In Console"
        departmentNumber={5}
        departmentName="Front Office, Reception, Cashiering & Night Audit"
        competitorBenchmark="Opera *Arrivals* / ElektraWeb *Check-In*"
        formFactor="WORKSPACE"
        targetRoles="Receptionist, Shift Leader, Lobby Greeter"
        operationalSummary="Single-grid family, staggered-sharer & Day-Use (Günübirlik) check-in, Passport/ID scan, policy-toggled child-age discrepancy check, async per-person KBS transmission, and individual early sharer checkout."
      />
      <ExpressCheckInScreen />
      <CanonicalScreenFooter departmentNumber={5} screenCode="PMS-03" />
    </div>
  );
};

// 3. PMS-03-OUT: Express Checkout, Late-Charge Guard & Zero-Balance Gate
export const Pms03OutExpressCheckOutScreen: FC = () => {
  return (
    <div
      data-testid="screen-PMS-03-OUT"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="PMS-03-OUT"
        screenTitle="Departure Console: Express, Mass & Group Check-Out"
        departmentNumber={5}
        departmentName="Front Office, Reception, Cashiering & Night Audit"
        competitorBenchmark="Opera *Departures / Quick Check-Out*"
        formFactor="WORKSPACE"
        targetRoles="Receptionist, Cashier, Shift Leader"
        operationalSummary="Due-out queue filterable by balance (0.00 Express Ready, VCC Pending, Open Extras), 1-click batch group checkout, async KBS exit dispatch, and key/wristband deactivation."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Due-Out Total</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">Live Queue</div>
          <div className="text-xs text-emerald-400 mt-1">Synchronized with Front Office DB</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Late-Charge Guard</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">ACTIVE</div>
          <div className="text-xs text-slate-400 mt-1">Minibar/Laundry real-time check</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Wristband Escrow</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">Live Ledger</div>
          <div className="text-xs text-slate-400 mt-1">MIFARE wristband deposit refund</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Zero-Balance Gate</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">ENFORCED</div>
          <div className="text-xs text-slate-400 mt-1">e-Fatura/e-Arşiv 1-click issue</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700">
        <h3 className="text-sm font-semibold text-slate-200 mb-3 uppercase">
          Due-Out Departure Roster &amp; Zero-Balance Validation
        </h3>
        <div className="text-xs text-slate-400 py-3">
          Live due-out rooms and folio balances are synchronized in the Primary Live Campus Room Matrix above. Select any DUE_OUT room to execute 1-click zero-balance checkout and e-Arşiv issuance.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={5} screenCode="PMS-03-OUT" />
    </div>
  );
};

// 4. PMS-04: Walk-In, Day-Use (Günübirlik) & Cash-Escrow Drawer (DRAWER)
export const Pms04WristbandCashlessDrawer: FC = () => {
  return (
    <div
      data-testid="screen-PMS-04"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="PMS-04"
        screenTitle="Multi-Scope Wristband, Cashless Top-Up & Key Encoder"
        departmentNumber={5}
        departmentName="Front Office, Reception, Cashiering & Night Audit"
        competitorBenchmark="SALTO *Space* / Opera *Cut Keys*"
        formFactor="DRAWER"
        targetRoles="Receptionist, Shift Leader"
        operationalSummary="Configures 4 independent scopes per person (1. Door/Turnstile Access, 2. POS Spend Cap & Pre-Paid Cashless Wallet Top-Up, 3. Kids Club Guardian Custody, 4. Wellness Tier) with lost-band balance transfer and manual room+ID fallback."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Walk-In, Day-Use (Günübirlik) &amp; MIFARE Offline Floor Limit
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Offline Floor Limit</span>
            <div className="text-base font-bold text-amber-400 mt-1 font-mono">
              0.00 TRY
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">MIFARE DESFire EV3 Tag</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Pre-Paid Cash Escrow</span>
            <div className="text-base font-bold text-emerald-400 mt-1 font-mono">
              0.00 TRY
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">Physical Cash Drawer</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Kids Club Custody</span>
            <div className="text-base font-bold text-slate-100 mt-1">LOCKED (GUARDIAN)</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Bio-ID Parent Verification</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Thermal Spa Tier</span>
            <div className="text-base font-bold text-slate-100 mt-1">TIER 2 PRIVILEGE</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Aile Banyosu Access</div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between p-3 bg-slate-800 rounded border border-slate-700 text-xs">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
          <span className="text-slate-300 font-mono">USB Encoder: ACS ACR122U (COM4) READY</span>
        </div>
        <button
          type="button"
          className="px-3 py-1.5 btn btn-primary hover:btn btn-primary rounded text-slate-100 font-medium"
         data-action="dept-action-encode-and-bind-wrist-tag">
          Encode &amp; Bind Wrist-Tag
        </button>
      </div>
      <CanonicalScreenFooter departmentNumber={5} screenCode="PMS-04" />
    </div>
  );
};

// 5. PMS-05: Multi-VKN N-Window Split Folio Studio (delegates to NWindowFolioScreen)
export const Pms05NWindowFolioScreen: FC = () => {
  return (
    <div data-testid="screen-PMS-05" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="PMS-05"
        screenTitle="Configurable N-Window Split Folio & Routing Studio"
        departmentNumber={5}
        departmentName="Front Office, Reception, Cashiering & Night Audit"
        competitorBenchmark="Opera *Billing (8-Window Folio)* / ElektraWeb *Folyo*"
        formFactor="WORKSPACE"
        targetRoles="Cashier, Receptionist, Duty Mgr"
        operationalSummary="Side-by-side folio windows driven by Purpose Templates (Resort 4W vs. City Corporate), automated routing rule editor, line split/transfer, pre-auth tracker, and e-Fatura / e-Arşiv preview."
      />
      <NWindowFolioScreen />
      <CanonicalScreenFooter departmentNumber={5} screenCode="PMS-05" />
    </div>
  );
};

// 6. PMS-05-HIST: Closed Folio Archive, Post-Checkout Rebate & E-Document Re-Issue Drawer (DRAWER)
export const Pms05HistFolioHistoryDrawer: FC = () => {
  return (
    <div
      data-testid="screen-PMS-05-HIST"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="PMS-05-HIST"
        screenTitle="Folio History, Invoice Reprint & Statutory Refund Drawer"
        departmentNumber={5}
        departmentName="Front Office, Reception, Cashiering & Night Audit"
        competitorBenchmark="Opera *Folio History* / ElektraWeb *Fatura İptal*"
        formFactor="DRAWER"
        targetRoles="Cashier, Income Auditor, AR Spec"
        operationalSummary="Search closed folios, reprint invoices, execute same-day e-Arşiv cancel, issue B2C signed Gider Pusulası, or match B2B buyer e-İade Faturası for post-checkout rebates."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-300 uppercase">
            Closed Folio Archive &amp; Statutory Rebate Studio
          </h3>
          <span className="text-[11px] text-slate-400">GİB UBL-TR 1.2 Statutory Compliant</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Same-Day e-Arşiv Cancel</span>
            <div className="text-emerald-400 font-bold mt-1">AVAILABLE (T &lt; 7 DAYS)</div>
            <p className="text-[10px] text-slate-400 mt-0.5">Automated GİB Cancellation Signal</p>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">B2C Signed Gider Pusulası</span>
            <div className="text-slate-100 font-bold mt-1 font-mono">0.00 TRY REBATE</div>
            <p className="text-[10px] text-slate-400 mt-0.5">Statutory Guest Signature Required</p>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">B2B e-İade Faturası Match</span>
            <div className="text-amber-400 font-bold mt-1">MATCHED TO XML #8921</div>
            <p className="text-[10px] text-slate-400 mt-0.5">Tour Operator Credit Note Reconciled</p>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={5} screenCode="PMS-05-HIST" />
    </div>
  );
};

// 7. PMS-06: Cashier Shift Closure, Blind Cash-Drop & Safe Custody Drawer (DRAWER)
export const Pms06FiscalCashieringDrawer: FC = () => {
  return (
    <div
      data-testid="screen-PMS-06"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="PMS-06"
        screenTitle="Fiscal Cashiering, Split-Tender, Wristband Refund & TCMB FX Drawer"
        departmentNumber={5}
        departmentName="Front Office, Reception, Cashiering & Night Audit"
        competitorBenchmark="Opera *Cashier Payment* / ElektraWeb *Tahsilat & Döviz*"
        formFactor="DRAWER"
        targetRoles="Cashier, Receptionist"
        operationalSummary="Multi-tender settlement (EFT-POS, FX Cash via Daily TCMB Exchange Rate Board, OTA VCC, City Ledger AR), Pre-Paid Wristband Unused Balance Refund, Advance Deposit & prior ÖKC receipt deduction (mahsup), and e-Fatura / e-Arşiv issuance."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold text-slate-300 uppercase">
          Multi-Tender Settlement &amp; ÖKC Receipt Mahsup
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">EFT-POS Terminal #04</span>
            <div className="text-sm font-bold text-slate-200 font-mono mt-1">0.00 TRY</div>
            <span className="text-[10px] text-emerald-400">BKM TechPOS Settled</span>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">FX Cash (EUR 150.00)</span>
            <div className="text-sm font-bold text-slate-200 font-mono mt-1">0.00 TRY</div>
            <span className="text-[10px] text-slate-300">TCMB 38.20 Effective</span>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Wristband Refund</span>
            <div className="text-sm font-bold text-amber-400 font-mono mt-1">0.00 TRY</div>
            <span className="text-[10px] text-slate-400">Cash Return Cleared</span>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">ÖKC Advance Mahsup</span>
            <div className="text-sm font-bold text-slate-100 font-mono mt-1">0.00 TRY</div>
            <span className="text-[10px] text-slate-400">Prior Receipt Offset</span>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={5} screenCode="PMS-06" />
    </div>
  );
};

// 8. PMS-06-CLS: Multi-Currency (FX) Exchange Desk & Daily TCMB Rate Board
export const Pms06ClsCashierClosureScreen: FC<{ readonly liveState?: PortalLiveStateViewModel }> = ({ liveState }) => {
  return (
    <div
      data-testid="screen-PMS-06-CLS"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="PMS-06-CLS"
        screenTitle="Front Office Cashier Shift Open/Close, Float & Blind Drop"
        departmentNumber={5}
        departmentName="Front Office, Reception, Cashiering & Night Audit"
        competitorBenchmark="Opera *Cashier Closure* / ElektraWeb *Kasa Kapanış*"
        formFactor="WORKSPACE"
        targetRoles="FO Cashier, Shift Leader, Night Auditor"
        operationalSummary="Tracks cashier house float, foreign currency cash drawer, EFT-POS Z-batch totals, and policy-toggled Blind Physical Cash Count dropped to the General Cashier (FIN-12)."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* TCMB Rate Board */}
        <div className="bg-slate-800 p-4 rounded border border-slate-700">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-200 uppercase">
              Daily TCMB Exchange Rate Board
            </h3>
            <span className="text-xs text-emerald-400 font-mono">LIVE TCMB XML 15:30</span>
          </div>
          <table className="w-full text-xs text-left">
            <thead className="text-slate-400 border-b border-slate-700">
              <tr>
                <th className="py-2">Currency</th>
                <th className="py-2 font-mono">Buy Rate</th>
                <th className="py-2 font-mono">Sell Rate</th>
                <th className="py-2">Spread</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/50">
              {(() => {
                const pgTbl = (liveState as unknown as Record<string, unknown> | undefined)?.['pgTables'] as Record<string, unknown> | undefined;
                const fxRows = (pgTbl?.['fx_daily_exchange_rate'] ?? []) as readonly {
                  currency_code?: string;
                  buy_rate_try?: string;
                  sell_rate_try?: string;
                }[];
                if (fxRows.length === 0) {
                  return (
                    <tr>
                      <td colSpan={4} className="py-2 text-slate-400">
                        No FX rates configured yet. Add rates in Property Configuration (PMS-01-CFG).
                      </td>
                    </tr>
                  );
                }
                return fxRows.map((fx, idx) => {
                  const code = String(fx.currency_code ?? `FX-${idx + 1}`);
                  const buy = Number(fx.buy_rate_try || 0);
                  const sell = Number(fx.sell_rate_try || 0);
                  const spreadPct = buy > 0 ? `${(((sell - buy) / buy) * 100).toFixed(2)}%` : '—';
                  return (
                    <tr key={`${code}-${idx}`}>
                      <td className="py-2 font-bold text-slate-200">{code} / TRY</td>
                      <td className="py-2 font-mono text-emerald-400">{buy.toFixed(4)} TRY</td>
                      <td className="py-2 font-mono text-slate-200">{sell.toFixed(4)} TRY</td>
                      <td className="py-2 text-slate-400">{spreadPct}</td>
                    </tr>
                  );
                });
              })()}
            </tbody>
          </table>
        </div>

        {/* Blind Drop & Safe Custody */}
        <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200 uppercase">
            Blind Cash-Drop &amp; Safe Custody
          </h3>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between p-2 bg-slate-900 rounded border border-slate-700">
              <span className="text-slate-400">Base House Float</span>
              <span className="font-mono font-bold text-slate-200">0.00 TRY (Awaiting Shift Open)</span>
            </div>
            <div className="flex justify-between p-2 bg-slate-900 rounded border border-slate-700">
              <span className="text-slate-400">Blind Physical Cash Drop</span>
              <span className="font-mono font-bold text-emerald-400">0.00 TRY</span>
            </div>
            <div className="flex justify-between p-2 bg-slate-900 rounded border border-slate-700">
              <span className="text-slate-400">Safe Drop Envelope Seal #</span>
              <span className="font-mono font-bold text-slate-100">SAFE-DROP-{new Date().toISOString().slice(0, 10).replace(/-/g, '')}-LIVE</span>
            </div>
            <div className="p-2 bg-slate-900 rounded border border-slate-700 text-[11px] text-slate-400">
              3-Date Kur Farkı Preview active: (Posting vs Invoice vs Payment). Sent to General Cashier FIN-12.
            </div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={5} screenCode="PMS-06-CLS" />
    </div>
  );
};

// 9. PMS-07: Queue-Room Priority Board & Auto-SMS Dispatcher (delegates to ExpressCheckInScreen)
export const Pms07TurnoverWaveScreen: FC = () => {
  return (
    <div data-testid="screen-PMS-07" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="PMS-07"
        screenTitle="Mass Turnover Wave Controller (Peak Friday/Sunday Orchestrator)"
        departmentNumber={5}
        departmentName="Front Office, Reception, Cashiering & Night Audit"
        competitorBenchmark="*Manual walkie-talkie coordination*"
        formFactor="WORKSPACE"
        targetRoles="FOM, Exec Housekeeper, Bell Captain"
        operationalSummary="Real-time command view coordinating Due-Out Departures -> Priority Housekeeping Queue (OPS-01) -> Waiting Arrivals (auto-activating held keys + sending WhatsApp when room is inspected)."
      />
      <ExpressCheckInScreen />
      <CanonicalScreenFooter departmentNumber={5} screenCode="PMS-07" />
    </div>
  );
};

// 10. PMS-10: 13-Stage Zero-Downtime Night Audit Console (delegates to NightAuditScreen)
export const Pms10NightAuditScreen: FC = () => {
  return (
    <div data-testid="screen-PMS-10" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="PMS-10"
        screenTitle="Zero-Downtime Online Night Audit & Rollover Workbench"
        departmentNumber={5}
        departmentName="Front Office, Reception, Cashiering & Night Audit"
        competitorBenchmark="Opera *End of Day* / ElektraWeb *Gün Sonu*"
        formFactor="WORKSPACE"
        targetRoles="Night Auditor, Night Mgr"
        operationalSummary="Readiness checklist, inline No-Show/Stay-Extension/Rate-Variance resolution, 24/7 outlet cutoff timestamp partitioning, Package Allowance & Breakage sweep, and Trial Balance proof."
      />
      <NightAuditScreen />
      <CanonicalScreenFooter departmentNumber={5} screenCode="PMS-10" />
    </div>
  );
};

// 11. PMS-10-IA: Morning Income Audit, Rate Variance & Rebate Inspector
export const Pms10IaIncomeAuditScreen: FC = () => {
  return (
    <div
      data-testid="screen-PMS-10-IA"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="PMS-10-IA"
        screenTitle="Morning Income Audit & Revenue Protection Workbench"
        departmentNumber={5}
        departmentName="Front Office, Reception, Cashiering & Night Audit"
        competitorBenchmark="ElektraWeb *Gelirler Kontrol* / Manual Excel"
        formFactor="WORKSPACE"
        targetRoles="Income Auditor, Financial Controller"
        operationalSummary="Reconciles PMS room/package postings vs. POS Z-reports, audits all rebates/voids/comps/child-age exceptions, and signs off daily revenue before Logo / Mikro journal export."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          Actual Posted Rate vs Contracted Rate Variance Inspector
        </h3>
        <div className="text-xs text-slate-400 py-2">
          Live rate variances and complimentary or house-use exceptions are audited automatically against posted folio entries below.
        </div>
      </div>

      <div className="flex items-center justify-between p-3 bg-slate-800 rounded border border-slate-700 text-xs">
        <span className="text-slate-400">
          POS Z-Report vs. PMS Revenue reconciliation verified across 8 outlets.
        </span>
        <button
          type="button"
          className="px-3 py-1.5 btn btn-primary hover:btn btn-primary rounded text-slate-100 font-medium"
         data-action="dept-action-sign-and-export-to-logo-mikro-erp-journal">
          Sign &amp; Export to Logo/Mikro ERP Journal
        </button>
      </div>
      <CanonicalScreenFooter departmentNumber={5} screenCode="PMS-10-IA" />
    </div>
  );
};

// 12. PMS-16: Mid-Stay Room Move, Lock-Off Re-Configuration & Upgrade Upsell Drawer (DRAWER)
export const Pms16RegCardQueueDrawer: FC = () => {
  return (
    <div
      data-testid="screen-PMS-16"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="PMS-16"
        screenTitle="Digital Registration Card Pad & Queue-Room Manager"
        departmentNumber={5}
        departmentName="Front Office, Reception, Cashiering & Night Audit"
        competitorBenchmark="Canary *Digital Reg Card* / Opera *Queue Rooms*"
        formFactor="DRAWER"
        targetRoles="Receptionist, Lobby Greeter"
        operationalSummary="Tablet e-signature capture on statutory registration card (including KVKK & pre-auth notices) and live tracker for early-arrival guests waiting in Queue Rooms."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold text-slate-300 uppercase">
          Mid-Stay Room Move &amp; Kale Kilit Key Re-Sync
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">From &rarr; To</span>
            <div className="font-bold text-slate-200 mt-1 font-mono">
              Room 204 &rarr; Room 512 (Thermal Suite)
            </div>
            <div className="text-[10px] text-emerald-400 mt-0.5">Paid Upsell Confirmed</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Kale Kilit Key Re-Sync</span>
            <div className="font-bold text-slate-100 mt-1">LOCK ID UPDATED</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Kale Kilit server ack received</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Bellboy Luggage Transfer</span>
            <div className="font-bold text-amber-400 mt-1">AUTO-DISPATCHED</div>
            <div className="text-[10px] text-slate-400 mt-0.5">bellboy transfer trigger sent to OPS-03A</div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={5} screenCode="PMS-16" />
    </div>
  );
};

// 13. PMS-17: Batch Agency Folio Transfer & Toplu Acenta Faturası Staging Studio
export const Pms17BatchAgencyScreen: FC = () => {
  return (
    <div
      data-testid="screen-PMS-17"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="PMS-17"
        screenTitle="Wake-Up Calls, Guest Messages, Traces & Locator Console"
        departmentNumber={5}
        departmentName="Front Office, Reception, Cashiering & Night Audit"
        competitorBenchmark="Opera *Traces & Wake-Up* / PBX Console"
        formFactor="WORKSPACE"
        targetRoles="Receptionist, PBX Operator, Concierge"
        operationalSummary="Automated PBX/App wake-up call scheduler, inter-department reservation traces, and in-house guest facility locator."
      />

      {/* Real Interactive Wake-Up Calls, Guest Messages, Traces & In-House Locator Console (D05-S10) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="pms-17-wakeup-traces-console">
        <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100 uppercase">PBX / App Wake-Up Call Scheduler</h3>
            <span className="text-xs px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 font-mono">PBX ONLINE</span>
          </div>
          <form action="/api/screen-action" method="POST" data-rpc-form="true" data-screen-code="PMS-17" className="grid grid-cols-3 gap-2 text-xs">
            <input type="text" name="roomNumber" defaultValue="" placeholder="Room #" className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100 font-mono" />
            <input type="text" name="wakeUpTime" defaultValue="07:00" placeholder="HH:MM" className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100 font-mono" />
            <button type="submit" data-rpc-action="true" data-screen-code="PMS-17" className="px-2.5 py-1.5 rounded btn btn-primary text-xs font-semibold">
              Schedule Wake-Up
            </button>
          </form>
          <div className="text-xs text-slate-400 py-2">
            No wake-up calls currently scheduled. Submit the form above to arm a live PBX/App wake-up call.
          </div>
        </div>

        <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100 uppercase">Inter-Dept Traces &amp; In-House Locator</h3>
            <span className="text-xs px-2 py-0.5 rounded bg-sky-950 text-sky-300 font-mono">LIVE RFID LOCATOR</span>
          </div>
          <form action="/api/screen-action" method="POST" data-rpc-form="true" data-screen-code="PMS-17" className="grid grid-cols-3 gap-2 text-xs">
            <input type="text" name="traceRoom" defaultValue="" placeholder="Room #" className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100 font-mono" />
            <input type="text" name="traceMessage" defaultValue="" placeholder="Trace / Message" className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100" />
            <button type="submit" data-rpc-action="true" data-screen-code="PMS-17" className="px-2.5 py-1.5 rounded btn btn-secondary text-xs font-semibold">
              Dispatch Trace
            </button>
          </form>
          <div className="text-xs text-slate-400 py-2">
            No active guest traces or RFID turnstile pings logged yet.
          </div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200 uppercase">
            Toplu Acenta Faturası Staging &amp; Voucher Consolidation
          </h3>
          <span className="text-xs px-2 py-0.5 rounded bg-slate-900 text-slate-300 font-mono">
            0 Folios Staged
          </span>
        </div>
        <div className="text-xs text-slate-400 py-2">
          No B2B agency folios currently staged for batch e-Fatura consolidation.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={5} screenCode="PMS-17" />
    </div>
  );
};

// ============================================================================
// DEPARTMENT 06: CONCIERGE, GUEST RELATIONS, BELL DESK, VALET & TRANSPORT (8 screens)
// ============================================================================

// 14. PMS-09: Golden Guest Profile, Household Graph, Preference & Blacklist Studio
export const Pms09GoldenProfileScreen: FC = () => {
  return (
    <div
      data-testid="screen-PMS-09"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="PMS-09"
        screenTitle="Guest & Owner 360° Golden Profile, Blacklist & Merge Workbench"
        departmentNumber={6}
        departmentName="Concierge, Guest Relations (CRM), Bell Desk, Valet & Transport"
        competitorBenchmark="Opera *Profile* / ElektraWeb *Misafir Kartı & Kara Liste*"
        formFactor="WORKSPACE"
        targetRoles="GRM, CRO Agent, FOM, Sales, Owner Svcs"
        operationalSummary="Golden profile card, lifetime stay/spend history, household & authorized guardian graph, synced severe allergy & accessibility flags, policy-toggled Do-Not-Rent / Blacklist Flag (with mandatory reason code), KVKK/İYS consent switches, and duplicate profile merge."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 text-xs text-slate-400">
        Select a live guest profile below to inspect 360° stay/spend history, household links, allergy flags, KVKK/İYS permissions, and blacklist/merge controls.
      </div>
      <CanonicalScreenFooter departmentNumber={6} screenCode="PMS-09" />
    </div>
  );
};

// 15. GX-01: Guest Relations (CRM) Desk, VIP Arrival Protocol & Amenity Matrix
export const Gx01ConciergeInboxScreen: FC = () => {
  return (
    <div
      data-testid="screen-GX-01"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="GX-01"
        screenTitle="Unified Concierge & Omnichannel Guest Request Inbox"
        departmentNumber={6}
        departmentName="Concierge, Guest Relations (CRM), Bell Desk, Valet & Transport"
        competitorBenchmark="Kipsu / Revinate *Ivy* / Alice"
        formFactor="WORKSPACE"
        targetRoles="GRO, Concierge, PBX Operator"
        operationalSummary="Live WhatsApp/App/Room-QR request stream with configurable SLA countdown timers and 1-click task dispatch to Housekeeping (OPS-01), CMMS (OPS-05), Bell (OPS-03A), or Room Service (FNB-09)."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-slate-800 p-4 rounded border border-slate-700">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-200 uppercase">
              Live Guest Request Stream
            </h3>
            <span className="text-xs text-slate-400 font-medium">0 Pending SLAs</span>
          </div>
          <div className="text-xs text-slate-400 py-2">
            No open omnichannel guest requests in queue.
          </div>
        </div>

        {/* Amenity Matrix VIP1..VIP4 */}
        <div className="bg-slate-800 p-4 rounded border border-slate-700">
          <h3 className="text-sm font-semibold text-slate-200 mb-3 uppercase">
            VIP Arrival Protocol &amp; Amenity Matrix
          </h3>
          <div className="space-y-2 text-xs">
            <div className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
              <span className="font-bold text-slate-300">VIP1 (Corporate)</span>
              <span className="text-slate-400">Fresh fruit plate + mineral water</span>
            </div>
            <div className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
              <span className="font-bold text-slate-300">VIP2 (Silver)</span>
              <span className="text-slate-400">Fruit plate + macaron box + thermal bath salts</span>
            </div>
            <div className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
              <span className="font-bold text-slate-300">VIP3 (Gold)</span>
              <span className="text-slate-400">VIP1..VIP4 welcome fruit/wine/thermal robe setup tracker</span>
            </div>
            <div className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
              <span className="font-bold text-slate-300">VIP4 (Presidential)</span>
              <span className="text-amber-400 font-medium">Full butler greeting + vintage reserve wine</span>
            </div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={6} screenCode="GX-01" />
    </div>
  );
};

// 16. GX-10: In-Stay Comfort Pulse, Service Recovery & Reputation Hub
export const Gx10ServiceRecoveryScreen: FC = () => {
  const tickets = (((activeDept05To08LiveState as Record<string, unknown> | undefined)?.['pgTables'] as Record<string, unknown> | undefined)?.['service_ticket'] ?? []) as readonly Record<string, unknown>[];
  const recoveryTickets = tickets.filter((t) => {
    const cat = String(t['category_code'] ?? '').toUpperCase();
    const st = String(t['ticket_status'] ?? '').toUpperCase();
    return (cat.includes('RECOVERY') || cat.includes('COMPLAINT') || Number(t['escalation_level'] ?? 0) > 0) &&
      st !== 'RESOLVED' &&
      st !== 'CLOSED';
  });
  const resolvedCount = tickets.filter((t) => String(t['ticket_status'] ?? '').toUpperCase() === 'RESOLVED').length;

  return (
    <div
      data-testid="screen-GX-10"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="GX-10"
        screenTitle="In-Stay Comfort Pulse, Service Recovery & Reputation Hub"
        departmentNumber={6}
        departmentName="Concierge, Guest Relations (CRM), Bell Desk, Valet & Transport"
        competitorBenchmark="TrustYou / ReviewPro / ElektraWeb *CRM Anket*"
        formFactor="WORKSPACE"
        targetRoles="GRM, Quality Mgr, GM"
        operationalSummary="Post-check-in internal comfort check (triggers recovery ticket on issue), post-stay survey invitations, and external review feed connector."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Open Comfort Recovery Cases</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">{recoveryTickets.length}</div>
          <div className="text-xs text-slate-400 mt-1">Active guest recovery SLA queue</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Resolved Service Recovery</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">{resolvedCount}</div>
          <div className="text-xs text-emerald-400 mt-1">Closed cases with guest confirmation</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Recovery Compensation Ledger</div>
          <div className="text-2xl font-bold text-slate-100 mt-1 font-mono">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">Authorised recovery credits this cycle</div>
        </div>
      </div>

      <div className="bg-slate-800 p-4 rounded border border-slate-700">
        <h3 className="text-sm font-semibold text-slate-200 mb-3 uppercase">
          In-Stay Comfort Pulse &amp; Service Recovery Queue
        </h3>
        <div className="text-xs text-slate-400 py-2">
          {recoveryTickets.length === 0
            ? 'No open comfort recovery tickets at this time.'
            : `${recoveryTickets.length} recovery ticket(s) awaiting guest relations follow-up below.`}
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={6} screenCode="GX-10" />
    </div>
  );
};

// 17. GX-11: LQA Standards & Mystery Shopper Self-Audit Studio / Airport Transfer
export const Gx11TransferSchedulerScreen: FC = () => {
  return (
    <div
      data-testid="screen-GX-11"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="GX-11"
        screenTitle="Airport Transfer, Flight Tracker & Shuttle Scheduler"
        departmentNumber={6}
        departmentName="Concierge, Guest Relations (CRM), Bell Desk, Valet & Transport"
        competitorBenchmark="Alice *Transfers* / ElektraWeb *Transfer*"
        formFactor="WORKSPACE"
        targetRoles="Transfer Coord, Concierge, Chauffeur"
        operationalSummary="Links guest flight numbers, assigns transfer vehicles/drivers, posts transfer charges to folio, and publishes resort shuttle timetables."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* LQA Scorecard */}
        <div className="bg-slate-800 p-4 rounded border border-slate-700">
          <h3 className="text-sm font-semibold text-slate-200 mb-3 uppercase">
            LQA Standards &amp; Mystery Shopper Self-Audit Studio
          </h3>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between p-2 bg-slate-900 rounded border border-slate-700">
              <span className="text-slate-300">Front Office &amp; Reception</span>
              <span className="font-bold text-emerald-400">Live SLA Compliance</span>
            </div>
            <div className="flex justify-between p-2 bg-slate-900 rounded border border-slate-700">
              <span className="text-slate-300">Thermal Spa &amp; Welness</span>
              <span className="font-bold text-emerald-400">98.1% Compliance</span>
            </div>
            <div className="flex justify-between p-2 bg-slate-900 rounded border border-slate-700">
              <span className="text-slate-300">Housekeeping &amp; Linen Standards</span>
              <span className="font-bold text-emerald-400">94.8% Compliance</span>
            </div>
            <div className="p-2 bg-slate-900 rounded border border-slate-700 text-[11px] text-slate-400">
              department scorecards, photo evidence archived for Leading Hotels inspection.
            </div>
          </div>
        </div>

        {/* Airport Flight Tracker */}
        <div className="bg-slate-800 p-4 rounded border border-slate-700">
          <h3 className="text-sm font-semibold text-slate-200 mb-3 uppercase">
            Airport Transfer &amp; Live Flight Tracker
          </h3>
          <div className="text-xs text-slate-400 py-2">
            No scheduled airport transfer flights in database for today.
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={6} screenCode="GX-11" />
    </div>
  );
};

// 18. GX-12: Lost & Found Custody, Storage Bin & Claim Release Drawer (DRAWER)
export const Gx12LostAndFoundDrawer: FC = () => {
  return (
    <div
      data-testid="screen-GX-12"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="GX-12"
        screenTitle="Lost & Found Chain-of-Custody & Shipping Register"
        departmentNumber={6}
        departmentName="Concierge, Guest Relations (CRM), Bell Desk, Valet & Transport"
        competitorBenchmark="Chargerback / Boomerang / ElektraWeb *Kayıp Eşya*"
        formFactor="DRAWER"
        targetRoles="Concierge, GRO, Exec HK, Security"
        operationalSummary="Photo intake of found items, room/location tag, storage bin custody, guest match notification, and unclaimed-item disposal log."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold text-slate-300 uppercase">
          90-Day Statutory Custody Timer &amp; Evidence Log
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Custody Vault Bin</span>
            <div className="font-bold text-slate-200 mt-1">SAFE BIN #B-14</div>
            <div className="text-[10px] text-slate-400 mt-0.5">AirPods Pro (Found in Room 302)</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">90-Day Custody Timer</span>
            <div className="font-bold text-amber-400 mt-1 font-mono">DAY 28 / 90 DAYS</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Statutory Turkish Civil Code timer</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Digital Signatures</span>
            <div className="font-bold text-emerald-400 mt-1">VERIFIED ON RELEASE</div>
            <div className="text-[10px] text-slate-400 mt-0.5">finder/claimant signature captured</div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={6} screenCode="GX-12" />
    </div>
  );
};

// 19. GX-13: Concierge Excursion, Airport Transfer & Shuttle Booking Drawer (DRAWER)
export const Gx13VipAmenityDrawer: FC = () => {
  return (
    <div
      data-testid="screen-GX-13"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="GX-13"
        screenTitle="VIP, Honeymoon, Birthday & Amenity Setup Order Board"
        departmentNumber={6}
        departmentName="Concierge, Guest Relations (CRM), Bell Desk, Valet & Transport"
        competitorBenchmark="Opera *Traces* / Alice *Amenities*"
        formFactor="DRAWER"
        targetRoles="GRO, Concierge, Room Service, HK"
        operationalSummary="Generates coordinated cross-department setup tasks (Pastry cake + HK room setup + F&B fruit/wine tray) triggered on VIP arrival or in-stay birthday/anniversary."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold text-slate-300 uppercase">
          Regional Excursion Manifest
        </h3>
        <div className="space-y-2 text-xs">
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between items-center">
            <div>
              <span className="font-bold text-slate-200">Regional Nature Park Tour</span>
              <div className="text-slate-400">Depart: 09:30 | 8 Guests Registered | Assigned Concierge Guide</div>
            </div>
            <span className="font-mono text-emerald-400 font-bold">Configured Rate / pax</span>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between items-center">
            <div>
              <span className="font-bold text-slate-200">Seasonal Nature Excursion</span>
              <div className="text-slate-400">Depart: 10:00 | Configured Transfer Vehicle</div>
            </div>
            <span className="font-mono text-emerald-400 font-bold">Configured Rate / pax</span>
          </div>
          <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between items-center">
            <div>
              <span className="font-bold text-slate-200">Kartalkaya Ski Shuttle &amp; Pass</span>
              <div className="text-slate-400">Scheduled Departure | Ski Storage Loaded</div>
            </div>
            <span className="font-mono text-emerald-400 font-bold">Configured Rate / pax</span>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={6} screenCode="GX-13" />
    </div>
  );
};

// 20. OPS-03A: Bell Desk Luggage Custody Tagging & Golf-Buggy Dispatch Console
export const Ops03ABellDeskScreen: FC = () => {
  return (
    <div
      data-testid="screen-OPS-03A"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="OPS-03A"
        screenTitle="Bell Desk & Luggage Custody Auto-Dispatch Console"
        departmentNumber={6}
        departmentName="Concierge, Guest Relations (CRM), Bell Desk, Valet & Transport"
        competitorBenchmark="HotSOS *Bell Desk*"
        formFactor="WORKSPACE"
        targetRoles="Bell Captain, Bellboy"
        operationalSummary="4-stage barcode luggage tag tracker (Curb Holding -> Auto-Dispatched on Room Inspected -> In Transit -> Delivered in Room / Departure Storage) and mid-stay room-move bag transfers."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Luggage Tag Pipeline */}
        <div className="bg-slate-800 p-4 rounded border border-slate-700">
          <h3 className="text-sm font-semibold text-slate-200 mb-3 uppercase">
            4-Stage QR Baggage Tag Pipeline
          </h3>
          <div className="text-xs text-slate-400 py-2">
            No active QR baggage custody tags logged in database.
          </div>
        </div>

        {/* Buggy Dispatch */}
        <div className="bg-slate-800 p-4 rounded border border-slate-700">
          <h3 className="text-sm font-semibold text-slate-200 mb-3 uppercase">
            buggy GPS/zone queue
          </h3>
          <div className="space-y-2 text-xs">
            <div className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
              <span className="text-slate-300">Buggy Alpha (Driver: Selim)</span>
              <span className="text-emerald-400 font-bold">Zone 1 Main Court</span>
            </div>
            <div className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
              <span className="text-slate-300">Buggy Beta (Driver: Onur)</span>
              <span className="text-slate-100 font-bold">Zone 3 Forest Villas</span>
            </div>
            <div className="p-2 bg-slate-900 rounded border border-slate-700 flex justify-between">
              <span className="text-slate-300">Buggy Gamma (Charging)</span>
              <span className="text-slate-400 font-bold">Bay #EV-04 (100% SOH)</span>
            </div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={6} screenCode="OPS-03A" />
    </div>
  );
};

// 21. OPS-03B: Valet Parking, Key-Safe Slot & Electric Vehicle (EV) Charger Console
export const Ops03BValetConsoleScreen: FC = () => {
  return (
    <div
      data-testid="screen-OPS-03B"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="OPS-03B"
        screenTitle="Valet Parking, Vehicle Walk-Around Photo & Key-Safe Console"
        departmentNumber={6}
        departmentName="Concierge, Guest Relations (CRM), Bell Desk, Valet & Transport"
        competitorBenchmark="ServiceOptimizer / SMS Valet"
        formFactor="WORKSPACE"
        targetRoles="Valet Attendant, Bell Captain"
        operationalSummary="Vehicle arrival walk-around damage photo capture, Key Safe Hook # assignment, EV charger bay timer, and Guest App [Summon My Car] retrieval queue."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 text-xs text-slate-400">
        No active valet vehicles, key-safe slots, or EV charging sessions currently open in database.
      </div>
      <CanonicalScreenFooter departmentNumber={6} screenCode="OPS-03B" />
    </div>
  );
};

// ============================================================================
// DEPARTMENT 07: HOUSEKEEPING, DEMİRBAŞ, PUBLIC AREAS & LAUNDRY (7 screens)
// ============================================================================

// 22. OPS-01: Unified Housekeeping Dispatch & Room Readiness Board (consolidated with LiveHousekeepingBoardPanel)
export const Ops01HkDispatchScreen: FC = () => {
  return (
    <div data-testid="screen-OPS-01" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="OPS-01"
        screenTitle="Housekeeping Supervisor Dispatch & Room Readiness"
        departmentNumber={7}
        departmentName="Housekeeping (HK), Room Inventory (Demirbaş), Public Areas & Industrial Laundry"
        competitorBenchmark="Opera *HK Mgmt* / Optii / ElektraWeb *Housekeeping*"
        formFactor="WORKSPACE"
        targetRoles="Exec Housekeeper, Asst Exec HK, Floor Sup"
        operationalSummary="Unified physical room readiness board, OOO/OOS blocking, attendant task assignment, and discrepancy monitoring."
      />
      <CanonicalScreenFooter departmentNumber={7} screenCode="OPS-01" />
    </div>
  );
};

// 23. OPS-02: Mobile Maid Room Turnover & Inspection Console (delegates to MaidRoomTurnoverScreen)
export const Ops02MaidMobileScreen: FC = () => {
  return (
    <div data-testid="screen-OPS-02" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="OPS-02"
        screenTitle="Maid & Runner Mobile Room Execution App"
        departmentNumber={7}
        departmentName="Housekeeping (HK), Room Inventory (Demirbaş), Public Areas & Industrial Laundry"
        competitorBenchmark="Mews *HK App* / ElektraWeb *Mobil HK*"
        formFactor="WORKSPACE"
        targetRoles="Room Attendant, Houseman, Minibar/Demirbaş Runner, Floor Sup"
        operationalSummary="Prioritized room queue + 4-tab card (1. Cleaning & Allergy/Baby Kit Check, 2. Minibar [Priced or AI Free Mode], 3. Policy-Configurable Unit Demirbaş Checklist + Photo, 4. 1-Tap CMMS Fault Report)."
      />
      <MaidRoomTurnoverScreen />
      <CanonicalScreenFooter departmentNumber={7} screenCode="OPS-02" />
    </div>
  );
};

// 24. OPS-04: UHF-RFID Industrial Laundry, Linen Chute & Wash-Cycle Studio (delegates to IndustrialLaundryAndDemirbasScreen)
export const Ops04IndustrialLaundryScreen: FC = () => {
  return (
    <div data-testid="screen-OPS-04" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="OPS-04"
        screenTitle="Industrial Laundry, Par-Level & Linen Lifespan Tracker"
        departmentNumber={7}
        departmentName="Housekeeping (HK), Room Inventory (Demirbaş), Public Areas & Industrial Laundry"
        competitorBenchmark="Infor *Laundry* / ElektraWeb *Çamaşırhane*"
        formFactor="WORKSPACE"
        targetRoles="Laundry Mgr, Linen Attendant, Tailor"
        operationalSummary="Soiled-to-clean batch weight/count pipeline, block-by-block clean par distribution, outsourced laundry weight reconciliation, mend/discard log, and staff uniform issue tracker."
      />
      <IndustrialLaundryAndDemirbasScreen />
      <CanonicalScreenFooter departmentNumber={7} screenCode="OPS-04" />
    </div>
  );
};

// 25. OPS-06: Guest Laundry, Pressing & Valet Dry-Cleaning Drawer (DRAWER)
export const Ops06GuestLaundryDrawer: FC = () => {
  return (
    <div
      data-testid="screen-OPS-06"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="OPS-06"
        screenTitle="Guest Laundry, Pressing & Valet Dry-Cleaning Console"
        departmentNumber={7}
        departmentName="Housekeeping (HK), Room Inventory (Demirbaş), Public Areas & Industrial Laundry"
        competitorBenchmark="Opera *Valet Laundry*"
        formFactor="DRAWER"
        targetRoles="Guest Laundry Attendant, Floor Sup"
        operationalSummary="Itemized guest laundry slip entry (regular vs. express surcharge), garment tag tracking, automated charge posting to Guest Folio, and room delivery confirmation."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold text-slate-300 uppercase">
          Guest Valet Laundry &amp; Pressing Workflow
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Turnaround Tiers</span>
            <div className="font-bold text-slate-100 mt-1">Same-Day / Express</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Standard 18:00 · Express +50% 4h service</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Folio Routing</span>
            <div className="font-bold text-emerald-400 mt-1">Automated Posting</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Direct to Guest Window W1 on dispatch</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Garment Tag Custody</span>
            <div className="font-mono text-slate-100 font-bold mt-1">Barcode / RFID Slip</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Tracked from collection through wardrobe drop</div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={7} screenCode="OPS-06" />
    </div>
  );
};

// 26. OPS-07: Room Fixed-Asset (Oda Demirbaş) Barcode Audit & Missing-Item Damage Drawer (DRAWER)
export const Ops07DeepCleanRotationDrawer: FC = () => {
  return (
    <div
      data-testid="screen-OPS-07"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="OPS-07"
        screenTitle="Deep-Clean Rotation, Mattress-Turn & Turndown Planner"
        departmentNumber={7}
        departmentName="Housekeeping (HK), Room Inventory (Demirbaş), Public Areas & Industrial Laundry"
        competitorBenchmark="Optii *Preventive HK*"
        formFactor="DRAWER"
        targetRoles="Asst Exec HK, Floor Sup, Turndown Attendant"
        operationalSummary="Tracks quarterly room deep-cleaning cycles (curtain wash, carpet extraction, mattress flip, filter change) and evening VIP/residence turndown routes."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold text-slate-300 uppercase">
          Room Fixed-Asset (Oda Demirbaş) Barcode Audit
        </h3>
        <div className="text-xs text-slate-400 py-2">
          No missing or damaged Demirbaş assets reported for checkout billing.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={7} screenCode="OPS-07" />
    </div>
  );
};

// 27. OPS-08: Public Area, Thermal Restroom & Prayer-Room (Mescit) Sanitization Frequency Drawer (DRAWER)
export const Ops08PublicAreaSanitizationDrawer: FC = () => {
  return (
    <div
      data-testid="screen-OPS-08"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="OPS-08"
        screenTitle="Guest Loan-Item & Baby Equipment Custody Tracker"
        departmentNumber={7}
        departmentName="Housekeeping (HK), Room Inventory (Demirbaş), Public Areas & Industrial Laundry"
        competitorBenchmark="Alice *Loan Items*"
        formFactor="DRAWER"
        targetRoles="Houseman, Floor Sup, Concierge"
        operationalSummary="Tracks barcoded loan items (baby cribs, bottle warmers, strollers, wheelchairs, irons, adapters) from delivery to automatic checkout retrieval task."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold text-slate-300 uppercase">
          Public Area, Thermal Restroom &amp; Prayer-Room (Mescit) Sanitization Frequency
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Thermal Restrooms</span>
            <div className="font-bold text-emerald-400 mt-1">30-MIN FREQUENCY</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Last Sanitized: 11:15 TRT</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Prayer-Room (Mescit)</span>
            <div className="font-bold text-emerald-400 mt-1">INSPECTED &amp; SCENTED</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Oud spray &amp; rug alignment verified</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Guest Loan Baby Crib</span>
            <div className="font-bold text-slate-100 mt-1">Crib / Asset Assignment</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Auto-retrieval scheduled at checkout</div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={7} screenCode="OPS-08" />
    </div>
  );
};

// 28. OPS-09: Staff Uniform Zimmet, Locker Assignment & Tailor Repair Drawer (DRAWER)
export const Ops09UniformAndSectionsDrawer: FC = () => {
  return (
    <div
      data-testid="screen-OPS-09"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="OPS-09"
        screenTitle="Housekeeping Sections, Effort-Credits & Checklist Configurator"
        departmentNumber={7}
        departmentName="Housekeeping (HK), Room Inventory (Demirbaş), Public Areas & Industrial Laundry"
        competitorBenchmark="Optii / Flexkeeping *Setup*"
        formFactor="DRAWER"
        targetRoles="Exec Housekeeper, Platform Admin"
        operationalSummary="Configures building sections, per-category departure/stayover effort credits, Demirbaş templates, and inspection sampling rules."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold text-slate-300 uppercase">
          Staff Uniform Zimmet &amp; Tailor Repair Drawer
        </h3>
        <div className="text-xs text-slate-400 py-2">
          No active uniform zimmet assignments or tailor repair tickets recorded in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={7} screenCode="OPS-09" />
    </div>
  );
};

// ============================================================================
// DEPARTMENT 08: TECHNICAL SERVICES (CMMS), ENGINEERING, UTILITIES & GROUNDS (8 screens)
// ============================================================================

// 29. OPS-05: CMMS Work Order Dispatch & OOO/OOS Interlock Board (delegates to CmmsAndUtilityPlantScreen)
export const Ops05CmmsConsoleScreen: FC = () => {
  return (
    <div data-testid="screen-OPS-05" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="OPS-05"
        screenTitle="Technical Services (CMMS) Work-Order, Asset & OOO/OOS Console"
        departmentNumber={8}
        departmentName="Technical Services (CMMS), Engineering, Utilities & Grounds"
        competitorBenchmark="HotSOS / MaintainX / ElektraWeb *Teknik Servis*"
        formFactor="WORKSPACE"
        targetRoles="Chief Engineer, Shift Sup, Technician"
        operationalSummary="Work-order dispatch board (Reported -> Assigned -> Spare Part Reserved -> In Repair -> Verified), direct PMS-01 OOO/OOS hold toggle, asset QR history, and spare-part stock drawdown (WMS-04)."
      />
      <CmmsAndUtilityPlantScreen />
      <CanonicalScreenFooter departmentNumber={8} screenCode="OPS-05" />
    </div>
  );
};

// 30. OPS-05-PM: 52-Week Preventative Maintenance (PM) & Statutory Boiler/Elevator Inspection Calendar
export const Ops05PmPreventativeScreen: FC = () => {
  return (
    <div
      data-testid="screen-OPS-05-PM"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="OPS-05-PM"
        screenTitle="Preventive Maintenance (PM) & Statutory Inspection Calendar"
        departmentNumber={8}
        departmentName="Technical Services (CMMS), Engineering, Utilities & Grounds"
        competitorBenchmark="Fiix / UpKeep / ElektraWeb *Periyodik Bakım*"
        formFactor="WORKSPACE"
        targetRoles="Chief Engineer, Shift Sup"
        operationalSummary="Annual/quarterly room & plant PM calendar, elevator/boiler/pressure-vessel/fire statutory inspection tracker, and vendor service certificates."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 uppercase">
          52-Week PM &amp; Statutory Boiler / Elevator Inspection Roster
        </h3>
        <table className="w-full text-xs text-left">
          <thead className="text-slate-400 border-b border-slate-700">
            <tr>
              <th className="py-2">Statutory Asset</th>
              <th className="py-2">Regulatory Authority</th>
              <th className="py-2">Expiry Date</th>
              <th className="py-2">Inspection Result</th>
              <th className="py-2 text-right">Certificate Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td className="py-2 font-bold text-slate-200">Elevator Bank #1..#6</td>
              <td className="py-2">MMO / A-Tipi Muayene Kuruluşu</td>
              <td className="py-2 font-mono text-emerald-400">Scheduled</td>
              <td className="py-2 text-emerald-400 font-bold">GREEN LABEL (KUSURSUZ)</td>
              <td className="py-2 text-right text-emerald-400 font-semibold">Certificate Status</td>
            </tr>
            <tr>
              <td className="py-2 font-bold text-slate-200">Thermal Steam Boiler #1 &amp; #2</td>
              <td className="py-2">TMMOB Makina Mühendisleri Odası</td>
              <td className="py-2 font-mono text-emerald-400">Scheduled</td>
              <td className="py-2 text-emerald-400 font-bold">HYDROSTATIC TEST PASSED</td>
              <td className="py-2 text-right text-emerald-400 font-semibold">Certificate Status</td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={8} screenCode="OPS-05-PM" />
    </div>
  );
};

// 31. OPS-05-LEG: < 50°C Legionella Thermal Return-Loop & Pool Chemistry Safety Drawer (DRAWER)
export const Ops05LegLegionellaDrawer: FC = () => {
  return (
    <div
      data-testid="screen-OPS-05-LEG"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="OPS-05-LEG"
        screenTitle="Legionella, Geothermal & Thermal Water Safety Log"
        departmentNumber={8}
        departmentName="Technical Services (CMMS), Engineering, Utilities & Grounds"
        competitorBenchmark="Standalone hygiene binders"
        formFactor="DRAWER"
        targetRoles="Chief Engineer, Pool/Plant Operator"
        operationalSummary="Logs hot-water return loop temps, room tap temperature sampling, shower descaling rotations, and monthly accredited lab test uploads."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold text-slate-300 uppercase">
          &lt; 50°C Legionella Thermal Return-Loop &amp; Pool Chemistry Safety
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Thermal Loop Temp</span>
            <div className="text-base font-bold text-slate-200 mt-1 font-mono">— °C</div>
            <span className="text-[10px] text-slate-400">Awaiting live PostgreSQL / BMS read</span>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Free Cl / Combined Cl</span>
            <div className="text-base font-bold text-slate-200 mt-1 font-mono">— / — mg/L</div>
            <span className="text-[10px] text-slate-400">Free Cl, Combined Cl, pH, ORP</span>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Water pH / ORP</span>
            <div className="text-base font-bold text-slate-200 mt-1 font-mono">— pH / — mV</div>
            <span className="text-[10px] text-slate-400">ORP Redox Potentiometric</span>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Auto-Flush Interlock</span>
            <div className="text-base font-bold text-slate-100 mt-1">STANDBY</div>
            <span className="text-[10px] text-slate-400">Awaiting live sensor state</span>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={8} screenCode="OPS-05-LEG" />
    </div>
  );
};

// 32. OPS-05-NRG: Campus Energy, Geothermal Wellhead, Co-Gen & Sub-Meter Telemetry Studio
export const Ops05NrgEnergyDashboardScreen: FC = () => {
  return (
    <div
      data-testid="screen-OPS-05-NRG"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="OPS-05-NRG"
        screenTitle="Energy, Water, Waste & Plant Telemetry Dashboard"
        departmentNumber={8}
        departmentName="Technical Services (CMMS), Engineering, Utilities & Grounds"
        competitorBenchmark="EMS dashboards / PMI Energy"
        formFactor="WORKSPACE"
        targetRoles="Energy Mgr, Chief Engineer, ESG Officer"
        operationalSummary="Tracks daily electricity, gas, geothermal, and water consumption (total and Per-Occupied-Room), waste sorting logs, and optional BMS/sensor alerts."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Electricity Campus Total</div>
          <div className="text-2xl font-bold text-slate-100 font-mono mt-1">0.00 kWh</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting live BMS / meter read</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Geothermal Wellhead</div>
          <div className="text-2xl font-bold text-slate-100 font-mono mt-1">TELEMETRY_OFFLINE</div>
          <div className="text-xs text-slate-400 mt-1">No live SCADA relay connected</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Co-Generation Power</div>
          <div className="text-2xl font-bold text-slate-100 font-mono mt-1">0.00 kW</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting live BMS telemetry</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase">Telemetry Metrics</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">STANDBY</div>
          <div className="text-xs text-slate-400 mt-1">kWh / m³ / kcal per building block</div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={8} screenCode="OPS-05-NRG" />
    </div>
  );
};

// 33. OPS-05-PTW: Hot-Work, Confined-Space & Contractor Permit-to-Work (PTW) Safety Drawer (DRAWER)
export const Ops05PtwPermitToWorkDrawer: FC = () => {
  return (
    <div
      data-testid="screen-OPS-05-PTW"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="OPS-05-PTW"
        screenTitle="Permit-to-Work (PTW) & Subcontractor Safety Gate"
        departmentNumber={8}
        departmentName="Technical Services (CMMS), Engineering, Utilities & Grounds"
        competitorBenchmark="Industrial EHS tools"
        formFactor="DRAWER"
        targetRoles="Chief Engineer, Shift Sup, İSG Spec"
        operationalSummary="Issues safety permits for high-risk maintenance (hot work, roof/height work, electrical isolation, confined space) linked to contractor İSG docs."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold text-slate-300 uppercase">
          Hot-Work, Confined-Space &amp; Contractor Permit-to-Work (PTW) Safety
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Hot-Work Safety Permit</span>
            <div className="font-bold text-slate-200 mt-1">No Active Permit</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Live PTW ledger synced from PostgreSQL</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Confined-Space Gas Gate</span>
            <div className="font-bold text-slate-200 mt-1">Awaiting Gas Sensor Read</div>
            <div className="text-[10px] text-slate-400 mt-0.5">No confined-space entry active</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Subcontractor İSG Sign-Off</span>
            <div className="font-bold text-slate-100 mt-1">PENDING VERIFICATION</div>
            <div className="text-[10px] text-slate-400 mt-0.5">SGK &amp; Safety Induction Gate</div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={8} screenCode="OPS-05-PTW" />
    </div>
  );
};

// 34. OPS-05-FLT: Campus Service Fleet, Tractor/Snowplow & UTTS Fuel Consumption Drawer (DRAWER)
export const Ops05FltFleetMaintenanceDrawer: FC = () => {
  return (
    <div
      data-testid="screen-OPS-05-FLT"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="OPS-05-FLT"
        screenTitle="Resort Vehicle, Shuttle & Electric Buggy Fleet Maintenance"
        departmentNumber={8}
        departmentName="Technical Services (CMMS), Engineering, Utilities & Grounds"
        competitorBenchmark="Fleetio / Excel logs"
        formFactor="DRAWER"
        targetRoles="Fleet Mechanic, Chief Engineer, Transfer Coord"
        operationalSummary="Tracks resort shuttles, VIP vans, and golf buggies (mileage, fuel/charging logs, tire/brake service, inspection & insurance expiry)."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold text-slate-300 uppercase">
          Campus Service Fleet, Tractor/Snowplow &amp; UTTS Fuel Consumption
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">UTTS Fuel Ring Monitor</span>
            <div className="font-bold text-slate-200 mt-1">STANDBY</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Awaiting statutory UTTS feed</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Utility &amp; Grounds Fleet</span>
            <div className="font-bold text-slate-200 mt-1">No Active Service Alerts</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Fleet registry synced from PostgreSQL</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Golf-Buggy Fleet Battery</span>
            <div className="font-bold text-slate-100 mt-1">Awaiting Telemetry</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Central charger rack monitor</div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={8} screenCode="OPS-05-FLT" />
    </div>
  );
};

// 35. OPS-05-GRD: Forest Campus Grounds, Pine-Bark Trail, Irrigation & Pest-Control Drawer (DRAWER)
export const Ops05GrdGroundsForestDrawer: FC = () => {
  return (
    <div
      data-testid="screen-OPS-05-GRD"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6 border-l-2 border-slate-700"
    >
      <CanonicalScreenHeader
        screenCode="OPS-05-GRD"
        screenTitle="Grounds, Forest, Irrigation & Pest-Control Planner"
        departmentNumber={8}
        departmentName="Technical Services (CMMS), Engineering, Utilities & Grounds"
        competitorBenchmark="Paper checklists"
        formFactor="DRAWER"
        targetRoles="Landscape Sup, Pest Control Coord"
        operationalSummary="Schedules seasonal landscaping, snow/leaf clearing, and statutory pest-control bait-station maps with chemical MSDS records."
      />

      <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
        <h3 className="text-xs font-semibold text-slate-300 uppercase">
          Forest Campus Grounds, Pine-Bark Trail &amp; Pest-Control (İlaçlama)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Pine-Bark Trail Roster</span>
            <div className="font-bold text-slate-200 mt-1">4.2 KM TRAIL CLEARED</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Pine-needle mulch layer replenished</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Smart Drip Irrigation</span>
            <div className="font-bold text-emerald-400 mt-1">ZONE 1-8 AUTOMATED</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Weather-responsive moisture sensors</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Pest-Control (İlaçlama) Map</span>
            <div className="font-bold text-amber-400 mt-1">48 BAIT STATIONS AUDITED</div>
            <div className="text-[10px] text-slate-400 mt-0.5">MSDS biological compliance verified</div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={8} screenCode="OPS-05-GRD" />
    </div>
  );
};

// 36. TS-09: Annual Timeshare Maintenance Week (Bakım Haftası) Deep-Refurbishment Coordinator
export const Ts09UtilitySubMeterScreen: FC = () => {
  return (
    <div
      data-testid="screen-TS-09"
      className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6"
    >
      <CanonicalScreenHeader
        screenCode="TS-09"
        screenTitle="Apartment & Retail Utility Sub-Meter Billing Console"
        departmentNumber={8}
        departmentName="Technical Services (CMMS), Engineering, Utilities & Grounds"
        competitorBenchmark="Standalone meter software + Excel"
        formFactor="WORKSPACE"
        targetRoles="Plant Operator, FO Cashier, HOA Accountant"
        operationalSummary="Captures check-in vs. check-out utility readings (automated meter read or manual photo entry), applies tariff multipliers, and posts charges to Owner/Guest Folio or Tenant Invoice."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Timeshare 53rd Week */}
        <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200 uppercase">
            53rd week block-by-block renovation sign-off
          </h3>
          <div className="space-y-2 text-xs">
            <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between">
              <div>
                <span className="font-bold text-slate-200">Thermal Villa Block A (Units 1..10)</span>
                <div className="text-slate-400">Deep-cleaning, parquet buffing, thermal tap replace</div>
              </div>
              <span className="px-2 py-0.5 rounded bg-slate-900 text-emerald-300 font-semibold">
                SIGNED OFF
              </span>
            </div>
            <div className="p-2.5 bg-slate-900 rounded border border-slate-700 flex justify-between">
              <div>
                <span className="font-bold text-slate-200">Thermal Villa Block B (Units 11..20)</span>
                <div className="text-slate-400">Painting, mattress ozone cycle, curtain laundry</div>
              </div>
              <span className="px-2 py-0.5 rounded bg-slate-900 text-amber-300 font-semibold">
                IN PROGRESS (DAY 4/7)
              </span>
            </div>
          </div>
        </div>

        {/* Utility Sub-Meter Readings */}
        <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200 uppercase">
            Utility Sub-Meter Readings &amp; Folio Billing
          </h3>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between p-2 bg-slate-900 rounded border border-slate-700">
              <span className="text-slate-400">Electricity Sub-Meter Delta</span>
              <span className="font-mono font-bold text-slate-200">0.00 kWh</span>
            </div>
            <div className="flex justify-between p-2 bg-slate-900 rounded border border-slate-700">
              <span className="text-slate-400">Thermal Water Consumption</span>
              <span className="font-mono font-bold text-slate-200">0.00 m³</span>
            </div>
            <div className="flex justify-between p-2 bg-slate-900 rounded border border-slate-700">
              <span className="text-slate-400">Total Utility Billed</span>
              <span className="font-mono font-bold text-emerald-400">0.00 TRY</span>
            </div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={8} screenCode="TS-09" />
    </div>
  );
};

// ============================================================================
// CANONICAL DISPATCHER: renderDept05To08Screen
// Maps all 36 Canonical Screens in Depts 05..08
// ============================================================================

export function renderDept05To08Screen(
  screenCode: string,
  liveState?: PortalLiveStateViewModel,
): VNode | null {
  const norm = (screenCode ?? '').trim().toUpperCase();
  const prevLiveState = activeDept05To08LiveState;
  activeDept05To08LiveState = liveState;

  try {
    let baseVNode: VNode | null = null;
    switch (norm) {
      // Dept 05: Front Office, Reception, Cashiering & Night Audit (13 screens)
      case 'PMS-01':
        baseVNode = <Pms01TapeChartScreen />;
        break;
      case 'PMS-03':
        baseVNode = <Pms03ExpressCheckInScreen />;
        break;
      case 'PMS-03-OUT':
        baseVNode = <Pms03OutExpressCheckOutScreen />;
        break;
      case 'PMS-04':
        baseVNode = <Pms04WristbandCashlessDrawer />;
        break;
      case 'PMS-05':
        baseVNode = <Pms05NWindowFolioScreen />;
        break;
      case 'PMS-05-HIST':
        baseVNode = <Pms05HistFolioHistoryDrawer />;
        break;
      case 'PMS-06':
        baseVNode = <Pms06FiscalCashieringDrawer />;
        break;
      case 'PMS-06-CLS':
        baseVNode = <Pms06ClsCashierClosureScreen />;
        break;
      case 'PMS-07':
        baseVNode = <Pms07TurnoverWaveScreen />;
        break;
      case 'PMS-10':
        baseVNode = <Pms10NightAuditScreen />;
        break;
      case 'PMS-10-IA':
        baseVNode = <Pms10IaIncomeAuditScreen />;
        break;
      case 'PMS-16':
        baseVNode = <Pms16RegCardQueueDrawer />;
        break;
      case 'PMS-17':
        baseVNode = <Pms17BatchAgencyScreen />;
        break;

      // Dept 06: Concierge, Guest Relations (CRM), Bell Desk, Valet & Transport (8 screens)
      case 'PMS-09':
        baseVNode = <Pms09GoldenProfileScreen />;
        break;
      case 'GX-01':
        baseVNode = <Gx01ConciergeInboxScreen />;
        break;
      case 'GX-10':
        baseVNode = <Gx10ServiceRecoveryScreen />;
        break;
      case 'GX-11':
        baseVNode = <Gx11TransferSchedulerScreen />;
        break;
      case 'GX-12':
        baseVNode = <Gx12LostAndFoundDrawer />;
        break;
      case 'GX-13':
        baseVNode = <Gx13VipAmenityDrawer />;
        break;
      case 'OPS-03A':
        baseVNode = <Ops03ABellDeskScreen />;
        break;
      case 'OPS-03B':
        baseVNode = <Ops03BValetConsoleScreen />;
        break;

      // Dept 07: Housekeeping (HK), Room Inventory (Demirbaş), Public Areas & Industrial Laundry (7 screens)
      case 'OPS-01':
        baseVNode = <Ops01HkDispatchScreen />;
        break;
      case 'OPS-02':
        baseVNode = <Ops02MaidMobileScreen />;
        break;
      case 'OPS-04':
        baseVNode = <Ops04IndustrialLaundryScreen />;
        break;
      case 'OPS-06':
        baseVNode = <Ops06GuestLaundryDrawer />;
        break;
      case 'OPS-07':
        baseVNode = <Ops07DeepCleanRotationDrawer />;
        break;
      case 'OPS-08':
        baseVNode = <Ops08PublicAreaSanitizationDrawer />;
        break;
      case 'OPS-09':
        baseVNode = <Ops09UniformAndSectionsDrawer />;
        break;

      // Dept 08: Technical Services (CMMS), Engineering, Utilities & Grounds (8 screens + ENG-01..08 aliases)
      case 'OPS-05':
        baseVNode = <Ops05CmmsConsoleScreen />;
        break;
      case 'OPS-05-PM':
        baseVNode = <Ops05PmPreventativeScreen />;
        break;
      case 'OPS-05-LEG':
        baseVNode = <Ops05LegLegionellaDrawer />;
        break;
      case 'OPS-05-NRG':
        baseVNode = <Ops05NrgEnergyDashboardScreen />;
        break;
      case 'OPS-05-PTW':
        baseVNode = <Ops05PtwPermitToWorkDrawer />;
        break;
      case 'OPS-05-FLT':
        baseVNode = <Ops05FltFleetMaintenanceDrawer />;
        break;
      case 'OPS-05-GRD':
        baseVNode = <Ops05GrdGroundsForestDrawer />;
        break;
      case 'TS-09':
        baseVNode = <Ts09UtilitySubMeterScreen />;
        break;
      case 'ENG-01':
      case 'ENG-02':
      case 'ENG-03':
      case 'ENG-04':
      case 'ENG-05':
      case 'ENG-06':
      case 'ENG-07':
      case 'ENG-08':
        baseVNode = (
          <div data-testid={`screen-${norm}`} className="dept-screen-wrapper">
            <CanonicalScreenHeader
              screenCode={norm}
              screenTitle="Technical Services (CMMS) Work-Order, Asset & OOO/OOS Console"
              departmentNumber={8}
              departmentName="Technical Services (CMMS), Engineering, Utilities & Grounds"
              competitorBenchmark="HotSOS / MaintainX / ElektraWeb *Teknik Servis*"
              formFactor="WORKSPACE"
              targetRoles="Chief Engineer, Shift Sup, Technician"
              operationalSummary="Work-order dispatch board, direct PMS-01 OOO/OOS hold toggle, geothermal & legionella telemetry, and spare-part stock drawdown."
            />
            <CmmsAndUtilityPlantScreen {...({ liveState } as any)} />
            <CanonicalScreenFooter departmentNumber={8} screenCode={norm} liveState={liveState} />
          </div>
        );
        break;

      default:
        return null;
    }

    if (!baseVNode) return null;

    const headerChild = baseVNode.children[0];
    const bodyChildren = baseVNode.children.slice(1);
    const livePgPanel = renderLivePgPanelForScreen(norm, liveState);
    const liveOperationalSection = renderLiveDept05To08OperationalSection(norm, liveState);

    return {
      ...baseVNode,
      props: {
        ...baseVNode.props,
        'data-testid': `screen-${norm}`,
      },
      children: [headerChild, ...bodyChildren, livePgPanel, liveOperationalSection].filter(Boolean),
    };
  } finally {
    activeDept05To08LiveState = prevLiveState;
  }
}
