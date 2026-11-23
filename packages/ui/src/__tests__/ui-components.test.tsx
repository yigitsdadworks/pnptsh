/**
 * @panoptesh/ui — UI Components Test Suite
 *
 * Tests:
 * 1. EnterpriseShell.tsx:
 *    - OmniboxModal (Cmd/Ctrl+K jumper with SCREEN, REPORT, TOOL, DIRECT_JUMP badges).
 *    - WanPartitionAmberBanner (Edge Lease offline telemetry banner).
 *    - EightStepWaterfallCard (8-step Turkish hospitality tax waterfall).
 *    - UniversalScreenWorkspace (all 192 screens in SCREEN_CATALOGUE & all 32 reports in REPORT_CATALOGUE with RBAC).
 * 2. PosAndKdsScreens.tsx (@panoptesh/pos-kds-terminal):
 *    - TouchPosTerminalScreen (FNB-01, FNB-06): sub-second offline POS, NFC wristband panel, Split-by-Seat/Item, ÖKC pill.
 *    - CoursePacedKdsScreen (FNB-02, FNB-04): course pacing, SLA badge, bump button, 86'd item bar, buffet monitor.
 * 3. StaffMobileScreens.tsx (@panoptesh/staff-mobile-pwa):
 *    - MaidRoomTurnoverScreen (OPS-02, M-HK-01): effort credit badge, minibar quick-tap logger, offline queue badge.
 *    - ValetAndPoolPlantScreen (PMS-08, OPS-05, SPA-06): valet QR custody & vehicle retrieval, pool plant telemetry & backwash alert.
 * 4. GuestSuperAppScreens.tsx (@panoptesh/guest-owner-superapp):
 *    - GuestAndOwnerSuperAppScreen (APP-01..08): digital key BLE unlocker, thermal bath booker, folio express checkout, Devremülk owner portal.
 */

import { describe, it, expect, vi } from 'vitest';
import {
  h,
  Fragment,
  type VNode,
  type FC,
  renderToHtml,
  queryByTestId,
  queryAllByTestId,
  getTextContent,
  triggerClick,
  OmniboxModal,
  WanPartitionAmberBanner,
  EightStepWaterfallCard,
  UniversalScreenWorkspace,
  OmniboxCommandJumper,
  type OmniboxSearchResult,
  getHospitalityDesignSystemCss,
  getHospitalityClientStyles,
  getHospitalityInteractiveClientScript,
  renderHospitalityClientScriptTag,
} from '@panoptesh/ui';
import {
  SCREEN_CATALOGUE,
  REPORT_CATALOGUE,
} from '@panoptesh/contracts';
import {
  Money,
  Decimal,
  type ActorContext,
} from '@panoptesh/kernel';
import {
  TouchPosTerminalScreen,
  CoursePacedKdsScreen,
} from '@panoptesh/pos-kds-terminal';
import {
  MaidRoomTurnoverScreen,
  ValetAndPoolPlantScreen,
} from '@panoptesh/staff-mobile-pwa';
import {
  GuestAndOwnerSuperAppScreen,
} from '@panoptesh/guest-owner-superapp';

void Fragment;
export type TestNode = VNode;
export type TestComponent = FC<{ title?: string }>;


