import { describe, it, expect, vi } from 'vitest';
import { ensureTestAuthEnvironment } from '@panoptesh/kernel/testing';
import {
  h,
  Fragment,
  type VNode,
  type FC,
  renderToHtml,
  queryByTestId,
  getTextContent,
  triggerClick,
} from '@panoptesh/ui';
import {
  TapeChartScreen,
  ExpressCheckInScreen,
  NWindowFolioScreen,
  NightAuditScreen,
  DEFAULT_TAPE_CHART_ROOMS,
  CANONICAL_NIGHT_AUDIT_STAGES,
} from '../screens/PMSScreens.js';
import {
  GodViewCommandWallScreen,
  BiStudioAndCopilotScreen,
  DepartmentHubScreens,
} from '../screens/ExecutiveAndDeptScreens.js';
import {
  MultiVknFinanceAndGibScreen,
  BankPosAndLogoSyncScreen,
  ElektraCutoverCommandScreen,
  ReportCatalogueStudioScreen,
  DEFAULT_MULTI_VKN_ENTITIES,
  DEFAULT_INTERCOMPANY_ELIMINATIONS,
  DEFAULT_GIB_QUEUE_DOCUMENTS,
  DEFAULT_BANK_POS_BATCHES,
  DEFAULT_LOGO_VOUCHER_LINES,
  DEFAULT_CUTOVER_CHECKS,
  CANONICAL_EXPORT_FORMATS,
} from '../screens/FinanceAndStatutoryScreens.js';
import {
  ChannelAndRmsScreen,
  BanquetAndMiceScreen,
  HrPdksAndKvkkScreen,
  DEFAULT_OTA_CHANNELS,
  DEFAULT_CHANNEL_RATE_GRID,
  DEFAULT_CHILD_AGE_TIERS,
  DEFAULT_BEO,
  DEFAULT_PICKUP_STATS,
  DEFAULT_VENUE_ALLOCATIONS,
  DEFAULT_FOLIO_ROUTING_RULES,
  DEFAULT_STAFF_ROSTER,
  DEFAULT_DSAR_REQUESTS,
} from '../screens/CommercialAndCrmScreens.js';
import {
  MedicalFtrAndHealthTourismScreen,
  KidsClubAndRecreationScreen,
  RetailAndConcessionLeasingScreen,
  DEFAULT_FTR_PRESCRIPTIONS,
  DEFAULT_HEALTH_TOURISM_AUDITS,
  DEFAULT_TRIAGE_CASES,
  DEFAULT_NARCOTICS_LOGS,
  DEFAULT_KIDS_CUSTODY_RECORDS,
  DEFAULT_SEVERE_ALLERGIES,
  DEFAULT_ACTIVITY_WAIVERS,
  DEFAULT_FLEET_RENTALS,
  DEFAULT_RETAIL_TENANTS,
  MedicalFtrClinicController,
  KidsClubAndRecreationController,
  RetailConcessionLeasingController,
} from '../screens/MedicalAndRecreationScreens.js';
import {
  TapeChartScreenController,
  ExpressCheckInScreenController,
  FolioWindowScreenController,
  NightAuditScreenController,
  GodViewDashboardController,
  MakerCheckerConsoleController,
  AiCopilotDrawerController,
  CutoverReconciliationScreenController,
  MultiVknFinanceController,
  BankPosAndLogoSyncController,
  ReportStudioController,
  ChannelAndRmsController,
  BanquetAndMiceController,
  HrPdksAndKvkkController,
} from '../index.js';
import { REPORT_CATALOGUE } from '@panoptesh/contracts';
import { type ActorContext } from '@panoptesh/kernel';

export { Fragment, type VNode, type FC };

