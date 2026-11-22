/**
 * @panoptesh/web-enterprise — Slide-Over Contextual Drawer Overlay Engine Test Suite
 *
 * Verifies:
 * 1. 63-Drawer Parent Workspace Mapping:
 *    - verifyAll63DrawersMappedToParentWorkspaces() confirms all 63 DRAWER screens in SCREEN_CATALOGUE
 *      map to canonical PAGE (WORKSPACE) screens in the identical department.
 *    - Master DRAWER_TO_PARENT_WORKSPACE_MAP has zero unmapped drawers and accurate domain overrides.
 * 2. Child Drawer Discovery & Workspace Context Resolution:
 *    - getDrawersForWorkspace retrieves child drawers or department fallbacks.
 *    - resolveWorkspaceAndDrawerContext resolves direct drawer URLs, query-parameter drawers,
 *      and standard page navigations.
 * 3. WorkspaceQuickDrawersStrip:
 *    - Renders data-testid="portal-workspace-drawer-launchers" and slide-over launcher links.
 *    - Highlights active drawer pill and embeds entityId and appSuite into navigation links.
 * 4. ContextualDrawerSlideOverOverlay:
 *    - Renders root <aside data-testid="portal-contextual-drawer-overlay"> with badges, close Esc link,
 *      interactive RPC mutation form (<form data-rpc-form="true">), and child drawer VNode body.
 */

import { describe, it, expect } from 'vitest';
import { h, Fragment, renderToHtml } from '@panoptesh/ui';
import { SCREEN_CATALOGUE } from '@panoptesh/contracts';
import {
  DRAWER_TO_PARENT_WORKSPACE_MAP,
  verifyAll63DrawersMappedToParentWorkspaces,
  getDrawersForWorkspace,
  resolveWorkspaceAndDrawerContext,
  WorkspaceQuickDrawersStrip,
  ContextualDrawerSlideOverOverlay,
  ContextualDrawerOverlayContent,
  isStrictDomainDrawer,
  validateDrawerDomainPayload,
  type WorkspaceAndDrawerContext,
} from '../drawer-overlay-engine.js';

// Ensure JSX Fragment is actively utilized
void Fragment;

