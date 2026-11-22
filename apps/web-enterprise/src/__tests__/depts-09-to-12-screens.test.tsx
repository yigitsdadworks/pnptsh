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
  renderDept09To12Screen,
  Dept09To12InteractiveWorkbench,
  Fnb01TouchPosScreen,
  Fnb10HostReservationScreen,
  Fnb03RetailAndWaiterPadScreen,
  Fnb06BarPourAndSettlementScreen,
  Fnb07RoomServiceDeliveryScreen,
  Fnb09ArcadeConcessionLeasingScreen,
  Fnb11MenuAndFlowMeterScreen,
  Fnb12ZReportChargebackDrawer,
  Fnb13CostPerGuestAndMarketScreen,
  Fnb02KitchenDisplayScreen,
  Wms10KitchenPrepPlannerScreen,
  Fnb05BuffetAllergyMonitorScreen,
  Wms05RecipeBomMenuEngScreen,
  Wms06ButcheryYieldCostingScreen,
  Wms07FoodSafetyHaccpScreen,
  Fnb14StewardingOeAndRinseScreen,
  Spa01ThermalGanttScreen,
  Spa05FamilyBathTurnaroundScreen,
  Spa06RetailTurnstileControllerScreen,
  Spa07LockerTowelFatigueRosterScreen,
  Spa08PoolWaterQualityHammamDrawer,
  Spa09WellnessPackageRedemptionDrawer,
  Spa10TherapistMatrixRobeCounterScreen,
  Spa11MembershipCabanaDayPassDrawer,
  Spa12IntakeContraindicationDrawer,
  Spa13MenuEquipmentMudBOMDrawer,
  Gx04GenderScheduleBatherRadarScreen,
  Spa02CurePlanDoctorMatrixScreen,
  Spa03PhysioHydroExecutionScreen,
  Spa04HealthTourismKdvDrawer,
  Spa04BForeignPatientGopDrawer,
} from '../screens/Depts09To12CompleteScreens.js';

// Ensure JSX Fragment and types are actively utilized
void Fragment;
const _nodeRef: VNode | null = null;
const _fcRef: FC | null = null;
void _nodeRef;
void _fcRef;