describe('Enterprise PMS & Executive .tsx Screen Suite', () => {
  // ==========================================================================
  // 1. TapeChartScreen (PMS-01)
  // ==========================================================================
  describe('PMS-01 TapeChartScreen', () => {
    it('renders 500+ unit virtualized lock-off tape chart & room rack with WAN lease badge', () => {
      const leaseExpiryIso = new Date(Date.now() + 718 * 60_000 + 30_000).toISOString();
      const tree = (
        <TapeChartScreen
          liveState={{ leaseExpiresAt: leaseExpiryIso, pendingOutboxTxCount: 2 }}
        />
      );
      const html = renderToHtml(tree);

      expect(html).toContain('data-testid="pms-01-tape-chart"');
      expect(html).toContain('data-testid="wan-lease-badge"');
      expect(html).toContain('PMS-01: 500+ Unit Virtualized Lock-Off Tape Chart &amp; Room Rack');

      const tapeChart = queryByTestId(tree, 'pms-01-tape-chart');
      expect(tapeChart).toBeDefined();

      const leaseBadge = queryByTestId(tree, 'wan-lease-badge');
      expect(leaseBadge).toBeDefined();
      expect(getTextContent(leaseBadge)).toContain('WAN Lease: LEASE_HOLDER_EDGE');
      expect(getTextContent(leaseBadge)).toMatch(/\d+m remaining\).*Outbox Sync: 2 tx pending/);

      const emptyTree = <TapeChartScreen initialRooms={[]} />;
      expect(renderToHtml(emptyTree)).toContain('No lock-off pairs configured');
    });

    it('renders Lock-Off DAG parent/child connector brackets', () => {
      const tree = <TapeChartScreen />;

      // Bracket 101-102 (Independent or joint booking ready)
      const bracket101 = queryByTestId(tree, 'lockoff-connector-101-102');
      expect(bracket101).toBeDefined();
      expect(getTextContent(bracket101)).toContain('Unit 101 (Parent Master) ↔ Unit 102 (Child Studio)');
      expect(getTextContent(bracket101)).toContain('READY');

      // Bracket 201-202 (Child blocked by active parent reservation)
      const bracket201 = queryByTestId(tree, 'lockoff-connector-201-202');
      expect(bracket201).toBeDefined();
      expect(getTextContent(bracket201)).toContain('LOCKED: Child 202 blocked by active Parent reservation');
    });

    it('renders room cells with orthogonal FO Occupancy x HK Condition badges and fires onSelectRoom', () => {
      const onSelectRoomMock = vi.fn();
      const tree = (
        <TapeChartScreen
          initialRooms={DEFAULT_TAPE_CHART_ROOMS}
          selectedRoomNumber="101"
          onSelectRoom={onSelectRoomMock}
        />
      );

      const cell101 = queryByTestId(tree, 'room-cell-101');
      expect(cell101).toBeDefined();
      expect(getTextContent(cell101)).toContain('101');
      expect(getTextContent(cell101)).toContain('Lock-Off Master 2+1');
      expect(getTextContent(cell101)).toContain('VACANT × INSPECTED');
      expect(getTextContent(cell101)).toContain('✓ Ready for Check-In');

      const cell201 = queryByTestId(tree, 'room-cell-201');
      expect(cell201).toBeDefined();
      expect(getTextContent(cell201)).toContain('OCCUPIED_STAYOVER × CLEAN');

      // Trigger interactive room selection
      triggerClick(tree, 'room-cell-101');
      expect(onSelectRoomMock).toHaveBeenCalledTimes(1);
      expect(onSelectRoomMock).toHaveBeenCalledWith('101');
    });

    it('manages room rack and lease state via TapeChartScreenController', () => {
      const controller = new TapeChartScreenController();
      expect(controller.getRooms().length).toBeGreaterThanOrEqual(10);
      expect(controller.getLeaseStatus()).toBe('LEASE_HOLDER_EDGE');

      controller.selectRoom('204');
      expect(controller.getSelectedRoom()).toBe('204');

      controller.updateLeaseStatus('LEASE_HOLDER_CLOUD');
      expect(controller.getLeaseStatus()).toBe('LEASE_HOLDER_CLOUD');

      const conn = controller.findLockOffConnection('101', '102');
      expect(conn).toBeDefined();
      expect(conn?.parentUnitCode).toBe('101');
    });

    it('renders draggable="true" reservation bars, drop cells (data-drop-unit), date horizon controls, and live moved reservations', () => {
      const tree = (
        <TapeChartScreen
          liveState={{
            reservations: {
              'RES-NRV-ARRIVAL-01': {
                reservationId: 'RES-NRV-ARRIVAL-01',
                guestName: 'Prof. Dr. İrem Çelik',
                assignedUnitId: 'UNIT-STD-204',
                unitNumber: '204',
                checkInDate: '2026-07-16',
                checkOutDate: '2026-07-20',
              },
            },
          }}
        />
      );
      const html = renderToHtml(tree);

      // Date horizon controls
      const horizonControls = queryByTestId(tree, 'tape-horizon-controls');
      expect(horizonControls).toBeDefined();
      expect(getTextContent(horizonControls)).toContain('◀ Prev 7d');
      expect(getTextContent(horizonControls)).toContain('Today (Jul 14 – Jul 23)');
      expect(getTextContent(horizonControls)).toContain('Next 7d ▶');
      expect(getTextContent(horizonControls)).toContain('Edit Guest Profile & Sharers');

      // Draggable bars & drop cells
      expect(html).toContain('draggable="true"');
      expect(html).toContain('data-draggable-res="true"');
      expect(html).toContain('data-action="resize-stay-minus"');
      expect(html).toContain('data-action="resize-stay-plus"');
      expect(html).toContain('data-drop-unit="101"');
      expect(html).toContain('data-drop-date="2026-07-14"');
      expect(html).toContain('data-unit-row="204"');

      // Moved reservation rendered on newly assigned unit row 204
      const movedBar = queryByTestId(tree, 'tape-res-bar-204-RES-NRV-ARRIVAL-01');
      expect(movedBar).toBeDefined();
      expect(getTextContent(movedBar)).toContain('Prof. Dr. İrem Çelik · RES-NRV-ARRIVAL-01');
    });

    it('renders >= 2 non-overlapping .tape-res-bar bookings on the same Unit 101 row (<tr data-unit-row="101">) and Look-to-Book / Group Import bar', () => {
      const tree = (
        <TapeChartScreen
          horizonStartDate="2026-11-12"
          rooms={[
            {
              unitId: 'UNIT-101',
              unitCode: '101',
              unitType: 'THERMAL_SUITE',
              buildingBlock: 'BLOCK-A',
              floor: 1,
              foStatus: 'OCCUPIED_STAYOVER',
              hkCondition: 'INSPECTED',
              wanLeaseState: 'EDGE_ACTIVE',
              isLockOffParent: false,
            } as any,
          ]}
          liveState={{
            horizonStartDate: '2026-11-12',
            reservations: {
              'RES-TEST-101-A': {
                reservationId: 'RES-TEST-101-A',
                guestName: 'Test Guest Alpha',
                assignedUnitId: '101',
                status: 'CHECKED_IN',
                checkInDate: '2026-11-12',
                checkOutDate: '2026-11-14',
                arrivalDate: '2026-11-12',
                departureDate: '2026-11-14',
              },
              'RES-TEST-101-B': {
                reservationId: 'RES-TEST-101-B',
                guestName: 'Test Guest Beta',
                assignedUnitId: '101',
                status: 'CONFIRMED',
                checkInDate: '2026-11-15',
                checkOutDate: '2026-11-17',
                arrivalDate: '2026-11-15',
                departureDate: '2026-11-17',
              },
            },
          }}
        />
      );
      const html = renderToHtml(tree);

      const row101 = queryByTestId(tree, 'timeline-row-101');
      expect(row101).toBeDefined();
      const row101Html = renderToHtml(row101!);
      const barMatches = row101Html.match(/class="tape-res-bar/g) ?? [];
      expect(barMatches.length).toBeGreaterThanOrEqual(2);

      // Unified Look-to-Book & Group Rooming Importer Bar
      expect(queryByTestId(tree, 'pms-look-to-book-panel')).toBeDefined();
      expect(queryByTestId(tree, 'pms-look-to-book-btn')).toBeDefined();
      expect(queryByTestId(tree, 'pms-group-rooming-import-btn')).toBeDefined();
      expect(html).toContain('data-testid="pms-01-blokaj-tbody"');
    });
  });

  // ==========================================================================
  // 2. ExpressCheckInScreen (PMS-03 & PMS-07)
  // ==========================================================================
  describe('PMS-03 & PMS-07 ExpressCheckInScreen', () => {
    it('renders Guest Profile & Sharer bar (pms-03-profile-sharer-bar) and reflects liveState guest profile updates', () => {
      const tree = (
        <ExpressCheckInScreen
          liveState={{
            reservations: {
              'RES-901': {
                reservationId: 'RES-901',
                guestName: 'Dr. Elif Karaca VIP',
                assignedUnitId: '101',
                tcknOrPassport: '10988273642',
                vipTier: 'VIP_DIAMOND',
                sharers: ['Can Karaca (TCKN: 10988273644)'],
                routingRule: 'Win 1: Room+Tax -> Win 2: F&B Extras -> Win 3: Clinic',
                specialTrace: 'Thermal Balneotherapy Priority Arrival',
              },
            },
          }}
        />
      );
      const html = renderToHtml(tree);

      const profileBar = queryByTestId(tree, 'pms-03-profile-sharer-bar');
      expect(profileBar).toBeDefined();
      expect(getTextContent(profileBar)).toContain('VIP_DIAMOND');
      expect(getTextContent(profileBar)).toContain('Can Karaca (TCKN: 10988273644)');
      expect(getTextContent(profileBar)).toContain('Win 1: Room+Tax -> Win 2: F&B Extras -> Win 3: Clinic');
      expect(getTextContent(profileBar)).toContain('Edit Guest Profile & Sharers');
      expect(getTextContent(profileBar)).toContain('Assign Room & Encode Kale Key');

      expect(html).toContain('Dr. Elif Karaca VIP');
      expect(html).toContain('10988273642');
      expect(html).toContain('Thermal Balneotherapy Priority Arrival');
    });
    it('renders optical scan summary, KBS pill, Bellboy tag badge, and keycard encoder button', () => {
      const onEncodeMock = vi.fn();
      const onSmsMock = vi.fn();

      const tree = (
        <ExpressCheckInScreen
          pnr="PNR-2026-9901"
          guestName="DEMIR / MEHMET"
          documentNumberMasked="TR****54"
          nationality="TUR"
          birthDateIso="1992-06-15"
          childCohort="ADULT"
          completedMonths={408}
          assignedRoomNumber="101"
          buildingBlock="Block A1"
          foStatus="VACANT"
          hkCondition="INSPECTED"
          kbsStatus="STAGED_READY_FOR_TRANSMISSION"
          onEncodeKeycard={onEncodeMock}
          onSendQueueRoomSms={onSmsMock}
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('data-testid="pms-03-express-checkin"');

      // KBS status pill
      const kbsPill = queryByTestId(tree, 'kbs-status-pill');
      expect(kbsPill).toBeDefined();
      expect(getTextContent(kbsPill)).toContain('KBS STATUTORY STATUS: STAGED_READY_FOR_TRANSMISSION');

      // Bellboy custody tag badge (PMS-08)
      const bellboyBadge = queryByTestId(tree, 'bellboy-tag-badge');
      expect(bellboyBadge).toBeDefined();
      expect(getTextContent(bellboyBadge)).toContain('PMS-08 Bellboy Custody Tag: #BB-2026-9041');

      // Kale Kilit keycard encoder button
      const encodeBtn = queryByTestId(tree, 'encode-keycard-btn');
      expect(encodeBtn).toBeDefined();
      triggerClick(tree, 'encode-keycard-btn');
      expect(onEncodeMock).toHaveBeenCalledTimes(1);

      // Queue-Room SMS button
      const smsBtn = queryByTestId(tree, 'queue-room-sms-btn');
      expect(smsBtn).toBeDefined();
      triggerClick(tree, 'queue-room-sms-btn');
      expect(onSmsMock).toHaveBeenCalledTimes(1);
    });

    it('renders PMS-07 Queue-Room board layout when room is held until ready', () => {
      const tree = (
        <ExpressCheckInScreen
          isQueueRoomHeld={true}
          assignedRoomNumber="204"
          foStatus="VACANT"
          hkCondition="DIRTY"
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('PMS-07: Queue-Room Early Arrival Board');
      expect(html).toContain('VACANT × DIRTY');
    });

    it('executes express check-in workflow through ExpressCheckInScreenController', async () => {
      ensureTestAuthEnvironment();
      const controller = new ExpressCheckInScreenController();

      const actor: ActorContext = {
        id: 'usr_frontdesk_01',
        roleCode: 'D02_RECEPTIONIST',
        roleIndex: 12,
        roleBitmask: [0xffffffffffffffffn, 0xffffffffffffffffn, 0xffffffffffffffffn],
        isActive: true,
        sgkVerified: true,
        allowedVknIds: ['VKN_HOTEL_OPCO_01'],
      };

      const validPassportMrz = [
        'P<TURDEMIR<<FATMA<<<<<<<<<<<<<<<<<<<<<<<<<<<',
        'U123456784TUR8405195F3205194<<<<<<<<<<<<<<02',
      ];

      const res = await controller.processCheckIn({
        stayId: 'stay_test_101',
        pnr: 'PNR-TEST-101',
        assignedUnitCode: '101',
        buildingBlock: 'Block A1',
        foOccupancyStatus: 'VACANT',
        hkCondition: 'INSPECTED',
        mrzLines: validPassportMrz,
        actor,
        wristbandUid: '04:11:22:33:44:55:66',
        checkInDate: new Date('2026-11-12T14:00:00Z'),
        departureDate: new Date('2026-11-15T11:00:00Z'),
        keySequenceCounter: 1,
      });

      expect(res.success).toBe(true);
      expect(res.doorActivationState).toBe('ACTIVE');
      expect(controller.getActiveScreen()).toBe('PMS-03');
      expect(controller.getLastResult()?.stayId).toBe('stay_test_101');
    });
  });

  // ==========================================================================
  // 3. NWindowFolioScreen (PMS-05)
  // ==========================================================================
  describe('PMS-05 NWindowFolioScreen', () => {
    const testFolioWindows = [
      {
        windowId: 1,
        windowLabel: 'Window 1: Accommodation & Package F&B',
        assignedSellerVkn: 'VKN_HOTEL_OPCO_01',
        assignedSellerTitle: 'Narven Otelcilik A.Ş.',
      },
      {
        windowId: 2,
        windowLabel: 'Window 2: Timeshare HOA & Dues',
        assignedSellerVkn: 'VKN_HOA_DEVREMULK_02',
        assignedSellerTitle: 'Narven Termal Devremülk İşletme Koop.',
      },
      {
        windowId: 3,
        windowLabel: 'Window 3: Thermal Clinic & Health Tourism',
        assignedSellerVkn: 'VKN_CLINIC_HEALTH_03',
        assignedSellerTitle: 'Narven Termal Sağlık ve Medikal Ltd.',
      },
      {
        windowId: 4,
        windowLabel: 'Window 4: Retail & External Outlets',
        assignedSellerVkn: 'VKN_RETAIL_OUTLETS_04',
        assignedSellerTitle: 'Narven Ticari İşletmeler A.Ş.',
      },
    ];

    const testFoliosLiveState = {
      folios: [
        {
          folioId: 'FOL-TEST-1',
          windows: [
            {
              windowNumber: 1,
              purpose: 'Accommodation & Package F&B',
              sellerVkn: 'VKN_HOTEL_OPCO_01',
              sellerTitle: 'Narven Otelcilik A.Ş.',
              balanceTry: '14616.00',
              lineItems: [
                { postingDate: '2026-11-12', code: 'RM-101', description: 'Thermal Suite Nightly Tariff', amountTry: '9600.00' },
                { postingDate: '2026-11-12', code: 'PKG-FB', description: 'Full-Board Thermal Buffet', amountTry: '3450.00' },
                { postingDate: '2026-11-12', code: 'TAX-KV', description: 'Konaklama Vergisi + KDV (%10)', amountTry: '1566.00' },
              ],
            },
            {
              windowNumber: 2,
              purpose: 'Timeshare HOA & Dues',
              sellerVkn: 'VKN_HOA_DEVREMULK_02',
              sellerTitle: 'Narven Termal Devremülk İşletme Koop.',
              balanceTry: '3500.00',
              lineItems: [
                { postingDate: '2026-11-12', code: 'HOA-P28', description: 'Period 28 Annual Maintenance Dues', amountTry: '2850.00' },
                { postingDate: '2026-11-12', code: 'UTIL-MTR', description: 'Sub-Meter Thermal Heating Share', amountTry: '650.00' },
              ],
            },
            {
              windowNumber: 3,
              purpose: 'Thermal Clinic & Health Tourism',
              sellerVkn: 'VKN_CLINIC_HEALTH_03',
              sellerTitle: 'Narven Termal Sağlık ve Medikal Ltd.',
              balanceTry: '4200.00',
              lineItems: [
                { postingDate: '2026-11-12', code: 'FTR-BAL', description: 'Balneotherapy & Peloid Cure (KDV 13/l)', amountTry: '2800.00' },
                { postingDate: '2026-11-12', code: 'MED-HYD', description: 'Physician Hydrotherapy Consultation', amountTry: '1400.00' },
              ],
            },
            {
              windowNumber: 4,
              purpose: 'Retail & External Outlets',
              sellerVkn: 'VKN_RETAIL_OUTLETS_04',
              sellerTitle: 'Narven Ticari İşletmeler A.Ş.',
              balanceTry: '1850.00',
              lineItems: [
                { postingDate: '2026-11-12', code: 'POS-CHK', description: 'Anatolian Grill A-La-Carte Adisyon', amountTry: '1250.00' },
                { postingDate: '2026-11-12', code: 'SPA-RET', description: 'Organic Thermal Mineral Retail Kit', amountTry: '600.00' },
              ],
            },
          ],
        },
      ],
    };

    it('renders empty state instead of fake 14,616.00 fixtures when live folios are empty', () => {
      const emptyTree = <NWindowFolioScreen liveState={{ folios: [] }} />;
      const emptyHtml = renderToHtml(emptyTree);
      expect(emptyHtml).toContain('data-testid="pms-05-empty-windows"');
      expect(emptyHtml).not.toContain('14616.00');
      expect(emptyHtml).not.toContain('Narven Otelcilik A.Ş.');
    });

    it('renders 1 Window = 1 Seller VKN headers and GİB e-Fatura readiness badge', () => {
      const onSelectWinMock = vi.fn();
      const tree = <NWindowFolioScreen windows={testFolioWindows} onSelectWindow={onSelectWinMock} />;
      const html = renderToHtml(tree);

      expect(html).toContain('data-testid="pms-05-folio-studio"');
      expect(html).toContain('data-testid="gib-efatura-badge"');

      // Verify all 4 legal entity windows
      const win1 = queryByTestId(tree, 'folio-window-1');
      expect(win1).toBeDefined();
      expect(getTextContent(win1)).toContain('VKN_HOTEL_OPCO_01');
      expect(getTextContent(win1)).toContain('Narven Otelcilik A.Ş.');

      const win2 = queryByTestId(tree, 'folio-window-2');
      expect(win2).toBeDefined();
      expect(getTextContent(win2)).toContain('VKN_HOA_DEVREMULK_02');
      expect(getTextContent(win2)).toContain('Narven Termal Devremülk İşletme Koop.');

      const win3 = queryByTestId(tree, 'folio-window-3');
      expect(win3).toBeDefined();
      expect(getTextContent(win3)).toContain('VKN_CLINIC_HEALTH_03');

      const win4 = queryByTestId(tree, 'folio-window-4');
      expect(win4).toBeDefined();
      expect(getTextContent(win4)).toContain('VKN_RETAIL_OUTLETS_04');

      // Test window selection
      triggerClick(tree, 'folio-window-2');
      expect(onSelectWinMock).toHaveBeenCalledWith(2);
    });

    it('renders exact 8-Step Turkish Hospitality Tax Waterfall breakdown as exact decimal strings', () => {
      const tree = (
        <NWindowFolioScreen
          windows={testFolioWindows}
          taxWaterfall={{
            grossAmount: '14500.00',
            discountAmount: '1450.00',
            netTaxableBase: '13050.00',
            accommodationTax2Pct: '261.00',
            vatAmount: '1305.00',
            grandTotal: '14616.00',
          }}
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('14500.00');
      expect(html).toContain('-1450.00');
      expect(html).toContain('13050.00');
      expect(html).toContain('261.00');
      expect(html).toContain('1305.00');
      expect(html).toContain('14616.00');
      expect(html).toContain('Konaklama Vergisi %2');
      expect(html).toContain('Statutory KDV (%10)');
    });

    it('enforces 1 Window = 1 Seller VKN rule via FolioWindowScreenController', () => {
      const controller = new FolioWindowScreenController();
      expect(controller.getActiveWindowId()).toBe(1);

      controller.setActiveWindowId(2);
      expect(controller.getActiveWindowId()).toBe(2);

      const gibReadiness = controller.verifyGibReadiness(1);
      expect(gibReadiness.ready).toBe(true);
      expect(gibReadiness.vkn).toBe('VKN_HOTEL_OPCO_01');
      expect(gibReadiness.schemaVersion).toBe('UBL-TR 1.2.1');
    });

    it('renders Split / Transfer line buttons, Download PDF Invoice window buttons, and merges live posted/transferred line items into window tables', () => {
      const tree = (
        <NWindowFolioScreen
          windows={testFolioWindows}
          liveState={{
            ...testFoliosLiveState,
            postedLineItems: [
              {
                lineId: 'SPLIT-WIN2-001',
                folioId: 'FOL-001',
                windowNumber: 2,
                amountTry: '1250.00',
                description: 'Split/Transfer (50%) W1 -> W2 Thermal F&B',
                postingDate: '2026-11-12',
              },
            ],
          }}
        />
      );
      const html = renderToHtml(tree);

      // Toolbar split/transfer button
      const toolbarSplitBtn = queryByTestId(tree, 'pms-05-split-transfer-btn');
      expect(toolbarSplitBtn).toBeDefined();
      expect(getTextContent(toolbarSplitBtn)).toContain('Split / Transfer Folio Line');

      // Window PDF invoice buttons (folio-win-1-pdf-btn .. folio-win-4-pdf-btn)
      for (let w = 1; w <= 4; w++) {
        const pdfBtn = queryByTestId(tree, `folio-win-${w}-pdf-btn`);
        expect(pdfBtn).toBeDefined();
        expect(getTextContent(pdfBtn)).toContain('Download PDF Invoice');
      }

      // Window 2 table merges live split/transferred line item and updates Window 2 subtotal
      const win2Table = queryByTestId(tree, 'folio-window-table-2');
      expect(win2Table).toBeDefined();
      expect(getTextContent(win2Table)).toContain('Split/Transfer (50%) W1 -> W2 Thermal F&B');
      expect(getTextContent(win2Table)).toContain('1250.00');
      expect(html).toContain('data-action="open-folio-split-modal"');
      expect(html).toContain('data-entry-id="SPLIT-WIN2-001"');

      // Window 2 balance header reflects merged live line item (3500.00 + 1250.00 = 4750.00 TRY)
      const win2Balance = queryByTestId(tree, 'folio-win-2-balance');
      expect(win2Balance).toBeDefined();
      expect(getTextContent(win2Balance)).toContain('4750.00 TRY');
    });

    it('reduces Window 1 balance from 14,616.00 TRY to 5016.00 TRY and increases Window 2 balance from 3,500.00 TRY to 13100.00 TRY when RM-101 (9,600.00 TRY) is transferred from Window 1 to Window 2', () => {
      const tree = (
        <NWindowFolioScreen
          windows={testFolioWindows}
          liveState={{
            ...testFoliosLiveState,
            postedLineItems: [
              {
                entryId: 'RM-101',
                lineId: 'RM-101',
                folioId: 'FOLIO-1001',
                sourceWindowNumber: 1,
                targetWindowNumber: 2,
                windowNumber: 2,
                amountTry: '9600.00',
                transferredAmountTry: '9600.00',
                description: 'Thermal Suite Nightly Tariff (Transfer W1 -> W2)',
                postingDate: '2026-11-12',
              },
            ],
          }}
        />
      );

      const win1Balance = queryByTestId(tree, 'folio-win-1-balance');
      expect(win1Balance).toBeDefined();
      expect(getTextContent(win1Balance)).toContain('5016.00 TRY');

      const win1Table = queryByTestId(tree, 'folio-window-table-1');
      expect(win1Table).toBeDefined();
      expect(getTextContent(win1Table)).not.toContain('9600.00');
      expect(getTextContent(win1Table)).toContain('PKG-FB');
      expect(getTextContent(win1Table)).toContain('TAX-KV');

      const win2Balance = queryByTestId(tree, 'folio-win-2-balance');
      expect(win2Balance).toBeDefined();
      expect(getTextContent(win2Balance)).toContain('13100.00 TRY');

      const win2Table = queryByTestId(tree, 'folio-window-table-2');
      expect(win2Table).toBeDefined();
      expect(getTextContent(win2Table)).toContain('RM-101');
      expect(getTextContent(win2Table)).toContain('9600.00');
    });

    it('reduces Window 1 balance down to 0.00 TRY when a PAYMENT line of -5016.00 is posted after RM-101 transfer and renders Same-VKN Payer Routing & Cashier Settlement bars', () => {
      const tree = (
        <NWindowFolioScreen
          windows={testFolioWindows}
          liveState={{
            ...testFoliosLiveState,
            postedLineItems: [
              {
                entryId: 'RM-101',
                lineId: 'RM-101',
                folioId: 'FOLIO-1001',
                sourceWindowNumber: 1,
                targetWindowNumber: 2,
                windowNumber: 2,
                amountTry: '9600.00',
                transferredAmountTry: '9600.00',
                description: 'Thermal Suite Nightly Tariff (Transfer W1 -> W2)',
                postingDate: '2026-11-12',
              },
              {
                entryId: 'PMT-CREDIT_CARD_EFT_POS',
                lineId: 'PMT-CREDIT_CARD_EFT_POS',
                code: 'PMT-CREDIT_CARD_EFT_POS',
                folioId: 'FOLIO-1001',
                windowNumber: 1,
                lineType: 'PAYMENT',
                amountTry: '-5016.00',
                description: 'Payment Settlement (CREDIT_CARD_EFT_POS)',
                postingDate: '2026-11-12',
              },
            ],
          }}
        />
      );
      const html = renderToHtml(tree);

      const win1Balance = queryByTestId(tree, 'folio-win-1-balance');
      expect(win1Balance).toBeDefined();
      expect(getTextContent(win1Balance)).toContain('0.00 TRY');

      const payerRoutingBar = queryByTestId(tree, 'pms-05-payer-vkn-routing-bar');
      expect(payerRoutingBar).toBeDefined();
      expect(getTextContent(payerRoutingBar)).toContain('Same-VKN Multi-Payer Routing');
      expect(getTextContent(payerRoutingBar)).toContain('Win 1: Agency Master [Hotel VKN] · Win 2: Guest Extras [Hotel VKN]');
      expect(getTextContent(payerRoutingBar)).toContain('Multi-Entity VKN Routing');

      const paymentBar = queryByTestId(tree, 'pms-05-payment-settlement-bar');
      expect(paymentBar).toBeDefined();

      const settleBtn = queryByTestId(tree, 'pms-05-settle-payment-btn');
      expect(settleBtn).toBeDefined();
      expect(getTextContent(settleBtn)).toContain('Settle Cash / EFT-POS / FX / Cari');

      const voidBtn = queryByTestId(tree, 'pms-05-void-rebate-btn');
      expect(voidBtn).toBeDefined();
      expect(getTextContent(voidBtn)).toContain('Rebate / Void Line (Reason Required)');

      for (let w = 1; w <= 4; w++) {
        const winSettleBtn = queryByTestId(tree, `folio-win-${w}-settle-btn`);
        expect(winSettleBtn).toBeDefined();
        expect(getTextContent(winSettleBtn)).toContain('Settle Window Balance');
      }

      expect(html).toContain('data-action="open-folio-payment-modal"');
      expect(html).toContain('data-action="open-folio-void-modal"');
    });
  });

  // ==========================================================================
  // 4. NightAuditScreen (PMS-10)
  // ==========================================================================
  describe('PMS-10 NightAuditScreen', () => {
    it('renders Live In-House Stays Nightly Posting table (pms-10-live-stays-posting-table) and Download Night Audit Pack PDF button', () => {
      const tree = (
        <NightAuditScreen
          liveState={{
            stays: [
              {
                stayId: 'STAY-LIVE-305',
                roomNumber: '305',
                guestName: 'Bulent Arslan VIP',
                packageCode: 'THERMAL_FB_PLUS',
              },
            ],
          }}
        />
      );
      const html = renderToHtml(tree);

      const postingTable = queryByTestId(tree, 'pms-10-live-stays-posting-table');
      expect(postingTable).toBeDefined();
      expect(getTextContent(postingTable)).toContain('THERMAL_FB_PLUS');
      expect(getTextContent(postingTable)).toContain('Bulent Arslan VIP');
      expect(getTextContent(postingTable)).toContain('Window 1 (VKN_HOTEL_OPCO_01)');

      const pdfBtn = queryByTestId(tree, 'night-audit-pdf-btn');
      expect(pdfBtn).toBeDefined();
      expect(getTextContent(pdfBtn)).toContain('Download Night Audit Pack (PDF)');
      expect(html).toContain('/documents/pdf-download?type=NIGHT_AUDIT_PACK');
    });
    it('renders all 13 stage rows, 0.00 TRY trial balance badge, and run night audit button', () => {
      const onRunMock = vi.fn();
      const tree = (
        <NightAuditScreen
          businessDate="2026-11-12"
          trialBalanceImbalance="0.00"
          stages={CANONICAL_NIGHT_AUDIT_STAGES}
          onRunNightAudit={onRunMock}
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('data-testid="pms-10-night-audit"');
      expect(html).toContain('data-testid="trial-balance-badge"');
      expect(html).toContain('data-testid="run-night-audit-btn"');

      // Verify trial balance badge text
      const trialBadge = queryByTestId(tree, 'trial-balance-badge');
      expect(trialBadge).toBeDefined();
      expect(getTextContent(trialBadge)).toContain('0.00 TRY Imbalance');
      expect(getTextContent(trialBadge)).toContain('ZERO VARIANCE INVARIANT ENFORCED');

      // Verify all 13 stages exist
      for (let i = 1; i <= 13; i++) {
        const stageRow = queryByTestId(tree, `audit-stage-${i}`);
        expect(stageRow).toBeDefined();
      }

      // Verify specific stage names
      const stage1 = queryByTestId(tree, 'audit-stage-1');
      expect(getTextContent(stage1)).toContain('1. Preflight System Health');

      const stage7 = queryByTestId(tree, 'audit-stage-7');
      expect(getTextContent(stage7)).toContain('7. FIN-02 Triple-Ledger Trial Balance Proof');

      const stage12 = queryByTestId(tree, 'audit-stage-12');
      expect(getTextContent(stage12)).toContain('12. Merkle Root Hash Ledger Anchor Seal');

      const stage13 = queryByTestId(tree, 'audit-stage-13');
      expect(getTextContent(stage13)).toContain('13. Night Audit Pipeline Final Closure');

      // Click run night audit
      triggerClick(tree, 'run-night-audit-btn');
      expect(onRunMock).toHaveBeenCalledTimes(1);
    });

    it('executes 13-stage Night Audit pipeline via NightAuditScreenController', async () => {
      const controller = new NightAuditScreenController('2026-11-12');
      expect(controller.getStages().length).toBe(13);
      expect(controller.getTrialBalanceVariance()).toBe('0.00');

      const result = await controller.runNightAudit();
      expect(result.success).toBe(true);
      expect(result.completedStagesCount).toBe(13);
      expect(result.variance).toBe('0.00');
    });

    it('renders all 4 operational pre-flight resolution panels (Discrepancy, No-Show, Due-Out, Rate Variance)', () => {
      const tree = (
        <NightAuditScreen
          liveState={{
            nightAuditDiscrepancies: [
              {
                discrepancyId: 'DISC-TEST-204',
                unitNumber: '204',
                foStatus: 'OCCUPIED',
                hkStatus: 'VACANT',
                kind: 'SKIP_HK_VAC_FO_OCC',
                status: 'OPEN',
              },
            ],
            nightAuditDueInNoShows: [
              {
                reservationId: 'RES-TEST-NOSHOW-01',
                guestName: 'Test No-Show Guest',
                unitNumber: '105',
                status: 'PENDING_ARRIVAL',
              },
            ],
            nightAuditDueOuts: [
              {
                reservationId: 'RES-TEST-104',
                guestName: 'Test Due-Out Guest',
                unitNumber: '104',
                folioBalanceTry: '1250.00',
                status: 'PENDING_CHECKOUT',
              },
            ],
            nightAuditRateVariances: [
              {
                reservationId: 'RES-TEST-RV-01',
                unitNumber: '201',
                rackRateTry: '5,200.00 TRY (BAR_THERMAL_STD)',
                actualRateTry: '4,500.00 TRY',
                varianceTry: '-700.00 TRY',
                reasonCode: 'APPROVED_CORP_OVERRIDE',
              },
            ],
          }}
        />
      );
      const html = renderToHtml(tree);

      // 1. FO vs. HK Room Discrepancy Resolver
      const discrepancyPanel = queryByTestId(tree, 'pms-10-discrepancy-resolver');
      expect(discrepancyPanel).toBeDefined();
      expect(getTextContent(discrepancyPanel)).toContain('Room #204');
      expect(html).toContain('data-action="night-audit-resolve-discrepancy"');

      // 2. Due-In Arrivals Not Checked In (No-Show Gate)
      const noShowPanel = queryByTestId(tree, 'pms-10-noshow-resolver');
      expect(noShowPanel).toBeDefined();
      expect(getTextContent(noShowPanel)).toContain('RES-TEST-NOSHOW-01');
      expect(html).toContain('data-action="night-audit-process-noshow"');

      // 3. Due-Out Departures Not Checked Out (Overstay / Pending Checkout Gate)
      const dueOutPanel = queryByTestId(tree, 'pms-10-dueout-resolver');
      expect(dueOutPanel).toBeDefined();
      expect(getTextContent(dueOutPanel)).toContain('RES-TEST-104');
      expect(html).toContain('data-action="night-audit-resolve-dueout"');

      // 4. Rate Variance & Manual Override Exception Report (Fiyat Farki Raporu)
      const rateVariancePanel = queryByTestId(tree, 'pms-10-rate-variance-report');
      expect(rateVariancePanel).toBeDefined();
      expect(getTextContent(rateVariancePanel)).toContain('APPROVED_CORP_OVERRIDE');

      // 5. Stage 12 Merkle seal must NEVER display the empty-string SHA-256 constant
      expect(html).not.toContain('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');

      // 6. Unhydrated Night Audit renders UNVERIFIED trial balance & never renders hardcoded fake counts/SQLite strings
      expect(html).toContain('FIN-02 TRIAL BALANCE: UNVERIFIED');
      expect(html).not.toContain('482 occupied');
      expect(html).not.toContain('1,248 registered guests');
      expect(html).not.toContain('SQLite emergency packs');
    });
  });

  // ==========================================================================
  // 5. GodViewCommandWallScreen (EXEC-01B)
  // ==========================================================================
  describe('EXEC-01B GodViewCommandWallScreen', () => {
    it('renders 18 telemetry widget cards (W01..W18), time-machine scrubber, and WAN banner', () => {
      const onReturnLiveMock = vi.fn();
      const onMentionMock = vi.fn();
      const onWorkOrderMock = vi.fn();
      const onCapaMock = vi.fn();

      const tree = (
        <GodViewCommandWallScreen
          onReturnToLive={onReturnLiveMock}
          onTriggerMention={onMentionMock}
          onTriggerWorkOrder={onWorkOrderMock}
          onTriggerCapa={onCapaMock}
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('data-testid="exec-01b-god-view"');
      expect(html).toContain('data-testid="god-view-wan-banner"');
      expect(html).toContain('data-testid="time-machine-scrubber"');
      expect(html).toContain('data-testid="universal-action-drawer"');

      // Verify all 18 widgets W01..W18
      const expectedWidgets = [
        'W01', 'W02', 'W03', 'W04', 'W05', 'W06',
        'W07', 'W08', 'W09', 'W10', 'W11', 'W12',
        'W13', 'W14', 'W15', 'W16', 'W17', 'W18',
      ];
      for (const wCode of expectedWidgets) {
        const widgetCard = queryByTestId(tree, `god-view-widget-${wCode}`);
        expect(widgetCard).toBeDefined();
      }

      // Test return to live button
      triggerClick(tree, 'return-to-live-btn');
      expect(onReturnLiveMock).toHaveBeenCalledTimes(1);

      // Test universal action drawer buttons
      triggerClick(tree, 'action-mention-btn');
      expect(onMentionMock).toHaveBeenCalledTimes(1);

      triggerClick(tree, 'action-workorder-btn');
      expect(onWorkOrderMock).toHaveBeenCalledTimes(1);

      triggerClick(tree, 'action-capa-btn');
      expect(onCapaMock).toHaveBeenCalledTimes(1);
    });

    it('renders WAN partition amber banner when campus network is partitioned', () => {
      const tree = (
        <GodViewCommandWallScreen
          timeMachineState={{
            isLiveMode: false,
            scrubberTimestampIso: '2026-11-12T10:15:00.000Z',
            playState: 'PAUSED',
            playbackSpeed: 1,
            isWanPartitioned: true,
            partitionDurationMinutes: 45,
            edgeAutonomousLeaseRemainingMinutes: 675,
            pendingOutboxTxCount: 14,
            bannerTone: 'AMBER_PARTITION_ACTIVE',
            activeDrawer: {
              isOpen: true,
              drawerCode: 'WORK_ORDER_DISPATCH',
              contextId: 'CTX-PUMP-ROOM-02',
              payload: {},
            },
          }}
        />
      );

      const banner = queryByTestId(tree, 'god-view-wan-banner');
      expect(banner).toBeDefined();
      expect(getTextContent(banner)).toContain('WAN PARTITION ACTIVE');
      expect(getTextContent(banner)).toContain('675m lease remaining');
      expect(getTextContent(banner)).toContain('14 outbox tx staged');
    });

    it('controls flight recorder and widgets via GodViewDashboardController', () => {
      const controller = new GodViewDashboardController();
      expect(controller.getWidgets().length).toBe(18);
      expect(controller.getFlightRecorderState().isLiveMode).toBe(true);

      controller.seekHistorical('2026-11-11T12:00:00.000Z');
      expect(controller.getFlightRecorderState().isLiveMode).toBe(false);

      controller.returnToLive();
      expect(controller.getFlightRecorderState().isLiveMode).toBe(true);
    });
  });

  // ==========================================================================
  // 6. BiStudioAndCopilotScreen (EXEC-02, EXEC-03, EXEC-06A)
  // ==========================================================================
  describe('BiStudioAndCopilotScreen (EXEC-02, EXEC-03, EXEC-06A)', () => {
    it('renders USALI Three-Margin Waterfall, Maker-Checker Queue, Frontier Plane Inspector, and AI Omnibox', () => {
      const onApproveMock = vi.fn();
      const onRejectMock = vi.fn();
      const onCopilotMock = vi.fn();

      const tree = (
        <BiStudioAndCopilotScreen
          onApproveProposal={onApproveMock}
          onRejectProposal={onRejectMock}
          onExecuteCopilotTool={onCopilotMock}
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('data-testid="bi-studio-and-copilot"');
      expect(html).toContain('data-testid="usali-three-margin-waterfall"');
      expect(html).toContain('data-testid="maker-checker-queue"');
      expect(html).toContain('data-testid="frontier-plane-inspector"');
      expect(html).toContain('data-testid="ai-copilot-omnibox"');

      // USALI Three-Margin Waterfall
      const usaliCard = queryByTestId(tree, 'usali-three-margin-waterfall');
      expect(usaliCard).toBeDefined();
      expect(getTextContent(usaliCard)).toContain('1. Commercial Margin');
      expect(getTextContent(usaliCard)).toContain('2. Operational Margin');
      expect(getTextContent(usaliCard)).toContain('3. Statutory Margin');
      expect(getTextContent(usaliCard)).toContain('0.00 kuruş (0n)');

      // Maker-Checker Queue
      const queueCard = queryByTestId(tree, 'maker-checker-queue');
      expect(queueCard).toBeDefined();
      expect(getTextContent(queueCard)).toContain('requestedByUserId !== reviewedByUserId');

      triggerClick(tree, 'approve-proposal-btn');
      expect(onApproveMock).toHaveBeenCalledTimes(1);

      triggerClick(tree, 'reject-proposal-btn');
      expect(onRejectMock).toHaveBeenCalledTimes(1);

      // Frontier Plane Inspector
      const frontierCard = queryByTestId(tree, 'frontier-plane-inspector');
      expect(frontierCard).toBeDefined();
      expect(getTextContent(frontierCard)).toContain('DAYTIME COMPLIANCE WINDOW OPEN (UTC+3)');
      expect(getTextContent(frontierCard)).toContain('✓ PASSED (0 prohibited tokens, valid allowlist)');

      // Copilot Omnibox
      const copilotCard = queryByTestId(tree, 'ai-copilot-omnibox');
      expect(copilotCard).toBeDefined();
      triggerClick(tree, 'copilot-execute-btn');
      expect(onCopilotMock).toHaveBeenCalledWith('FIN_AUDIT_VERIFY');
    });

    it('stages, approves, and rejects proposals via MakerCheckerConsoleController', () => {
      const controller = new MakerCheckerConsoleController();
      const dummyHash = 'a'.repeat(64);

      const proposal = controller.stageProposal({
        recommendationId: 'rec_99',
        proposalActionKey: 'AI_DYNAMIC_PRICE_RECOMMENDATION_APPROVE',
        requestedByUserId: 'usr_scheduler_01',
        preconditionStateHash: dummyHash,
      });

      expect(proposal.status).toBe('PENDING_HUMAN_APPROVAL');

      // Requester cannot approve their own proposal
      expect(() => {
        controller.approveProposal(proposal.proposalId, 'usr_scheduler_01', dummyHash);
      }).toThrow(/Maker-Checker Self-Approval Violation/);

      // Checker can approve
      const approved = controller.approveProposal(proposal.proposalId, 'usr_director_02', dummyHash);
      expect(approved.status).toBe('APPROVED_2FA_VERIFIED');
      expect(approved.reviewedByUserId).toBe('usr_director_02');
    });

    it('verifies AI Copilot permissions via AiCopilotDrawerController', () => {
      const controller = new AiCopilotDrawerController('FIN_AUDIT_VERIFY');
      expect(controller.getActiveTool()).toBe('FIN_AUDIT_VERIFY');

      const actorAllowed: ActorContext = {
        id: 'usr_cfo_01',
        roleCode: 'D01_GENERAL_MANAGER',
        roleIndex: 2,
        roleBitmask: [0xffffffffffffffffn, 0xffffffffffffffffn, 0xffffffffffffffffn],
        isActive: true,
        sgkVerified: true,
        allowedVknIds: ['VKN_HOTEL_OPCO_01'],
      };

      const actorDenied: ActorContext = {
        id: 'usr_guest_01',
        roleCode: 'GUEST',
        isActive: false,
        sgkVerified: false,
        allowedVknIds: [],
      };

      expect(controller.canExecute(actorAllowed)).toBe(true);
      expect(controller.canExecute(actorDenied)).toBe(false);
    });
  });

  // ==========================================================================
  // 7. DepartmentHubScreens (SPA-01, TS-02/TS-04, WMS-04, OPS-01)
  // ==========================================================================
  describe('DepartmentHubScreens (SPA-01, TS-02/TS-04, WMS-04, OPS-01)', () => {
    it('renders all four department operational specialization modules', () => {
      const onSpaMock = vi.fn();
      const onTsMock = vi.fn();
      const onWmsMock = vi.fn();
      const onHkMock = vi.fn();

      const tree = (
        <DepartmentHubScreens
          onSpaScheduleSlot={onSpaMock}
          onTsCoolingOffWithdraw={onTsMock}
          onWmsLotPick={onWmsMock}
          onHkDispatchRoom={onHkMock}
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('data-testid="department-hub-screens"');
      expect(html).toContain('data-testid="spa-01-gantt"');
      expect(html).toContain('data-testid="ts-04-contract-vault"');
      expect(html).toContain('data-testid="wms-04-butchery"');
      expect(html).toContain('data-testid="ops-01-hk-board"');

      // SPA-01 Gantt
      const spaCard = queryByTestId(tree, 'spa-01-gantt');
      expect(spaCard).toBeDefined();
      expect(getTextContent(spaCard)).toContain('SPA-01: 5D Thermal Spa');
      expect(getTextContent(spaCard)).toContain('Suite AB-01: Aile Banyosu');
      expect(getTextContent(spaCard)).toContain('Legionella Safe');

      // TS-04 Devremülk Vault
      const tsCard = queryByTestId(tree, 'ts-04-contract-vault');
      expect(tsCard).toBeDefined();
      expect(getTextContent(tsCard)).toContain('14-Day Cayma Countdown: Day 4 of 14');
      expect(getTextContent(tsCard)).toContain('Senet Vault: 12 Promissory Notes');

      // WMS-04 Butchery Yield
      const wmsCard = queryByTestId(tree, 'wms-04-butchery');
      expect(wmsCard).toBeDefined();
      expect(getTextContent(wmsCard)).toContain('Yield: 74.2% Prime Cuts');
      expect(getTextContent(wmsCard)).toContain('72h Witness Sample (#SN-8812) Staged');

      // OPS-01 Housekeeping Board
      const hkCard = queryByTestId(tree, 'ops-01-hk-board');
      expect(hkCard).toBeDefined();
      expect(getTextContent(hkCard)).toContain('Fatma Yılmaz');
      expect(getTextContent(hkCard)).toContain('Effort Credits: 18 / 24 Credits Completed');
      expect(getTextContent(hkCard)).toContain('ZERO SLEEP/SKIP DISCREPANCIES');
    });

    it('verifies CutoverReconciliationScreenController runbook and parity gate status', () => {
      const controller = new CutoverReconciliationScreenController();
      const status = controller.getStatus();

      expect(status.phaseA1MasterCrosswalk.isFrozen).toBe(true);
      expect(status.phaseA2ShadowReplay.targetParityVarianceTry).toBe('0.00');
      expect(status.phaseA2ShadowReplay.gatePassed).toBe(true);
      expect(status.phaseBOvernightTimeline.startTimeTrt).toBe('23:30');
    });
  });

  // ==========================================================================
  // 8. MultiVknFinanceAndGibScreen (FIN-01 & FIN-03)
  // ==========================================================================
  describe('FIN-01 & FIN-03 MultiVknFinanceAndGibScreen', () => {
    it('computes 0.00 TRY consolidated metrics when unseeded instead of fake 249,800,000.00 TRY', () => {
      const emptyHtml = renderToHtml(<MultiVknFinanceAndGibScreen />);
      expect(emptyHtml).toContain('0.00 TRY Variance');
      expect(emptyHtml).not.toContain('249,800,000.00 TRY');
      expect(emptyHtml).not.toContain('403,150,000.00 TRY');
    });

    it('renders Multi-VKN Consolidated Ledger with Narven entities and elimination badge', () => {
      const onSelectEntityMock = vi.fn();
      const onRetryMock = vi.fn();
      const onVoidMock = vi.fn();

      const tree = (
        <MultiVknFinanceAndGibScreen
          entities={DEFAULT_MULTI_VKN_ENTITIES}
          eliminations={DEFAULT_INTERCOMPANY_ELIMINATIONS}
          gibDocuments={DEFAULT_GIB_QUEUE_DOCUMENTS}
          selectedVkn="6290541234"
          onSelectEntity={onSelectEntityMock}
          onRetryGibDocument={onRetryMock}
          onVoidGibDocument={onVoidMock}
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('data-testid="fin-01-multi-vkn-ledger"');
      expect(html).toContain('data-testid="intercompany-elimination-badge"');
      expect(html).toContain('data-testid="gib-queue-table"');

      // Elimination Badge (0.00 TRY Net Elimination Variance)
      const elimBadge = queryByTestId(tree, 'intercompany-elimination-badge');
      expect(elimBadge).toBeDefined();
      expect(getTextContent(elimBadge)).toContain('0.00 TRY Net Elimination Variance');
      expect(getTextContent(elimBadge)).toContain('ZERO-BALANCE INVARIANT VERIFIED');

      // Multi-VKN Entities
      const termalCard = queryByTestId(tree, 'entity-card-TERMAL');
      expect(termalCard).toBeDefined();
      expect(getTextContent(termalCard)).toContain('NARVEN TERMAL A.Ş.');
      expect(getTextContent(termalCard)).toContain('VKN: 6290541234');
      expect(getTextContent(termalCard)).toContain('145,250,000.00 TRY');

      const gyoCard = queryByTestId(tree, 'entity-card-GYO');
      expect(gyoCard).toBeDefined();
      expect(getTextContent(gyoCard)).toContain('NARVEN GYO A.Ş.');
      expect(getTextContent(gyoCard)).toContain('VKN: 6290545678');

      const yonetimCard = queryByTestId(tree, 'entity-card-YONETIM');
      expect(yonetimCard).toBeDefined();
      expect(getTextContent(yonetimCard)).toContain('NARVEN YÖNETİM A.Ş.');
      expect(getTextContent(yonetimCard)).toContain('VKN: 6290549012');

      // Inter-Company Elimination Row
      const elim01 = queryByTestId(tree, 'elimination-row-ELIM-01');
      expect(elim01).toBeDefined();
      expect(getTextContent(elim01)).toContain('136.01.001');
      expect(getTextContent(elim01)).toContain('336.01.001');
      expect(getTextContent(elim01)).toContain('0.00 TRY');

      // GİB UBL-TR 2.1 Queue Table
      const gibTable = queryByTestId(tree, 'gib-queue-table');
      expect(gibTable).toBeDefined();
      expect(getTextContent(gibTable)).toContain('TRM202600000412');
      expect(getTextContent(gibTable)).toContain('e-Fatura');
      expect(getTextContent(gibTable)).toContain('e-Arşiv');
      expect(getTextContent(gibTable)).toContain('e-İrsaliye');

      // Interactive clicks
      triggerClick(tree, 'gib-retry-btn-GIB-DOC-002');
      expect(onRetryMock).toHaveBeenCalledTimes(1);
      expect(onRetryMock).toHaveBeenCalledWith('GIB-DOC-002');

      triggerClick(tree, 'gib-void-btn-GIB-DOC-002');
      expect(onVoidMock).toHaveBeenCalledTimes(1);
      expect(onVoidMock).toHaveBeenCalledWith('GIB-DOC-002');

      triggerClick(tree, 'entity-card-TERMAL');
      expect(onSelectEntityMock).toHaveBeenCalledTimes(1);
      expect(onSelectEntityMock).toHaveBeenCalledWith('6290541234');
    });

    it('manages multi-VKN ledger and GİB retry/void via MultiVknFinanceController', () => {
      const controller = new MultiVknFinanceController();
      expect(controller.getEntities().length).toBe(3);
      expect(controller.getEliminations().length).toBe(3);
      expect(controller.getGibQueue().length).toBe(3);
      expect(controller.getSelectedVkn()).toBe('6290541234');

      controller.setSelectedVkn('6290545678');
      expect(controller.getSelectedVkn()).toBe('6290545678');

      const retryResult = controller.retryGibDocument('GIB-DOC-002');
      expect(retryResult).toBe(true);
      const retriedDoc = controller.getGibQueue().find((d) => d.id === 'GIB-DOC-002');
      expect(retriedDoc?.status).toBe('TRANSMITTED_GIB');

      const voidResult = controller.voidGibDocument('GIB-DOC-001');
      expect(voidResult).toBe(true);
      const voidedDoc = controller.getGibQueue().find((d) => d.id === 'GIB-DOC-001');
      expect(voidedDoc?.status).toBe('VOIDED');
    });
  });

  // ==========================================================================
  // 9. BankPosAndLogoSyncScreen (FIN-04 & FIN-05)
  // ==========================================================================
  describe('FIN-04 & FIN-05 BankPosAndLogoSyncScreen', () => {
    it('renders Turkish bank POS settlements, ÖKC sync, and Logo GL voucher dispatcher', () => {
      const onDispatchMock = vi.fn();
      const onReconcileMock = vi.fn();

      const tree = (
        <BankPosAndLogoSyncScreen
          batches={DEFAULT_BANK_POS_BATCHES}
          voucherLines={DEFAULT_LOGO_VOUCHER_LINES}
          isLogoDispatched={false}
          onDispatchLogoBatch={onDispatchMock}
          onReconcileBank={onReconcileMock}
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('data-testid="fin-04-logo-sync"');
      expect(html).toContain('data-testid="dispatch-logo-batch-btn"');
      expect(html).toContain('data-testid="logo-batch-status"');

      // Bank POS Batches
      const garantiBatch = queryByTestId(tree, 'pos-batch-BATCH-GARANTI-01');
      expect(garantiBatch).toBeDefined();
      expect(getTextContent(garantiBatch)).toContain('Garanti BBVA Virtual POS');
      expect(getTextContent(garantiBatch)).toContain('184,500.00 TRY');
      expect(getTextContent(garantiBatch)).toContain('181,732.50 TRY');

      const ykbBatch = queryByTestId(tree, 'pos-batch-BATCH-YKB-02');
      expect(ykbBatch).toBeDefined();
      expect(getTextContent(ykbBatch)).toContain('Yapı Kredi World POS');

      const isbankBatch = queryByTestId(tree, 'pos-batch-BATCH-ISBANK-01');
      expect(isbankBatch).toBeDefined();
      expect(getTextContent(isbankBatch)).toContain('İş Bankası Maximum POS');

      const akbankBatch = queryByTestId(tree, 'pos-batch-BATCH-AKBANK-03');
      expect(akbankBatch).toBeDefined();
      expect(getTextContent(akbankBatch)).toContain('Akbank Axess Physical ÖKC');

      const ziraatBatch = queryByTestId(tree, 'pos-batch-BATCH-ZIRAAT-01');
      expect(ziraatBatch).toBeDefined();
      expect(getTextContent(ziraatBatch)).toContain('Ziraat Bankkart Physical ÖKC');

      // Logo GL Voucher Dispatch Status
      const statusBadge = queryByTestId(tree, 'logo-batch-status');
      expect(statusBadge).toBeDefined();
      expect(getTextContent(statusBadge)).toContain('STATUS: READY_TO_DISPATCH');

      // Interactive dispatch button trigger
      triggerClick(tree, 'dispatch-logo-batch-btn');
      expect(onDispatchMock).toHaveBeenCalledTimes(1);
    });

    it('manages bank POS batches and dispatch status via BankPosAndLogoSyncController', () => {
      const controller = new BankPosAndLogoSyncController();
      expect(controller.getBatches().length).toBe(5);
      expect(controller.getVoucherLines().length).toBe(7);
      expect(controller.isBatchDispatched()).toBe(false);

      const dispatchResult = controller.dispatchLogoBatch();
      expect(dispatchResult.success).toBe(true);
      expect(dispatchResult.logoVoucherRef).toBe('VCH-20261112-9841');
      expect(controller.isBatchDispatched()).toBe(true);
    });
  });

  // ==========================================================================
  // 10. ElektraCutoverCommandScreen (EXEC-06B & EXEC-10)
  // ==========================================================================
  describe('EXEC-06B ElektraCutoverCommandScreen', () => {
    it('renders all 4 cutover reconciliation checks, 0.00 TRY variance gate badge, and approve trigger', () => {
      const onApproveMock = vi.fn();

      const tree = (
        <ElektraCutoverCommandScreen
          checks={DEFAULT_CUTOVER_CHECKS}
          isApproved={false}
          onApproveCutover={onApproveMock}
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('data-testid="exec-06b-elektra-cutover"');
      expect(html).toContain('data-testid="cutover-go-nogo-badge"');
      expect(html).toContain('data-testid="approve-cutover-btn"');

      // 0.00 TRY Variance Gate Badge
      const gateBadge = queryByTestId(tree, 'cutover-go-nogo-badge');
      expect(gateBadge).toBeDefined();
      expect(getTextContent(gateBadge)).toContain('CUTOVER GATE: GO (0.00 TRY VARIANCE DETECTED');
      expect(getTextContent(gateBadge)).toContain('GATE: UNLOCKED');

      // Check 1: Room Inventory Count
      const chk1 = queryByTestId(tree, 'cutover-check-room-inventory');
      expect(chk1).toBeDefined();
      expect(getTextContent(chk1)).toContain('Room Inventory Count');
      expect(getTextContent(chk1)).toContain('500 Units');
      expect(getTextContent(chk1)).toContain('0 Units (0.00%)');

      // Check 2: Guest & City Ledger Trial Balance
      const chk2 = queryByTestId(tree, 'cutover-check-trial-balance');
      expect(chk2).toBeDefined();
      expect(getTextContent(chk2)).toContain('Guest & City Ledger Trial Balance');
      expect(getTextContent(chk2)).toContain('4,825,900.50 TRY');
      expect(getTextContent(chk2)).toContain('0.00 TRY');

      // Check 3: Future Deposit Liability
      const chk3 = queryByTestId(tree, 'cutover-check-deposit-liability');
      expect(chk3).toBeDefined();
      expect(getTextContent(chk3)).toContain('Future Deposit Liability');
      expect(getTextContent(chk3)).toContain('1,250,400.00 TRY');
      expect(getTextContent(chk3)).toContain('0.00 TRY');

      // Check 4: Timeshare Deed & Senet Balance
      const chk4 = queryByTestId(tree, 'cutover-check-timeshare-senet');
      expect(chk4).toBeDefined();
      expect(getTextContent(chk4)).toContain('Timeshare Deed & Senet Balance');
      expect(getTextContent(chk4)).toContain('18,650,000.00 TRY (142 Active Senets)');
      expect(getTextContent(chk4)).toContain('0.00 TRY');

      // Approve Cutover Trigger
      triggerClick(tree, 'approve-cutover-btn');
      expect(onApproveMock).toHaveBeenCalledTimes(1);
    });

    it('renders approved state correctly when isApproved is true', () => {
      const tree = <ElektraCutoverCommandScreen isApproved={true} />;
      const btn = queryByTestId(tree, 'approve-cutover-btn');
      expect(btn).toBeDefined();
      expect(getTextContent(btn)).toContain('CUTOVER APPROVED & ACTIVE');
    });
  });

  // ==========================================================================
  // 11. ReportCatalogueStudioScreen (RPT-STUDIO)
  // ==========================================================================
  describe('RPT-STUDIO ReportCatalogueStudioScreen', () => {
    it('renders 32 report families, sub-views, 8 export format buttons, and SHA-256 verification pill', () => {
      const onExportMock = vi.fn();
      const onSelectFamilyMock = vi.fn();
      const onSelectViewMock = vi.fn();

      const tree = (
        <ReportCatalogueStudioScreen
          families={REPORT_CATALOGUE}
          selectedFamilyCode="RPT-01"
          selectedViewName="Manager Morning Flash (Yönetim Özeti)"
          sha256Signature="a9f87c6e543210b48c90123456789abcdef0123456789abcdef0123456789abcde"
          onExportFormat={onExportMock}
          onSelectFamily={onSelectFamilyMock}
          onSelectView={onSelectViewMock}
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('data-testid="step6-report-studio"');
      expect(html).toContain('data-testid="report-sha256-pill"');
      expect(html).toContain('data-testid="rpt-studio-live-preview-table"');
      expect(html).not.toContain('384,200.00 TRY');

      // Verify SHA-256 Signature Verification Pill
      const sha256Pill = queryByTestId(tree, 'report-sha256-pill');
      expect(sha256Pill).toBeDefined();
      expect(getTextContent(sha256Pill)).toContain('SHA-256:');
      expect(getTextContent(sha256Pill)).toContain('a9f87c6e543210b48c90123456789abcdef0123456789abcdef0123456789abcde');
      expect(getTextContent(sha256Pill)).toContain('VERIFIED');

      // Verify all 8 Canonical Export Format Buttons
      for (const fmt of CANONICAL_EXPORT_FORMATS) {
        const btn = queryByTestId(tree, `export-format-${fmt}`);
        expect(btn).toBeDefined();
        expect(getTextContent(btn)).toBe(fmt);
      }

      // Interactive Export Trigger
      triggerClick(tree, 'export-format-UBL_XML');
      expect(onExportMock).toHaveBeenCalledTimes(1);
      expect(onExportMock).toHaveBeenCalledWith('UBL_XML');

      triggerClick(tree, 'export-format-PDF');
      expect(onExportMock).toHaveBeenCalledTimes(2);
      expect(onExportMock).toHaveBeenCalledWith('PDF');

      triggerClick(tree, 'export-format-SIGNED_ARCHIVE');
      expect(onExportMock).toHaveBeenCalledTimes(3);
      expect(onExportMock).toHaveBeenCalledWith('SIGNED_ARCHIVE');

      // Family selection
      const rpt02 = queryByTestId(tree, 'report-family-item-RPT-02');
      expect(rpt02).toBeDefined();
      expect(getTextContent(rpt02)).toContain('RPT-02');
      triggerClick(tree, 'report-family-item-RPT-02');
      expect(onSelectFamilyMock).toHaveBeenCalledTimes(1);
      expect(onSelectFamilyMock).toHaveBeenCalledWith('RPT-02');

      // Sub-views tab click
      const viewTab = queryByTestId(tree, 'report-view-tab-Manager Morning Flash (Yönetim Özeti)');
      expect(viewTab).toBeDefined();
      triggerClick(tree, 'report-view-tab-Manager Morning Flash (Yönetim Özeti)');
      expect(onSelectViewMock).toHaveBeenCalledTimes(1);
    });

    it('exports signed payload with deterministic SHA-256 hash via ReportStudioController', () => {
      const controller = new ReportStudioController();
      expect(controller.getActiveFamilyCode()).toBe('RPT-01');

      controller.setActiveFamilyCode('RPT-28');
      expect(controller.getActiveFamilyCode()).toBe('RPT-28');

      const exportResult = controller.exportPayload('LOGO_JSON');
      expect(exportResult.format).toBe('LOGO_JSON');
      expect(exportResult.signatureSha256).toHaveLength(64);
      expect(exportResult.exportedAt).toBeDefined();
    });
  });

  // ==========================================================================
  // 12. ChannelAndRmsScreen (RMS-01 & RMS-03)
  // ==========================================================================
  describe('RMS-01 & RMS-03 ChannelAndRmsScreen', () => {
    it('renders SAN TSG / Paximum / Bedsopia / HotelRunner channels, rate grid, child age-tiers & overbooking shield', () => {
      const onPushMock = vi.fn();
      const onToggleShieldMock = vi.fn();

      const tree = (
        <ChannelAndRmsScreen
          channels={DEFAULT_OTA_CHANNELS}
          rateGrid={DEFAULT_CHANNEL_RATE_GRID}
          childTiers={DEFAULT_CHILD_AGE_TIERS}
          isOverbookingShieldActive={true}
          onPushRates={onPushMock}
          onToggleOverbookingShield={onToggleShieldMock}
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('data-testid="rms-01-channel-grid"');
      expect(html).toContain('data-testid="overbooking-shield-badge"');
      expect(html).toContain('data-testid="push-channel-rates-btn"');

      // Overbooking Shield Status
      const shieldBadge = queryByTestId(tree, 'overbooking-shield-badge');
      expect(shieldBadge).toBeDefined();
      expect(getTextContent(shieldBadge)).toContain('Lock-Off Physical Unit Overbooking Shield: ACTIVE');
      expect(getTextContent(shieldBadge)).toContain('0 Overbooking Risk | 500+ Units Protected');

      // 4 OTA Channels
      const sanTsgCard = queryByTestId(tree, 'channel-card-SAN_TSG');
      expect(sanTsgCard).toBeDefined();
      expect(getTextContent(sanTsgCard)).toContain('SAN TSG / TourVisio');
      expect(getTextContent(sanTsgCard)).toContain('CONNECTED_LIVE');
      expect(getTextContent(sanTsgCard)).toContain('124ms');

      const paximumCard = queryByTestId(tree, 'channel-card-PAXIMUM');
      expect(paximumCard).toBeDefined();
      expect(getTextContent(paximumCard)).toContain('Paximum Global Bedbank');

      const bedsopiaCard = queryByTestId(tree, 'channel-card-BEDSOPIA');
      expect(bedsopiaCard).toBeDefined();
      expect(getTextContent(bedsopiaCard)).toContain('Bedsopia Direct Distribution');

      const hotelRunnerCard = queryByTestId(tree, 'channel-card-HOTELRUNNER');
      expect(hotelRunnerCard).toBeDefined();
      expect(getTextContent(hotelRunnerCard)).toContain('HotelRunner Metasearch');

      // Rate Grid
      const dlxRow = queryByTestId(tree, 'rate-row-DLX-THM');
      expect(dlxRow).toBeDefined();
      expect(getTextContent(dlxRow)).toContain('Deluxe Thermal Suite 1+1');
      expect(getTextContent(dlxRow)).toContain('4,500.00 TRY');

      // Child Age-Tier Pricing
      const infantTier = queryByTestId(tree, 'child-tier-card-Infant / Bebek');
      expect(infantTier).toBeDefined();
      expect(getTextContent(infantTier)).toContain('0–6 Yaş');
      expect(getTextContent(infantTier)).toContain('0.00 TRY');

      const juniorTier = queryByTestId(tree, 'child-tier-card-Junior / Çocuk');
      expect(juniorTier).toBeDefined();
      expect(getTextContent(juniorTier)).toContain('7–12 Yaş');
      expect(getTextContent(juniorTier)).toContain('2,250.00 TRY');

      // Interactive push rates button trigger
      triggerClick(tree, 'push-channel-rates-btn');
      expect(onPushMock).toHaveBeenCalledTimes(1);
    });

    it('manages channel overbooking shield toggle and rate push via ChannelAndRmsController', () => {
      const controller = new ChannelAndRmsController();
      expect(controller.isShieldActive()).toBe(true);

      const toggled = controller.toggleShield();
      expect(toggled).toBe(false);
      expect(controller.isShieldActive()).toBe(false);

      const pushResult = controller.pushRates();
      expect(pushResult.pushedCount).toBe(3);
      expect(pushResult.channels).toContain('SAN_TSG');
      expect(pushResult.channels).toContain('HOTELRUNNER');
    });
  });

  // ==========================================================================
  // 13. BanquetAndMiceScreen (MICE-01 & MICE-02)
  // ==========================================================================
  describe('MICE-01 & MICE-02 BanquetAndMiceScreen', () => {
    it('renders BEO studio, pick-up curve, AV allocations, and master vs individual split-folio routing', () => {
      const onPublishMock = vi.fn();
      const onRouteSplitMock = vi.fn();

      const tree = (
        <BanquetAndMiceScreen
          beo={DEFAULT_BEO}
          pickUpStats={DEFAULT_PICKUP_STATS}
          venueAllocations={DEFAULT_VENUE_ALLOCATIONS}
          routingRules={DEFAULT_FOLIO_ROUTING_RULES}
          onPublishBeo={onPublishMock}
          onRouteFolioSplit={onRouteSplitMock}
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('data-testid="mice-01-beo-studio"');
      expect(html).toContain('data-testid="publish-beo-btn"');
      expect(html).toContain('data-testid="configure-split-folio-btn"');

      // Active BEO Data
      expect(html).toContain('BEO-2026-11-0042');
      expect(html).toContain('Türkiye Termal &amp; Sağlık Turizmi Zirvesi 2026');
      expect(html).toContain('250 Pax');

      // Venues
      const mainVenue = queryByTestId(tree, 'venue-card-Grand Narven Balo Salonu (Salon A + B Birleşik)');
      expect(mainVenue).toBeDefined();
      expect(getTextContent(mainVenue)).toContain('Classroom / Gala Plenary');
      expect(getTextContent(mainVenue)).toContain('Line-Array PA System');

      // Folio Routing Rules (Window 1 vs Window 2)
      const ruleW1 = queryByTestId(tree, 'folio-routing-card-w1');
      expect(ruleW1).toBeDefined();
      expect(getTextContent(ruleW1)).toContain('Window 1: Master Corporate Group Folio');
      expect(getTextContent(ruleW1)).toContain('120.02.0491');

      const ruleW2 = queryByTestId(tree, 'folio-routing-card-w2');
      expect(ruleW2).toBeDefined();
      expect(getTextContent(ruleW2)).toContain('Window 2: Individual Guest Incidentals Folio');

      // Interactive Publish BEO Trigger
      triggerClick(tree, 'publish-beo-btn');
      expect(onPublishMock).toHaveBeenCalledTimes(1);
      expect(onPublishMock).toHaveBeenCalledWith('BEO-2026-11-0042');

      // Interactive Configure Split Folio Trigger
      triggerClick(tree, 'configure-split-folio-btn');
      expect(onRouteSplitMock).toHaveBeenCalledTimes(1);
    });

    it('manages BEO publication state via BanquetAndMiceController', () => {
      const controller = new BanquetAndMiceController();
      const initialBeo = controller.getBeo();
      expect(initialBeo.beoNumber).toBe('BEO-2026-11-0042');

      const published = controller.publishBeo();
      expect(published.status).toBe('PUBLISHED_LOCKED');
    });
  });

  // ==========================================================================
  // 14. HrPdksAndKvkkScreen (HR-01, HR-02 & SEC-02)
  // ==========================================================================
  describe('HR-01, HR-02 & SEC-02 HrPdksAndKvkkScreen', () => {
    it('renders biometric turnstile roster, SGK gate badge, and KVKK privacy vault with crypto-shredding', () => {
      const onVerifySgkMock = vi.fn();
      const onCryptoShredMock = vi.fn();

      const tree = (
        <HrPdksAndKvkkScreen
          staffRoster={DEFAULT_STAFF_ROSTER}
          dsarRequests={DEFAULT_DSAR_REQUESTS}
          isSgkVerified={true}
          isShredded={false}
          onVerifySgk={onVerifySgkMock}
          onCryptoShredDsar={onCryptoShredMock}
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('data-testid="hr-01-pdks-roster"');
      expect(html).toContain('data-testid="sgk-gate-badge"');
      expect(html).toContain('data-testid="kvkk-privacy-vault"');
      expect(html).toContain('data-testid="verify-sgk-btn"');
      expect(html).toContain('data-testid="crypto-shred-btn-DSAR-2026-089"');

      // SGK Active Verified Gate Badge
      const sgkBadge = queryByTestId(tree, 'sgk-gate-badge');
      expect(sgkBadge).toBeDefined();
      expect(getTextContent(sgkBadge)).toContain('SGK Active Verified: Gate Clear');
      expect(getTextContent(sgkBadge)).toContain('GATE PASS: UNLOCKED');

      // Staff Roster Rows
      const emp1082 = queryByTestId(tree, 'staff-row-EMP-1082');
      expect(emp1082).toBeDefined();
      expect(getTextContent(emp1082)).toContain('Mehmet Can Demir');
      expect(getTextContent(emp1082)).toContain('07:52 TRT');
      expect(getTextContent(emp1082)).toContain('ON_DUTY');

      const emp1144 = queryByTestId(tree, 'staff-row-EMP-1144');
      expect(emp1144).toBeDefined();
      expect(getTextContent(emp1144)).toContain('Ayşe Gökçe Yılmaz');

      // KVKK Privacy Vault
      const vault = queryByTestId(tree, 'kvkk-privacy-vault');
      expect(vault).toBeDefined();
      expect(getTextContent(vault)).toContain('KVKK / İYS DSAR & Crypto-Shredding Privacy Vault');
      expect(getTextContent(vault)).toContain('Law 6698');

      const dsar089 = queryByTestId(tree, 'dsar-row-DSAR-2026-089');
      expect(dsar089).toBeDefined();
      expect(getTextContent(dsar089)).toContain('RIGHT_TO_ERASURE');
      expect(getTextContent(dsar089)).toContain('STAGED_READY_TO_SHRED');

      // Interactive verify SGK button trigger
      triggerClick(tree, 'verify-sgk-btn');
      expect(onVerifySgkMock).toHaveBeenCalledTimes(1);

      // Interactive crypto-shred button trigger
      triggerClick(tree, 'crypto-shred-btn-DSAR-2026-089');
      expect(onCryptoShredMock).toHaveBeenCalledTimes(1);
      expect(onCryptoShredMock).toHaveBeenCalledWith('DSAR-2026-089');
    });

    it('manages SGK gate verification and DSAR crypto-shredding via HrPdksAndKvkkController', () => {
      const controller = new HrPdksAndKvkkController();
      expect(controller.getSgkStatus()).toBe(true);
      expect(controller.getDsarRequests().length).toBe(2);

      const verified = controller.verifySgk();
      expect(verified).toBe(true);

      expect(controller.isTicketShredded('DSAR-2026-089')).toBe(false);
      const shredResult = controller.cryptoShred('DSAR-2026-089');
      expect(shredResult).toBe(true);
      expect(controller.isTicketShredded('DSAR-2026-089')).toBe(true);

      const shreddedDoc = controller.getDsarRequests().find((d) => d.ticketId === 'DSAR-2026-089');
      expect(shreddedDoc?.status).toBe('COMPLETED');
    });
  });

  // ==========================================================================
  // 12. MED-01..04 MedicalFtrAndHealthTourismScreen
  // ==========================================================================
  describe('MED-01..04 MedicalFtrAndHealthTourismScreen', () => {
    it('renders FTR prescription matrix, 8-point health tourism KDV 13/l audit gate, and revir triage log', () => {
      const onApproveExemptionMock = vi.fn();

      const tree = (
        <MedicalFtrAndHealthTourismScreen
          prescriptions={DEFAULT_FTR_PRESCRIPTIONS}
          healthTourismAudits={DEFAULT_HEALTH_TOURISM_AUDITS}
          triageCases={DEFAULT_TRIAGE_CASES}
          narcoticsLogs={DEFAULT_NARCOTICS_LOGS}
          isExemptionApproved={false}
          onApproveKdvExemption={onApproveExemptionMock}
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('data-testid="med-01-ftr-clinic"');
      expect(html).toContain('data-testid="ftr-cure-schedule-grid"');
      expect(html).toContain('data-testid="health-tourism-kdv-gate"');
      expect(html).toContain('data-testid="approve-kdv-exemption-btn"');
      expect(html).toContain('data-testid="med-04-revir-triage"');

      // FTR Cure Scheduler assertions
      const grid = queryByTestId(tree, 'ftr-cure-schedule-grid');
      expect(grid).toBeDefined();
      expect(getTextContent(grid)).toContain('Lukas Weber');
      expect(html).not.toContain('HL7 FHIR R4: CONNECTED_ACK');
      expect(html).toContain('CLINIC_LOCAL_DOSSIER_ONLY | FHIR_DISCONNECTED');
      expect(getTextContent(grid)).toContain('RX-FTR-2026-041');
      expect(getTextContent(grid)).toContain('Lumbar Spondylosis');
      expect(getTextContent(grid)).toContain('Thermal Balneotherapy');
      expect(getTextContent(grid)).toContain('Radon Inhalation');
      expect(getTextContent(grid)).toContain('Peloid Mud Bath');
      expect(getTextContent(grid)).toContain('Dr. Selim Arslan');

      const rx088 = queryByTestId(tree, 'ftr-rx-row-RX-FTR-2026-088');
      expect(rx088).toBeDefined();
      expect(getTextContent(rx088)).toContain('Fatima Al-Mansoor');
      expect(getTextContent(rx088)).toContain('Rheumatoid Arthritis');

      // 8-Point Health Tourism KDV Art. 13/l Exemption Gate assertions
      const kdvGate = queryByTestId(tree, 'health-tourism-kdv-gate');
      expect(kdvGate).toBeDefined();
      expect(getTextContent(kdvGate)).toContain('KDVK-13/l');
      expect(getTextContent(kdvGate)).toContain('DE9872145');
      expect(getTextContent(kdvGate)).toContain('AKR-SAGTUR-2026-8812');
      expect(getTextContent(kdvGate)).toContain('18500.00 TRY'); // Unbundled 0% KDV medical cure
      expect(getTextContent(kdvGate)).toContain('12200.00 TRY'); // Taxable thermal accommodation
      expect(getTextContent(kdvGate)).toContain('30700.00 TRY'); // Total
      expect(getTextContent(kdvGate)).toContain('GATE-01');
      expect(getTextContent(kdvGate)).toContain('GATE-08');

      // Interactive Approve Exemption Button
      triggerClick(tree, 'approve-kdv-exemption-btn');
      expect(onApproveExemptionMock).toHaveBeenCalledTimes(1);
      expect(onApproveExemptionMock).toHaveBeenCalledWith('HT-AUDIT-2026-089');

      // Revir Emergency Triage & Narcotics Log
      const revir = queryByTestId(tree, 'med-04-revir-triage');
      expect(revir).toBeDefined();
      expect(getTextContent(revir)).toContain('TRI-2026-004');
      expect(getTextContent(revir)).toContain('Elena Petrova');
      expect(getTextContent(revir)).toContain('YELLOW_URGENT');
      expect(getTextContent(revir)).toContain('Thermal Pool Syncope');
      expect(getTextContent(revir)).toContain('REVIR-NARCO-SAFE-01');
      expect(getTextContent(revir)).toContain('Pethidine HCl');
      expect(getTextContent(revir)).toContain('+2.8°C');
      expect(getTextContent(revir)).toContain('SEAL-998412');
    });

    it('manages FTR cure protocols and statutory KDV exemption via MedicalFtrClinicController', () => {
      const controller = new MedicalFtrClinicController();
      expect(controller.getCureSchedules().length).toBe(3);
      expect(controller.getHealthTourismAudits().length).toBe(1);
      expect(controller.getTriageCases().length).toBe(2);
      expect(controller.getNarcoticsLogs().length).toBe(3);

      expect(controller.isExemptionApproved('HT-AUDIT-2026-089')).toBe(false);
      const approveResult = controller.approveKdvExemption('HT-AUDIT-2026-089');
      expect(approveResult).toBe(true);
      expect(controller.isExemptionApproved('HT-AUDIT-2026-089')).toBe(true);

      const audit = controller.getAudit('HT-AUDIT-2026-089');
      expect(audit?.exemptionStatus).toBe('KDV_13_L_EXEMPTION_APPROVED');

      // Cold chain telemetry verification
      const coldChain = controller.verifyColdChainStatus();
      expect(coldChain.compliant).toBe(true);
      expect(coldChain.sealIntact).toBe(true);
      expect(coldChain.temperatureFormatted).toBe('+2.8°C');

      // New triage entry logging
      controller.logTriageCase({
        caseId: 'TRI-2026-006',
        patientName: 'Klaus Fischer',
        guestRoomOrStaff: 'Room 1704',
        triageLevel: 'GREEN_NON_URGENT',
        chiefComplaint: 'Mild ankle twist on forest trail',
        vitalsSummary: 'BP: 120/75 mmHg | HR: 72 bpm | SpO2: 99%',
        attendingMedicalStaff: 'Dr. Selim Arslan',
        actionDisposition: 'Elastic bandage applied, ice therapy, ibuprofen prescribed',
      });
      expect(controller.getTriageCases().length).toBe(3);
    });
  });

  // ==========================================================================
  // 13. REC-01..08 KidsClubAndRecreationScreen
  // ==========================================================================
  describe('REC-01..08 KidsClubAndRecreationScreen', () => {
    it('renders dual-custodian handoff lock, anaphylaxis epipen alert banner, waiver pad, and ATV fleet board', () => {
      const onVerifyReleaseMock = vi.fn();

      const tree = (
        <KidsClubAndRecreationScreen
          custodyRecords={DEFAULT_KIDS_CUSTODY_RECORDS}
          allergyAlerts={DEFAULT_SEVERE_ALLERGIES}
          waivers={DEFAULT_ACTIVITY_WAIVERS}
          fleet={DEFAULT_FLEET_RENTALS}
          isReleaseVerified={false}
          onVerifyCustodianRelease={onVerifyReleaseMock}
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('data-testid="rec-01-kids-club"');
      expect(html).toContain('data-testid="kids-custody-handoff-badge"');
      expect(html).toContain('data-testid="verify-custodian-release-btn"');
      expect(html).toContain('data-testid="kids-allergy-alert-banner"');
      expect(html).toContain('data-testid="rec-03-waiver-pad"');
      expect(html).toContain('data-testid="rec-05-atv-rental-grid"');

      // Allergy Banner assertions
      const allergyBanner = queryByTestId(tree, 'kids-allergy-alert-banner');
      expect(allergyBanner).toBeDefined();
      expect(getTextContent(allergyBanner)).toContain('Sophie Muller');
      expect(getTextContent(allergyBanner)).toContain('Peanuts & Tree Nuts');
      expect(getTextContent(allergyBanner)).toContain('ANAPHYLAXIS_EPIPEN_REQUIRED');
      expect(getTextContent(allergyBanner)).toContain('Leo Dubois');
      expect(getTextContent(allergyBanner)).toContain('Hymenoptera / Bee & Wasp');

      // Custody Handoff Lock assertions
      const badge = queryByTestId(tree, 'kids-custody-handoff-badge');
      expect(badge).toBeDefined();
      expect(getTextContent(badge)).toContain('ANTI-STRANGER RELEASE LOCK: ENGAGED & ACTIVE');

      const kid001 = queryByTestId(tree, 'custody-row-KID-2026-001');
      expect(kid001).toBeDefined();
      expect(getTextContent(kid001)).toContain('Can Yılmaz');
      expect(getTextContent(kid001)).toContain('Deniz Yılmaz');
      expect(getTextContent(kid001)).toContain('Barış Yılmaz');
      expect(getTextContent(kid001)).toContain('LOCKED_ANTI_STRANGER');

      // Interactive Verify Custodian Release button
      triggerClick(tree, 'verify-custodian-release-btn');
      expect(onVerifyReleaseMock).toHaveBeenCalledTimes(1);
      expect(onVerifyReleaseMock).toHaveBeenCalledWith('KID-2026-001', '7a8f');

      // REC-03 Waiver Pad assertions
      const waiverPad = queryByTestId(tree, 'rec-03-waiver-pad');
      expect(waiverPad).toBeDefined();
      expect(getTextContent(waiverPad)).toContain('REC-03-WVR-881');
      expect(getTextContent(waiverPad)).toContain('Kaan Öztürk');
      expect(getTextContent(waiverPad)).toContain('Zipline');
      expect(getTextContent(waiverPad)).toContain('SIGNED_VALID');

      // REC-05 ATV Fleet Board assertions
      const fleetGrid = queryByTestId(tree, 'rec-05-atv-rental-grid');
      expect(fleetGrid).toBeDefined();
      expect(getTextContent(fleetGrid)).toContain('REC-05-ATV-01');
      expect(getTextContent(fleetGrid)).toContain('Can-Am Outlander');
      expect(getTextContent(fleetGrid)).toContain('HLM-DOT-8801');
      expect(getTextContent(fleetGrid)).toContain('2500.00 TRY');
      expect(getTextContent(fleetGrid)).toContain('PASSED_TIRE_BRAKE_OK');
    });

    it('enforces anti-stranger release blocking and fleet checkout via KidsClubAndRecreationController', () => {
      const controller = new KidsClubAndRecreationController();
      expect(controller.getCustodyRecords().length).toBe(3);
      expect(controller.getAllergyAlerts().length).toBe(2);
      expect(controller.getWaivers().length).toBe(2);
      expect(controller.getFleet().length).toBe(3);

      // Attempt release with unauthorized stranger PIN
      const failedRelease = controller.verifyCustodianRelease('KID-2026-001', '9999_UNAUTHORIZED');
      expect(failedRelease.success).toBe(false);
      expect(failedRelease.reason).toBe('PIN_MISMATCH_STRANGER_BLOCKED');
      expect(controller.isChildReleased('KID-2026-001')).toBe(false);

      // Successful release with registered primary custodian PIN
      const successRelease = controller.verifyCustodianRelease('KID-2026-001', '7a8f');
      expect(successRelease.success).toBe(true);
      expect(controller.isChildReleased('KID-2026-001')).toBe(true);

      // Waiver signing
      const signed = controller.signWaiver('REC-03-WVR-881', 'hash_updated_123');
      expect(signed).toBe(true);
      expect(controller.isWaiverSigned('REC-03-WVR-881')).toBe(true);

      // Fleet checkout & return
      const checkout = controller.checkoutFleetItem('REC-05-EBIKE-08', 'DL-TEST-99', 'HLM-8899');
      expect(checkout).toBe(true);
      const fleetItem = controller.getFleet().find((f) => f.unitId === 'REC-05-EBIKE-08');
      expect(fleetItem?.rentalStatus).toBe('ON_TRAIL');

      const returned = controller.returnFleetItem('REC-05-EBIKE-08', true);
      expect(returned).toBe(true);
      const returnedItem = controller.getFleet().find((f) => f.unitId === 'REC-05-EBIKE-08');
      expect(returnedItem?.rentalStatus).toBe('AVAILABLE');
    });
  });

  // ==========================================================================
  // 14. FNB-09 & FIN-09 RetailAndConcessionLeasingScreen
  // ==========================================================================
  describe('FNB-09 & FIN-09 RetailAndConcessionLeasingScreen', () => {
    it('renders commercial arcade tenant lease studio comparing base rent vs turnover % and sub-meter utility chargebacks', () => {
      const onPostChargebackMock = vi.fn();

      const tree = (
        <RetailAndConcessionLeasingScreen
          tenants={DEFAULT_RETAIL_TENANTS}
          isChargebackPosted={false}
          onPostRetailChargeback={onPostChargebackMock}
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('data-testid="fnb-09-retail-leasing"');
      expect(html).toContain('data-testid="retail-tenant-table"');
      expect(html).toContain('data-testid="post-retail-chargeback-btn"');

      // Tenant Lease Table assertions
      const table = queryByTestId(tree, 'retail-tenant-table');
      expect(table).toBeDefined();
      expect(getTextContent(table)).toContain('SHOP-KAPALI-01');
      expect(getTextContent(table)).toContain('Derimod Luxury');
      expect(getTextContent(table)).toContain('85000.00 TRY'); // Minimum base rent
      expect(getTextContent(table)).toContain('94250.00 TRY'); // Turnover percentage rent
      expect(getTextContent(table)).toContain('TURNOVER_PERCENTAGE'); // Higher applied rule
      expect(getTextContent(table)).toContain('12450.00 TRY'); // Utility subtotal

      // Shop 02 Base Rent dominance assertion
      const shop02 = queryByTestId(tree, 'tenant-row-SHOP-KAPALI-02');
      expect(shop02).toBeDefined();
      expect(getTextContent(shop02)).toContain('Vakko Resort');
      expect(getTextContent(shop02)).toContain('110000.00 TRY');
      expect(getTextContent(shop02)).toContain('MINIMUM_BASE_RENT');

      // Interactive Post Chargeback Button
      triggerClick(tree, 'post-retail-chargeback-btn');
      expect(onPostChargebackMock).toHaveBeenCalledTimes(1);
      expect(onPostChargebackMock).toHaveBeenCalledWith('SHOP-KAPALI-01');
    });

    it('evaluates minimum base rent vs turnover percentage and executes utility chargebacks via RetailConcessionLeasingController', () => {
      const controller = new RetailConcessionLeasingController();
      expect(controller.getTenants().length).toBe(3);

      // SHOP-KAPALI-01: Turnover rent (94250.00) > Base rent (85000.00) -> TURNOVER_PERCENTAGE
      const rent01 = controller.calculateEffectiveRent('SHOP-KAPALI-01');
      expect(rent01.ruleApplied).toBe('TURNOVER_PERCENTAGE');
      expect(rent01.invoicedRentFormatted).toBe('94250.00 TRY');

      // SHOP-KAPALI-02: Base rent (110000.00) > Turnover rent (85000.00) -> MINIMUM_BASE_RENT
      const rent02 = controller.calculateEffectiveRent('SHOP-KAPALI-02');
      expect(rent02.ruleApplied).toBe('MINIMUM_BASE_RENT');
      expect(rent02.invoicedRentFormatted).toBe('110000.00 TRY');

      // Post chargeback for single tenant
      expect(controller.isChargebackPosted('SHOP-KAPALI-01')).toBe(false);
      const postResult = controller.postChargeback('SHOP-KAPALI-01');
      expect(postResult).toBe(true);
      expect(controller.isChargebackPosted('SHOP-KAPALI-01')).toBe(true);

      // Post all chargebacks batch
      const batchResult = controller.postAllChargebacks();
      expect(batchResult.postedCount).toBe(3);
      expect(controller.isChargebackPosted('SHOP-KAPALI-02')).toBe(true);
      expect(controller.isChargebackPosted('SHOP-KAPALI-03')).toBe(true);
    });
  });
});