describe('Wave 22: Slide-Over Contextual Drawer Overlay Engine & 63-Drawer Mapping', () => {
  // ==========================================================================
  // 1. 63 Drawer Parent Workspace Mapping
  // ==========================================================================
  describe('verifyAll63DrawersMappedToParentWorkspaces()', () => {
    it('confirms all 63 DRAWER screens in SCREEN_CATALOGUE map to valid PAGE parent workspaces', () => {
      const verification = verifyAll63DrawersMappedToParentWorkspaces();

      expect(verification.totalDrawers).toBe(63);
      expect(verification.mappedDrawers).toBe(63);
      expect(verification.allMappedToValidPages).toBe(true);
      expect(verification.unmapped).toEqual([]);
    });

    it('ensures every mapped parent workspace exists in SCREEN_CATALOGUE and shares the drawer department', () => {
      const drawerScreens = SCREEN_CATALOGUE.filter((screen) => screen.type === 'DRAWER');
      const workspaceScreens = new Map(
        SCREEN_CATALOGUE.filter((screen) => screen.type === 'WORKSPACE').map((screen) => [
          screen.code.toUpperCase(),
          screen,
        ]),
      );

      expect(drawerScreens.length).toBe(63);

      for (const drawer of drawerScreens) {
        const parentCode = DRAWER_TO_PARENT_WORKSPACE_MAP[drawer.code.toUpperCase()];
        expect(
          parentCode,
          `Drawer '${drawer.code}' must have a mapped parent in DRAWER_TO_PARENT_WORKSPACE_MAP`,
        ).toBeDefined();

        const parentScreen = workspaceScreens.get((parentCode ?? '').toUpperCase());
        expect(
          parentScreen,
          `Parent '${parentCode}' for drawer '${drawer.code}' must exist in SCREEN_CATALOGUE as a WORKSPACE`,
        ).toBeDefined();

        expect(
          parentScreen?.departmentNo,
          `Drawer '${drawer.code}' (dept ${drawer.departmentNo}) must share department with parent '${parentCode}' (dept ${parentScreen?.departmentNo})`,
        ).toBe(drawer.departmentNo);
      }
    });

    it('verifies explicit domain overrides (PMS-02-RES, PMS-05-SPL, FNB-01-PAY)', () => {
      expect(DRAWER_TO_PARENT_WORKSPACE_MAP['PMS-02-RES']).toBe('PMS-01');
      expect(DRAWER_TO_PARENT_WORKSPACE_MAP['PMS-05-SPL']).toBe('PMS-05');
      expect(DRAWER_TO_PARENT_WORKSPACE_MAP['FNB-01-PAY']).toBe('FNB-01');
    });
  });

  // ==========================================================================
  // 2. Child Drawer Discovery: getDrawersForWorkspace
  // ==========================================================================
  describe('getDrawersForWorkspace()', () => {
    it('retrieves direct child drawers for Revenue Management workspace PMS-12', () => {
      const drawers = getDrawersForWorkspace('PMS-12');
      const drawerCodes = drawers.map((d) => d.code);

      expect(drawers.length).toBe(5);
      expect(drawerCodes).toContain('PMS-12-RTE');
      expect(drawerCodes).toContain('PMS-12-POL');
      expect(drawerCodes).toContain('PMS-12-CAL');
      expect(drawerCodes).toContain('PMS-12-GRP');
      expect(drawerCodes).toContain('PMS-12-AGE');
    });

    it('retrieves child drawers for Front Office workspace PMS-01 and PMS-05', () => {
      const pms01Drawers = getDrawersForWorkspace('PMS-01');
      expect(pms01Drawers.map((d) => d.code)).toContain('PMS-04');

      const pms05Drawers = getDrawersForWorkspace('PMS-05');
      const pms05Codes = pms05Drawers.map((d) => d.code);
      expect(pms05Codes).toContain('PMS-05-HIST');
      expect(pms05Codes).toContain('PMS-06');
    });

    it('falls back to departmental drawers for workspaces without direct drawer mapping', () => {
      // PMS-07 (Queue Room) is in Dept 5, which has drawers PMS-04, PMS-05-HIST, PMS-06, PMS-16
      const pms07Drawers = getDrawersForWorkspace('PMS-07');
      expect(pms07Drawers.length).toBeGreaterThan(0);
      expect(pms07Drawers.every((d) => d.departmentNo === 5)).toBe(true);
    });

    it('returns empty array when workspace is invalid or empty', () => {
      expect(getDrawersForWorkspace('')).toEqual([]);
      expect(getDrawersForWorkspace('NON_EXISTENT_WORKSPACE_999')).toEqual([]);
    });
  });

  // ==========================================================================
  // 3. Context Resolution: resolveWorkspaceAndDrawerContext
  // ==========================================================================
  describe('resolveWorkspaceAndDrawerContext()', () => {
    it('resolves direct drawer navigation (?screen=PMS-04)', () => {
      const ctx = resolveWorkspaceAndDrawerContext({ screenId: 'PMS-04' });

      expect(ctx.isDrawerOverlayActive).toBe(true);
      expect(ctx.activeDrawerId).toBe('PMS-04');
      expect(ctx.workspaceScreenId).toBe('PMS-01');
      expect(ctx.requestedScreenId).toBe('PMS-04');
      expect(ctx.workspaceScreenDef?.code).toBe('PMS-01');
      expect(ctx.activeDrawerDef?.code).toBe('PMS-04');
      expect(ctx.entityId).toBeUndefined();
    });

    it('resolves explicit query drawer parameter (?screen=PMS-01&drawer=PMS-04&entityId=RES-1001)', () => {
      const ctx = resolveWorkspaceAndDrawerContext({
        screenId: 'PMS-01',
        drawerId: 'PMS-04',
        entityId: 'RES-1001',
      });

      expect(ctx.isDrawerOverlayActive).toBe(true);
      expect(ctx.activeDrawerId).toBe('PMS-04');
      expect(ctx.workspaceScreenId).toBe('PMS-01');
      expect(ctx.requestedScreenId).toBe('PMS-01');
      expect(ctx.entityId).toBe('RES-1001');
      expect(ctx.workspaceScreenDef?.code).toBe('PMS-01');
      expect(ctx.activeDrawerDef?.code).toBe('PMS-04');
      expect(ctx.availableChildDrawers.length).toBeGreaterThan(0);
    });

    it('resolves drawer navigation when screenId is itself a drawer', () => {
      const ctx = resolveWorkspaceAndDrawerContext({
        screenId: 'PMS-04',
        drawerId: 'PMS-06',
        entityId: 'FOLIO-2026',
      });

      expect(ctx.isDrawerOverlayActive).toBe(true);
      expect(ctx.activeDrawerId).toBe('PMS-06');
      // Because screenId PMS-04 is a drawer, it resolves to its parent workspace PMS-01
      expect(ctx.workspaceScreenId).toBe('PMS-01');
      expect(ctx.entityId).toBe('FOLIO-2026');
    });

    it('resolves domain override drawer alias (?screen=PMS-02-RES)', () => {
      const ctx = resolveWorkspaceAndDrawerContext({
        screenId: 'PMS-02-RES',
        entityId: 'GUEST-4421',
      });

      expect(ctx.isDrawerOverlayActive).toBe(true);
      expect(ctx.activeDrawerId).toBe('PMS-02-RES');
      expect(ctx.workspaceScreenId).toBe('PMS-01');
      expect(ctx.entityId).toBe('GUEST-4421');
    });

    it('resolves standard PAGE navigation (?screen=PMS-12) with drawer overlay inactive', () => {
      const ctx = resolveWorkspaceAndDrawerContext({ screenId: 'PMS-12' });

      expect(ctx.isDrawerOverlayActive).toBe(false);
      expect(ctx.activeDrawerId).toBeUndefined();
      expect(ctx.activeDrawerDef).toBeUndefined();
      expect(ctx.workspaceScreenId).toBe('PMS-12');
      expect(ctx.workspaceScreenDef?.code).toBe('PMS-12');
      expect(ctx.availableChildDrawers.length).toBe(5);
    });

    it('resolves default fallback when no parameters provided', () => {
      const ctx = resolveWorkspaceAndDrawerContext({});

      expect(ctx.isDrawerOverlayActive).toBe(false);
      expect(ctx.activeDrawerId).toBeUndefined();
      expect(ctx.workspaceScreenId).toBe('PMS-01');
      expect(ctx.requestedScreenId).toBe('PMS-01');
    });
  });

  // ==========================================================================
  // 4. UI Component: WorkspaceQuickDrawersStrip
  // ==========================================================================
  describe('<WorkspaceQuickDrawersStrip />', () => {
    it('renders launcher links for child drawers with data-testid and expected attributes', () => {
      const vnode = (
        <WorkspaceQuickDrawersStrip
          workspaceScreenId="PMS-12"
          activeDrawerId="PMS-12-RTE"
          appSuite="web-enterprise"
          entityId="BAR-STD"
        />
      );

      const html = renderToHtml(vnode);

      expect(html).toContain('data-testid="portal-workspace-drawer-launchers"');
      expect(html).toContain('class="workspace-drawer-launch-strip"');

      // Launcher for PMS-12-RTE
      expect(html).toContain('data-testid="launch-drawer-PMS-12-RTE"');
      expect(html).toContain('data-drawer-code="PMS-12-RTE"');
      expect(html).toContain('drawer=PMS-12-RTE');
      expect(html).toContain('screen=PMS-12');
      expect(html).toContain('entityId=BAR-STD');
      expect(html).toContain('active');

      // Launcher for other child drawers of PMS-12
      expect(html).toContain('data-testid="launch-drawer-PMS-12-POL"');
      expect(html).toContain('data-testid="launch-drawer-PMS-12-CAL"');
      expect(html).toContain('data-testid="launch-drawer-PMS-12-GRP"');
      expect(html).toContain('data-testid="launch-drawer-PMS-12-AGE"');
    });

    it('handles workspaces without child drawers gracefully', () => {
      const vnode = <WorkspaceQuickDrawersStrip workspaceScreenId="UNKNOWN-WORKSPACE" />;
      const html = renderToHtml(vnode);

      expect(html).toContain('data-testid="portal-workspace-drawer-launchers"');
      expect(html).toContain('data-testid="workspace-drawer-strip-empty"');
    });
  });

  // ==========================================================================
  // 5. UI Component: ContextualDrawerSlideOverOverlay
  // ==========================================================================
  describe('<ContextualDrawerSlideOverOverlay />', () => {
    it('returns null when drawer overlay is inactive', () => {
      const inactiveCtx: WorkspaceAndDrawerContext = {
        requestedScreenId: 'PMS-01',
        workspaceScreenId: 'PMS-01',
        workspaceScreenDef: SCREEN_CATALOGUE.find((s) => s.code === 'PMS-01'),
        activeDrawerId: undefined,
        activeDrawerDef: undefined,
        entityId: undefined,
        isDrawerOverlayActive: false,
        availableChildDrawers: [],
      };

      const dummyChildVNode = <div id="dummy-child">Child View</div>;
      const vnode = (
        <ContextualDrawerSlideOverOverlay
          context={inactiveCtx}
          drawerContentVNode={dummyChildVNode}
        />
      );

      const html = renderToHtml(vnode);
      expect(html).toBe('');
    });

    it('renders slide-over overlay with header badges, close button, interactive mutation form, and body', () => {
      const activeCtx: WorkspaceAndDrawerContext = resolveWorkspaceAndDrawerContext({
        screenId: 'PMS-01',
        drawerId: 'PMS-04',
        entityId: 'WRISTBAND-9988',
      });

      const drawerContentVNode = (
        <div data-testid="live-wristband-encoder-content">
          <h3>RFID Wristband Encoder & Key Issuer</h3>
          <p>Station USB bridge connected.</p>
        </div>
      );

      const vnode = (
        <ContextualDrawerSlideOverOverlay
          context={activeCtx}
          appSuite="web-enterprise"
          drawerContentVNode={drawerContentVNode}
        />
      );

      const html = renderToHtml(vnode);

      // Root element attributes
      expect(html).toContain('data-testid="portal-contextual-drawer-overlay"');
      expect(html).toContain('data-drawer-code="PMS-04"');
      expect(html).toContain('data-parent-workspace="PMS-01"');
      expect(html).toContain('class="portal-contextual-drawer-overlay"');

      // Backdrop scrim
      expect(html).toContain('data-testid="portal-drawer-backdrop"');

      // Header Badges
      expect(html).toContain('SLIDE-OVER CONTEXTUAL DRAWER');
      expect(html).toContain('Parent Workspace: PMS-01');
      expect(html).toContain('data-testid="drawer-entity-id-badge"');
      expect(html).toContain('WRISTBAND-9988');

      // Header title & name
      expect(html).toContain('PMS-04');
      expect(html).toContain('Multi-Scope Wristband');

      // Close button
      expect(html).toContain('data-testid="portal-close-drawer-btn"');
      expect(html).toContain('href="/?app=web-enterprise&amp;screen=PMS-01"');
      expect(html).toContain('Close Drawer (Esc)');

      // Interactive RPC Mutation Form
      expect(html).toContain('data-rpc-form="true"');
      expect(html).toContain('data-testid="drawer-interactive-rpc-form"');
      expect(html).toContain('data-screen-code="PMS-04"');
      expect(html).toContain('data-testid="drawer-entity-input"');
      expect(html).toContain('data-testid="drawer-note-input"');
      expect(html).toContain('data-testid="drawer-amount-input"');
      expect(html).toContain('data-testid="drawer-status-select"');
      expect(html).toContain('data-rpc-action="true"');
      expect(html).toContain('data-testid="drawer-submit-mutation-btn"');
      expect(html).toContain('⚡ Apply Drawer Mutation &amp; Sync Parent Workspace');

      // Drawer Content Body
      expect(html).toContain('data-testid="portal-drawer-content-body"');
      expect(html).toContain('data-testid="live-wristband-encoder-content"');
      expect(html).toContain('RFID Wristband Encoder &amp; Key Issuer');
    });

    it('renders domain-typed Zod form fields (without generic operationalNote/operationalAmount) for financial/statutory drawers', () => {
      const strictCtx = resolveWorkspaceAndDrawerContext({
        screenId: 'PMS-05',
        drawerId: 'PMS-05-SPL',
        entityId: 'FOL-001',
      });
      const overlayHtml = renderToHtml(
        <ContextualDrawerSlideOverOverlay
          context={strictCtx}
          drawerContentVNode={
            <ContextualDrawerOverlayContent drawerCode="PMS-05-SPL" parentWorkspaceId="PMS-05" entityId="FOL-001" />
          }
        />,
      );

      expect(isStrictDomainDrawer('PMS-05-SPL')).toBe(true);
      expect(overlayHtml).toContain('name="folioId"');
      expect(overlayHtml).toContain('name="amountTry"');
      expect(overlayHtml).not.toContain('name="operationalNote"');
      expect(overlayHtml).not.toContain('name="operationalAmount"');
      expect(overlayHtml).not.toContain('name="operationalStatus"');

      // Validate strict Zod schema enforcement
      const rejectedCatchAll = validateDrawerDomainPayload('PMS-05-SPL', {
        folioId: 'FOL-001',
        operationalAmount: '500.00',
      });
      expect(rejectedCatchAll.valid).toBe(false);

      const rejected13l = validateDrawerDomainPayload('SPA-04', {
        hasPassportBioScan: 'true',
        hasMinistryLicensedClinicPlan: 'true',
        hasPhysicianOrderAndIcd10: 'true',
        hasFxPaymentProof: 'true',
        daysInTurkeyLast12Months: '220', // Exceeds max 180 residency threshold
        folioWindowNumber: '3',
      });
      expect(rejected13l.valid).toBe(false);

      const acceptedValid = validateDrawerDomainPayload('PMS-05-SPL', {
        folioId: 'FOL-001',
        sourceWindowNumber: '1',
        targetWindowNumber: '2',
        amountTry: '750.00',
        parentWorkspace: 'PMS-05',
      });
      expect(acceptedValid.valid).toBe(true);
      if (acceptedValid.valid) {
        expect(acceptedValid.sanitizedPayload['folioId']).toBe('FOL-001');
        expect(acceptedValid.sanitizedPayload['parentWorkspace']).toBeUndefined();
      }
    });
  });
});
