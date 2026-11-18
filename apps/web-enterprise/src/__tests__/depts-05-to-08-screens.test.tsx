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
  renderDept05To08Screen,
  Pms01TapeChartScreen,
  Pms03ExpressCheckInScreen,
  Pms03OutExpressCheckOutScreen,
  Pms04WristbandCashlessDrawer,
  Pms05NWindowFolioScreen,
  Pms05HistFolioHistoryDrawer,
  Pms06FiscalCashieringDrawer,
  Pms06ClsCashierClosureScreen,
  Pms07TurnoverWaveScreen,
  Pms10NightAuditScreen,
  Pms10IaIncomeAuditScreen,
  Pms16RegCardQueueDrawer,
  Pms17BatchAgencyScreen,
  Pms09GoldenProfileScreen,
  Gx01ConciergeInboxScreen,
  Gx10ServiceRecoveryScreen,
  Gx11TransferSchedulerScreen,
  Gx12LostAndFoundDrawer,
  Gx13VipAmenityDrawer,
  Ops03ABellDeskScreen,
  Ops03BValetConsoleScreen,
  Ops01HkDispatchScreen,
  Ops02MaidMobileScreen,
  Ops04IndustrialLaundryScreen,
  Ops06GuestLaundryDrawer,
  Ops07DeepCleanRotationDrawer,
  Ops08PublicAreaSanitizationDrawer,
  Ops09UniformAndSectionsDrawer,
  Ops05CmmsConsoleScreen,
  Ops05PmPreventativeScreen,
  Ops05LegLegionellaDrawer,
  Ops05NrgEnergyDashboardScreen,
  Ops05PtwPermitToWorkDrawer,
  Ops05FltFleetMaintenanceDrawer,
  Ops05GrdGroundsForestDrawer,
  Ts09UtilitySubMeterScreen,
  Dept05To08InteractiveWorkbench,
} from '../screens/Depts05To08CompleteScreens.js';

// Ensure JSX Fragment and types are actively utilized
void Fragment;
const _nodeRef: VNode | null = null;
const _fcRef: FC | null = null;
void _nodeRef;
void _fcRef;

const DEPT_05_CODES = [
  'PMS-01',
  'PMS-03',
  'PMS-03-OUT',
  'PMS-04',
  'PMS-05',
  'PMS-05-HIST',
  'PMS-06',
  'PMS-06-CLS',
  'PMS-07',
  'PMS-10',
  'PMS-10-IA',
  'PMS-16',
  'PMS-17',
] as const;

const DEPT_06_CODES = [
  'PMS-09',
  'GX-01',
  'GX-10',
  'GX-11',
  'GX-12',
  'GX-13',
  'OPS-03A',
  'OPS-03B',
] as const;

const DEPT_07_CODES = [
  'OPS-01',
  'OPS-02',
  'OPS-04',
  'OPS-06',
  'OPS-07',
  'OPS-08',
  'OPS-09',
] as const;

const DEPT_08_CODES = [
  'OPS-05',
  'OPS-05-PM',
  'OPS-05-LEG',
  'OPS-05-NRG',
  'OPS-05-PTW',
  'OPS-05-FLT',
  'OPS-05-GRD',
  'TS-09',
] as const;

const ALL_36_CODES = [
  ...DEPT_05_CODES,
  ...DEPT_06_CODES,
  ...DEPT_07_CODES,
  ...DEPT_08_CODES,
] as const;

