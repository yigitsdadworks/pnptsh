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
  renderDept13To16Screen,
  // Dept 13
  Gx02KidsClubScreen,
  Gx03AdventureParkScreen,
  Gx05EntertainmentScheduleScreen,
  Gx06CabanaSunbedMapScreen,
  Gx07ExcursionBusScreen,
  Gx09EquipmentRentalScreen,
  Gx15SportsCourtDrawer,
  Gx16BabysittingDrawer,
  // Dept 14
  Wms01APurchaseRequisitionScreen,
  Wms01BPurchaseOrderStudioScreen,
  Wms02BlindReceivingDockScreen,
  Wms03ThreeWayMatchScreen,
  Wms04MultiDepotFefoScreen,
  Wms08AvtCostVarianceScreen,
  Wms09ASpoilageBreakageDrawer,
  Wms09BReturnToVendorDrawer,
  Wms11ItemMasterContractScreen,
  Wms12MobileStockTakeDrawer,
  Wms13DailyMarketListDrawer,
  // Dept 15
  Ts01PeriodCalendarMatrixScreen,
  Ts13OpcLeadTourDeskDrawer,
  Ts02SalesTourReceptionScreen,
  Ts03StatutoryContractScreen,
  Ts04CoolingOffTrackerScreen,
  Ts14QaCommissionClawbackDrawer,
  Ts05InstallmentSenetVaultScreen,
  Ts06OwnerAnnualUsageScreen,
  Ts07ClubPointsExchangeDrawer,
  Ts08AHoaOperatingBudgetScreen,
  Ts08BAidatCollectionScreen,
  Ts10RentalPoolPayoutScreen,
  Ts11TitleDeedTransferDrawer,
  Ts12GeneralAssemblyVotingDrawer,
  // Dept 16
  Fin01UsaliMultiVknSyncHubScreen,
  Fin02EDocumentSeriesHubScreen,
  Fin12GeneralCashierAnaKasaScreen,
  Fin05CityLedgerArAgingScreen,
  Fin12ATourOperatorOtaReconScreen,
  Fin04BankPosValorReconScreen,
  Fin13ApInvoiceQueueDrawer,
  Fin15PettyCashExpenseDrawer,
  Fin09UsaliBudgetForecastScreen,
  Fin16ManagementFeeReportDrawer,
  Fin17CommercialTenantLeasingScreen,
  Fin03TaxTourismLevySummaryDrawer,
  Dept13To16InteractiveWorkbench,
} from '../screens/Depts13To16CompleteScreens.js';

// Ensure JSX Fragment and types are actively utilized
void Fragment;
const _nodeRef: VNode | null = null;
const _fcRef: FC | null = null;
void _nodeRef;
void _fcRef;

const DEPT_13_CODES = [
  'GX-02',
  'GX-03',
  'GX-05',
  'GX-06',
  'GX-07',
  'GX-09',
  'GX-15',
  'GX-16',
] as const;

const DEPT_14_CODES = [
  'WMS-01A',
  'WMS-01B',
  'WMS-02',
  'WMS-03',
  'WMS-04',
  'WMS-08',
  'WMS-09A',
  'WMS-09B',
  'WMS-11',
  'WMS-12',
  'WMS-13',
] as const;

const DEPT_15_CODES = [
  'TS-01',
  'TS-13',
  'TS-02',
  'TS-03',
  'TS-04',
  'TS-14',
  'TS-05',
  'TS-06',
  'TS-07',
  'TS-08A',
  'TS-08B',
  'TS-10',
  'TS-11',
  'TS-12',
] as const;

const DEPT_16_CODES = [
  'FIN-01',
  'FIN-02',
  'FIN-12',
  'FIN-05',
  'FIN-12A',
  'FIN-04',
  'FIN-13',
  'FIN-15',
  'FIN-09',
  'FIN-16',
  'FIN-17',
  'FIN-03',
] as const;

const ALL_45_CODES = [
  ...DEPT_13_CODES,
  ...DEPT_14_CODES,
  ...DEPT_15_CODES,
  ...DEPT_16_CODES,
] as const;