describe('Enterprise UI Components Suite', () => {
  const superAdminActor: ActorContext = {
    id: 'ACTOR-GM-01',
    roleCode: 'GENERAL_MANAGER',
    roleIndex: 2,
    roleBitmask: [
      0xFFFFFFFFFFFFFFFFn,
      0xFFFFFFFFFFFFFFFFn,
      0xFFFFFFFFFFFFFFFFn,
    ],
    isActive: true,
    sgkVerified: true,
    allowedVknIds: ['VKN_HOTEL_OPCO_01'],
  };

  const unauthorizedActor: ActorContext = {
    id: 'ACTOR-INACTIVE-01',
    roleCode: 'HOUSEKEEPING_MAID',
    roleIndex: 40,
    roleBitmask: [0n, 0n, 0n],
    isActive: false,
    sgkVerified: false,
    allowedVknIds: [],
  };

  // ==========================================================================
  // 1. EnterpriseShell.tsx Tests
  // ==========================================================================
  describe('EnterpriseShell.tsx', () => {
    describe('OmniboxModal', () => {
      it('renders modal overlay and hint badge when isOpen is true with OmniboxCommandJumper', () => {
        const jumper = new OmniboxCommandJumper();
        const vnode = <OmniboxModal isOpen={true} actor={superAdminActor} query="" jumper={jumper} />;
        expect(queryByTestId(vnode, 'omnibox-modal')).toBeDefined();
        expect(queryByTestId(vnode, 'omnibox-hint')).toBeDefined();
        expect(queryByTestId(vnode, 'omnibox-input')).toBeDefined();
        expect(queryByTestId(vnode, 'omnibox-close-btn')).toBeDefined();
        expect(queryAllByTestId(vnode, 'omnibox-close-btn').length).toBe(1);
      });

      it('renders empty when isOpen is false', () => {
        const vnode = <OmniboxModal isOpen={false} actor={superAdminActor} />;
        expect(queryByTestId(vnode, 'omnibox-modal')).toBeUndefined();
      });

      it('renders badges for SCREEN, REPORT, TOOL, and DIRECT_JUMP items', () => {
        const sampleResults: OmniboxSearchResult[] = [
          {
            id: 'item-screen-1',
            type: 'SCREEN',
            code: 'PMS-01',
            title: 'Tape Chart & Rack',
            category: 'Front Office',
            targetUrl: '/screens/pms-01',
            score: 100,
          },
          {
            id: 'item-report-1',
            type: 'REPORT',
            code: 'RPT-01',
            title: 'Daily Manager Flash',
            category: 'Reports',
            targetUrl: '/reports/rpt-01',
            score: 90,
          },
          {
            id: 'item-tool-1',
            type: 'TOOL',
            code: 'FO_ARRIVAL_READ',
            title: 'Read Arrivals Copilot Tool',
            category: 'AI Copilot',
            targetUrl: '/tools/arrival',
            score: 80,
          },
          {
            id: 'item-jump-1',
            type: 'DIRECT_JUMP',
            code: 'ROOM-204',
            title: 'Jump to Room 204',
            category: 'Direct Jump',
            targetUrl: '/screens/pms-01?room=204',
            score: 1000,
          },
        ];

        const vnode = (
          <OmniboxModal
            isOpen={true}
            actor={superAdminActor}
            query="test"
            results={sampleResults}
          />
        );

        expect(queryByTestId(vnode, 'badge-SCREEN')).toBeDefined();
        expect(queryByTestId(vnode, 'badge-REPORT')).toBeDefined();
        expect(queryByTestId(vnode, 'badge-TOOL')).toBeDefined();
        expect(queryByTestId(vnode, 'badge-DIRECT_JUMP')).toBeDefined();

        expect(getTextContent(queryByTestId(vnode, 'badge-SCREEN'))).toBe('SCREEN');
        expect(getTextContent(queryByTestId(vnode, 'badge-REPORT'))).toBe('REPORT');
        expect(getTextContent(queryByTestId(vnode, 'badge-TOOL'))).toBe('TOOL');
        expect(getTextContent(queryByTestId(vnode, 'badge-DIRECT_JUMP'))).toBe('DIRECT_JUMP');
      });

      it('triggers onSelect when an item is clicked', () => {
        const onSelect = vi.fn();
        const sampleResult: OmniboxSearchResult = {
          id: 'test-1',
          type: 'SCREEN',
          code: 'PMS-01',
          title: 'Tape Chart',
          category: 'Front Office',
          targetUrl: '/screens/pms-01',
          score: 100,
        };

        const vnode = (
          <OmniboxModal
            isOpen={true}
            actor={superAdminActor}
            results={[sampleResult]}
            onSelect={onSelect}
          />
        );

        triggerClick(vnode, 'omnibox-item-test-1');
        expect(onSelect).toHaveBeenCalledWith(sampleResult);
      });

      it('triggers onClose when close button is clicked', () => {
        const onClose = vi.fn();
        const vnode = (
          <OmniboxModal
            isOpen={true}
            actor={superAdminActor}
            onClose={onClose}
          />
        );

        triggerClick(vnode, 'omnibox-close-btn');
        expect(onClose).toHaveBeenCalled();
      });
    });

    describe('WanPartitionAmberBanner', () => {
      it('renders online state when not partitioned', () => {
        const vnode = (
          <WanPartitionAmberBanner
            isPartitioned={false}
            partitionDurationMinutes={0}
            edgeAutonomousLeaseRemainingMinutes={720}
            pendingOutboxTxCount={0}
          />
        );

        const banner = queryByTestId(vnode, 'wan-partition-banner');
        expect(banner).toBeDefined();
        expect(getTextContent(queryByTestId(vnode, 'wan-status-badge'))).toContain('WAN ONLINE');
      });

      it('renders amber partitioned banner with edge lease telemetry', () => {
        const onForceSync = vi.fn();
        const vnode = (
          <WanPartitionAmberBanner
            isPartitioned={true}
            partitionDurationMinutes={45}
            edgeAutonomousLeaseRemainingMinutes={180}
            pendingOutboxTxCount={14}
            bannerTone="AMBER_PARTITION_ACTIVE"
            onForceSync={onForceSync}
          />
        );

        const banner = queryByTestId(vnode, 'wan-partition-banner');
        expect(banner).toBeDefined();
        expect(getTextContent(queryByTestId(vnode, 'wan-status-badge'))).toContain('WAN PARTITION ACTIVE');
        expect(getTextContent(queryByTestId(vnode, 'edge-lease-telemetry'))).toContain('180 min remaining');
        expect(getTextContent(queryByTestId(vnode, 'partition-duration'))).toContain('45 min');
        expect(getTextContent(queryByTestId(vnode, 'pending-outbox-count'))).toContain('14 tx queued');
        expect(getTextContent(queryByTestId(vnode, 'banner-tone-pill'))).toBe('AMBER_PARTITION_ACTIVE');

        triggerClick(vnode, 'force-sync-btn');
        expect(onForceSync).toHaveBeenCalled();
      });

      it('renders critical lease expiring tone when lease is under 60 minutes', () => {
        const vnode = (
          <WanPartitionAmberBanner
            isPartitioned={true}
            partitionDurationMinutes={660}
            edgeAutonomousLeaseRemainingMinutes={35}
            pendingOutboxTxCount={88}
          />
        );

        expect(getTextContent(queryByTestId(vnode, 'banner-tone-pill'))).toBe('CRITICAL_LEASE_EXPIRING');
      });
    });

    describe('EightStepWaterfallCard', () => {
      it('renders all 8 steps of the Turkish hospitality tax waterfall', () => {
        const vnode = (
          <EightStepWaterfallCard
            input={{
              baseContractRate: Money.from('5000.00', 'TRY'),
              earlyBirdDiscountPercent: new Decimal('0.10'),
              campaignDiscountPercent: new Decimal('0.05'),
              childSupplements: [Money.from('250.00', 'TRY')],
              stayDate: '2026-06-15',
              kdvRate: new Decimal('0.10'),
            }}
          />
        );

        expect(queryByTestId(vnode, 'eight-step-waterfall-card')).toBeDefined();
        for (let step = 1; step <= 8; step++) {
          const stepNode = queryByTestId(vnode, `waterfall-step-${step}`);
          expect(stepNode, `Step ${step} should be defined`).toBeDefined();
        }

        expect(getTextContent(queryByTestId(vnode, 'waterfall-step-1'))).toContain('5000.00 TRY');
        expect(getTextContent(queryByTestId(vnode, 'waterfall-step-2'))).toContain('500.00 TRY');
        expect(getTextContent(queryByTestId(vnode, 'waterfall-step-4'))).toContain('250.00 TRY');
        expect(getTextContent(queryByTestId(vnode, 'waterfall-step-6'))).toContain('Konaklama Vergisi');
        expect(getTextContent(queryByTestId(vnode, 'waterfall-step-7'))).toContain('KDV');
        expect(getTextContent(queryByTestId(vnode, 'waterfall-step-8'))).toContain('TRY');
      });
    });

    describe('UniversalScreenWorkspace (All 192 Screens & 32 Reports)', () => {
      it('renders successfully across all 192 screens in SCREEN_CATALOGUE', () => {
        expect(SCREEN_CATALOGUE.length).toBe(192);

        for (const screen of SCREEN_CATALOGUE) {
          const vnode = (
            <UniversalScreenWorkspace
              screenId={screen.code}
              actor={superAdminActor}
            />
          );

          const screenRoot = queryByTestId(vnode, `universal-screen-${screen.code}`);
          expect(screenRoot, `Expected screen ${screen.code} to render root`).toBeDefined();

          expect(queryByTestId(vnode, 'screen-code')).toBeDefined();
          expect(getTextContent(queryByTestId(vnode, 'screen-code'))).toBe(screen.code);

          expect(queryByTestId(vnode, 'screen-title')).toBeDefined();
          expect(getTextContent(queryByTestId(vnode, 'screen-title'))).toBe(screen.name);

          expect(queryByTestId(vnode, 'department-badge')).toBeDefined();
          expect(getTextContent(queryByTestId(vnode, 'department-badge'))).toContain(
            String(screen.departmentNo),
          );

          expect(queryByTestId(vnode, 'sync-class-badge')).toBeDefined();
          expect(queryByTestId(vnode, 'screen-action-toolbar')).toBeDefined();
          expect(queryByTestId(vnode, 'screen-workspace-body')).toBeDefined();
        }
      });

      it('renders successfully across all 32 report families in REPORT_CATALOGUE', () => {
        expect(REPORT_CATALOGUE.length).toBe(32);

        for (const report of REPORT_CATALOGUE) {
          const vnode = (
            <UniversalScreenWorkspace
              reportCode={report.code}
              actor={superAdminActor}
            />
          );

          const reportRoot = queryByTestId(vnode, `universal-screen-${report.code}`);
          expect(reportRoot, `Expected report ${report.code} to render root`).toBeDefined();

          expect(queryByTestId(vnode, 'screen-code')).toBeDefined();
          expect(getTextContent(queryByTestId(vnode, 'screen-code'))).toBe(report.code);

          expect(queryByTestId(vnode, 'screen-title')).toBeDefined();
          expect(getTextContent(queryByTestId(vnode, 'screen-title'))).toBe(report.familyName);

          expect(queryByTestId(vnode, 'department-badge')).toBeDefined();
          expect(queryByTestId(vnode, 'sync-class-badge')).toBeDefined();
          expect(getTextContent(queryByTestId(vnode, 'sync-class-badge'))).toBe('CLASS_2_CLOUD_MASTER');

          expect(queryByTestId(vnode, 'screen-action-toolbar')).toBeDefined();
          expect(queryByTestId(vnode, 'screen-workspace-body')).toBeDefined();
        }
      });

      it('renders 403 Access Denied boundary when actor is unauthorized or inactive', () => {
        const vnode = (
          <UniversalScreenWorkspace
            screenId="EXEC-04C"
            actor={unauthorizedActor}
            requiredAction="EXEC_TOGGLE_MUTATE"
          />
        );

        const boundary = queryByTestId(vnode, 'access-denied-boundary');
        expect(boundary).toBeDefined();
        expect(getTextContent(boundary)).toContain('403 Access Denied');

        const message = queryByTestId(vnode, 'access-denied-message');
        expect(message).toBeDefined();
        expect(getTextContent(message)).toContain('ACTOR-INACTIVE-01');

        const reason = queryByTestId(vnode, 'access-denied-reason');
        expect(reason).toBeDefined();
        expect(getTextContent(reason)).toContain('DENIED_INACTIVE_ACTOR');
      });

      it('renders custom children and custom toolbar actions when provided', () => {
        const onCustomClick = vi.fn();
        const vnode = (
          <UniversalScreenWorkspace
            screenId="PMS-01"
            actor={superAdminActor}
            actions={[{ label: 'Special Check-In', onClick: onCustomClick }]}
          >
            <div data-testid="custom-tape-chart-grid">Virtualized Tape Chart Grid</div>
          </UniversalScreenWorkspace>
        );

        expect(queryByTestId(vnode, 'custom-tape-chart-grid')).toBeDefined();
        expect(queryByTestId(vnode, 'action-custom-0')).toBeDefined();

        triggerClick(vnode, 'action-custom-0');
        expect(onCustomClick).toHaveBeenCalled();
      });
    });
  });

  // ==========================================================================
  // 2. PosAndKdsScreens.tsx (@panoptesh/pos-kds-terminal) Tests
  // ==========================================================================
  describe('PosAndKdsScreens.tsx (@panoptesh/pos-kds-terminal)', () => {
    describe('TouchPosTerminalScreen', () => {
      it('renders sub-second Touch POS terminal with NFC panel and ÖKC status pill', () => {
        const onSplitBySeat = vi.fn();
        const onSplitByItem = vi.fn();
        const onWristbandTap = vi.fn();
        const onPrintFiscal = vi.fn();

        const vnode = (
          <TouchPosTerminalScreen
            terminalId="POS-TERM-02"
            waiterName="Zeynep Kaya"
            waiterBadgeId="W-204"
            activeTable="Table 8"
            offlineFloorLimitTry="250.00"
            isAdultZone={true}
            gmp3FiscalStatus="READY"
            onSplitBySeat={onSplitBySeat}
            onSplitByItem={onSplitByItem}
            onWristbandTap={onWristbandTap}
            onPrintFiscalReceipt={onPrintFiscal}
          />
        );

        expect(queryByTestId(vnode, 'fnb-01-pos-terminal')).toBeDefined();
        expect(queryByTestId(vnode, 'nfc-wristband-panel')).toBeDefined();
        expect(queryByTestId(vnode, 'okc-fiscal-pill')).toBeDefined();
        expect(getTextContent(queryByTestId(vnode, 'okc-fiscal-pill'))).toContain('ÖKC GMP-3: READY');

        expect(queryByTestId(vnode, 'split-by-seat-btn')).toBeDefined();
        expect(queryByTestId(vnode, 'split-by-item-btn')).toBeDefined();

        triggerClick(vnode, 'split-by-seat-btn');
        expect(onSplitBySeat).toHaveBeenCalled();

        triggerClick(vnode, 'split-by-item-btn');
        expect(onSplitByItem).toHaveBeenCalled();

        triggerClick(vnode, 'simulate-wristband-tap-btn');
        expect(onWristbandTap).toHaveBeenCalledWith('NFC-EV3-9981-TEST');

        triggerClick(vnode, 'pos-print-fiscal-btn');
        expect(onPrintFiscal).toHaveBeenCalled();
      });
    });

    describe('CoursePacedKdsScreen', () => {
      it('renders KDS station board with course pacing, SLA badges, bump button, and buffet monitor', () => {
        const onBump = vi.fn();
        const sampleTickets = [
          {
            ticketId: 'kds_test_101',
            checkId: 'chk_101',
            tableNumber: '14',
            waiterEmployeeId: 'W-104',
            items: [
              {
                checkLineId: 'cl_1',
                pluName: 'Günün Çorbası (Soup of the Day)',
                quantity: 2,
                stationCode: 'KDS-HOT',
                courseIndex: 1, // STARTER
              },
              {
                checkLineId: 'cl_2',
                pluName: 'Izgara Kuzu Pirzola (Lamb Chops)',
                quantity: 2,
                stationCode: 'KDS-HOT',
                courseIndex: 2, // MAIN
              },
            ],
            state: 'FIRED_TO_STATION' as const,
            createdAt: new Date(),
            isExperiment: false,
            isReconstructed: false,
          },
        ];

        const vnode = (
          <CoursePacedKdsScreen
            stationCode="KDS-GRILL"
            tickets={sampleTickets}
            turnstileHeadcount={184}
            onBumpTicket={onBump}
          />
        );

        expect(queryByTestId(vnode, 'fnb-02-kds-board')).toBeDefined();
        expect(queryByTestId(vnode, 'eighty-six-item-bar')).toBeDefined();
        expect(queryByTestId(vnode, 'fnb-04-buffet-monitor')).toBeDefined();
        expect(getTextContent(queryByTestId(vnode, 'turnstile-headcount-badge'))).toContain('184 Guests');

        expect(queryByTestId(vnode, 'kds-ticket-kds_test_101')).toBeDefined();
        expect(queryByTestId(vnode, 'sla-badge-kds_test_101')).toBeDefined();

        const bumpBtn = queryByTestId(vnode, 'kds-bump-btn-kds_test_101');
        expect(bumpBtn).toBeDefined();

        triggerClick(vnode, 'kds-bump-btn-kds_test_101');
        expect(onBump).toHaveBeenCalledWith('kds_test_101');
      });
    });
  });

  // ==========================================================================
  // 3. StaffMobileScreens.tsx (@panoptesh/staff-mobile-pwa) Tests
  // ==========================================================================
  describe('StaffMobileScreens.tsx (@panoptesh/staff-mobile-pwa)', () => {
    describe('MaidRoomTurnoverScreen', () => {
      it('renders Maid Room Turnover screen with effort credit, minibar logger, and offline queue badge', () => {
        const onStage = vi.fn();
        const onTapMb = vi.fn();

        const vnode = (
          <MaidRoomTurnoverScreen
            roomNumber="Room 408"
            effortCredits="2.5"
            offlineQueueCount={5}
            onTransitionStage={onStage}
            onTapMinibar={onTapMb}
          />
        );

        expect(queryByTestId(vnode, 'ops-02-maid-turnover')).toBeDefined();
        expect(queryByTestId(vnode, 'effort-credit-badge')).toBeDefined();
        expect(getTextContent(queryByTestId(vnode, 'effort-credit-badge'))).toContain('2.5');

        expect(queryByTestId(vnode, 'offline-queue-badge')).toBeDefined();
        expect(getTextContent(queryByTestId(vnode, 'offline-queue-badge'))).toContain('5 queued');

        expect(queryByTestId(vnode, 'ops-03-minibar-logger')).toBeDefined();

        triggerClick(vnode, 'stage-strip-btn');
        expect(onStage).toHaveBeenCalledWith('STRIP_DONE');

        triggerClick(vnode, 'minibar-tap-btn-MB-WATER');
        expect(onTapMb).toHaveBeenCalledWith('MB-WATER');
      });
    });

    describe('ValetAndPoolPlantScreen', () => {
      it('renders Valet QR Custody and Pool Plant Telemetry with backwash interlock alert', () => {
        const onRetrieve = vi.fn();
        const onAck = vi.fn();

        const vnode = (
          <ValetAndPoolPlantScreen
            valetVehicles={[
              {
                ticketId: 'VAL-99',
                licensePlate: '06 TR 1024',
                guestName: 'Emre Can',
                roomNumber: 'Villa 4',
                parkingBay: 'B-01',
                status: 'PARKED',
              },
            ]}
            poolSensors={{
              freeChlorinePpm: '1.50',
              combinedChlorinePpm: '0.12',
              phValue: '7.40',
              orpMv: '735',
              tempCelsius: '39.0',
              backwashInterlockActive: true,
            }}
            onRetrieveVehicle={onRetrieve}
            onAcknowledgeInterlock={onAck}
          />
        );

        expect(queryByTestId(vnode, 'pms-08-bellboy-valet')).toBeDefined();
        expect(queryByTestId(vnode, 'valet-vehicle-VAL-99')).toBeDefined();

        triggerClick(vnode, 'retrieve-btn-VAL-99');
        expect(onRetrieve).toHaveBeenCalledWith('VAL-99');

        expect(queryByTestId(vnode, 'ops-05-pool-telemetry')).toBeDefined();
        expect(queryByTestId(vnode, 'sensor-free-cl')).toBeDefined();
        expect(queryByTestId(vnode, 'sensor-comb-cl')).toBeDefined();
        expect(queryByTestId(vnode, 'sensor-ph')).toBeDefined();
        expect(queryByTestId(vnode, 'sensor-orp')).toBeDefined();
        expect(queryByTestId(vnode, 'sensor-temp')).toBeDefined();

        expect(queryByTestId(vnode, 'backwash-safety-interlock')).toBeDefined();
        triggerClick(vnode, 'interlock-ack-btn');
        expect(onAck).toHaveBeenCalled();
      });
    });
  });

  // ==========================================================================
  // 4. GuestSuperAppScreens.tsx (@panoptesh/guest-owner-superapp) Tests
  // ==========================================================================
  describe('GuestSuperAppScreens.tsx (@panoptesh/guest-owner-superapp)', () => {
    describe('GuestAndOwnerSuperAppScreen', () => {
      it('renders Digital Key, Thermal Bath Booker, Folio Checkout, and Devremülk Owner Portal', () => {
        const onUnlock = vi.fn();
        const onBook = vi.fn();
        const onCheckout = vi.fn();

        const vnode = (
          <GuestAndOwnerSuperAppScreen
            guestName="Dr. Ayşe Yılmaz"
            roomUnitCode="Suite 302"
            activeTab="ALL"
            bleUnlockStatus="READY"
            folioOutstandingBalanceTry="3200.00"
            onUnlockKaleKilit={onUnlock}
            onBookBathSlot={onBook}
            onExpressCheckout={onCheckout}
          />
        );

        expect(queryByTestId(vnode, 'guest-owner-superapp-root')).toBeDefined();

        // 1. Digital Key (APP-02)
        expect(queryByTestId(vnode, 'app-02-digital-key')).toBeDefined();
        triggerClick(vnode, 'ble-unlock-btn');
        expect(onUnlock).toHaveBeenCalled();

        // 2. Thermal Bath Booker (APP-03)
        expect(queryByTestId(vnode, 'app-03-bath-booker')).toBeDefined();
        triggerClick(vnode, 'book-slot-btn-SLOT-BATH-10');
        expect(onBook).toHaveBeenCalledWith('SLOT-BATH-10');

        // 3. Folio & Express Checkout (APP-05)
        expect(queryByTestId(vnode, 'app-05-guest-folio')).toBeDefined();
        expect(getTextContent(queryByTestId(vnode, 'folio-balance-badge'))).toContain('3200.00 TRY');
        triggerClick(vnode, 'express-checkout-btn');
        expect(onCheckout).toHaveBeenCalled();

        // 4. Devremülk Owner Portal (APP-06..08)
        expect(queryByTestId(vnode, 'app-06-owner-portal')).toBeDefined();
        expect(queryByTestId(vnode, 'tapu-status-panel')).toBeDefined();
        expect(queryByTestId(vnode, 'aidat-ledger-panel')).toBeDefined();
        expect(queryByTestId(vnode, 'rci-rental-pool-panel')).toBeDefined();

        // HTML SSR verification
        const html = renderToHtml(vnode);
        expect(html).toContain('data-testid="app-02-digital-key"');
        expect(html).toContain('data-testid="app-03-bath-booker"');
        expect(html).toContain('data-testid="app-05-guest-folio"');
        expect(html).toContain('data-testid="app-06-owner-portal"');
      });
    });
  });

  // ==========================================================================
  // 5. Wave 56 Interactive Client Runtime & Panoptesh Navy CSS Selectors
  // ==========================================================================
  describe('Wave 56: Hospitality Interactive Client Runtime & Design System CSS', () => {
    it('exports Panoptesh Navy CSS selectors for drag-and-drop, horizon controls, folio line actions, and sharer badge', () => {
      const dsCss = getHospitalityDesignSystemCss();
      const clientCss = getHospitalityClientStyles();

      for (const selector of [
        '.tape-bar-dragging',
        '.tape-drop-target-hover',
        '.tape-horizon-controls',
        '.folio-line-actions',
        '.sharer-badge',
      ]) {
        expect(dsCss).toContain(selector);
        expect(clientCss).toContain(selector);
      }

      // Verify Maritime Navy palette compliance
      expect(dsCss).toContain('#0F2038');
      expect(dsCss).toContain('#152A47');
      expect(dsCss).toContain('#1F4E8C');
      expect(dsCss).toContain('#213B5E');
      expect(dsCss).toContain('#E6EDF7');
    });

    it('attaches PanopteshUI controller methods and executes moveTapeChartReservation, resizeTapeChartStay, panTapeChartDates, openGuestProfileModal, and openFolioSplitTransferModal', async () => {
      const scriptSource = getHospitalityInteractiveClientScript('web-enterprise');
      const scriptTag = renderHospitalityClientScriptTag('web-enterprise');
      expect(scriptTag).toContain('<script>');
      expect(scriptSource).toContain('moveTapeChartReservation');
      expect(scriptSource).toContain('resizeTapeChartStay');
      expect(scriptSource).toContain('panTapeChartDates');
      expect(scriptSource).toContain('openGuestProfileModal');
      expect(scriptSource).toContain('openFolioSplitTransferModal');
      expect(scriptSource).toContain('logoAndGibOutbox');
      expect(scriptSource).toContain('/documents/pdf-download');

      // Minimal DOM element mock for runtime verification in Node environment
      class MockElement {
        tagName: string;
        id = '';
        className = '';
        textContent = '';
        private _innerHTML = '';
        value = '';
        colSpan = 1;
        style: Record<string, string> = {};
        dataset: Record<string, string> = {};
        attributes: Map<string, string> = new Map();
        children: MockElement[] = [];
        parentNode: MockElement | null = null;
        listeners: Map<string, Array<(ev?: unknown) => void>> = new Map();
        classList = {
          add: (cls: string) => {
            if (!this.className.split(/\s+/).includes(cls)) {
              this.className = `${this.className} ${cls}`.trim();
            }
          },
          remove: (cls: string) => {
            this.className = this.className
              .split(/\s+/)
              .filter((c) => c !== cls)
              .join(' ');
          },
          contains: (cls: string) => this.className.split(/\s+/).includes(cls),
        };

        constructor(tagName = 'div') {
          this.tagName = tagName.toUpperCase();
        }

        get innerHTML(): string {
          if (this._innerHTML) return this._innerHTML;
          return this.children.map((c) => c.innerHTML).join('');
        }

        set innerHTML(val: string) {
          this._innerHTML = val;
        }

        setAttribute(k: string, v: string) {
          this.attributes.set(k, v);
          if (k === 'id') this.id = v;
        }

        getAttribute(k: string): string | null {
          return this.attributes.get(k) ?? null;
        }

        appendChild(child: MockElement) {
          if (child.parentNode && child.parentNode !== this) {
            child.parentNode.removeChild(child);
          }
          child.parentNode = this;
          this.children.push(child);
          return child;
        }

        removeChild(child: MockElement) {
          this.children = this.children.filter((c) => c !== child);
          child.parentNode = null;
          return child;
        }

        addEventListener(evt: string, fn: (ev?: unknown) => void) {
          const list = this.listeners.get(evt) ?? [];
          list.push(fn);
          this.listeners.set(evt, list);
        }

        click() {
          const handlers = this.listeners.get('click') ?? [];
          for (const hFn of handlers) hFn({});
        }

        closest(): MockElement | null {
          return this.parentNode;
        }

        querySelector(sel: string): MockElement | null {
          if (sel.includes('confirm-btn')) {
            return this.children.flatMap((c) => [c, ...c.children]).find(
              (el) => el.getAttribute('data-testid') === 'panoptesh-modal-confirm-btn'
            ) ?? null;
          }
          const nameMatch = sel.match(/\[name="([^"]+)"\]/);
          if (nameMatch?.[1]) {
            const fieldName = nameMatch[1];
            const inputEl = new MockElement('input');
            inputEl.setAttribute('name', fieldName);
            const defaults: Record<string, string> = {
              reservationId: 'RES-NRV-ARRIVAL-01',
              guestName: 'Prof. Dr. İrem Çelik VIP',
              tcknOrPassport: '28491028374',
              vipTier: 'VIP_GOLD',
              sharers: 'Dr. Emre Çelik, Elif Çelik',
              routingRule: 'SPLIT_SHARERS_50_50',
              specialTrace: '39.5C Private Thermal Bath',
              operationMode: 'SPLIT_BY_PERCENT',
              sourceWindow: '1',
              targetWindow: '2',
              splitPercent: '50',
              amountTry: '625.00',
              reason: '50/50 Sharer Split',
            };
            inputEl.value = defaults[fieldName] ?? '';
            return inputEl;
          }
          return null;
        }

        querySelectorAll(): MockElement[] {
          return [];
        }
      }

      const barEl = new MockElement('div');
      barEl.className = 'tape-res-bar';
      barEl.setAttribute('data-res-id', 'RES-NRV-ARRIVAL-01');
      barEl.setAttribute('data-unit-id', '101');
      barEl.setAttribute('data-span-cols', '4');

      const sourceTd = new MockElement('td');
      sourceTd.setAttribute('colspan', '4');
      sourceTd.appendChild(barEl);

      const targetDropCell = new MockElement('td');
      targetDropCell.className = 'tape-drop-cell';
      targetDropCell.setAttribute('data-drop-unit', '102');

      const headerCell0 = new MockElement('th');
      headerCell0.className = 'tape-date-header-cell';
      headerCell0.setAttribute('data-base-date', '2026-07-14');
      const headerCell1 = new MockElement('th');
      headerCell1.className = 'tape-date-header-cell';
      headerCell1.setAttribute('data-base-date', '2026-07-15');

      const horizonRangeLabel = new MockElement('span');
      horizonRangeLabel.setAttribute('data-testid', 'tape-horizon-range-label');

      const guestLabelEl = new MockElement('span');
      guestLabelEl.setAttribute('data-res-guest-label', 'RES-NRV-ARRIVAL-01');

      const folioTable2 = new MockElement('tbody');
      folioTable2.id = 'folio-window-table-2';

      const folioBalanceBadge2 = new MockElement('span');
      folioBalanceBadge2.setAttribute('data-window-balance', '2');

      const unit101Row = new MockElement('tr');
      unit101Row.setAttribute('data-unit-row', '101');
      const unit101MetaCell = new MockElement('td');
      unit101MetaCell.className = 'tape-room-meta-cell sticky-unit-col';
      unit101MetaCell.textContent = '#101 · Lock-Off Master 2+1';
      const unit101OldSlot = new MockElement('td');
      unit101OldSlot.className = 'tape-empty-slot';
      unit101Row.appendChild(unit101MetaCell);
      unit101Row.appendChild(unit101OldSlot);

      const headEl = new MockElement('head');
      const bodyEl = new MockElement('body');

      const fetchCalls: Array<{ url: string; body: Record<string, unknown> }> = [];
      let nextMoveResponse: Record<string, unknown> = { ok: true };

      const mockFetch = vi.fn(async (url: string, init?: { body?: string }) => {
        const parsedBody = init?.body ? (JSON.parse(init.body) as Record<string, unknown>) : {};
        fetchCalls.push({ url, body: parsedBody });
        if (url.startsWith('/api/pms/tape-chart-grid')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              ok: true,
              dateColumns: [
                { date: '2026-07-17', label: 'Jul 17 Fri' },
                { date: '2026-07-18', label: 'Jul 18 Sat' },
                { date: '2026-07-19', label: 'Jul 19 Sun' },
                { date: '2026-07-20', label: 'Jul 20 Mon' },
              ],
              rows: [
                {
                  unitCode: '101',
                  bookings: [
                    {
                      resId: 'RES-NRV-EARLY-101',
                      guestName: 'Kaan Demir',
                      checkInDate: '2026-07-17',
                      checkOutDate: '2026-07-18',
                      startCol: 0,
                      spanCols: 1,
                      statusClass: 'status-checked-in',
                      barLabel: 'Kaan Demir · RES-NRV-EARLY-101',
                      metaLabel: '2A · Thermal FB+',
                    },
                    {
                      resId: 'RES-NRV-ARRIVAL-01',
                      guestName: 'Prof. Dr. İrem Çelik',
                      checkInDate: '2026-07-18',
                      checkOutDate: '2026-07-20',
                      startCol: 1,
                      spanCols: 2,
                      statusClass: 'status-confirmed',
                      barLabel: 'Prof. Dr. İrem Çelik · RES-NRV-ARRIVAL-01',
                      metaLabel: '2A · Thermal FB+',
                    },
                  ],
                },
              ],
            }),
          };
        }
        if (url === '/api/pms/tape-chart-move') {
          return {
            ok: nextMoveResponse['ok'] !== false,
            status: nextMoveResponse['ok'] === false ? 409 : 200,
            json: async () => nextMoveResponse,
          };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({ ok: true, targetBalanceTry: '4,125.00 TRY', importedCount: 3 }),
        };
      });

      const mockDoc = {
        readyState: 'complete',
        head: headEl,
        body: bodyEl,
        createElement: (tag: string) => new MockElement(tag),
        getElementById: (id: string) => {
          return bodyEl.children.find((c) => c.id === id) ?? null;
        },
        querySelector: (sel: string) => {
          if (sel.includes('tr[data-unit-row="101"]')) return unit101Row;
          if (sel.includes('.tape-res-bar[data-res-id="RES-NRV-ARRIVAL-01"]')) return barEl;
          if (sel.includes('.tape-drop-cell[data-drop-unit="102"]')) return targetDropCell;
          if (sel === '[data-testid="tape-horizon-range-label"]') return horizonRangeLabel;
          if (sel.includes('#folio-window-table-2')) return folioTable2;
          if (sel.includes('[data-window-balance="2"]')) return folioBalanceBadge2;
          return null;
        },
        querySelectorAll: (sel: string) => {
          if (sel.includes('.tape-date-header-cell')) return [headerCell0, headerCell1];
          if (sel.includes('[data-res-guest-label=')) return [guestLabelEl];
          if (sel.includes('.tape-res-bar[data-res-id="RES-NRV-ARRIVAL-01"]')) return [barEl];
          return [];
        },
        addEventListener: vi.fn(),
      };

      const mockWin: Record<string, unknown> = {
        location: { pathname: '/portal', search: '?screen=PMS-01', href: '' },
      };

      const runner = new Function('window', 'document', 'fetch', scriptSource);
      runner(mockWin, mockDoc, mockFetch);

      interface PanopteshUITestContract {
        toast: (...args: unknown[]) => unknown;
        openModal: (...args: unknown[]) => unknown;
        closeModal: () => void;
        openRoomModal: (...args: unknown[]) => unknown;
        openBadgeSwitchModal: () => unknown;
        openFolioChargeModal: (...args: unknown[]) => unknown;
        executeScreenAction: (...args: unknown[]) => Promise<unknown>;
        moveTapeChartReservation: (opts: Record<string, unknown>) => Promise<{
          ok: boolean;
          reason?: string;
          targetUnitId?: string;
          checkInDate?: string;
          checkOutDate?: string;
        }>;
        resizeTapeChartStay: (resId: string, unitId: string, delta: number) => Promise<{ ok: boolean; colSpan: number }>;
        panTapeChartDates: (delta: number) => {
          offsetDays: number;
          startDate?: string;
          endDate?: string;
          rangeLabel: string;
          gridFetchPromise?: Promise<unknown> | null;
        };
        rebuildTapeChartTimelineRowsInDom: (dateColumns: unknown[], rows: unknown[]) => number;
        openGuestProfileModal: (opts: Record<string, unknown>) => MockElement;
        openFolioSplitTransferModal: (opts: Record<string, unknown>) => MockElement;
        openLookToBookModal: (opts?: Record<string, unknown>) => MockElement;
        openGroupRoomingImportModal: (opts?: Record<string, unknown>) => MockElement;
      }

      const ui = mockWin['PanopteshUI'] as PanopteshUITestContract;
      expect(ui).toBeDefined();
      expect(typeof ui.toast).toBe('function');
      expect(typeof ui.openModal).toBe('function');
      expect(typeof ui.closeModal).toBe('function');
      expect(typeof ui.openRoomModal).toBe('function');
      expect(typeof ui.openBadgeSwitchModal).toBe('function');
      expect(typeof ui.openFolioChargeModal).toBe('function');
      expect(typeof ui.executeScreenAction).toBe('function');
      expect(typeof ui.moveTapeChartReservation).toBe('function');
      expect(typeof ui.resizeTapeChartStay).toBe('function');
      expect(typeof ui.panTapeChartDates).toBe('function');
      expect(typeof ui.rebuildTapeChartTimelineRowsInDom).toBe('function');
      expect(typeof ui.openGuestProfileModal).toBe('function');
      expect(typeof ui.openFolioSplitTransferModal).toBe('function');
      expect(typeof ui.openLookToBookModal).toBe('function');
      expect(typeof ui.openGroupRoomingImportModal).toBe('function');

      // 1a. Verify moveTapeChartReservation Blocked by Lock-Off / Room State
      nextMoveResponse = { ok: false, reason: 'LOCKED_BY_PARENT: Unit 202 blocked by Master 201' };
      const blockedRes = await ui.moveTapeChartReservation({
        reservationId: 'RES-NRV-ARRIVAL-01',
        sourceUnitId: '101',
        targetUnitId: '202',
      });
      expect(blockedRes.ok).toBe(false);
      expect(blockedRes.reason).toContain('LOCKED_BY_PARENT');
      expect(barEl.getAttribute('data-unit-id')).toBe('101');

      // 1b. Verify moveTapeChartReservation Success moves DOM node and updates unit attribute
      nextMoveResponse = { ok: true };
      const moveRes = await ui.moveTapeChartReservation({
        reservationId: 'RES-NRV-ARRIVAL-01',
        sourceUnitId: '101',
        targetUnitId: '102',
      });
      expect(moveRes.ok).toBe(true);
      expect(barEl.getAttribute('data-unit-id')).toBe('102');
      expect(targetDropCell.children).toContain(barEl);

      // 1c. Verify resizeTapeChartStay adjusts colSpan in DOM
      sourceTd.appendChild(barEl);
      const resizeRes = await ui.resizeTapeChartStay('RES-NRV-ARRIVAL-01', '102', 1);
      expect(resizeRes.ok).toBe(true);
      expect(resizeRes.colSpan).toBe(5);
      expect(barEl.getAttribute('data-span-cols')).toBe('5');

      // 1d. Verify panTapeChartDates shifts header dates and updates range label
      const panRes = ui.panTapeChartDates(3);
      expect(panRes.offsetDays).toBe(3);
      expect(headerCell0.textContent).toBe('Jul 17 Fri');
      expect(headerCell1.textContent).toBe('Jul 18 Sat');
      expect(horizonRangeLabel.textContent).toContain('Jul 17 Fri');

      const resetRes = ui.panTapeChartDates(0);
      expect(resetRes.offsetDays).toBe(0);
      expect(headerCell0.textContent).toBe('Jul 14 Tue');

      // 2. Verify openGuestProfileModal opens modal and submits to /api/pms/guest-profile-update
      const gpModal = ui.openGuestProfileModal({
        reservationId: 'RES-NRV-ARRIVAL-01',
        unitId: '102',
        guestName: 'Prof. Dr. İrem Çelik',
      });
      expect(gpModal).toBeDefined();
      expect(gpModal.innerHTML).toContain('name="reservationId"');
      expect(gpModal.innerHTML).toContain('name="guestName"');
      expect(gpModal.innerHTML).toContain('name="tcknOrPassport"');
      expect(gpModal.innerHTML).toContain('name="vipTier"');
      expect(gpModal.innerHTML).toContain('name="sharers"');
      expect(gpModal.innerHTML).toContain('name="routingRule"');
      expect(gpModal.innerHTML).toContain('name="specialTrace"');

      const gpConfirmBtn = gpModal.querySelector('[data-testid="panoptesh-modal-confirm-btn"]');
      expect(gpConfirmBtn).not.toBeNull();
      gpConfirmBtn!.click();
      await new Promise((r) => setTimeout(r, 15));
      expect(fetchCalls.some((c) => c.url === '/api/pms/guest-profile-update')).toBe(true);
      expect(guestLabelEl.textContent).toContain('Prof. Dr. İrem Çelik VIP');

      // 3. Verify openFolioSplitTransferModal opens modal and submits to /api/pms/folio-split-transfer
      const fsModal = ui.openFolioSplitTransferModal({
        folioId: 'FOLIO-1001',
        lineId: 'RM-101',
        sourceWindow: '1',
        targetWindow: '2',
      });
      expect(fsModal).toBeDefined();
      expect(fsModal.innerHTML).toContain('name="operationMode"');
      expect(fsModal.innerHTML).toContain('name="sourceWindow"');
      expect(fsModal.innerHTML).toContain('name="targetWindow"');
      expect(fsModal.innerHTML).toContain('name="splitPercent"');
      expect(fsModal.innerHTML).toContain('name="amountTry"');
      expect(fsModal.innerHTML).toContain('name="reason"');

      const fsConfirmBtn = fsModal.querySelector('[data-testid="panoptesh-modal-confirm-btn"]');
      expect(fsConfirmBtn).not.toBeNull();
      fsConfirmBtn!.click();
      await new Promise((r) => setTimeout(r, 15));
      expect(fetchCalls.some((c) => c.url === '/api/pms/folio-split-transfer')).toBe(true);
      expect(folioTable2.children.length).toBe(1);
      expect(folioBalanceBadge2.textContent).toBe('4,125.00 TRY');

      // 4. Verify Wave 66 panTapeChartDates gridFetchPromise & DOM row rebuild with multiple bookings per row
      expect(panRes.startDate).toBe('2026-07-17');
      expect(panRes.gridFetchPromise).toBeDefined();
      await panRes.gridFetchPromise;
      expect(fetchCalls.some((c) => c.url.startsWith('/api/pms/tape-chart-grid?startDate=2026-07-17'))).toBe(true);
      // unit101Row should keep its first meta cell and rebuild 3 date cells (col 0 span 1, col 1 span 2, col 3 empty)
      expect(unit101Row.children[0]).toBe(unit101MetaCell);
      expect(unit101Row.children.length).toBe(4);
      expect(unit101Row.children[1]?.getAttribute('colspan')).toBe('1');
      expect(unit101Row.children[1]?.children[0]?.getAttribute('data-res-id')).toBe('RES-NRV-EARLY-101');
      expect(unit101Row.children[2]?.getAttribute('colspan')).toBe('2');
      expect(unit101Row.children[2]?.children[0]?.getAttribute('data-res-id')).toBe('RES-NRV-ARRIVAL-01');
      expect(unit101Row.children[3]?.className).toContain('tape-drop-cell');

      // 5. Verify Wave 66 horizontal + vertical drop date calculation (targetDropDate shifts checkInDate & checkOutDate)
      const horizMoveRes = await ui.moveTapeChartReservation({
        reservationId: 'RES-NRV-ARRIVAL-01',
        sourceUnitId: '101',
        targetUnitId: '102',
        origCheckInDate: '2026-07-15',
        origCheckOutDate: '2026-07-19',
        targetDropDate: '2026-07-18',
      });
      expect(horizMoveRes.ok).toBe(true);
      expect(horizMoveRes.checkInDate).toBe('2026-07-18');
      expect(horizMoveRes.checkOutDate).toBe('2026-07-22');
      expect(barEl.getAttribute('data-checkin')).toBe('2026-07-18');
      expect(barEl.getAttribute('data-checkout')).toBe('2026-07-22');

      // 6. Verify openLookToBookModal opens modal and posts to /api/pms/look-to-book-quote
      const ltbModal = ui.openLookToBookModal({
        checkInDate: '2026-07-16',
        checkOutDate: '2026-07-20',
        adults: '2',
        childAgesMonths: '84, 150',
        roomCategory: 'DELUXE_THERMAL',
        guestName: 'Doç. Dr. Hakan Yıldız',
      });
      expect(ltbModal).toBeDefined();
      expect(ltbModal.innerHTML).toContain('name="checkInDate"');
      expect(ltbModal.innerHTML).toContain('name="checkOutDate"');
      expect(ltbModal.innerHTML).toContain('name="adults"');
      expect(ltbModal.innerHTML).toContain('name="childAgesMonths"');
      expect(ltbModal.innerHTML).toContain('name="roomCategory"');
      expect(ltbModal.innerHTML).toContain('name="guestName"');
      const ltbConfirmBtn = ltbModal.querySelector('[data-testid="panoptesh-modal-confirm-btn"]');
      expect(ltbConfirmBtn).not.toBeNull();
      ltbConfirmBtn!.click();
      await new Promise((r) => setTimeout(r, 15));
      expect(fetchCalls.some((c) => c.url === '/api/pms/look-to-book-quote')).toBe(true);

      // 7. Verify openGroupRoomingImportModal opens modal and posts to /api/pms/group-rooming-import
      const grpModal = ui.openGroupRoomingImportModal({
        groupCode: 'GRP-TUI-THERMAL-26',
        agencyName: 'TUI Tantur / ETS Kurumsal',
      });
      expect(grpModal).toBeDefined();
      expect(grpModal.innerHTML).toContain('name="groupCode"');
      expect(grpModal.innerHTML).toContain('name="agencyName"');
      expect(grpModal.innerHTML).toContain('name="roomingRowsJson"');
      const grpConfirmBtn = grpModal.querySelector('[data-testid="panoptesh-modal-confirm-btn"]');
      expect(grpConfirmBtn).not.toBeNull();
      grpConfirmBtn!.click();
      await new Promise((r) => setTimeout(r, 15));
      expect(fetchCalls.some((c) => c.url === '/api/pms/group-rooming-import')).toBe(true);
    });

    it('5.2 SPOT 5 client script sets data-last-action-status=FAILED and error toast when /api/screen-action rejects', () => {
      const script = getHospitalityInteractiveClientScript();
      expect(script).toContain("actionBtn.setAttribute('data-last-action-status', 'FAILED')");
      expect(script).toContain("actionBtn.setAttribute('data-last-action-status', 'UNREGISTERED_UI_ACTION')");
      expect(script).toContain("Action Failed', label + ' rejected: ' + String(errText), 'error')");
      expect(script).not.toContain("Command Dispatched', label + ' executed.', 'info'");
    });
  });
});
