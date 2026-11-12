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
});