describe('Depts 09 to 12 Complete Screen Suite (31 Canonical Screens)', () => {
  const DEPT_09_SCREEN_CODES = [
    'FNB-01',
    'FNB-10',
    'FNB-03',
    'FNB-06',
    'FNB-07',
    'FNB-09',
    'FNB-11',
    'FNB-12',
    'FNB-13',
  ] as const;

  const DEPT_10_SCREEN_CODES = [
    'FNB-02',
    'WMS-10',
    'FNB-05',
    'WMS-05',
    'WMS-06',
    'WMS-07',
    'FNB-14',
  ] as const;

  const DEPT_11_SCREEN_CODES = [
    'SPA-01',
    'SPA-05',
    'SPA-06',
    'SPA-07',
    'SPA-08',
    'SPA-09',
    'SPA-10',
    'SPA-11',
    'SPA-12',
    'SPA-13',
    'GX-04',
  ] as const;

  const DEPT_12_SCREEN_CODES = [
    'SPA-02',
    'SPA-03',
    'SPA-04',
    'SPA-04B',
  ] as const;

  const ALL_31_CODES = [
    ...DEPT_09_SCREEN_CODES,
    ...DEPT_10_SCREEN_CODES,
    ...DEPT_11_SCREEN_CODES,
    ...DEPT_12_SCREEN_CODES,
  ] as const;

  it('contains exactly 31 canonical screen codes across Depts 09 to 12', () => {
    expect(DEPT_09_SCREEN_CODES.length).toBe(9);
    expect(DEPT_10_SCREEN_CODES.length).toBe(7);
    expect(DEPT_11_SCREEN_CODES.length).toBe(11);
    expect(DEPT_12_SCREEN_CODES.length).toBe(4);
    expect(ALL_31_CODES.length).toBe(31);
    const unique = new Set(ALL_31_CODES);
    expect(unique.size).toBe(31);
  });

  describe('Dispatcher: renderDept09To12Screen', () => {
    it('returns null for unregistered or empty codes', () => {
      expect(renderDept09To12Screen('')).toBeNull();
      expect(renderDept09To12Screen('UNKNOWN-CODE')).toBeNull();
      expect(renderDept09To12Screen('EXEC-01A')).toBeNull(); // Dept 01
      expect(renderDept09To12Screen('PMS-01')).toBeNull(); // Dept 05
      expect(renderDept09To12Screen('FIN-01')).toBeNull(); // Dept 06
    });

    it('renders a dedicated non-null VNode containing data-testid="screen-${code}" for EVERY single one of the 31 codes', () => {
      for (const code of ALL_31_CODES) {
        const vnode = renderDept09To12Screen(code);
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

    it('renders valid semantic HTML for all 31 screens via renderToHtml', () => {
      for (const code of ALL_31_CODES) {
        const vnode = renderDept09To12Screen(code);
        const html = renderToHtml(vnode!);
        expect(html.length).toBeGreaterThan(100);
        expect(html).toContain('screen-header');
        expect(html).toContain(code);
      }
    });
  });

  describe('Department 09 (9 Screens: FNB-01, FNB-10, FNB-03, FNB-06, FNB-07, FNB-09, FNB-11, FNB-12, FNB-13)', () => {
    it('renders FNB-01 delegating to TouchPosTerminalScreen', () => {
      const vnode = <Fnb01TouchPosScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FNB-01"');
      expect(html).toContain('Multi-Concept Touch Table &amp; Counter POS');
      expect(html).toContain('Table 14 (Terrace)');
    });

    it('renders FNB-10 Restaurant Host Reservation with Entitlement & Turn-Time Pacing', () => {
      const vnode = <Fnb10HostReservationScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FNB-10"');
      expect(html).toContain('Volkan Demirel (Room 1204)');
      expect(html).toContain('ULTRA ALL-INCLUSIVE (AI)');
      expect(html).toContain('ANAPHYLAXIS: CRUSTACEANS &amp; SESAME');
      expect(html).toContain('Table 01');
    });

    it('renders FNB-03 Minimarket & Weighed-Item Retail POS / Poolside Pad', () => {
      const vnode = <Fnb03RetailAndWaiterPadScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FNB-03"');
      expect(html).toContain('8690504123456');
      expect(html).toContain('Afyon Manda Sucuğu (Fermente)');
      expect(html).toContain('327.60 TRY');
      expect(html).toContain('Thermal VIP Cabana #03');
    });

    it('renders FNB-06 Bar Stock & Pour Variance delegating to TouchPosTerminalScreen', () => {
      const vnode = <Fnb06BarPourAndSettlementScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FNB-06"');
      expect(html).toContain('Draft Beer Flow Meter');
      expect(html).toContain('48.2 L Poured / 47.5 L Sold');
      expect(html).toContain('Table 08 (Main Bar)');
    });

    it('renders FNB-07 Room Service Delivery & Villa Buggy Console', () => {
      const vnode = <Fnb07RoomServiceDeliveryScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FNB-07"');
      expect(html).toContain('#IRD-401');
      expect(html).toContain('Room 1402 (Main Hotel)');
      expect(html).toContain('Forest Villa V-06');
      expect(html).toContain('Clear My Tray');
    });

    it('renders FNB-09 Commercial Arcade Lease delegating to RetailAndConcessionLeasingScreen', () => {
      const vnode = <Fnb09ArcadeConcessionLeasingScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FNB-09"');
      expect(html).toContain('Kapalı Sokaklar Commercial Arcade');
    });

    it('renders FNB-11 POS Menu Configurator with TAPDK banderole & Flow Telemetry', () => {
      const vnode = <Fnb11MenuAndFlowMeterScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FNB-11"');
      expect(html).toContain('TR-2026-TAPDK-991204');
      expect(html).toContain('Dana Antrikot Izgara (250g)');
      expect(html).toContain('KDS-GRILL-01');
    });

    it('renders FNB-12 Outlet Z-Report & Internal Consumption Chargeback Drawer', () => {
      const vnode = <Fnb12ZReportChargebackDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FNB-12"');
      expect(html).toContain('148500.00 TRY');
      expect(html).toContain('GL 740.12');
      expect(html).toContain('GL 760.15');
      expect(html).toContain('3450.00 TRY');
    });

    it('renders FNB-13 AI Buffet Cost-Per-Guest & Organic Mini-Market POS', () => {
      const vnode = <Fnb13CostPerGuestAndMarketScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FNB-13"');
      expect(html).toContain('412.50 TRY');
      expect(html).toContain('Afyon Hakiki Manda Kaymağı');
      expect(html).toContain('Devremülk (Timeshare) 15% Owner Discount Active');
    });
  });

  describe('Department 10 (7 Screens: FNB-02, WMS-10, FNB-05, WMS-05, WMS-06, WMS-07, FNB-14)', () => {
    it('renders FNB-02 Kitchen Display Screen delegating to CoursePacedKdsScreen', () => {
      const vnode = <Fnb02KitchenDisplayScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FNB-02"');
      expect(html).toContain('KDS-EXPO-PASS');
    });

    it('renders WMS-10 Kitchen Prep Planner with Tomorrow Forecast Covers', () => {
      const vnode = <Wms10KitchenPrepPlannerScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-WMS-10"');
      expect(html).toContain('620 Covers');
      expect(html).toContain('740 Covers');
      expect(html).toContain('Kuzu Gerdan &amp; İncik (Fresh Halal)');
    });

    it('renders FNB-05 Buffet Replenishment & Anaphylaxis Purple Isolation Ticket', () => {
      const vnode = <Fnb05BuffetAllergyMonitorScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FNB-05"');
      expect(html).toContain('Anaphylaxis Purple-Ticket Isolation Console');
      expect(html).toContain('Elena Rostova (Room 2208, Table 18)');
      expect(html).toContain('PURPLE SANITIZED CUTTING BOARD #3');
      expect(html).toContain('Pan #01: Kuzu Gerdan Güveç');
    });

    it('renders WMS-05 Recipe BOM & Central Production Kitchen Studio', () => {
      const vnode = <Wms05RecipeBomMenuEngScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-WMS-05"');
      expect(html).toContain('Dana Bonfile Trüflü Patates Püresi ile');
      expect(html).toContain('Dana Demi-Glace Sos (50 ml)');
      expect(html).toContain('STARS (High Pop / High Margin)');
      expect(html).toContain('185.40 TRY');
    });

    it('renders WMS-06 Butchery Yield Costing delegating to DepartmentHubScreens', () => {
      const vnode = <Wms06ButcheryYieldCostingScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-WMS-06"');
      expect(html).toContain('Afyon Dana Karkas #LOT-2026-992');
      expect(html).toContain('580.00 TRY/kg');
    });

    it('renders WMS-07 HACCP Food Safety & 72h Witness Sample Registry', () => {
      const vnode = <Wms07FoodSafetyHaccpScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-WMS-07"');
      expect(html).toContain('SN-2026-1112-01');
      expect(html).toContain('Kuzu Gerdan Güveç');
      expect(html).toContain('Walk-In Meat Chiller #01');
      expect(html).toContain('0.139 kg / Cover');
    });

    it('renders FNB-14 Stewarding OE & 82°C Dishwasher Rinse Log', () => {
      const vnode = <Fnb14StewardingOeAndRinseScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-FNB-14"');
      expect(html).toContain('STATUTORY 82°C SANITIZATION VERIFIED');
      expect(html).toContain('Wash: 66°C | Rinse: 84.8°C');
      expect(html).toContain('Bormioli Rocco Wine Goblet');
      expect(html).toContain('GL 740.18');
    });
  });

  describe('Department 11 (11 Screens: SPA-01, SPA-05, SPA-06, SPA-07, SPA-08, SPA-09, SPA-10, SPA-11, SPA-12, SPA-13, GX-04)', () => {
    it('renders SPA-01 4D Multi-Venue Spa Gantt delegating to DepartmentHubScreens', () => {
      const vnode = <Spa01ThermalGanttScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-SPA-01"');
      expect(html).toContain('4D Multi-Venue Spa &amp; Treatment Scheduling Gantt');
    });

    it('renders SPA-05 Private Family Bath Suites Turnaround Board with 6 Suites', () => {
      const vnode = <Spa05FamilyBathTurnaroundScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-SPA-05"');
      expect(html).toContain('Suite AB-01 (Sultan Termal)');
      expect(html).toContain('41.2°C');
      expect(html).toContain('UV / Ozone Automated Sanitization Active');
      expect(html).toContain('Suite AB-04 (Frigya Mermer)');
    });

    it('renders SPA-06 Spa Retail Upsell & Therapist Commission Console', () => {
      const vnode = <Spa06RetailTurnstileControllerScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-SPA-06"');
      expect(html).toContain('Sara Jenkins (Room 1502)');
      expect(html).toContain('Afyon Natural Peloid Mud Tub');
      expect(html).toContain('730.00 TRY');
      expect(html).toContain('Leyla Kaya (Balneologist)');
    });

    it('renders SPA-07 Locker, Towel & Bathrobe Custody Console', () => {
      const vnode = <Spa07LockerTowelFatigueRosterScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-SPA-07"');
      expect(html).toContain('198 / 300');
      expect(html).toContain('342 Issued');
      expect(html).toContain('750.00 TRY');
      expect(html).toContain('GATE-02 (SPA MAIN EXIT)');
    });

    it('renders SPA-08 Pool Water Quality & Hammam Göbek Taşı Drawer', () => {
      const vnode = <Spa08PoolWaterQualityHammamDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-SPA-08"');
      expect(html).toContain('Thermal Main Spring (Basin 1)');
      expect(html).toContain('39.5°C');
      expect(html).toContain('Slab 01 (Men)');
    });

    it('renders SPA-09 Multi-Day Wellness Package Progress Tracker Drawer', () => {
      const vnode = <Spa09WellnessPackageRedemptionDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-SPA-09"');
      expect(html).toContain('Dr. Klaus Weber (Room 2104)');
      expect(html).toContain('14-Day Afyon Thermal Cure Package');
      expect(html).toContain('2 UNBOOKED SLOTS');
    });

    it('renders SPA-10 Therapist Fatigue-Point Cap Roster', () => {
      const vnode = <Spa10TherapistMatrixRobeCounterScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-SPA-10"');
      expect(html).toContain('Leyla Kaya');
      expect(html).toContain('180 / 240 min');
      expect(html).toContain('WOMEN ONLY ZONE');
    });

    it('renders SPA-11 Health-Club Membership & Day-Pass Drawer', () => {
      const vnode = <Spa11MembershipCabanaDayPassDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-SPA-11"');
      expect(html).toContain('184 Members');
      expect(html).toContain('850.00 TRY / Pax');
      expect(html).toContain('1500.00 TRY / Day');
    });

    it('renders SPA-12 Digital Spa Health Intake & Contraindication Consent Pad', () => {
      const vnode = <Spa12IntakeContraindicationDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-SPA-12"');
      expect(html).toContain('Zeynep Demir (Room 1308)');
      expect(html).toContain('148 / 92 mmHg');
      expect(html).toContain('HIGH THERMAL CONTRAINDICATION');
      expect(html).toContain('DIGITAL SIGNATURE VERIFIED');
    });

    it('renders SPA-13 Spa Service Menu & Mud BOM Configurator Drawer', () => {
      const vnode = <Spa13MenuEquipmentMudBOMDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-SPA-13"');
      expect(html).toContain('Afyon Peloid Mud Body Wrap');
      expect(html).toContain('350g Peloid Mud + 20ml Eucalyptus Oil');
      expect(html).toContain('Ottoman Royal Hammam Kese-Köpük');
    });

    it('renders GX-04 Gender-Segregated Schedule & Bather Radar Screen', () => {
      const vnode = <Gx04GenderScheduleBatherRadarScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-GX-04"');
      expect(html).toContain('CURRENT: WOMEN-ONLY');
      expect(html).toContain('MIXED FAMILY ALL DAY');
      expect(html).toContain('38 / 50 Bathers (76%)');
    });
  });

  describe('Department 12 (4 Screens: SPA-02, SPA-03, SPA-04, SPA-04B)', () => {
    it('renders SPA-02 FTR Cure Plan delegating to MedicalFtrAndHealthTourismScreen', () => {
      const vnode = <Spa02CurePlanDoctorMatrixScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-SPA-02"');
      expect(html).toContain('Cure Plan Scheduler, Thermal Safety Flag &amp; HBYS Bridge');
    });

    it('renders SPA-03 Physiotherapy & Hydrotherapy Execution Tablet', () => {
      const vnode = <Spa03PhysioHydroExecutionScreen />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-SPA-03"');
      expect(html).toContain('Lukas Weber (1402)');
      expect(html).toContain('Peloid Mud 42°C + TENS L4-L5');
      expect(html).toContain('BP 122/80 | HR 72');
    });

    it('renders SPA-04 Health Tourism 8-Point KDV Art. 13/l Exemption Drawer', () => {
      const vnode = <Spa04HealthTourismKdvDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-SPA-04"');
      expect(html).toContain('8-Point Statutory Checklist');
      expect(html).toContain('KDVK Art. 13/l, GİB Code 325');
      expect(html).toContain('0% KDV (Art. 13/l Code 325)');
      expect(html).toContain('32000.00 TRY (850.00 EUR)');
    });

    it('renders SPA-04B Foreign Patient GOP Guarantee & Logistics Drawer', () => {
      const vnode = <Spa04BForeignPatientGopDrawer />;
      const html = renderToHtml(vnode);
      expect(html).toContain('data-testid="screen-SPA-04B"');
      expect(html).toContain('GOP-2026-092');
      expect(html).toContain('Allianz Partners Global');
      expect(html).toContain('12500.00 EUR');
      expect(html).toContain('Mercedes Sprinter VIP-01 (Zafer Airport)');
      expect(html).toContain('Leyla Demir (Arabic)');
    });
  });

  describe('Wave 24: Interactive Workstations for Depts 09–12 (All 31 Screens)', () => {
    it('verifies that EVERY single one of the 31 screens renders data-rpc-form="true", controls, actions, and drawer links', () => {
      expect(ALL_31_CODES.length).toBe(31);

      for (const code of ALL_31_CODES) {
        const vnode = renderDept09To12Screen(code);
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

    it('verifies standalone rendering of Dept09To12InteractiveWorkbench for each department', () => {
      // Dept 09
      const vnode09 = <Dept09To12InteractiveWorkbench departmentNumber={9} screenCode="FNB-01" />;
      const html09 = renderToHtml(vnode09);
      expect(html09).toContain('data-testid="interactive-form-FNB-01"');
      expect(html09).toContain('name="checkId"');

      // Dept 10
      const vnode10 = <Dept09To12InteractiveWorkbench departmentNumber={10} screenCode="FNB-02" />;
      const html10 = renderToHtml(vnode10);
      expect(html10).toContain('data-testid="interactive-form-FNB-02"');
      expect(html10).toContain('name="ticketId"');

      // Dept 11
      const vnode11 = <Dept09To12InteractiveWorkbench departmentNumber={11} screenCode="SPA-01" />;
      const html11 = renderToHtml(vnode11);
      expect(html11).toContain('data-testid="interactive-form-SPA-01"');
      expect(html11).toContain('name="appointmentOrSuiteId"');

      // Dept 12
      const vnode12 = <Dept09To12InteractiveWorkbench departmentNumber={12} screenCode="SPA-02" />;
      const html12 = renderToHtml(vnode12);
      expect(html12).toContain('data-testid="interactive-form-SPA-02"');
      expect(html12).toContain('name="dossierId"');
    });

    describe('Dept 09 Food & Beverage Service Form Controls & Drawers', () => {
      for (const code of DEPT_09_SCREEN_CODES) {
        it(`renders Dept 09 interactive form and drawers for ${code}`, () => {
          const vnode = renderDept09To12Screen(code);
          const html = renderToHtml(vnode!);
          expect(html).toContain('name="checkId"');
          expect(html).toContain('defaultValue="CHK-9001"');
          expect(html).toContain('name="outletId"');
          expect(html).toContain('OUTLET-MAIN-REST');
          expect(html).toContain('OUTLET-POOL-BAR');
          expect(html).toContain('OUTLET-ROOM-SVC');
          expect(html).toContain('name="settlementMethod"');
          expect(html).toContain('ROOM_FOLIO_WINDOW_2');
          expect(html).toContain('WRISTBAND_DESFIRE_EV3');
          expect(html).toContain('GMP3_SPLIT_TENDER');
          expect(html).toContain('name="grossAmountTry"');
          expect(html).toContain('defaultValue="1450.00"');
          expect(html).toContain(`⚡ Settle Adisyon Check &amp; Fire KDS / Folio (${code})`);
          expect(html).toContain('drawer=FNB-11');
          expect(html).toContain('drawer=FNB-12');
          expect(html).toContain('drawer=FNB-13');
          expect(html).toContain('entityId=CHK-9001');
          expect(html).toContain('entityId=VOID-01');
          expect(html).toContain('entityId=TAB-01');
        });
      }
    });

    describe('Dept 10 Culinary Production & Butchery Yield Form Controls & Drawers', () => {
      for (const code of DEPT_10_SCREEN_CODES) {
        it(`renders Dept 10 interactive form and drawers for ${code}`, () => {
          const vnode = renderDept09To12Screen(code);
          const html = renderToHtml(vnode!);
          expect(html).toContain('name="ticketId"');
          expect(html).toContain('defaultValue="KDS-7001"');
          expect(html).toContain('name="nextCourseState"');
          expect(html).toContain('FIRED_TO_STATION');
          expect(html).toContain('PLATED');
          expect(html).toContain('SERVED');
          expect(html).toContain('name="carcassLotId"');
          expect(html).toContain('defaultValue="LOT-BEEF-01"');
          expect(html).toContain('name="inputWeightKg"');
          expect(html).toContain('defaultValue="120.00"');
          expect(html).toContain(`⚡ Execute Kitchen KDS / Butchery Yield RPC (${code})`);
          expect(html).toContain('drawer=FNB-04-WST');
          expect(html).toContain('drawer=FNB-08-ALG');
          expect(html).toContain('entityId=WST-LOT-01');
          expect(html).toContain('entityId=ALG-PURPLE-01');
        });
      }
    });

    describe('Dept 11 Thermal Spa & Aile Banyosu Form Controls & Drawers', () => {
      for (const code of DEPT_11_SCREEN_CODES) {
        it(`renders Dept 11 interactive form and drawers for ${code}`, () => {
          const vnode = renderDept09To12Screen(code);
          const html = renderToHtml(vnode!);
          expect(html).toContain('name="appointmentOrSuiteId"');
          expect(html).toContain('defaultValue="BATH-SUITE-01"');
          expect(html).toContain('name="therapistId"');
          expect(html).toContain('THER-LEYLA');
          expect(html).toContain('THER-MEHMET');
          expect(html).toContain('name="bathSuiteTransition"');
          expect(html).toContain('VACANT_SANITIZED');
          expect(html).toContain('DRAINING_THERMAL_POOL');
          expect(html).toContain('HYDRO_OZONE_SHOCK');
          expect(html).toContain('name="uvRluReading"');
          expect(html).toContain('defaultValue="12"');
          expect(html).toContain(`⚡ Commit 5D Spa / Aile Banyosu Turnaround RPC (${code})`);
          expect(html).toContain('drawer=SPA-03');
          expect(html).toContain('drawer=SPA-06');
          expect(html).toContain('drawer=SPA-08');
          expect(html).toContain('entityId=THER-01');
          expect(html).toContain('entityId=RETAIL-01');
          expect(html).toContain('entityId=POOL-01');
        });
      }
    });

    describe('Dept 12 Medical Clinic & FTR KDVK 13/l Form Controls & Drawers', () => {
      for (const code of DEPT_12_SCREEN_CODES) {
        it(`renders Dept 12 interactive form and drawers for ${code}`, () => {
          const vnode = renderDept09To12Screen(code);
          const html = renderToHtml(vnode!);
          expect(html).toContain('name="dossierId"');
          expect(html).toContain('defaultValue="FTR-DOS-801"');
          expect(html).toContain('name="passportCountry"');
          expect(html).toContain('defaultValue="DE"');
          expect(html).toContain('name="kdvk13lGate"');
          expect(html).toContain('APPROVE_0_PERCENT_EXEMPT');
          expect(html).toContain('FALLBACK_10_PERCENT_VAT');
          expect(html).toContain('name="icd10DiagnosisCode"');
          expect(html).toContain('defaultValue="M54.5"');
          expect(html).toContain(`⚡ Validate FTR Prescription &amp; KDVK 13/l Gate (${code})`);
          expect(html).toContain('drawer=MED-02');
          expect(html).toContain('drawer=MED-04');
          expect(html).toContain('drawer=MED-05');
          expect(html).toContain('entityId=DOSSIER-801');
          expect(html).toContain('entityId=VAT-EXEMPT-01');
          expect(html).toContain('entityId=GOP-CLAIM-01');
        });
      }
    });
  });

  describe('Wave 59: Live State-Driven Operational Grids for Depts 09–12', () => {
    it('dynamically renders custom posChecks and folios inside dept09-live-fnb-checks-grid across Dept 09 screens', () => {
      const liveState = {
        posChecks: [
          {
            checkId: 'CHK-W59-9901',
            table: 'Table 42 (VIP Cabana)',
            outletId: 'OUTLET-POOL-BAR',
            sellerVkn: '9990001111',
            grossAmountTry: '4850.00 TRY',
            settlementStatus: 'WRISTBAND_DESFIRE_EV3_AUTHORIZED',
            guestName: 'Selim Soydan',
          },
        ],
        folios: [
          {
            folioId: 'FOLIO-W59-202',
            roomNumber: 'Room 1508',
            sellerVkn: '9990001111',
            balanceTryString: '3200.00 TRY',
            status: 'WINDOW_2_EXTRAS_POSTED',
            guestName: 'Zeynep Soydan',
          },
        ],
      };

      for (const code of DEPT_09_SCREEN_CODES) {
        const vnode = renderDept09To12Screen(code, liveState);
        expect(vnode).not.toBeNull();
        const grid = queryByTestId(vnode!, 'dept09-live-fnb-checks-grid');
        expect(grid, `Missing dept09-live-fnb-checks-grid on ${code}`).toBeDefined();

        const html = renderToHtml(grid!);
        expect(html).toContain('CHK-W59-9901');
        expect(html).toContain('Table 42 (VIP Cabana)');
        expect(html).toContain('9990001111');
        expect(html).toContain('4850.00 TRY');
        expect(html).toContain('WRISTBAND_DESFIRE_EV3_AUTHORIZED');
        expect(html).toContain('FOLIO-W59-202');
        expect(html).toContain('3200.00 TRY');
        expect(html).toContain('Settle Check to Folio');
        expect(html).toContain('Download Adisyon PDF');
        expect(html).toContain('data-action="download-pdf-invoice"');
      }
    });

    it('dynamically renders custom kdsTickets and posChecks inside dept10-live-culinary-kds-grid across Dept 10 screens', () => {
      const liveState = {
        kdsTickets: [
          {
            ticketId: 'KDS-W59-7711',
            station: 'KDS-BUTCHERY-GRILL',
            courseState: 'COURSE_2_FIRED_TO_STATION',
            slaAging: '04m / 12m SLA_GREEN',
            itemsSummary: 'LOT-AFYON-DANA-88 (145.00 kg Carcass Yield)',
          },
        ],
        posChecks: [
          {
            checkId: 'CHK-KDS-8802',
            table: 'Table 09',
            outletId: 'KDS-PASTRY-PASS',
            grossAmountTry: '920.00 TRY',
            status: 'PLATED_AT_EXPO',
          },
        ],
      };

      for (const code of DEPT_10_SCREEN_CODES) {
        const vnode = renderDept09To12Screen(code, liveState);
        expect(vnode).not.toBeNull();
        const grid = queryByTestId(vnode!, 'dept10-live-culinary-kds-grid');
        expect(grid, `Missing dept10-live-culinary-kds-grid on ${code}`).toBeDefined();

        const html = renderToHtml(grid!);
        expect(html).toContain('KDS-W59-7711');
        expect(html).toContain('KDS-BUTCHERY-GRILL');
        expect(html).toContain('COURSE_2_FIRED_TO_STATION');
        expect(html).toContain('04m / 12m SLA_GREEN');
        expect(html).toContain('LOT-AFYON-DANA-88');
        expect(html).toContain('CHK-KDS-8802');
        expect(html).toContain('Bump KDS Course');
      }
    });

    it('dynamically renders custom spaAppointments and rooms with 5D columns inside dept11-live-5d-spa-gantt across Dept 11 screens', () => {
      const liveState = {
        spaAppointments: [
          {
            appointmentId: 'SPA-W59-5001',
            guestName: 'Ingrid Lindqvist',
            roomNumber: '2401',
            cabinId: 'SUITE-AB-02 (Frigya Termal)',
            turnaroundState: 'HYDRO_OZONE_25M_COMPLETE',
            therapistName: 'Leyla Kaya (Female)',
            fatigueMinutes: '165/240m Fatigue Cap',
            portableEquipment: 'PORT-PELOID-JET-09',
            hydroTubId: 'TUB-MINERAL-02 (41.5°C)',
            geothermalHeaderStatus: 'GEO-HDR-NORTH (2/4 Refills Open)',
          },
        ],
        rooms: [
          {
            unitId: 'BATH-SUITE-06',
            guestName: 'VIP Family Bath Suite #06',
            hkConditionStatus: 'VACANT_SANITIZED',
          },
        ],
      };

      for (const code of DEPT_11_SCREEN_CODES) {
        const vnode = renderDept09To12Screen(code, liveState);
        expect(vnode).not.toBeNull();
        const grid = queryByTestId(vnode!, 'dept11-live-5d-spa-gantt');
        expect(grid, `Missing dept11-live-5d-spa-gantt on ${code}`).toBeDefined();

        const html = renderToHtml(grid!);
        expect(html).toContain('1. Cabin + 25m Turnaround');
        expect(html).toContain('2. Therapist Gender &amp; Fatigue Cap');
        expect(html).toContain('3. Portable Equipment');
        expect(html).toContain('4. Hydrotherapy/Peloid Tub');
        expect(html).toContain('5. Geothermal Header Refill Pool');
        expect(html).toContain('SPA-W59-5001');
        expect(html).toContain('Ingrid Lindqvist');
        expect(html).toContain('PORT-PELOID-JET-09');
        expect(html).toContain('BATH-SUITE-06');
        expect(html).toContain('Book 5D Spa Slot');
        expect(html).toContain('Complete 25m Hydro-Sanitization Turnaround');
      }
    });

    it('dynamically renders custom reservations and folios with all 8 KDVK Art. 13/l checkpoints inside dept12-live-med-13l-checklist and med-01-live-13l-dossier-grid', () => {
      const liveState = {
        reservations: [
          {
            dossierId: 'FTR-DOS-W59-901',
            guestName: 'Dr. Heinrich Becker',
            roomNumber: '1604',
            passportCountry: 'DE',
            therapyProtocol: 'M54.5 Radon + Peloid 14-Session Cure',
            folioBalanceTry: '28400.00 TRY',
            status: 'CODE_325_EXEMPT_VERIFIED',
          },
        ],
        folios: [
          {
            folioId: 'FOLIO-MED-W59-303',
            guestName: 'Dr. Heinrich Becker',
            roomNumber: '1604',
            balanceTryString: '28400.00 TRY',
            status: 'WINDOW_3_SEALED_0_KDV',
          },
        ],
      };

      for (const code of DEPT_12_SCREEN_CODES) {
        const vnode = renderDept09To12Screen(code, liveState);
        expect(vnode).not.toBeNull();
        const checklist = queryByTestId(vnode!, 'dept12-live-med-13l-checklist');
        expect(checklist, `Missing dept12-live-med-13l-checklist on ${code}`).toBeDefined();

        const html = renderToHtml(checklist!);
        expect(html).toContain('Foreign Non-Resident &lt;180d');
        expect(html).toContain('MoH Clinic License VKN');
        expect(html).toContain('FTR Physician Prescription');
        expect(html).toContain('Signed Cure Session Logs');
        expect(html).toContain('FX Payment Proof');
        expect(html).toContain('Window 3 Unbundled');
        expect(html).toContain('Medical Director Sign-Off');
        expect(html).toContain('Income Auditor Sign-Off');
        expect(html).toContain('FTR-DOS-W59-901');
        expect(html).toContain('Dr. Heinrich Becker');
        expect(html).toContain('FOLIO-MED-W59-303');
        expect(html).toContain('28400.00 TRY');
        expect(html).toContain('Verify &amp; Seal 0% KDV Code 325');
        expect(html).toContain('Download FTR Clinical Dossier PDF');
        expect(html).toContain('data-action="download-pdf-invoice"');
      }

      // Also verify SPA-02 delegates liveState into MedicalFtrAndHealthTourismScreen's med-01-live-13l-dossier-grid
      const spa02 = renderDept09To12Screen('SPA-02', liveState);
      const med01Grid = queryByTestId(spa02!, 'med-01-live-13l-dossier-grid');
      expect(med01Grid).toBeDefined();
      expect(renderToHtml(med01Grid!)).toContain('FTR-DOS-W59-901');
      expect(renderToHtml(med01Grid!)).toContain('Dr. Heinrich Becker');
    });

    it('Wave 69 De-Mulleting: renders live operational grids at Row 1 before dept-reference-spec-drawer across Depts 09–12', () => {
      const deptSuites = [
        { codes: DEPT_09_SCREEN_CODES, gridTestId: 'dept09-live-fnb-checks-grid' },
        { codes: DEPT_10_SCREEN_CODES, gridTestId: 'dept10-live-culinary-kds-grid' },
        { codes: DEPT_11_SCREEN_CODES, gridTestId: 'dept11-live-5d-spa-gantt' },
        { codes: DEPT_12_SCREEN_CODES, gridTestId: 'dept12-live-med-13l-checklist' },
      ];

      for (const { codes, gridTestId } of deptSuites) {
        for (const code of codes) {
          const vnode = renderDept09To12Screen(code);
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
