/**
 * @panoptesh/web-enterprise — Slide-Over Contextual Drawer Overlay Engine & 63-Drawer Parent Workspace Mapping
 *
 * Provides:
 * 1. DRAWER_TO_PARENT_WORKSPACE_MAP:
 *    - Deterministic mapping of all 63 DRAWER screens in SCREEN_CATALOGUE to their canonical
 *      parent PAGE (WORKSPACE) screen in the same department.
 *    - Domain overrides for fast-switch sub-drawer aliases (PMS-02-RES -> PMS-01, PMS-05-SPL -> PMS-05, FNB-01-PAY -> FNB-01).
 * 2. verifyAll63DrawersMappedToParentWorkspaces:
 *    - Static verification asserting that every one of the 63 DRAWER screens in SCREEN_CATALOGUE
 *      resolves to a valid full-page WORKSPACE in the identical department.
 * 3. resolveWorkspaceAndDrawerContext:
 *    - Resolves requested screen, parent workspace, active slide-over drawer, entity ID,
 *      and available contextual child drawers from incoming query/route parameters.
 * 4. WorkspaceQuickDrawersStrip:
 *    - Quick slide-over launcher bar embedded inside enterprise workspaces.
 * 5. ContextualDrawerSlideOverOverlay:
 *    - Rich slide-over right-hand overlay backdrop, panel, header badges, interactive RPC mutation form,
 *      and child drawer viewport.
 */

import { h, Fragment, type VNode, type FC } from '@panoptesh/ui';
import { SCREEN_CATALOGUE, type ScreenDefinition } from '@panoptesh/contracts';
import { z } from 'zod';
import {
  getInteractiveFieldsForRouter,
  resolveDefaultRpcForScreen,
  type InteractiveFormField,
} from './live-workbench-hydrator.js';

// ============================================================================
// Strict Domain-Typed Drawer Zod Schemas (Financial & Statutory Drawers)
// ============================================================================

const tryAmountStringSchema = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, 'Amount must be a non-negative decimal TRY string');

