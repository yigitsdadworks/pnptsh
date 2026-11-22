import { describe, it, expect } from 'vitest';
import {
  h,
  Fragment,
  type VNode,
  type FC,
  renderToHtml,
  queryByTestId,
} from '@panoptesh/ui';
import {
  renderDept01To04Screen,
  Exec01AMorningFlashScreen,
  Exec01BCommandWallScreen,
  Exec02BiStudioScreen,
  Exec03MakerCheckerScreen,
  Exec04ATenantSeatScreen,
  Exec04BSubFacilityStudioScreen,
  Exec04CPolicyRegistryScreen,
  Exec05AuditTrailScreen,
  Exec06AIntegrationHubScreen,
  Exec06BPeripheralMonitorDrawer,
  Exec07RbacDesignerScreen,
  Exec08ReportCenterScreen,
  Exec09DocTemplateStudioScreen,
  Exec10CutoverStudioScreen,
  Exec11KvkkPrivacyConsoleScreen,
  Exec12ChainTemplateStudioScreen,
  Exec13AlertRoutingDrawer,
  Exec14MasterCodeStudioScreen,
  Ops00ShiftLogbookScreen,
  Pms01CfgTopologyBuilderScreen,
  Pms12RateMatrixScreen,
  Pms12RteRatePlanDrawer,
  Pms12PolPolicyStudioDrawer,
  Pms12CalCalendarDrawer,
  Pms12FcDemandForecastScreen,
  Pms12GrpDisplacementDrawer,
  Pms12PkgPackageStudioScreen,
  Pms12AgeChildAgeDrawer,
  Pms11ChannelManagerScreen,
  Pms02UnifiedQuoteScreen,
  Pms15CallCenterConsoleScreen,
  Pms14InbVoucherQueueScreen,
  Pms02ResMasterWorkspaceScreen,
  Pms02DepDepositLedgerDrawer,
  Pms02WlWaitlistDrawer,
  Sls01B2bCrmPipelineScreen,
  Pms14AContractTariffScreen,
  Pms14BAllotmentMonitorDrawer,
  Pms14CEbAdvanceDrawer,
  Pms14SpoAuditWorkbenchDrawer,
  Pms14CorpNegotiatedDrawer,
  Pms08GroupBlockMasterScreen,
  Pms13AFunctionSpaceDiaryScreen,
  Pms13BBanquetOrderScreen,
  Sls02BanquetOpsDrawer,
} from '../screens/Depts01To04CompleteScreens.js';

// Ensure JSX Fragment and types are actively utilized
void Fragment;
export type TestNode = VNode;
export type TestComponent = FC;

