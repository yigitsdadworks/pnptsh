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
  renderDept17To20Screen,
  Hr01ShiftRosterAndSgkScreen,
  Hr02DenklestirmeHourBankScreen,
  Hr03APayrollPuantajAndLogoExportScreen,
  Hr03BSalaryAdvanceAndGarnishmentDrawer,
  Hr09SeasonalRecruitmentAndAtsScreen,
  Hr10PersonnelFileZimmetAndShuttleDrawer,
  Hr11LeaveSickReportAndCafeteriaDrawer,
  Hr04StaffDormitoryAndBedMatrixScreen,
  Hr05OccupationalHealthSafetyIsgScreen,
  Hr07TipPoolAndCommissionStudioScreen,
  Hr12DisciplinaryTutanakAndClearanceDrawer,
  Hr08LaborProductivityAndClearanceDrawer,
  App01ResortHomeAndPreArrivalScreen,
  App02BleRoomKeyAndPreCheckInScreen,
  App03ThermalSpaAndSlotBookerScreen,
  App04DevremulkOwnerSelfServiceScreen,
  App05SubFacilityBookingAndFolioCheckoutScreen,
  App06InRoomDiningAndOwnerAidatScreen,
  App08ExpressCheckOutAndConciergeDrawer,
  Cms01MultilingualGuestAppAndIptvScreen,
  Ksk01LobbyKioskAndKeycardDispenserDrawer,
  Sec01MainGateAnprAndIncidentScreen,
  Sec02ContractorGateCustodyAndPatrolDrawer,
  Sec03GuardPatrolAndPerimeterTourScreen,
  Sec04KaleKilitDoorLockAuditAndKeyDrawer,
  Sec05EmergencyEvacuationAndMusterScreen,
  Sec06IncidentReportCctvAndTutanakDrawer,
  Med01InfirmaryTriageAndNarcoticsSafeScreen,
  Web01DirectBookingEngineAndCheckoutScreen,
  Web02PromoCodeAndB2BExtranetDrawer,
  Web03AbandonedCartAndPayByLinkDrawer,
  Mkt01CdpSegmentationAndRfmCampaignScreen,
  Mkt02IysConsentSyncAndBroadcastScreen,
  Mkt03MultiTierLoyaltyAndGiftCardScreen,
  Mkt04HotspotLaw5651AndUpsellScreen,
  Dept17To20InteractiveWorkbench,
} from '../screens/Depts17To20CompleteScreens.js';

import {
  MultiVknFinanceAndGibScreen,
} from '../screens/FinanceAndStatutoryScreens.js';
import {
  CmmsAndUtilityPlantScreen,
  SecurityAnprAndMusterScreen,
  TwoTierPolicyGovernanceScreen,
} from '../screens/EngineeringSecurityAndGovernanceScreens.js';

// Ensure JSX Fragment and types are actively utilized
void Fragment;
const _nodeRef: VNode | null = null;
const _fcRef: FC | null = null;
void _nodeRef;
void _fcRef;