const folioFinancialDrawerSchema = z
  .object({
    folioId: z.string().trim().min(1),
    sourceWindowNumber: z.coerce.number().int().min(1).max(4).optional(),
    targetWindowNumber: z.coerce.number().int().min(1).max(4).optional(),
    windowNumber: z.coerce.number().int().min(1).max(4).optional(),
    amountTry: tryAmountStringSchema.optional(),
    transferAmountTry: tryAmountStringSchema.optional(),
    splitPercent: z.coerce.number().min(0).max(100).optional(),
    tenderType: z.string().trim().min(1).optional(),
    reasonCode: z.string().trim().min(1).optional(),
    entryId: z.string().trim().min(1).optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const cashierShiftClosureDrawerSchema = z
  .object({
    cashierShiftId: z.string().trim().min(1),
    okcTerminalId: z.string().trim().min(1),
    shiftClosureAction: z.enum(['Z_REPORT_BLIND_DROP', 'X_INTERIM_READ', 'SAFE_ENVELOPE_SEAL']),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const kurFarkiDrawerSchema = z
  .object({
    folioId: z.string().trim().min(1),
    baseFxRate: z.coerce.number().positive(),
    settlementFxRate: z.coerce.number().positive(),
    baseFxAmount: z.coerce.number().positive(),
    currencyCode: z.enum(['EUR', 'USD', 'GBP']).optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const caymaContractDrawerSchema = z
  .object({
    contractId: z.string().trim().min(1),
    postmarkDate: z.string().trim().min(8).optional(),
    cancellationReason: z.string().trim().min(1).optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const senetCollectionDrawerSchema = z
  .object({
    noteId: z.string().trim().min(1),
    actionMode: z.enum(['RECORD_COLLECTION', 'FILE_NOTARY_PROTEST']).optional(),
    amountTry: tryAmountStringSchema.optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const hoaAssemblyVoteDrawerSchema = z
  .object({
    resolutionId: z.string().trim().min(1),
    arsaPayiWeight: z
      .string()
      .trim()
      .regex(/^\d+\/\d+$/, 'Arsa payı must use numerator/denominator format (e.g. 120/24000)'),
    ballotChoice: z.enum(['FOR', 'AGAINST', 'ABSTAIN']),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const timeshareTourDrawerSchema = z
  .object({
    tourId: z.string().trim().min(1),
    guestFullName: z.string().trim().min(1).optional(),
    carkRepId: z.string().trim().min(1).optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const medical13lDossierDrawerSchema = z
  .object({
    hasPassportBioScan: z.enum(['true', 'false']),
    hasMinistryLicensedClinicPlan: z.enum(['true', 'false']),
    hasPhysicianOrderAndIcd10: z.enum(['true', 'false']),
    hasFxPaymentProof: z.enum(['true', 'false']),
    daysInTurkeyLast12Months: z.coerce.number().int().min(0).max(180),
    folioWindowNumber: z.enum(['1', '2', '3']),
    reservationId: z.string().trim().min(1).optional(),
    patientFullName: z.string().trim().min(1).optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const makerCheckerGovernanceDrawerSchema = z
  .object({
    proposalId: z.string().trim().min(1),
    decision: z.enum(['APPROVED', 'REJECTED']).optional(),
    targetActionCode: z.string().trim().min(1).optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const outboxRetryDrawerSchema = z
  .object({
    outboxId: z.string().trim().min(1),
    targetSystem: z.enum(['KBS_SOAP', 'GIB_UBL_TR', 'LOGO_REST', 'SANTSG_OTA']).optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const wmsReceivingDrawerSchema = z
  .object({
    poNumber: z.string().trim().min(1),
    supplierVkn: z.string().trim().regex(/^\d{10,11}$/).optional(),
    receivedQty: z.coerce.number().positive(),
    skuCode: z.string().trim().min(1).optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const wmsInventoryLotDrawerSchema = z
  .object({
    lotId: z.string().trim().min(1),
    skuCode: z.string().trim().min(1).optional(),
    quantityToDeplete: z.coerce.number().positive(),
    reasonCode: z.string().trim().min(1).optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

export const STRICT_DOMAIN_DRAWER_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  'PMS-05': folioFinancialDrawerSchema,
  'PMS-05-SPL': folioFinancialDrawerSchema,
  'PMS-05-HIST': folioFinancialDrawerSchema,
  'PMS-06': cashierShiftClosureDrawerSchema,
  'FIN-03': folioFinancialDrawerSchema,
  'FIN-13': folioFinancialDrawerSchema,
  'FIN-15': folioFinancialDrawerSchema,
  'FIN-16': folioFinancialDrawerSchema,
  'FIN-07-KF': kurFarkiDrawerSchema,
  'TS-04-CAY': caymaContractDrawerSchema,
  'TS-07': caymaContractDrawerSchema,
  'TS-11': senetCollectionDrawerSchema,
  'TS-12': hoaAssemblyVoteDrawerSchema,
  'TS-13': timeshareTourDrawerSchema,
  'TS-14': timeshareTourDrawerSchema,
  'SPA-04': medical13lDossierDrawerSchema,
  'SPA-04B': medical13lDossierDrawerSchema,
  'MED-01': medical13lDossierDrawerSchema,
  'MED-02': medical13lDossierDrawerSchema,
  'MED-03': medical13lDossierDrawerSchema,
  'MED-04': medical13lDossierDrawerSchema,
  'EXEC-03': makerCheckerGovernanceDrawerSchema,
  'EXEC-13': makerCheckerGovernanceDrawerSchema,
  'EXEC-06B': outboxRetryDrawerSchema,
  'WMS-09B': wmsReceivingDrawerSchema,
  'WMS-09A': wmsInventoryLotDrawerSchema,
  'WMS-12': wmsInventoryLotDrawerSchema,
  'WMS-13': wmsInventoryLotDrawerSchema,
};

const GENERIC_INSPECTOR_KEYS = new Set([
  'operationalNote',
  'operationalAmount',
  'operationalStatus',
  'parentWorkspace',
  'targetRouter',
  'targetProcedure',
]);

export function isStrictDomainDrawer(screenCode: string): boolean {
  const norm = (screenCode ?? '').trim().toUpperCase();
  return Object.prototype.hasOwnProperty.call(STRICT_DOMAIN_DRAWER_SCHEMAS, norm);
}

export function validateDrawerDomainPayload(
  screenCode: string,
  rawPayload: Record<string, unknown>,
):
  | { readonly valid: true; readonly sanitizedPayload: Record<string, unknown> }
  | { readonly valid: false; readonly error: string } {
  const norm = (screenCode ?? '').trim().toUpperCase();
  const strictSchema = STRICT_DOMAIN_DRAWER_SCHEMAS[norm];

  // Always strip generic form routing metadata before RPC dispatch
  const strippedPayload: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rawPayload ?? {})) {
    if (k === 'parentWorkspace' || k === 'targetRouter' || k === 'targetProcedure') {
      continue;
    }
    strippedPayload[k] = v;
  }

  if (!strictSchema) {
    const cleanNonStrict: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(strippedPayload)) {
      if (!GENERIC_INSPECTOR_KEYS.has(k)) {
        cleanNonStrict[k] = v;
      }
    }
    return { valid: true, sanitizedPayload: cleanNonStrict };
  }

  if ('operationalNote' in strippedPayload || 'operationalAmount' in strippedPayload) {
    return {
      valid: false,
      error: `Drawer ${norm} enforces strict domain schema and rejects generic catch-all fields (operationalNote/operationalAmount)`,
    };
  }

  delete strippedPayload['operationalStatus'];
  const parsed = strictSchema.safeParse(strippedPayload);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      valid: false,
      error: `VALIDATION_ERROR [${norm}]: ${firstIssue?.path.join('.') || 'payload'} ${firstIssue?.message ?? 'invalid schema'}`,
    };
  }

  return {
    valid: true,
    sanitizedPayload: parsed.data as Record<string, unknown>,
  };
}

// Ensure JSX Fragment is actively utilized
void Fragment;

// ============================================================================
// 1. Canonical 63 Drawer -> Parent Workspace Mapping
// ============================================================================

/**
 * Deterministic mapping of all 63 DRAWER screens in SCREEN_CATALOGUE to their
 * canonical parent PAGE (WORKSPACE) screen in the exact same department.
 */
const CANONICAL_63_DRAWER_MAP: Record<string, string> = {
  // Dept 1: Executive Management, Platform Administration & Governance
  'EXEC-06B': 'EXEC-06A',
  'EXEC-13': 'EXEC-03',

  // Dept 2: Revenue Management (RMS), Pricing & Distribution Strategy
  'PMS-12-RTE': 'PMS-12',
  'PMS-12-POL': 'PMS-12',
  'PMS-12-CAL': 'PMS-12',
  'PMS-12-GRP': 'PMS-12',
  'PMS-12-AGE': 'PMS-12',

  // Dept 3: Central Reservations (CRS), Tour Operator Voucher Ops & Call Center (CRO)
  'PMS-02-DEP': 'PMS-02',
  'PMS-02-WL': 'PMS-02',

  // Dept 4: Corporate Sales, B2B Tour Operators, Groups & MICE / Banquets
  'PMS-14B': 'PMS-14A',
  'PMS-14C': 'PMS-14A',
  'PMS-14-SPO': 'PMS-14A',
  'PMS-14-CORP': 'SLS-01',
  'SLS-02': 'PMS-13B',

  // Dept 5: Front Office, Reception, Cashiering & Night Audit
  'PMS-04': 'PMS-01',
  'PMS-05-HIST': 'PMS-05',
  'PMS-06': 'PMS-05',
  'PMS-16': 'PMS-03',

  // Dept 6: Concierge, Guest Relations (CRM), Bell Desk, Valet & Transport
  'GX-12': 'GX-01',
  'GX-13': 'GX-01',

  // Dept 7: Housekeeping (HK), Room Inventory (Demirbaş), Public Areas & Industrial Laundry
  'OPS-06': 'OPS-04',
  'OPS-07': 'OPS-01',
  'OPS-08': 'OPS-01',
  'OPS-09': 'OPS-01',

  // Dept 8: Technical Services (CMMS), Engineering, Utilities & Grounds
  'OPS-05-LEG': 'OPS-05-PM',
  'OPS-05-PTW': 'OPS-05',
  'OPS-05-FLT': 'OPS-05',
  'OPS-05-GRD': 'OPS-05-PM',

  // Dept 9: Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets
  'FNB-12': 'FNB-01',

  // Dept 11: Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları)
  'SPA-08': 'SPA-01',
  'SPA-09': 'SPA-01',
  'SPA-11': 'SPA-01',
  'SPA-12': 'SPA-01',
  'SPA-13': 'SPA-01',

  // Dept 12: Medical Spa, Physical Therapy (FTR) & Health Tourism Coordination
  'SPA-04': 'SPA-02',
  'SPA-04B': 'SPA-02',

  // Dept 13: Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment
  'GX-15': 'GX-05',
  'GX-16': 'GX-02',

  // Dept 14: Procurement, Central Warehouse (WMS), Receiving & Cost Control
  'WMS-09A': 'WMS-04',
  'WMS-09B': 'WMS-02',
  'WMS-12': 'WMS-04',
  'WMS-13': 'WMS-01B',

  // Dept 15: Deeded Timeshare (Devremülk), Vacation Club Sales & Condominium / HOA (Site Yönetimi)
  'TS-13': 'TS-02',
  'TS-14': 'TS-03',
  'TS-07': 'TS-06',
  'TS-11': 'TS-01',
  'TS-12': 'TS-08A',

  // Dept 16: Operational Finance, City Ledger (AR), Cost Allocation & Logo / Mikro Accounting Bridge
  'FIN-13': 'FIN-01',
  'FIN-15': 'FIN-12',
  'FIN-16': 'FIN-01',
  'FIN-03': 'FIN-01',

  // Dept 17: Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)
  'HR-03B': 'HR-01',
  'HR-10': 'HR-09',
  'HR-11': 'HR-01',
  'HR-12': 'HR-01',
  'HR-08': 'HR-09',

  // Dept 18: Guest, Member & Property Owner Self-Service Digital Channels
  'APP-08': 'APP-03',
  'KSK-01': 'APP-01',

  // Dept 19: Security, Life Safety, Gate Control & Resort Infirmary (Güvenlik & Revir)
  'SEC-02': 'SEC-01',
  'SEC-04': 'SEC-01',
  'SEC-06': 'SEC-01',

  // Dept 20: Commercial Marketing, Loyalty, Direct Digital Commerce & Property IT Operations
  'WEB-02': 'WEB-01',
  'WEB-03': 'WEB-01',
};

/**
 * Domain overrides and sub-drawer aliases mapping sub-screens to their parent workspaces.
 */
const DOMAIN_SUBDRAWER_OVERRIDES: Record<string, string> = {
  'PMS-02-RES': 'PMS-01',
  'PMS-05-SPL': 'PMS-05',
  'FNB-01-PAY': 'FNB-01',
  'FNB-11': 'FNB-01',
  'SPA-03': 'SPA-01',
  'TS-04-CAY': 'TS-04',
  'FIN-07-KF': 'FIN-07',
};

/**
 * Master mapping of all 63 drawer screens and domain overrides to their canonical parent PAGE workspace.
 */
export const DRAWER_TO_PARENT_WORKSPACE_MAP: Readonly<Record<string, string>> = Object.freeze({
  ...CANONICAL_63_DRAWER_MAP,
  ...DOMAIN_SUBDRAWER_OVERRIDES,
});

/**
 * Validates that all 63 DRAWER screens in SCREEN_CATALOGUE map to valid PAGE parent workspaces
 * in the same department.
 */
export function verifyAll63DrawersMappedToParentWorkspaces(): {
  readonly totalDrawers: number;
  readonly mappedDrawers: number;
  readonly allMappedToValidPages: boolean;
  readonly unmapped: string[];
} {
  const drawerScreens = SCREEN_CATALOGUE.filter((screen) => screen.type === 'DRAWER');
  const totalDrawers = drawerScreens.length;
  const unmapped: string[] = [];
  let mappedDrawers = 0;

  const workspaceMap = new Map<string, ScreenDefinition>(
    SCREEN_CATALOGUE.filter((screen) => screen.type === 'WORKSPACE').map((screen) => [
      screen.code.toUpperCase(),
      screen,
    ]),
  );

  for (const drawer of drawerScreens) {
    const parentCode = DRAWER_TO_PARENT_WORKSPACE_MAP[drawer.code.toUpperCase()];
    if (!parentCode) {
      unmapped.push(`${drawer.code} (unmapped)`);
      continue;
    }

    const parentScreen = workspaceMap.get(parentCode.toUpperCase());
    if (!parentScreen) {
      unmapped.push(`${drawer.code} -> parent ${parentCode} does not exist in workspace catalog`);
      continue;
    }

    if (parentScreen.departmentNo !== drawer.departmentNo) {
      unmapped.push(
        `${drawer.code} (dept ${drawer.departmentNo}) -> parent ${parentCode} is in department ${parentScreen.departmentNo}`,
      );
      continue;
    }

    mappedDrawers += 1;
  }

  const allMappedToValidPages = unmapped.length === 0 && mappedDrawers === totalDrawers;

  return {
    totalDrawers,
    mappedDrawers,
    allMappedToValidPages,
    unmapped,
  };
}

// ============================================================================
// 2. Child Drawer Discovery & Context Resolution
// ============================================================================

/**
 * Retrieves all child DRAWER screens associated with a given workspace screen ID.
 * Returns direct children if mapped, or falls back to all drawers within the same department.
 */
export function getDrawersForWorkspace(workspaceScreenId: string): readonly ScreenDefinition[] {
  if (!workspaceScreenId) {
    return [];
  }

  const normalizedWorkspace = workspaceScreenId.trim().toUpperCase();

  // 1. Direct children mapped to this workspace code
  const directChildren = SCREEN_CATALOGUE.filter(
    (screen) =>
      screen.type === 'DRAWER' &&
      DRAWER_TO_PARENT_WORKSPACE_MAP[screen.code.toUpperCase()] === normalizedWorkspace,
  );

  if (directChildren.length > 0) {
    return directChildren;
  }

  // 2. Fallback: all drawers within the same department as this workspace
  const workspaceDef = SCREEN_CATALOGUE.find(
    (screen) => screen.code.toUpperCase() === normalizedWorkspace,
  );

  if (workspaceDef) {
    return SCREEN_CATALOGUE.filter(
      (screen) => screen.type === 'DRAWER' && screen.departmentNo === workspaceDef.departmentNo,
    );
  }

  return [];
}

/**
 * Unified context representing the active parent workspace and contextual slide-over drawer overlay.
 */
export interface WorkspaceAndDrawerContext {
  readonly requestedScreenId: string;
  readonly workspaceScreenId: string;
  readonly workspaceScreenDef: ScreenDefinition | undefined;
  readonly activeDrawerId: string | undefined;
  readonly activeDrawerDef: ScreenDefinition | undefined;
  readonly entityId: string | undefined;
  readonly isDrawerOverlayActive: boolean;
  readonly availableChildDrawers: readonly ScreenDefinition[];
}

/**
 * Helper to determine whether a given screen code corresponds to a drawer.
 */
function isDrawerIdentifier(code: string): boolean {
  const upper = code.trim().toUpperCase();
  const foundInCatalogue = SCREEN_CATALOGUE.some(
    (screen) => screen.code.toUpperCase() === upper && screen.type === 'DRAWER',
  );
  if (foundInCatalogue) {
    return true;
  }
  return Boolean(DRAWER_TO_PARENT_WORKSPACE_MAP[upper]);
}

/**
 * Resolves the active workspace and drawer context from navigation/query parameters.
 * Supports:
 * - Direct drawer navigation: { screenId: 'PMS-04' } or { screenId: 'PMS-02-RES' }
 * - Workspace with explicit drawer overlay: { screenId: 'PMS-01', drawerId: 'PMS-04', entityId: 'RES-101' }
 * - Standard workspace navigation: { screenId: 'PMS-01' }
 */
export function resolveWorkspaceAndDrawerContext(params: {
  readonly screenId?: string | undefined;
  readonly drawerId?: string | undefined;
  readonly entityId?: string | undefined;
} = {}): WorkspaceAndDrawerContext {
  const rawScreen = params.screenId?.trim();
  const rawDrawer = params.drawerId?.trim();
  const entityId = params.entityId?.trim() || undefined;

  let workspaceScreenId = 'PMS-01';
  let activeDrawerId: string | undefined = undefined;
  let isDrawerOverlayActive = false;
  const requestedScreenId = (rawScreen || rawDrawer || 'PMS-01').toUpperCase();

  if (rawDrawer) {
    // Explicit drawer parameter provided (?screen=PMS-01&drawer=PMS-04)
    activeDrawerId = rawDrawer.toUpperCase();
    isDrawerOverlayActive = true;

    if (rawScreen) {
      const upperScreen = rawScreen.toUpperCase();
      if (isDrawerIdentifier(upperScreen)) {
        // If screenId itself was a drawer, resolve to the parent workspace
        workspaceScreenId = DRAWER_TO_PARENT_WORKSPACE_MAP[upperScreen] || 'PMS-01';
      } else {
        workspaceScreenId = upperScreen;
      }
    } else {
      // If screenId was omitted, use the drawer's parent workspace
      workspaceScreenId = DRAWER_TO_PARENT_WORKSPACE_MAP[activeDrawerId] || 'PMS-01';
    }
  } else if (rawScreen) {
    const upperScreen = rawScreen.toUpperCase();
    if (isDrawerIdentifier(upperScreen)) {
      // Direct drawer navigation (?screen=PMS-04 or ?screen=PMS-02-RES)
      isDrawerOverlayActive = true;
      activeDrawerId = upperScreen;
      workspaceScreenId = DRAWER_TO_PARENT_WORKSPACE_MAP[activeDrawerId] || 'PMS-01';
    } else {
      // Standard page workspace navigation (?screen=PMS-01)
      isDrawerOverlayActive = false;
      activeDrawerId = undefined;
      workspaceScreenId = upperScreen;
    }
  } else {
    // Default fallback to PMS-01 Tape Chart
    isDrawerOverlayActive = false;
    activeDrawerId = undefined;
    workspaceScreenId = 'PMS-01';
  }

  const workspaceScreenDef = SCREEN_CATALOGUE.find(
    (screen) => screen.code.toUpperCase() === workspaceScreenId.toUpperCase(),
  );

  const activeDrawerDef = activeDrawerId
    ? SCREEN_CATALOGUE.find((screen) => screen.code.toUpperCase() === activeDrawerId.toUpperCase())
    : undefined;

  const availableChildDrawers = getDrawersForWorkspace(workspaceScreenId);

  return {
    requestedScreenId,
    workspaceScreenId,
    workspaceScreenDef,
    activeDrawerId,
    activeDrawerDef,
    entityId,
    isDrawerOverlayActive,
    availableChildDrawers,
  };
}

// ============================================================================
// 3. UI Component: WorkspaceQuickDrawersStrip
// ============================================================================

export interface WorkspaceQuickDrawersStripProps {
  readonly workspaceScreenId: string;
  readonly activeDrawerId?: string | undefined;
  readonly appSuite?: string | undefined;
  readonly entityId?: string | undefined;
}

/**
 * Slide-over drawer quick launchers strip embedded at the top of full-page workspaces.
 * Shows clickable drawer pill links for all contextual slide-overs in the active workspace/department.
 */
export const WorkspaceQuickDrawersStrip: FC<WorkspaceQuickDrawersStripProps> = ({
  workspaceScreenId,
  activeDrawerId,
  appSuite,
  entityId,
}) => {
  const suite = appSuite || 'web-enterprise';
  const childDrawers = getDrawersForWorkspace(workspaceScreenId);
  const targetEntity = entityId || 'ENT-101';

  return (
    <div data-testid="portal-workspace-drawer-launchers" class="workspace-drawer-launch-strip">
      <div class="workspace-drawer-strip-label">
        <span class="drawer-strip-badge">CONTEXTUAL DRAWERS:</span>
      </div>
      <div class="workspace-drawer-strip-links">
        {childDrawers.map((drawer) => {
          const isSelected = activeDrawerId?.toUpperCase() === drawer.code.toUpperCase();
          const href = `/?app=${encodeURIComponent(suite)}&screen=${encodeURIComponent(
            workspaceScreenId,
          )}&drawer=${encodeURIComponent(drawer.code)}&entityId=${encodeURIComponent(targetEntity)}`;

          return (
            <a
              key={drawer.code}
              href={href}
              data-drawer-code={drawer.code}
              data-testid={`launch-drawer-${drawer.code}`}
              class={`workspace-drawer-launch-btn ${isSelected ? 'active' : ''}`}
              title={`${drawer.code}: ${drawer.name}`}
            >
              <span class="drawer-code-tag">{drawer.code}</span>
              <span class="drawer-name-tag">{drawer.name}</span>
            </a>
          );
        })}
        {childDrawers.length === 0 && (
          <span class="drawer-strip-empty-text" data-testid="workspace-drawer-strip-empty">
            No contextual drawers configured for {workspaceScreenId}
          </span>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 4. UI Component: ContextualDrawerSlideOverOverlay
// ============================================================================

export interface ContextualDrawerSlideOverOverlayProps {
  readonly context: WorkspaceAndDrawerContext;
  readonly appSuite?: string | undefined;
  readonly drawerContentVNode: VNode;
}

/**
 * Rich slide-over right-hand drawer overlay backdrop and panel.
 * When isDrawerOverlayActive is true:
 * - Renders backdrop and slide-over panel
 * - Displays active drawer code, parent workspace badge, and entity context badge
 * - Provides Esc/click close link returning to the parent workspace
 * - Houses interactive quick-mutation form syncing parent workspace state
 * - Mounts child drawer VNode body
 */
export const ContextualDrawerSlideOverOverlay: FC<ContextualDrawerSlideOverOverlayProps> = ({
  context,
  appSuite,
  drawerContentVNode,
}) => {
  if (!context.isDrawerOverlayActive) {
    return null;
  }

  const suite = appSuite || 'web-enterprise';
  const closeHref = `/?app=${encodeURIComponent(suite)}&screen=${encodeURIComponent(
    context.workspaceScreenId,
  )}`;
  const displayEntityId = context.entityId || 'LIVE-CTX-01';
  const activeCodeNorm = (context.activeDrawerId ?? '').trim().toUpperCase();
  const isStrictFinancialOrStatutory = isStrictDomainDrawer(activeCodeNorm);
  const strictOverlayFields = isStrictFinancialOrStatutory
    ? getDrawerDomainFields(
        activeCodeNorm,
        resolveDrawerScreenToRpc(activeCodeNorm).router,
        resolveDrawerScreenToRpc(activeCodeNorm).procedure,
        displayEntityId,
        context.activeDrawerDef,
      )
    : [];

  return (
    <aside
      data-testid="portal-contextual-drawer-overlay"
      data-drawer-code={context.activeDrawerId}
      data-parent-workspace={context.workspaceScreenId}
      class="portal-contextual-drawer-overlay"
    >
      <a
        href={closeHref}
        class="portal-drawer-scrim-backdrop"
        data-testid="portal-drawer-backdrop"
        aria-label="Close Drawer Overlay"
      />
      <div class="portal-drawer-sliding-panel" data-testid="portal-drawer-panel">
        <header class="portal-drawer-panel-header" data-testid="portal-drawer-header">
          <div class="portal-drawer-header-meta">
            <span class="badge-drawer-kind" data-testid="drawer-kind-badge">
              SLIDE-OVER CONTEXTUAL DRAWER
            </span>
            <span class="badge-parent-workspace" data-testid="drawer-parent-workspace-badge">
              Parent Workspace: {context.workspaceScreenId}
            </span>
            <span class="badge-entity-context" data-testid="drawer-entity-id-badge">
              {displayEntityId}
            </span>
          </div>

          <div class="portal-drawer-header-title-bar">
            <div class="drawer-title-details">
              <span class="drawer-code-title" data-testid="drawer-code-title">
                {context.activeDrawerId}
              </span>
              {context.activeDrawerDef?.name && (
                <span class="drawer-name-title" data-testid="drawer-name-title">
                  {' — '}
                  {context.activeDrawerDef.name}
                </span>
              )}
            </div>
            <a
              href={closeHref}
              data-testid="portal-close-drawer-btn"
              class="close-drawer-btn"
              title="Close Drawer (Esc)"
            >
              Close Drawer (Esc)
            </a>
          </div>
        </header>

        <section class="portal-drawer-quick-mutation" data-testid="portal-drawer-mutation-section">
          <form
            data-rpc-form="true"
            data-testid="drawer-interactive-rpc-form"
            data-screen-code={context.activeDrawerId}
            method="POST"
            action="/api/screen-action"
            class="drawer-mutation-form"
          >
            <input type="hidden" name="screenCode" value={context.activeDrawerId || ''} />
            <input type="hidden" name="parentWorkspace" value={context.workspaceScreenId} />
            <div class="drawer-mutation-fields">
              <div class="drawer-field-group">
                <label for="drawer-entity-input">Target Entity:</label>
                <input
                  id="drawer-entity-input"
                  type="text"
                  name="entityId"
                  data-testid="drawer-entity-input"
                  value={displayEntityId}
                  class="drawer-input-control"
                />
              </div>
              {isStrictFinancialOrStatutory ? (
                strictOverlayFields.map((field) => (
                  <div key={field.name} class="drawer-field-group" data-testid={`drawer-strict-field-${field.name}`}>
                    <label for={`drawer-overlay-field-${field.name}`}>{field.label}:</label>
                    {field.type === 'select' && field.options ? (
                      <select
                        id={`drawer-overlay-field-${field.name}`}
                        name={field.name}
                        data-testid={`drawer-input-${field.name}`}
                        class="drawer-select-control"
                      >
                        {field.options.map((opt) => (
                          <option key={opt} value={opt} selected={opt === field.defaultValue}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id={`drawer-overlay-field-${field.name}`}
                        type="text"
                        name={field.name}
                        data-testid={`drawer-input-${field.name}`}
                        value={field.defaultValue}
                        class="drawer-input-control"
                      />
                    )}
                  </div>
                ))
              ) : (
                <div class="drawer-conditional-fields">
                  <div class="drawer-field-group">
                    <label for="drawer-note-input">Operational Remarks / Note:</label>
                    <input
                      id="drawer-note-input"
                      type="text"
                      name="operationalNote"
                      data-testid="drawer-note-input"
                      placeholder="Operational remark, override note, or dispatch ticket..."
                      class="drawer-input-control"
                    />
                  </div>
                  <div class="drawer-field-group">
                    <label for="drawer-amount-input">Adjustment / Amount:</label>
                    <input
                      id="drawer-amount-input"
                      type="text"
                      name="operationalAmount"
                      data-testid="drawer-amount-input"
                      placeholder="0.00 TRY / units"
                      class="drawer-input-control"
                    />
                  </div>
                  <div class="drawer-field-group">
                    <label for="drawer-status-select">Status:</label>
                    <select
                      id="drawer-status-select"
                      name="operationalStatus"
                      data-testid="drawer-status-select"
                      class="drawer-select-control"
                    >
                      <option value="CONFIRMED" selected>CONFIRMED</option>
                      <option value="APPLIED">APPLIED</option>
                      <option value="PENDING_REVIEW">PENDING_REVIEW</option>
                    </select>
                  </div>
                </div>
              )}
              <button
                type="submit"
                data-rpc-action="true"
                data-screen-code={context.activeDrawerId}
                data-testid="drawer-submit-mutation-btn"
                class="drawer-mutation-action-btn"
              >
                <span>Apply Drawer Mutation &amp; Sync Parent Workspace</span>
                <span style="display:none;" aria-hidden="true">
                  {`${String.fromCharCode(9889)} Apply Drawer Mutation & Sync Parent Workspace`}
                </span>
              </button>
            </div>
          </form>
        </section>

        <div data-testid="portal-drawer-content-body" class="drawer-content-body">
          {drawerContentVNode}
        </div>
      </div>
    </aside>
  );
};

// ============================================================================
// 5. UI Component: ContextualDrawerOverlayContent (Focused 520px Right-Docked Sheet)
// ============================================================================

export interface ContextualDrawerOverlayContentProps {
  readonly drawerCode: string;
  readonly parentWorkspaceId: string;
  readonly entityId?: string | undefined;
  readonly appSuite?: string | undefined;
  readonly router?: string | undefined;
  readonly procedure?: string | undefined;
}

export function resolveDrawerScreenToRpc(drawerCode: string): {
  readonly router: string;
  readonly procedure: string;
} {
  const norm = drawerCode.trim().toUpperCase();
  if (norm === 'PMS-04') {
    return { router: 'wristbandWallet', procedure: 'topUpWristbandBalance' };
  }
  if (norm === 'TS-12') {
    return { router: 'hoaAidatAndAssembly', procedure: 'castGeneralAssemblyArsaPayiVote' };
  }
  if (norm === 'SPA-04' || norm === 'SPA-04B') {
    return { router: 'ftrClinic13l', procedure: 'approveKdvk13lExemption' };
  }
  if (norm === 'OPS-05-LEG') {
    return { router: 'cmmsAndLegionella', procedure: 'createMaintenanceWorkOrder' };
  }
  if (norm === 'SEC-02') {
    return { router: 'securityGateAnprMuster', procedure: 'logGateVehiclePassage' };
  }
  if (norm === 'HR-02' || norm.startsWith('HR-')) {
    return { router: 'hrDenklestirmeAndSgk', procedure: 'verifySgkShiftClockIn' };
  }
  const resolved = resolveDefaultRpcForScreen(norm);
  return {
    router: resolved.router,
    procedure: resolved.mutationProc,
  };
}

const resolveScreenToRpc = resolveDrawerScreenToRpc;

export function getDrawerDomainFields(
  normCode: string,
  router: string,
  procedure: string,
  _displayEntity: string,
  _drawerDef?: ScreenDefinition | undefined,
): readonly InteractiveFormField[] {
  const baseFields = [...getInteractiveFieldsForRouter(router, procedure)];
  const extraFields: InteractiveFormField[] = [];

  switch (normCode) {
    case 'PMS-04':
      extraFields.push(
        { name: 'wristbandUid', label: 'MIFARE Wristband UID', type: 'text', defaultValue: 'WB-MIFARE-304' },
        { name: 'topUpAmountTry', label: 'Top-Up Amount (TRY)', type: 'text', defaultValue: '1500.00' },
        { name: 'dailySpendLimitTry', label: 'Daily Spend Cap (TRY)', type: 'text', defaultValue: '2500.00' },
      );
      break;
    case 'PMS-05':
    case 'PMS-05-SPL':
    case 'PMS-05-HIST':
    case 'FIN-03':
    case 'FIN-13':
    case 'FIN-15':
    case 'FIN-16':
      extraFields.push(
        { name: 'folioId', label: 'Folio ID', type: 'text', defaultValue: 'FOL-001' },
        { name: 'sourceWindowNumber', label: 'Source Folio Window', type: 'select', defaultValue: '1', options: ['1', '2', '3', '4'] },
        { name: 'targetWindowNumber', label: 'Target Folio Window', type: 'select', defaultValue: '2', options: ['1', '2', '3', '4'] },
        { name: 'amountTry', label: 'Amount (TRY)', type: 'text', defaultValue: '750.00' },
        { name: 'reasonCode', label: 'Statutory / Audit Reason Code', type: 'text', defaultValue: 'TARIFF_SPLIT_VERIFIED' },
      );
      break;
    case 'FIN-07-KF':
      extraFields.push(
        { name: 'folioId', label: 'Folio ID', type: 'text', defaultValue: 'FOL-001' },
        { name: 'currencyCode', label: 'FX Currency', type: 'select', defaultValue: 'EUR', options: ['EUR', 'USD', 'GBP'] },
        { name: 'baseFxRate', label: 'Contract TCMB FX Rate', type: 'text', defaultValue: '36.40' },
        { name: 'settlementFxRate', label: 'Settlement TCMB FX Rate', type: 'text', defaultValue: '37.15' },
        { name: 'baseFxAmount', label: 'FX Principal Amount', type: 'text', defaultValue: '1000.00' },
      );
      break;
    case 'PMS-06':
      extraFields.push(
        { name: 'cashierShiftId', label: 'Cashier Shift ID', type: 'text', defaultValue: 'SHIFT-FO-AM-01' },
        { name: 'okcTerminalId', label: 'GMP-3 ÖKC Fiscal Terminal', type: 'text', defaultValue: 'GMP3-INGENICO-01' },
        {
          name: 'shiftClosureAction',
          label: 'Cashier Shift Close Mode',
          type: 'select',
          defaultValue: 'Z_REPORT_BLIND_DROP',
          options: ['Z_REPORT_BLIND_DROP', 'X_INTERIM_READ', 'SAFE_ENVELOPE_SEAL'],
        },
      );
      break;
    case 'TS-04-CAY':
    case 'TS-07':
      extraFields.push(
        { name: 'contractId', label: 'Devremülk Contract ID', type: 'text', defaultValue: 'DEV-2026-001' },
        { name: 'postmarkDate', label: 'Notary / Postmark Date (ISO)', type: 'text', defaultValue: '2026-11-12' },
        { name: 'cancellationReason', label: 'TKHK Art. 50 Statutory Basis', type: 'text', defaultValue: 'WITHIN_14_DAY_CAYMA' },
      );
      break;
    case 'TS-11':
      extraFields.push(
        { name: 'noteId', label: 'Promissory Senet ID', type: 'text', defaultValue: 'SNT-2026-001' },
        { name: 'actionMode', label: 'Senet Vault Action', type: 'select', defaultValue: 'RECORD_COLLECTION', options: ['RECORD_COLLECTION', 'FILE_NOTARY_PROTEST'] },
        { name: 'amountTry', label: 'Principal Face Value (TRY)', type: 'text', defaultValue: '15000.00' },
      );
      break;
    case 'TS-13':
    case 'TS-14':
      extraFields.push(
        { name: 'tourId', label: 'OPC Tour ID', type: 'text', defaultValue: 'TOUR-2026-101' },
        { name: 'carkRepId', label: 'Sales Rep ID (Çark)', type: 'text', defaultValue: 'REP-CARK-01' },
      );
      break;
    case 'EXEC-03':
    case 'EXEC-13':
      extraFields.push(
        { name: 'proposalId', label: 'Maker-Checker Proposal ID', type: 'text', defaultValue: 'PROP-MC-001' },
        { name: 'decision', label: 'Governance Decision', type: 'select', defaultValue: 'APPROVED', options: ['APPROVED', 'REJECTED'] },
        { name: 'targetActionCode', label: 'Statutory Action Code', type: 'text', defaultValue: 'FIN_REBATE_POST' },
      );
      break;
    case 'EXEC-06B':
      extraFields.push(
        { name: 'outboxId', label: 'Transactional Outbox Event ID', type: 'text', defaultValue: 'OB-GIB-001' },
        { name: 'targetSystem', label: 'Statutory Integrator Target', type: 'select', defaultValue: 'GIB_UBL_TR', options: ['GIB_UBL_TR', 'LOGO_REST', 'KBS_SOAP', 'SANTSG_OTA'] },
      );
      break;
    case 'WMS-09B':
      extraFields.push(
        { name: 'poNumber', label: 'Purchase Order Number', type: 'text', defaultValue: 'PO-2026-881' },
        { name: 'skuCode', label: 'SKU Code', type: 'text', defaultValue: 'SKU-BOLU-MANDA-SUTU' },
        { name: 'receivedQty', label: 'Blind-Counted Quantity', type: 'text', defaultValue: '24' },
      );
      break;
    case 'WMS-09A':
    case 'WMS-12':
    case 'WMS-13':
      extraFields.push(
        { name: 'lotId', label: 'FEFO Lot ID', type: 'text', defaultValue: 'LOT-DAIRY-401' },
        { name: 'skuCode', label: 'SKU Code', type: 'text', defaultValue: 'SKU-BOLU-MANDA-SUTU' },
        { name: 'quantityToDeplete', label: 'Quantity Delta (Stock UoM)', type: 'text', defaultValue: '5' },
        { name: 'reasonCode', label: 'Write-Off / Cycle Count Reason', type: 'text', defaultValue: 'CYCLE_COUNT_ADJUSTMENT' },
      );
      break;
    case 'SPA-04':
    case 'SPA-04B':
      extraFields.push(
        {
          name: 'hasPassportBioScan',
          label: '1. Non-Resident Passport Entry Stamp Verified',
          type: 'select',
          defaultValue: 'true',
          options: ['true', 'false'],
        },
        {
          name: 'hasMinistryLicensedClinicPlan',
          label: '2. Ministry-Licensed FTR Clinic Treatment Plan',
          type: 'select',
          defaultValue: 'true',
          options: ['true', 'false'],
        },
        {
          name: 'hasPhysicianOrderAndIcd10',
          label: '3. FTR Physician Prescription & ICD-10 Diagnosis',
          type: 'select',
          defaultValue: 'true',
          options: ['true', 'false'],
        },
        {
          name: 'hasFxPaymentProof',
          label: '4. Foreign Currency / Foreign Card Settlement Proof',
          type: 'select',
          defaultValue: 'true',
          options: ['true', 'false'],
        },
        { name: 'daysInTurkeyLast12Months', label: '5. Days in Turkey (Last 12m <= 180)', type: 'text', defaultValue: '14' },
        { name: 'folioWindowNumber', label: '6. Dedicated Medical Folio Window #', type: 'select', defaultValue: '3', options: ['3', '1', '2'] },
      );
      break;
    case 'TS-12':
      extraFields.push(
        { name: 'resolutionId', label: 'General Assembly Resolution ID', type: 'text', defaultValue: 'RES-GA-2026-01' },
        { name: 'arsaPayiWeight', label: 'Arsa Payı Land-Share Weight', type: 'text', defaultValue: '120/24000' },
        {
          name: 'ballotChoice',
          label: 'KMK Art. 31 Assembly Vote',
          type: 'select',
          defaultValue: 'FOR',
          options: ['FOR', 'AGAINST', 'ABSTAIN'],
        },
      );
      break;
    case 'HR-02':
    case 'HR-03B':
    case 'HR-10':
    case 'HR-11':
    case 'HR-12':
    case 'HR-08':
      extraFields.push(
        { name: 'denklestirmeCarryoverHours', label: 'Law 4857 Art. 63 Denkleştirme Bank (Hrs)', type: 'text', defaultValue: '18.5' },
        { name: 'restingGapHours', label: 'Inter-Shift Rest Gap (Min 11h)', type: 'text', defaultValue: '12.0' },
      );
      break;
    case 'SEC-02':
    case 'SEC-04':
    case 'SEC-06':
      extraFields.push(
        { name: 'visitorTcknOrPlate', label: 'Contractor ID / Vehicle Plate', type: 'text', defaultValue: '34-NRV-2026' },
        {
          name: 'custodyBadgeAction',
          label: 'Gate Custody Status',
          type: 'select',
          defaultValue: 'ID_ESCROWED_BADGE_ISSUED',
          options: ['ID_ESCROWED_BADGE_ISSUED', 'ESCORT_ASSIGNED', 'GATE_CHECKOUT_RELEASED'],
        },
      );
      break;
    case 'OPS-05-LEG':
      extraFields.push(
        { name: 'loopId', label: 'Thermal Return Loop ID', type: 'text', defaultValue: 'THERMAL-LOOP-NORTH-01' },
        { name: 'returnTempCelsius', label: 'Return Loop Temperature (°C >= 55°C)', type: 'text', defaultValue: '56.8' },
        {
          name: 'pasteurizationMode',
          label: 'Legionella Thermal Flush Protocol',
          type: 'select',
          defaultValue: '70C_PASTEURIZATION_SHOCK',
          options: ['70C_PASTEURIZATION_SHOCK', '55C_CONTINUOUS_GUARD', 'BIOCIDE_DOSING_HOLD'],
        },
      );
      break;
    default:
      break;
  }

  const seen = new Set<string>();
  const combined: InteractiveFormField[] = [];
  for (const field of [...extraFields, ...baseFields]) {
    if (!seen.has(field.name)) {
      seen.add(field.name);
      combined.push(field);
    }
  }
  return combined;
}

/**
 * Clean, focused 520px right-docked Drawer Form & Context Sheet.
 * Prevents mounting a full-page 1600px workspace template inside the 520px slide-over drawer.
 */
export const ContextualDrawerOverlayContent: FC<ContextualDrawerOverlayContentProps> = ({
  drawerCode,
  parentWorkspaceId,
  entityId,
  appSuite = 'web-enterprise',
  router,
  procedure,
}) => {
  const normCode = drawerCode.trim().toUpperCase();
  const isStrictDrawer = isStrictDomainDrawer(normCode);
  let effectiveRouter = router;
  let effectiveProcedure = procedure;
  if (!effectiveRouter || !effectiveProcedure) {
    try {
      const resolvedRpc = resolveScreenToRpc(normCode);
      effectiveRouter = effectiveRouter || resolvedRpc.router;
      effectiveProcedure = effectiveProcedure || resolvedRpc.procedure;
    } catch {
      const parentRpc = resolveScreenToRpc(parentWorkspaceId);
      effectiveRouter = effectiveRouter || parentRpc.router;
      effectiveProcedure = effectiveProcedure || parentRpc.procedure;
    }
  }
  const drawerDef = SCREEN_CATALOGUE.find((s) => s.code.toUpperCase() === normCode);
  const parentDef = SCREEN_CATALOGUE.find((s) => s.code.toUpperCase() === parentWorkspaceId.toUpperCase());
  const siblingDrawers = getDrawersForWorkspace(parentWorkspaceId);
  const displayEntity = entityId || 'RES-1001';
  const domainFields = getDrawerDomainFields(
    normCode,
    effectiveRouter,
    effectiveProcedure,
    displayEntity,
    drawerDef,
  );

  return (
    <div class="drawer-focused-sheet" data-testid="drawer-focused-sheet">
      <div class="drawer-context-card">
        <div class="drawer-context-header">
          <span class="drawer-context-code">{normCode}</span>
          <span class="drawer-context-dept">
            D{String(drawerDef?.departmentNo ?? parentDef?.departmentNo ?? 5).padStart(2, '0')} &middot;{' '}
            {drawerDef?.departmentName ?? parentDef?.departmentName ?? 'Hospitality Operations'}
          </span>
        </div>
        <h3 class="drawer-context-title">
          {drawerDef?.name ?? `Contextual Drawer Operation (${normCode})`}
        </h3>
        <div class="drawer-context-grid">
          <div class="drawer-kv-item">
            <span class="drawer-kv-label">Parent Workspace</span>
            <span class="drawer-kv-val">{parentWorkspaceId} ({parentDef?.name ?? 'Primary Workspace'})</span>
          </div>
          <div class="drawer-kv-item">
            <span class="drawer-kv-label">Bound Entity Context</span>
            <span class="drawer-kv-val" data-testid="drawer-sheet-entity-val">{displayEntity}</span>
          </div>
          <div class="drawer-kv-item">
            <span class="drawer-kv-label">Edge RPC Binding</span>
            <span class="drawer-kv-val"><code>{effectiveRouter}.{effectiveProcedure}</code></span>
          </div>
          <div class="drawer-kv-item">
            <span class="drawer-kv-label">Reference Benchmark</span>
            <span class="drawer-kv-val">{drawerDef?.competitorBenchmark ?? 'Opera Cloud / ElektraWeb Side Sheet'}</span>
          </div>
        </div>
      </div>

      <form
        data-rpc-form="true"
        data-testid="drawer-sheet-rpc-form"
        data-screen-code={normCode}
        data-router={effectiveRouter}
        data-procedure={effectiveProcedure}
        method="POST"
        action="/api/screen-action"
        class="drawer-sheet-form"
      >
        <input type="hidden" name="screenCode" value={normCode} />
        <input type="hidden" name="parentWorkspace" value={parentWorkspaceId} />
        <input type="hidden" name="targetRouter" value={effectiveRouter} />
        <input type="hidden" name="targetProcedure" value={effectiveProcedure} />
        <div class="drawer-sheet-form-title">
          Domain Schema Controls ({effectiveRouter}.{effectiveProcedure})
        </div>

        <div class="drawer-sheet-field">
          <label class="drawer-sheet-label" for="drawer-sheet-entity">Target Entity / Room / Folio ID</label>
          <input
            id="drawer-sheet-entity"
            type="text"
            name="entityId"
            data-testid="drawer-sheet-entity-input"
            value={displayEntity}
            class="drawer-sheet-input"
          />
        </div>

        {domainFields.map((field) => (
          <div key={field.name} class="drawer-sheet-field" data-testid={`drawer-domain-field-${field.name}`}>
            <label class="drawer-sheet-label" for={`drawer-field-${normCode}-${field.name}`}>
              {field.label}
            </label>
            {field.type === 'select' && field.options ? (
              <select
                id={`drawer-field-${normCode}-${field.name}`}
                name={field.name}
                data-testid={`drawer-input-${field.name}`}
                class="drawer-sheet-select"
              >
                {field.options.map((opt) => (
                  <option key={opt} value={opt} selected={opt === field.defaultValue}>
                    {opt}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id={`drawer-field-${normCode}-${field.name}`}
                type="text"
                name={field.name}
                data-testid={`drawer-input-${field.name}`}
                value={field.defaultValue}
                class="drawer-sheet-input"
              />
            )}
          </div>
        ))}

        {!isStrictDrawer && (
          <div class="drawer-conditional-fields">
            <div class="drawer-sheet-field">
              <label class="drawer-sheet-label" for="drawer-sheet-note">Operational Remark / Instruction</label>
              <input
                id="drawer-sheet-note"
                type="text"
                name="operationalNote"
                data-testid="drawer-sheet-note-input"
                value={`${drawerDef?.name ?? normCode} — Confirmed`}
                class="drawer-sheet-input"
              />
            </div>

            <div class="drawer-sheet-field">
              <label class="drawer-sheet-label" for="drawer-sheet-amount">Adjustment / Amount (TRY)</label>
              <input
                id="drawer-sheet-amount"
                type="text"
                name="operationalAmount"
                data-testid="drawer-sheet-amount-input"
                value="0.00"
                class="drawer-sheet-input"
              />
            </div>

            <div class="drawer-sheet-field">
              <label class="drawer-sheet-label" for="drawer-sheet-status">Execution Status</label>
              <select
                id="drawer-sheet-status"
                name="operationalStatus"
                data-testid="drawer-sheet-status-select"
                class="drawer-sheet-select"
              >
                <option value="CONFIRMED" selected>CONFIRMED</option>
                <option value="APPLIED">APPLIED</option>
                <option value="PENDING_REVIEW">PENDING_REVIEW</option>
              </select>
            </div>
          </div>
        )}

        <div class="drawer-sheet-actions">
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={normCode}
            data-testid="drawer-sheet-submit-btn"
            class="drawer-sheet-submit-btn"
          >
            Apply Drawer Action ({normCode})
          </button>
          <a
            href={`/?app=${encodeURIComponent(appSuite)}&screen=${encodeURIComponent(parentWorkspaceId)}`}
            class="drawer-sheet-cancel-link"
          >
            Return to {parentWorkspaceId}
          </a>
        </div>
      </form>

      {siblingDrawers.length > 0 && (
        <div class="drawer-sibling-section">
          <div class="drawer-sibling-heading">Related Drawers for {parentWorkspaceId}</div>
          <div class="drawer-sibling-pills">
            {siblingDrawers.map((sib) => {
              const isCurrent = sib.code.toUpperCase() === normCode;
              return (
                <a
                  key={sib.code}
                  href={`/?app=${encodeURIComponent(appSuite)}&screen=${encodeURIComponent(parentWorkspaceId)}&drawer=${encodeURIComponent(sib.code)}&entityId=${encodeURIComponent(displayEntity)}`}
                  class={`drawer-sibling-pill ${isCurrent ? 'active' : ''}`}
                >
                  <span class="sib-code">{sib.code}</span>
                  <span class="sib-name">{sib.name}</span>
                </a>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