describe('Depts 01 to 04 Complete Screen Suite (45 Canonical Screens)', () => {
  const DEPT_01_SCREEN_CODES = [
    'EXEC-01A',
    'EXEC-01B',
    'EXEC-02',
    'EXEC-03',
    'EXEC-04A',
    'EXEC-04B',
    'EXEC-04C',
    'EXEC-05',
    'EXEC-06A',
    'EXEC-06B',
    'EXEC-07',
    'EXEC-08',
    'EXEC-09',
    'EXEC-10',
    'EXEC-11',
    'EXEC-12',
    'EXEC-13',
    'EXEC-14',
    'OPS-00',
  ] as const;

  const DEPT_02_SCREEN_CODES = [
    'PMS-01-CFG',
    'PMS-12',
    'PMS-12-RTE',
    'PMS-12-POL',
    'PMS-12-CAL',
    'PMS-12-FC',
    'PMS-12-GRP',
    'PMS-12-PKG',
    'PMS-12-AGE',
    'PMS-11',
  ] as const;

  const DEPT_03_SCREEN_CODES = [
    'PMS-02',
    'PMS-15',
    'PMS-14-INB',
    'PMS-02-RES',
    'PMS-02-DEP',
    'PMS-02-WL',
  ] as const;

  const DEPT_04_SCREEN_CODES = [
    'SLS-01',
    'PMS-14A',
    'PMS-14B',
    'PMS-14C',
    'PMS-14-SPO',
    'PMS-14-CORP',
    'PMS-08',
    'PMS-13A',
    'PMS-13B',
    'SLS-02',
  ] as const;

  const ALL_45_CODES = [
    ...DEPT_01_SCREEN_CODES,
    ...DEPT_02_SCREEN_CODES,
    ...DEPT_03_SCREEN_CODES,
    ...DEPT_04_SCREEN_CODES,
  ] as const;

  it('contains exactly 45 canonical screen codes across Depts 01 to 04', () => {
    expect(DEPT_01_SCREEN_CODES.length).toBe(19);
    expect(DEPT_02_SCREEN_CODES.length).toBe(10);
    expect(DEPT_03_SCREEN_CODES.length).toBe(6);
    expect(DEPT_04_SCREEN_CODES.length).toBe(10);
    expect(ALL_45_CODES.length).toBe(45);
    const unique = new Set(ALL_45_CODES);
    expect(unique.size).toBe(45);
  });

  describe('Dispatcher: renderDept01To04Screen', () => {
    it('returns null for unregistered or empty codes', () => {
      expect(renderDept01To04Screen('')).toBeNull();
      expect(renderDept01To04Screen('UNKNOWN-CODE')).toBeNull();
      expect(renderDept01To04Screen('MED-01')).toBeNull(); // Dept 05
      expect(renderDept01To04Screen('FIN-01')).toBeNull(); // Dept 06
    });

    it('renders a dedicated non-null VNode containing data-testid="screen-${code}" for EVERY single one of the 45 codes', () => {
      for (const code of ALL_45_CODES) {
        const vnode = renderDept01To04Screen(code);
        expect(vnode, `Expected non-null VNode for screen code ${code}`).not.toBeNull();

        // Check data-testid attribute in rendered HTML
        const html = renderToHtml(vnode!);
        const expectedTestId = `data-testid="screen-${code}"`;
        expect(
          html.includes(expectedTestId),
          `Expected rendered HTML for ${code} to contain ${expectedTestId}. Rendered:\n${html.slice(0, 300)}...`,
        ).toBe(true);

        // Also verify using queryByTestId
        const found = queryByTestId(vnode!, `screen-${code}`);
        expect(found, `queryByTestId failed to find screen-${code}`).toBeDefined();
      }
    });

    it('renders valid semantic HTML for all 45 screens via renderToHtml', () => {
      for (const code of ALL_45_CODES) {
        const vnode = renderDept01To04Screen(code);
        const html = renderToHtml(vnode!);
        expect(html.length).toBeGreaterThan(100);
        expect(html).toContain('screen-header');
        expect(html).toContain(code);
      }
    });
  });

  describe('Department 01 (19 Screens: EXEC-01A..14, OPS-00)', () => {
    it('renders EXEC-01A Morning Flash with Actual vs Budget vs STLY and KPI metrics', () => {
      const emptyHtml = renderToHtml(<Exec01AMorningFlashScreen />);
      expect(emptyHtml).toContain('0.0%');
      expect(emptyHtml).not.toContain('84.2%');
      expect(emptyHtml).not.toContain('249,800,000.00');

      const vnode = (
        <Exec01AMorningFlashScreen
          liveState={{
            occupancyPct: '84.2%',
            adrTry: '4850.00 TRY',
            revParTry: '4083.70 TRY',
            tRevParTry: '7420.00 TRY',
            gopParTry: '3580.00 TRY',
          }}
        />
      );
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-EXEC-01A"');
      expect(html).toContain('Occupancy');
      expect(html).toContain('84.2%');
      expect(html).toContain('ADR');
      expect(html).toContain('4850.00 TRY');
      expect(html).toContain('RevPAR');
      expect(html).toContain('TRevPAR');
      expect(html).toContain('GOPPAR');
      expect(html).toContain('WhatsApp Broadcast');
    });

    it('renders EXEC-01B Command Wall delegating to GodViewCommandWallScreen', () => {
      const vnode = <Exec01BCommandWallScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-EXEC-01B"');
      expect(html).toContain('data-testid="exec-01b-god-view"');
      expect(html).toContain('Custom NOC dashboards');
    });

    it('renders EXEC-02 USALI BI Studio delegating to BiStudioAndCopilotScreen', () => {
      const vnode = <Exec02BiStudioScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-EXEC-02"');
      expect(html).toContain('data-testid="bi-studio-and-copilot"');
      expect(html).toContain('PowerBI / Duetto Analytics');
    });

    it('renders EXEC-03 Maker-Checker Governance with Before vs After diffs and 2FA controls', () => {
      const vnode = <Exec03MakerCheckerScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-EXEC-03"');
      expect(html).toContain('2FA Approve');
      expect(html).toContain('Maker-Checker Governance');
      expect(html).toContain('Precondition State SHA-256');
    });

    it('renders EXEC-04A Tenant Seat & Shift-Terminal Console with fast-switch latency', () => {
      const vnode = <Exec04ATenantSeatScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-EXEC-04A"');
      expect(html).toContain('Named User Seats');
      expect(html).toContain('Shared Shift Terminals');
      expect(html).toContain('&lt;200ms SLA');
    });

    it('renders EXEC-04B Composable Sub-Facility Studio with 6-step wizard', () => {
      const vnode = <Exec04BSubFacilityStudioScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-EXEC-04B"');
      expect(html).toContain('1. Profit Center');
      expect(html).toContain('2. Bookable Resource');
      expect(html).toContain('3. POS Catalog');
      expect(html).toContain('4. Access Policy');
      expect(html).toContain('5. Task Workflow');
      expect(html).toContain('6. Telemetry');
    });

    it('renders EXEC-04C Admin Policy Toggles delegating to TwoTierPolicyGovernanceScreen', () => {
      const vnode = <Exec04CPolicyRegistryScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-EXEC-04C"');
      expect(html).toContain('data-testid="exec-04c-policy-toggles"');
      expect(html).toContain('ElektraWeb *Sistem Parametreleri*');
    });

    it('renders EXEC-05 Immutable Audit Trail with 16-shard Merkle chain inspector', () => {
      const vnode = <Exec05AuditTrailScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-EXEC-05"');
      expect(html).toContain('16-Shard Merkle Chain');
      expect(html).toContain('Verify Cryptographic Proof');
    });

    it('renders EXEC-06A Integration Hub with Logo/Mikro, GİB ETTN lock, and Dual KBS', () => {
      const vnode = <Exec06AIntegrationHubScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-EXEC-06A"');
      expect(html).toContain('Logo / Mikro ERP');
      expect(html).toContain('GİB e-Fatura ETTN Lock');
      expect(html).toContain('Dual KBS (Police/Jandarma)');
    });

    it('renders EXEC-06B Peripheral Monitor Drawer with station-usb-bridge wss', () => {
      const vnode = <Exec06BPeripheralMonitorDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-EXEC-06B"');
      expect(html).toContain('wss://127.0.0.1:9443');
      expect(html).toContain('GMP-3 ÖKC Cash Register');
      expect(html).toContain('Kale Kilit RFID');
      expect(html).toContain('MRZ / TCKK Optical');
    });

    it('renders EXEC-07 RBAC Designer with 157-role matrix and YMM Auditor Pass', () => {
      const vnode = <Exec07RbacDesignerScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-EXEC-07"');
      expect(html).toContain('157-Role Bitmask Matrix');
      expect(html).toContain('Time-Boxed YMM Auditor Pass');
      expect(html).toContain('TR********01');
    });

    it('renders EXEC-08 Operational Report Center delegating to ReportCatalogueStudioScreen', () => {
      const vnode = <Exec08ReportCenterScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-EXEC-08"');
      expect(html).toContain('data-testid="step6-report-studio"');
      expect(html).toContain('Opera *Reports* / ElektraWeb *Raporlar*');
    });

    it('renders EXEC-09 Multi-Language Template Studio with AR-RTL support', () => {
      const vnode = <Exec09DocTemplateStudioScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-EXEC-09"');
      expect(html).toContain('Arabic RTL (AR-RTL)');
      expect(html).toContain('Konaklama Belgesi');
    });

    it('renders EXEC-10 Legacy Data Import delegating to ElektraCutoverCommandScreen', () => {
      const vnode = <Exec10CutoverStudioScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-EXEC-10"');
      expect(html).toContain('data-testid="exec-06b-elektra-cutover"');
      expect(html).toContain('Vendor migration tools');
    });

    it('renders EXEC-11 KVKK/GDPR Privacy Console with VERBİS, İYS, and crypto-shredding', () => {
      const vnode = <Exec11KvkkPrivacyConsoleScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-EXEC-11"');
      expect(html).toContain('VERBİS Data Registry');
      expect(html).toContain('İYS Commercial Consents');
      expect(html).toContain('Statutory Crypto-Shredding');
    });

    it('renders EXEC-12 Multi-Property Chain Template Studio', () => {
      const vnode = <Exec12ChainTemplateStudioScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-EXEC-12"');
      expect(html).toContain('HQ Group Master Template');
      expect(html).toContain('Panoptesh Bodrum');
      expect(html).toContain('Panoptesh Bursa');
    });

    it('renders EXEC-13 Alert Routing & Night Delegation Matrix Drawer', () => {
      const vnode = <Exec13AlertRoutingDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-EXEC-13"');
      expect(html).toContain('Duty Manager (23:00 - 07:00 TRT)');
      expect(html).toContain('P1 HVAC / Thermal Water Stoppage');
    });

    it('renders EXEC-14 Master Code & Reason-Code Tables Studio', () => {
      const vnode = <Exec14MasterCodeStudioScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-EXEC-14"');
      expect(html).toContain('VOID-CASHIER-ERR');
      expect(html).toContain('REB-GUEST-COMP');
      expect(html).toContain('OOO-HVAC-REPAIR');
    });

    it('renders OPS-00 Cross-Department Shift Logbook (Nöbet Defteri)', () => {
      const vnode = <Ops00ShiftLogbookScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-OPS-00"');
      expect(html).toContain('Nöbet Defteri');
      expect(html).toContain('Acknowledge Shift Handover');
    });
  });

  describe('Department 02 (10 Screens: PMS-01-CFG, PMS-12..12-AGE, PMS-11)', () => {
    it('renders PMS-01-CFG Topology Builder with DAG Lock-Off and HK credits', () => {
      const vnode = <Pms01CfgTopologyBuilderScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-01-CFG"');
      expect(html).toContain('Parent Unit: 101 Master Suite');
      expect(html).toContain('HK Credits: 45 / 50 min');
      expect(html).toContain('Demirbaş: Smart TV');
    });

    it('renders PMS-12 365-Day Rate Matrix with Hurdles, CTA/CTD, and Lock-Off availability', () => {
      const vnode = <Pms12RateMatrixScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-12"');
      expect(html).toContain('3200.00 TRY');
      expect(html).toContain('CTA ACTIVE');
      expect(html).toContain('Lock-Off Avail');
    });

    it('renders PMS-12-RTE Rate Plan Configurator Drawer with Günübirlik Day-Use', () => {
      const vnode = <Pms12RteRatePlanDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-12-RTE"');
      expect(html).toContain('BAR-FLEX');
      expect(html).toContain('DAY-USE (Günübirlik 09:00-18:00)');
    });

    it('renders PMS-12-POL Cancellation & Deposit Policy Studio Drawer', () => {
      const vnode = <Pms12PolPolicyStudioDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-12-POL"');
      expect(html).toContain('30% at booking, 70% before arrival');
      expect(html).toContain('100% Full Refund');
    });

    it('renders PMS-12-CAL Demand Event Calendar Drawer with Bayram and Holiday surges', () => {
      const vnode = <Pms12CalCalendarDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-12-CAL"');
      expect(html).toContain('Ramazan Bayramı');
      expect(html).toContain('Kurban Bayramı');
      expect(html).toContain('+35% Demand Surge');
    });

    it('renders PMS-12-FC Demand Forecast & STLY Segment Analyzer', () => {
      const vnode = <Pms12FcDemandForecastScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-12-FC"');
      expect(html).toContain('30-Day Pickup');
      expect(html).toContain('114.8%');
      expect(html).toContain('5250.00 TRY');
    });

    it('renders PMS-12-GRP Group Displacement Evaluator Drawer with Net Incremental GOP', () => {
      const vnode = <Pms12GrpDisplacementDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-12-GRP"');
      expect(html).toContain('912000.00 TRY');
      expect(html).toContain('1160500.00 TRY');
      expect(html).toContain('+248500.00 TRY');
    });

    it('renders PMS-12-PKG Package Studio with 8-Step Turkish Tax Waterfall', () => {
      const vnode = <Pms12PkgPackageStudioScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-12-PKG"');
      expect(html).toContain('8-Step Turkish Tax Waterfall');
      expect(html).toContain('Konaklama Vergisi');
      expect(html).toContain('KDVK 13/l');
    });

    it('renders PMS-12-AGE Child Age-Bucket Pricing Matrix Drawer (0..215m)', () => {
      const vnode = <Pms12AgeChildAgeDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-12-AGE"');
      expect(html).toContain('0 .. 23 months');
      expect(html).toContain('24 .. 71 months');
      expect(html).toContain('72 .. 143 months');
      expect(html).toContain('144 .. 215 months');
      expect(html).toContain('216+ months');
    });

    it('renders PMS-11 Native Channel Manager delegating to ChannelAndRmsScreen', () => {
      const vnode = <Pms11ChannelManagerScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-11"');
      expect(html).toContain('data-testid="rms-01-channel-grid"');
      expect(html).toContain('SiteMinder / HotelRunner / ElektraWeb *Kanal Yöneticisi*');
    });
  });

  describe('Department 03 (6 Screens: PMS-02, PMS-15, PMS-14-INB, PMS-02-RES, PMS-02-DEP, PMS-02-WL)', () => {
    it('renders PMS-02 Multi-Property Fast-Quote Workbench', () => {
      const vnode = <Pms02UnifiedQuoteScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-02"');
      expect(html).toContain('Panoptesh Bodrum');
      expect(html).toContain('Search Live Inventory');
      expect(html).toContain('18400.00 TRY');
    });

    it('renders PMS-15 CRO Console with CTI Screen-Pop and Pay-by-Link 3D-Secure', () => {
      const vnode = <Pms15CallCenterConsoleScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-15"');
      expect(html).toContain('INCOMING CTI CALL');
      expect(html).toContain('3D-Secure Pay-by-Link Generator');
      expect(html).toContain('8500.00 TRY');
    });

    it('renders PMS-14-INB Tour Operator Voucher Staging Queue with Fiyat Kontrol', () => {
      const vnode = <Pms14InbVoucherQueueScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-14-INB"');
      expect(html).toContain('Fiyat Kontrol');
      expect(html).toContain('MATCH_EXACT');
      expect(html).toContain('RATE_MISMATCH');
    });

    it('renders PMS-02-RES Master Reservation Workspace with Split-Stay and Concept Upgrade', () => {
      const vnode = <Pms02ResMasterWorkspaceScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-02-RES"');
      expect(html).toContain('Split-Stay Timeline');
      expect(html).toContain('Mid-Stay Concept Upgrade');
      expect(html).toContain('Ultra All-Inclusive');
    });

    it('renders PMS-02-DEP Advance Deposit Due-Date Ledger Drawer', () => {
      const vnode = <Pms02DepDepositLedgerDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-02-DEP"');
      expect(html).toContain('Advance Deposit Due-Date Queue');
      expect(html).toContain('5000.00 TRY');
    });

    it('renders PMS-02-WL Waitlist Priority Queue Drawer', () => {
      const vnode = <Pms02WlWaitlistDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-02-WL"');
      expect(html).toContain('Waitlist Ranked Priority');
      expect(html).toContain('Auto-Match Available Room');
    });
  });

  describe('Department 04 (10 Screens: SLS-01, PMS-14A..14-CORP, PMS-08, PMS-13A..B, SLS-02)', () => {
    it('renders SLS-01 B2B CRM Pipeline with VKN and credit limits', () => {
      const vnode = <Sls01B2bCrmPipelineScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-SLS-01"');
      expect(html).toContain('Koç Holding A.Ş.');
      expect(html).toContain('5720019284');
      expect(html).toContain('500000.00 TRY');
    });

    it('renders PMS-14A B2B Tour Operator Contract & Tariff Studio with EB and 20+1', () => {
      const vnode = <Pms14AContractTariffScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-14A"');
      expect(html).toContain('EB Phase 1');
      expect(html).toContain('20+1 Free-Pax');
    });

    it('renders PMS-14B Allotment Utilization & Stop-Sale Matrix Drawer', () => {
      const vnode = <Pms14BAllotmentMonitorDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-14B"');
      expect(html).toContain('Coral Travel');
      expect(html).toContain('T-14 Days');
      expect(html).toContain('Stop-Sale');
    });

    it('renders PMS-14C Early Booking Advance Cash Burn-Down Ledger Drawer', () => {
      const vnode = <Pms14CEbAdvanceDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-14C"');
      expect(html).toContain('2000000.00 TRY');
      expect(html).toContain('1450000.00 TRY');
      expect(html).toContain('550000.00 TRY');
    });

    it('renders PMS-14-SPO Tour Operator Proforma & Invoice Audit Workbench Drawer', () => {
      const vnode = <Pms14SpoAuditWorkbenchDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-14-SPO"');
      expect(html).toContain('Proforma vs Contract Line Diff');
      expect(html).toContain('PASSED AUDIT');
      expect(html).toContain('24500.00 TRY');
    });

    it('renders PMS-14-CORP Corporate Negotiated Rates & LRA Drawer', () => {
      const vnode = <Pms14CorpNegotiatedDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-14-CORP"');
      expect(html).toContain('Turkish Airlines');
      expect(html).toContain('3500.00 TRY');
      expect(html).toContain('LRA GUARANTEED');
    });

    it('renders PMS-08 Group Block, Rooming List & Master Folio Workbench', () => {
      const vnode = <Pms08GroupBlockMasterScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-08"');
      expect(html).toContain('Cardiology Summit');
      expect(html).toContain('120 Rooms x 4 Nights');
      expect(html).toContain('Wash-Factor Slippage');
    });

    it('renders PMS-13A MICE Function Space Diary & Ballroom Partition Scheduler', () => {
      const vnode = <Pms13AFunctionSpaceDiaryScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-13A"');
      expect(html).toContain('Grand Ballroom (Combined A + B + C)');
      expect(html).toContain('Ephesus Boardroom Suite');
    });

    it('renders PMS-13B Banquet Event Order Studio delegating to BanquetAndMiceScreen', () => {
      const vnode = <Pms13BBanquetOrderScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-13B"');
      expect(html).toContain('data-testid="mice-01-beo-studio"');
      expect(html).toContain('Delphi *BEO* / ElektraWeb *Banket*');
    });

    it('renders SLS-02 Banquet Floor Operations, Casual Staffing & Banquet Check Drawer', () => {
      const vnode = <Sls02BanquetOpsDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-SLS-02"');
      expect(html).toContain('Guaranteed Covers: 450');
      expect(html).toContain('Actual Covers Served: 462');
      expect(html).toContain('SIGNED BY DR. ÖZTÜRK');
    });
  });

  describe('Wave 23: Competitor-Grade Interactive Workstation Controls (All 45 Screens)', () => {
    for (const code of ALL_45_CODES) {
      it(`renders interactive RPC form, controls, action button, and contextual drawer launch links for screen ${code}`, () => {
        const vnode = renderDept01To04Screen(code);
        expect(vnode, `VNode must not be null for ${code}`).not.toBeNull();
        const html = renderToHtml(vnode!);

        // 1. data-rpc-form="true" and data-testid="interactive-form-${code}"
        expect(html).toContain('data-rpc-form="true"');
        expect(html).toContain(`data-testid="interactive-form-${code}"`);

        // 2. <input and <select form controls
        expect(html).toContain('<input');
        expect(html).toContain('<select');

        // 3. data-rpc-action="true" and data-testid="submit-action-${code}"
        expect(html).toContain('data-rpc-action="true"');
        expect(html).toContain(`data-testid="submit-action-${code}"`);

        // 4. Contextual slide-over drawer launch links (?screen=...&drawer=...)
        expect(html).toContain(`?screen=${code}`);
        expect(html).toContain('drawer=');
      });
    }

    it('validates dedicated interactive operational panels in all 7 flagship screens', () => {
      // 1. Exec01AMorningFlashScreen
      const flashHtml = renderToHtml(<Exec01AMorningFlashScreen />);
      expect(flashHtml).toContain('Interactive Manager Flash Scenario Modeler');
      expect(flashHtml).toContain('USALI Flow-Through &amp; Margins');

      // 2. Exec03MakerCheckerScreen
      const mcHtml = renderToHtml(<Exec03MakerCheckerScreen />);
      expect(mcHtml).toContain('Dual-Control Maker-Checker Cryptographic Auditor');
      expect(mcHtml).toContain('Segregation of Duties (SoD) Assertion');

      // 3. Pms01CfgTopologyBuilderScreen
      const topoHtml = renderToHtml(<Pms01CfgTopologyBuilderScreen />);
      expect(topoHtml).toContain('Interactive Lock-Off DAG Node Studio');
      expect(topoHtml).toContain('Inventory Mutex Locking Rules');

      // 4. Pms12RateMatrixScreen
      const rateHtml = renderToHtml(<Pms12RateMatrixScreen />);
      expect(rateHtml).toContain('Interactive 365-Day RMS Pricing, Hurdle &amp; Restriction Grid Controller');
      expect(rateHtml).toContain('Multi-Channel Rate Parity Guardian');

      // 5. Pms02UnifiedQuoteScreen
      const quoteHtml = renderToHtml(<Pms02UnifiedQuoteScreen />);
      expect(quoteHtml).toContain('Multi-Property Fast-Quote &amp; Completed-Month Child Age Calculator');
      expect(quoteHtml).toContain('Zero Gaps / Zero Overlaps (0..215m)');

      // 6. Sls01B2bCrmPipelineScreen
      const b2bHtml = renderToHtml(<Sls01B2bCrmPipelineScreen />);
      expect(b2bHtml).toContain('Interactive B2B Corporate CRM &amp; Allotment Materialization Workstation');
      expect(b2bHtml).toContain('Season Allotment Burn-Down');

      // 7. Pms13BBanquetOrderScreen
      const beoHtml = renderToHtml(<Pms13BBanquetOrderScreen />);
      expect(beoHtml).toContain('Interactive BEO Floor Operations, Kitchen Redline Broadcast &amp; Split-Folio Panel');
      expect(beoHtml).toContain('Service Timeline &amp; Courses');
    });
  });

  describe('Wave 58: Live State-Driven Operational Workspaces for Depts 01–04 (EXEC, RMS, CRS, B2B/MICE)', () => {
    const sampleLiveState = {
      revision: 88,
      businessDate: '2026-11-16',
      reservations: {
        'RES-W58-LIVE-901': {
          reservationId: 'RES-W58-LIVE-901',
          pnr: 'PNR-W58-901',
          guestName: 'Prof. Dr. Leyla Şahin',
          checkInDate: '2026-11-16',
          checkOutDate: '2026-11-21',
          assignedUnitId: '402',
          roomCategory: 'SUITE_2BR_LOCKOFF',
          status: 'CHECKED_IN_LIVE',
          agencyCode: 'Jolly',
          childCompletedMonths: '60m (Free Toddler), 108m (50% Junior)',
          contractBaseRateTry: '15,000.00 TRY',
          chainedNetRateTry: '10,327.50 TRY (EB1 × EB2 × SPO)',
          proformaVarianceTry: '0.00 TRY — RECONCILED_ZERO_VARIANCE',
        },
      },
      rooms: {
        '402': {
          unitCode: '402',
          unitType: 'Lock-Off Grand Suite 2+1',
          foStatus: 'OCCUPIED_STAYOVER',
          hkCondition: 'INSPECTED',
          barRateTry: '7,900.00 TRY',
          hurdleRateTry: '7,250.00 TRY',
          restriction: 'CTA_ACTIVE',
        },
      },
      folios: {
        'FOLIO-W58-777': {
          folioId: 'FOLIO-W58-777',
          holderName: 'Prof. Dr. Leyla Şahin Master Folio',
          balanceFormatted: '28,450.00 TRY',
          status: 'OPEN_AUDITED',
        },
      },
      outboxQueue: [
        {
          eventId: 'OUTBOX-W58-MC-55',
          eventType: 'MAKER_CHECKER_RATE_OVERRIDE',
          channel: 'EXEC_GOVERNANCE_QUEUE',
          status: 'PENDING_2FA_APPROVAL',
          summary: 'SHA-256 Precondition Verified for Suite 402',
        },
      ],
    };

    it('dynamically renders live governance records in dept01-live-governance-grid for EXEC-01A', () => {
      const vnode = renderDept01To04Screen('EXEC-01A', sampleLiveState);
      expect(vnode).not.toBeNull();
      const grid = queryByTestId(vnode!, 'dept01-live-governance-grid');
      expect(grid).toBeDefined();

      const gridHtml = renderToHtml(grid!);
      expect(gridHtml).toContain('Revision #88');
      expect(gridHtml).toContain('2026-11-16');
      expect(gridHtml).toContain('OUTBOX-W58-MC-55');
      expect(gridHtml).toContain('FOLIO-W58-777');
      expect(gridHtml).toContain('28,450.00 TRY');
      expect(gridHtml).toContain('RES-W58-LIVE-901');
      expect(gridHtml).toContain('Prof. Dr. Leyla Şahin');
      expect(gridHtml).toContain('data-action="maker-checker-approve"');
      expect(gridHtml).toContain('data-action="download-pdf-invoice"');
      expect(gridHtml).toContain('/documents/pdf-download?type=NIGHT_AUDIT_PACK');
    });

    it('dynamically renders live rooms and reservations in dept02-live-rms-rate-grid for RMS-01A', () => {
      const vnode = renderDept01To04Screen('RMS-01A', sampleLiveState);
      expect(vnode).not.toBeNull();
      const grid = queryByTestId(vnode!, 'dept02-live-rms-rate-grid');
      expect(grid).toBeDefined();

      const gridHtml = renderToHtml(grid!);
      expect(gridHtml).toContain('402');
      expect(gridHtml).toContain('Lock-Off Grand Suite 2+1');
      expect(gridHtml).toContain('7,900.00 TRY');
      expect(gridHtml).toContain('7,250.00 TRY');
      expect(gridHtml).toContain('RES-W58-LIVE-901');
      expect(gridHtml).toContain('Publish BAR Hurdle');
      expect(gridHtml).toContain('Toggle CTA/CTD Restriction');
    });

    it('dynamically renders live CRS reservations and child completed-month cohorts in dept03-live-crs-reservations-grid for CRS-01', () => {
      const vnode = renderDept01To04Screen('CRS-01', sampleLiveState);
      expect(vnode).not.toBeNull();
      const grid = queryByTestId(vnode!, 'dept03-live-crs-reservations-grid');
      expect(grid).toBeDefined();

      const gridHtml = renderToHtml(grid!);
      expect(gridHtml).toContain('PNR-W58-901');
      expect(gridHtml).toContain('RES-W58-LIVE-901');
      expect(gridHtml).toContain('Prof. Dr. Leyla Şahin');
      expect(gridHtml).toContain('2026-11-16');
      expect(gridHtml).toContain('2026-11-21');
      expect(gridHtml).toContain('402');
      expect(gridHtml).toContain('60m (Free Toddler), 108m (50% Junior)');
      expect(gridHtml).toContain('data-action="open-guest-profile-modal"');
      expect(gridHtml).toContain('data-action="open-room-modal"');
    });

    it('dynamically renders live B2B agency reservations and Fiyat Kontrol reconciler in dept04-live-b2b-fiyat-kontrol-grid for PMS-14A', () => {
      const vnode = renderDept01To04Screen('PMS-14A', sampleLiveState);
      expect(vnode).not.toBeNull();
      const grid = queryByTestId(vnode!, 'dept04-live-b2b-fiyat-kontrol-grid');
      expect(grid).toBeDefined();

      const gridHtml = renderToHtml(grid!);
      expect(gridHtml).toContain('RES-W58-LIVE-901');
      expect(gridHtml).toContain('Prof. Dr. Leyla Şahin');
      expect(gridHtml).toContain('Jolly');
      expect(gridHtml).toContain('ETS');
      expect(gridHtml).toContain('TUI');
      expect(gridHtml).toContain('Coral');
      expect(gridHtml).toContain('15,000.00 TRY');
      expect(gridHtml).toContain('10,327.50 TRY (EB1 × EB2 × SPO)');
      expect(gridHtml).toContain('0.00 TRY — RECONCILED_ZERO_VARIANCE');
      expect(gridHtml).toContain('b2bTourOperator.verifyAgencyProformaFiyatKontrol');
    });

    it('Wave 69 De-Mulleting: renders live operational grids at Row 1 before dept-reference-spec-drawer across Depts 01–04', () => {
      const deptSuites = [
        { codes: DEPT_01_SCREEN_CODES, gridTestId: 'dept01-live-governance-grid' },
        { codes: DEPT_02_SCREEN_CODES, gridTestId: 'dept02-live-rms-rate-grid' },
        { codes: DEPT_03_SCREEN_CODES, gridTestId: 'dept03-live-crs-reservations-grid' },
        { codes: DEPT_04_SCREEN_CODES, gridTestId: 'dept04-live-b2b-fiyat-kontrol-grid' },
      ];

      for (const { codes, gridTestId } of deptSuites) {
        for (const code of codes) {
          const vnode = renderDept01To04Screen(code, sampleLiveState);
          expect(vnode).not.toBeNull();
          const html = renderToHtml(vnode!);
          const liveGridIdx = html.indexOf(gridTestId);
          const refDrawerIdx = html.indexOf('dept-reference-spec-drawer');
          expect(liveGridIdx, `Missing ${gridTestId} in ${code}`).toBeGreaterThan(-1);
          expect(refDrawerIdx, `Missing dept-reference-spec-drawer in ${code}`).toBeGreaterThan(-1);
          expect(liveGridIdx).toBeLessThan(refDrawerIdx);
        }
      }
    });
  });
});