describe('Depts 17 to 20 Complete Screen Suite (35 Canonical Screens)', () => {
  const DEPT_17_SCREEN_CODES = [
    'HR-01',
    'HR-02',
    'HR-03A',
    'HR-03B',
    'HR-09',
    'HR-10',
    'HR-11',
    'HR-04',
    'HR-05',
    'HR-07',
    'HR-12',
    'HR-08',
  ] as const;

  const DEPT_18_SCREEN_CODES = [
    'APP-01',
    'APP-02',
    'APP-03',
    'APP-04',
    'APP-05',
    'APP-06',
    'APP-08',
    'CMS-01',
    'KSK-01',
  ] as const;

  const DEPT_19_SCREEN_CODES = [
    'SEC-01',
    'SEC-02',
    'SEC-03',
    'SEC-04',
    'SEC-05',
    'SEC-06',
    'MED-01',
  ] as const;

  const DEPT_20_SCREEN_CODES = [
    'WEB-01',
    'WEB-02',
    'WEB-03',
    'MKT-01',
    'MKT-02',
    'MKT-03',
    'MKT-04',
  ] as const;

  const ALL_35_CODES = [
    ...DEPT_17_SCREEN_CODES,
    ...DEPT_18_SCREEN_CODES,
    ...DEPT_19_SCREEN_CODES,
    ...DEPT_20_SCREEN_CODES,
  ] as const;

  it('contains exactly 35 canonical screen codes across Depts 17 to 20', () => {
    expect(DEPT_17_SCREEN_CODES.length).toBe(12);
    expect(DEPT_18_SCREEN_CODES.length).toBe(9);
    expect(DEPT_19_SCREEN_CODES.length).toBe(7);
    expect(DEPT_20_SCREEN_CODES.length).toBe(7);
    expect(ALL_35_CODES.length).toBe(35);
    const unique = new Set(ALL_35_CODES);
    expect(unique.size).toBe(35);
  });

  describe('Dispatcher: renderDept17To20Screen', () => {
    it('returns null for unregistered or empty codes', () => {
      expect(renderDept17To20Screen('')).toBeNull();
      expect(renderDept17To20Screen('UNKNOWN-CODE')).toBeNull();
      expect(renderDept17To20Screen('EXEC-01A')).toBeNull(); // Dept 01
      expect(renderDept17To20Screen('PMS-01')).toBeNull(); // Dept 05
      expect(renderDept17To20Screen('FIN-01')).toBeNull(); // Dept 06
      expect(renderDept17To20Screen('FNB-01')).toBeNull(); // Dept 09
      expect(renderDept17To20Screen('ENG-01')).toBeNull(); // Dept 13
    });

    it('renders a dedicated non-null VNode containing data-testid="screen-${code}" for EVERY single one of the 35 codes', () => {
      for (const code of ALL_35_CODES) {
        const vnode = renderDept17To20Screen(code);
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

    it('renders valid semantic HTML for all 35 screens via renderToHtml', () => {
      for (const code of ALL_35_CODES) {
        const vnode = renderDept17To20Screen(code);
        const html = renderToHtml(vnode!);
        expect(html.length).toBeGreaterThan(100);
        expect(html).toContain('screen-header');
        expect(html).toContain(code);
      }
    });
  });

  describe('Department 17 (12 Screens: HR-01, HR-02, HR-03A, HR-03B, HR-09, HR-10, HR-11, HR-04, HR-05, HR-07, HR-12, HR-08)', () => {
    it('renders HR-01 delegating to HrPdksAndKvkkScreen', () => {
      const vnode = <Hr01ShiftRosterAndSgkScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-HR-01"');
      expect(html).toContain('Demand-Driven Shift Roster, Biometric PDKS Turnstile');
      expect(html).toContain('HR-01');
    });

    it('renders HR-02 Denkleştirme Hour Bank delegating to HrPdksAndKvkkScreen', () => {
      const vnode = <Hr02DenklestirmeHourBankScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-HR-02"');
      expect(html).toContain('Law 4857 Art. 63 Tourism 4-Month Denkleştirme');
      expect(html).toContain('HR-02');
    });

    it('renders HR-03A Payroll Puantaj & Logo Bordro Export Studio', () => {
      const vnode = <Hr03APayrollPuantajAndLogoExportScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-HR-03A"');
      expect(html).toContain('November 2026');
      expect(html).toContain('14,720 h / 186 h');
      expect(html).toContain('Export to Logo Bordro Plus (XML)');
      expect(html).toContain('Mehmet Can Demir');
      expect(html).toContain('28,450.00 TRY');
    });

    it('renders HR-03B Salary Advance, Garnishment & USALI Schedule 15 FTE Drawer', () => {
      const vnode = <Hr03BSalaryAdvanceAndGarnishmentDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-HR-03B"');
      expect(html).toContain('148.4 FTE');
      expect(html).toContain('184.50 TRY');
      expect(html).toContain('Afyonkarahisar 2. İcra Dairesi');
      expect(html).toContain('Ayşe Gökçe Yılmaz');
    });

    it('renders HR-09 Seasonal Recruitment & Pre-Day-1 Onboarding Console', () => {
      const vnode = <Hr09SeasonalRecruitmentAndAtsScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-HR-09"');
      expect(html).toContain('84 Candidates');
      expect(html).toContain('Cemre Korkmaz');
      expect(html).toContain('Dispatch SGK İşe Giriş Batch');
    });

    it('renders HR-10 Personnel File, Uniform Zimmet & Staff Shuttle Drawer', () => {
      const vnode = <Hr10PersonnelFileZimmetAndShuttleDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-HR-10"');
      expect(html).toContain('Ni Made Sukreni');
      expect(html).toContain('Route 1: Afyon Merkez - Zafer Square');
      expect(html).toContain('245,000.00 TRY');
    });

    it('renders HR-11 Annual Leave, Sick Leave & Cafeteria Cost Allocation Drawer', () => {
      const vnode = <Hr11LeaveSickReportAndCafeteriaDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-HR-11"');
      expect(html).toContain('1,420 Days');
      expect(html).toContain('384 Meals Served');
      expect(html).toContain('GL 740.01.004');
      expect(html).toContain('17,280.00 TRY');
    });

    it('renders HR-04 Staff Dormitory Bed Matrix & Room Inspection Studio', () => {
      const vnode = <Hr04StaffDormitoryAndBedMatrixScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-HR-04"');
      expect(html).toContain('160 Beds / 40 Rooms');
      expect(html).toContain('0 Clashes Active');
      expect(html).toContain('Room A-101 (Male)');
    });

    it('renders HR-05 Mandatory Occupational Health & Safety (İSG 6331) Matrix Studio', () => {
      const vnode = <Hr05OccupationalHealthSafetyIsgScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-HR-05"');
      expect(html).toContain('482 Days');
      expect(html).toContain('MEB Gıda Hijyen Eğitimi');
      expect(html).toContain('TSSF Gümüş Bröve Cankurtaran');
    });

    it('renders HR-07 Tip-Pool, Upsell Incentive & Spa Commission Distribution Console', () => {
      const vnode = <Hr07TipPoolAndCommissionStudioScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-HR-07"');
      expect(html).toContain('164,200.00 TRY');
      expect(html).toContain('24,800.00 TRY');
      expect(html).toContain('38,500.00 TRY');
      expect(html).toContain('NET_TO_GROSS');
    });

    it('renders HR-12 Employee Self-Service, Disciplinary Tutanak & Clearance Drawer', () => {
      const vnode = <Hr12DisciplinaryTutanakAndClearanceDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-HR-12"');
      expect(html).toContain('3 Tutanak Open');
      expect(html).toContain('Ali Vural');
      expect(html).toContain('CLEARANCE_IN_PROGRESS');
    });

    it('renders HR-08 Labor-Productivity & Labor Cost vs Budget Analyzer', () => {
      const vnode = <Hr08LaborProductivityAndClearanceDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-HR-08"');
      expect(html).toContain('0.82 h / Room');
      expect(html).toContain('18.4 min / Cover');
      expect(html).toContain('GRADE A (EXCEEDING)');
    });
  });

  describe('Department 18 (9 Screens: APP-01, APP-02, APP-03, APP-04, APP-05, APP-06, APP-08, CMS-01, KSK-01)', () => {
    it('renders APP-01 SuperApp Home delegating to GuestAndOwnerSuperAppScreen', () => {
      const vnode = <App01ResortHomeAndPreArrivalScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-APP-01"');
      expect(html).toContain('White-Label Resort Home, Interactive Campus Map');
    });

    it('renders APP-02 BLE Mobile Room Key delegating to GuestAndOwnerSuperAppScreen', () => {
      const vnode = <App02BleRoomKeyAndPreCheckInScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-APP-02"');
      expect(html).toContain('Mobile Express Pre-Check-In, ID Scan');
    });

    it('renders APP-03 Thermal Spa Booker delegating to GuestAndOwnerSuperAppScreen', () => {
      const vnode = <App03ThermalSpaAndSlotBookerScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-APP-03"');
      expect(html).toContain('Digital Key, Live Multi-Window Folio');
    });

    it('renders APP-04 Devremülk Owner Portal delegating to GuestAndOwnerSuperAppScreen', () => {
      const vnode = <App04DevremulkOwnerSelfServiceScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-APP-04"');
      expect(html).toContain('Timeshare (Devremülk) &amp; Residence Owner Self-Service Portal');
    });

    it('renders APP-05 Sub-Facility Slot Booking delegating to GuestAndOwnerSuperAppScreen', () => {
      const vnode = <App05SubFacilityBookingAndFolioCheckoutScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-APP-05"');
      expect(html).toContain('Sub-Facility Slot Booking (Spa, Private Baths');
    });

    it('renders APP-06 In-Room Dining & Aidat delegating to GuestAndOwnerSuperAppScreen', () => {
      const vnode = <App06InRoomDiningAndOwnerAidatScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-APP-06"');
      expect(html).toContain('In-Room Dining, Cabana QR Ordering');
    });

    it('renders APP-08 Express Check-Out & WhatsApp Concierge Drawer', () => {
      const vnode = <App08ExpressCheckOutAndConciergeDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-APP-08"');
      expect(html).toContain('34 Settled');
      expect(html).toContain('Prof. Dr. İrem Çelik (Room 402)');
      expect(html).toContain('BUGGY #3 (ETA 3m)');
    });

    it('renders CMS-01 Multilingual Guest App, Smart IPTV & Signage Studio', () => {
      const vnode = <Cms01MultilingualGuestAppAndIptvScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-CMS-01"');
      expect(html).toContain('240 TV Units');
      expect(html).toContain('TR / EN / DE / RU / AR (RTL)');
      expect(html).toContain('Hoş Geldiniz Sayın Prof. Dr. İrem Çelik');
    });

    it('renders KSK-01 Lobby Self-Service Check-In Kiosk Drawer', () => {
      const vnode = <Ksk01LobbyKioskAndKeycardDispenserDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-KSK-01"');
      expect(html).toContain('KSK-LOBBY-01 &amp; 02');
      expect(html).toContain('184 / 200 Cards');
      expect(html).toContain('Elena Petrova');
    });
  });

  describe('Department 19 (7 Screens: SEC-01, SEC-02, SEC-03, SEC-04, SEC-05, SEC-06, MED-01)', () => {
    it('renders SEC-01 Main Gate ANPR delegating to SecurityAnprAndMusterScreen', () => {
      const vnode = <Sec01MainGateAnprAndIncidentScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-SEC-01"');
      expect(html).toContain('Security Incident, Accident, Witness');
    });

    it('renders SEC-02 Contractor, Delivery Truck & Gate Custody Drawer', () => {
      const vnode = <Sec02ContractorGateCustodyAndPatrolDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-SEC-02"');
      expect(html).toContain('18 On-Site');
      expect(html).toContain('Termal Tesisat Ltd. Şti.');
      expect(html).toContain('Pınar Süt &amp; Et A.Ş.');
    });

    it('renders SEC-03 Guard Patrol Forest Perimeter Tour & Dispatch Console', () => {
      const vnode = <Sec03GuardPatrolAndPerimeterTourScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-SEC-03"');
      expect(html).toContain('6 Guards Active');
      expect(html).toContain('24 BLE / NFC Tags');
      expect(html).toContain('Tour 1: North Forest &amp; Fence');
    });

    it('renders SEC-04 Kale Kilit Door Lock Audit & Master Key Drawer', () => {
      const vnode = <Sec04KaleKilitDoorLockAuditAndKeyDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-SEC-04"');
      expect(html).toContain('Presidential Villa 1601');
      expect(html).toContain('UID-4491-HK');
      expect(html).toContain('14 Doors Read');
    });

    it('renders SEC-05 Emergency Evacuation & Muster Board delegating to SecurityAnprAndMusterScreen', () => {
      const vnode = <Sec05EmergencyEvacuationAndMusterScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-SEC-05"');
      expect(html).toContain('Emergency Building Evacuation &amp; Accessibility Muster Roster');
    });

    it('renders SEC-06 Incident Report, CCTV Bookmark & Tutanak Drawer', () => {
      const vnode = <Sec06IncidentReportCctvAndTutanakDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-SEC-06"');
      expect(html).toContain('INC-2026-042');
      expect(html).toContain('Gazlıgöl Jandarma Karakolu');
      expect(html).toContain('sha256-e3b0c442');
    });

    it('renders MED-01 Resort Infirmary Triage delegating to MedicalFtrAndHealthTourismScreen', () => {
      const vnode = <Med01InfirmaryTriageAndNarcoticsSafeScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-MED-01"');
      expect(html).toContain('Resort Infirmary (Revir) First-Aid');
    });
  });

  describe('Department 20 (7 Screens: WEB-01, WEB-02, WEB-03, MKT-01, MKT-02, MKT-03, MKT-04)', () => {
    it('renders WEB-01 Direct Booking Engine & Checkout Studio', () => {
      const vnode = <Web01DirectBookingEngineAndCheckoutScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-WEB-01"');
      expect(html).toContain('48.5% Direct');
      expect(html).toContain('1,845,000.00 TRY');
      expect(html).toContain('Thermal Cure &amp; Half-Board Package');
    });

    it('renders WEB-02 Promo Code & B2B Travel Agency Extranet Drawer', () => {
      const vnode = <Web02PromoCodeAndB2BExtranetDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-WEB-02"');
      expect(html).toContain('TERMAL-SEMA-2026');
      expect(html).toContain('284,000.00 TRY');
      expect(html).toContain('KOCATEPE-CORP');
    });

    it('renders WEB-03 Abandoned Cart Recovery & Pay-by-Link Drawer', () => {
      const vnode = <Web03AbandonedCartAndPayByLinkDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-WEB-03"');
      expect(html).toContain('64 Carts');
      expect(html).toContain('18,500.00 TRY');
      expect(html).toContain('National Orthopedic &amp; Balneology Congress 2026');
    });

    it('renders MKT-01 Hospitality CDP Segmentation & RFM Campaign Studio', () => {
      const vnode = <Mkt01CdpSegmentationAndRfmCampaignScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-MKT-01"');
      expect(html).toContain('28,450 Profiles');
      expect(html).toContain('Thermal Balneotherapy Regulars');
      expect(html).toContain('640,000.00 TRY');
    });

    it('renders MKT-02 İYS Commercial Consent Sync & Broadcast Studio', () => {
      const vnode = <Mkt02IysConsentSyncAndBroadcastScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-MKT-02"');
      expect(html).toContain('İYS #884920');
      expect(html).toContain('24,120 Approvals');
      expect(html).toContain('0.00 TRY Risk');
    });

    it('renders MKT-03 Multi-Tier Loyalty & Gift Card Studio', () => {
      const vnode = <Mkt03MultiTierLoyaltyAndGiftCardScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-MKT-03"');
      expect(html).toContain('6,840 Members');
      expect(html).toContain('428,000.00 TRY');
      expect(html).toContain('GC-2026-081');
    });

    it('renders MKT-04 Law 5651 Hotspot Authentication & Upsell Screen', () => {
      const vnode = <Mkt04HotspotLaw5651AndUpsellScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-MKT-04"');
      expect(html).toContain('584 Devices');
      expect(html).toContain('TÜBİTAK Signed');
      expect(html).toContain('Sultan Aile Banyosu Özel Seansı');
      expect(html).toContain('1,200.00 TRY / Seans');
    });
  });

  describe('Wave 25: Interactive Workstations for Depts 17–20 (All 35 Screens)', () => {
    it('verifies that EVERY single one of the 35 screens renders data-rpc-form="true", controls, actions, and drawer links', () => {
      expect(ALL_35_CODES.length).toBe(35);

      for (const code of ALL_35_CODES) {
        const vnode = renderDept17To20Screen(code);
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
        expect(html, `${code} missing contextual drawer ?screen= link`).toContain(`?screen=${code}`);
        expect(html, `${code} missing contextual drawer &drawer= link`).toContain('drawer=');
      }
    });

    it('verifies standalone rendering of Dept17To20InteractiveWorkbench for each department', () => {
      // Dept 17
      const vnode17 = <Dept17To20InteractiveWorkbench departmentNumber={17} screenCode="HR-01" />;
      const html17 = renderToHtml(vnode17);
      expect(html17).toContain('data-testid="interactive-form-HR-01"');
      expect(html17).toContain('name="employeeId"');
      expect(html17).toContain('name="hrAction"');
      expect(html17).toContain('name="weeklyHoursWorked"');

      // Dept 18
      const vnode18 = <Dept17To20InteractiveWorkbench departmentNumber={18} screenCode="APP-01" />;
      const html18 = renderToHtml(vnode18);
      expect(html18).toContain('data-testid="interactive-form-APP-01"');
      expect(html18).toContain('name="wristbandOrStayId"');
      expect(html18).toContain('name="superAppAction"');
      expect(html18).toContain('name="topUpAmountTry"');

      // Dept 19
      const vnode19 = <Dept17To20InteractiveWorkbench departmentNumber={19} screenCode="SEC-01" />;
      const html19 = renderToHtml(vnode19);
      expect(html19).toContain('data-testid="interactive-form-SEC-01"');
      expect(html19).toContain('name="plateOrBadgeNo"');
      expect(html19).toContain('name="securityAction"');
      expect(html19).toContain('name="musterZoneCode"');

      // Dept 20
      const vnode20 = <Dept17To20InteractiveWorkbench departmentNumber={20} screenCode="WEB-01" />;
      const html20 = renderToHtml(vnode20);
      expect(html20).toContain('data-testid="interactive-form-WEB-01"');
      expect(html20).toContain('name="cartOrPromoCode"');
      expect(html20).toContain('name="ibeAction"');
      expect(html20).toContain('name="bookingTotalTry"');
    });

    describe('Dept 17 Human Resources, PDKS & Denkleştirme Form Controls & Drawers (12 Screens)', () => {
      for (const code of DEPT_17_SCREEN_CODES) {
        it(`renders Dept 17 interactive form, actions, and drawer links for ${code}`, () => {
          const vnode = renderDept17To20Screen(code);
          const html = renderToHtml(vnode!);
          expect(html).toContain('name="employeeId"');
          expect(html).toContain('defaultValue="EMP-101"');
          expect(html).toContain('name="hrAction"');
          expect(html).toContain('value="VERIFY_SGK_AND_CLOCK_IN"');
          expect(html).toContain('value="COMPUTE_DENKLESTIRME_BANK"');
          expect(html).toContain('value="ALLOCATE_LOJMAN_BED"');
          expect(html).toContain('name="weeklyHoursWorked"');
          expect(html).toContain('defaultValue="48.5"');
          expect(html).toContain(`⚡ Execute HR / SGK / Denkleştirme RPC (${code})`);
          expect(html).toContain(`?screen=${code}&amp;drawer=HR-02`);
          expect(html).toContain(`?screen=${code}&amp;drawer=HR-05`);
          expect(html).toContain(`?screen=${code}&amp;drawer=HR-08`);
          expect(html).toContain(`?screen=${code}&amp;drawer=HR-10`);
          expect(html).toContain('href="/?screen=HR-01&amp;drawer=HR-02&amp;entityId=EMP-101"');
          expect(html).toContain('href="/?screen=HR-01&amp;drawer=HR-05&amp;entityId=GARN-01"');
          expect(html).toContain('href="/?screen=HR-01&amp;drawer=HR-08&amp;entityId=EXIT-01"');
          expect(html).toContain('href="/?screen=HR-01&amp;drawer=HR-10&amp;entityId=ISG-01"');
        });
      }
    });

    describe('Dept 18 Guest & Owner Mobile SuperApp & Lobby Kiosk Form Controls & Drawers (9 Screens)', () => {
      for (const code of DEPT_18_SCREEN_CODES) {
        it(`renders Dept 18 interactive form, actions, and drawer links for ${code}`, () => {
          const vnode = renderDept17To20Screen(code);
          const html = renderToHtml(vnode!);
          expect(html).toContain('name="wristbandOrStayId"');
          expect(html).toContain('defaultValue="WB-MIFARE-01"');
          expect(html).toContain('name="superAppAction"');
          expect(html).toContain('value="TOP_UP_WRISTBAND_WALLET"');
          expect(html).toContain('value="ISSUE_BLE_MOBILE_KEY"');
          expect(html).toContain('value="KIOSK_MRZ_SELF_CHECKIN"');
          expect(html).toContain('name="topUpAmountTry"');
          expect(html).toContain('defaultValue="2000.00"');
          expect(html).toContain(`⚡ Dispatch Guest SuperApp / Kiosk RPC (${code})`);
          expect(html).toContain(`?screen=${code}&amp;drawer=APP-04`);
          expect(html).toContain(`?screen=${code}&amp;drawer=APP-05`);
          expect(html).toContain(`?screen=${code}&amp;drawer=APP-07`);
          expect(html).toContain(`?screen=${code}&amp;drawer=KSK-02`);
          expect(html).toContain('href="/?screen=APP-01&amp;drawer=APP-04&amp;entityId=WB-MIFARE-01"');
          expect(html).toContain('href="/?screen=APP-01&amp;drawer=APP-05&amp;entityId=WB-MIFARE-01"');
          expect(html).toContain('href="/?screen=APP-01&amp;drawer=APP-07&amp;entityId=WB-MIFARE-01"');
          expect(html).toContain('href="/?screen=APP-01&amp;drawer=KSK-02&amp;entityId=WB-MIFARE-01"');
        });
      }
    });

    describe('Dept 19 Campus Security, ANPR & Emergency Muster Form Controls & Drawers (7 Screens)', () => {
      for (const code of DEPT_19_SCREEN_CODES) {
        it(`renders Dept 19 interactive form, actions, and drawer links for ${code}`, () => {
          const vnode = renderDept17To20Screen(code);
          const html = renderToHtml(vnode!);
          expect(html).toContain('name="plateOrBadgeNo"');
          expect(html).toContain('defaultValue="34 PNH 2026"');
          expect(html).toContain('name="securityAction"');
          expect(html).toContain('value="LOG_ANPR_GATE_PASSAGE"');
          expect(html).toContain('value="TRIGGER_EMERGENCY_MUSTER"');
          expect(html).toContain('value="VERIFY_CONTRACTOR_ISG_PERMIT"');
          expect(html).toContain('name="musterZoneCode"');
          expect(html).toContain('defaultValue="MUSTER-ZONE-A"');
          expect(html).toContain(`⚡ Execute Campus Security / ANPR / Muster RPC (${code})`);
          expect(html).toContain(`?screen=${code}&amp;drawer=SEC-02`);
          expect(html).toContain(`?screen=${code}&amp;drawer=SEC-04`);
          expect(html).toContain(`?screen=${code}&amp;drawer=SEC-06`);
          expect(html).toContain('href="/?screen=SEC-01&amp;drawer=SEC-02&amp;entityId=34-PNH-2026"');
          expect(html).toContain('href="/?screen=SEC-01&amp;drawer=SEC-04&amp;entityId=34-PNH-2026"');
          expect(html).toContain('href="/?screen=SEC-01&amp;drawer=SEC-06&amp;entityId=34-PNH-2026"');
        });
      }
    });

    describe('Dept 20 Direct Web Booking Engine IBE & 3D-Secure Form Controls & Drawers (7 Screens)', () => {
      for (const code of DEPT_20_SCREEN_CODES) {
        it(`renders Dept 20 interactive form, actions, and drawer links for ${code}`, () => {
          const vnode = renderDept17To20Screen(code);
          const html = renderToHtml(vnode!);
          expect(html).toContain('name="cartOrPromoCode"');
          expect(html).toContain('defaultValue="SUMMER2026VIP"');
          expect(html).toContain('name="ibeAction"');
          expect(html).toContain('value="CHECKOUT_3DS2_INSTALLMENT"');
          expect(html).toContain('value="VALIDATE_PROMO_AND_CHILD_AGE"');
          expect(html).toContain('value="UPLOAD_PLANNER_ROOMING_LIST"');
          expect(html).toContain('name="bookingTotalTry"');
          expect(html).toContain('defaultValue="24500.00"');
          expect(html).toContain(`⚡ Commit Direct IBE / 3D-Secure Booking RPC (${code})`);
          expect(html).toContain(`?screen=${code}&amp;drawer=IBE-02`);
          expect(html).toContain(`?screen=${code}&amp;drawer=IBE-03`);
          expect(html).toContain('href="/?screen=WEB-01&amp;drawer=IBE-02&amp;entityId=SUMMER2026VIP"');
          expect(html).toContain('href="/?screen=WEB-01&amp;drawer=IBE-03&amp;entityId=SUMMER2026VIP"');
        });
      }
    });
  });

  describe('Wave 59: Live State-Driven Operational Grids (Depts 17–20, 32 RPT-* Families & Finance/Engineering Outbox)', () => {
    it('renders dept17-live-hr-pdks-grid populated from liveState.hkTasks and liveState.rooms with Verify SGK & Clock-In Staff buttons', () => {
      const vnode = renderDept17To20Screen('HR-01', {
        revision: 42,
        businessDate: '2026-11-16',
        hkTasks: [
          {
            taskId: 'HK-PDKS-901',
            attendantName: 'Zeynep Karaca (Senior Attendant)',
            unitNumber: '408',
            cleaningStage: 'INSPECTED_READY',
            denklestirmeHours: '+12.5h Bank',
            sgkStatus: 'SGK_4A_VERIFIED',
          },
        ],
        rooms: [
          {
            unitNumber: '512',
            attendantId: 'HK-ATT-BURAK',
            foOccupancyStatus: 'OCCUPIED_STAYOVER',
            hkConditionStatus: 'CLEAN',
          },
        ],
      });
      expect(vnode).not.toBeNull();
      const html = renderToHtml(vnode!);
      expect(html).toContain('data-testid="dept17-live-hr-pdks-grid"');
      expect(html).toContain('HK-PDKS-901');
      expect(html).toContain('Zeynep Karaca (Senior Attendant)');
      expect(html).toContain('HK-ATT-BURAK');
      expect(html).toContain('Verify SGK &amp; Clock-In Staff');
      expect(queryByTestId(vnode!, 'dept17-live-hr-pdks-grid')).toBeDefined();
    });

    it('renders dept18-live-owner-assembly-grid populated from liveState.devremulkContracts, reservations, and folios with KMK Art. 31 & Gider Pusulası 041 buttons', () => {
      const vnode = renderDept17To20Screen('APP-04', {
        revision: 43,
        businessDate: '2026-11-16',
        devremulkContracts: [
          {
            contractId: 'DVM-CNT-2026-77',
            buyerFullName: 'Prof. Dr. Orhan Velioğlu',
            unitNumber: 'Villa 1502',
            periodWeek: 'Week 29 Red',
            aidatAmountTry: '18,200.00 TRY',
          },
        ],
        reservations: [
          {
            reservationId: 'RES-OWN-881',
            guestName: 'Selma Velioğlu',
            assignedUnitId: '1502',
            folioBalanceTry: '6,400.00 TRY',
          },
        ],
        folios: [
          {
            folioId: 'FOL-AIDAT-992',
            holderName: 'Velioğlu Family Trust',
            balanceFormatted: '3,200.00 TRY',
          },
        ],
      });
      expect(vnode).not.toBeNull();
      const html = renderToHtml(vnode!);
      expect(html).toContain('data-testid="dept18-live-owner-assembly-grid"');
      expect(html).toContain('DVM-CNT-2026-77');
      expect(html).toContain('Prof. Dr. Orhan Velioğlu');
      expect(html).toContain('RES-OWN-881');
      expect(html).toContain('FOL-AIDAT-992');
      expect(html).toContain('Cast KMK Art. 31 Vote');
      expect(html).toContain('Download Gider Pusulası (Code 041) PDF');
      expect(html).toContain('data-action="download-pdf-invoice"');
      expect(html).toContain('data-pdf-url="/documents/pdf-download?type=GIDER_PUSULASI_041"');
      expect(queryByTestId(vnode!, 'dept18-live-owner-assembly-grid')).toBeDefined();
    });

    it('renders dept19-live-security-muster-grid populated from liveState.reservations, rooms, and outboxQueue', () => {
      const vnode = renderDept17To20Screen('SEC-05', {
        revision: 44,
        businessDate: '2026-11-16',
        reservations: [
          {
            reservationId: 'RES-SEC-501',
            guestName: 'Ambassador Timur Erdem',
            licensePlate: '06 DIP 2026',
            buildingBlock: 'Block C1 VIP Villas',
            assignedUnitId: '1604',
            kbsStatus: 'JANDARMA_KBS_VERIFIED',
          },
        ],
        rooms: [
          {
            unitNumber: '1605',
            guestName: 'Leyla Erdem',
            buildingBlock: 'Block C1 VIP Villas',
          },
        ],
        outboxQueue: [
          {
            eventId: 'KBS-EVT-771',
            summary: 'Dual KBS XML Batch #771 Dispatched',
            status: 'TRANSMITTED_ACK',
          },
        ],
      });
      expect(vnode).not.toBeNull();
      const html = renderToHtml(vnode!);
      expect(html).toContain('data-testid="dept19-live-security-muster-grid"');
      expect(html).toContain('Ambassador Timur Erdem');
      expect(html).toContain('06 DIP 2026');
      expect(html).toContain('Block C1 VIP Villas');
      expect(html).toContain('KBS-EVT-771');
      expect(queryByTestId(vnode!, 'dept19-live-security-muster-grid')).toBeDefined();
    });

    it('renders dept20-live-marketing-crm-grid populated from liveState.reservations', () => {
      const vnode = renderDept17To20Screen('MKT-01', {
        revision: 45,
        businessDate: '2026-11-16',
        reservations: [
          {
            reservationId: 'RES-CDP-301',
            guestName: 'Dr. Helena Vance',
            assignedUnitId: '304',
            vipTier: 'DIAMOND_AMBASSADOR',
            iysConsent: 'IYS_VERIFIED_OPT_IN',
            npsScore: 'NPS 10/10 — Thermal Cure Promoter',
          },
        ],
      });
      expect(vnode).not.toBeNull();
      const html = renderToHtml(vnode!);
      expect(html).toContain('data-testid="dept20-live-marketing-crm-grid"');
      expect(html).toContain('RES-CDP-301');
      expect(html).toContain('Dr. Helena Vance');
      expect(html).toContain('DIAMOND_AMBASSADOR');
      expect(html).toContain('IYS_VERIFIED_OPT_IN');
      expect(queryByTestId(vnode!, 'dept20-live-marketing-crm-grid')).toBeDefined();
    });

    it('renders rpt-live-consolidated-report-grid across all 32 RPT-* report families with liveState metrics and PDF 1.4 export buttons', () => {
      for (let i = 1; i <= 32; i += 1) {
        const code = `RPT-${String(i).padStart(2, '0')}`;
        const vnode = renderDept17To20Screen(code, {
          revision: 50 + i,
          businessDate: '2026-11-16',
          rooms: [{ unitNumber: '101', foOccupancyStatus: 'OCCUPIED' }],
          reservations: [{ reservationId: `RES-RPT-${i}`, guestName: `Report Guest ${i}` }],
          folios: [{ folioId: `FOL-RPT-${i}`, balanceFormatted: '14,200.00 TRY' }],
          posChecks: [{ checkId: `POS-RPT-${i}`, grossAmountTry: '950.00 TRY' }],
          hkTasks: [{ taskId: `HK-RPT-${i}`, attendantId: 'ATT-01' }],
          outboxQueue: [{ eventId: `OB-RPT-${i}`, eventType: 'NIGHT_AUDIT_SNAP' }],
        });
        expect(vnode, `Expected non-null VNode for ${code}`).not.toBeNull();
        const html = renderToHtml(vnode!);
        expect(html).toContain(`data-testid="screen-${code}"`);
        expect(html).toContain('data-testid="rpt-live-consolidated-report-grid"');
        expect(html).toContain(`RES-RPT-${i}`);
        expect(html).toContain(`FOL-RPT-${i}`);
        expect(html).toContain(`POS-RPT-${i}`);
        expect(html).toContain(`HK-RPT-${i}`);
        expect(html).toContain(`OB-RPT-${i}`);
        expect(html).toContain('Download Statutory Report (PDF 1.4)');
        expect(html).toContain('Export Report Snapshot');
        expect(html).toContain(`data-pdf-url="/documents/pdf-download?type=NIGHT_AUDIT_PACK&amp;id=${code}"`);
      }
    });

    it('wires row-specific GİB Retry/Void/PDF actions and merges liveState.outboxQueue in FIN-01 MultiVknFinanceAndGibScreen', () => {
      const tree = (
        <MultiVknFinanceAndGibScreen
          liveState={{
            outboxQueue: [
              {
                id: 'GIB-LIVE-999',
                ettn: '11112222-3333-4444-5555-666677778888',
                docNo: 'TRM202600009999',
                recipientTitle: 'Anadolu Termal Acentesi A.Ş.',
                amountFormatted: '92,400.00 TRY',
                status: 'FAILED_RETRYABLE',
              },
            ],
          }}
        />
      );
      const html = renderToHtml(tree);
      expect(html).toContain('data-testid="fin-01-gib-outbox-table"');
      expect(html).toContain('TRM202600009999');
      expect(html).toContain('Anadolu Termal Acentesi A.Ş.');
      expect(html).toContain('data-action="gib-retry-doc"');
      expect(html).toContain('data-action="gib-void-doc"');
      expect(html).toContain('data-ettn="11112222-3333-4444-5555-666677778888"');
      expect(html).toContain('data-doc-id="TRM202600009999"');
      expect(html).toContain('data-pdf-url="/documents/pdf-download?type=UBL_EFATURA&amp;id=TRM202600009999"');
    });

    it('renders structured live tables and PDF buttons in ENG-01, SEC-01, and EXEC-03 screens', () => {
      const engTree = (
        <CmmsAndUtilityPlantScreen
          liveState={{
            cmmsWorkOrders: [
              {
                workOrderId: 'WO-LIVE-909',
                location: 'Geothermal Well #4',
                title: 'Primary Heat Exchanger Descaling',
                priority: 'CRITICAL',
              },
            ],
          }}
        />
      );
      const engHtml = renderToHtml(engTree);
      expect(engHtml).toContain('data-testid="eng-01-live-workorders-table"');
      expect(engHtml).toContain('WO-LIVE-909');
      expect(engHtml).toContain('data-pdf-url="/documents/pdf-download?type=CMMS_WORK_ORDER&amp;id=WO-LIVE-909"');

      const secTree = (
        <SecurityAnprAndMusterScreen
          liveState={{
            reservations: [
              {
                reservationId: 'MST-LIVE-701',
                guestName: 'General Kemal Arslan',
                buildingBlock: 'Heliport Villa 101',
              },
            ],
          }}
        />
      );
      const secHtml = renderToHtml(secTree);
      expect(secHtml).toContain('data-testid="sec-01-live-muster-table"');
      expect(secHtml).toContain('MST-LIVE-701');
      expect(secHtml).toContain('General Kemal Arslan');
      expect(secHtml).toContain('data-pdf-url="/documents/pdf-download?type=EMERGENCY_MUSTER_ROLL&amp;id=MST-LIVE-701"');

      const execTree = (
        <TwoTierPolicyGovernanceScreen
          liveState={{
            outboxQueue: [
              {
                eventId: 'MC-GOV-808',
                eventType: 'MAKER_CHECKER_PROPOSAL',
                summary: 'High-Value Rebate Approval Proposal',
                status: 'PENDING_2FA_APPROVAL',
              },
            ],
          }}
        />
      );
      const execHtml = renderToHtml(execTree);
      expect(execHtml).toContain('data-testid="exec-03-live-governance-table"');
      expect(execHtml).toContain('MC-GOV-808');
      expect(execHtml).toContain('High-Value Rebate Approval Proposal');
      expect(execHtml).toContain('data-pdf-url="/documents/pdf-download?type=NIGHT_AUDIT_PACK&amp;id=MC-GOV-808"');
    });

    it('Wave 69 De-Mulleting: renders live operational grid at Row 1 BEFORE dept-reference-spec-drawer across all 35 screens in Depts 17–20 and all 32 RPT-* report families', () => {
      for (const code of DEPT_17_SCREEN_CODES) {
        const html = renderToHtml(renderDept17To20Screen(code)!);
        const liveIdx = html.indexOf('dept17-live-hr-pdks-grid');
        const drawerIdx = html.indexOf('dept-reference-spec-drawer');
        expect(liveIdx, `${code} missing dept17-live-hr-pdks-grid`).toBeGreaterThan(-1);
        expect(drawerIdx, `${code} missing dept-reference-spec-drawer`).toBeGreaterThan(-1);
        expect(liveIdx).toBeLessThan(drawerIdx);
      }

      for (const code of DEPT_18_SCREEN_CODES) {
        const html = renderToHtml(renderDept17To20Screen(code)!);
        const liveIdx = html.indexOf('dept18-live-owner-assembly-grid');
        const drawerIdx = html.indexOf('dept-reference-spec-drawer');
        expect(liveIdx, `${code} missing dept18-live-owner-assembly-grid`).toBeGreaterThan(-1);
        expect(drawerIdx, `${code} missing dept-reference-spec-drawer`).toBeGreaterThan(-1);
        expect(liveIdx).toBeLessThan(drawerIdx);
      }

      for (const code of DEPT_19_SCREEN_CODES) {
        const html = renderToHtml(renderDept17To20Screen(code)!);
        const liveIdx = html.indexOf('dept19-live-security-muster-grid');
        const drawerIdx = html.indexOf('dept-reference-spec-drawer');
        expect(liveIdx, `${code} missing dept19-live-security-muster-grid`).toBeGreaterThan(-1);
        expect(drawerIdx, `${code} missing dept-reference-spec-drawer`).toBeGreaterThan(-1);
        expect(liveIdx).toBeLessThan(drawerIdx);
      }

      for (const code of DEPT_20_SCREEN_CODES) {
        const html = renderToHtml(renderDept17To20Screen(code)!);
        const liveIdx = html.indexOf('dept20-live-marketing-crm-grid');
        const drawerIdx = html.indexOf('dept-reference-spec-drawer');
        expect(liveIdx, `${code} missing dept20-live-marketing-crm-grid`).toBeGreaterThan(-1);
        expect(drawerIdx, `${code} missing dept-reference-spec-drawer`).toBeGreaterThan(-1);
        expect(liveIdx).toBeLessThan(drawerIdx);
      }

      for (let i = 1; i <= 32; i += 1) {
        const code = `RPT-${String(i).padStart(2, '0')}`;
        const html = renderToHtml(renderDept17To20Screen(code)!);
        const liveIdx = html.indexOf('rpt-live-consolidated-report-grid');
        const drawerIdx = html.indexOf('dept-reference-spec-drawer');
        expect(liveIdx, `${code} missing rpt-live-consolidated-report-grid`).toBeGreaterThan(-1);
        expect(drawerIdx, `${code} missing dept-reference-spec-drawer`).toBeGreaterThan(-1);
        expect(liveIdx).toBeLessThan(drawerIdx);
      }

      // Verify specialized report titles on RPT-01, RPT-05, RPT-12, RPT-20
      expect(renderToHtml(renderDept17To20Screen('RPT-01')!)).toContain('Manager Flash');
      expect(renderToHtml(renderDept17To20Screen('RPT-05')!)).toContain('KBS Police Reconciliation');
      expect(renderToHtml(renderDept17To20Screen('RPT-12')!)).toContain('USALI P&amp;L');
      expect(renderToHtml(renderDept17To20Screen('RPT-20')!)).toContain('Devremülk Senet Aging');

      // Verify MED-01 renders med-01-live-13l-dossier-grid & HBYS HL7/FHIR banner before med-04-revir-triage
      const med01Html = renderToHtml(renderDept17To20Screen('MED-01')!);
      expect(med01Html).toContain('data-testid="med-01-hbys-hl7-fhir-banner"');
      expect(med01Html.indexOf('med-01-live-13l-dossier-grid')).toBeLessThan(
        med01Html.indexOf('med-04-revir-triage'),
      );
    });
  });
});