describe('Depts 05 to 08 Complete Screen Suite (36 Canonical Screens)', () => {
  describe('Dispatcher: renderDept05To08Screen', () => {
    it('returns null for unregistered or empty codes', () => {
      expect(renderDept05To08Screen('')).toBeNull();
      expect(renderDept05To08Screen('UNKNOWN-CODE')).toBeNull();
      expect(renderDept05To08Screen('EXEC-01A')).toBeNull(); // Dept 01
      expect(renderDept05To08Screen('FNB-01')).toBeNull(); // Dept 09
    });

    it('renders a dedicated non-null VNode containing data-testid="screen-${code}" for EVERY single one of the 36 codes', () => {
      expect(ALL_36_CODES.length).toBe(36);

      for (const code of ALL_36_CODES) {
        const vnode = renderDept05To08Screen(code);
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

    it('renders valid semantic HTML for all 36 screens via renderToHtml', () => {
      for (const code of ALL_36_CODES) {
        const vnode = renderDept05To08Screen(code);
        const html = renderToHtml(vnode!);
        expect(html.length).toBeGreaterThan(100);
        expect(html).toContain('screen-header');
        expect(html).toContain(code);
      }
    });
  });

  describe('Department 05 (13 Screens: PMS-01, 03, 03-OUT, 04, 05, 05-HIST, 06, 06-CLS, 07, 10, 10-IA, 16, 17)', () => {
    it('renders PMS-01 Tape Chart delegating to TapeChartScreen', () => {
      const vnode = <Pms01TapeChartScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-01"');
      expect(html).toContain('data-testid="pms-01-tape-chart"');
      expect(html).toContain('Opera *Room Plan* / Mews *Timeline* / ElektraWeb *Oda Rack*');
    });

    it('renders PMS-03 Express Check-In delegating to ExpressCheckInScreen', () => {
      const vnode = <Pms03ExpressCheckInScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-03"');
      expect(html).toContain('data-testid="pms-03-express-checkin"');
      expect(html).toContain('Opera *Arrivals* / ElektraWeb *Check-In*');
    });

    it('renders PMS-03-OUT Express Checkout with Late-Charge Guard & Zero-Balance Gate', () => {
      const vnode = <Pms03OutExpressCheckOutScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-03-OUT"');
      expect(html).toContain('Minibar/Laundry pending alert');
      expect(html).toContain('MIFARE wristband deposit refund');
      expect(html).toContain('e-Fatura/e-Arşiv 1-click issue');
      expect(html).toContain('0.00 TRY');
    });

    it('renders PMS-04 Multi-Scope Wristband & Cashless Drawer with 250.00 TRY limit', () => {
      const vnode = <Pms04WristbandCashlessDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-04"');
      expect(html).toContain('250.00 TRY');
      expect(html).toContain('MIFARE DESFire EV3 Tag');
      expect(html).toContain('Kids Club Custody');
    });

    it('renders PMS-05 N-Window Split Folio delegating to NWindowFolioScreen', () => {
      const vnode = <Pms05NWindowFolioScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-05"');
      expect(html).toContain('data-testid="pms-05-folio-studio"');
      expect(html).toContain('Opera *Billing (8-Window Folio)* / ElektraWeb *Folyo*');
    });

    it('renders PMS-05-HIST Folio History & Statutory Refund Drawer', () => {
      const vnode = <Pms05HistFolioHistoryDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-05-HIST"');
      expect(html).toContain('Same-Day e-Arşiv Cancel');
      expect(html).toContain('B2C Signed Gider Pusulası');
      expect(html).toContain('1250.00 TRY REBATE');
      expect(html).toContain('B2B e-İade Faturası Match');
    });

    it('renders PMS-06 Fiscal Cashiering Drawer with Multi-Tender & Wristband Refund', () => {
      const vnode = <Pms06FiscalCashieringDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-06"');
      expect(html).toContain('6200.00 TRY');
      expect(html).toContain('5730.00 TRY');
      expect(html).toContain('140.00 TRY');
      expect(html).toContain('ÖKC Advance Mahsup');
      expect(html).toContain('450.00 TRY');
    });

    it('renders PMS-06-CLS Multi-Currency FX Board & Blind Cash-Drop', () => {
      const vnode = <Pms06ClsCashierClosureScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-06-CLS"');
      expect(html).toContain('Daily TCMB Exchange Rate Board');
      expect(html).toContain('37.9500 TRY');
      expect(html).toContain('34.8000 TRY');
      expect(html).toContain('44.6000 TRY');
      expect(html).toContain('39.2000 TRY');
      expect(html).toContain('9.2500 TRY');
      expect(html).toContain('5000.00 TRY');
      expect(html).toContain('14250.00 TRY');
      expect(html).toContain('SAFE-DROP-20261112-004');
    });

    it('renders PMS-07 Mass Turnover Wave delegating to ExpressCheckInScreen', () => {
      const vnode = <Pms07TurnoverWaveScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-07"');
      expect(html).toContain('data-testid="pms-03-express-checkin"');
      expect(html).toContain('Mass Turnover Wave Controller');
    });

    it('renders PMS-10 Zero-Downtime Night Audit delegating to NightAuditScreen', () => {
      const vnode = <Pms10NightAuditScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-10"');
      expect(html).toContain('data-testid="pms-10-night-audit"');
      expect(html).toContain('Opera *End of Day* / ElektraWeb *Gün Sonu*');
    });

    it('renders PMS-10-IA Morning Income Audit & Rate Variance Inspector', () => {
      const vnode = <Pms10IaIncomeAuditScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-10-IA"');
      expect(html).toContain('Actual Posted Rate vs Contracted Rate');
      expect(html).toContain('Comp/House-Use audit');
      expect(html).toContain('Sign &amp; Export to Logo/Mikro ERP Journal');
    });

    it('renders PMS-16 Mid-Stay Room Move Drawer with Kale Kilit Re-Sync', () => {
      const vnode = <Pms16RegCardQueueDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-16"');
      expect(html).toContain('Kale Kilit Key Re-Sync');
      expect(html).toContain('bellboy transfer trigger');
      expect(html).toContain('Room 204');
      expect(html).toContain('Room 512');
    });

    it('renders PMS-17 Batch Agency Folio Transfer & Toplu Acenta Faturası Staging', () => {
      const vnode = <Pms17BatchAgencyScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-17"');
      expect(html).toContain('Toplu Acenta Faturası Staging');
      expect(html).toContain('Coral Travel Turkey');
      expect(html).toContain('Pegas Touristik A.Ş.');
      expect(html).toContain('248500.00 TRY');
      expect(html).toContain('312000.00 TRY');
    });
  });

  describe('Department 06 (8 Screens: PMS-09, GX-01, GX-10, GX-11, GX-12, GX-13, OPS-03A, OPS-03B)', () => {
    it('renders PMS-09 Golden Guest Profile with KVKK, repeat-stay and blacklist guard', () => {
      const vnode = <Pms09GoldenProfileScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-PMS-09"');
      expect(html).toContain('Dr. Ahmet Yılmaz');
      expect(html).toContain('14 Stays / 48 Nights');
      expect(html).toContain('428500.00 TRY');
      expect(html).toContain('KVKK Consent Status');
      expect(html).toContain('blacklist reason guard');
    });

    it('renders GX-01 Concierge Request Inbox & VIP Amenity Matrix', () => {
      const vnode = <Gx01ConciergeInboxScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-GX-01"');
      expect(html).toContain('Live Guest Request Stream');
      expect(html).toContain('VIP1..VIP4 welcome fruit/wine/thermal robe setup tracker');
      expect(html).toContain('SLA: 04m 12s');
    });

    it('renders GX-10 Şikayetvar, OTA Review & Service Recovery Console', () => {
      const vnode = <Gx10ServiceRecoveryScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-GX-10"');
      expect(html).toContain('DÖF/CAPA link');
      expect(html).toContain('service-recovery comp authorization');
      expect(html).toContain('1800.00 TRY');
      expect(html).toContain('Free Spa Hamam Pass');
    });

    it('renders GX-11 LQA Standards & Airport Transfer Scheduler', () => {
      const vnode = <Gx11TransferSchedulerScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-GX-11"');
      expect(html).toContain('department scorecards, photo evidence');
      expect(html).toContain('TK 2154');
      expect(html).toContain('PC 2682');
    });

    it('renders GX-12 Lost & Found Custody Drawer with 90-day custody timer', () => {
      const vnode = <Gx12LostAndFoundDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-GX-12"');
      expect(html).toContain('DAY 28 / 90 DAYS');
      expect(html).toContain('SAFE BIN #B-14');
      expect(html).toContain('finder/claimant signature captured');
    });

    it('renders GX-13 Concierge Excursion Booking Drawer', () => {
      const vnode = <Gx13VipAmenityDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-GX-13"');
      expect(html).toContain('Bolu Abant Tabiat Parkı Guided Tour');
      expect(html).toContain('Yedigöller Milli Parkı Autumn Photography');
      expect(html).toContain('Kartalkaya Ski Shuttle');
      expect(html).toContain('750.00 TRY / pax');
      expect(html).toContain('950.00 TRY / pax');
      expect(html).toContain('1200.00 TRY / pax');
    });

    it('renders OPS-03A Bell Desk Luggage Custody & Golf-Buggy Dispatch', () => {
      const vnode = <Ops03ABellDeskScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-OPS-03A"');
      expect(html).toContain('TAG-QR-99014');
      expect(html).toContain('TAG-QR-99028');
      expect(html).toContain('buggy GPS/zone queue');
      expect(html).toContain('Zone 1 Main Court');
    });

    it('renders OPS-03B Valet Console with Damage Diagram & EV Charger Bay', () => {
      const vnode = <Ops03BValetConsoleScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-OPS-03B"');
      expect(html).toContain('Vehicle damage walk-around diagram');
      expect(html).toContain('SLOT #K-42');
      expect(html).toContain('kW charging folio post');
      expect(html).toContain('320.00 TRY');
      expect(html).toContain('Summon My Car: 5 min ETA');
    });
  });

  describe('Department 07 (7 Screens: OPS-01, OPS-02, OPS-04, OPS-06, OPS-07, OPS-08, OPS-09)', () => {
    it('renders OPS-01 HK Dispatch delegating to DepartmentHubScreens', () => {
      const vnode = <Ops01HkDispatchScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-OPS-01"');
      expect(html).toContain('data-testid="department-hub-screens"');
      expect(html).toContain('Housekeeping Supervisor Dispatch');
    });

    it('renders OPS-02 Maid Mobile delegating to MaidRoomTurnoverScreen', () => {
      const vnode = <Ops02MaidMobileScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-OPS-02"');
      expect(html).toContain('data-testid="ops-02-maid-turnover"');
      expect(html).toContain('Maid &amp; Runner Mobile Room Execution App');
    });

    it('renders OPS-04 Industrial Laundry delegating to IndustrialLaundryAndDemirbasScreen', () => {
      const vnode = <Ops04IndustrialLaundryScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-OPS-04"');
      expect(html).toContain('data-testid="ops-04-industrial-laundry"');
      expect(html).toContain('Industrial Laundry, Par-Level &amp; Linen Lifespan Tracker');
    });

    it('renders OPS-06 Minibar Consumption & Expiry (FEFO) Drawer', () => {
      const vnode = <Ops06GuestLaundryDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-OPS-06"');
      expect(html).toContain('Minibar Consumption, Expiry (FEFO)');
      expect(html).toContain('4 BOTTLES EXPIRING');
      expect(html).toContain('RESTOCKED TROLLEY #04');
      expect(html).toContain('650.00 TRY BILLED');
    });

    it('renders OPS-07 Room Fixed-Asset (Oda Demirbaş) Barcode Audit Drawer', () => {
      const vnode = <Ops07DeepCleanRotationDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-OPS-07"');
      expect(html).toContain('Room Fixed-Asset (Oda Demirbaş) Barcode Audit');
      expect(html).toContain('DMB-88019');
      expect(html).toContain('DMB-88022');
      expect(html).toContain('Post 1200.00 TRY to Folio');
    });

    it('renders OPS-08 Public Area & Prayer-Room (Mescit) Sanitization Drawer', () => {
      const vnode = <Ops08PublicAreaSanitizationDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-OPS-08"');
      expect(html).toContain('Thermal Restrooms');
      expect(html).toContain('Prayer-Room (Mescit)');
      expect(html).toContain('Guest Loan Baby Crib');
      expect(html).toContain('30-MIN FREQUENCY');
    });

    it('renders OPS-09 Staff Uniform Zimmet & Tailor Repair Drawer', () => {
      const vnode = <Ops09UniformAndSectionsDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-OPS-09"');
      expect(html).toContain('Staff Uniform Zimmet');
      expect(html).toContain('Fatma Kaya (F&amp;B Service)');
      expect(html).toContain('LOCKER #L-214');
      expect(html).toContain('HEMMING COMPLETED');
    });
  });

  describe('Department 08 (8 Screens: OPS-05, OPS-05-PM, OPS-05-LEG, OPS-05-NRG, OPS-05-PTW, OPS-05-FLT, OPS-05-GRD, TS-09)', () => {
    it('renders OPS-05 CMMS Console delegating to CmmsAndUtilityPlantScreen', () => {
      const vnode = <Ops05CmmsConsoleScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-OPS-05"');
      expect(html).toContain('data-testid="eng-01-cmms-board"');
      expect(html).toContain('Technical Services (CMMS) Work-Order');
    });

    it('renders OPS-05-PM 52-Week PM & Statutory Inspection Calendar', () => {
      const vnode = <Ops05PmPreventativeScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-OPS-05-PM"');
      expect(html).toContain('52-Week PM &amp; Statutory Boiler / Elevator Inspection Roster');
      expect(html).toContain('MMO / A-Tipi Muayene Kuruluşu');
      expect(html).toContain('TMMOB Makina Mühendisleri Odası');
      expect(html).toContain('GREEN LABEL (KUSURSUZ)');
    });

    it('renders OPS-05-LEG < 50°C Legionella & Pool Chemistry Safety Drawer', () => {
      const vnode = <Ops05LegLegionellaDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-OPS-05-LEG"');
      expect(html).toContain('54.2°C');
      expect(html).toContain('Free Cl, Combined Cl, pH, ORP');
      expect(html).toContain('auto-flush interlock active');
    });

    it('renders OPS-05-NRG Campus Energy, Geothermal & Sub-Meter Telemetry', () => {
      const vnode = <Ops05NrgEnergyDashboardScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-OPS-05-NRG"');
      expect(html).toContain('12480.00 kWh');
      expect(html).toContain('145.00 m³ / hr');
      expect(html).toContain('380.00 kW');
      expect(html).toContain('kWh / m³ / kcal per building block');
    });

    it('renders OPS-05-PTW Permit-to-Work (PTW) Safety Drawer', () => {
      const vnode = <Ops05PtwPermitToWorkDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-OPS-05-PTW"');
      expect(html).toContain('PERMIT #PTW-HW-902');
      expect(html).toContain('O2 20.9% / H2S 0.0 ppm');
      expect(html).toContain('SIGNED BY İSG EXPERT');
    });

    it('renders OPS-05-FLT Campus Fleet & UTTS Fuel Drawer', () => {
      const vnode = <Ops05FltFleetMaintenanceDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-OPS-05-FLT"');
      expect(html).toContain('UTTS ACTIVE (OPET)');
      expect(html).toContain('John Deere 4WD #TR-01');
      expect(html).toContain('12 UNITS AT 96% SOH');
    });

    it('renders OPS-05-GRD Forest Grounds, Pine-Bark Trail & Pest-Control Drawer', () => {
      const vnode = <Ops05GrdGroundsForestDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-OPS-05-GRD"');
      expect(html).toContain('4.2 KM TRAIL CLEARED');
      expect(html).toContain('ZONE 1-8 AUTOMATED');
      expect(html).toContain('48 BAIT STATIONS AUDITED');
    });

    it('renders TS-09 Timeshare Maintenance Week & Sub-Meter Billing', () => {
      const vnode = <Ts09UtilitySubMeterScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-TS-09"');
      expect(html).toContain('53rd week block-by-block renovation sign-off');
      expect(html).toContain('142.00 kWh');
      expect(html).toContain('18.50 m³');
      expect(html).toContain('850.00 TRY');
    });
  });

  describe('Wave 23: Interactive Workstations for Depts 05–08 (All 36 Screens)', () => {
    it('verifies that EVERY single one of the 36 screens renders data-rpc-form="true", controls, actions, and drawer links', () => {
      expect(ALL_36_CODES.length).toBe(36);

      for (const code of ALL_36_CODES) {
        const vnode = renderDept05To08Screen(code);
        expect(vnode, `VNode for ${code} should not be null`).not.toBeNull();
        const html = renderToHtml(vnode!);

        // 1. data-rpc-form="true" and data-testid="interactive-form-${code}"
        expect(html, `${code} missing data-rpc-form="true"`).toContain('data-rpc-form="true"');
        expect(html, `${code} missing data-testid="interactive-form-${code}"`).toContain(
          `data-testid="interactive-form-${code}"`,
        );
        expect(queryByTestId(vnode!, `interactive-form-${code}`)).toBeDefined();

        // 2. <input and <select form controls
        expect(html, `${code} missing <input form controls`).toContain('<input');
        expect(html, `${code} missing <select form controls`).toContain('<select');

        // 3. data-rpc-action="true" and data-testid="submit-action-${code}"
        expect(html, `${code} missing data-rpc-action="true"`).toContain('data-rpc-action="true"');
        expect(html, `${code} missing data-testid="submit-action-${code}"`).toContain(
          `data-testid="submit-action-${code}"`,
        );
        expect(queryByTestId(vnode!, `submit-action-${code}`)).toBeDefined();

        // 4. Contextual slide-over drawer launch links (?screen=...&drawer=...)
        expect(html, `${code} missing contextual drawer ?screen= link`).toContain('?screen=');
        expect(html, `${code} missing contextual drawer &drawer= link`).toContain('drawer=');
      }
    });

    describe('Dept 05 Front Office & Night Audit Form Controls & Drawers', () => {
      for (const code of DEPT_05_CODES) {
        it(`renders Dept 05 interactive form and drawers for ${code}`, () => {
          const vnode = renderDept05To08Screen(code);
          const html = renderToHtml(vnode!);
          expect(html).toContain('name="reservationId"');
          expect(html).toContain('name="targetUnitId"');
          expect(html).toContain('name="folioWindowNo"');
          expect(html).toContain('name="grossAmountTry"');
          expect(html).toContain('name="kbsJurisdiction"');
          expect(html).toContain(`⚡ Commit Front Office / Folio / Audit RPC (${code})`);
          expect(html).toContain('drawer=PMS-04');
          expect(html).toContain('drawer=PMS-05-HIST');
          expect(html).toContain('drawer=PMS-06');
          expect(html).toContain('drawer=PMS-16');
        });
      }
    });

    describe('Dept 06 Concierge, CRM & Valet Form Controls & Drawers', () => {
      for (const code of DEPT_06_CODES) {
        it(`renders Dept 06 interactive form and drawers for ${code}`, () => {
          const vnode = renderDept05To08Screen(code);
          const html = renderToHtml(vnode!);
          expect(html).toContain('name="guestProfileId"');
          expect(html).toContain('name="vipTier"');
          expect(html).toContain('name="valetTicketNo"');
          expect(html).toContain('name="vehiclePlate"');
          expect(html).toContain(`⚡ Dispatch Guest Relations / Valet Action (${code})`);
          expect(html).toContain('drawer=CRM-01-360');
          expect(html).toContain('drawer=CRM-02-CMP');
          expect(html).toContain('drawer=OPS-09-LUG');
          expect(html).toContain('drawer=OPS-09-TRN');
        });
      }
    });

    describe('Dept 07 Housekeeping & Laundry Form Controls & Drawers', () => {
      for (const code of DEPT_07_CODES) {
        it(`renders Dept 07 interactive form and drawers for ${code}`, () => {
          const vnode = renderDept05To08Screen(code);
          const html = renderToHtml(vnode!);
          expect(html).toContain('name="roomNumber"');
          expect(html).toContain('name="newStatus"');
          expect(html).toContain('name="attendantId"');
          expect(html).toContain('name="effortCredits"');
          expect(html).toContain(`⚡ Transition Room HK Stage &amp; Ripple Queue (${code})`);
          expect(html).toContain('drawer=OPS-01-INSP');
          expect(html).toContain('drawer=OPS-03-MB');
          expect(html).toContain('drawer=OPS-03-LF');
        });
      }
    });

    describe('Dept 08 Technical Services (CMMS) Form Controls & Drawers', () => {
      for (const code of DEPT_08_CODES) {
        it(`renders Dept 08 interactive form and drawers for ${code}`, () => {
          const vnode = renderDept05To08Screen(code);
          const html = renderToHtml(vnode!);
          expect(html).toContain('name="workOrderId"');
          expect(html).toContain('name="targetUnitId"');
          expect(html).toContain('name="maintenanceAction"');
          expect(html).toContain('name="returnTempCelsius"');
          expect(html).toContain(`⚡ Execute CMMS / Legionella / Sub-Meter RPC (${code})`);
          expect(html).toContain('drawer=OPS-05-WO');
          expect(html).toContain('drawer=OPS-05-OOO');
          expect(html).toContain('drawer=OPS-05-PM');
        });
      }
    });

    it('renders Dept05To08InteractiveWorkbench directly with custom props', () => {
      const vnode5 = <Dept05To08InteractiveWorkbench departmentNumber={5} screenCode="PMS-TEST-01" />;
      const html5 = renderToHtml(vnode5);
      expect(html5).toContain('data-testid="interactive-form-PMS-TEST-01"');
      expect(html5).toContain('data-testid="submit-action-PMS-TEST-01"');

      const vnode6 = <Dept05To08InteractiveWorkbench departmentNumber={6} screenCode="GX-TEST-01" />;
      const html6 = renderToHtml(vnode6);
      expect(html6).toContain('data-testid="interactive-form-GX-TEST-01"');

      const vnode7 = <Dept05To08InteractiveWorkbench departmentNumber={7} screenCode="OPS-TEST-01" />;
      const html7 = renderToHtml(vnode7);
      expect(html7).toContain('data-testid="interactive-form-OPS-TEST-01"');

      const vnode8 = <Dept05To08InteractiveWorkbench departmentNumber={8} screenCode="ENG-TEST-01" />;
      const html8 = renderToHtml(vnode8);
      expect(html8).toContain('data-testid="interactive-form-ENG-TEST-01"');
    });

    it('Wave 69 De-Mulleting: renders live operational grids at Row 1 before dept-reference-spec-drawer across Depts 05–08', () => {
      const deptSuites = [
        { codes: DEPT_05_CODES, gridTestId: 'dept05-live-fo-operations-grid' },
        { codes: DEPT_06_CODES, gridTestId: 'dept06-live-concierge-grid' },
        { codes: DEPT_07_CODES, gridTestId: 'dept07-live-hk-turnover-grid' },
        { codes: DEPT_08_CODES, gridTestId: 'dept08-live-cmms-engineering-grid' },
      ];

      for (const { codes, gridTestId } of deptSuites) {
        for (const code of codes) {
          const vnode = renderDept05To08Screen(code);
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