describe('Depts 13 to 16 Complete Screen Suite (45 Canonical Screens)', () => {
  describe('Dispatcher: renderDept13To16Screen', () => {
    it('returns null for unregistered or empty codes', () => {
      expect(renderDept13To16Screen('')).toBeNull();
      expect(renderDept13To16Screen('UNKNOWN-CODE')).toBeNull();
      expect(renderDept13To16Screen('PMS-01')).toBeNull(); // Dept 05
      expect(renderDept13To16Screen('FNB-01')).toBeNull(); // Dept 09
      expect(renderDept13To16Screen('EXEC-01A')).toBeNull(); // Dept 01
    });

    it('renders a dedicated non-null VNode containing data-testid="screen-${code}" for EVERY single one of the 45 codes', () => {
      expect(ALL_45_CODES.length).toBe(45);

      for (const code of ALL_45_CODES) {
        const vnode = renderDept13To16Screen(code);
        expect(vnode, `Expected non-null VNode for screen code ${code}`).not.toBeNull();

        const html = renderToHtml(vnode!);
        const expectedTestId = `data-testid="screen-${code}"`;
        expect(
          html.includes(expectedTestId),
          `Expected rendered HTML for ${code} to contain ${expectedTestId}. Rendered:\n${html.slice(0, 300)}...`,
        ).toBe(true);

        const found = queryByTestId(vnode!, `screen-${code}`);
        expect(found, `queryByTestId failed to find screen-${code}`).toBeDefined();
      }
    });

    it('renders valid semantic HTML for all 45 screens via renderToHtml', () => {
      for (const code of ALL_45_CODES) {
        const vnode = renderDept13To16Screen(code);
        const html = renderToHtml(vnode!);
        expect(html.length).toBeGreaterThan(100);
        expect(html).toContain('screen-header');
        expect(html).toContain(code);
      }
    });
  });

  // ==========================================================================
  // DEPARTMENT 13 (8 Screens: GX-02, 03, 05, 06, 07, 09, 15, 16)
  // ==========================================================================
  describe('Department 13: Recreation, Kids Club, Adventure Park & Entertainment (8 screens)', () => {
    it('renders GX-02 Kids Club delegating to KidsClubAndRecreationScreen', () => {
      const vnode = <Gx02KidsClubScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-GX-02"');
      expect(html).toContain('Multi-Tier Kids Club Custody, Allergy &amp; Educator Ratio Console');
      expect(html).toContain('KidCheck / ElektraWeb *Mini Club*');
    });

    it('renders GX-03 Adventure Park with harness inspection log & < 216m parent co-signature lock', () => {
      const vnode = <Gx03AdventureParkScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-GX-03"');
      expect(html).toContain('HARN-PETZL-01');
      expect(html).toContain('25.00 kN Rated');
      expect(html).toContain('&lt; 216m LOCKED');
      expect(html).toContain('Minor: Parent Co-Signature Required');
      expect(html).toContain('Smartwaiver / Roller');
    });

    it('renders GX-05 Daily Entertainment Schedule with live broadcast & tournament brackets', () => {
      const vnode = <Gx05EntertainmentScheduleScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-GX-05"');
      expect(html).toContain('Broadway Spectacular');
      expect(html).toContain('Tournament Bracket Generator');
      expect(html).toContain('QR Campus Nature Trail Setup');
    });

    it('renders GX-06 Cabana Booking Map with dynamic day rate & live call buttons', () => {
      const vnode = <Gx06CabanaSunbedMapScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-GX-06"');
      expect(html).toContain('3500.00 TRY');
      expect(html).toContain('SevenRooms *Cabana* / Poolside maps');
      expect(html).toContain('F&amp;B Call: 1m ago');
    });

    it('renders GX-07 Excursion Bus Seat-Map with Kumanya & TÜRSAB manifest', () => {
      const vnode = <Gx07ExcursionBusScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-GX-07"');
      expect(html).toContain('Mercedes-Benz Travego');
      expect(html).toContain('TÜRSAB Manifest');
      expect(html).toContain('Kumanya Box-Lunches');
    });

    it('renders GX-09 Equipment Rental Console with serialized barcodes & waiver link', () => {
      const vnode = <Gx09EquipmentRentalScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-GX-09"');
      expect(html).toContain('EBIKE-KTM-04');
      expect(html).toContain('HELM-PETZL-12');
      expect(html).toContain('450.00 TRY');
      expect(html).toContain('Rentrax / Resort Rental POS');
    });

    it('renders GX-15 Sports Court Booking Drawer', () => {
      const vnode = <Gx15SportsCourtDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-GX-15"');
      expect(html).toContain('Tennis Court 1 (Clay)');
      expect(html).toContain('Padel Court A (Panoramic)');
      expect(html).toContain('350.00 TRY');
    });

    it('renders GX-16 Vetted Babysitting Drawer with hourly billing', () => {
      const vnode = <Gx16BabysittingDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-GX-16"');
      expect(html).toContain('650.00 TRY/hr');
      expect(html).toContain('Ayşe Yılmaz (MEB Certified)');
      expect(html).toContain('Total Billed: 2600.00 TRY');
    });
  });

  // ==========================================================================
  // DEPARTMENT 14 (11 Screens: WMS-01A, 01B, 02, 03, 04, 08, 09A, 09B, 11, 12, 13)
  // ==========================================================================
  describe('Department 14: Procurement, Central Warehouse (WMS) & Cost Control (11 screens)', () => {
    it('renders WMS-01A Purchase Requisition Console with budget ceiling', () => {
      const vnode = <Wms01APurchaseRequisitionScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-WMS-01A"');
      expect(html).toContain('850000.00 TRY');
      expect(html).toContain('620000.00 TRY');
      expect(html).toContain('230000.00 TRY');
    });

    it('renders WMS-01B RFQ 3-Quote Bid Matrix & PO Studio', () => {
      const vnode = <Wms01BPurchaseOrderStudioScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-WMS-01B"');
      expect(html).toContain('Quote A: Ege Zeytincilik');
      expect(html).toContain('12400.00 TRY');
      expect(html).toContain('PO-202611-0084');
    });

    it('renders WMS-02 Blind Receiving Dock with > 4.0°C cold-chain reject lock', () => {
      const vnode = <Wms02BlindReceivingDockScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-WMS-02"');
      expect(html).toContain('*** HIDDEN (BLIND) ***');
      expect(html).toContain('3.2°C ACCEPT');
      expect(html).toContain('&gt; 4.0°C reject lock active');
      expect(html).toContain('14280.00 kg');
    });

    it('renders WMS-03 Automated 3-Way Match with zero discrepancy', () => {
      const vnode = <Wms03ThreeWayMatchScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-WMS-03"');
      expect(html).toContain('12400.00 TRY');
      expect(html).toContain('0.00% MATCH');
      expect(html).toContain('Export AP Voucher to Logo / Mikro');
    });

    it('renders WMS-04 Multi-Depot FEFO Stock Ledger delegating to DepartmentHubScreens', () => {
      const vnode = <Wms04MultiDepotFefoScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-WMS-04"');
      expect(html).toContain('data-testid="department-hub-screens"');
    });

    it('renders WMS-08 AvT Food Cost Variance Studio with shrinkage ranking', () => {
      const vnode = <Wms08AvtCostVarianceScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-WMS-08"');
      expect(html).toContain('28.4%');
      expect(html).toContain('18500.00 TRY');
      expect(html).toContain('Bonfile');
      expect(html).toContain('7475.00 TRY');
    });

    it('renders WMS-09A Spoilage, Breakage & Ullage Write-Off Drawer', () => {
      const vnode = <Wms09ASpoilageBreakageDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-WMS-09A"');
      expect(html).toContain('3450.00 TRY');
      expect(html).toContain('1200.00 TRY');
      expect(html).toContain('850.00 TRY');
    });

    it('renders WMS-09B Return to Vendor & Keg/Pallet Deposit Drawer', () => {
      const vnode = <Wms09BReturnToVendorDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-WMS-09B"');
      expect(html).toContain('10500.00 TRY');
      expect(html).toContain('16200.00 TRY');
      expect(html).toContain('IRS202600000412');
    });

    it('renders WMS-11 Fixed Asset (ATİK) Acquisition & Custody Transfer Studio', () => {
      const vnode = <Wms11ItemMasterContractScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-WMS-11"');
      expect(html).toContain('TAG-ATIK-0081');
      expect(html).toContain('245000.00 TRY');
      expect(html).toContain('185000.00 TRY');
    });

    it('renders WMS-12 Mobile Handheld Stock-Take & AVL Hygiene Drawer', () => {
      const vnode = <Wms12MobileStockTakeDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-WMS-12"');
      expect(html).toContain('ISO 22000 &amp; Halal Certified');
      expect(html).toContain('Expires in 12 Days');
    });

    it('renders WMS-13 Daily Market List & Local Avans Alım Drawer', () => {
      const vnode = <Wms13DailyMarketListDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-WMS-13"');
      expect(html).toContain('5000.00 TRY');
      expect(html).toContain('4750.00 TRY');
      expect(html).toContain('250.00 TRY Returned');
    });
  });

  // ==========================================================================
  // DEPARTMENT 15 (14 Screens: TS-01, 13, 02, 03, 04, 14, 05, 06, 07, 08A, 08B, 10, 11, 12)
  // ==========================================================================
  describe('Department 15: Deeded Timeshare, Vacation Club & HOA (14 screens)', () => {
    it('renders TS-01 Fractional Deed Period Calendar with exact 1/23400 Arsa Payı', () => {
      const vnode = <Ts01PeriodCalendarMatrixScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-TS-01"');
      expect(html).toContain('1/23400');
      expect(html).toContain('53rd Maintenance Week');
      expect(html).toContain('Friday Changeover');
    });

    it('renders TS-13 OPC Lead Desk with 760 Marketing Cost Center Voucher', () => {
      const vnode = <Ts13OpcLeadTourDeskDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-TS-13"');
      expect(html).toContain('2400.00 TRY Spa Pass');
      expect(html).toContain('760 Marketing Cost Center Chargeback');
    });

    it('renders TS-02 Sales Tour Reception Lounge with fair Çark rotation', () => {
      const vnode = <Ts02SalesTourReceptionScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-TS-02"');
      expect(html).toContain('NEXT: Rep #04');
      expect(html).toContain('CALL T.O. CLOSER');
      expect(html).toContain('340000.00 TRY');
    });

    it('renders TS-03 Statutory Contract with Decree 32 FX gate & WebTapu staging', () => {
      const vnode = <Ts03StatutoryContractScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-TS-03"');
      expect(html).toContain('634 KMK / 6502 TKHK');
      expect(html).toContain('TRY COMPLIANT');
      expect(html).toContain('340000.00 TRY');
    });

    it('renders TS-04 14-Day Cooling-Off Tracker delegating to DepartmentHubScreens', () => {
      const vnode = <Ts04CoolingOffTrackerScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-TS-04"');
      expect(html).toContain('data-testid="department-hub-screens"');
    });

    it('renders TS-14 Commission Clawback & Escrow Release Drawer', () => {
      const vnode = <Ts14QaCommissionClawbackDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-TS-14"');
      expect(html).toContain('13600.00 TRY');
      expect(html).toContain('6800.00 TRY');
      expect(html).toContain('ACCRUED_LOCKED_DAY_15');
    });

    it('renders TS-05 Installment Senet Vault with TKHK Art. 19 Guard', () => {
      const vnode = <Ts05InstallmentSenetVaultScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-TS-05"');
      expect(html).toContain('SNT-2026-0041');
      expect(html).toContain('24500.00 TRY');
      expect(html).toContain('DEPOSITED_FOR_COLLECTION');
    });

    it('renders TS-06 Owner Annual Usage with Misafir Kullandırım & KBS', () => {
      const vnode = <Ts06OwnerAnnualUsageScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-TS-06"');
      expect(html).toContain('Misafir Kullandırım');
      expect(html).toContain('PAID (0.00 TRY Arrears)');
    });

    it('renders TS-07 ClubPoints & RCI Exchange Drawer', () => {
      const vnode = <Ts07ClubPointsExchangeDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-TS-07"');
      expect(html).toContain('24,500 ClubPoints');
      expect(html).toContain('RCI-TR-99412');
    });

    it('renders TS-08A HOA Operating Budget Studio with 1/23400 apportionment', () => {
      const vnode = <Ts08AHoaOperatingBudgetScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-TS-08A"');
      expect(html).toContain('18500000.00 TRY');
      expect(html).toContain('2750000.00 TRY');
      expect(html).toContain('1/23400 Share');
    });

    it('renders TS-08B HOA Aidat Collection with Aylık %5 Delay Compensation', () => {
      const vnode = <Ts08BAidatCollectionScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-TS-08B"');
      expect(html).toContain('Aylık %5 Gecikme');
      expect(html).toContain('14200.00 TRY');
      expect(html).toContain('2130.00 TRY');
      expect(html).toContain('16330.00 TRY');
    });

    it('renders TS-10 Rental Pool Payout with Aidat Mahsup Offset', () => {
      const vnode = <Ts10RentalPoolPayoutScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-TS-10"');
      expect(html).toContain('48500.00 TRY');
      expect(html).toContain('12400.00 TRY');
      expect(html).toContain('12138.75 TRY');
    });

    it('renders TS-11 Title Deed Transfer 4-Gate Drawer', () => {
      const vnode = <Ts11TitleDeedTransferDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-TS-11"');
      expect(html).toContain('0.00 TRY');
      expect(html).toContain('PASSED (Day 18)');
    });

    it('renders TS-12 General Assembly Live Voting Drawer with 1/23400 weighting', () => {
      const vnode = <Ts12GeneralAssemblyVotingDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-TS-12"');
      expect(html).toContain('16,240 / 23,400 Shares');
      expect(html).toContain('69.4% Weighted Quorum Achieved');
    });
  });

  // ==========================================================================
  // DEPARTMENT 16 (12 Screens: FIN-01, 02, 12, 05, 12A, 04, 13, 15, 09, 16, 17, 03)
  // ==========================================================================
  describe('Department 16: Operational Finance, AR, Taxes & Accounting Bridge (12 screens)', () => {
    it('renders FIN-01 Multi-VKN Ledger delegating to MultiVknFinanceAndGibScreen', () => {
      const vnode = <Fin01UsaliMultiVknSyncHubScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FIN-01"');
      expect(html).toContain('data-testid="fin-01-multi-vkn-ledger"');
    });

    it('renders FIN-02 USALI Departmental P&L delegating to NightAuditScreen', () => {
      const vnode = <Fin02EDocumentSeriesHubScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FIN-02"');
      expect(html).toContain('data-testid="pms-10-night-audit"');
    });

    it('renders FIN-12 General Cashier Ana Kasa with 2-way Logo bridge & DOC_NUMBER idempotency', () => {
      const vnode = <Fin12GeneralCashierAnaKasaScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FIN-12"');
      expect(html).toContain('10-char SPECODE');
      expect(html).toContain('DOC_NUMBER Idempotency');
      expect(html).toContain('14250.00 TRY');
    });

    it('renders FIN-05 City Ledger AR Aging delegating to BankPosAndLogoSyncScreen', () => {
      const vnode = <Fin05CityLedgerArAgingScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FIN-05"');
      expect(html).toContain('data-testid="fin-04-logo-sync"');
    });

    it('renders FIN-12A Tour Operator Recon & Three-Date FX Difference (Kur Farkı)', () => {
      const vnode = <Fin12ATourOperatorOtaReconScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FIN-12A"');
      expect(html).toContain('TCMB EFEKTİF');
      expect(html).toContain('18500.00 TRY');
      expect(html).toContain('31878.00 TRY (20%)');
    });

    it('renders FIN-04 Bank POS Valör Reconciliation delegating to BankPosAndLogoSyncScreen', () => {
      const vnode = <Fin04BankPosValorReconScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FIN-04"');
      expect(html).toContain('data-testid="fin-04-logo-sync"');
    });

    it('renders FIN-13 2% Konaklama Vergisi & 0.50% TGA Drawer', () => {
      const vnode = <Fin13ApInvoiceQueueDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FIN-13"');
      expect(html).toContain('85000.00 TRY');
      expect(html).toContain('21250.00 TRY');
    });

    it('renders FIN-15 Multi-VKN Clearing (136 <-> 336) & Ters Kayıt Drawer', () => {
      const vnode = <Fin15PettyCashExpenseDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FIN-15"');
      expect(html).toContain('142000.00 TRY Due From');
      expect(html).toContain('142000.00 TRY Due To');
      expect(html).toContain('Ters Kayıt Automated');
    });

    it('renders FIN-09 Commercial Tenant Leasing delegating to RetailAndConcessionLeasingScreen', () => {
      const vnode = <Fin09UsaliBudgetForecastScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FIN-09"');
      expect(html).toContain('data-testid="fnb-09-retail-leasing"');
    });

    it('renders FIN-16 Management Contract Fee & KDV-2 Tevkifat Drawer', () => {
      const vnode = <Fin16ManagementFeeReportDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FIN-16"');
      expect(html).toContain('445500.00 TRY');
      expect(html).toContain('594000.00 TRY');
      expect(html).toContain('9/10 Rate Applied');
    });

    it('renders FIN-17 Commercial Tenant Leasing Clearing & Main Safe Studio', () => {
      const vnode = <Fin17CommercialTenantLeasingScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FIN-17"');
      expect(html).toContain('240000.00 TRY');
      expect(html).toContain('62400.00 TRY');
      expect(html).toContain('17400.00 TRY Remit');
    });

    it('renders FIN-03 Locked GİB ETTN Monitor & Tax Drawer', () => {
      const vnode = <Fin03TaxTourismLevySummaryDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FIN-03"');
      expect(html).toContain('842 Invoices Staged');
      expect(html).toContain('106250.00 TRY');
    });
  });

  describe('Wave 24: Interactive Workstations for Depts 13–16 (All 45 Screens)', () => {
    it('verifies that EVERY single one of the 45 screens renders data-rpc-form="true", controls, actions, and drawer links', () => {
      expect(ALL_45_CODES.length).toBe(45);

      for (const code of ALL_45_CODES) {
        const vnode = renderDept13To16Screen(code);
        expect(vnode, `VNode for ${code} should not be null`).not.toBeNull();
        const html = renderToHtml(vnode!);

        // 1. data-rpc-form="true" and data-testid="interactive-form-${code}"
        expect(html, `${code} missing data-rpc-form="true"`).toContain('data-rpc-form="true"');
        expect(html, `${code} missing data-testid="interactive-form-${code}"`).toContain(
          `data-testid="interactive-form-${code}"`,
        );
        expect(queryByTestId(vnode!, `interactive-form-${code}`)).toBeDefined();

        // 2. <input and <select form controls
        expect(html, `${code} missing input control`).toContain('<input');
        expect(html, `${code} missing select control`).toContain('<select');

        // 3. data-rpc-action="true" and data-testid="submit-action-${code}"
        expect(html, `${code} missing data-rpc-action="true"`).toContain('data-rpc-action="true"');
        expect(html, `${code} missing data-testid="submit-action-${code}"`).toContain(
          `data-testid="submit-action-${code}"`,
        );

        // 4. Contextual slide-over drawer launch links (?screen=...&drawer=...)
        expect(html, `${code} missing contextual screen query`).toContain(`?screen=${code}`);
        expect(html, `${code} missing drawer query param`).toContain('drawer=');
      }
    });

    describe('Dept 13: Recreation & Kids Club Interactive Workstation (8 Screens)', () => {
      for (const code of DEPT_13_CODES) {
        it(`renders Dept 13 interactive custody form, action, and drawer links for ${code}`, () => {
          const vnode = renderDept13To16Screen(code);
          const html = renderToHtml(vnode!);
          expect(html).toContain('name="childOrGuestId"');
          expect(html).toContain('name="guardianWristbandUid"');
          expect(html).toContain('name="custodyAction"');
          expect(html).toContain('value="DUAL_CUSTODIAN_RELEASE"');
          expect(html).toContain('value="CHECK_IN_KIDS_CLUB"');
          expect(html).toContain('value="BOOK_CABANA_SLOT"');
          expect(html).toContain(`⚡ Execute Recreation / Kids Club Custody RPC (${code})`);
          expect(html).toContain('href="/?screen=GX-02&amp;drawer=REC-02&amp;entityId=EQ-101"');
          expect(html).toContain('href="/?screen=GX-04&amp;drawer=REC-05&amp;entityId=BERTH-01"');
          expect(html).toContain(`?screen=${code}&amp;drawer=REC-02`);
          expect(html).toContain(`?screen=${code}&amp;drawer=REC-05`);
        });
      }
    });

    describe('Dept 14: Purchasing, WMS FEFO & Blind Receiving Workstation (11 Screens)', () => {
      for (const code of DEPT_14_CODES) {
        it(`renders Dept 14 WMS 3-way match & FEFO form, action, and drawer links for ${code}`, () => {
          const vnode = renderDept13To16Screen(code);
          const html = renderToHtml(vnode!);
          expect(html).toContain('name="poOrLotId"');
          expect(html).toContain('name="blindCountQty"');
          expect(html).toContain('name="wmsOperation"');
          expect(html).toContain('value="VERIFY_3WAY_MATCH"');
          expect(html).toContain('value="PICK_EARLIEST_FEFO_LOT"');
          expect(html).toContain('value="TRANSFER_INTER_DEPOT"');
          expect(html).toContain(`⚡ Commit WMS FEFO / Blind Receiving Match (${code})`);
          expect(html).toContain(`?screen=${code}&amp;drawer=WMS-01-RFQ`);
          expect(html).toContain(`?screen=${code}&amp;drawer=WMS-03`);
          expect(html).toContain(`?screen=${code}&amp;drawer=WMS-05-CNT`);
          expect(html).toContain(`?screen=${code}&amp;drawer=WMS-06-DSP`);
        });
      }
    });

    describe('Dept 15: Timeshare, Devremülk & HOA Statutory Workstation (14 Screens)', () => {
      for (const code of DEPT_15_CODES) {
        it(`renders Dept 15 Devremülk statutory form, action, and drawer links for ${code}`, () => {
          const vnode = renderDept13To16Screen(code);
          const html = renderToHtml(vnode!);
          expect(html).toContain('name="contractId"');
          expect(html).toContain('name="senetId"');
          expect(html).toContain('name="devremulkAction"');
          expect(html).toContain('value="EXERCISE_14D_CAYMA"');
          expect(html).toContain('value="COLLECT_PROMISSORY_SENET"');
          expect(html).toContain('value="EXECUTE_RENTAL_POOL_MAHSUP"');
          expect(html).toContain('value="CAST_ARSA_PAYI_VOTE"');
          expect(html).toContain('name="arsaPayiShare"');
          expect(html).toContain(`⚡ Execute Devremülk / Senet / HOA Statutory RPC (${code})`);
          expect(html).toContain(`?screen=${code}&amp;drawer=TS-02-CRK`);
          expect(html).toContain(`?screen=${code}&amp;drawer=TS-03-TAPU`);
          expect(html).toContain(`?screen=${code}&amp;drawer=TS-04-CAY`);
          expect(html).toContain(`?screen=${code}&amp;drawer=TS-06-RCI`);
          expect(html).toContain(`?screen=${code}&amp;drawer=TS-11-PRT`);
        });
      }
    });

    describe('Dept 16: Operational Finance, Multi-VKN GİB & Logo Workstation (12 Screens)', () => {
      for (const code of DEPT_16_CODES) {
        it(`renders Dept 16 Multi-VKN finance form, action, and drawer links for ${code}`, () => {
          const vnode = renderDept13To16Screen(code);
          const html = renderToHtml(vnode!);
          expect(html).toContain('name="vknEntityId"');
          expect(html).toContain('value="9990001111"');
          expect(html).toContain('name="invoiceOrVoucherId"');
          expect(html).toContain('name="financeAction"');
          expect(html).toContain('value="DISPATCH_LOGO_REST_BATCH"');
          expect(html).toContain('value="POST_3DATE_KUR_FARKI"');
          expect(html).toContain('value="VERIFY_ANA_KASA_DROP"');
          expect(html).toContain('name="settlementAmountTry"');
          expect(html).toContain(`⚡ Commit Multi-VKN Finance / Logo / GİB RPC (${code})`);
          expect(html).toContain(`?screen=${code}&amp;drawer=FIN-03-REC`);
          expect(html).toContain(`?screen=${code}&amp;drawer=FIN-05-DSP`);
          expect(html).toContain(`?screen=${code}&amp;drawer=FIN-07-KF`);
          expect(html).toContain(`?screen=${code}&amp;drawer=FIN-08-CON`);
          expect(html).toContain(`?screen=${code}&amp;drawer=FIN-11-TAX`);
        });
      }
    });

    it('renders Dept13To16InteractiveWorkbench directly with custom props', () => {
      const vnode13 = <Dept13To16InteractiveWorkbench departmentNumber={13} screenCode="GX-TEST-01" />;
      const html13 = renderToHtml(vnode13);
      expect(html13).toContain('data-testid="interactive-form-GX-TEST-01"');
      expect(html13).toContain('data-testid="submit-action-GX-TEST-01"');
      expect(html13).toContain('⚡ Execute Recreation / Kids Club Custody RPC (GX-TEST-01)');

      const vnode14 = <Dept13To16InteractiveWorkbench departmentNumber={14} screenCode="WMS-TEST-01" />;
      const html14 = renderToHtml(vnode14);
      expect(html14).toContain('data-testid="interactive-form-WMS-TEST-01"');
      expect(html14).toContain('data-testid="submit-action-WMS-TEST-01"');
      expect(html14).toContain('⚡ Commit WMS FEFO / Blind Receiving Match (WMS-TEST-01)');

      const vnode15 = <Dept13To16InteractiveWorkbench departmentNumber={15} screenCode="TS-TEST-01" />;
      const html15 = renderToHtml(vnode15);
      expect(html15).toContain('data-testid="interactive-form-TS-TEST-01"');
      expect(html15).toContain('data-testid="submit-action-TS-TEST-01"');
      expect(html15).toContain('⚡ Execute Devremülk / Senet / HOA Statutory RPC (TS-TEST-01)');

      const vnode16 = <Dept13To16InteractiveWorkbench departmentNumber={16} screenCode="FIN-TEST-01" />;
      const html16 = renderToHtml(vnode16);
      expect(html16).toContain('data-testid="interactive-form-FIN-TEST-01"');
      expect(html16).toContain('data-testid="submit-action-FIN-TEST-01"');
      expect(html16).toContain('⚡ Commit Multi-VKN Finance / Logo / GİB RPC (FIN-TEST-01)');
    });
  });

  describe('Wave 59: Live State-Driven Operational Grids for Depts 13–16', () => {
    it('dynamically renders custom reservations and rooms inside dept13-live-recreation-roster and rec-01-live-custody-grid across Dept 13 screens', () => {
      const liveState = {
        reservations: [
          {
            childId: 'KID-W59-301',
            childName: 'Defne Arslan (72m Junior)',
            roomNumber: '1804',
            guardianWristbandUid: 'WB-EV3-GUARD-991',
            allergen: 'Severe Sesame & Peanut Anaphylaxis — EpiPen Safe #2',
            status: 'DUAL_CUSTODIAN_PIN_LOCKED',
          },
        ],
        rooms: [
          {
            unitId: 'VILLA-REC-208',
            guestName: 'Arslan Family Suite',
            foOccupancyStatus: 'IN_HOUSE_CUSTODY_ACTIVE',
          },
        ],
      };

      for (const code of DEPT_13_CODES) {
        const vnode = renderDept13To16Screen(code, liveState);
        expect(vnode).not.toBeNull();
        const roster = queryByTestId(vnode!, 'dept13-live-recreation-roster');
        expect(roster, `Missing dept13-live-recreation-roster on ${code}`).toBeDefined();

        const html = renderToHtml(roster!);
        expect(html).toContain('KID-W59-301');
        expect(html).toContain('Defne Arslan (72m Junior)');
        expect(html).toContain('WB-EV3-GUARD-991');
        expect(html).toContain('Severe Sesame &amp; Peanut Anaphylaxis');
        expect(html).toContain('VILLA-REC-208');
        expect(html).toContain('Verify Dual-Custodian Pickup PIN');
      }

      // Verify GX-02 also renders rec-01-live-custody-grid inside KidsClubAndRecreationScreen
      const gx02 = renderDept13To16Screen('GX-02', liveState);
      const rec01Grid = queryByTestId(gx02!, 'rec-01-live-custody-grid');
      expect(rec01Grid).toBeDefined();
      expect(renderToHtml(rec01Grid!)).toContain('KID-W59-301');
      expect(renderToHtml(rec01Grid!)).toContain('Defne Arslan (72m Junior)');
      expect(renderToHtml(rec01Grid!)).toContain('data-action="download-pdf-invoice"');
    });

    it('dynamically renders custom FEFO lot and 3-way match records inside dept14-live-wms-fefo-grid across Dept 14 screens', () => {
      const liveState = {
        wmsLots: [
          {
            lotId: 'LOT-FEFO-W59-701',
            itemName: 'Afyon Manda Kaymagi Cold-Chain Batch',
            expiryDate: '2026-11-19 (Earliest FEFO Lot)',
            dockTempCelsius: '2.9',
            matchStatus: '3WAY_MATCHED_ZERO_VARIANCE',
          },
        ],
        folios: [
          {
            folioId: 'PO-MATCH-W59-88',
            payerName: 'Ege Zeytincilik San. A.S.',
            balanceTryString: '19400.00 TRY',
            status: 'GRN_IRSALIYE_RECONCILED',
          },
        ],
      };

      for (const code of DEPT_14_CODES) {
        const vnode = renderDept13To16Screen(code, liveState);
        expect(vnode).not.toBeNull();
        const grid = queryByTestId(vnode!, 'dept14-live-wms-fefo-grid');
        expect(grid, `Missing dept14-live-wms-fefo-grid on ${code}`).toBeDefined();

        const html = renderToHtml(grid!);
        expect(html).toContain('LOT-FEFO-W59-701');
        expect(html).toContain('Afyon Manda Kaymagi Cold-Chain Batch');
        expect(html).toContain('2026-11-19 (Earliest FEFO Lot)');
        expect(html).toContain('PO-MATCH-W59-88');
        expect(html).toContain('19400.00 TRY');
        expect(html).toContain('Execute FEFO Lot Pick');
        expect(html).toContain('Confirm Blind Dock Receiving');
      }
    });

    it('dynamically renders custom devremulkContracts and reservations inside dept15-live-devremulk-senet-grid across Dept 15 screens', () => {
      const liveState = {
        devremulkContracts: [
          {
            contractId: 'CNT-DEV-W59-550',
            buyerName: 'Hakan & Leyla Tekin',
            arsaPayiShare: '240/240000 (Week 28 Red High)',
            senetId: 'SNT-W59-8801',
            senetType: 'NAMA_YAZILI',
            contractAmountTry: '410000.00 TRY',
            coolingOffStatus: 'TKHK_ART50_DAY_06_COOLING_OFF',
          },
        ],
        reservations: [
          {
            reservationId: 'RES-OWNER-W59-12',
            guestName: 'Hakan Tekin (Deed Owner)',
            roomNumber: 'V-14',
            status: 'OWNER_PERIOD_CHECKED_IN',
          },
        ],
      };

      for (const code of DEPT_15_CODES) {
        const vnode = renderDept13To16Screen(code, liveState);
        expect(vnode).not.toBeNull();
        const grid = queryByTestId(vnode!, 'dept15-live-devremulk-senet-grid');
        expect(grid, `Missing dept15-live-devremulk-senet-grid on ${code}`).toBeDefined();

        const html = renderToHtml(grid!);
        expect(html).toContain('CNT-DEV-W59-550');
        expect(html).toContain('Hakan &amp; Leyla Tekin');
        expect(html).toContain('SNT-W59-8801');
        expect(html).toContain('NAMA_YAZILI');
        expect(html).toContain('410000.00 TRY');
        expect(html).toContain('RES-OWNER-W59-12');
        expect(html).toContain('Process TKHK Art. 50 Cayma');
        expect(html).toContain('Download Notary / Cayma Pack PDF');
        expect(html).toContain('data-action="download-pdf-invoice"');
        expect(html).toContain('data-pdf-url="/documents/pdf-download?type=CAYMA_FORM"');
      }
    });

    it('dynamically renders custom folios and outboxQueue inside dept16-live-finance-outbox-grid across Dept 16 screens', () => {
      const liveState = {
        outboxQueue: [
          {
            eventId: 'GIB-ETTN-W59-9001',
            sellerVkn: '9990002222 (Thermal Medical A.S.)',
            channel: 'GIB_EFATURA_CODE_325',
            summary: '3-Date Kur Farki 601/646/656 Verified',
            amountTry: '32000.00 TRY',
            status: 'GIB_SEALED_DELIVERED',
          },
        ],
        folios: [
          {
            folioId: 'FOLIO-FIN-W59-77',
            sellerVkn: '9990001111 (Hotel Ops A.S.)',
            guestName: 'TUI AG Master Settlement',
            kurFarkiAccount: 'TDHP 646 Kambiyo Karlari (+1,420.00 TRY)',
            balanceTryString: '128500.00 TRY',
            status: 'LOGO_REST_SYNCED',
          },
        ],
      };

      for (const code of DEPT_16_CODES) {
        const vnode = renderDept13To16Screen(code, liveState);
        expect(vnode).not.toBeNull();
        const grid = queryByTestId(vnode!, 'dept16-live-finance-outbox-grid');
        expect(grid, `Missing dept16-live-finance-outbox-grid on ${code}`).toBeDefined();

        const html = renderToHtml(grid!);
        expect(html).toContain('GIB-ETTN-W59-9001');
        expect(html).toContain('9990002222 (Thermal Medical A.S.)');
        expect(html).toContain('32000.00 TRY');
        expect(html).toContain('FOLIO-FIN-W59-77');
        expect(html).toContain('TUI AG Master Settlement');
        expect(html).toContain('128500.00 TRY');
        expect(html).toContain('Retry GİB / Logo');
        expect(html).toContain('data-action="gib-retry-doc"');
        expect(html).toContain('Void Document');
        expect(html).toContain('data-action="gib-void-doc"');
        expect(html).toContain('Download UBL-TR Invoice PDF');
        expect(html).toContain('data-action="download-pdf-invoice"');
        expect(html).toContain('data-pdf-url="/documents/pdf-download?type=UBL_EFATURA"');
      }
    });

    it('Wave 69 De-Mulleting: renders live operational grid at Row 1 BEFORE dept-reference-spec-drawer across all 45 screens in Depts 13–16', () => {
      for (const code of DEPT_13_CODES) {
        const html = renderToHtml(renderDept13To16Screen(code)!);
        const liveIdx = html.indexOf('dept13-live-recreation-roster');
        const drawerIdx = html.indexOf('dept-reference-spec-drawer');
        expect(liveIdx, `${code} missing dept13-live-recreation-roster`).toBeGreaterThan(-1);
        expect(drawerIdx, `${code} missing dept-reference-spec-drawer`).toBeGreaterThan(-1);
        expect(liveIdx).toBeLessThan(drawerIdx);
      }

      for (const code of DEPT_14_CODES) {
        const html = renderToHtml(renderDept13To16Screen(code)!);
        const liveIdx = html.indexOf('dept14-live-wms-fefo-grid');
        const drawerIdx = html.indexOf('dept-reference-spec-drawer');
        expect(liveIdx, `${code} missing dept14-live-wms-fefo-grid`).toBeGreaterThan(-1);
        expect(drawerIdx, `${code} missing dept-reference-spec-drawer`).toBeGreaterThan(-1);
        expect(liveIdx).toBeLessThan(drawerIdx);
      }

      for (const code of DEPT_15_CODES) {
        const html = renderToHtml(renderDept13To16Screen(code)!);
        const liveIdx = html.indexOf('dept15-live-devremulk-senet-grid');
        const drawerIdx = html.indexOf('dept-reference-spec-drawer');
        expect(liveIdx, `${code} missing dept15-live-devremulk-senet-grid`).toBeGreaterThan(-1);
        expect(drawerIdx, `${code} missing dept-reference-spec-drawer`).toBeGreaterThan(-1);
        expect(liveIdx).toBeLessThan(drawerIdx);
      }

      for (const code of DEPT_16_CODES) {
        const html = renderToHtml(renderDept13To16Screen(code)!);
        const liveIdx = html.indexOf('dept16-live-finance-outbox-grid');
        const drawerIdx = html.indexOf('dept-reference-spec-drawer');
        expect(liveIdx, `${code} missing dept16-live-finance-outbox-grid`).toBeGreaterThan(-1);
        expect(drawerIdx, `${code} missing dept-reference-spec-drawer`).toBeGreaterThan(-1);
        expect(liveIdx).toBeLessThan(drawerIdx);
      }
    });
  });
});
