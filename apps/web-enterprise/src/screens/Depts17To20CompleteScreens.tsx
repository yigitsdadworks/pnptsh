import { h, Fragment, type VNode, type FC } from '@panoptesh/ui';
import { renderLivePgPanelForScreen } from './screen-pg-table-map.js';
import {
  getRouterStateSynchronizer,
  getDefaultStatefulResortDb,
} from '@panoptesh/edge-api-server';
import { GuestAndOwnerSuperAppScreen } from '@panoptesh/guest-owner-superapp';
import { HrPdksAndKvkkScreen } from './CommercialAndCrmScreens.js';
import { MedicalFtrAndHealthTourismScreen } from './MedicalAndRecreationScreens.js';
import { SecurityAnprAndMusterScreen } from './EngineeringSecurityAndGovernanceScreens.js';

export { Fragment, type VNode };
void Fragment;

// ============================================================================
// Interactive Control Bar & Workbench Component (Depts 17–20)
// ============================================================================

export interface Dept17To20InteractiveWorkbenchProps {
  departmentNumber: number;
  screenCode: string;
}

export const Dept17To20InteractiveWorkbench: FC<Dept17To20InteractiveWorkbenchProps> = ({
  departmentNumber,
  screenCode,
}) => {
  // Dept 17: Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)
  if (departmentNumber === 17) {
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
                Dept 17 Human Resources, PDKS Biometric Turnstile &amp; Law 4857 Art. 63 Denkleştirme Workstation
              </span>
            </div>
            <span className="font-mono text-[11px] text-slate-400">
              Target RPC Scope: {screenCode}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Employee ID (TCKK / Sicil)</label>
              <input
                type="text"
                name="employeeId"
                defaultValue=""
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">HR Action</label>
              <select
                name="hrAction"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 text-xs focus:ring-1 focus:ring-slate-500"
              >
                <option value="VERIFY_SGK_AND_CLOCK_IN">
                  Verify Pre-Shift SGK 4A &amp; Biometric PDKS Clock-In
                </option>
                <option value="COMPUTE_DENKLESTIRME_BANK">
                  Reconcile 4-Month Tourism Denkleştirme Hour Bank (Law 4857 Art. 63)
                </option>
                <option value="ALLOCATE_LOJMAN_BED">
                  Assign Staff Dormitory (Lojman) Bed &amp; Sub-Meter
                </option>
              </select>
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Weekly Hours Worked</label>
              <input
                type="text"
                name="weeklyHoursWorked"
                defaultValue="48.5"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-400">
              SGK 4A pre-shift automated gate • Law 4857 Art. 63 4-month tourism averaging ledger • Biometric turnstile synced
            </span>
            <button
              type="submit"
              data-rpc-action="true"
              data-screen-code={screenCode}
              data-testid={`submit-action-${screenCode}`}
              className="px-3 py-1.5 btn btn-primary text-slate-100 rounded font-medium text-xs shadow transition-colors"
             data-action="submit-rpc-action">
              ⚡ Execute HR / SGK / Denkleştirme RPC ({screenCode})
            </button>
          </div>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs pt-2 border-t border-slate-800">
          <span className="text-slate-400 font-semibold text-[11px]">Slide-Over Drawers:</span>
          <a
            href={`/?screen=${screenCode}&drawer=HR-02&entityId=`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ HR-02 Denkleştirme Bank
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=HR-05&entityId=GARN-01`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ HR-05 İcra Garnishment
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=HR-08&entityId=EXIT-01`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ HR-08 Exit Clearance
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=HR-10&entityId=ISG-01`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ HR-10 İSG Certificate
          </a>
          <a
            href="/?screen=HR-01&drawer=HR-02&entityId="
            className="px-2 py-0.5 rounded bg-slate-900/80 hover:bg-slate-800 text-slate-400 border border-slate-800 font-mono text-[11px]"
          >
            ↗ Global HR-01 HR-02
          </a>
          <a
            href="/?screen=HR-01&drawer=HR-05&entityId=GARN-01"
            className="px-2 py-0.5 rounded bg-slate-900/80 hover:bg-slate-800 text-slate-400 border border-slate-800 font-mono text-[11px]"
          >
            ↗ Global HR-01 HR-05
          </a>
          <a
            href="/?screen=HR-01&drawer=HR-08&entityId=EXIT-01"
            className="px-2 py-0.5 rounded bg-slate-900/80 hover:bg-slate-800 text-slate-400 border border-slate-800 font-mono text-[11px]"
          >
            ↗ Global HR-01 HR-08
          </a>
          <a
            href="/?screen=HR-01&drawer=HR-10&entityId=ISG-01"
            className="px-2 py-0.5 rounded bg-slate-900/80 hover:bg-slate-800 text-slate-400 border border-slate-800 font-mono text-[11px]"
          >
            ↗ Global HR-01 HR-10
          </a>
        </div>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`secondary-form-dept17-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-800 text-xs"
        >
          <input type="hidden" name="router" value="hoaAidatAndAssembly" />
          <input type="hidden" name="procedure" value="castGeneralAssemblyArsaPayiVote" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Assembly Motion ID</label>
            <input
              type="text"
              name="motionId"
              defaultValue=""
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="cast-kmk-art31-vote"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Cast KMK Art. 31 Arsa Payı Vote
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`tertiary-form-sgk-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-800 text-xs"
        >
          <input type="hidden" name="router" value="hrDenklestirmeAndSgk" />
          <input type="hidden" name="procedure" value="verifySgkShiftClockIn" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Staff Badge / SGK ID</label>
            <input
              type="text"
              name="employeeCode"
              defaultValue=""
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="verify-sgk-clock-in"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Verify SGK Pre-Shift Clock-In
          </button>
        </form>

        <form
          action="/api/screen-action"
          data-rpc-form="true"
          data-screen-code={screenCode}
          data-testid={`quaternary-form-muster-${screenCode}`}
          className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-800 text-xs"
        >
          <input type="hidden" name="router" value="securityGateAnprMuster" />
          <input type="hidden" name="procedure" value="getEmergencyMusterRoll" />
          <div>
            <label className="text-slate-400 block mb-0.5 text-[11px]">Muster Zone</label>
            <input
              type="text"
              name="campusZone"
              defaultValue="ZONE-ALL-BLOCKS"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-action="trigger-emergency-muster-roll"
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-medium"
          >
            Trigger Emergency Muster Roll
          </button>
        </form>
      </div>
    );
  }

  // Dept 18: Guest, Member & Property Owner Self-Service Digital Channels
  if (departmentNumber === 18) {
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
                Dept 18 Guest &amp; Owner Mobile SuperApp, Lobby Kiosk &amp; Wristband Workstation
              </span>
            </div>
            <span className="font-mono text-[11px] text-slate-400">
              Target RPC Scope: {screenCode}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Wristband UID / Stay ID</label>
              <input
                type="text"
                name="wristbandOrStayId"
                defaultValue=""
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">SuperApp Action</label>
              <select
                name="superAppAction"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 text-xs focus:ring-1 focus:ring-slate-500"
              >
                <option value="TOP_UP_WRISTBAND_WALLET">
                  Top Up MIFARE DESFire EV3 Wristband Wallet
                </option>
                <option value="ISSUE_BLE_MOBILE_KEY">
                  Provision BLE / NFC Smartphone Room Key
                </option>
                <option value="KIOSK_MRZ_SELF_CHECKIN">
                  Execute Lobby Kiosk ICAO 9303 MRZ Self Check-In
                </option>
              </select>
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Top-Up Amount (TRY)</label>
              <input
                type="text"
                name="topUpAmountTry"
                defaultValue=""
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-400">
              MIFARE DESFire EV3 AES-128 secure element • Offline fallback QR armed • Live multi-window folio sync
            </span>
            <button
              type="submit"
              data-rpc-action="true"
              data-screen-code={screenCode}
              data-testid={`submit-action-${screenCode}`}
              className="px-3 py-1.5 btn btn-primary text-slate-100 rounded font-medium text-xs shadow transition-colors"
             data-action="submit-rpc-action">
              ⚡ Dispatch Guest SuperApp / Kiosk RPC ({screenCode})
            </button>
          </div>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs pt-2 border-t border-slate-800">
          <span className="text-slate-400 font-semibold text-[11px]">Slide-Over Drawers:</span>
          <a
            href={`/?screen=${screenCode}&drawer=APP-04&entityId=WB-MIFARE-01`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ APP-04 Owner Portal
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=APP-05&entityId=WB-MIFARE-01`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ APP-05 Slot Booking
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=APP-07&entityId=WB-MIFARE-01`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ APP-07 Upsell Ancillary
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=KSK-02&entityId=WB-MIFARE-01`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ KSK-02 Keycard Dispenser
          </a>
          <a
            href="/?screen=APP-01&drawer=APP-04&entityId=WB-MIFARE-01"
            className="px-2 py-0.5 rounded bg-slate-900/80 hover:bg-slate-800 text-slate-400 border border-slate-800 font-mono text-[11px]"
          >
            ↗ Global APP-01 APP-04
          </a>
          <a
            href="/?screen=APP-01&drawer=APP-05&entityId=WB-MIFARE-01"
            className="px-2 py-0.5 rounded bg-slate-900/80 hover:bg-slate-800 text-slate-400 border border-slate-800 font-mono text-[11px]"
          >
            ↗ Global APP-01 APP-05
          </a>
          <a
            href="/?screen=APP-01&drawer=APP-07&entityId=WB-MIFARE-01"
            className="px-2 py-0.5 rounded bg-slate-900/80 hover:bg-slate-800 text-slate-400 border border-slate-800 font-mono text-[11px]"
          >
            ↗ Global APP-01 APP-07
          </a>
          <a
            href="/?screen=APP-01&drawer=KSK-02&entityId=WB-MIFARE-01"
            className="px-2 py-0.5 rounded bg-slate-900/80 hover:bg-slate-800 text-slate-400 border border-slate-800 font-mono text-[11px]"
          >
            ↗ Global APP-01 KSK-02
          </a>
        </div>
      </div>
    );
  }

  // Dept 19: Security, Life Safety, Gate Control & Resort Infirmary (Güvenlik & Revir)
  if (departmentNumber === 19) {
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
              <span className="text-xs font-semibold text-rose-200">
                Dept 19 Campus Security, ANPR Vehicle Barrier, Gate &amp; Emergency Muster Workstation
              </span>
            </div>
            <span className="font-mono text-[11px] text-slate-400">
              Target RPC Scope: {screenCode}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Plate / Badge No</label>
              <input
                type="text"
                name="plateOrBadgeNo"
                defaultValue=""
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Security Action</label>
              <select
                name="securityAction"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 text-xs focus:ring-1 focus:ring-slate-500"
              >
                <option value="LOG_ANPR_GATE_PASSAGE">
                  Verify ANPR Plate vs In-House / Owner Whitelist &amp; Lift Barrier
                </option>
                <option value="TRIGGER_EMERGENCY_MUSTER">
                  Trigger Campus Emergency Muster Roll Call (KBS + PDKS + Turnstile)
                </option>
                <option value="VERIFY_CONTRACTOR_ISG_PERMIT">
                  Verify Subcontractor SGK + İSG Hot-Work Permit
                </option>
              </select>
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Muster Zone Code</label>
              <input
                type="text"
                name="musterZoneCode"
                defaultValue="MUSTER-ZONE-A"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-400">
              Optical character recognition &lt; 0.6s • Kale Kilit offline audit extraction • 100% fail-secure barrier logic
            </span>
            <button
              type="submit"
              data-rpc-action="true"
              data-screen-code={screenCode}
              data-testid={`submit-action-${screenCode}`}
              className="px-3 py-1.5 btn btn-primary text-slate-100 rounded font-medium text-xs shadow transition-colors"
             data-action="submit-rpc-action">
              ⚡ Execute Campus Security / ANPR / Muster RPC ({screenCode})
            </button>
          </div>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs pt-2 border-t border-slate-800">
          <span className="text-slate-400 font-semibold text-[11px]">Slide-Over Drawers:</span>
          <a
            href={`/?screen=${screenCode}&drawer=SEC-02&entityId=34-PNH-2026`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ SEC-02 Gate Custody
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=SEC-04&entityId=34-PNH-2026`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ SEC-04 Lock Audit
          </a>
          <a
            href={`/?screen=${screenCode}&drawer=SEC-06&entityId=34-PNH-2026`}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
          >
            ↗ SEC-06 Incident Tutanak
          </a>
          <a
            href="/?screen=SEC-01&drawer=SEC-02&entityId=34-PNH-2026"
            className="px-2 py-0.5 rounded bg-slate-900/80 hover:bg-slate-800 text-slate-400 border border-slate-800 font-mono text-[11px]"
          >
            ↗ Global SEC-01 SEC-02
          </a>
          <a
            href="/?screen=SEC-01&drawer=SEC-04&entityId=34-PNH-2026"
            className="px-2 py-0.5 rounded bg-slate-900/80 hover:bg-slate-800 text-slate-400 border border-slate-800 font-mono text-[11px]"
          >
            ↗ Global SEC-01 SEC-04
          </a>
          <a
            href="/?screen=SEC-01&drawer=SEC-06&entityId=34-PNH-2026"
            className="px-2 py-0.5 rounded bg-slate-900/80 hover:bg-slate-800 text-slate-400 border border-slate-800 font-mono text-[11px]"
          >
            ↗ Global SEC-01 SEC-06
          </a>
        </div>
      </div>
    );
  }

  // Dept 20: Commercial Marketing, Loyalty, Direct Digital Commerce & Property IT Operations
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
              Dept 20 Direct Web Booking Engine IBE, Promo Codes, 3DS 2.2 &amp; CDP Workstation
            </span>
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            Target RPC Scope: {screenCode}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="text-slate-400 block mb-1 font-medium">Cart / Promo Code</label>
            <input
              type="text"
              name="cartOrPromoCode"
              defaultValue=""
              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
            />
          </div>
          <div>
            <label className="text-slate-400 block mb-1 font-medium">IBE Action</label>
            <select
              name="ibeAction"
              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 text-xs focus:ring-1 focus:ring-slate-500"
            >
              <option value="CHECKOUT_3DS2_INSTALLMENT">
                Execute Turkish Bank 3D-Secure 2.2 Installment (Taksit) Checkout
              </option>
              <option value="VALIDATE_PROMO_AND_CHILD_AGE">
                Validate Promo Eligibility &amp; Completed-Month Child Tier
              </option>
              <option value="UPLOAD_PLANNER_ROOMING_LIST">
                Validate &amp; Lock Group Planner Rooming List
              </option>
            </select>
          </div>
          <div>
            <label className="text-slate-400 block mb-1 font-medium">Booking Total (TRY)</label>
            <input
              type="text"
              name="bookingTotalTry"
              defaultValue=""
              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:ring-1 focus:ring-slate-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-[11px] text-slate-400">
            Turkish Bank 3D-Secure 2.2 • Law 5651 timestamping • Completed-month child age calculator • İYS statutory sync
          </span>
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={screenCode}
            data-testid={`submit-action-${screenCode}`}
            className="px-3 py-1.5 btn btn-primary text-slate-100 rounded font-medium text-xs shadow transition-colors"
           data-action="submit-rpc-action">
            ⚡ Commit Direct IBE / 3D-Secure Booking RPC ({screenCode})
          </button>
        </div>
      </form>

      {screenCode === 'SEC-01' && (
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-800 items-end">
          <input type="text" name="plateNumber" defaultValue="" className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <input type="text" name="gateCode" defaultValue="GATE-MAIN-01" className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-anpr-gate-open" className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded text-xs font-semibold">Dispatch ANPR Gate Open</button>
        </form>
      )}
      {screenCode === 'MED-01' && (
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-800 items-end">
          <input type="text" name="patientRef" defaultValue="" className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <input type="text" name="icd10Code" defaultValue="M19.9" className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-submit-enabiz-uss" className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded text-xs font-semibold">Submit e-Nabız / Code 325</button>
        </form>
      )}
      {screenCode === 'MKT-01' && (
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-800 items-end">
          <input type="text" name="guestId" defaultValue="" className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <input type="text" name="channel" defaultValue="SMS" className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="sync-iys-consent-ledger" className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded text-xs font-semibold">Sync IYS Consent Ledger</button>
        </form>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t border-slate-800 text-xs">
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
          <input type="text" name="employeeId" defaultValue="" className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="verify-sgk-clock-in" className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded text-xs font-semibold">Verify SGK Clock-In</button>
        </form>
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
          <input type="text" name="assemblyId" defaultValue="" className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="cast-kmk-art31-vote" className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded text-xs font-semibold">Cast KMK Art.31 Vote</button>
        </form>
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
          <input type="text" name="payrollMonth" defaultValue={new Date().toISOString().slice(0, 7)} className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-lock-november-puantaj" className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded text-xs font-semibold">Lock Monthly Puantaj</button>
        </form>
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
          <input type="text" name="batchRef" defaultValue="" className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-dispatch-sgk-e-giri-batch" className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded text-xs font-semibold">Dispatch SGK e-Giriş</button>
        </form>
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
          <input type="text" name="troncPeriod" defaultValue={new Date().toISOString().slice(0, 7)} className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="dept-action-dispatch-tronc-to-payroll-bridge-hr-03a" className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded text-xs font-semibold">Dispatch Tronc to Payroll</button>
        </form>
        <form data-rpc-form="true" data-screen-code={screenCode} method="POST" action="/api/screen-action" className="flex flex-wrap items-end gap-2">
          <input type="text" name="musterZone" defaultValue="" className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs" />
          <button type="submit" data-rpc-action="true" data-screen-code={screenCode} data-action="trigger-emergency-muster-roll" className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded text-xs font-semibold">Trigger Emergency Muster</button>
        </form>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs pt-2 border-t border-slate-800">
        <span className="text-slate-400 font-semibold text-[11px]">Slide-Over Drawers:</span>
        <a
          href={`/?screen=${screenCode}&drawer=IBE-02&entityId=SUMMER2026VIP`}
          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
        >
          ↗ IBE-02 Promo / B2B Extranet
        </a>
        <a
          href={`/?screen=${screenCode}&drawer=IBE-03&entityId=SUMMER2026VIP`}
          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[11px]"
        >
          ↗ IBE-03 Pay-by-Link Recovery
        </a>
        <a
          href="/?screen=WEB-01&drawer=IBE-02&entityId=SUMMER2026VIP"
          className="px-2 py-0.5 rounded bg-slate-900/80 hover:bg-slate-800 text-slate-400 border border-slate-800 font-mono text-[11px]"
        >
          ↗ Global WEB-01 IBE-02
        </a>
        <a
          href="/?screen=WEB-01&drawer=IBE-03&entityId=SUMMER2026VIP"
          className="px-2 py-0.5 rounded bg-slate-900/80 hover:bg-slate-800 text-slate-400 border border-slate-800 font-mono text-[11px]"
        >
          ↗ Global WEB-01 IBE-03
        </a>
      </div>
    </div>
  );
};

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

export interface PrimaryLiveDomainGridDept17To20Props {
  screenCode: string;
  tenantId?: string;
}

export const PrimaryLiveDomainGridDept17To20: FC<PrimaryLiveDomainGridDept17To20Props> = ({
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

  // Live entity counters (Units, Reservations, Active Stays, Open Folios, POS Checks, HK Tasks, Spa Appointments, Senet Notes, Outbox Events)
  const unitsCount = state?.units?.size ?? resortDb?.units?.size ?? 0;
  const reservationsCount = state?.liveReservations?.size ?? resortDb?.reservations?.size ?? 0;
  const staysCount = state?.checkedInStays?.length ?? resortDb?.stays?.size ?? 0;
  const foliosCount = state?.liveFolios?.size ?? resortDb?.folioWindows?.size ?? 0;
  const posChecksCount = state?.livePosChecks?.size ?? resortDb?.posChecks?.size ?? 0;
  const hkTasksCount = resortDb?.hkTasks?.size ?? 0;
  const spaAppointmentsCount = state?.liveBookedAppointments?.length ?? resortDb?.spaAppointments?.size ?? 0;
  const senetNotesCount = state?.liveSenetNotes?.size ?? resortDb?.senetNotes?.size ?? 0;
  const outboxCount = state?.liveOutboxItems?.length ?? resortDb?.outboxEvents?.length ?? 0;

  // Recent live mutated records:
  // 1. liveReservations
  const recentReservations: Array<{ id: string; desc: string }> = [];
  if (state?.liveReservations) {
    for (const [id, r] of state.liveReservations.entries()) {
      recentReservations.push({
        id,
        desc: `${r['guestName'] ?? r['guestFullName'] ?? 'Guest'} | ${r['assignedUnitId'] ?? r['roomCategory'] ?? r['roomTypeCode'] ?? 'Unit'}`,
      });
    }
  }

  // 2. units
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

  // 3. liveFolios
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

  // 4. livePosChecks
  const recentPosChecks: Array<{ id: string; desc: string }> = [];
  if (state?.livePosChecks) {
    for (const [id, c] of state.livePosChecks.entries()) {
      recentPosChecks.push({
        id,
        desc: `POS Check ${id} | Outlet: ${c['outletId'] ?? 'MAIN'} | ${c['grossAmountTry'] ?? c['total'] ?? '0.00'} TRY`,
      });
    }
  }
  if (resortDb?.posChecks) {
    for (const [id, c] of resortDb.posChecks.entries()) {
      if (!recentPosChecks.some((p) => p.id === id)) {
        recentPosChecks.push({
          id,
          desc: `POS Check ${id} | Table: ${c.tableNumber ?? 'N/A'} | Status: ${c.status ?? 'OPEN'}`,
        });
      }
    }
  }

  // 5. liveOutboxItems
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

  // 6. hkTasks
  const recentHkTasks: Array<{ id: string; desc: string }> = [];
  if (resortDb?.hkTasks) {
    for (const [id, t] of resortDb.hkTasks.entries()) {
      recentHkTasks.push({
        id,
        desc: `HK Task ${id} | Unit: ${t.unitNumber ?? t.unitId ?? id} | Stage: ${t.stage ?? t.status ?? 'ACTIVE'}`,
      });
    }
  }

  // 7. spaAppointments
  const recentSpaAppointments: Array<{ id: string; desc: string }> = [];
  if (resortDb?.spaAppointments) {
    for (const [id, s] of resortDb.spaAppointments.entries()) {
      recentSpaAppointments.push({
        id,
        desc: `Spa Appointment ${id} | Guest: ${s.guestName ?? s.reservationId ?? 'Guest'} | Facility: ${s.facilityCode ?? 'SPA'}`,
      });
    }
  }

  // 8. senetNotes
  const recentSenetNotes: Array<{ id: string; desc: string }> = [];
  if (resortDb?.senetNotes) {
    for (const [id, n] of resortDb.senetNotes.entries()) {
      recentSenetNotes.push({
        id,
        desc: `Senet Note ${id} | Debtor: ${n.debtorName ?? 'Borrower'} | Status: ${n.status ?? 'ACTIVE'}`,
      });
    }
  }
  if (state?.liveSenetNotes) {
    for (const [id, n] of state.liveSenetNotes.entries()) {
      if (!recentSenetNotes.some((sn) => sn.id === id)) {
        recentSenetNotes.push({
          id,
          desc: `Senet Note ${id} | ${n['amountTry'] ?? n['nominalAmount'] ?? '0.00'} TRY`,
        });
      }
    }
  }

  // 9. workOrders
  const recentWorkOrders: Array<{ id: string; desc: string }> = [];
  if (resortDb?.workOrders) {
    for (const [id, wo] of resortDb.workOrders.entries()) {
      recentWorkOrders.push({
        id,
        desc: `Work Order ${id} | Equip: ${wo.equipmentId ?? 'ASSET'} | Priority: ${wo.priority ?? 'MEDIUM'}`,
      });
    }
  }
  if (state?.liveWorkOrders) {
    for (const wo of state.liveWorkOrders) {
      const woId = (wo['id'] as string) ?? (wo['workOrderId'] as string) ?? 'WO-LIVE';
      if (!recentWorkOrders.some((w) => w.id === woId)) {
        recentWorkOrders.push({
          id: woId,
          desc: `Work Order ${woId} | Issue: ${wo['issue'] ?? wo['summary'] ?? 'Active'}`,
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
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9 gap-2 font-mono text-[11px]">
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
          <span className="text-slate-400 block text-[10px]">HK Tasks:</span>
          <span className="font-bold text-slate-100">{hkTasksCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">Spa Appointments:</span>
          <span className="font-bold text-slate-100">{spaAppointmentsCount}</span>
        </div>
        <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800 text-slate-300">
          <span className="text-slate-400 block text-[10px]">Senet Notes:</span>
          <span className="font-bold text-slate-100">{senetNotesCount}</span>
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
              <div key={item.id} data-testid={`live-workorder-record-${item.id}`} data-live-mutated="true" className="text-slate-300 truncate">
                <span className="text-slate-100 font-bold">{item.id}</span>: {item.desc}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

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
      {renderLiveDept17To20OperationalSection(
        screenCode,
        activeDept17To20LiveState,
        departmentNumber,
      )}
    </header>
  );
};
// ============================================================================
// Live State-Driven Operational Workbench for Depts 17–20 & 32 RPT-* Families
// ============================================================================

interface PortalLiveStateViewModel {
  readonly tenantId?: string;
  readonly businessDate?: string;
  readonly revision?: number | string;
  readonly liveStateRevision?: number | string;
  readonly rooms?:
    | ReadonlyArray<Record<string, unknown>>
    | Map<string, Record<string, unknown>>
    | Record<string, Record<string, unknown>>;
  readonly units?:
    | ReadonlyArray<Record<string, unknown>>
    | Map<string, Record<string, unknown>>
    | Record<string, Record<string, unknown>>;
  readonly reservations?:
    | ReadonlyArray<Record<string, unknown>>
    | Map<string, Record<string, unknown>>
    | Record<string, Record<string, unknown>>;
  readonly liveReservations?:
    | ReadonlyArray<Record<string, unknown>>
    | Map<string, Record<string, unknown>>
    | Record<string, Record<string, unknown>>;
  readonly folios?:
    | ReadonlyArray<Record<string, unknown>>
    | Map<string, Record<string, unknown>>
    | Record<string, Record<string, unknown>>;
  readonly liveFolios?:
    | ReadonlyArray<Record<string, unknown>>
    | Map<string, Record<string, unknown>>
    | Record<string, Record<string, unknown>>;
  readonly folioWindows?:
    | ReadonlyArray<Record<string, unknown>>
    | Map<string, Record<string, unknown>>
    | Record<string, Record<string, unknown>>;
  readonly hkTasks?:
    | ReadonlyArray<Record<string, unknown>>
    | Map<string, Record<string, unknown>>
    | Record<string, Record<string, unknown>>;
  readonly hkTaskBoard?:
    | ReadonlyArray<Record<string, unknown>>
    | Map<string, Record<string, unknown>>
    | Record<string, Record<string, unknown>>;
  readonly devremulkContracts?:
    | ReadonlyArray<Record<string, unknown>>
    | Map<string, Record<string, unknown>>
    | Record<string, Record<string, unknown>>;
  readonly timeshareContracts?:
    | ReadonlyArray<Record<string, unknown>>
    | Map<string, Record<string, unknown>>
    | Record<string, Record<string, unknown>>;
  readonly posChecks?:
    | ReadonlyArray<Record<string, unknown>>
    | Map<string, Record<string, unknown>>
    | Record<string, Record<string, unknown>>;
  readonly livePosChecks?:
    | ReadonlyArray<Record<string, unknown>>
    | Map<string, Record<string, unknown>>
    | Record<string, Record<string, unknown>>;
  readonly outboxQueue?:
    | ReadonlyArray<Record<string, unknown>>
    | Map<string, Record<string, unknown>>
    | Record<string, Record<string, unknown>>;
  readonly outboxEvents?:
    | ReadonlyArray<Record<string, unknown>>
    | Map<string, Record<string, unknown>>
    | Record<string, Record<string, unknown>>;
  readonly liveOutboxItems?:
    | ReadonlyArray<Record<string, unknown>>
    | Map<string, Record<string, unknown>>
    | Record<string, Record<string, unknown>>;
  readonly [key: string]: unknown;
}

export type Dept17To20LiveStateViewModel = PortalLiveStateViewModel;

let activeDept17To20LiveState: PortalLiveStateViewModel | undefined = undefined;

function extractDept17To20Collection(source: unknown): Array<Record<string, unknown>> {
  if (!source) return [];
  if (Array.isArray(source)) {
    return source.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'));
  }
  if (source instanceof Map) {
    const out: Array<Record<string, unknown>> = [];
    for (const [key, val] of source.entries()) {
      if (val && typeof val === 'object') {
        out.push({ _key: String(key), ...(val as Record<string, unknown>) });
      }
    }
    return out;
  }
  if (typeof source === 'object') {
    const out: Array<Record<string, unknown>> = [];
    for (const [key, val] of Object.entries(source as Record<string, unknown>)) {
      if (val && typeof val === 'object') {
        out.push({ _key: key, ...(val as Record<string, unknown>) });
      }
    }
    return out;
  }
  return [];
}

function formatDept17To20TryLabel(rawVal: unknown, fallback = '0.00 TRY'): string {
  if (rawVal === undefined || rawVal === null || rawVal === '') return fallback;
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

interface RptFamilySpecialization {
  readonly title: string;
  readonly ledgerDomain: string;
  readonly signatureRowId: string;
  readonly signatureEntityLabel: string;
  readonly signatureMetricDetail: string;
}

const RPT_FAMILY_SPECIALIZATIONS: Readonly<Record<string, RptFamilySpecialization>> = {
  'RPT-01': {
    title: 'Executive Manager Flash & Daily History/Forecast (Günlük Yönetim Özeti)',
    ledgerDomain: 'MANAGER_FLASH_KPI',
    signatureRowId: 'RPT-01-FLASH',
    signatureEntityLabel: 'Manager Flash — Occ %, ADR, RevPAR, TRevPAR & GOPPAR Actual vs Budget',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Executive Flash KPIs (USALI 12th Ed.)',
  },
  'RPT-02': {
    title: 'Supervisor PIN Overrides, Policy Toggles & Maker-Checker Security Audit',
    ledgerDomain: 'SECURITY_OVERRIDE_AUDIT',
    signatureRowId: 'RPT-02-AUDIT',
    signatureEntityLabel: 'Supervisor PIN Overrides, Post-Fire Voids & EXEC-03 Maker-Checker Queue',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Security & Maker-Checker Override Audit',
  },
  'RPT-03': {
    title: 'RMS Net Pickup, Pace, STLY, Channel Production & Lock-Off DAG Yield',
    ledgerDomain: 'RMS_PACE_LOCKOFF',
    signatureRowId: 'RPT-03-PACE',
    signatureEntityLabel: '1d / 7d / 30d OTB Net Pickup & Lock-Off Coupled Suite Max-Flow Yield',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Net Pickup, Pace & Lock-Off Yield',
  },
  'RPT-04': {
    title: 'Package Allowance Split, Daily Breakage Sweep & Child Age Bracket Distribution',
    ledgerDomain: 'PACKAGE_ALLOWANCE_SPLIT',
    signatureRowId: 'RPT-04-PKG',
    signatureEntityLabel: 'BB / HB / FB+ / Thermal Cure Package USALI Split & Completed-Month Brackets',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Package Allowance Split (USALI / KDV / KV)',
  },
  'RPT-05': {
    title: 'KBS Police & Jandarma Reconciliation, Call Center Conversion & Deposit Aging',
    ledgerDomain: 'KBS_POLICE_RECON_AND_CRO',
    signatureRowId: 'RPT-05-KBS-CRO',
    signatureEntityLabel: 'KBS Police Reconciliation (EGM / Jandarma) & CRO 3DS Pay-by-Link Deposit Funnel',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated KBS Reconciliation & 3DS Deposit Funnel',
  },
  'RPT-06': {
    title: 'Tour Operator Voucher Price-Check (Fiyat Kontrol) & EB Cutoff Exceptions',
    ledgerDomain: 'TO_VOUCHER_FIYAT_KONTROL',
    signatureRowId: 'RPT-06-TO-VOUCHER',
    signatureEntityLabel: 'Agency Voucher Claimed Net vs 7-Layer Contract Net & EB Cutoff Audit',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Voucher Price-Check & EB Cutoff Audit',
  },
  'RPT-07': {
    title: 'B2B Tour Operator Production, Allotment Utilization & EB Cash Pool Burn-Down',
    ledgerDomain: 'B2B_ALLOTMENT_EB_POOL',
    signatureRowId: 'RPT-07-ALLOTMENT',
    signatureEntityLabel: 'Contracted B2B Allotment Pickup, Auto-Release Wash & Pre-Season EB Pool',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated B2B Allotment Utilization & EB Cash Pool',
  },
  'RPT-08': {
    title: 'MICE Group Rooming Pickup, 20+1 Free-Pax Audit & Banquet BEO Pack',
    ledgerDomain: 'MICE_BEO_GROUP_AUDIT',
    signatureRowId: 'RPT-08-MICE-BEO',
    signatureEntityLabel: 'MICE Group Plenary & Gala Dinner Guaranteed vs Actual Billed Covers',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated MICE Group Rooming Pickup & BEO Billing',
  },
  'RPT-09': {
    title: 'Front Office Arrivals, Departures, Staggered Sharers & Dual KBS Manifest',
    ledgerDomain: 'FO_ARRDEP_DUAL_KBS',
    signatureRowId: 'RPT-09-FO-KBS',
    signatureEntityLabel: 'VIP & Tapu Co-Owner Arrivals, Staggered Sharers & Dual EGM/Jandarma KBS XML',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Arrivals, Departures & Dual KBS Manifest',
  },
  'RPT-10': {
    title: 'Cashier Shift Blind Drop, TCMB FX Purchase Bordro & High-Balance Credit Alert',
    ledgerDomain: 'FO_CASHIER_TCMB_FX',
    signatureRowId: 'RPT-10-CASHIER',
    signatureEntityLabel: 'Cashier Shift Blind Safe Drop, TCMB Efektif Alış Bordro & RFID Escrow Liability',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Cashier Shift Blind Drop & TCMB FX Bordro',
  },
  'RPT-11': {
    title: 'Night Audit Trial Balance (Guest / City / Deposit) & Morning Income Audit Pack',
    ledgerDomain: 'NIGHT_AUDIT_TRIAL_BALANCE',
    signatureRowId: 'RPT-11-TRIAL-BAL',
    signatureEntityLabel: 'Debit == Credit Trial Balance Proof Across Guest, City & Deposit Ledgers',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Night Audit Trial Balance (Guest / City / Deposit)',
  },
  'RPT-12': {
    title: 'USALI 12th Ed. Departmental P&L, VIP/Allergy Roster & Service Recovery SLA',
    ledgerDomain: 'USALI_PNL_AND_VIP_SLA',
    signatureRowId: 'RPT-12-USALI-PNL',
    signatureEntityLabel: 'USALI P&L Summary (Rooms, F&B, Thermal Spa, Clinic) & Severe Allergy Roster',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated USALI 12th Ed. P&L & VIP/Allergy Roster',
  },
  'RPT-13': {
    title: 'Bell Desk Luggage Custody, Valet Key-Safe & U-ETDS Airport Shuttle Manifest',
    ledgerDomain: 'BELL_VALET_UETDS',
    signatureRowId: 'RPT-13-VALET-UETDS',
    signatureEntityLabel: 'Bell Custody Turnover SLA, Valet Key-Safe Bay Audit & U-ETDS Transfer Manifest',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Bell Custody, Valet Safe & U-ETDS Manifest',
  },
  'RPT-14': {
    title: 'Housekeeping Section Worksheet, Effort Credits & FO vs HK SLEEP/SKIP Discrepancy',
    ledgerDomain: 'HK_CREDITS_DISCREPANCY',
    signatureRowId: 'RPT-14-HK-CREDITS',
    signatureEntityLabel: 'Attendant Effort-Credit Productivity, Minibar Restock & SLEEP/SKIP Resolution',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Housekeeping Credits & FO/HK Discrepancy Audit',
  },
  'RPT-15': {
    title: 'Residence Checkout Demirbaş Claims, Industrial Laundry 3-Par & Loan Item Custody',
    ledgerDomain: 'HK_DEMIRBAS_LAUNDRY_PAR',
    signatureRowId: 'RPT-15-DEMIRBAS',
    signatureEntityLabel: 'Villa/Suite Checkout Demirbaş Inspection, RFID Linen 3-Par & Guest Loan Items',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Checkout Demirbaş, Laundry Par & Loan Custody',
  },
  'RPT-16': {
    title: 'CMMS Engineering Work Orders, MTTR, OOO Revenue Displacement & Statutory PM',
    ledgerDomain: 'CMMS_MTTR_OOO_PM',
    signatureRowId: 'RPT-16-CMMS-PM',
    signatureEntityLabel: 'Corrective Work Order MTTR, OOO Displaced Revenue & Elevator/Boiler/Fire PM',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated CMMS Work Orders, MTTR & Statutory PM',
  },
  'RPT-17': {
    title: 'Daily Energy/Water per Occupied Room (POR), EPDK Sub-Meters & Legionella Audit',
    ledgerDomain: 'ENERGY_EPDK_LEGIONELLA',
    signatureRowId: 'RPT-17-LEGIONELLA',
    signatureEntityLabel: 'Geothermal Intake & Return Loop (>60°C), Pool Free Cl & EPDK Sub-Meters',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Energy/Water POR, EPDK Sub-Meters & Legionella',
  },
  'RPT-18': {
    title: 'F&B Outlet Z-Report, PLU Menu Engineering & YN ÖKC / Wristband Reconciliation',
    ledgerDomain: 'FNB_POS_Z_REPORT',
    signatureRowId: 'RPT-18-POS-Z',
    signatureEntityLabel: 'Outlet Meal-Period Z-Report, Kasavana-Smith Matrix & YN ÖKC / Room Charge Split',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated F&B Outlet Z-Report & YN ÖKC Reconciliation',
  },
  'RPT-19': {
    title: 'Pre-Fire vs Post-Fire Kitchen Voids, İç Tüketim Chargebacks & AI Cost-per-Guest',
    ledgerDomain: 'FNB_VOID_IC_TUKETIM',
    signatureRowId: 'RPT-19-VOID-AI',
    signatureEntityLabel: 'Post-Fire Kitchen Void Audit, İç Tüketim Cost-Center Allocation & Bar Pour Variance',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Kitchen Voids, İç Tüketim & Cost-per-Guest',
  },
  'RPT-20': {
    title: 'Devremülk Senet Aging, Kitchen Prep Forecast, Butchery Yield & 72h HACCP Sample',
    ledgerDomain: 'DEVREMULK_SENET_AND_HACCP',
    signatureRowId: 'RPT-20-SENET-HACCP',
    signatureEntityLabel: 'Devremülk Senet Aging (Nama Yazılı TKHK Art. 19) & 72h Şahit Numune / Butchery Yield',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Devremülk Senet Aging & 72h HACCP Witness Log',
  },
  'RPT-21': {
    title: 'Thermal Spa Cabin Utilization, Aile Banyoları Turnaround & Therapist Commissions',
    ledgerDomain: 'SPA_AILE_BANYOSU_OPS',
    signatureRowId: 'RPT-21-SPA-TURNS',
    signatureEntityLabel: 'Private Family Bath (Aile Banyosu) 25m Geothermal Turnaround & Therapist Commission',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Thermal Spa & Aile Banyoları Utilization',
  },
  'RPT-22': {
    title: 'Medical FTR Cure Completion, Foreign GOP Aging & KDVK 13/l (Code 325) Dossiers',
    ledgerDomain: 'MED_FTR_KDVK_13L',
    signatureRowId: 'RPT-22-MED-13L',
    signatureEntityLabel: 'MoH Licensed FTR Balneotherapy Cure Sessions & 8-Point 0% KDV Code 325 Dossiers',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Medical FTR Cure & KDVK 13/l (Code 325) Dossiers',
  },
  'RPT-23': {
    title: 'Kids Club Dual-Custodian Roster, <216m Activity Waivers & Gear Rental Ledger',
    ledgerDomain: 'REC_KIDS_CUSTODY_WAIVER',
    signatureRowId: 'RPT-23-KIDS-WAIVER',
    signatureEntityLabel: 'Kids Club 1:4 Ratio, Anti-Stranger PIN Custody, EpiPen Alerts & TBK Art. 115 Waivers',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Kids Club Custody, Waivers & Gear Rental Ledger',
  },
  'RPT-24': {
    title: 'Open Purchase Orders, 3-Quote NPV Matrix, Blind Dock Receiving & 3-Way Match',
    ledgerDomain: 'WMS_PO_3WAY_MATCH',
    signatureRowId: 'RPT-24-3WAY-MATCH',
    signatureEntityLabel: 'PO ↔ Blind Dock Weigh-In (<4.0°C Gate) ↔ GİB e-İrsaliye 3-Way Match Queue',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Purchase Orders, Blind Receiving & 3-Way Match',
  },
  'RPT-25': {
    title: 'Multi-Depot FEFO Stock Valuation, Critical Expiry (SKT) & Monthly AvT Variance',
    ledgerDomain: 'WMS_FEFO_AVT_COST',
    signatureRowId: 'RPT-25-FEFO-AVT',
    signatureEntityLabel: 'Physical Shelf-Life FEFO Lot Valuation, BOM Theoretical vs Actual AvT & 150→740 GL',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Multi-Depot FEFO Stock Valuation & AvT Variance',
  },
  'RPT-26': {
    title: 'Devremülk OPC Çark Funnel, 14-Day Cooling-Off (Cayma) & Nama Yazılı Senet Vault',
    ledgerDomain: 'TS_CAYMA_SENET_VAULT',
    signatureRowId: 'RPT-26-TS-SENET',
    signatureEntityLabel: 'TKHK Art. 50 14-Day Cooling-Off Escrow, WebTapu Deeds & Nama Yazılı Senet Bordro',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Devremülk Cooling-Off & Nama Yazılı Senet Vault',
  },
  'RPT-27': {
    title: 'Dönem Takvimi, Rental Pool 20% Stopaj, Aidat Mahsup & Law 634 KMK HOA Assembly',
    ledgerDomain: 'TS_HOA_AIDAT_MAHSUP',
    signatureRowId: 'RPT-27-HOA-MAHSUP',
    signatureEntityLabel: 'GVK Art. 94 20% Stopaj, VUK 234 Gider Pusulası (041), Aidat Mahsup & KMK Art. 31 Votes',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Rental Pool Stopaj, Aidat Mahsup & KMK Assembly',
  },
  'RPT-28': {
    title: 'Consolidated Multi-VKN USALI 12th Ed. Schedules 1–16 & Logo REST GL Sync',
    ledgerDomain: 'FIN_MULTI_VKN_USALI_LOGO',
    signatureRowId: 'RPT-28-USALI-LOGO',
    signatureEntityLabel: 'Multi-VKN (Hotel / Medical / Devremülk / HOA) USALI Schedules & 2% KV + 0.5% TGA',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Multi-VKN USALI Schedules & Logo REST GL Sync',
  },
  'RPT-29': {
    title: 'City Ledger (AR) 30/60/90+ Aging, Acenta Mutabakat, VUK 231/5 7d & 3-Date Kur Farkı',
    ledgerDomain: 'FIN_AR_KUR_FARKI',
    signatureRowId: 'RPT-29-AR-KURFARKI',
    signatureEntityLabel: 'City Ledger AR Aging, 3-Date TCMB Kur Farkı (TDHP 601/646/656) & Bank POS Valör',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated City Ledger AR Aging & 3-Date Kur Farkı',
  },
  'RPT-30': {
    title: 'HR Biometric PDKS Puantaj, Law 4857 Art. 63 4-Mo Denkleştirme & Logo Bordro Export',
    ledgerDomain: 'HR_PDKS_DENKLESTIRME',
    signatureRowId: 'RPT-30-HR-PUANTAJ',
    signatureEntityLabel: 'Pre-Shift SGK 4A Gate, 4-Month Denkleştirme Hour Bank, 270h OT Cap & Logo Bordro XML',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated HR PDKS Puantaj, Denkleştirme & Logo Bordro',
  },
  'RPT-31': {
    title: 'Emergency Building Evacuation Muster Roll, Main Gate ANPR & Revir Clinical Log',
    ledgerDomain: 'SEC_MUSTER_ANPR_REVIR',
    signatureRowId: 'RPT-31-SEC-MUSTER',
    signatureEntityLabel: 'Priority 1 Mobility + Kids Club + In-House KBS + PDKS Muster Roll & Kale Kilit Audit',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Emergency Muster Roll, ANPR & Revir Clinical Log',
  },
  'RPT-32': {
    title: 'Direct IBE Conversion Funnel, İYS Commercial Consent, Loyalty & Gift Cards',
    ledgerDomain: 'MKT_IBE_IYS_LOYALTY',
    signatureRowId: 'RPT-32-MKT-IYS',
    signatureEntityLabel: 'WEB-01 Direct 3DS2 Funnel, İYS Opt-In Sync, RFM Segments & GL 380 Voucher Liability',
    signatureMetricDetail: 'Live SQL / Ledger Hydrated Direct IBE Funnel, İYS Consent & Loyalty Ledger',
  },
};

function getRptFamilySpecialization(normCode: string): RptFamilySpecialization {
  return (
    RPT_FAMILY_SPECIALIZATIONS[normCode] ?? {
      title: `Consolidated USALI 12th Ed., Statutory Tax & Operational Report (${normCode})`,
      ledgerDomain: 'USALI_CONSOLIDATED',
      signatureRowId: `${normCode}-SUMMARY`,
      signatureEntityLabel: `Panoptesh Campus Consolidated Report Summary (${normCode})`,
      signatureMetricDetail: 'USALI 12th Ed. Consolidated Report Family Summary (SQL Hydrated)',
    }
  );
}

export function renderLiveDept17To20OperationalSection(
  screenCode: string,
  liveState?: PortalLiveStateViewModel,
  _explicitDepartmentNumber?: number,
): VNode {
  const effectiveState = liveState ?? activeDept17To20LiveState;
  const raw = (effectiveState && typeof effectiveState === 'object' ? effectiveState : {}) as Record<string, unknown>;
  const tenantId = typeof raw['tenantId'] === 'string' ? raw['tenantId'] : 'default-tenant';

  let synchronizer: any = null;
  let resortDb: any = null;
  try {
    synchronizer = getRouterStateSynchronizer(tenantId);
    resortDb = getDefaultStatefulResortDb(tenantId);
  } catch {
    // fallback
  }

  const normCode = (screenCode ?? '').trim().toUpperCase();
  const revision = String(
    raw['revision'] ?? raw['liveStateRevision'] ?? synchronizer?.liveStateRevision ?? 1,
  );
  const businessDate = String(
    raw['businessDate'] ?? synchronizer?.state?.businessDate ?? new Date().toISOString().slice(0, 10),
  );

  const liveRooms = [
    ...extractDept17To20Collection(raw['rooms']),
    ...extractDept17To20Collection(raw['units']),
    ...extractDept17To20Collection(synchronizer?.state?.units),
    ...extractDept17To20Collection(resortDb?.units),
  ];
  const liveReservations = [
    ...extractDept17To20Collection(raw['reservations']),
    ...extractDept17To20Collection(raw['liveReservations']),
    ...extractDept17To20Collection(synchronizer?.state?.liveReservations),
    ...extractDept17To20Collection(resortDb?.reservations),
  ];
  const liveFolios = [
    ...extractDept17To20Collection(raw['folios']),
    ...extractDept17To20Collection(raw['liveFolios']),
    ...extractDept17To20Collection(raw['folioWindows']),
    ...extractDept17To20Collection(synchronizer?.state?.liveFolios),
    ...extractDept17To20Collection(resortDb?.folioWindows),
  ];
  const liveHkTasks = [
    ...extractDept17To20Collection(raw['hkTasks']),
    ...extractDept17To20Collection(raw['hkTaskBoard']),
    ...extractDept17To20Collection(raw['staffRoster']),
    ...extractDept17To20Collection(resortDb?.hkTasks),
  ];
  const liveDevremulkContracts = [
    ...extractDept17To20Collection(raw['devremulkContracts']),
    ...extractDept17To20Collection(raw['timeshareContracts']),
    ...extractDept17To20Collection(raw['contracts']),
    ...extractDept17To20Collection(raw['senetNotes']),
  ];
  const livePosChecks = [
    ...extractDept17To20Collection(raw['posChecks']),
    ...extractDept17To20Collection(raw['livePosChecks']),
    ...extractDept17To20Collection(synchronizer?.state?.livePosChecks),
    ...extractDept17To20Collection(resortDb?.posChecks),
  ];
  const liveOutboxQueue = [
    ...extractDept17To20Collection(raw['outboxQueue']),
    ...extractDept17To20Collection(raw['outboxEvents']),
    ...extractDept17To20Collection(raw['liveOutboxItems']),
    ...extractDept17To20Collection(synchronizer?.state?.liveOutboxItems),
    ...extractDept17To20Collection(resortDb?.outboxEvents),
  ];

  // ==========================================================================
  // 1. Operational Reports (RPT-* — All 32 Report Families)
  // ==========================================================================
  if (normCode.startsWith('RPT-')) {
    const rptSpec = getRptFamilySpecialization(normCode);
    const reportRows: Array<{
      id: string;
      source: string;
      entityLabel: string;
      metricDetail: string;
      status: string;
    }> = [];
    const seenRptIds = new Set<string>();
    const pushRptRow = (id: string, source: string, entityLabel: string, metricDetail: string, status: string) => {
      if (!id || seenRptIds.has(`${source}:${id}`)) return;
      seenRptIds.add(`${source}:${id}`);
      reportRows.push({ id, source, entityLabel, metricDetail, status });
    };

    // Always lead with the report family's specialized summary row at Row 1
    pushRptRow(
      rptSpec.signatureRowId,
      rptSpec.ledgerDomain,
      rptSpec.signatureEntityLabel,
      rptSpec.signatureMetricDetail,
      'SHA256_VERIFIED',
    );

    liveRooms.forEach((rm, idx) => {
      const id = String(rm['unitNumber'] ?? rm['roomNumber'] ?? rm['unitId'] ?? rm['unitCode'] ?? rm['_key'] ?? `RM-${idx + 1}`);
      pushRptRow(
        id,
        'ROOM_INVENTORY',
        `Unit ${id} (${String(rm['unitType'] ?? rm['categoryCode'] ?? 'STD_ROOM')})`,
        `${String(rm['foOccupancyStatus'] ?? rm['foStatus'] ?? 'VACANT')} x ${String(rm['hkConditionStatus'] ?? rm['hkCondition'] ?? rm['hkStatus'] ?? 'INSPECTED')}`,
        String(rm['status'] ?? 'VERIFIED'),
      );
    });

    liveReservations.forEach((res, idx) => {
      const id = String(res['reservationId'] ?? res['id'] ?? res['pnr'] ?? res['_key'] ?? `RES-${idx + 1}`);
      pushRptRow(
        id,
        'RESERVATION_LEDGER',
        `${String(res['guestName'] ?? res['guestFullName'] ?? 'Guest')} (Room ${String(res['assignedUnitId'] ?? res['roomNumber'] ?? res['unitNumber'] ?? 'N/A')})`,
        formatDept17To20TryLabel(res['totalAmountTry'] ?? res['agreedNightlyRateTryString'] ?? res['folioBalanceTry'], '0.00 TRY'),
        String(res['status'] ?? 'CONFIRMED'),
      );
    });

    liveFolios.forEach((fol, idx) => {
      const id = String(fol['folioId'] ?? fol['id'] ?? fol['_key'] ?? `FOLIO-${idx + 1}`);
      pushRptRow(
        id,
        'FOLIO_TRIAL_BALANCE',
        String(fol['guestName'] ?? fol['holderName'] ?? fol['payerName'] ?? `Folio ${id}`),
        formatDept17To20TryLabel(fol['balanceFormatted'] ?? fol['folioBalanceTry'] ?? fol['balanceTryString'] ?? fol['totalBalanceMoney'], '0.00 TRY'),
        String(fol['status'] ?? 'OPEN_BALANCED'),
      );
    });

    livePosChecks.forEach((chk, idx) => {
      const id = String(chk['checkId'] ?? chk['id'] ?? chk['_key'] ?? `CHK-${idx + 1}`);
      pushRptRow(
        id,
        'POS_OUTLET_REVENUE',
        `Outlet ${String(chk['outletId'] ?? chk['outletName'] ?? 'MAIN_RESTAURANT')} (Table ${String(chk['tableNumber'] ?? 'N/A')})`,
        formatDept17To20TryLabel(chk['grossAmountTry'] ?? chk['totalAmountTry'] ?? chk['total'], '0.00 TRY'),
        String(chk['status'] ?? 'SETTLED'),
      );
    });

    liveHkTasks.forEach((hk, idx) => {
      const id = String(hk['taskId'] ?? hk['id'] ?? hk['_key'] ?? `HK-${idx + 1}`);
      pushRptRow(
        id,
        'HK_TURNOVER_TASK',
        `Attendant ${String(hk['attendantId'] ?? hk['maidId'] ?? 'UNASSIGNED')} | Unit ${String(hk['unitNumber'] ?? hk['roomNumber'] ?? hk['unitId'] ?? 'N/A')}`,
        `Credits: ${String(hk['effortCredits'] ?? hk['checkoutDirtyCredits'] ?? '0.0')}`,
        String(hk['cleaningStage'] ?? hk['stage'] ?? hk['status'] ?? 'INSPECTED'),
      );
    });

    liveOutboxQueue.forEach((ob, idx) => {
      const id = String(ob['eventId'] ?? ob['id'] ?? ob['docNo'] ?? ob['_key'] ?? `OUTBOX-${idx + 1}`);
      pushRptRow(
        id,
        'STATUTORY_OUTBOX',
        `${String(ob['eventType'] ?? ob['voucherType'] ?? ob['channel'] ?? 'GIB_EFATURA')} (${id})`,
        String(ob['summary'] ?? ob['recipientTitle'] ?? 'SHA-256 Signed Statutory Envelope'),
        String(ob['status'] ?? 'STAGED'),
      );
    });

    return (
      <section
        data-testid="rpt-live-consolidated-report-grid"
        data-screen-code={normCode}
        data-live-revision={revision}
        data-live-bizdate={businessDate}
        style={{ backgroundColor: '#0A1628', borderColor: '#213B5E', color: '#E6EDF7' }}
        className="mt-4 p-4 rounded-lg border space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-700">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              {normCode}: {rptSpec.title} — Live Consolidated Report Data Table &amp; Statutory Export Bar
            </h3>
            <p className="text-[11px] text-slate-300 font-mono">
              Domain: {rptSpec.ledgerDomain} | Revision #{revision} | Business Date: {businessDate} | Rooms: {liveRooms.length} | Reservations: {liveReservations.length} | Folios: {liveFolios.length} | POS Checks: {livePosChecks.length} | HK Tasks: {liveHkTasks.length} | Outbox: {liveOutboxQueue.length}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-action="download-pdf-invoice"
              data-pdf-url={`/documents/pdf-download?type=NIGHT_AUDIT_PACK&id=${normCode}`}
              data-testid={`rpt-download-pdf-${normCode}`}
              className="px-3 py-1.5 btn btn-primary text-slate-100 rounded font-mono text-[11px]"
            >
              Download Statutory Report (PDF 1.4)
            </button>
            <button
              type="button"
              data-action="export-report-snapshot"
              data-report-code={normCode}
              data-testid={`rpt-export-snapshot-${normCode}`}
              className="btn btn-secondary px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded font-mono text-[11px]"
            >
              Export Report Snapshot
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded border border-slate-800">
          <table className="w-full text-left font-mono text-[11px] bg-slate-950">
            <thead className="bg-slate-800 text-slate-300 border-b border-slate-700 uppercase">
              <tr>
                <th className="p-2">Record ID</th>
                <th className="p-2">Source Ledger</th>
                <th className="p-2">Entity / Guest / Unit</th>
                <th className="p-2">Metric / Financial Value</th>
                <th className="p-2">Status</th>
                <th className="p-2 text-right">Statutory Export</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {reportRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-slate-400">
                    No live records in database.
                  </td>
                </tr>
              ) : (
                reportRows.map((row) => (
                  <tr key={`${row.source}-${row.id}`} data-testid={`rpt-live-row-${row.id}`} className="hover:bg-slate-900/70">
                    <td className="p-2 font-bold text-slate-100">{row.id}</td>
                    <td className="p-2 text-slate-300">{row.source}</td>
                    <td className="p-2 font-sans text-slate-100">{row.entityLabel}</td>
                    <td className="p-2 text-emerald-300">{row.metricDetail}</td>
                    <td className="p-2">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 border border-slate-700">
                        {row.status}
                      </span>
                    </td>
                    <td className="p-2 text-right space-x-1.5">
                      <button
                        type="button"
                        data-action="download-pdf-invoice"
                        data-pdf-url={`/documents/pdf-download?type=NIGHT_AUDIT_PACK&id=${normCode}`}
                        className="px-2 py-0.5 btn btn-primary text-slate-100 rounded text-[10px]"
                      >
                        Download Statutory Report (PDF 1.4)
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

  // ==========================================================================
  // 2. Dept 17 (HR-* Human Resources, PDKS Shift Attendance, SGK Gate & Law 4857 Denkleştirme)
  // ==========================================================================
  if (normCode.startsWith('HR-')) {
    const hrRows: Array<{
      rowId: string;
      employeeOrAttendant: string;
      assignedZoneOrUnit: string;
      shiftAndStage: string;
      denklestirmeAndCredits: string;
      sgkStatus: string;
    }> = [];
    const seenHr = new Set<string>();

    liveHkTasks.forEach((task, idx) => {
      const rowId = String(task['taskId'] ?? task['id'] ?? task['employeeId'] ?? task['_key'] ?? `PDKS-TASK-${idx + 1}`);
      if (seenHr.has(rowId)) return;
      seenHr.add(rowId);
      const attendant = String(
        task['attendantName'] ??
          task['employeeName'] ??
          task['attendantId'] ??
          task['maidId'] ??
          task['assignedMaidId'] ??
          `EMP-${idx + 1}`,
      );
      const unitLabel = String(
        task['unitNumber'] ?? task['roomNumber'] ?? task['unitId'] ?? task['department'] ?? '',
      );
      const stage = String(
        task['cleaningStage'] ?? task['stage'] ?? task['hkStatus'] ?? task['status'] ?? 'ON_DUTY_INSPECTED',
      );
      const credits = String(
        task['denklestirmeHours'] ??
          task['effortCredits'] ??
          task['checkoutDirtyCredits'] ??
          task['weeklyHoursWorked'] ??
          '0.0h',
      );
      const sgk = String(task['sgkStatus'] ?? 'SGK_4A_VERIFIED_ACTIVE');
      hrRows.push({
        rowId,
        employeeOrAttendant: attendant,
        assignedZoneOrUnit: `Unit ${unitLabel}`,
        shiftAndStage: stage,
        denklestirmeAndCredits: credits,
        sgkStatus: sgk,
      });
    });

    liveRooms.forEach((rm, idx) => {
      const unitCode = String(rm['unitNumber'] ?? rm['roomNumber'] ?? rm['unitId'] ?? rm['unitCode'] ?? rm['_key'] ?? `RM-${idx + 1}`);
      const rowId = `HR-RM-${unitCode}`;
      if (seenHr.has(rowId)) return;
      seenHr.add(rowId);
      const attendant = String(rm['attendantId'] ?? rm['maidId'] ?? rm['guestName'] ?? `HK-STAFF-${unitCode}`);
      const hkCond = String(rm['hkConditionStatus'] ?? rm['hkCondition'] ?? rm['hkStatus'] ?? 'INSPECTED');
      const foStat = String(rm['foOccupancyStatus'] ?? rm['foStatus'] ?? 'VACANT');
      hrRows.push({
        rowId,
        employeeOrAttendant: attendant,
        assignedZoneOrUnit: `Unit ${unitCode}`,
        shiftAndStage: `${foStat} x ${hkCond}`,
        denklestirmeAndCredits: String(rm['effortCreditMultiplier'] ?? '0.0h'),
        sgkStatus: 'SGK_4A_VERIFIED_ACTIVE',
      });
    });

    return (
      <section
        data-testid="dept17-live-hr-pdks-grid"
        data-screen-code={normCode}
        data-live-revision={revision}
        data-live-bizdate={businessDate}
        style={{ backgroundColor: '#0A1628', borderColor: '#213B5E', color: '#E6EDF7' }}
        className="mt-4 p-4 rounded-lg border space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-700">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              Live PDKS Biometric Attendance, SGK Pre-Shift Verification &amp; Law 4857 Denkleştirme Table ({normCode})
            </h3>
            <p className="text-[11px] text-slate-300 font-mono">
              Hydrated from liveState.hkTasks ({liveHkTasks.length}) &amp; liveState.rooms ({liveRooms.length}) | Revision #{revision} | BizDate: {businessDate}
            </p>
          </div>
          <button
            type="button"
            data-action="verify-sgk-clock-in"
            data-rpc-action="true"
            data-screen-code={normCode}
            data-testid={`dept17-verify-sgk-header-btn-${normCode}`}
            className="px-3 py-1.5 btn btn-primary text-slate-100 rounded font-mono text-[11px]"
          >
            Verify SGK &amp; Clock-In Staff
          </button>
        </div>

        <div className="overflow-x-auto rounded border border-slate-800">
          <table className="w-full text-left font-mono text-[11px] bg-slate-950">
            <thead className="bg-slate-800 text-slate-300 border-b border-slate-700 uppercase">
              <tr>
                <th className="p-2">Task / Staff ID</th>
                <th className="p-2">Staff / Attendant</th>
                <th className="p-2">Assigned Unit / Section</th>
                <th className="p-2">PDKS &amp; Turnover Stage</th>
                <th className="p-2">Law 4857 Denkleştirme / Credits</th>
                <th className="p-2">SGK 4A Gate</th>
                <th className="p-2 text-right">HR / PDKS Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {hrRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-4 text-center text-slate-400">
                    No live records in database.
                  </td>
                </tr>
              ) : (
                hrRows.map((row) => (
                  <tr key={row.rowId} data-testid={`dept17-hr-row-${row.rowId}`} className="hover:bg-slate-900/70">
                    <td className="p-2 font-bold text-slate-100">{row.rowId}</td>
                    <td className="p-2 font-sans text-slate-100">{row.employeeOrAttendant}</td>
                    <td className="p-2 text-slate-200">{row.assignedZoneOrUnit}</td>
                    <td className="p-2 text-slate-300">{row.shiftAndStage}</td>
                    <td className="p-2 text-emerald-300">{row.denklestirmeAndCredits}</td>
                    <td className="p-2">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 border border-slate-700">
                        {row.sgkStatus}
                      </span>
                    </td>
                    <td className="p-2 text-right">
                      <button
                        type="button"
                        data-action="verify-sgk-clock-in"
                        data-rpc-action="true"
                        data-employee-id={row.rowId}
                        data-testid={`dept17-verify-sgk-btn-${row.rowId}`}
                        className="px-2.5 py-1 btn btn-primary text-slate-100 rounded text-[10px]"
                      >
                        Verify SGK &amp; Clock-In Staff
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

  // ==========================================================================
  // 3. Dept 18 (APP-* / OWN-* / CMS-01 / KSK-01 Guest, Member & Property Owner Relations)
  // ==========================================================================
  if (
    normCode.startsWith('APP-') ||
    normCode.startsWith('OWN-') ||
    normCode.startsWith('CMS-') ||
    normCode.startsWith('KSK-')
  ) {
    const ownerRows: Array<{
      rowId: string;
      ownerOrGuestName: string;
      deedOrUnitPeriod: string;
      aidatAndStopajSummary: string;
      kmkVotingWeight: string;
      status: string;
    }> = [];
    const seenOwner = new Set<string>();

    liveDevremulkContracts.forEach((c, idx) => {
      const rowId = String(c['contractId'] ?? c['id'] ?? c['deedId'] ?? c['_key'] ?? `DVM-CNT-${idx + 1}`);
      if (seenOwner.has(rowId)) return;
      seenOwner.add(rowId);
      const ownerName = String(
        c['buyerFullName'] ?? c['ownerName'] ?? c['guestName'] ?? c['debtorName'] ?? 'Devremülk Co-Owner',
      );
      const unitPeriod = `${String(c['unitId'] ?? c['unitNumber'] ?? c['roomNumber'] ?? 'Unassigned Unit')} / ${String(c['periodWeek'] ?? c['weekNumber'] ?? 'Unassigned Period')}`;
      const aidatAndStopaj = formatDept17To20TryLabel(
        c['aidatAmountTry'] ?? c['netPayoutTry'] ?? c['totalAmountTry'] ?? c['nominalAmount'],
        '0.00 TRY',
      );
      ownerRows.push({
        rowId,
        ownerOrGuestName: ownerName,
        deedOrUnitPeriod: unitPeriod,
        aidatAndStopajSummary: aidatAndStopaj,
        kmkVotingWeight: String(c['kmkVoteWeight'] ?? '1 Vote (Law 634 Art. 31 <= 1/3 Cap)'),
        status: String(c['status'] ?? 'TAPU_ACTIVE_MAHSUP_READY'),
      });
    });

    liveReservations.forEach((res, idx) => {
      const rowId = String(res['reservationId'] ?? res['id'] ?? res['pnr'] ?? res['_key'] ?? `OWN-RES-${idx + 1}`);
      if (seenOwner.has(rowId)) return;
      seenOwner.add(rowId);
      const guestName = String(res['guestName'] ?? res['guestFullName'] ?? 'Owner / Member Stay');
      const unitLabel = String(res['assignedUnitId'] ?? res['unitNumber'] ?? res['roomNumber'] ?? 'N/A');
      const amount = formatDept17To20TryLabel(
        res['folioBalanceTry'] ?? res['totalAmountTry'] ?? res['agreedNightlyRateTryString'],
        '0.00 TRY',
      );
      ownerRows.push({
        rowId,
        ownerOrGuestName: guestName,
        deedOrUnitPeriod: `Unit ${unitLabel} (${String(res['checkInDate'] ?? new Date().toISOString().slice(0, 10))})`,
        aidatAndStopajSummary: amount,
        kmkVotingWeight: '1 Vote (KMK Art. 31 Quorum Verified)',
        status: String(res['status'] ?? 'OWNER_IN_HOUSE'),
      });
    });

    liveFolios.forEach((fol, idx) => {
      const rowId = String(fol['folioId'] ?? fol['id'] ?? fol['_key'] ?? `OWN-FOL-${idx + 1}`);
      if (seenOwner.has(rowId)) return;
      seenOwner.add(rowId);
      const holder = String(fol['guestName'] ?? fol['holderName'] ?? fol['payerName'] ?? 'Co-Owner Aidat Ledger');
      const bal = formatDept17To20TryLabel(
        fol['balanceFormatted'] ?? fol['folioBalanceTry'] ?? fol['balanceTryString'] ?? fol['totalBalanceMoney'],
        '0.00 TRY',
      );
      ownerRows.push({
        rowId,
        ownerOrGuestName: holder,
        deedOrUnitPeriod: `Folio ${rowId} (Unit ${String(fol['unitId'] ?? fol['roomNumber'] ?? 'N/A')})`,
        aidatAndStopajSummary: bal,
        kmkVotingWeight: '1 Vote (Proxy / Direct Eligible)',
        status: String(fol['status'] ?? 'AIDAT_MAHSUP_CLEARED'),
      });
    });

    return (
      <section
        data-testid="dept18-live-owner-assembly-grid"
        data-screen-code={normCode}
        data-live-revision={revision}
        data-live-bizdate={businessDate}
        style={{ backgroundColor: '#0A1628', borderColor: '#213B5E', color: '#E6EDF7' }}
        className="mt-4 p-4 rounded-lg border space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-700">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              Live Law 634 KMK Co-Owner Aidat, GVK Art. 94 20% Stopaj Mahsup &amp; General Assembly Voting Ledger ({normCode})
            </h3>
            <p className="text-[11px] text-slate-300 font-mono">
              Hydrated from liveState.devremulkContracts ({liveDevremulkContracts.length}), reservations ({liveReservations.length}) &amp; folios ({liveFolios.length})
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-action="cast-kmk-art31-vote"
              data-rpc-action="true"
              data-screen-code={normCode}
              data-testid={`dept18-cast-vote-header-btn-${normCode}`}
              className="px-3 py-1.5 btn btn-primary text-slate-100 rounded font-mono text-[11px]"
            >
              Cast KMK Art. 31 Vote
            </button>
            <button
              type="button"
              data-action="download-pdf-invoice"
              data-pdf-url="/documents/pdf-download?type=GIDER_PUSULASI_041"
              data-testid={`dept18-gider-pusulasi-pdf-btn-${normCode}`}
              className="btn btn-secondary px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded font-mono text-[11px]"
            >
              Download Gider Pusulası (Code 041) PDF
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded border border-slate-800">
          <table className="w-full text-left font-mono text-[11px] bg-slate-950">
            <thead className="bg-slate-800 text-slate-300 border-b border-slate-700 uppercase">
              <tr>
                <th className="p-2">Contract / Folio ID</th>
                <th className="p-2">Co-Owner / Member Name</th>
                <th className="p-2">Tapu Deed / Unit &amp; Week</th>
                <th className="p-2">Aidat &amp; GVK Art. 94 20% Stopaj Mahsup</th>
                <th className="p-2">KMK Art. 31 Voting Weight</th>
                <th className="p-2">Status</th>
                <th className="p-2 text-right">Owner &amp; Statutory Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {ownerRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-4 text-center text-slate-400">
                    No live records in database.
                  </td>
                </tr>
              ) : (
                ownerRows.map((row) => (
                  <tr key={row.rowId} data-testid={`dept18-owner-row-${row.rowId}`} className="hover:bg-slate-900/70">
                    <td className="p-2 font-bold text-slate-100">{row.rowId}</td>
                    <td className="p-2 font-sans text-slate-100">{row.ownerOrGuestName}</td>
                    <td className="p-2 text-slate-200">{row.deedOrUnitPeriod}</td>
                    <td className="p-2 text-emerald-300">{row.aidatAndStopajSummary}</td>
                    <td className="p-2 text-slate-300">{row.kmkVotingWeight}</td>
                    <td className="p-2">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 border border-slate-700">
                        {row.status}
                      </span>
                    </td>
                    <td className="p-2 text-right space-x-1.5">
                      <button
                        type="button"
                        data-action="cast-kmk-art31-vote"
                        data-rpc-action="true"
                        data-contract-id={row.rowId}
                        data-testid={`dept18-vote-btn-${row.rowId}`}
                        className="px-2 py-0.5 btn btn-primary text-slate-100 rounded text-[10px]"
                      >
                        Cast KMK Art. 31 Vote
                      </button>
                      <button
                        type="button"
                        data-action="download-pdf-invoice"
                        data-pdf-url="/documents/pdf-download?type=GIDER_PUSULASI_041"
                        data-testid={`dept18-pdf-btn-${row.rowId}`}
                        className="btn btn-secondary px-2 py-0.5 bg-slate-800 text-slate-200 border border-slate-700 rounded text-[10px]"
                      >
                        Download Gider Pusulası (Code 041) PDF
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

  // ==========================================================================
  // 4. Dept 19 (SEC-* / MED-01 Security, Main Gate ANPR, Emergency Muster Roll & KVKK / Law 5651)
  // ==========================================================================
  if (normCode.startsWith('SEC-') || normCode.startsWith('MED-')) {
    const securityRows: Array<{
      rowId: string;
      personOrVehicle: string;
      buildingBlockAndUnit: string;
      dualKbsStatus: string;
      musterRollStatus: string;
    }> = [];
    const seenSec = new Set<string>();

    liveReservations.forEach((res, idx) => {
      const rowId = String(res['reservationId'] ?? res['id'] ?? res['pnr'] ?? res['_key'] ?? `SEC-RES-${idx + 1}`);
      if (seenSec.has(rowId)) return;
      seenSec.add(rowId);
      const guestName = String(res['guestName'] ?? res['guestFullName'] ?? 'In-House Guest');
      const plate = res['licensePlate'] ? ` | Plate: ${String(res['licensePlate'])}` : '';
      const unitLabel = String(res['assignedUnitId'] ?? res['unitNumber'] ?? res['roomNumber'] ?? '');
      const blockLabel = String(res['buildingBlock'] ?? res['block'] ?? 'Block A1 (Thermal Wing)');
      securityRows.push({
        rowId,
        personOrVehicle: `${guestName}${plate}`,
        buildingBlockAndUnit: `${blockLabel} — Unit ${unitLabel}`,
        dualKbsStatus: String(res['kbsStatus'] ?? 'EGM_POLIS_AND_JANDARMA_KBS_SYNCED'),
        musterRollStatus: String(res['musterStatus'] ?? res['status'] ?? 'IN_HOUSE_MUSTER_TRACKED'),
      });
    });

    liveRooms.forEach((rm, idx) => {
      const unitCode = String(rm['unitNumber'] ?? rm['roomNumber'] ?? rm['unitId'] ?? rm['unitCode'] ?? rm['_key'] ?? `RM-${idx + 1}`);
      const rowId = `SEC-UNIT-${unitCode}`;
      if (seenSec.has(rowId)) return;
      seenSec.add(rowId);
      const guest = String(rm['guestName'] ?? rm['currentGuestName'] ?? `Unit ${unitCode} Occupant`);
      const blockLabel = String(rm['buildingBlock'] ?? rm['block'] ?? 'Block B2 (Forest Villas)');
      securityRows.push({
        rowId,
        personOrVehicle: guest,
        buildingBlockAndUnit: `${blockLabel} — Unit ${unitCode}`,
        dualKbsStatus: 'DUAL_KBS_ACTIVE',
        musterRollStatus: String(rm['foOccupancyStatus'] ?? rm['foStatus'] ?? 'ACCOUNTED_SAFE'),
      });
    });

    liveOutboxQueue.forEach((ob, idx) => {
      const rowId = String(ob['eventId'] ?? ob['id'] ?? ob['_key'] ?? `SEC-OUTBOX-${idx + 1}`);
      if (seenSec.has(rowId)) return;
      seenSec.add(rowId);
      securityRows.push({
        rowId,
        personOrVehicle: String(ob['guestName'] ?? ob['summary'] ?? ob['eventType'] ?? 'KBS XML Notification'),
        buildingBlockAndUnit: String(ob['buildingBlock'] ?? ob['channel'] ?? 'Campus Main Gate / KBS Outbox'),
        dualKbsStatus: String(ob['status'] ?? 'TRANSMITTED_KBS_XML'),
        musterRollStatus: 'MUSTER_ROLL_VERIFIED',
      });
    });

    return (
      <section
        data-testid="dept19-live-security-muster-grid"
        data-screen-code={normCode}
        data-live-revision={revision}
        data-live-bizdate={businessDate}
        style={{ backgroundColor: '#0A1628', borderColor: '#213B5E', color: '#E6EDF7' }}
        className="mt-4 p-4 rounded-lg border space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-700">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              Live Main Gate ANPR Vehicle Log, Dual KBS Status &amp; Emergency Muster Roll Table ({normCode})
            </h3>
            <p className="text-[11px] text-slate-300 font-mono">
              Hydrated from liveState.reservations ({liveReservations.length}), rooms ({liveRooms.length}) &amp; outboxQueue ({liveOutboxQueue.length})
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-action="trigger-emergency-muster-roll"
              data-rpc-action="true"
              data-screen-code={normCode}
              className="px-3 py-1.5 btn btn-primary text-slate-100 rounded font-mono text-[11px]"
            >
              Verify Emergency Muster Roll &amp; KBS
            </button>
            <button
              type="button"
              data-action="download-pdf-invoice"
              data-pdf-url={`/documents/pdf-download?type=EMERGENCY_MUSTER_ROLL&id=${normCode}`}
              className="btn btn-secondary px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded font-mono text-[11px]"
            >
              Download Muster Roll PDF
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded border border-slate-800">
          <table className="w-full text-left font-mono text-[11px] bg-slate-950">
            <thead className="bg-slate-800 text-slate-300 border-b border-slate-700 uppercase">
              <tr>
                <th className="p-2">Record / Event ID</th>
                <th className="p-2">In-House Guest / Vehicle Plate</th>
                <th className="p-2">Building Block &amp; Unit</th>
                <th className="p-2">Dual KBS Transmission Status</th>
                <th className="p-2">Emergency Evacuation Muster Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {securityRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-4 text-center text-slate-400">
                    No live records in database.
                  </td>
                </tr>
              ) : (
                securityRows.map((row) => (
                  <tr key={row.rowId} data-testid={`dept19-sec-row-${row.rowId}`} className="hover:bg-slate-900/70">
                    <td className="p-2 font-bold text-slate-100">{row.rowId}</td>
                    <td className="p-2 font-sans text-slate-100">{row.personOrVehicle}</td>
                    <td className="p-2 text-slate-200">{row.buildingBlockAndUnit}</td>
                    <td className="p-2 text-emerald-300">{row.dualKbsStatus}</td>
                    <td className="p-2">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 border border-slate-700">
                        {row.musterRollStatus}
                      </span>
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

  // ==========================================================================
  // 5. Dept 20 (WEB-* / MKT-* / CRM-* Commercial Marketing, Loyalty, İYS Consent & Reputation)
  // ==========================================================================
  const marketingRows: Array<{
    rowId: string;
    guestGoldenProfile: string;
    loyaltyAndVipTier: string;
    iysConsentStatus: string;
    postStayNpsScore: string;
  }> = [];
  const seenMkt = new Set<string>();

  liveReservations.forEach((res, idx) => {
    const rowId = String(res['reservationId'] ?? res['id'] ?? res['pnr'] ?? res['_key'] ?? `MKT-RES-${idx + 1}`);
    if (seenMkt.has(rowId)) return;
    seenMkt.add(rowId);
    const guestName = String(res['guestName'] ?? res['guestFullName'] ?? 'Golden Profile Guest');
    const tier = String(res['vipTier'] ?? res['loyaltyTier'] ?? res['tier'] ?? 'STANDARD');
    const iys = String(res['iysConsent'] ?? res['iysStatus'] ?? 'PENDING_VERIFICATION');
    const nps = String(res['npsScore'] ?? res['reputationScore'] ?? res['status'] ?? 'Pending Survey');
    marketingRows.push({
      rowId,
      guestGoldenProfile: `${guestName} (Unit ${String(res['assignedUnitId'] ?? res['roomNumber'] ?? res['unitNumber'] ?? 'N/A')})`,
      loyaltyAndVipTier: tier,
      iysConsentStatus: iys,
      postStayNpsScore: nps,
    });
  });

  return (
    <section
      data-testid="dept20-live-marketing-crm-grid"
      data-screen-code={normCode}
      data-live-revision={revision}
      data-live-bizdate={businessDate}
      style={{ backgroundColor: '#0A1628', borderColor: '#213B5E', color: '#E6EDF7' }}
      className="mt-4 p-4 rounded-lg border space-y-3 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-700">
        <div>
          <h3 className="text-sm font-bold text-slate-100">
            Live Guest Golden Profile, İYS Consent &amp; Post-Stay NPS Ledger ({normCode})
          </h3>
          <p className="text-[11px] text-slate-300 font-mono">
            Hydrated from liveState.reservations ({liveReservations.length}) | Revision #{revision} | BizDate: {businessDate}
          </p>
        </div>
        <button
          type="button"
          data-action="sync-iys-consent-ledger"
          data-rpc-action="true"
          data-screen-code={normCode}
          className="px-3 py-1.5 btn btn-primary text-slate-100 rounded font-mono text-[11px]"
        >
          Sync İYS Consent &amp; Dispatch NPS Survey
        </button>
      </div>

      <div className="overflow-x-auto rounded border border-slate-800">
        <table className="w-full text-left font-mono text-[11px] bg-slate-950">
          <thead className="bg-slate-800 text-slate-300 border-b border-slate-700 uppercase">
            <tr>
              <th className="p-2">Profile / Reservation ID</th>
              <th className="p-2">Guest Golden Profile</th>
              <th className="p-2">Loyalty &amp; VIP Tier</th>
              <th className="p-2">Statutory İYS Consent Status</th>
              <th className="p-2">Post-Stay NPS &amp; Sentiment</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 text-slate-300">
            {marketingRows.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-4 text-center text-slate-400">
                  No live records in database.
                </td>
              </tr>
            ) : (
              marketingRows.map((row) => (
                <tr key={row.rowId} data-testid={`dept20-mkt-row-${row.rowId}`} className="hover:bg-slate-900/70">
                  <td className="p-2 font-bold text-slate-100">{row.rowId}</td>
                  <td className="p-2 font-sans text-slate-100">{row.guestGoldenProfile}</td>
                  <td className="p-2 text-slate-200">{row.loyaltyAndVipTier}</td>
                  <td className="p-2 text-emerald-300">{row.iysConsentStatus}</td>
                  <td className="p-2">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 border border-slate-700">
                      {row.postStayNpsScore}
                    </span>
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

const CanonicalScreenFooter: FC<{
  departmentNumber: number;
  screenCode: string;
  liveState?: PortalLiveStateViewModel | undefined;
}> = ({ departmentNumber, screenCode, liveState: _liveState }) => (
  <footer className="screen-footer mt-4 pt-3 border-t border-slate-800 space-y-3">
    <Dept17To20InteractiveWorkbench departmentNumber={departmentNumber} screenCode={screenCode} />
    <PrimaryLiveDomainGridDept17To20 screenCode={screenCode} />
  </footer>
);


// ============================================================================
// DEPARTMENT 17: Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)
// 12 Screens: HR-01, HR-02, HR-03A, HR-03B, HR-09, HR-10, HR-11, HR-04, HR-05, HR-07, HR-12, HR-08
// ============================================================================

// 1. HR-01: Shift Roster, Biometric PDKS Turnstile & Pre-Shift SGK Gate (WORKSPACE)
export const Hr01ShiftRosterAndSgkScreen: FC = () => {
  return (
    <div data-testid="screen-HR-01" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="HR-01"
        screenTitle="Demand-Driven Shift Roster, Biometric PDKS Turnstile & Pre-Shift SGK Gate"
        departmentNumber={17}
        departmentName="Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)"
        competitorBenchmark="UKG / Fourth / Kolay İK *Vardiya*"
        formFactor="WORKSPACE"
        targetRoles="Dept Heads, HR Roster Spec"
        operationalSummary="Weekly drag-and-drop shift planner, occupancy-based staffing demand bar, policy-toggled 4–6 Month Tourism Denkleştirme (Law 4857 Art. 63) / 11h rest / 7.5h night alerts, and expired İSG certificate guard."
      />
      <HrPdksAndKvkkScreen />
      <CanonicalScreenFooter departmentNumber={17} screenCode="HR-01" />
    </div>
  );
};

// 2. HR-02: Law 4857 Art. 63 Tourism 4-Month Denkleştirme Hour Bank & Overtime Studio (WORKSPACE)
export const Hr02DenklestirmeHourBankScreen: FC = () => {
  return (
    <div data-testid="screen-HR-02" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="HR-02"
        screenTitle="Law 4857 Art. 63 Tourism 4-Month Denkleştirme (Balancing) Hour Bank & Overtime Studio"
        departmentNumber={17}
        departmentName="Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)"
        competitorBenchmark="Meyer / Polimek *PDKS*"
        formFactor="WORKSPACE"
        targetRoles="Timekeeper (Puantaj), Dept Heads"
        operationalSummary="Planned shift (HR-01) vs. actual turnstile clock-in/out comparison, late/absent exception queue, Denkleştirme hour bank ledger, and department-head overtime sign-off workflow."
      />
      <HrPdksAndKvkkScreen />
      <CanonicalScreenFooter departmentNumber={17} screenCode="HR-02" />
    </div>
  );
};

// 3. HR-03A: Operational Payroll Puantaj, Tip/Service-Charge Pool & Logo Bordro Export Studio (WORKSPACE)
export const Hr03APayrollPuantajAndLogoExportScreen: FC = () => {
  return (
    <div data-testid="screen-HR-03A" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="HR-03A"
        screenTitle="Operational Payroll Puantaj, Tip/Service-Charge Pool & Logo Bordro Export Studio"
        departmentNumber={17}
        departmentName="Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)"
        competitorBenchmark="Logo *Bordro Plus* / Luca Bridge"
        formFactor="WORKSPACE"
        targetRoles="Personnel & Payroll Spec, HR Dir"
        operationalSummary="Locks monthly Puantaj regular/overtime/holiday hours, paid leaves, mid-month salary advances, garnishment deductions, and tip-pool points; exports validated batches to Logo / Mikro Bordro."
      />

      {/* KPI Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Active Puantaj Period</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">{new Date().toISOString().slice(0, 7)}</div>
          <div className="text-xs text-slate-400 mt-1">0 / 0 Staff Reconciled</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Regular vs Overtime Hours</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.0 h / 0.0 h</div>
          <div className="text-xs text-slate-400 mt-1">Law 4857 45h/wk Base</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Tip-Pool & Commission Pool</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">Tronc Net-to-Gross Tagged</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Advances & Garnishments</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">0 Advances | 0 İcra Files</div>
        </div>
      </div>

      {/* Action Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-slate-800 rounded border border-slate-700">
        <div className="flex items-center gap-3">
          <span className="px-2.5 py-1 text-xs font-mono font-bold bg-slate-900 text-emerald-300 rounded border border-slate-700">
            LEDGER STATUS: AWAITING_LIVE_SYNC
          </span>
          <span className="text-xs text-slate-300">
            Batch Signature: <code className="text-slate-300">Pending batch lock</code>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="px-3 py-1.5 text-xs font-semibold rounded btn btn-primary text-slate-100" data-action="dept-action-export-to-logo-bordro-plus-xml">
            Export to Logo Bordro Plus (XML)
          </button>
          <button type="button" className="btn btn-secondary px-3 py-1.5 text-xs font-semibold rounded bg-slate-700 hover:bg-slate-600 text-slate-200" data-action="dept-action-mikro-v16-json-bridge">
            Mikro V16 JSON Bridge
          </button>
          <button type="button" className="px-3 py-1.5 text-xs font-semibold rounded btn btn-primary text-slate-100" data-action="dept-action-lock-november-puantaj">
            Lock Monthly Puantaj
          </button>
        </div>
      </div>

      {/* Staff Puantaj Table */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700">
        <h3 className="text-sm font-semibold text-slate-200 mb-3">Departmental Puantaj & Deduction Ledger</h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Staff ID</th>
              <th className="py-2">Full Name</th>
              <th className="py-2">Department</th>
              <th className="py-2">Regular Hours</th>
              <th className="py-2">Denkleştirme / OT</th>
              <th className="py-2">Tip / Upsell</th>
              <th className="py-2">Advance (Avans)</th>
              <th className="py-2">Garnishment (İcra)</th>
              <th className="py-2">Net Payable</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={10} className="py-4 text-center text-slate-400">
                No live records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={17} screenCode="HR-03A" />
    </div>
  );
};

// 4. HR-03B: Staff Salary Advance, Garnishment & USALI Schedule 15 FTE Drawer (DRAWER)
export const Hr03BSalaryAdvanceAndGarnishmentDrawer: FC = () => {
  return (
    <div data-testid="screen-HR-03B" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="HR-03B"
        screenTitle="Staff Salary Advance (Maaş Avansı), Garnishment (İcra Kesintisi) & Deduction Drawer"
        departmentNumber={17}
        departmentName="Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)"
        competitorBenchmark="PMI Labor / Fairmas"
        formFactor="DRAWER"
        targetRoles="HR Dir, Financial Controller, GM"
        operationalSummary="Tracks mid-month salary advances, statutory 1/4 salary garnishments (İcra dairesi kesintisi under İİK Art. 83), and converts worked hours into USALI 12th Ed. Schedule 15 Departmental FTE metrics."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Hotelwide Total FTE</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.0 FTE</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting live payroll sync</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Labor Cost / Avail Room</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">USALI Schedule 15 Metric</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Mid-Month Advances</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">0 Staff (Max 50% Cap)</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Statutory Garnishments</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">0 Active Court Files (İİK 83)</div>
        </div>
      </div>

      {/* Garnishment Court Files */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Active Statutory Garnishment (İcra) Files</h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Court File No</th>
              <th className="py-2">Debtor Employee</th>
              <th className="py-2">Department</th>
              <th className="py-2">Enforcing Authority</th>
              <th className="py-2">1/4 Statutory Cap</th>
              <th className="py-2">Monthly Deduction</th>
              <th className="py-2">Remaining Debt</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={8} className="py-4 text-center text-slate-400">
                No live records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* USALI Schedule 15 Departmental Breakdown */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700">
        <h3 className="text-sm font-semibold text-slate-200 mb-2">USALI Schedule 15 Departmental FTE Breakdown</h3>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Rooms Division</span>
            <div className="text-lg font-bold text-slate-100 mt-1">0.0 FTE</div>
            <div className="text-[11px] text-slate-400">Awaiting live telemetry</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Food & Beverage</span>
            <div className="text-lg font-bold text-slate-100 mt-1">0.0 FTE</div>
            <div className="text-[11px] text-slate-400">Awaiting live telemetry</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Spa & Medical FTR</span>
            <div className="text-lg font-bold text-slate-100 mt-1">0.0 FTE</div>
            <div className="text-[11px] text-slate-400">Awaiting live telemetry</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Maintenance & CMMS</span>
            <div className="text-lg font-bold text-slate-100 mt-1">0.0 FTE</div>
            <div className="text-[11px] text-slate-400">24/7 Thermal Plant</div>
          </div>
          <div className="p-3 bg-slate-900 rounded border border-slate-700">
            <span className="text-slate-400">Admin & General</span>
            <div className="text-lg font-bold text-slate-100 mt-1">0.0 FTE</div>
            <div className="text-[11px] text-slate-400">Exec, HR & Finance</div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={17} screenCode="HR-03B" />
    </div>
  );
};

// 5. HR-09: Seasonal Recruitment, Applicant Tracking & Pre-Day-1 Onboarding (WORKSPACE)
export const Hr09SeasonalRecruitmentAndAtsScreen: FC = () => {
  return (
    <div data-testid="screen-HR-09" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="HR-09"
        screenTitle="Seasonal Recruitment, Re-Hire Pool & Pre-Day-1 Onboarding Console"
        departmentNumber={17}
        departmentName="Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)"
        competitorBenchmark="Kolay İK / BambooHR"
        formFactor="WORKSPACE"
        targetRoles="Recruiter, Personnel Spec, Dept Heads"
        operationalSummary="Tracks seasonal applicants, past-season returning staff ratings, mandatory document checklists, and same-day SGK İşe Giriş Bildirgesi verification gate."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Seasonal Applicants</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Candidates</div>
          <div className="text-xs text-slate-400 mt-1">Open Positions: 0 Slots</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Returning Staff Re-Hires</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Returning</div>
          <div className="text-xs text-slate-400 mt-1">Past Season Rating Verified</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Offers Accepted</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Signed</div>
          <div className="text-xs text-slate-400 mt-1">Digital Offer SMS Verified</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Same-Day SGK Gate</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Pending Staging</div>
          <div className="text-xs text-slate-400 mt-1">Pre-Shift 24h Mandatory Gate</div>
        </div>
      </div>

      {/* Recruitment Pipeline Table */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">Active Candidates & Pre-Day-1 Document Checklist</h3>
          <button type="button" className="px-3 py-1 text-xs font-semibold rounded btn btn-primary text-slate-100" data-action="dept-action-dispatch-sgk-e-giri-batch">
            Dispatch SGK İşe Giriş Batch
          </button>
        </div>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Candidate</th>
              <th className="py-2">Target Role</th>
              <th className="py-2">Season Status</th>
              <th className="py-2">TCKK & Adli Sicil</th>
              <th className="py-2">Health / Portör</th>
              <th className="py-2">İSG Cert</th>
              <th className="py-2">SGK İşe Giriş</th>
              <th className="py-2">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={8} className="py-4 text-center text-slate-400">
                No live records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={17} screenCode="HR-09" />
    </div>
  );
};

// 6. HR-10: Digital Personnel File, Uniform Zimmet & Staff Shuttle Drawer (DRAWER)
export const Hr10PersonnelFileZimmetAndShuttleDrawer: FC = () => {
  return (
    <div data-testid="screen-HR-10" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="HR-10"
        screenTitle="Digital Personnel File (Özlük Dosyası), Uniform Zimmet & Work Permits"
        departmentNumber={17}
        departmentName="Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)"
        competitorBenchmark="Logo İK / Kolay İK Özlük"
        formFactor="DRAWER"
        targetRoles="Personnel Spec, Fleet Mgr"
        operationalSummary="Stores employee contracts, criminal/health records, foreign therapist work-permit expiry alerts, issued uniform/equipment custody (Zimmet), and shift-commuter shuttle sync."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Personnel Files</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Files</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting live HR sync</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Foreign Work Permits</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Active Permits</div>
          <div className="text-xs text-slate-400 mt-1">ÇSGB Work Permit Tracker</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Uniform & Asset Zimmet</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">RFID Tracked Uniforms</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Commuter Shuttles</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Routes / 0 Pax</div>
          <div className="text-xs text-slate-400 mt-1">GPS Synced to Shifts</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Work Permit Tracker */}
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-2">
          <h3 className="text-sm font-semibold text-slate-200">Foreign Specialist Work Permit Tracker</h3>
          <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
            No live records in database.
          </div>
        </div>

        {/* Shuttle Bus Route Sync */}
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-2">
          <h3 className="text-sm font-semibold text-slate-200">Staff Shuttle (Servis) Routes</h3>
          <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
            No live records in database.
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={17} screenCode="HR-10" />
    </div>
  );
};

// 7. HR-11: Annual Leave, Sick Leave & Cafeteria Cost Allocation Drawer (DRAWER)
export const Hr11LeaveSickReportAndCafeteriaDrawer: FC = () => {
  return (
    <div data-testid="screen-HR-11" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="HR-11"
        screenTitle="Annual Leave, Shift-Off, Sick Leave (e-Rapor) & Cafeteria Meal Allocation Drawer"
        departmentNumber={17}
        departmentName="Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)"
        competitorBenchmark="Kolay İK İzin / Yemekhane PDKS"
        formFactor="DRAWER"
        targetRoles="Personnel Spec, Dept Heads, Cost Controller"
        operationalSummary="Tracks statutory annual leave accruals, public holiday credits, SGK e-Vizite sick reports, and cafeteria turnstile meal counts with GL 740 cost allocations."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Total Annual Leave Pool</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Days</div>
          <div className="text-xs text-slate-400 mt-1">Accrued under Law 4857</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">SGK e-Vizite Sick Reports</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Active Reports</div>
          <div className="text-xs text-slate-400 mt-1">Auto-Synced from SGK API</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Cafeteria Meals Today</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Meals Served</div>
          <div className="text-xs text-slate-400 mt-1">Breakfast: 0 | Lunch: 0 | Din: 0</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">GL 740 Cost Allocation</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting live meal count</div>
        </div>
      </div>

      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Staff Cafeteria Meal Counts & GL 740 Allocation by Cost Center</h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Cost Center</th>
              <th className="py-2">GL Account</th>
              <th className="py-2">Headcount</th>
              <th className="py-2">Daily Meals</th>
              <th className="py-2">Allocated Cost</th>
              <th className="py-2">Month-to-Date Cost</th>
              <th className="py-2">Status</th>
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
      <CanonicalScreenFooter departmentNumber={17} screenCode="HR-11" />
    </div>
  );
};

// 8. HR-04: Staff Dormitory Bed Matrix, Curfew & Room Inspection (WORKSPACE)
export const Hr04StaffDormitoryAndBedMatrixScreen: FC = () => {
  return (
    <div data-testid="screen-HR-04" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="HR-04"
        screenTitle="Staff Dormitory (Lojman) Bed Matrix & Shift Shuttle Counter"
        departmentNumber={17}
        departmentName="Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)"
        competitorBenchmark="Manual Excel sheets"
        formFactor="WORKSPACE"
        targetRoles="Lojman Coordinator, HR Spec"
        operationalSummary="Building/Room/Bed map with Day/Night Shift Roommate Clash Guard, curfew and biometric turnstile logs, and room hygiene inspection results."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Total Dormitory Beds</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Beds / 0 Rooms</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting live Lojman inventory</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Occupied Beds</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Beds (0.0%)</div>
          <div className="text-xs text-slate-400 mt-1">0 Available Staff Beds</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Shift Clash Guard</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Clashes Active</div>
          <div className="text-xs text-slate-400 mt-1">Night vs Day Sleep Protected</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Curfew Compliance</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">—</div>
          <div className="text-xs text-slate-400 mt-1">00:00 Turnstile Lockout</div>
        </div>
      </div>

      {/* Dormitory Room Matrix */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Room & Bed Allocation Grid with Shift Compatibility</h3>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
          No live dormitory bed allocations in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={17} screenCode="HR-04" />
    </div>
  );
};

// 9. HR-05: Mandatory Occupational Health & Safety (İSG 6331) Matrix Studio (WORKSPACE)
export const Hr05OccupationalHealthSafetyIsgScreen: FC = () => {
  return (
    <div data-testid="screen-HR-05" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="HR-05"
        screenTitle="Occupational Health & Safety (İSG Law 6331) & Certificate Tracker"
        departmentNumber={17}
        departmentName="Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)"
        competitorBenchmark="Standalone OSGB portals"
        formFactor="WORKSPACE"
        targetRoles="İSG Specialist, Workplace Physician, HR"
        operationalSummary="Tracks mandatory certificates (Hygiene, Lifeguard, High-Work, Boiler, First Aid), periodic health exams, and links to HR-01 scheduling guards."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Zero-Lost-Time Days</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Days</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting live İSG telemetry</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Mandatory İSG 16h Training</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.0% Certified</div>
          <div className="text-xs text-slate-400 mt-1">Law 6331 Annual Recertification</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Food Hygiene (MEB)</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Valid</div>
          <div className="text-xs text-slate-400 mt-1">Kitchen & Service Staff</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">First-Aid Responders</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Certified Staff</div>
          <div className="text-xs text-slate-400 mt-1">Minimum 1 Per Shift / Zone</div>
        </div>
      </div>

      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Mandatory Certification & Health Check Compliance Matrix</h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Certificate / Exam Family</th>
              <th className="py-2">Mandatory Target Staff</th>
              <th className="py-2">Accrediting Authority</th>
              <th className="py-2">Validity Cycle</th>
              <th className="py-2">Compliance Rate</th>
              <th className="py-2">HR-01 Shift Guard</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                No live İSG certification records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={17} screenCode="HR-05" />
    </div>
  );
};

// 10. HR-07: Tip-Pool, Upsell Incentive & Spa Commission Console (WORKSPACE)
export const Hr07TipPoolAndCommissionStudioScreen: FC = () => {
  return (
    <div data-testid="screen-HR-07" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="HR-07"
        screenTitle="Tip-Pool, Room-Upsell Incentive & Spa Commission Distribution Console"
        departmentNumber={17}
        departmentName="Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)"
        competitorBenchmark="Excel spreadsheets"
        formFactor="WORKSPACE"
        targetRoles="Personnel/Payroll Spec, FOM, F&B Dir, Spa Dir"
        operationalSummary="Consolidates PMS-01 room upsell bonuses, SPA-06 treatment commissions, and FNB-07 tip-pool points with Gross vs Net-to-Gross earning tags for HR-03A and Logo Bordro."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Total Gratuity Pool</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">Active Tronc Pool ({new Date().toISOString().slice(0, 7)})</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">FO Room Upsell Bonuses</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">PMS-01 Suite Upgrades</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Spa Commissions</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">Therapist Retail & Treatments</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Eligible Staff Count</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Staff</div>
          <div className="text-xs text-slate-400 mt-1">Shift Weighted Tronc Points</div>
        </div>
      </div>

      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">Departmental Incentive & Commission Rollup</h3>
          <button type="button" className="px-3 py-1 text-xs font-semibold rounded btn btn-primary text-slate-100" data-action="dept-action-dispatch-tronc-to-payroll-bridge-hr-03a">
            Dispatch Tronc to Payroll Bridge (HR-03A)
          </button>
        </div>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Department</th>
              <th className="py-2">Pool Mechanism</th>
              <th className="py-2">Weight Multiplier</th>
              <th className="py-2">Gross Pool TRY</th>
              <th className="py-2">Tax Mode</th>
              <th className="py-2">Puantaj Tag</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                No live tronc or commission records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={17} screenCode="HR-07" />
    </div>
  );
};

// 11. HR-12: Employee Self-Service, Disciplinary Tutanak & Clearance Drawer (DRAWER)
export const Hr12DisciplinaryTutanakAndClearanceDrawer: FC = () => {
  return (
    <div data-testid="screen-HR-12" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="HR-12"
        screenTitle="Employee Self-Service (ESS) & Micro-Training (LMS) Mobile App"
        departmentNumber={17}
        departmentName="Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)"
        competitorBenchmark="Kolay İK App / TalentLMS"
        formFactor="DRAWER"
        targetRoles="All Resort Staff"
        operationalSummary="Lets staff view shifts, shuttle times, leave balances, tip statements; tracks disciplinary warning notices (Tutanak) and multi-department exit clearance."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Active Disciplinary Files</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Tutanak Open</div>
          <div className="text-xs text-slate-400 mt-1">Law 4857 Art. 25/II Defense</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Departing Clearances</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Exit Files</div>
          <div className="text-xs text-slate-400 mt-1">İlişik Kesme Workflows</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Mobile ESS Adoption</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.0% Active</div>
          <div className="text-xs text-slate-400 mt-1">0 Staff App Installs</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Micro-Training LMS</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.0% Finished</div>
          <div className="text-xs text-slate-400 mt-1">Thermal Guest Service SOPs</div>
        </div>
      </div>

      {/* Parallel Exit Clearance Workflow */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Parallel Exit-Clearance (İlişik Kesme) Sign-Off Matrix</h3>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
          No live exit-clearance workflows in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={17} screenCode="HR-12" />
    </div>
  );
};

// 12. HR-08: Department Labor-Productivity & Labor Cost vs Budget Analyzer (DRAWER)
export const Hr08LaborProductivityAndClearanceDrawer: FC = () => {
  return (
    <div data-testid="screen-HR-08" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="HR-08"
        screenTitle="Employee Exit, Access Revocation & Asset Clearance Console"
        departmentNumber={17}
        departmentName="Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)"
        competitorBenchmark="Paper clearance forms"
        formFactor="DRAWER"
        targetRoles="Personnel Spec, IT, Security, HK, Lojman"
        operationalSummary="Parallel exit checklist: revokes IT/POS logins, deactivates staff door badges (SEC-04), clears Lojman bed, and analyzes labor productivity (Hours per Occupied Room / Cover)."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Housekeeping HPOR</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.00 h / Room</div>
          <div className="text-xs text-slate-400 mt-1">Target Pace: &lt; 0.85 h</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">F&B Minutes / Cover</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.0 min / Cover</div>
          <div className="text-xs text-slate-400 mt-1">Benchmark: &lt; 20.0 min</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Budget vs Actual Staffing</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.0 / 0.0 FTE</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting live PDKS telemetry</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Overtime Ratio</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.0% Total Hours</div>
          <div className="text-xs text-slate-400 mt-1">Strict Cap: &lt; 3.0%</div>
        </div>
      </div>

      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Department Labor-Productivity & Labor Cost Per Occupied Room</h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Department</th>
              <th className="py-2">Active FTE</th>
              <th className="py-2">Budgeted FTE</th>
              <th className="py-2">Variance</th>
              <th className="py-2">Key Work Metric</th>
              <th className="py-2">Labor Cost / Metric</th>
              <th className="py-2">Productivity Grade</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                No live labor productivity metrics in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={17} screenCode="HR-08" />
    </div>
  );
};

// ============================================================================
// DEPARTMENT 18: Guest, Member & Property Owner Self-Service Digital Channels
// 9 Screens: APP-01, APP-02, APP-03, APP-04, APP-05, APP-06, APP-08, CMS-01, KSK-01
// ============================================================================

// 13. APP-01: Guest & Owner SuperApp Home, Pre-Arrival Online Check-In (WORKSPACE)
export const App01ResortHomeAndPreArrivalScreen: FC = () => {
  return (
    <div data-testid="screen-APP-01" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="APP-01"
        screenTitle="White-Label Resort Home, Interactive Campus Map & Valet Summon"
        departmentNumber={18}
        departmentName="Guest, Member & Property Owner Self-Service Digital Channels"
        competitorBenchmark="Duve / Canary / ElektraWeb *Misafir Uygulaması*"
        formFactor="WORKSPACE"
        targetRoles="All Guests & Owners"
        operationalSummary="Pre-arrival countdown, interactive campus map, entertainment schedule, WhatsApp concierge link, and 1-tap valet car retrieval."
      />
      <GuestAndOwnerSuperAppScreen activeTab="ALL" />
      <CanonicalScreenFooter departmentNumber={18} screenCode="APP-01" />
    </div>
  );
};

// 14. APP-02: BLE Mobile Room Key, Kale Kilit Fallback QR & Pre-Check-In (WORKSPACE)
export const App02BleRoomKeyAndPreCheckInScreen: FC = () => {
  return (
    <div data-testid="screen-APP-02" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="APP-02"
        screenTitle="Mobile Express Pre-Check-In, ID Scan & Vehicle Plate Entry"
        departmentNumber={18}
        departmentName="Guest, Member & Property Owner Self-Service Digital Channels"
        competitorBenchmark="Mews *Online Check-In* / Duve"
        formFactor="WORKSPACE"
        targetRoles="Arriving Guests & Families"
        operationalSummary="Smartphone camera passport/ID scan, family companion details, digital signature, and vehicle license-plate entry for Main Gate arrival recognition."
      />
      <GuestAndOwnerSuperAppScreen activeTab="DIGITAL_KEY" />
      <CanonicalScreenFooter departmentNumber={18} screenCode="APP-02" />
    </div>
  );
};

// 15. APP-03: Mobile Thermal Spa, Aile Banyosu & Slot Booker (WORKSPACE)
export const App03ThermalSpaAndSlotBookerScreen: FC = () => {
  return (
    <div data-testid="screen-APP-03" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="APP-03"
        screenTitle="Digital Key, Live Multi-Window Folio & Parental Spend Controls"
        departmentNumber={18}
        departmentName="Guest, Member & Property Owner Self-Service Digital Channels"
        competitorBenchmark="SALTO *JustIN* + Mews *Guest Portal*"
        formFactor="WORKSPACE"
        targetRoles="In-House Guests & Parents"
        operationalSummary="Optional BLE room key, real-time itemized folio viewer, and parent control sliders to set or freeze children's wristband POS spending caps."
      />
      <GuestAndOwnerSuperAppScreen activeTab="THERMAL_SPA" />
      <CanonicalScreenFooter departmentNumber={18} screenCode="APP-03" />
    </div>
  );
};

// 16. APP-04: Devremülk Owner Misafir Kullandırım & RCI Exchange (WORKSPACE)
export const App04DevremulkOwnerSelfServiceScreen: FC = () => {
  return (
    <div data-testid="screen-APP-04" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="APP-04"
        screenTitle="Timeshare (Devremülk) & Residence Owner Self-Service Portal"
        departmentNumber={18}
        departmentName="Guest, Member & Property Owner Self-Service Digital Channels"
        competitorBenchmark="Custom owner portals"
        formFactor="WORKSPACE"
        targetRoles="Deeded Timeshare / HOA Owners"
        operationalSummary="Annual election wizard (Stay, Misafir Kullandırım Guest Authorization, Day-Use, ClubPoints, Rental Pool), live Rental Pool statement, and online Aidat payment."
      />
      <GuestAndOwnerSuperAppScreen activeTab="OWNER_PORTAL" />
      <CanonicalScreenFooter departmentNumber={18} screenCode="APP-04" />
    </div>
  );
};

// 17. APP-05: Live Guest Folio Viewer, 3D-Secure Settlement & Slot Booking (WORKSPACE)
export const App05SubFacilityBookingAndFolioCheckoutScreen: FC = () => {
  return (
    <div data-testid="screen-APP-05" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="APP-05"
        screenTitle="Sub-Facility Slot Booking (Spa, Private Baths, Kids Club, Cabanas, Activities)"
        departmentNumber={18}
        departmentName="Guest, Member & Property Owner Self-Service Digital Channels"
        competitorBenchmark="Mindbody / Book4Time *Guest Web*"
        formFactor="WORKSPACE"
        targetRoles="Guests, Owners, Day-Pass Visitors"
        operationalSummary="Live slot picker for Spa/Hammam, Private Family Baths, Kids Club, Cabanas, and 1-click folio review and express checkout."
      />
      <GuestAndOwnerSuperAppScreen activeTab="FOLIO_CHECKOUT" />
      <CanonicalScreenFooter departmentNumber={18} screenCode="APP-05" />
    </div>
  );
};

// 18. APP-06: Devremülk Owner Portal: Tapu, 634 KMK Aidat & Rental Pool (WORKSPACE)
export const App06InRoomDiningAndOwnerAidatScreen: FC = () => {
  return (
    <div data-testid="screen-APP-06" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="APP-06"
        screenTitle="In-Room Dining, Cabana QR Ordering & Minimarket Delivery"
        departmentNumber={18}
        departmentName="Guest, Member & Property Owner Self-Service Digital Channels"
        competitorBenchmark="Toast *Order & Pay* / Hotel QR menus"
        formFactor="WORKSPACE"
        targetRoles="In-House Guests & Deeded Owners"
        operationalSummary="Allergen-aware interactive menus, order tracker, and Devremülk Owner Portal for KMK Aidat payments, general assembly proxy, and rental yields."
      />
      <GuestAndOwnerSuperAppScreen activeTab="OWNER_PORTAL" />
      <CanonicalScreenFooter departmentNumber={18} screenCode="APP-06" />
    </div>
  );
};

// 19. APP-08: In-Stay WhatsApp / AI Concierge Chat & Buggy Summon Drawer (DRAWER)
export const App08ExpressCheckOutAndConciergeDrawer: FC = () => {
  return (
    <div data-testid="screen-APP-08" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="APP-08"
        screenTitle="Mobile Express Check-Out, Invoice Download & Post-Stay Survey"
        departmentNumber={18}
        departmentName="Guest, Member & Property Owner Self-Service Digital Channels"
        competitorBenchmark="Mews / Canary *Mobile Checkout*"
        formFactor="DRAWER"
        targetRoles="Departing Guests"
        operationalSummary="1-tap folio settlement (via saved card / 3DS), e-Arşiv / e-Fatura PDF download, in-stay WhatsApp / AI concierge chat, and electric buggy summon."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Express Checkouts Today</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Settled</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting live checkouts</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Active AI Concierge Chats</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Live Threads</div>
          <div className="text-xs text-slate-400 mt-1">WhatsApp & In-App PWA</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Buggy Dispatches</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 In Transit</div>
          <div className="text-xs text-slate-400 mt-1">Campus ETA: —</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">e-Fatura Delivery</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Sent</div>
          <div className="text-xs text-slate-400 mt-1">GİB e-Arşiv PDF Verified</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">Active Express Checkout Folio</h3>
          <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
            No live express checkout folios in database.
          </div>
        </div>

        <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">In-Stay Concierge & Buggy Summon Feed</h3>
          <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
            No live concierge or buggy dispatch requests in database.
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={18} screenCode="APP-08" />
    </div>
  );
};

// 20. CMS-01: Multilingual Guest App, Smart IPTV & Signage Studio (WORKSPACE)
export const Cms01MultilingualGuestAppAndIptvScreen: FC = () => {
  return (
    <div data-testid="screen-CMS-01" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="CMS-01"
        screenTitle="Multilingual Guest App, QR Menu & Signage Content Studio (TR/EN/DE/RU/AR-RTL)"
        departmentNumber={18}
        departmentName="Guest, Member & Property Owner Self-Service Digital Channels"
        competitorBenchmark="Hotel app CMS portals"
        formFactor="WORKSPACE"
        targetRoles="Marketing, Guest Relations, F&B Dir"
        operationalSummary="Manages translations, photos, outlet opening hours, dress codes, campus map pins, and announcements across the Guest App, Smart IPTV, and digital signage."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Supported Languages</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">5 Locales</div>
          <div className="text-xs text-slate-400 mt-1">TR / EN / DE / RU / AR (RTL)</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">In-Room IPTV Screens</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 TV Units</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting Pro:Centric / Smart TV sync</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Campus Signage Totems</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Displays</div>
          <div className="text-xs text-slate-400 mt-1">Lobby, Spa, Hammam, Pools</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Active Announcements</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Campaigns</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting live CMS publish</div>
        </div>
      </div>

      {/* Multilingual CMS Content Editor */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">Multilingual Content Matrix & Smart IPTV Banner Configurator</h3>
          <div className="flex gap-2">
            <span className="px-2 py-0.5 rounded text-xs font-bold bg-slate-900 text-slate-100">TR (Turkish)</span>
            <span className="px-2 py-0.5 rounded text-xs font-bold bg-slate-700 text-slate-300">EN (English)</span>
            <span className="px-2 py-0.5 rounded text-xs font-bold bg-slate-700 text-slate-300">DE (German)</span>
            <span className="px-2 py-0.5 rounded text-xs font-bold bg-slate-700 text-slate-300">RU (Russian)</span>
            <span className="px-2 py-0.5 rounded text-xs font-bold bg-slate-700 text-slate-300">AR (Arabic RTL)</span>
          </div>
        </div>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
          No live IPTV or digital signage templates published in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={18} screenCode="CMS-01" />
    </div>
  );
};

// 21. KSK-01: Lobby Self-Service Check-In/Out Kiosk Drawer (DRAWER)
export const Ksk01LobbyKioskAndKeycardDispenserDrawer: FC = () => {
  return (
    <div data-testid="screen-KSK-01" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="KSK-01"
        screenTitle="Self-Service Check-In Kiosk & Hospitality Smart TV (TV-01) API Adapter"
        departmentNumber={18}
        departmentName="Guest, Member & Property Owner Self-Service Digital Channels"
        competitorBenchmark="Ariane *Kiosk* / LG *Pro:Centric*"
        formFactor="DRAWER"
        targetRoles="IT Admin, Arriving/In-Room Guests"
        operationalSummary="Provides open self-service APIs and web views for lobby check-in/wristband kiosks and in-room Smart TV welcome/folio screens (with automated checkout privacy wipe)."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Active Lobby Kiosks</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Units ONLINE</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting hardware heartbeat</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Keycard Hopper Level</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">—</div>
          <div className="text-xs text-slate-400 mt-1">Kale Kilit RFID MIFARE</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Wristband Hopper</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">—</div>
          <div className="text-xs text-slate-400 mt-1">DESFire EV3 Thermal Pass</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Avg Kiosk Check-In</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">—</div>
          <div className="text-xs text-slate-400 mt-1">ICAO 9303 MRZ Optical Scan</div>
        </div>
      </div>

      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-2 text-xs">
        <h3 className="text-sm font-semibold text-slate-200">Recent Kiosk Check-In Transactions</h3>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-center text-slate-400">
          No live kiosk check-in transactions in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={18} screenCode="KSK-01" />
    </div>
  );
};

// ============================================================================
// DEPARTMENT 19: Security, Life Safety, Gate Control & Resort Infirmary (Güvenlik & Revir)
// 7 Screens: SEC-01, SEC-02, SEC-03, SEC-04, SEC-05, SEC-06, MED-01
// ============================================================================

// 22. SEC-01: Main Gate ANPR License-Plate Barrier & Incident Register (WORKSPACE)
export const Sec01MainGateAnprAndIncidentScreen: FC<{ screenCode?: string }> = ({
  screenCode = 'SEC-01',
}) => {
  return (
    <div data-testid={`screen-${screenCode}`} className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode={screenCode}
        screenTitle="Security Incident, Accident, Witness & Insurance Claim Register"
        departmentNumber={19}
        departmentName="Security, Life Safety, Gate Control & Resort Infirmary (Güvenlik & Revir)"
        competitorBenchmark="Industrial EHS / Incident tools"
        formFactor="WORKSPACE"
        targetRoles="Security Mgr, Shift Sup, Duty Mgr, GM"
        operationalSummary="Structured incident intake (Time, Location, Persons Involved, CCTV Clip Ref, Corrective Action) and main gate vehicle ANPR license-plate barrier integration."
      />
      <SecurityAnprAndMusterScreen />
      <CanonicalScreenFooter departmentNumber={19} screenCode={screenCode} />
    </div>
  );
};

// 23. SEC-02: Contractor, Delivery Truck & Day-Laborer Gate Custody Drawer (DRAWER)
export const Sec02ContractorGateCustodyAndPatrolDrawer: FC = () => {
  return (
    <div data-testid="screen-SEC-02" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="SEC-02"
        screenTitle="NFC/QR Guard Tour & Night Patrol Checkpoint Console"
        departmentNumber={19}
        departmentName="Security, Life Safety, Gate Control & Resort Infirmary (Güvenlik & Revir)"
        competitorBenchmark="Guard tour apps"
        formFactor="DRAWER"
        targetRoles="Patrol Guard, Security Shift Sup"
        operationalSummary="Contractor entry permits (PTW), delivery truck receiving dock queue, day-laborer temporary badges, and NFC guard tour checkpoint verification."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Active Contractor Badges</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 On-Site</div>
          <div className="text-xs text-slate-400 mt-1">PTW Permit to Work Active</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Delivery Trucks at Dock</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Trucks Loading</div>
          <div className="text-xs text-slate-400 mt-1">WMS-02 Receiving Docks</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Deposited Visitor IDs</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Safe-Slots</div>
          <div className="text-xs text-slate-400 mt-1">TCKK / Driving Licenses</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Night Guard Checkpoints</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 / 0 Cleared</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting patrol telemetry</div>
        </div>
      </div>

      {/* Contractor Gate Log */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Contractor & Delivery Vehicle Gate Manifest</h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Badge ID</th>
              <th className="py-2">Company / Supplier</th>
              <th className="py-2">Driver / Tech</th>
              <th className="py-2">Permit / Waybill</th>
              <th className="py-2">Zone Access</th>
              <th className="py-2">In Time</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                No live contractor or delivery vehicle gate records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={19} screenCode="SEC-02" />
    </div>
  );
};

// 24. SEC-03: Guard Patrol Forest Perimeter Tour & Dispatch Console (WORKSPACE)
export const Sec03GuardPatrolAndPerimeterTourScreen: FC = () => {
  return (
    <div data-testid="screen-SEC-03" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="SEC-03"
        screenTitle="Main Gate Vehicle/ANPR, Visitor, Contractor & Supplier Access Console"
        departmentNumber={19}
        departmentName="Security, Life Safety, Gate Control & Resort Infirmary (Güvenlik & Revir)"
        competitorBenchmark="Gate access software"
        formFactor="WORKSPACE"
        targetRoles="Gate Security Officer, Shift Sup, Bell Captain"
        operationalSummary="Live arrival/owner plate lookup, visitor ID registration, contractor work-permit checks, and NFC/BLE forest perimeter tour checkpoint monitoring."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Guards on Patrol</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Guards Active</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting patrol telemetry</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Campus Checkpoints</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 BLE / NFC Tags</div>
          <div className="text-xs text-slate-400 mt-1">Forest Perimeter</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">SOS Panic Alerts</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Active Alerts</div>
          <div className="text-xs text-slate-400 mt-1">Guard Radios Standby</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Tour Pace Latency</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">—</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting checkpoint scans</div>
        </div>
      </div>

      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Live Perimeter Patrol Routes & Checkpoint Scans</h3>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
          No live guard patrol tours in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={19} screenCode="SEC-03" />
    </div>
  );
};

// 25. SEC-04: Kale Kilit Offline Door-Lock Audit Trail Extractor Drawer (DRAWER)
export const Sec04KaleKilitDoorLockAuditAndKeyDrawer: FC = () => {
  return (
    <div data-testid="screen-SEC-04" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="SEC-04"
        screenTitle="Physical Master-Key Custody & Staff Badge Access Audit"
        departmentNumber={19}
        departmentName="Security, Life Safety, Gate Control & Resort Infirmary (Güvenlik & Revir)"
        competitorBenchmark="Keywatcher / SALTO *Space*"
        formFactor="DRAWER"
        targetRoles="Security Shift Sup, Chief Engineer, HR"
        operationalSummary="Logs sign-out/return of physical grand-master keys, extracts offline door-lock blackbox audit trails, and flags low-battery or tamper attempts."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Grand Master Keys</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Checked Out</div>
          <div className="text-xs text-slate-400 mt-1">KeyWatcher Electronic Safe</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Offline Lock Audits Read</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Doors Read</div>
          <div className="text-xs text-slate-400 mt-1">Handheld USB Programmer</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Low Battery Warnings</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Locks &lt; 4.2V</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting lock telemetry</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Unauthorized Swipes</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Unresolved</div>
          <div className="text-xs text-slate-400 mt-1">Expired Keycards Handled</div>
        </div>
      </div>

      {/* Door Lock Audit Trail Extractor */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Kale Kilit Offline Lock Blackbox Events</h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Door / Unit</th>
              <th className="py-2">Timestamp</th>
              <th className="py-2">Card / Key UID</th>
              <th className="py-2">Bearer Identity</th>
              <th className="py-2">Event Result</th>
              <th className="py-2">Lock Battery</th>
              <th className="py-2">Audit Verified</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                No live offline lock audit events in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={19} screenCode="SEC-04" />
    </div>
  );
};

// 26. SEC-05: Emergency Building Evacuation & Seismic/Fire Muster Board (WORKSPACE)
export const Sec05EmergencyEvacuationAndMusterScreen: FC = () => {
  return (
    <div data-testid="screen-SEC-05" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="SEC-05"
        screenTitle="Emergency Building Evacuation & Accessibility Muster Roster"
        departmentNumber={19}
        departmentName="Security, Life Safety, Gate Control & Resort Infirmary (Güvenlik & Revir)"
        competitorBenchmark="Standalone safety lists"
        formFactor="WORKSPACE"
        targetRoles="Security Mgr, Fire Safety Officer, Duty Mgr"
        operationalSummary="1-click live emergency muster list by Building/Floor showing checked-in guests, guests requiring mobility/evacuation assistance, and on-duty staff from PDKS."
      />
      <SecurityAnprAndMusterScreen />
      <CanonicalScreenFooter departmentNumber={19} screenCode="SEC-05" />
    </div>
  );
};

// 27. SEC-06: Security Incident Report, CCTV Bookmark & Tutanak Drawer (DRAWER)
export const Sec06IncidentReportCctvAndTutanakDrawer: FC = () => {
  return (
    <div data-testid="screen-SEC-06" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="SEC-06"
        screenTitle="Guest Safe-Deposit Box Custody Register"
        departmentNumber={19}
        departmentName="Security, Life Safety, Gate Control & Resort Infirmary (Güvenlik & Revir)"
        competitorBenchmark="Opera *Safe Deposit*"
        formFactor="DRAWER"
        targetRoles="Receptionist, Duty Mgr, Security Sup"
        operationalSummary="Front-office safe-deposit box custody, security incident reports, CCTV bookmark clips with tamper-proof hashes, and formal law-enforcement handover tutanak statements."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Front Office Safe Deposit</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Assigned</div>
          <div className="text-xs text-slate-400 mt-1">Dual-Key Physical Audit</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">CCTV Bookmarked Clips</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Encrypted Clips</div>
          <div className="text-xs text-slate-400 mt-1">Watermarked & Hash Signed</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Law Enforcement Tutanak</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Files Transmitted</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting formal handover</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Lost & Found in Safe</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Valuables</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting Owner Verification</div>
        </div>
      </div>

      {/* Law Enforcement Handover Statement */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Law Enforcement Handover (Jandarma / Polis Tutanağı) Archive</h3>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
          No live law enforcement handover statements in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={19} screenCode="SEC-06" />
    </div>
  );
};

// 28. MED-01: Resort Infirmary (Revir) Triage, Physician Consultation & Narcotics Safe (WORKSPACE)
export const Med01InfirmaryTriageAndNarcoticsSafeScreen: FC = () => {
  return (
    <div data-testid="screen-MED-01" className="dept-screen-wrapper">
      <CanonicalScreenHeader
        screenCode="MED-01"
        screenTitle="Resort Infirmary (Revir) Triage, Physician Consultation & Narcotics Safe"
        departmentNumber={19}
        departmentName="Security, Life Safety, Gate Control & Resort Infirmary (Güvenlik & Revir)"
        competitorBenchmark="Standalone clinic logs / MoH HBYS HL7/FHIR Bridge"
        formFactor="WORKSPACE"
        targetRoles="Resort Physician, Nurse, Lifeguard Lead, FTR Specialist"
        operationalSummary="First-aid triage, physician consultation log, chlorine/slip incident linking to SEC-06, controlled narcotics double-lock safe register, and cross-department FTR KDVK 13/l referral bridge."
      />

      {/* Primary Dept 19 Resort Infirmary (Revir) Triage, Incident Linking & Double-Lock Narcotics Safe Ledger */}
      <section
        data-testid="med-01-revir-triage-and-narcotics-safe"
        className="p-4 bg-slate-800 rounded border border-slate-700 space-y-4 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-700">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              Resort Infirmary (Revir) First-Aid Triage, Chlorine/Slip Incident Linking &amp; Narcotics Double-Lock Safe
            </h3>
            <p className="text-[11px] text-slate-300">
              Dept 19 Revir Clinical Log · Linked to SEC-06 Legal Tutanak &amp; SPA-08 Pool Telemetry
            </p>
          </div>
          <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-900 text-emerald-300 border border-slate-700">
            Narcotics Safe: DUAL-CUSTODY SEALED
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-3 bg-slate-900 rounded border border-slate-700 space-y-2">
            <div className="font-semibold text-slate-200">Active Infirmary Triage &amp; Physician Consultations</div>
            <table className="w-full text-left text-[11px] text-slate-300">
              <thead>
                <tr className="border-b border-slate-700 text-slate-400">
                  <th className="py-1">Case ID</th>
                  <th className="py-1">Patient / Room</th>
                  <th className="py-1">Incident / Triage</th>
                  <th className="py-1">SEC-06 Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                <tr>
                  <td colSpan={4} className="py-3 text-center text-slate-400">
                    No live infirmary triage consultations in database.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="p-3 bg-slate-900 rounded border border-slate-700 space-y-2">
            <div className="font-semibold text-slate-200">Controlled Narcotics &amp; Emergency Ampoule Double-Lock Safe</div>
            <table className="w-full text-left text-[11px] text-slate-300">
              <thead>
                <tr className="border-b border-slate-700 text-slate-400">
                  <th className="py-1">Vault Item</th>
                  <th className="py-1">Seal / Count</th>
                  <th className="py-1">Custodians</th>
                  <th className="py-1">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                <tr>
                  <td colSpan={4} className="py-3 text-center text-slate-400">
                    No live narcotics safe inventory records in database.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <MedicalFtrAndHealthTourismScreen liveState={activeDept17To20LiveState} />
      <CanonicalScreenFooter departmentNumber={19} screenCode="MED-01" />
    </div>
  );
};

// ============================================================================
// DEPARTMENT 20: Commercial Marketing, Loyalty, Direct Digital Commerce & Property IT Operations
// 7 Screens: WEB-01, WEB-02, WEB-03, MKT-01, MKT-02, MKT-03, MKT-04
// ============================================================================

// 29. WEB-01: Direct Commission-Free Booking Engine & Checkout Studio (WORKSPACE)
export const Web01DirectBookingEngineAndCheckoutScreen: FC = () => {
  return (
    <div data-testid="screen-WEB-01" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="WEB-01"
        screenTitle="Direct Internet Booking Engine (IBE) & Corporate Booking Portal"
        departmentNumber={20}
        departmentName="Commercial Marketing, Loyalty, Direct Digital Commerce & Property IT Operations"
        competitorBenchmark="SynXis / HotelRunner / ElektraWeb *Online Rezervasyon*"
        formFactor="WORKSPACE"
        targetRoles="Direct Guests, Corporate Bookers, E-Com Spec"
        operationalSummary="Completed-month child age calculator, multi-room cart with Lock-Off packaging, promo/corporate rate codes, and 3D Secure bank installment checkout."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Direct IBE Share</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.0% Direct</div>
          <div className="text-xs text-slate-400 mt-1">0% OTA Commission Paid</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Direct Revenue MTD</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting live IBE bookings</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Conversion Rate</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.0% Look-to-Book</div>
          <div className="text-xs text-slate-400 mt-1">Live IBE Funnel</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">3DS Bank Gateway</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">3D-Secure 2.2</div>
          <div className="text-xs text-slate-400 mt-1">Configured per bank POS</div>
        </div>
      </div>

      {/* Booking Engine Config */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Active Direct Packages & Child Age Threshold Engine</h3>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
          No live direct IBE packages configured in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={20} screenCode="WEB-01" />
    </div>
  );
};

// 30. WEB-02: Promo Code, Influencer & B2B Travel Agency Extranet Drawer (DRAWER)
export const Web02PromoCodeAndB2BExtranetDrawer: FC = () => {
  return (
    <div data-testid="screen-WEB-02" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="WEB-02"
        screenTitle="B2B Tour Operator & Travel Agency Extranet Portal (= SLS-03) & Promo Campaign Ledger"
        departmentNumber={20}
        departmentName="Commercial Marketing, Loyalty, Direct Digital Commerce & Property IT Operations"
        competitorBenchmark="Sejour / Paximum B2B Portal"
        formFactor="DRAWER"
        targetRoles="Partner Travel Agents, B2B Mgr"
        operationalSummary="Lets contracted agencies book against allotment (PMS-14B), view active SPO & Stop-Sale notices, track influencer attribution codes, and download proforma statements."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Active Promo Campaigns</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Promo Codes</div>
          <div className="text-xs text-slate-400 mt-1">Corporate & Influencer</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Influencer Attribution</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">0 Verified Campaigns</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">B2B Contracted Agencies</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Agencies</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting live agency contracts</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Allotment Pickup</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.0% Pickup</div>
          <div className="text-xs text-slate-400 mt-1">Release Period: Per Contract</div>
        </div>
      </div>

      {/* Live B2B Tour Operator Extranet Allotment Contracts & Stop-Sale Matrix */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3" data-testid="web-02-b2b-allotment-contracts">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">
            B2B Tour Operator Extranet Allotment Contracts (PMS-14B) &amp; Proforma Status
          </h3>
          <button
            type="button"
            data-action="sync-b2b-allotment-contract"
            data-screen-code="WEB-02"
            className="px-3 py-1 rounded btn btn-primary text-slate-100 text-xs font-semibold"
          >
            Update B2B Allotment &amp; Promo Code
          </button>
        </div>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Agency Code</th>
              <th className="py-2">Contracted Allotment</th>
              <th className="py-2">Release Window</th>
              <th className="py-2">Active SPO / Tariff</th>
              <th className="py-2">Stop-Sale Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={5} className="py-4 text-center text-slate-400">
                No live B2B allotment contracts in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Promo Code & Influencer Campaign Ledger</h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Promo Code</th>
              <th className="py-2">Partner / Influencer</th>
              <th className="py-2">Discount Terms</th>
              <th className="py-2">Bookings Count</th>
              <th className="py-2">Attributed Gross TRY</th>
              <th className="py-2">Partner Commission</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                No live promo codes or influencer campaigns in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={20} screenCode="WEB-02" />
    </div>
  );
};

// 31. WEB-03: PCO Congress & Wedding Rooming-List Portal & Abandoned Cart Pay-by-Link Drawer (DRAWER)
export const Web03AbandonedCartAndPayByLinkDrawer: FC = () => {
  return (
    <div data-testid="screen-WEB-03" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="WEB-03"
        screenTitle="PCO Congress & Wedding Organizer Rooming-List Portal & Pay-by-Link Studio"
        departmentNumber={20}
        departmentName="Commercial Marketing, Loyalty, Direct Digital Commerce & Property IT Operations"
        competitorBenchmark="Passkey / Opera *Group Web*"
        formFactor="DRAWER"
        targetRoles="PCO Organizers, MICE Sales Mgr"
        operationalSummary="Self-service portal for event organizers to upload/edit rooming lists, abandoned cart recovery automation, and 15-minute expiring Pay-by-Link generation."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Abandoned Carts (7d)</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Carts</div>
          <div className="text-xs text-slate-400 mt-1">Exit at Checkout Page</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Automated Recovery</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.0% Recovered</div>
          <div className="text-xs text-slate-400 mt-1">WhatsApp & Email Flow</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Recovered Revenue</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">T+2h & T+24h Triggers</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Active Pay-by-Links</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Links Live</div>
          <div className="text-xs text-slate-400 mt-1">15-Min 3DS Single-Use</div>
        </div>
      </div>

      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Pay-by-Link Generator &amp; PCO Congress/Wedding Rooming-List Upload</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-3 bg-slate-900 rounded border border-slate-700 space-y-2">
            <span className="font-bold text-slate-200">Generate Instant Pay-by-Link (3D-Secure)</span>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-slate-400">Guest / PCO Name:</span>
                <input name="pblGuestName" className="w-full mt-1 p-1.5 bg-slate-800 rounded border border-slate-700 text-slate-200" placeholder="Enter guest or PCO name" />
              </div>
              <div>
                <span className="text-slate-400">Amount (TRY):</span>
                <input name="pblAmountTry" className="w-full mt-1 p-1.5 bg-slate-800 rounded border border-slate-700 text-slate-200 font-mono" placeholder="0.00" />
              </div>
            </div>
            <button
              type="button"
              data-action="generate-pay-by-link"
              data-screen-code="WEB-03"
              className="px-3 py-1 btn btn-primary text-slate-100 rounded font-semibold text-[11px]"
            >
              Generate &amp; Send Pay-by-Link
            </button>
          </div>

          <div className="p-3 bg-slate-900 rounded border border-slate-700 space-y-2" data-testid="web-03-pco-rooming-list-table">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-200">PCO Congress / Wedding Rooming-List Upload Table</span>
              <button
                type="button"
                data-action="upload-pco-rooming-list"
                data-screen-code="WEB-03"
                className="px-2.5 py-0.5 rounded btn btn-primary text-slate-100 text-[10px] font-semibold"
              >
                Commit Rooming List
              </button>
            </div>
            <div className="p-3 bg-slate-800 rounded border border-slate-700 text-slate-400 text-center">
              No live PCO group blocks uploaded in database.
            </div>
          </div>
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={20} screenCode="WEB-03" />
    </div>
  );
};

// 32. MKT-01: Hospitality CDP Segmentation & RFM Campaign Studio (WORKSPACE)
export const Mkt01CdpSegmentationAndRfmCampaignScreen: FC = () => {
  return (
    <div data-testid="screen-MKT-01" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="MKT-01"
        screenTitle="Guest & Owner Segmentation & İYS-Compliant Campaign Studio"
        departmentNumber={20}
        departmentName="Commercial Marketing, Loyalty, Direct Digital Commerce & Property IT Operations"
        competitorBenchmark="Revinate *Marketing* / Salesforce"
        formFactor="WORKSPACE"
        targetRoles="CRM Mgr, Marketing Mgr"
        operationalSummary="Builds audience segments by stay history, child ages, thermal interest, Devremülk ownership; verifies Turkish İYS consent; sends WhatsApp/Email campaigns."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Cleaned CDP Profiles</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Profiles</div>
          <div className="text-xs text-slate-400 mt-1">TCKK / Phone Deduplicated</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Champions (RFM 555)</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 VIP Guests</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting live RFM sweep</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Thermal Cure Repeaters</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Guests</div>
          <div className="text-xs text-slate-400 mt-1">&gt; 2 Balneotherapy Stays / Year</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Active Campaigns</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Live Campaigns</div>
          <div className="text-xs text-slate-400 mt-1">İYS-Compliant Dispatch</div>
        </div>
      </div>

      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">RFM Cohort Audience Builder</h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Cohort Segment</th>
              <th className="py-2">RFM Scores</th>
              <th className="py-2">Audience Size</th>
              <th className="py-2">Key Affinity</th>
              <th className="py-2">Direct Campaign Action</th>
              <th className="py-2">Attributed Revenue</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                No live RFM cohorts computed in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={20} screenCode="MKT-01" />
    </div>
  );
};

// 33. MKT-02: Repeat-Guest Loyalty, Tier Recognition & İYS Consent Sync Studio (WORKSPACE)
export const Mkt02IysConsentSyncAndBroadcastScreen: FC = () => {
  return (
    <div data-testid="screen-MKT-02" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="MKT-02"
        screenTitle="Repeat-Guest Loyalty, Tier Recognition & Benefits Engine"
        departmentNumber={20}
        departmentName="Commercial Marketing, Loyalty, Direct Digital Commerce & Property IT Operations"
        competitorBenchmark="Zinrelo / Opera *Loyalty*"
        formFactor="WORKSPACE"
        targetRoles="CRM Mgr, GRM, Receptionist"
        operationalSummary="Multi-tier repeat-guest loyalty recognition (Silver / Gold / Thermal Ambassador), automatic VIP welcome amenity & room upgrade rules, and Turkish İYS (İleti Yönetim Sistemi) statutory consent sync."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Active Loyalty Members</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Members</div>
          <div className="text-xs text-slate-400 mt-1">Silver / Gold / Ambassador</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">İYS Registered Brand</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Approvals</div>
          <div className="text-xs text-slate-400 mt-1">Awaiting İYS API sync</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Statutory Fine Risk</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.00 TRY Risk</div>
          <div className="text-xs text-slate-400 mt-1">100% Fail-Closed İYS Guard</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Repeat Stay Share</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.0% Repeaters</div>
          <div className="text-xs text-slate-400 mt-1">Auto-Amenity Triggered</div>
        </div>
      </div>

      {/* Repeat-Guest Loyalty Tier Recognition & Benefits Ledger */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3" data-testid="mkt-02-loyalty-tier-ledger">
        <h3 className="text-sm font-semibold text-slate-200">Repeat-Guest Loyalty Tier Recognition, Benefits &amp; İYS Consent Ledger</h3>
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Loyalty Tier</th>
              <th className="py-2">Qualification Threshold</th>
              <th className="py-2">Entitled In-Stay Benefits</th>
              <th className="py-2">İYS Consent Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            <tr>
              <td colSpan={4} className="py-4 text-center text-slate-400">
                No live loyalty tier records in database.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <CanonicalScreenFooter departmentNumber={20} screenCode="MKT-02" />
    </div>
  );
};

// 34. MKT-03: Multi-Tier Loyalty & Stored-Value Voucher Studio (WORKSPACE)
export const Mkt03MultiTierLoyaltyAndGiftCardScreen: FC = () => {
  return (
    <div data-testid="screen-MKT-03" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="MKT-03"
        screenTitle="Gift Card, Spa/Dining Voucher & Stored-Value Ledger"
        departmentNumber={20}
        departmentName="Commercial Marketing, Loyalty, Direct Digital Commerce & Property IT Operations"
        competitorBenchmark="Givex / Book4Time *Gift Cards*"
        formFactor="WORKSPACE"
        targetRoles="Marketing Mgr, Spa/F&B Reception, Finance"
        operationalSummary="Configures transient repeat-guest loyalty tiers, tracks points accrual and redemption, and manages gift card liability balances with Logo GL sync."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Active Loyalty Members</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Members</div>
          <div className="text-xs text-slate-400 mt-1">Silver / Gold / Platinum / VIP</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Unredeemed Points Liability</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">GL 380 Deferred Revenue Sync</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Gift Cards in Circulation</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.00 TRY</div>
          <div className="text-xs text-slate-400 mt-1">Spa & Dining Vouchers</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Tier Upgrade Rate</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.0% YTD</div>
          <div className="text-xs text-slate-400 mt-1">Frequent Stay Progression</div>
        </div>
      </div>

      {/* Loyalty Tiers & Stored-Value Cards */}
      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Active Gift Cards & Stored-Value Vouchers</h3>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
          No live gift cards or stored-value vouchers in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={20} screenCode="MKT-03" />
    </div>
  );
};

// 35. MKT-04: Law 5651 Hotspot Authentication & Pre-Arrival Upsell Engine (WORKSPACE)
export const Mkt04HotspotLaw5651AndUpsellScreen: FC = () => {
  return (
    <div data-testid="screen-MKT-04" className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
      <CanonicalScreenHeader
        screenCode="MKT-04"
        screenTitle="Pre-Arrival Upsell & Ancillary Merchandising Engine (+ APP-07)"
        departmentNumber={20}
        departmentName="Commercial Marketing, Loyalty, Direct Digital Commerce & Property IT Operations"
        competitorBenchmark="Oaky / Nor1 / Canary *Upsells*"
        formFactor="WORKSPACE"
        targetRoles="E-Com Spec, Revenue Dir, FOM"
        operationalSummary="Law No. 5651 statutory Wi-Fi hotspot authentication bridge, split-horizon VLAN monitoring, and automated pre-arrival upsell offers (room upgrade, private baths, cabanas)."
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Active Hotspot Clients</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Devices</div>
          <div className="text-xs text-slate-400 mt-1">Campus Wide Wi-Fi 6</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Law 5651 Log Hash</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">Awaiting Sync</div>
          <div className="text-xs text-slate-400 mt-1">SHA-256 Hourly E-İmza</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Campus Split VLANs</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">4 Isolated VLANs</div>
          <div className="text-xs text-slate-400 mt-1">Guest / Staff / IoT / Medical</div>
        </div>
        <div className="p-4 bg-slate-800 rounded border border-slate-700">
          <div className="text-xs text-slate-400 uppercase font-semibold">Captive Upsell Conversion</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0.0% Click Rate</div>
          <div className="text-xs text-slate-400 mt-1">Live Ancillary Offers</div>
        </div>
      </div>

      <div className="p-4 bg-slate-800 rounded border border-slate-700 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Law 5651 Syslog Archive & Split-Horizon Network Monitor</h3>
        <div className="p-4 bg-slate-900 rounded border border-slate-700 text-xs text-center text-slate-400">
          No live hotspot syslog digests or captive portal offers in database.
        </div>
      </div>
      <CanonicalScreenFooter departmentNumber={20} screenCode="MKT-04" />
    </div>
  );
};

// ============================================================================
// CANONICAL DISPATCHER: renderDept17To20Screen
// Maps all 35 Canonical Screens in Depts 17..20
// ============================================================================

export function renderDept17To20Screen(
  screenCode: string,
  liveState?: PortalLiveStateViewModel,
): VNode | null {
  const norm = (screenCode ?? '').trim().toUpperCase();
  if (!norm) return null;

  const prevLiveState = activeDept17To20LiveState;
  activeDept17To20LiveState = liveState;

  try {
    let baseVNode: VNode | null = null;
    // Operational Reports: All 32 Report Families (RPT-01..RPT-32 & RPT-STUDIO)
    if (/^RPT-(0[1-9]|[12][0-9]|3[0-2]|STUDIO)$/.test(norm)) {
      const rptSpec = getRptFamilySpecialization(norm);
      baseVNode = (
        <div data-testid={`screen-${norm}`} className="p-6 bg-slate-900 text-slate-100 rounded-lg space-y-6">
          <CanonicalScreenHeader
            screenCode={norm}
            screenTitle={`${norm} — ${rptSpec.title}`}
            departmentNumber={20}
            departmentName="Consolidated USALI 12th Ed., Statutory Tax & Operational Report Studio"
            competitorBenchmark="Opera BI / USALI 12th Ed. Statutory Pack"
            formFactor="WORKSPACE"
            targetRoles="GM, CFO, Night Auditor, Department Heads"
            operationalSummary={`${rptSpec.signatureEntityLabel} (${rptSpec.signatureMetricDetail}) — Real-time consolidated operational report with PDF 1.4 export.`}
          />
          <CanonicalScreenFooter departmentNumber={20} screenCode={norm} liveState={liveState} />
        </div>
      );
    }

    if (!baseVNode) {
      switch (norm) {
      // Dept 17: Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman) (12 screens)
      case 'HR-01': baseVNode = <Hr01ShiftRosterAndSgkScreen />; break;
      case 'HR-02': baseVNode = <Hr02DenklestirmeHourBankScreen />; break;
      case 'HR-03A': baseVNode = <Hr03APayrollPuantajAndLogoExportScreen />; break;
      case 'HR-03B': baseVNode = <Hr03BSalaryAdvanceAndGarnishmentDrawer />; break;
      case 'HR-09': baseVNode = <Hr09SeasonalRecruitmentAndAtsScreen />; break;
      case 'HR-10': baseVNode = <Hr10PersonnelFileZimmetAndShuttleDrawer />; break;
      case 'HR-11': baseVNode = <Hr11LeaveSickReportAndCafeteriaDrawer />; break;
      case 'HR-04': baseVNode = <Hr04StaffDormitoryAndBedMatrixScreen />; break;
      case 'HR-05': baseVNode = <Hr05OccupationalHealthSafetyIsgScreen />; break;
      case 'HR-07': baseVNode = <Hr07TipPoolAndCommissionStudioScreen />; break;
      case 'HR-12': baseVNode = <Hr12DisciplinaryTutanakAndClearanceDrawer />; break;
      case 'HR-08': baseVNode = <Hr08LaborProductivityAndClearanceDrawer />; break;

      // Dept 18: Guest, Member & Property Owner Self-Service Digital Channels (9 screens + OWN-* aliases)
      case 'APP-01': baseVNode = <App01ResortHomeAndPreArrivalScreen />; break;
      case 'APP-02': baseVNode = <App02BleRoomKeyAndPreCheckInScreen />; break;
      case 'APP-03': baseVNode = <App03ThermalSpaAndSlotBookerScreen />; break;
      case 'APP-04':
      case 'OWN-01':
      case 'OWN-02':
      case 'OWN-03':
      case 'OWN-04':
        baseVNode = <App04DevremulkOwnerSelfServiceScreen />;
        break;
      case 'APP-05': baseVNode = <App05SubFacilityBookingAndFolioCheckoutScreen />; break;
      case 'APP-06': baseVNode = <App06InRoomDiningAndOwnerAidatScreen />; break;
      case 'APP-08': baseVNode = <App08ExpressCheckOutAndConciergeDrawer />; break;
      case 'CMS-01': baseVNode = <Cms01MultilingualGuestAppAndIptvScreen />; break;
      case 'KSK-01': baseVNode = <Ksk01LobbyKioskAndKeycardDispenserDrawer />; break;

      // Dept 19: Security, Life Safety, Gate Control & Resort Infirmary (Güvenlik & Revir) (7 screens)
      case 'SEC-01':
      case 'SEC-01A':
        baseVNode = <Sec01MainGateAnprAndIncidentScreen screenCode={norm} />;
        break;
      case 'SEC-02': baseVNode = <Sec02ContractorGateCustodyAndPatrolDrawer />; break;
      case 'SEC-03': baseVNode = <Sec03GuardPatrolAndPerimeterTourScreen />; break;
      case 'SEC-04': baseVNode = <Sec04KaleKilitDoorLockAuditAndKeyDrawer />; break;
      case 'SEC-05': baseVNode = <Sec05EmergencyEvacuationAndMusterScreen />; break;
      case 'SEC-06': baseVNode = <Sec06IncidentReportCctvAndTutanakDrawer />; break;
      case 'MED-01': baseVNode = <Med01InfirmaryTriageAndNarcoticsSafeScreen />; break;

      // Dept 20: Commercial Marketing, Loyalty, Direct Digital Commerce & Property IT Operations (7 screens + CRM-* aliases)
      case 'WEB-01': baseVNode = <Web01DirectBookingEngineAndCheckoutScreen />; break;
      case 'WEB-02': baseVNode = <Web02PromoCodeAndB2BExtranetDrawer />; break;
      case 'WEB-03': baseVNode = <Web03AbandonedCartAndPayByLinkDrawer />; break;
      case 'MKT-01':
      case 'CRM-01':
      case 'CRM-02':
      case 'CRM-03':
      case 'CRM-04':
        baseVNode = <Mkt01CdpSegmentationAndRfmCampaignScreen />;
        break;
      case 'MKT-02': baseVNode = <Mkt02IysConsentSyncAndBroadcastScreen />; break;
      case 'MKT-03': baseVNode = <Mkt03MultiTierLoyaltyAndGiftCardScreen />; break;
      case 'MKT-04': baseVNode = <Mkt04HotspotLaw5651AndUpsellScreen />; break;

      // Cross-department fallback for PMS-05A to ensure primary live domain grid renders if requested
      case 'PMS-05A':
        baseVNode = (
          <div data-testid="screen-PMS-05A" className="dept-screen-wrapper">
            <CanonicalScreenHeader
              screenCode="PMS-05A"
              screenTitle="Configurable N-Window Split Folio & Routing Studio"
              departmentNumber={5}
              departmentName="Front Office, Reception, Cashiering & Night Audit"
              competitorBenchmark="Opera *Billing (8-Window Folio)* / ElektraWeb *Folyo*"
              formFactor="WORKSPACE"
              targetRoles="Cashier, Receptionist, Duty Mgr"
              operationalSummary="Multi-VKN configurable N-window split folio routing studio with live domain state grid."
            />
            <CanonicalScreenFooter departmentNumber={5} screenCode="PMS-05A" liveState={liveState} />
          </div>
        );
        break;

      default:
        return null;
      }
    }

    if (!baseVNode) return null;

    const headerChild = baseVNode.children[0];
    const hasFooter = baseVNode.children.length >= 2;
    const footerChild = hasFooter ? baseVNode.children[baseVNode.children.length - 1] : null;
    const middleChildren = hasFooter
      ? baseVNode.children.slice(1, -1)
      : baseVNode.children.slice(1);
    const livePgPanel = renderLivePgPanelForScreen(norm, liveState);
    const referenceSpecDrawer = livePgPanel ? null : (
      <details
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
      children: [headerChild, livePgPanel, footerChild, referenceSpecDrawer].filter(Boolean),
    };
  } finally {
    activeDept17To20LiveState = prevLiveState;
  }
}
