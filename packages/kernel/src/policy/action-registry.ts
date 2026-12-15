/**
 * @panoptesh/kernel Policy Engine & ABAC Action Registry
 * Implements 192-bit (3 x 64-bit BigInt) ABAC Bitmask evaluation across all
 * 157 Hospitality Staff Positions + 58 Step 7 AI Copilot Tool Permission Keys.
 */

export type RoleBitmask192 = readonly [bigint, bigint, bigint];
export type ActionMode = 'READ_ONLY' | 'PROPOSAL' | 'EXECUTE';

export interface RoleDefinition {
  roleIndex: number;
  departmentNo: number;
  departmentName: string;
  roleCode: string;
  title: string;
  wordIndex: number;
  bitOffset: bigint;
}

export interface ActionDefinition {
  actionKey: string;
  name: string;
  description: string;
  mode: ActionMode;
  departmentNo: number;
  allowedRoleBitmask: RoleBitmask192;
  maxSingleActorImpactTry?: number;
  isMultiRowScan?: boolean;
  requiresMakerChecker?: boolean;
  isProposalAction?: boolean;
}

export type TicketPrivilegeTier = 10 | 20 | 30 | 40;

export const SERVER_VERIFIED_CHECKER_SYMBOL: unique symbol = Symbol(
  'panoptesh.serverVerifiedCheckerApproval',
);

export interface ActorContext {
  id: string;
  tenantUuid: string;
  tenantId?: string;
  staffUserUuid?: string;
  departmentNo?: number;
  privilegeTier?: TicketPrivilegeTier;
  isDepartmentLead?: boolean;
  supervisedDeptNos?: number[];
  guestProfileUuid?: string;
  roleCode: string;
  roleIndex?: number;
  roleBitmask?: RoleBitmask192;
  isActive: boolean;
  sgkVerified: boolean; // Active employment & SGK İşe Giriş pre-shift gate
  isReadonlyYmmAuditor?: boolean; // Sworn CPA (YMM) read-only auditor flag
  auditorAccessUntil?: Date | string | null; // Sworn CPA time window expiry
  allowedVknIds: string[]; // Multi-VKN scoping
  allowedBlockIds?: string[]; // Building Block scoping (empty = all)
  allowedOutletIds?: string[]; // Outlet scoping (empty = all)
  singleActorLimitTry?: number; // Maker-Checker single-actor threshold in TRY
}

export interface ServerVerifiedCheckerGrant {
  readonly checkerActorId: string;
  readonly makerActorId: string;
}

export interface PolicyEvaluationContext {
  vknId?: string;
  blockId?: string;
  outletId?: string;
  financialImpactTry?: number;
  /** Ignored unless stamped server-side via `grantServerVerifiedCheckerApproval`. */
  checkerApprovedByActorId?: string;
  readonly [SERVER_VERIFIED_CHECKER_SYMBOL]?: ServerVerifiedCheckerGrant;
  policyToggles?: Record<string, 'ENABLED' | 'DISABLED' | boolean>;
  isTaintedByUntrustedFreeText?: boolean;
  taintedByUntrustedFreeText?: boolean;
}

/**
 * Stamps a server-verified checker approval onto `PolicyEvaluationContext` using a non-JSON-serializable
 * module symbol so HTTP callers cannot bypass Maker-Checker dual control via body/header spoofing.
 */
export function grantServerVerifiedCheckerApproval(
  checkerActor: Pick<ActorContext, 'id' | 'isActive' | 'sgkVerified'>,
  requesterActorId: string,
  baseContext?: PolicyEvaluationContext,
): PolicyEvaluationContext {
  const checkerId = (checkerActor.id ?? '').trim();
  const makerId = (requesterActorId ?? '').trim();
  if (!checkerId || !checkerActor.isActive || !checkerActor.sgkVerified) {
    throw new Error('CHECKER_ACTOR_NOT_ELIGIBLE: Active SGK-verified checker session required.');
  }
  if (!makerId || checkerId === makerId) {
    throw new Error('SELF_APPROVAL_FORBIDDEN: Checker and maker must be distinct actors.');
  }
  const { checkerApprovedByActorId: _ignored, ...rest } = baseContext ?? {};
  return {
    ...rest,
    checkerApprovedByActorId: checkerId,
    [SERVER_VERIFIED_CHECKER_SYMBOL]: {
      checkerActorId: checkerId,
      makerActorId: makerId,
    },
  };
}

export type CanDenyReason =
  | 'ALLOWED'
  | 'DENIED_INACTIVE_ACTOR'
  | 'DENIED_SGK_NOT_VERIFIED'
  | 'DENIED_YMM_READ_ONLY_VIOLATION'
  | 'DENIED_YMM_TIME_WINDOW_EXPIRED'
  | 'DENIED_UNREGISTERED_ACTION'
  | 'DENIED_ROLE_NOT_PERMITTED'
  | 'DENIED_VKN_SCOPE_MISMATCH'
  | 'DENIED_BLOCK_SCOPE_MISMATCH'
  | 'DENIED_OUTLET_SCOPE_MISMATCH'
  | 'DENIED_POLICY_TOGGLE_DISABLED'
  | 'DENIED_PROMPT_INJECTION_TAINT'
  | 'SELF_APPROVAL_FORBIDDEN'
  | 'REQUIRES_MAKER_CHECKER';

export interface CanResult {
  allowed: boolean;
  reason: CanDenyReason;
  requiresMakerChecker?: boolean;
}

export function createEmptyBitmask(): [bigint, bigint, bigint] {
  return [0n, 0n, 0n];
}

export function createRoleBitmask(roleIndices: number[]): [bigint, bigint, bigint] {
  const mask: [bigint, bigint, bigint] = [0n, 0n, 0n];
  for (const idx of roleIndices) {
    if (idx >= 0 && idx < 192) {
      const w = Math.floor(idx / 64);
      const b = BigInt(idx % 64);
      mask[w] = mask[w]! | (1n << b);
    }
  }
  return mask;
}

export function hasRoleInBitmask(bitmask: RoleBitmask192, roleIndex: number): boolean {
  if (roleIndex < 0 || roleIndex >= 192) return false;
  const w = Math.floor(roleIndex / 64);
  const b = BigInt(roleIndex % 64);
  return ((bitmask[w]! >> b) & 1n) === 1n;
}

export function hasBitmaskIntersection(maskA: RoleBitmask192, maskB: RoleBitmask192): boolean {
  return (
    (maskA[0] & maskB[0]) !== 0n ||
    (maskA[1] & maskB[1]) !== 0n ||
    (maskA[2] & maskB[2]) !== 0n
  );
}

export const ROLE_CATALOGUE: RoleDefinition[] = [
  {
    roleIndex: 0,
    departmentNo: 1,
    departmentName: "Executive Management, Platform Administration & Governance",
    roleCode: "D01_BOARD_MEMBER_OWNERSHIP_REPRESENTATIVE",
    title: "Board Member / Ownership Representative",
    wordIndex: 0,
    bitOffset: 0n,
  },
  {
    roleIndex: 1,
    departmentNo: 1,
    departmentName: "Executive Management, Platform Administration & Governance",
    roleCode: "D01_ASSET_MANAGER",
    title: "Asset Manager (Owner-Side)",
    wordIndex: 0,
    bitOffset: 1n,
  },
  {
    roleIndex: 2,
    departmentNo: 1,
    departmentName: "Executive Management, Platform Administration & Governance",
    roleCode: "D01_GENERAL_MANAGER",
    title: "General Manager (GM)",
    wordIndex: 0,
    bitOffset: 2n,
  },
  {
    roleIndex: 3,
    departmentNo: 1,
    departmentName: "Executive Management, Platform Administration & Governance",
    roleCode: "D01_RESIDENT_MANAGER_HOTEL_MANAGER",
    title: "Resident Manager / Hotel Manager (Otel Müdürü)",
    wordIndex: 0,
    bitOffset: 3n,
  },
  {
    roleIndex: 4,
    departmentNo: 1,
    departmentName: "Executive Management, Platform Administration & Governance",
    roleCode: "D01_ROOMS_DIVISION_DIRECTOR",
    title: "Rooms Division Director (Odalar Bölümü Direktörü)",
    wordIndex: 0,
    bitOffset: 4n,
  },
  {
    roleIndex: 5,
    departmentNo: 1,
    departmentName: "Executive Management, Platform Administration & Governance",
    roleCode: "D01_EXECUTIVE_ASSISTANT_MANAGER",
    title: "Executive Assistant Manager (EAM)",
    wordIndex: 0,
    bitOffset: 5n,
  },
  {
    roleIndex: 6,
    departmentNo: 1,
    departmentName: "Executive Management, Platform Administration & Governance",
    roleCode: "D01_QUALITY_BRAND_STANDARDS_MANAGER",
    title: "Quality & Brand Standards Manager (Kalite Müdürü)",
    wordIndex: 0,
    bitOffset: 6n,
  },
  {
    roleIndex: 7,
    departmentNo: 1,
    departmentName: "Executive Management, Platform Administration & Governance",
    roleCode: "D01_SUSTAINABILITY_ENVIRONMENTAL_OFFICER",
    title: "Sustainability & Environmental Officer (ESG / Sürdürülebilirlik Uzmanı)",
    wordIndex: 0,
    bitOffset: 7n,
  },
  {
    roleIndex: 8,
    departmentNo: 1,
    departmentName: "Executive Management, Platform Administration & Governance",
    roleCode: "D01_PLATFORM_SYSTEM_ADMINISTRATOR",
    title: "Platform / System Administrator",
    wordIndex: 0,
    bitOffset: 8n,
  },
  {
    roleIndex: 9,
    departmentNo: 1,
    departmentName: "Executive Management, Platform Administration & Governance",
    roleCode: "D01_LEGAL_PRIVACY_COMPLIANCE_OFFICER",
    title: "Legal, Privacy & Compliance Officer (KVKK / GDPR Uzmanı)",
    wordIndex: 0,
    bitOffset: 9n,
  },
  {
    roleIndex: 10,
    departmentNo: 1,
    departmentName: "Executive Management, Platform Administration & Governance",
    roleCode: "D01_INTERNAL_AUDITOR_REVENUE_PROTECTION_OFFICER",
    title: "Internal Auditor / Revenue Protection Officer",
    wordIndex: 0,
    bitOffset: 10n,
  },
  {
    roleIndex: 11,
    departmentNo: 2,
    departmentName: "Revenue Management (RMS), Pricing & Distribution Strategy",
    roleCode: "D02_DIRECTOR_OF_REVENUE_MANAGEMENT",
    title: "Director of Revenue Management (Gelirler Direktörü)",
    wordIndex: 0,
    bitOffset: 11n,
  },
  {
    roleIndex: 12,
    departmentNo: 2,
    departmentName: "Revenue Management (RMS), Pricing & Distribution Strategy",
    roleCode: "D02_REVENUE_ANALYST",
    title: "Revenue Analyst",
    wordIndex: 0,
    bitOffset: 12n,
  },
  {
    roleIndex: 13,
    departmentNo: 2,
    departmentName: "Revenue Management (RMS), Pricing & Distribution Strategy",
    roleCode: "D02_CONTRACTING_MANAGER",
    title: "Contracting Manager (Kontrat Müdürü)",
    wordIndex: 0,
    bitOffset: 13n,
  },
  {
    roleIndex: 14,
    departmentNo: 2,
    departmentName: "Revenue Management (RMS), Pricing & Distribution Strategy",
    roleCode: "D02_DISTRIBUTION_RATE_LOADING_SPECIALIST",
    title: "Distribution & Rate Loading Specialist",
    wordIndex: 0,
    bitOffset: 14n,
  },
  {
    roleIndex: 15,
    departmentNo: 3,
    departmentName: "Central Reservations (CRS), Tour Operator Voucher Ops & Call Center (CRO)",
    roleCode: "D03_RESERVATIONS_MANAGER",
    title: "Reservations Manager (Rezervasyon Müdürü)",
    wordIndex: 0,
    bitOffset: 15n,
  },
  {
    roleIndex: 16,
    departmentNo: 3,
    departmentName: "Central Reservations (CRS), Tour Operator Voucher Ops & Call Center (CRO)",
    roleCode: "D03_CALL_CENTER_MANAGER",
    title: "Call Center (CRO) Manager",
    wordIndex: 0,
    bitOffset: 16n,
  },
  {
    roleIndex: 17,
    departmentNo: 3,
    departmentName: "Central Reservations (CRS), Tour Operator Voucher Ops & Call Center (CRO)",
    roleCode: "D03_CALL_CENTER_TEAM_LEADER",
    title: "Call Center (CRO) Team Leader",
    wordIndex: 0,
    bitOffset: 17n,
  },
  {
    roleIndex: 18,
    departmentNo: 3,
    departmentName: "Central Reservations (CRS), Tour Operator Voucher Ops & Call Center (CRO)",
    roleCode: "D03_CALL_CENTER_RESERVATIONS_SALES_AGENT",
    title: "Call Center Reservations Sales Agent",
    wordIndex: 0,
    bitOffset: 18n,
  },
  {
    roleIndex: 19,
    departmentNo: 3,
    departmentName: "Central Reservations (CRS), Tour Operator Voucher Ops & Call Center (CRO)",
    roleCode: "D03_TOUR_OPERATOR",
    title: "Tour Operator (TO) Voucher & Price-Check Specialist",
    wordIndex: 0,
    bitOffset: 19n,
  },
  {
    roleIndex: 20,
    departmentNo: 3,
    departmentName: "Central Reservations (CRS), Tour Operator Voucher Ops & Call Center (CRO)",
    roleCode: "D03_RESERVATIONS_MODIFICATION_DEPOSIT_SPECIALIST",
    title: "Reservations Modification & Deposit Specialist",
    wordIndex: 0,
    bitOffset: 20n,
  },
  {
    roleIndex: 21,
    departmentNo: 4,
    departmentName: "Corporate Sales, B2B Tour Operators, Groups & MICE / Banquets",
    roleCode: "D04_DIRECTOR_OF_SALES_MARKETING",
    title: "Director of Sales & Marketing (DOSM)",
    wordIndex: 0,
    bitOffset: 21n,
  },
  {
    roleIndex: 22,
    departmentNo: 4,
    departmentName: "Corporate Sales, B2B Tour Operators, Groups & MICE / Banquets",
    roleCode: "D04_B2B_TOUR_OPERATOR_WHOLESALE_MANAGER",
    title: "B2B Tour Operator & Wholesale Manager",
    wordIndex: 0,
    bitOffset: 22n,
  },
  {
    roleIndex: 23,
    departmentNo: 4,
    departmentName: "Corporate Sales, B2B Tour Operators, Groups & MICE / Banquets",
    roleCode: "D04_CORPORATE_GOVERNMENT_ACCOUNTS_MANAGER",
    title: "Corporate & Government Accounts Manager",
    wordIndex: 0,
    bitOffset: 23n,
  },
  {
    roleIndex: 24,
    departmentNo: 4,
    departmentName: "Corporate Sales, B2B Tour Operators, Groups & MICE / Banquets",
    roleCode: "D04_MICE_CONGRESS_SALES_MANAGER",
    title: "MICE & Congress Sales Manager",
    wordIndex: 0,
    bitOffset: 24n,
  },
  {
    roleIndex: 25,
    departmentNo: 4,
    departmentName: "Corporate Sales, B2B Tour Operators, Groups & MICE / Banquets",
    roleCode: "D04_WEDDING_SOCIAL_EVENTS_SALES_MANAGER",
    title: "Wedding & Social Events Sales Manager",
    wordIndex: 0,
    bitOffset: 25n,
  },
  {
    roleIndex: 26,
    departmentNo: 4,
    departmentName: "Corporate Sales, B2B Tour Operators, Groups & MICE / Banquets",
    roleCode: "D04_SALES_CONTRACTING_COORDINATOR",
    title: "Sales & Contracting Coordinator",
    wordIndex: 0,
    bitOffset: 26n,
  },
  {
    roleIndex: 27,
    departmentNo: 4,
    departmentName: "Corporate Sales, B2B Tour Operators, Groups & MICE / Banquets",
    roleCode: "D04_CONFERENCE_BANQUET_EVENT_COORDINATOR",
    title: "Conference & Banquet Event Coordinator",
    wordIndex: 0,
    bitOffset: 27n,
  },
  {
    roleIndex: 28,
    departmentNo: 4,
    departmentName: "Corporate Sales, B2B Tour Operators, Groups & MICE / Banquets",
    roleCode: "D04_BANQUET_OPERATIONS_MANAGER",
    title: "Banquet Operations Manager (Banket Müdürü)",
    wordIndex: 0,
    bitOffset: 28n,
  },
  {
    roleIndex: 29,
    departmentNo: 4,
    departmentName: "Corporate Sales, B2B Tour Operators, Groups & MICE / Banquets",
    roleCode: "D04_BANQUET_CAPTAIN",
    title: "Banquet Captain (Banket Şefi)",
    wordIndex: 0,
    bitOffset: 29n,
  },
  {
    roleIndex: 30,
    departmentNo: 4,
    departmentName: "Corporate Sales, B2B Tour Operators, Groups & MICE / Banquets",
    roleCode: "D04_AUDIO_VISUAL",
    title: "Audio-Visual (AV) & Stage Technician",
    wordIndex: 0,
    bitOffset: 30n,
  },
  {
    roleIndex: 31,
    departmentNo: 5,
    departmentName: "Front Office, Reception, Cashiering & Night Audit",
    roleCode: "D05_FRONT_OFFICE_MANAGER",
    title: "Front Office Manager (FOM / Önbüro Müdürü)",
    wordIndex: 0,
    bitOffset: 31n,
  },
  {
    roleIndex: 32,
    departmentNo: 5,
    departmentName: "Front Office, Reception, Cashiering & Night Audit",
    roleCode: "D05_ASSISTANT_FOM_DUTY_MANAGER",
    title: "Assistant FOM / Duty Manager (Nöbetçi Müdür)",
    wordIndex: 0,
    bitOffset: 32n,
  },
  {
    roleIndex: 33,
    departmentNo: 5,
    departmentName: "Front Office, Reception, Cashiering & Night Audit",
    roleCode: "D05_NIGHT_MANAGER",
    title: "Night Manager (Gece Müdürü)",
    wordIndex: 0,
    bitOffset: 33n,
  },
  {
    roleIndex: 34,
    departmentNo: 5,
    departmentName: "Front Office, Reception, Cashiering & Night Audit",
    roleCode: "D05_FRONT_DESK_SHIFT_LEADER",
    title: "Front Desk Shift Leader (Resepsiyon Vardiya Şefi)",
    wordIndex: 0,
    bitOffset: 34n,
  },
  {
    roleIndex: 35,
    departmentNo: 5,
    departmentName: "Front Office, Reception, Cashiering & Night Audit",
    roleCode: "D05_RECEPTIONIST_FRONT_DESK_AGENT",
    title: "Receptionist / Front Desk Agent (Resepsiyonist)",
    wordIndex: 0,
    bitOffset: 35n,
  },
  {
    roleIndex: 36,
    departmentNo: 5,
    departmentName: "Front Office, Reception, Cashiering & Night Audit",
    roleCode: "D05_FRONT_OFFICE_CASHIER",
    title: "Front Office Cashier (Önbüro Kasiyeri)",
    wordIndex: 0,
    bitOffset: 36n,
  },
  {
    roleIndex: 37,
    departmentNo: 5,
    departmentName: "Front Office, Reception, Cashiering & Night Audit",
    roleCode: "D05_NIGHT_AUDITOR",
    title: "Night Auditor (Gece Denetçisi)",
    wordIndex: 0,
    bitOffset: 37n,
  },
  {
    roleIndex: 38,
    departmentNo: 5,
    departmentName: "Front Office, Reception, Cashiering & Night Audit",
    roleCode: "D05_GUEST_SERVICE_AGENT",
    title: "Guest Service Agent (Boutique All-in-One Role)",
    wordIndex: 0,
    bitOffset: 38n,
  },
  {
    roleIndex: 39,
    departmentNo: 5,
    departmentName: "Front Office, Reception, Cashiering & Night Audit",
    roleCode: "D05_LOBBY_GREETER_QUEUE_HOST",
    title: "Lobby Greeter / Queue Host (Karşılama Görevlisi)",
    wordIndex: 0,
    bitOffset: 39n,
  },
  {
    roleIndex: 40,
    departmentNo: 6,
    departmentName: "Concierge, Guest Relations (CRM), Bell Desk, Valet & Transport",
    roleCode: "D06_GUEST_RELATIONS_MANAGER",
    title: "Guest Relations Manager (GRM / Misafir İlişkileri Müdürü)",
    wordIndex: 0,
    bitOffset: 40n,
  },
  {
    roleIndex: 41,
    departmentNo: 6,
    departmentName: "Concierge, Guest Relations (CRM), Bell Desk, Valet & Transport",
    roleCode: "D06_GUEST_RELATIONS_OFFICER",
    title: "Guest Relations Officer (GRO) & Multilingual Desk Host (EN/DE/RU/AR)",
    wordIndex: 0,
    bitOffset: 41n,
  },
  {
    roleIndex: 42,
    departmentNo: 6,
    departmentName: "Concierge, Guest Relations (CRM), Bell Desk, Valet & Transport",
    roleCode: "D06_CHIEF_CONCIERGE_GUEST_SERVICES_AGENT",
    title: "Chief Concierge / Guest Services Agent",
    wordIndex: 0,
    bitOffset: 42n,
  },
  {
    roleIndex: 43,
    departmentNo: 6,
    departmentName: "Concierge, Guest Relations (CRM), Bell Desk, Valet & Transport",
    roleCode: "D06_PBX_GUEST_CONTACT_CENTER_OPERATOR",
    title: "PBX / Guest Contact Center Operator (Santral Operatörü)",
    wordIndex: 0,
    bitOffset: 43n,
  },
  {
    roleIndex: 44,
    departmentNo: 6,
    departmentName: "Concierge, Guest Relations (CRM), Bell Desk, Valet & Transport",
    roleCode: "D06_AIRPORT_TRANSFER_FLEET_DISPATCH_COORDINATOR",
    title: "Airport Transfer & Fleet Dispatch Coordinator",
    wordIndex: 0,
    bitOffset: 44n,
  },
  {
    roleIndex: 45,
    departmentNo: 6,
    departmentName: "Concierge, Guest Relations (CRM), Bell Desk, Valet & Transport",
    roleCode: "D06_BELL_CAPTAIN",
    title: "Bell Captain (Bellboy Şefi)",
    wordIndex: 0,
    bitOffset: 45n,
  },
  {
    roleIndex: 46,
    departmentNo: 6,
    departmentName: "Concierge, Guest Relations (CRM), Bell Desk, Valet & Transport",
    roleCode: "D06_BELLBOY_LUGGAGE_PORTER",
    title: "Bellboy / Luggage Porter",
    wordIndex: 0,
    bitOffset: 46n,
  },
  {
    roleIndex: 47,
    departmentNo: 6,
    departmentName: "Concierge, Guest Relations (CRM), Bell Desk, Valet & Transport",
    roleCode: "D06_VALET_PARKING_ATTENDANT",
    title: "Valet Parking Attendant (Vale Görevlisi)",
    wordIndex: 0,
    bitOffset: 47n,
  },
  {
    roleIndex: 48,
    departmentNo: 6,
    departmentName: "Concierge, Guest Relations (CRM), Bell Desk, Valet & Transport",
    roleCode: "D06_CHAUFFEUR_VIP_TRANSFER_SHUTTLE_DRIVER",
    title: "Chauffeur / VIP Transfer & Shuttle Driver",
    wordIndex: 0,
    bitOffset: 48n,
  },
  {
    roleIndex: 49,
    departmentNo: 7,
    departmentName: "Housekeeping (HK), Room Inventory (Demirbaş), Public Areas & Industrial Laundry",
    roleCode: "D07_EXECUTIVE_HOUSEKEEPER",
    title: "Executive Housekeeper (HK Müdürü)",
    wordIndex: 0,
    bitOffset: 49n,
  },
  {
    roleIndex: 50,
    departmentNo: 7,
    departmentName: "Housekeeping (HK), Room Inventory (Demirbaş), Public Areas & Industrial Laundry",
    roleCode: "D07_ASSISTANT_EXECUTIVE_HOUSEKEEPER",
    title: "Assistant Executive Housekeeper",
    wordIndex: 0,
    bitOffset: 50n,
  },
  {
    roleIndex: 51,
    departmentNo: 7,
    departmentName: "Housekeeping (HK), Room Inventory (Demirbaş), Public Areas & Industrial Laundry",
    roleCode: "D07_FLOOR_SUPERVISOR",
    title: "Floor Supervisor (Kat Şefi)",
    wordIndex: 0,
    bitOffset: 51n,
  },
  {
    roleIndex: 52,
    departmentNo: 7,
    departmentName: "Housekeeping (HK), Room Inventory (Demirbaş), Public Areas & Industrial Laundry",
    roleCode: "D07_ROOM_ATTENDANT",
    title: "Room Attendant (Kat Görevlisi / Maid)",
    wordIndex: 0,
    bitOffset: 52n,
  },
  {
    roleIndex: 53,
    departmentNo: 7,
    departmentName: "Housekeeping (HK), Room Inventory (Demirbaş), Public Areas & Industrial Laundry",
    roleCode: "D07_HOUSEMAN_CORRIDOR_RUNNER",
    title: "Houseman / Corridor Runner (Holcu / Meydancı)",
    wordIndex: 0,
    bitOffset: 53n,
  },
  {
    roleIndex: 54,
    departmentNo: 7,
    departmentName: "Housekeeping (HK), Room Inventory (Demirbaş), Public Areas & Industrial Laundry",
    roleCode: "D07_MINIBAR_RESIDENCE_DEMIRBA_INSPECTOR",
    title: "Minibar & Residence Demirbaş Inspector",
    wordIndex: 0,
    bitOffset: 54n,
  },
  {
    roleIndex: 55,
    departmentNo: 7,
    departmentName: "Housekeeping (HK), Room Inventory (Demirbaş), Public Areas & Industrial Laundry",
    roleCode: "D07_EVENING_TURNDOWN_PUBLIC_AREA_ATTENDANT",
    title: "Evening Turndown & Public Area Attendant",
    wordIndex: 0,
    bitOffset: 55n,
  },
  {
    roleIndex: 56,
    departmentNo: 7,
    departmentName: "Housekeeping (HK), Room Inventory (Demirbaş), Public Areas & Industrial Laundry",
    roleCode: "D07_LAUNDRY_MANAGER",
    title: "Laundry Manager (Çamaşırhane Şefi)",
    wordIndex: 0,
    bitOffset: 56n,
  },
  {
    roleIndex: 57,
    departmentNo: 7,
    departmentName: "Housekeeping (HK), Room Inventory (Demirbaş), Public Areas & Industrial Laundry",
    roleCode: "D07_LINEN_SORTER_GUEST_LAUNDRY_DRY_CLEANING_ATTENDANT",
    title: "Linen Sorter & Guest Laundry / Dry-Cleaning Attendant",
    wordIndex: 0,
    bitOffset: 57n,
  },
  {
    roleIndex: 58,
    departmentNo: 7,
    departmentName: "Housekeeping (HK), Room Inventory (Demirbaş), Public Areas & Industrial Laundry",
    roleCode: "D07_TAILOR_SEAMSTRESS_UPHOLSTERER",
    title: "Tailor / Seamstress & Upholsterer (Terzi)",
    wordIndex: 0,
    bitOffset: 58n,
  },
  {
    roleIndex: 59,
    departmentNo: 8,
    departmentName: "Technical Services (CMMS), Engineering, Utilities & Grounds",
    roleCode: "D08_CHIEF_ENGINEER_TECHNICAL_DIRECTOR",
    title: "Chief Engineer / Technical Director (Teknik Müdür)",
    wordIndex: 0,
    bitOffset: 59n,
  },
  {
    roleIndex: 60,
    departmentNo: 8,
    departmentName: "Technical Services (CMMS), Engineering, Utilities & Grounds",
    roleCode: "D08_SHIFT_MAINTENANCE_SUPERVISOR",
    title: "Shift Maintenance Supervisor (Teknik Vardiya Şefi)",
    wordIndex: 0,
    bitOffset: 60n,
  },
  {
    roleIndex: 61,
    departmentNo: 8,
    departmentName: "Technical Services (CMMS), Engineering, Utilities & Grounds",
    roleCode: "D08_ENERGY_SUSTAINABILITY_MANAGER",
    title: "Energy & Sustainability Manager (Enerji Yöneticisi)",
    wordIndex: 0,
    bitOffset: 61n,
  },
  {
    roleIndex: 62,
    departmentNo: 8,
    departmentName: "Technical Services (CMMS), Engineering, Utilities & Grounds",
    roleCode: "D08_MAINTENANCE_TECHNICIAN",
    title: "Maintenance Technician (HVAC, Plumbing, Electrical, Carpentry)",
    wordIndex: 0,
    bitOffset: 62n,
  },
  {
    roleIndex: 63,
    departmentNo: 8,
    departmentName: "Technical Services (CMMS), Engineering, Utilities & Grounds",
    roleCode: "D08_ELECTRONICS_WEAK_CURRENT_LOCK_TECHNICIAN",
    title: "Electronics, Weak-Current & Lock Technician (Zayıf Akım Teknisyeni)",
    wordIndex: 0,
    bitOffset: 63n,
  },
  {
    roleIndex: 64,
    departmentNo: 8,
    departmentName: "Technical Services (CMMS), Engineering, Utilities & Grounds",
    roleCode: "D08_POOL_GEOTHERMAL_PLANT_OPERATOR",
    title: "Pool, Geothermal & Plant Operator (Havuz & Kazan Operatörü)",
    wordIndex: 1,
    bitOffset: 0n,
  },
  {
    roleIndex: 65,
    departmentNo: 8,
    departmentName: "Technical Services (CMMS), Engineering, Utilities & Grounds",
    roleCode: "D08_RESORT_FLEET_BUGGY_MECHANIC",
    title: "Resort Fleet & Buggy Mechanic (Araç Bakım Sorumlusu)",
    wordIndex: 1,
    bitOffset: 1n,
  },
  {
    roleIndex: 66,
    departmentNo: 8,
    departmentName: "Technical Services (CMMS), Engineering, Utilities & Grounds",
    roleCode: "D08_LANDSCAPE_GROUNDS_SUPERVISOR",
    title: "Landscape & Grounds Supervisor (Bahçe & Peyzaj Şefi)",
    wordIndex: 1,
    bitOffset: 2n,
  },
  {
    roleIndex: 67,
    departmentNo: 8,
    departmentName: "Technical Services (CMMS), Engineering, Utilities & Grounds",
    roleCode: "D08_GARDENER_GROUNDSKEEPER",
    title: "Gardener & Groundskeeper (Bahçıvan)",
    wordIndex: 1,
    bitOffset: 3n,
  },
  {
    roleIndex: 68,
    departmentNo: 8,
    departmentName: "Technical Services (CMMS), Engineering, Utilities & Grounds",
    roleCode: "D08_PEST_CONTROL_ENVIRONMENTAL_HYGIENE_COORDINATOR",
    title: "Pest Control & Environmental Hygiene Coordinator",
    wordIndex: 1,
    bitOffset: 4n,
  },
  {
    roleIndex: 69,
    departmentNo: 9,
    departmentName: "Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets",
    roleCode: "D09_FOOD_BEVERAGE_DIRECTOR",
    title: "Food & Beverage Director (Yiyecek & İçecek Müdürü)",
    wordIndex: 1,
    bitOffset: 5n,
  },
  {
    roleIndex: 70,
    departmentNo: 9,
    departmentName: "Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets",
    roleCode: "D09_ASSISTANT_F_B_MANAGER",
    title: "Assistant F&B Manager (Yiyecek & İçecek Müdür Yardımcısı)",
    wordIndex: 1,
    bitOffset: 6n,
  },
  {
    roleIndex: 71,
    departmentNo: 9,
    departmentName: "Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets",
    roleCode: "D09_RESTAURANT_OUTLET_MANAGER",
    title: "Restaurant / Outlet Manager (Restoran Müdürü)",
    wordIndex: 1,
    bitOffset: 7n,
  },
  {
    roleIndex: 72,
    departmentNo: 9,
    departmentName: "Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets",
    roleCode: "D09_BAR_BEVERAGE_MANAGER",
    title: "Bar & Beverage Manager (Barlar Şefi)",
    wordIndex: 1,
    bitOffset: 8n,
  },
  {
    roleIndex: 73,
    departmentNo: 9,
    departmentName: "Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets",
    roleCode: "D09_RESTAURANT_HOST_HOSTESS",
    title: "Restaurant Host / Hostess",
    wordIndex: 1,
    bitOffset: 9n,
  },
  {
    roleIndex: 74,
    departmentNo: 9,
    departmentName: "Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets",
    roleCode: "D09_HEAD_WAITER_CAPTAIN",
    title: "Head Waiter / Captain (Kaptan Garson)",
    wordIndex: 1,
    bitOffset: 10n,
  },
  {
    roleIndex: 75,
    departmentNo: 9,
    departmentName: "Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets",
    roleCode: "D09_SERVER_WAITER",
    title: "Server / Waiter (Garson) & Runner (Komi)",
    wordIndex: 1,
    bitOffset: 11n,
  },
  {
    roleIndex: 76,
    departmentNo: 9,
    departmentName: "Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets",
    roleCode: "D09_HEAD_BARTENDER_BARTENDER",
    title: "Head Bartender & Bartender (Barmen) & Barista",
    wordIndex: 1,
    bitOffset: 12n,
  },
  {
    roleIndex: 77,
    departmentNo: 9,
    departmentName: "Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets",
    roleCode: "D09_OUTLET_CASHIER",
    title: "Outlet Cashier (Restoran / Outlet Kasiyeri)",
    wordIndex: 1,
    bitOffset: 13n,
  },
  {
    roleIndex: 78,
    departmentNo: 9,
    departmentName: "Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets",
    roleCode: "D09_ROOM_SERVICE",
    title: "Room Service (In-Room Dining) Coordinator & Runner",
    wordIndex: 1,
    bitOffset: 14n,
  },
  {
    roleIndex: 79,
    departmentNo: 9,
    departmentName: "Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets",
    roleCode: "D09_MINIMARKET_DELI_CASHIER",
    title: "Minimarket / Deli Cashier (Market Kasiyeri)",
    wordIndex: 1,
    bitOffset: 15n,
  },
  {
    roleIndex: 80,
    departmentNo: 10,
    departmentName: "Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding",
    roleCode: "D10_EXECUTIVE_CHEF",
    title: "Executive Chef (Aşçıbaşı)",
    wordIndex: 1,
    bitOffset: 16n,
  },
  {
    roleIndex: 81,
    departmentNo: 10,
    departmentName: "Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding",
    roleCode: "D10_EXECUTIVE_SOUS_CHEF",
    title: "Executive Sous Chef (Baş Aşçı Yardımcısı)",
    wordIndex: 1,
    bitOffset: 17n,
  },
  {
    roleIndex: 82,
    departmentNo: 10,
    departmentName: "Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding",
    roleCode: "D10_OUTLET_SOUS_CHEF_PASS_EXPO",
    title: "Outlet Sous Chef & Pass Expo (Kısım / Pass Şefi)",
    wordIndex: 1,
    bitOffset: 18n,
  },
  {
    roleIndex: 83,
    departmentNo: 10,
    departmentName: "Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding",
    roleCode: "D10_CHEF_DE_PARTIE_STATION_LINE_COOK",
    title: "Chef de Partie / Station Line Cook (Alakart Kısım Şefi)",
    wordIndex: 1,
    bitOffset: 19n,
  },
  {
    roleIndex: 84,
    departmentNo: 10,
    departmentName: "Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding",
    roleCode: "D10_PASTRY_CHEF",
    title: "Pastry Chef (Pastane Şefi) & Baker (Fırıncı)",
    wordIndex: 1,
    bitOffset: 20n,
  },
  {
    roleIndex: 85,
    departmentNo: 10,
    departmentName: "Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding",
    roleCode: "D10_BUFFET_CHEF",
    title: "Buffet Chef (Büfe Şefi) & Buffet Runner",
    wordIndex: 1,
    bitOffset: 21n,
  },
  {
    roleIndex: 86,
    departmentNo: 10,
    departmentName: "Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding",
    roleCode: "D10_MASTER_BUTCHER",
    title: "Master Butcher (Kasap Şefi)",
    wordIndex: 1,
    bitOffset: 22n,
  },
  {
    roleIndex: 87,
    departmentNo: 10,
    departmentName: "Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding",
    roleCode: "D10_COMMISSARY_PRODUCTION_CHEF_STAFF_CAFETERIA_COOK",
    title: "Commissary / Production Chef & Staff Cafeteria Cook (Personel Aşçısı)",
    wordIndex: 1,
    bitOffset: 23n,
  },
  {
    roleIndex: 88,
    departmentNo: 10,
    departmentName: "Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding",
    roleCode: "D10_COMMIS_CHEF_KITCHEN_PREP_HELPER",
    title: "Commis Chef / Kitchen Prep Helper (Komi Aşçı)",
    wordIndex: 1,
    bitOffset: 24n,
  },
  {
    roleIndex: 89,
    departmentNo: 10,
    departmentName: "Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding",
    roleCode: "D10_DIETITIAN_FOOD_SAFETY",
    title: "Dietitian & Food Safety (HACCP) Officer (Gıda Mühendisi / Diyetisyen)",
    wordIndex: 1,
    bitOffset: 25n,
  },
  {
    roleIndex: 90,
    departmentNo: 10,
    departmentName: "Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding",
    roleCode: "D10_CHIEF_STEWARD",
    title: "Chief Steward (Stewarding Şefi) & Kitchen Steward (Bulaşıkçı)",
    wordIndex: 1,
    bitOffset: 26n,
  },
  {
    roleIndex: 91,
    departmentNo: 11,
    departmentName: "Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları)",
    roleCode: "D11_SPA_WELLNESS_DIRECTOR",
    title: "Spa & Wellness Director (Spa Müdürü)",
    wordIndex: 1,
    bitOffset: 27n,
  },
  {
    roleIndex: 92,
    departmentNo: 11,
    departmentName: "Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları)",
    roleCode: "D11_SPA_SUPERVISOR_DUTY_MANAGER",
    title: "Spa Supervisor / Duty Manager (Spa Şefi)",
    wordIndex: 1,
    bitOffset: 28n,
  },
  {
    roleIndex: 93,
    departmentNo: 11,
    departmentName: "Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları)",
    roleCode: "D11_HEAD_THERAPIST_TRAINER",
    title: "Head Therapist / Trainer (Baş Terapist)",
    wordIndex: 1,
    bitOffset: 29n,
  },
  {
    roleIndex: 94,
    departmentNo: 11,
    departmentName: "Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları)",
    roleCode: "D11_SPA_RECEPTIONIST_BOOKING_COORDINATOR",
    title: "Spa Receptionist & Booking Coordinator",
    wordIndex: 1,
    bitOffset: 30n,
  },
  {
    roleIndex: 95,
    departmentNo: 11,
    departmentName: "Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları)",
    roleCode: "D11_SPA_RETAIL_MEMBERSHIP_CONSULTANT",
    title: "Spa Retail & Membership Consultant",
    wordIndex: 1,
    bitOffset: 31n,
  },
  {
    roleIndex: 96,
    departmentNo: 11,
    departmentName: "Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları)",
    roleCode: "D11_MASSAGE_AESTHETICS_THERAPIST_HAMMAM_ATTENDANT",
    title: "Massage / Aesthetics Therapist & Hammam Attendant (Tellak / Natır)",
    wordIndex: 1,
    bitOffset: 32n,
  },
  {
    roleIndex: 97,
    departmentNo: 11,
    departmentName: "Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları)",
    roleCode: "D11_FITNESS_YOGA_PILATES_INSTRUCTOR",
    title: "Fitness, Yoga & Pilates Instructor",
    wordIndex: 1,
    bitOffset: 33n,
  },
  {
    roleIndex: 98,
    departmentNo: 11,
    departmentName: "Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları)",
    roleCode: "D11_PRIVATE_FAMILY_BATH_SUITE",
    title: "Private Family Bath Suite (Aile Banyosu) Attendant",
    wordIndex: 1,
    bitOffset: 34n,
  },
  {
    roleIndex: 99,
    departmentNo: 11,
    departmentName: "Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları)",
    roleCode: "D11_LOCKER_ROOM_TOWEL_DESK_ATTENDANT_LIFEGUARD",
    title: "Locker Room, Towel Desk Attendant & Lifeguard",
    wordIndex: 1,
    bitOffset: 35n,
  },
  {
    roleIndex: 100,
    departmentNo: 12,
    departmentName: "Medical Spa, Physical Therapy (FTR) & Health Tourism Coordination",
    roleCode: "D12_MEDICAL_DIRECTOR_CHIEF_PHYSICIAN",
    title: "Medical Director / Chief Physician (Başhekim)",
    wordIndex: 1,
    bitOffset: 36n,
  },
  {
    roleIndex: 101,
    departmentNo: 12,
    departmentName: "Medical Spa, Physical Therapy (FTR) & Health Tourism Coordination",
    roleCode: "D12_SPECIALIST_PHYSICIAN",
    title: "Specialist Physician (FTR / Balneology)",
    wordIndex: 1,
    bitOffset: 37n,
  },
  {
    roleIndex: 102,
    departmentNo: 12,
    departmentName: "Medical Spa, Physical Therapy (FTR) & Health Tourism Coordination",
    roleCode: "D12_PHYSIOTHERAPIST",
    title: "Physiotherapist (Fizyoterapist) & Hydrotherapy Technician",
    wordIndex: 1,
    bitOffset: 38n,
  },
  {
    roleIndex: 103,
    departmentNo: 12,
    departmentName: "Medical Spa, Physical Therapy (FTR) & Health Tourism Coordination",
    roleCode: "D12_INTERNATIONAL_PATIENT_HEALTH_TOURISM_COORDINATOR",
    title: "International Patient & Health Tourism Coordinator",
    wordIndex: 1,
    bitOffset: 39n,
  },
  {
    roleIndex: 104,
    departmentNo: 12,
    departmentName: "Medical Spa, Physical Therapy (FTR) & Health Tourism Coordination",
    roleCode: "D12_MEDICAL_SECRETARY_INTERPRETER",
    title: "Medical Secretary & Interpreter (Tıbbi Sekreter / Tercüman)",
    wordIndex: 1,
    bitOffset: 40n,
  },
  {
    roleIndex: 105,
    departmentNo: 13,
    departmentName: "Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment",
    roleCode: "D13_ENTERTAINMENT_RECREATION_DIRECTOR",
    title: "Entertainment & Recreation Director (Animasyon & Rekreasyon Müdürü)",
    wordIndex: 1,
    bitOffset: 41n,
  },
  {
    roleIndex: 106,
    departmentNo: 13,
    departmentName: "Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment",
    roleCode: "D13_KIDS_CLUB_MANAGER_AGE_TIER_EDUCATOR",
    title: "Kids Club Manager & Age-Tier Educator (Mini Club Eğitmeni)",
    wordIndex: 1,
    bitOffset: 42n,
  },
  {
    roleIndex: 107,
    departmentNo: 13,
    departmentName: "Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment",
    roleCode: "D13_BABYSITTING_PRIVATE_CHILDCARE_COORDINATOR",
    title: "Babysitting & Private Childcare Coordinator",
    wordIndex: 1,
    bitOffset: 43n,
  },
  {
    roleIndex: 108,
    departmentNo: 13,
    departmentName: "Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment",
    roleCode: "D13_ADVENTURE_PARK_ZIPLINE_SAFETY_MASTER_ACTIVITY_INSTRUCTOR",
    title: "Adventure Park / Zipline Safety Master & Activity Instructor",
    wordIndex: 1,
    bitOffset: 44n,
  },
  {
    roleIndex: 109,
    departmentNo: 13,
    departmentName: "Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment",
    roleCode: "D13_SPORTS_TENNIS_GOLF_WATER_SPORTS_INSTRUCTOR",
    title: "Sports, Tennis, Golf & Water-Sports Instructor",
    wordIndex: 1,
    bitOffset: 45n,
  },
  {
    roleIndex: 110,
    departmentNo: 13,
    departmentName: "Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment",
    roleCode: "D13_BIKE_ATV_SPORTS_EQUIPMENT_RENTAL_SHOP_MANAGER_TECHNICIAN",
    title: "Bike, ATV & Sports Equipment Rental Shop Manager / Technician",
    wordIndex: 1,
    bitOffset: 46n,
  },
  {
    roleIndex: 111,
    departmentNo: 13,
    departmentName: "Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment",
    roleCode: "D13_CABANA_BEACH_POOL_CLUB_SUPERVISOR_ATTENDANT",
    title: "Cabana, Beach & Pool Club Supervisor / Attendant",
    wordIndex: 1,
    bitOffset: 47n,
  },
  {
    roleIndex: 112,
    departmentNo: 13,
    departmentName: "Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment",
    roleCode: "D13_ENTERTAINMENT_ANIMATOR_SHOW_SOUND_LIGHT",
    title: "Entertainment Animator & Show Sound/Light (DJ / AV) Technician",
    wordIndex: 1,
    bitOffset: 48n,
  },
  {
    roleIndex: 113,
    departmentNo: 13,
    departmentName: "Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment",
    roleCode: "D13_EXCURSION_TOUR_DESK_COORDINATOR",
    title: "Excursion & Tour Desk Coordinator",
    wordIndex: 1,
    bitOffset: 49n,
  },
  {
    roleIndex: 114,
    departmentNo: 14,
    departmentName: "Procurement, Central Warehouse (WMS), Receiving & Cost Control",
    roleCode: "D14_PURCHASING_DIRECTOR",
    title: "Purchasing Director (Satınalma Müdürü)",
    wordIndex: 1,
    bitOffset: 50n,
  },
  {
    roleIndex: 115,
    departmentNo: 14,
    departmentName: "Procurement, Central Warehouse (WMS), Receiving & Cost Control",
    roleCode: "D14_CATEGORY_BUYER_PURCHASING_SPECIALIST",
    title: "Category Buyer & Purchasing Specialist (Satınalma Uzmanı)",
    wordIndex: 1,
    bitOffset: 51n,
  },
  {
    roleIndex: 116,
    departmentNo: 14,
    departmentName: "Procurement, Central Warehouse (WMS), Receiving & Cost Control",
    roleCode: "D14_RECEIVING_SUPERVISOR_DOCK_CLERK",
    title: "Receiving Supervisor & Dock Clerk (Tesellüm Sorumlusu / Memuru)",
    wordIndex: 1,
    bitOffset: 52n,
  },
  {
    roleIndex: 117,
    departmentNo: 14,
    departmentName: "Procurement, Central Warehouse (WMS), Receiving & Cost Control",
    roleCode: "D14_CENTRAL_WAREHOUSE_KEEPER_PICKER",
    title: "Central Warehouse Keeper & Picker (Ana Depo Sorumlusu)",
    wordIndex: 1,
    bitOffset: 53n,
  },
  {
    roleIndex: 118,
    departmentNo: 14,
    departmentName: "Procurement, Central Warehouse (WMS), Receiving & Cost Control",
    roleCode: "D14_F_B_MATERIALS_COST_CONTROLLER",
    title: "F&B & Materials Cost Controller (Maliyet Kontrol Müdürü)",
    wordIndex: 1,
    bitOffset: 54n,
  },
  {
    roleIndex: 119,
    departmentNo: 14,
    departmentName: "Procurement, Central Warehouse (WMS), Receiving & Cost Control",
    roleCode: "D14_SUPPLIER_QUALITY_HYGIENE_AUDITOR",
    title: "Supplier Quality & Hygiene Auditor",
    wordIndex: 1,
    bitOffset: 55n,
  },
  {
    roleIndex: 120,
    departmentNo: 15,
    departmentName: "Deeded Timeshare (Devremülk), Vacation Club Sales & Condominium / HOA (Site Yönetimi)",
    roleCode: "D15_TIMESHARE_SALES_DIRECTOR_TAKE_OVER",
    title: "Timeshare Sales Director & Take-Over (T.O.) Manager",
    wordIndex: 1,
    bitOffset: 56n,
  },
  {
    roleIndex: 121,
    departmentNo: 15,
    departmentName: "Deeded Timeshare (Devremülk), Vacation Club Sales & Condominium / HOA (Site Yönetimi)",
    roleCode: "D15_OPC_IN_HOUSE_MARKETING_TOUR_GENERATION_MANAGER",
    title: "OPC / In-House Marketing & Tour Generation Manager",
    wordIndex: 1,
    bitOffset: 57n,
  },
  {
    roleIndex: 122,
    departmentNo: 15,
    departmentName: "Deeded Timeshare (Devremülk), Vacation Club Sales & Condominium / HOA (Site Yönetimi)",
    roleCode: "D15_SALES_LOUNGE_HOST_ROTATION",
    title: "Sales Lounge Host & Rotation (Çark) Coordinator",
    wordIndex: 1,
    bitOffset: 58n,
  },
  {
    roleIndex: 123,
    departmentNo: 15,
    departmentName: "Deeded Timeshare (Devremülk), Vacation Club Sales & Condominium / HOA (Site Yönetimi)",
    roleCode: "D15_TIMESHARE_SALES_REPRESENTATIVE",
    title: "Timeshare Sales Representative",
    wordIndex: 1,
    bitOffset: 59n,
  },
  {
    roleIndex: 124,
    departmentNo: 15,
    departmentName: "Deeded Timeshare (Devremülk), Vacation Club Sales & Condominium / HOA (Site Yönetimi)",
    roleCode: "D15_CONTRACT_COMPLIANCE_TAPU_TRANSFER_OFFICER",
    title: "Contract, Compliance & Tapu Transfer Officer",
    wordIndex: 1,
    bitOffset: 60n,
  },
  {
    roleIndex: 125,
    departmentNo: 15,
    departmentName: "Deeded Timeshare (Devremülk), Vacation Club Sales & Condominium / HOA (Site Yönetimi)",
    roleCode: "D15_SALES_QA_VERIFICATION_COMMISSION_OFFICER",
    title: "Sales QA Verification & Commission Officer",
    wordIndex: 1,
    bitOffset: 61n,
  },
  {
    roleIndex: 126,
    departmentNo: 15,
    departmentName: "Deeded Timeshare (Devremülk), Vacation Club Sales & Condominium / HOA (Site Yönetimi)",
    roleCode: "D15_MEMBER_COLLECTIONS_PROMISSORY_NOTE",
    title: "Member Collections & Promissory Note (Senet) Vault Officer",
    wordIndex: 1,
    bitOffset: 62n,
  },
  {
    roleIndex: 127,
    departmentNo: 15,
    departmentName: "Deeded Timeshare (Devremülk), Vacation Club Sales & Condominium / HOA (Site Yönetimi)",
    roleCode: "D15_OWNER_SERVICES_CLUBPOINTS_RENTAL_POOL_COORDINATOR",
    title: "Owner Services, ClubPoints & Rental Pool Coordinator",
    wordIndex: 1,
    bitOffset: 63n,
  },
  {
    roleIndex: 128,
    departmentNo: 15,
    departmentName: "Deeded Timeshare (Devremülk), Vacation Club Sales & Condominium / HOA (Site Yönetimi)",
    roleCode: "D15_CONDOMINIUM_HOA",
    title: "Condominium / HOA (Site) Manager & Aidat Accountant",
    wordIndex: 2,
    bitOffset: 0n,
  },
  {
    roleIndex: 129,
    departmentNo: 16,
    departmentName: "Operational Finance, City Ledger (AR), Cost Allocation & Logo / Mikro Accounting Bridge",
    roleCode: "D16_CHIEF_FINANCIAL_OFFICER",
    title: "Chief Financial Officer (CFO)",
    wordIndex: 2,
    bitOffset: 1n,
  },
  {
    roleIndex: 130,
    departmentNo: 16,
    departmentName: "Operational Finance, City Ledger (AR), Cost Allocation & Logo / Mikro Accounting Bridge",
    roleCode: "D16_FINANCIAL_CONTROLLER",
    title: "Financial Controller (Mali İşler / Bütçe Kontrol Müdürü)",
    wordIndex: 2,
    bitOffset: 2n,
  },
  {
    roleIndex: 131,
    departmentNo: 16,
    departmentName: "Operational Finance, City Ledger (AR), Cost Allocation & Logo / Mikro Accounting Bridge",
    roleCode: "D16_CHIEF_ACCOUNTANT",
    title: "Chief Accountant (Muhasebe Müdürü) & Accounting Specialist",
    wordIndex: 2,
    bitOffset: 3n,
  },
  {
    roleIndex: 132,
    departmentNo: 16,
    departmentName: "Operational Finance, City Ledger (AR), Cost Allocation & Logo / Mikro Accounting Bridge",
    roleCode: "D16_INCOME_AUDITOR",
    title: "Income Auditor (Gelirler Kontrolörü)",
    wordIndex: 2,
    bitOffset: 4n,
  },
  {
    roleIndex: 133,
    departmentNo: 16,
    departmentName: "Operational Finance, City Ledger (AR), Cost Allocation & Logo / Mikro Accounting Bridge",
    roleCode: "D16_GENERAL_CASHIER",
    title: "General Cashier (Genel Kasiyer / Ana Kasa Sorumlusu)",
    wordIndex: 2,
    bitOffset: 5n,
  },
  {
    roleIndex: 134,
    departmentNo: 16,
    departmentName: "Operational Finance, City Ledger (AR), Cost Allocation & Logo / Mikro Accounting Bridge",
    roleCode: "D16_ACCOUNTS_RECEIVABLE",
    title: "Accounts Receivable (AR / City Ledger) & B2B Mutabakat Specialist",
    wordIndex: 2,
    bitOffset: 6n,
  },
  {
    roleIndex: 135,
    departmentNo: 16,
    departmentName: "Operational Finance, City Ledger (AR), Cost Allocation & Logo / Mikro Accounting Bridge",
    roleCode: "D16_ACCOUNTS_PAYABLE",
    title: "Accounts Payable (AP) Specialist",
    wordIndex: 2,
    bitOffset: 7n,
  },
  {
    roleIndex: 136,
    departmentNo: 16,
    departmentName: "Operational Finance, City Ledger (AR), Cost Allocation & Logo / Mikro Accounting Bridge",
    roleCode: "D16_COMMERCIAL_LEASING_TREASURY_SPECIALIST",
    title: "Commercial Leasing & Treasury Specialist",
    wordIndex: 2,
    bitOffset: 8n,
  },
  {
    roleIndex: 137,
    departmentNo: 17,
    departmentName: "Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)",
    roleCode: "D17_HUMAN_RESOURCES_DIRECTOR",
    title: "Human Resources Director (İK Müdürü)",
    wordIndex: 2,
    bitOffset: 9n,
  },
  {
    roleIndex: 138,
    departmentNo: 17,
    departmentName: "Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)",
    roleCode: "D17_PERSONNEL_PAYROLL_SPECIALIST",
    title: "Personnel & Payroll Specialist (Personel ve Tahakkuk Şefi)",
    wordIndex: 2,
    bitOffset: 10n,
  },
  {
    roleIndex: 139,
    departmentNo: 17,
    departmentName: "Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)",
    roleCode: "D17_WORKFORCE_ROSTER_TIMEKEEPER",
    title: "Workforce Roster & Timekeeper (Puantaj) Specialist",
    wordIndex: 2,
    bitOffset: 11n,
  },
  {
    roleIndex: 140,
    departmentNo: 17,
    departmentName: "Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)",
    roleCode: "D17_TALENT_ACQUISITION_SEASONAL_RECRUITMENT_SPECIALIST",
    title: "Talent Acquisition & Seasonal Recruitment Specialist",
    wordIndex: 2,
    bitOffset: 12n,
  },
  {
    roleIndex: 141,
    departmentNo: 17,
    departmentName: "Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)",
    roleCode: "D17_INTERNSHIP_OUTSOURCED_LABOR",
    title: "Internship & Outsourced Labor (Stajyer & Taşeron) Coordinator",
    wordIndex: 2,
    bitOffset: 13n,
  },
  {
    roleIndex: 142,
    departmentNo: 17,
    departmentName: "Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)",
    roleCode: "D17_STAFF_DORMITORY",
    title: "Staff Dormitory (Lojman) & Commuter Shuttle (Servis) Coordinator",
    wordIndex: 2,
    bitOffset: 14n,
  },
  {
    roleIndex: 143,
    departmentNo: 17,
    departmentName: "Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)",
    roleCode: "D17_OCCUPATIONAL_HEALTH_SAFETY",
    title: "Occupational Health & Safety (İSG) Specialist & Workplace Physician",
    wordIndex: 2,
    bitOffset: 15n,
  },
  {
    roleIndex: 144,
    departmentNo: 17,
    departmentName: "Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)",
    roleCode: "D17_TRAINING_QUALITY",
    title: "Training & Quality (LMS) Coordinator",
    wordIndex: 2,
    bitOffset: 16n,
  },
  {
    roleIndex: 145,
    departmentNo: 19,
    departmentName: "Security, Life Safety, Gate Control & Resort Infirmary (Güvenlik & Revir)",
    roleCode: "D19_SECURITY_MANAGER",
    title: "Security Manager (Güvenlik Müdürü — Law No. 5188)",
    wordIndex: 2,
    bitOffset: 17n,
  },
  {
    roleIndex: 146,
    departmentNo: 19,
    departmentName: "Security, Life Safety, Gate Control & Resort Infirmary (Güvenlik & Revir)",
    roleCode: "D19_SECURITY_SHIFT_SUPERVISOR",
    title: "Security Shift Supervisor (Güvenlik Vardiya Amiri)",
    wordIndex: 2,
    bitOffset: 18n,
  },
  {
    roleIndex: 147,
    departmentNo: 19,
    departmentName: "Security, Life Safety, Gate Control & Resort Infirmary (Güvenlik & Revir)",
    roleCode: "D19_MAIN_GATE_ANPR_ACCESS_OFFICER",
    title: "Main Gate & ANPR Access Officer (Kapı Güvenlik Görevlisi)",
    wordIndex: 2,
    bitOffset: 19n,
  },
  {
    roleIndex: 148,
    departmentNo: 19,
    departmentName: "Security, Life Safety, Gate Control & Resort Infirmary (Güvenlik & Revir)",
    roleCode: "D19_PERIMETER_PATROL_GUARD_LIFEGUARD_SAFETY_OFFICER",
    title: "Perimeter Patrol Guard & Lifeguard Safety Officer",
    wordIndex: 2,
    bitOffset: 20n,
  },
  {
    roleIndex: 149,
    departmentNo: 19,
    departmentName: "Security, Life Safety, Gate Control & Resort Infirmary (Güvenlik & Revir)",
    roleCode: "D19_FIRE_LIFE_SAFETY_OFFICER",
    title: "Fire & Life-Safety Officer (Yangın ve Acil Durum Sorumlusu)",
    wordIndex: 2,
    bitOffset: 21n,
  },
  {
    roleIndex: 150,
    departmentNo: 19,
    departmentName: "Security, Life Safety, Gate Control & Resort Infirmary (Güvenlik & Revir)",
    roleCode: "D19_RESORT_INFIRMARY_NURSE_ON_CALL_DOCTOR",
    title: "Resort Infirmary Nurse & On-Call Doctor (Revir Hemşiresi / İşyeri & Otel Hekimi)",
    wordIndex: 2,
    bitOffset: 22n,
  },
  {
    roleIndex: 151,
    departmentNo: 20,
    departmentName: "Commercial Marketing, Loyalty, Direct Digital Commerce & Property IT Operations",
    roleCode: "D20_MARKETING_BRAND_COMMUNICATIONS_MANAGER",
    title: "Marketing & Brand Communications Manager (Pazarlama Müdürü)",
    wordIndex: 2,
    bitOffset: 23n,
  },
  {
    roleIndex: 152,
    departmentNo: 20,
    departmentName: "Commercial Marketing, Loyalty, Direct Digital Commerce & Property IT Operations",
    roleCode: "D20_CRM_LOYALTY_GUEST_RETENTION_MANAGER",
    title: "CRM, Loyalty & Guest Retention Manager",
    wordIndex: 2,
    bitOffset: 24n,
  },
  {
    roleIndex: 153,
    departmentNo: 20,
    departmentName: "Commercial Marketing, Loyalty, Direct Digital Commerce & Property IT Operations",
    roleCode: "D20_DIGITAL_COMMERCE_E_COMMERCE_SPECIALIST",
    title: "Digital Commerce & E-Commerce Specialist",
    wordIndex: 2,
    bitOffset: 25n,
  },
  {
    roleIndex: 154,
    departmentNo: 20,
    departmentName: "Commercial Marketing, Loyalty, Direct Digital Commerce & Property IT Operations",
    roleCode: "D20_PUBLIC_RELATIONS",
    title: "Public Relations (PR) & Corporate Communications Specialist",
    wordIndex: 2,
    bitOffset: 26n,
  },
  {
    roleIndex: 155,
    departmentNo: 20,
    departmentName: "Commercial Marketing, Loyalty, Direct Digital Commerce & Property IT Operations",
    roleCode: "D20_PROPERTY_IT_MANAGER",
    title: "Property IT Manager (Bilgi İşlem / IT Müdürü)",
    wordIndex: 2,
    bitOffset: 27n,
  },
  {
    roleIndex: 156,
    departmentNo: 20,
    departmentName: "Commercial Marketing, Loyalty, Direct Digital Commerce & Property IT Operations",
    roleCode: "D20_IT_SUPPORT_POS_TERMINAL_TECHNICIAN",
    title: "IT Support & Pos/Terminal Technician (IT Destek Uzmanı)",
    wordIndex: 2,
    bitOffset: 28n,
  },
];


export const ROLE_BY_CODE = new Map<string, RoleDefinition>();
export const ROLE_BY_INDEX = new Map<number, RoleDefinition>();
for (const r of ROLE_CATALOGUE) {
  ROLE_BY_CODE.set(r.roleCode, r);
  ROLE_BY_INDEX.set(r.roleIndex, r);
  // Also index without department prefix for convenience (e.g. "GENERAL_MANAGER")
  const shortCode = r.roleCode.replace(/^D\d{2}_/, '');
  if (!ROLE_BY_CODE.has(shortCode)) {
    ROLE_BY_CODE.set(shortCode, r);
  }
}
if (!ROLE_BY_CODE.has('D03_CALL_CENTER')) {
  const croMgr = ROLE_BY_INDEX.get(16);
  if (croMgr) {
    ROLE_BY_CODE.set('D03_CALL_CENTER', croMgr);
    ROLE_BY_CODE.set('CALL_CENTER', croMgr);
  }
}

// Register canonical staff role aliases across departments so staff tokens
// resolve to their exact operational department role rather than falling back.
const ROLE_ALIAS_TO_CANONICAL_CODE: Readonly<Record<string, string>> = {
  FRONT_DESK_CASHIER: 'D05_FRONT_OFFICE_CASHIER',
  D05_FRONT_DESK_CASHIER: 'D05_FRONT_OFFICE_CASHIER',
  FRONT_DESK_AGENT: 'D05_RECEPTIONIST_FRONT_DESK_AGENT',
  D05_FRONT_DESK_AGENT: 'D05_RECEPTIONIST_FRONT_DESK_AGENT',
  D04_FRONT_DESK_AGENT: 'D05_RECEPTIONIST_FRONT_DESK_AGENT',
  FRONT_DESK_SUPERVISOR: 'D05_FRONT_DESK_SHIFT_LEADER',
  D04_FRONT_DESK_SUPERVISOR: 'D05_FRONT_DESK_SHIFT_LEADER',
  D04_NIGHT_AUDITOR: 'D05_NIGHT_AUDITOR',
  D06_NIGHT_AUDITOR: 'D05_NIGHT_AUDITOR',
  VALET_ATTENDANT: 'D06_VALET_PARKING_ATTENDANT',
  VALET_BELLBOY: 'D06_VALET_PARKING_ATTENDANT',
  HK_FLOOR_SUPERVISOR: 'D07_FLOOR_SUPERVISOR',
  D07_HK_FLOOR_SUPERVISOR: 'D07_FLOOR_SUPERVISOR',
  HK_MAID: 'D07_ROOM_ATTENDANT',
  D07_HK_MAID: 'D07_ROOM_ATTENDANT',
  HOUSEKEEPING_ATTENDANT: 'D07_ROOM_ATTENDANT',
  D07_HOUSEKEEPING_ATTENDANT: 'D07_ROOM_ATTENDANT',
  TECH_POOL_OPERATOR: 'D08_POOL_GEOTHERMAL_PLANT_OPERATOR',
  CMMS_TECHNICIAN: 'D08_MAINTENANCE_TECHNICIAN',
  FB_OUTLET_CAPTAIN: 'D09_HEAD_WAITER_CAPTAIN',
  D09_FB_OUTLET_CAPTAIN: 'D09_HEAD_WAITER_CAPTAIN',
  FNB_CASHIER: 'D09_OUTLET_CASHIER',
  D09_FNB_CASHIER: 'D09_OUTLET_CASHIER',
  POS_CASHIER: 'D09_OUTLET_CASHIER',
  D08_POS_CASHIER: 'D09_OUTLET_CASHIER',
  POS_WAITER: 'D09_SERVER_WAITER',
  D09_POS_WAITER: 'D09_SERVER_WAITER',
  SPA_DIRECTOR: 'D11_SPA_WELLNESS_DIRECTOR',
  SPA_WELLNESS_DIRECTOR: 'D11_SPA_WELLNESS_DIRECTOR',
  D12_SPA_WELLNESS_DIRECTOR: 'D11_SPA_WELLNESS_DIRECTOR',
  MEDICAL_DIRECTOR: 'D12_MEDICAL_DIRECTOR_CHIEF_PHYSICIAN',
  D12_MEDICAL_DIRECTOR: 'D12_MEDICAL_DIRECTOR_CHIEF_PHYSICIAN',
  D12_FTR_CLINIC_DIRECTOR: 'D12_MEDICAL_DIRECTOR_CHIEF_PHYSICIAN',
  FTR_CLINIC_DIRECTOR: 'D12_MEDICAL_DIRECTOR_CHIEF_PHYSICIAN',
  TIMESHARE_SALES_DIRECTOR: 'D15_TIMESHARE_SALES_DIRECTOR_TAKE_OVER',
  D19_TIMESHARE_SALES_DIRECTOR: 'D15_TIMESHARE_SALES_DIRECTOR_TAKE_OVER',
  TIMESHARE_DIRECTOR: 'D15_TIMESHARE_SALES_DIRECTOR_TAKE_OVER',
  D06_TIMESHARE_DIRECTOR: 'D15_TIMESHARE_SALES_DIRECTOR_TAKE_OVER',
  TIMESHARE_ADMIN: 'D15_CONTRACT_COMPLIANCE_TAPU_TRANSFER_OFFICER',
  D19_TIMESHARE_ADMIN: 'D15_CONTRACT_COMPLIANCE_TAPU_TRANSFER_OFFICER',
  FINANCE_CONTROLLER: 'D16_FINANCIAL_CONTROLLER',
  D16_FINANCE_CONTROLLER: 'D16_FINANCIAL_CONTROLLER',
  CFO_FINANCE_DIRECTOR: 'D16_CHIEF_FINANCIAL_OFFICER',
  D16_CFO_FINANCE_DIRECTOR: 'D16_CHIEF_FINANCIAL_OFFICER',
  ACCOUNTING_CLERK: 'D16_GENERAL_CASHIER',
  D16_ACCOUNTING_CLERK: 'D16_GENERAL_CASHIER',
  SUPER_ADMIN: 'D01_PLATFORM_SYSTEM_ADMINISTRATOR',
  FRONT_DESK: 'D05_FRONT_DESK_AGENT',
  HOUSEKEEPING_SUP: 'D07_FLOOR_SUPERVISOR',
  FINANCE_CTRL: 'D16_FINANCIAL_CONTROLLER',
};

for (const [alias, canonical] of Object.entries(ROLE_ALIAS_TO_CANONICAL_CODE)) {
  const target = ROLE_BY_CODE.get(canonical);
  if (target && !ROLE_BY_CODE.has(alias)) {
    ROLE_BY_CODE.set(alias, target);
  }
}

export function getRoleByCode(code: string): RoleDefinition | undefined {
  return ROLE_BY_CODE.get(code.toUpperCase());
}

export function getRoleByIndex(index: number): RoleDefinition | undefined {
  return ROLE_BY_INDEX.get(index);
}

/**
 * 58 Canonical Step 7 AI Copilot Tool & Domain Permission Keys
 */
export const AI_COPILOT_TOOL_KEYS = [
  'FO_ARRIVAL_READ',
  'FO_UNIT_MATCH',
  'FO_PROPOSE_SWAP',
  'FO_KBS_AUDIT',
  'FO_FOLIO_ANOMALY',
  'FO_PROPOSE_LATECO',
  'GX_SLA_READ',
  'HK_TURNOVER_READ',
  'HK_PROPOSE_REBAL',
  'HK_LINEN_READ',
  'HK_PROPOSE_LINEN',
  'HK_INSPECT_READ',
  'HK_DEMIRBAS_READ',
  'HK_PROPOSE_DEEPC',
  'SPA_SLOT_READ',
  'SPA_PROPOSE_SWAP',
  'SPA_CHEM_READ',
  'SPA_PROPOSE_PROMO',
  'SPA_CUSTODY_READ',
  'CLINIC_13L_READ',
  'FB_BUFFET_READ',
  'FB_PROPOSE_FIRE',
  'WMS_FEFO_READ',
  'WMS_PROPOSE_REQ',
  'FB_KDS_READ',
  'WMS_AVT_READ',
  'WMS_MATCH_READ',
  'TS_INVENTORY_READ',
  'TS_SIMULATE_PLAN',
  'TS_CAYMA_READ',
  'TS_PROPOSE_EXCH',
  'TS_STATS_READ',
  'TS_AIDAT_READ',
  'ENG_LOOP_READ',
  'ENG_PROPOSE_WO',
  'ENG_OOO_READ',
  'ENG_PROPOSE_REBILL',
  'ENG_FAULT_READ',
  'ENG_PROPOSE_DOF',
  'FIN_OUTBOX_READ',
  'FIN_POS_RECON_READ',
  'FIN_VOID_READ',
  'FIN_PROPOSE_KUR',
  'FIN_CASHFLOW_READ',
  'FIN_AUDIT_VERIFY',
  'FO_RESERVATION_READ',
  'FO_CHECKIN_EXECUTE',
  'FO_FOLIO_POST',
  'FO_KEYCARD_ISSUE',
  'HK_STATUS_SET',
  'SPA_BOOKING_CREATE',
  'FNB_ORDER_BILL',
  'WMS_PO_RECEIVE',
  'TS_CONTRACT_EXECUTE',
  'ENG_WO_CLOSE',
  'FIN_REBATE_POST',
  'SEC_GATE_OVERRIDE',
  'EXEC_TOGGLE_MUTATE',
] as const;

export type AiCopilotToolKey = (typeof AI_COPILOT_TOOL_KEYS)[number];

// Helper to grant all Executive roles (D01: indices 0..10) plus department roles
export function rolesForDept(deptNo: number): number[] {
  const indices: number[] = [0, 1, 2, 3, 5, 8]; // Board, Asset Mgr, GM, Hotel Mgr, EAM, Platform Admin
  for (const r of ROLE_CATALOGUE) {
    if (r.departmentNo === deptNo) {
      indices.push(r.roleIndex);
    }
  }
  return indices;
}

export function rolesForDepts(deptNos: number[]): number[] {
  const indices: number[] = [0, 1, 2, 3, 5, 8];
  for (const r of ROLE_CATALOGUE) {
    if (deptNos.includes(r.departmentNo)) {
      indices.push(r.roleIndex);
    }
  }
  return indices;
}

export function roleIndicesForCodes(roleCodes: readonly string[]): number[] {
  const codeSet = new Set(roleCodes);
  const indices: number[] = [];
  for (const r of ROLE_CATALOGUE) {
    if (codeSet.has(r.roleCode)) {
      indices.push(r.roleIndex);
    }
  }
  return indices;
}

export const ACTION_REGISTRY = new Map<string, ActionDefinition>([
  ['FO_ARRIVAL_READ', {
    actionKey: 'FO_ARRIVAL_READ',
    name: 'fd_get_arrival_wave_readiness',
    description: 'Arrival wave readiness check and inspected unit count',
    mode: 'READ_ONLY',
    departmentNo: 5,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([4, 5, 6])),
    isMultiRowScan: true,
  }],
  ['FO_UNIT_MATCH', {
    actionKey: 'FO_UNIT_MATCH',
    name: 'fd_match_ready_unit_for_early_checkin',
    description: 'Match clean ready unit for early checkin and accessible requirements',
    mode: 'READ_ONLY',
    departmentNo: 5,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([5, 6])),
  }],
  ['FO_PROPOSE_SWAP', {
    actionKey: 'FO_PROPOSE_SWAP',
    name: 'fd_propose_unit_swap',
    description: 'Propose unit swap with Lock-Off DAG validation',
    mode: 'PROPOSAL',
    departmentNo: 5,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([5])),
    requiresMakerChecker: true,
  }],
  ['FO_KBS_AUDIT', {
    actionKey: 'FO_KBS_AUDIT',
    name: 'fd_get_kbs_pending_compliance_status',
    description: 'Audit pending KBS Police/Jandarma compliance status',
    mode: 'READ_ONLY',
    departmentNo: 5,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([1, 5, 19])),
  }],
  ['FO_FOLIO_ANOMALY', {
    actionKey: 'FO_FOLIO_ANOMALY',
    name: 'fd_check_folio_extra_spend_anomalies',
    description: 'Inspect folio unauthed extra spend anomalies',
    mode: 'READ_ONLY',
    departmentNo: 5,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([5, 16])),
    isMultiRowScan: true,
  }],
  ['FO_PROPOSE_LATECO', {
    actionKey: 'FO_PROPOSE_LATECO',
    name: 'fd_propose_late_checkout_allocation',
    description: 'Propose late checkout allocation and fee tier',
    mode: 'PROPOSAL',
    departmentNo: 5,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([5])),
  }],
  ['GX_SLA_READ', {
    actionKey: 'GX_SLA_READ',
    name: 'fd_get_inhouse_complaint_sla_status',
    description: 'Guest relations inhouse complaint SLA status',
    mode: 'READ_ONLY',
    departmentNo: 6,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([1, 5, 6])),
  }],
  ['HK_TURNOVER_READ', {
    actionKey: 'HK_TURNOVER_READ',
    name: 'hk_get_friday_turnover_bottlenecks',
    description: 'Turnover velocity and corridor bottlenecks',
    mode: 'READ_ONLY',
    departmentNo: 7,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([1, 5, 7])),
    isMultiRowScan: true,
  }],
  ['HK_PROPOSE_REBAL', {
    actionKey: 'HK_PROPOSE_REBAL',
    name: 'hk_propose_maid_zone_rebalance',
    description: 'Propose maid zone effort-credit rebalance',
    mode: 'PROPOSAL',
    departmentNo: 7,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([7])),
  }],
  ['HK_LINEN_READ', {
    actionKey: 'HK_LINEN_READ',
    name: 'hk_get_block_pantry_linen_par_deficit',
    description: 'Inspect block pantry linen par deficit',
    mode: 'READ_ONLY',
    departmentNo: 7,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([7])),
  }],
  ['HK_PROPOSE_LINEN', {
    actionKey: 'HK_PROPOSE_LINEN',
    name: 'hk_propose_emergency_linen_transfer',
    description: 'Propose emergency linen pantry transfer',
    mode: 'PROPOSAL',
    departmentNo: 7,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([7])),
  }],
  ['HK_INSPECT_READ', {
    actionKey: 'HK_INSPECT_READ',
    name: 'hk_get_inspector_queue_backlog',
    description: 'Housekeeping inspector queue backlog',
    mode: 'READ_ONLY',
    departmentNo: 7,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([7])),
  }],
  ['HK_DEMIRBAS_READ', {
    actionKey: 'HK_DEMIRBAS_READ',
    name: 'hk_get_demirbas_and_minibar_discrepancies',
    description: 'Demirbas and minibar discrepancy audit',
    mode: 'READ_ONLY',
    departmentNo: 7,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([5, 7])),
  }],
  ['HK_PROPOSE_DEEPC', {
    actionKey: 'HK_PROPOSE_DEEPC',
    name: 'hk_propose_deep_clean_schedule',
    description: 'Propose deep clean schedule batch',
    mode: 'PROPOSAL',
    departmentNo: 7,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([7])),
  }],
  ['SPA_SLOT_READ', {
    actionKey: 'SPA_SLOT_READ',
    name: 'spa_get_aile_banyosu_slot_utilization',
    description: 'Aile banyosu slot utilization and refill gaps',
    mode: 'READ_ONLY',
    departmentNo: 11,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([11])),
  }],
  ['SPA_PROPOSE_SWAP', {
    actionKey: 'SPA_PROPOSE_SWAP',
    name: 'spa_propose_therapist_schedule_swap',
    description: 'Propose therapist schedule non-overlap swap',
    mode: 'PROPOSAL',
    departmentNo: 11,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([11])),
  }],
  ['SPA_CHEM_READ', {
    actionKey: 'SPA_CHEM_READ',
    name: 'spa_get_thermal_pool_bather_load_and_chemistry',
    description: 'Thermal pool bather load and water chemistry',
    mode: 'READ_ONLY',
    departmentNo: 11,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([8, 11])),
  }],
  ['SPA_PROPOSE_PROMO', {
    actionKey: 'SPA_PROPOSE_PROMO',
    name: 'spa_propose_offpeak_promo_slot_release',
    description: 'Propose offpeak promo thermal slot release',
    mode: 'PROPOSAL',
    departmentNo: 11,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([11])),
  }],
  ['SPA_CUSTODY_READ', {
    actionKey: 'SPA_CUSTODY_READ',
    name: 'spa_get_towel_and_robe_custody_losses',
    description: 'Thermal towel and robe custody losses',
    mode: 'READ_ONLY',
    departmentNo: 11,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([7, 11])),
  }],
  ['CLINIC_13L_READ', {
    actionKey: 'CLINIC_13L_READ',
    name: 'clinic_check_kdvk_13l_dossier_completeness',
    description: 'FTR health tourism KDVK 13/l dossier check',
    mode: 'READ_ONLY',
    departmentNo: 12,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([12, 16])),
  }],
  ['FB_BUFFET_READ', {
    actionKey: 'FB_BUFFET_READ',
    name: 'fb_get_buffet_cover_pace_vs_prep',
    description: 'Open buffet cover pace vs kitchen prep',
    mode: 'READ_ONLY',
    departmentNo: 10,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([9, 10])),
  }],
  ['FB_PROPOSE_FIRE', {
    actionKey: 'FB_PROPOSE_FIRE',
    name: 'fb_propose_mid_service_batch_firing',
    description: 'Propose mid-service batch firing to GN pan',
    mode: 'PROPOSAL',
    departmentNo: 10,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([10])),
  }],
  ['WMS_FEFO_READ', {
    actionKey: 'WMS_FEFO_READ',
    name: 'wms_get_fefo_expiring_lots',
    description: 'Inspect cold-chain FEFO expiring lots',
    mode: 'READ_ONLY',
    departmentNo: 14,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([10, 14])),
  }],
  ['WMS_PROPOSE_REQ', {
    actionKey: 'WMS_PROPOSE_REQ',
    name: 'wms_propose_requisition_from_central_store',
    description: 'Propose ingredient requisition from central store',
    mode: 'PROPOSAL',
    departmentNo: 14,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([9, 10, 14])),
  }],
  ['FB_KDS_READ', {
    actionKey: 'FB_KDS_READ',
    name: 'fb_get_kds_station_lag_breakdown',
    description: 'KDS station course lag breakdown',
    mode: 'READ_ONLY',
    departmentNo: 9,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([9, 10])),
  }],
  ['WMS_AVT_READ', {
    actionKey: 'WMS_AVT_READ',
    name: 'wms_get_recipe_theoretical_vs_actual_variance',
    description: 'Recipe actual vs theoretical variance forensics',
    mode: 'READ_ONLY',
    departmentNo: 14,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([10, 14, 16])),
  }],
  ['WMS_MATCH_READ', {
    actionKey: 'WMS_MATCH_READ',
    name: 'wms_get_three_way_match_exceptions',
    description: 'Three-way invoice/PO/dock match exceptions',
    mode: 'READ_ONLY',
    departmentNo: 14,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([14, 16])),
  }],
  ['TS_INVENTORY_READ', {
    actionKey: 'TS_INVENTORY_READ',
    name: 'ts_get_unsold_inventory_matrix',
    description: 'Unsold timeshare inventory band matrix',
    mode: 'READ_ONLY',
    departmentNo: 15,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([15])),
  }],
  ['TS_SIMULATE_PLAN', {
    actionKey: 'TS_SIMULATE_PLAN',
    name: 'ts_simulate_payment_plan_and_senet_schedule',
    description: 'Simulate senet payment plan and schedule',
    mode: 'READ_ONLY',
    departmentNo: 15,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([15])),
  }],
  ['TS_CAYMA_READ', {
    actionKey: 'TS_CAYMA_READ',
    name: 'ts_get_cooling_off_rescission_risk_list',
    description: '14-day statutory cooling-off rescission tracker',
    mode: 'READ_ONLY',
    departmentNo: 15,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([1, 15])),
  }],
  ['TS_PROPOSE_EXCH', {
    actionKey: 'TS_PROPOSE_EXCH',
    name: 'ts_propose_owner_week_exchange_option',
    description: 'Propose timeshare owner week exchange option',
    mode: 'PROPOSAL',
    departmentNo: 15,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([15])),
  }],
  ['TS_STATS_READ', {
    actionKey: 'TS_STATS_READ',
    name: 'ts_get_tour_table_conversion_live_stats',
    description: 'OPC sales tour funnel and conversion live stats',
    mode: 'READ_ONLY',
    departmentNo: 15,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([1, 15])),
  }],
  ['TS_AIDAT_READ', {
    actionKey: 'TS_AIDAT_READ',
    name: 'ts_check_arriving_owner_aidat_delinquency',
    description: 'Arriving timeshare owner aidat delinquency check',
    mode: 'READ_ONLY',
    departmentNo: 15,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([5, 15])),
  }],
  ['ENG_LOOP_READ', {
    actionKey: 'ENG_LOOP_READ',
    name: 'tech_get_legionella_and_thermal_loop_anomalies',
    description: 'Legionella and geothermal loop telemetry anomalies',
    mode: 'READ_ONLY',
    departmentNo: 8,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([1, 8])),
  }],
  ['ENG_PROPOSE_WO', {
    actionKey: 'ENG_PROPOSE_WO',
    name: 'tech_propose_preventive_work_order',
    description: 'Propose preventive work order on plant asset',
    mode: 'PROPOSAL',
    departmentNo: 8,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([8])),
  }],
  ['ENG_OOO_READ', {
    actionKey: 'ENG_OOO_READ',
    name: 'tech_get_ooo_oos_revenue_displacement',
    description: 'OOO/OOS room displacement revenue impact',
    mode: 'READ_ONLY',
    departmentNo: 8,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([2, 5, 8])),
  }],
  ['ENG_PROPOSE_REBILL', {
    actionKey: 'ENG_PROPOSE_REBILL',
    name: 'tech_propose_submeter_utility_rebill_batch',
    description: 'Propose submeter utility rebill batch',
    mode: 'PROPOSAL',
    departmentNo: 8,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([8, 15])),
  }],
  ['ENG_FAULT_READ', {
    actionKey: 'ENG_FAULT_READ',
    name: 'tech_get_recurring_unit_fault_history',
    description: 'Recurring unit mechanical fault history',
    mode: 'READ_ONLY',
    departmentNo: 8,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([8])),
  }],
  ['ENG_PROPOSE_DOF', {
    actionKey: 'ENG_PROPOSE_DOF',
    name: 'tech_propose_dof_capa_from_repeated_faults',
    description: 'Propose root-cause CAPA/DOF case draft',
    mode: 'PROPOSAL',
    departmentNo: 8,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([1, 8])),
  }],
  ['FIN_OUTBOX_READ', {
    actionKey: 'FIN_OUTBOX_READ',
    name: 'fin_get_logo_and_gib_outbox_errors',
    description: 'Logo REST API and GIB outbox status and error audit',
    mode: 'READ_ONLY',
    departmentNo: 16,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([1, 16])),
  }],
  ['FIN_POS_RECON_READ', {
    actionKey: 'FIN_POS_RECON_READ',
    name: 'fin_get_pos_bank_batch_reconciliation_diff',
    description: 'POS bank batch reconciliation variance',
    mode: 'READ_ONLY',
    departmentNo: 16,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([16])),
  }],
  ['FIN_VOID_READ', {
    actionKey: 'FIN_VOID_READ',
    name: 'fin_get_cashier_void_and_discount_audit',
    description: 'Cashier rebate void and discount audit',
    mode: 'READ_ONLY',
    departmentNo: 16,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([1, 16])),
  }],
  ['FIN_PROPOSE_KUR', {
    actionKey: 'FIN_PROPOSE_KUR',
    name: 'fin_propose_straddle_or_kur_farki_voucher_draft',
    description: 'Propose kur farki e-invoice and voucher draft',
    mode: 'PROPOSAL',
    departmentNo: 16,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([16])),
  }],
  ['FIN_CASHFLOW_READ', {
    actionKey: 'FIN_CASHFLOW_READ',
    name: 'fin_get_senet_maturity_cashflow_projection',
    description: 'Timeshare senet cashflow projection',
    mode: 'READ_ONLY',
    departmentNo: 16,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([1, 15, 16])),
  }],
  ['FIN_AUDIT_VERIFY', {
    actionKey: 'FIN_AUDIT_VERIFY',
    name: 'fin_verify_night_audit_trial_balance_and_hash_chain',
    description: 'Night audit trial balance and hash chain verify',
    mode: 'READ_ONLY',
    departmentNo: 16,
    allowedRoleBitmask: createRoleBitmask([
      ...rolesForDepts([1, 16]),
      ...roleIndicesForCodes([
        'D05_FRONT_OFFICE_MANAGER',
        'D05_ASSISTANT_FOM_DUTY_MANAGER',
        'D05_NIGHT_MANAGER',
        'D05_NIGHT_AUDITOR',
      ]),
    ]),
  }],
  ['FO_RESERVATION_READ', {
    actionKey: 'FO_RESERVATION_READ',
    name: 'fo_view_reservation_records',
    description: 'View reservation records and guest stay profiles',
    mode: 'READ_ONLY',
    departmentNo: 5,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([3, 4, 5, 6])),
  }],
  ['FO_CHECKIN_EXECUTE', {
    actionKey: 'FO_CHECKIN_EXECUTE',
    name: 'fo_execute_guest_checkin',
    description: 'Execute guest check-in & statutory hotel card',
    mode: 'EXECUTE',
    departmentNo: 5,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([5])),
    maxSingleActorImpactTry: 10000,
  }],
  ['FO_FOLIO_POST', {
    actionKey: 'FO_FOLIO_POST',
    name: 'fo_post_folio_charge',
    description: 'Post charge or allowance adjustment to stay folio',
    mode: 'EXECUTE',
    departmentNo: 5,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([5])),
    maxSingleActorImpactTry: 25000,
  }],
  ['FO_KEYCARD_ISSUE', {
    actionKey: 'FO_KEYCARD_ISSUE',
    name: 'fo_issue_keycard_wristband',
    description: 'Encode & issue RFID keycard / MIFARE wristband',
    mode: 'EXECUTE',
    departmentNo: 5,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([5])),
    maxSingleActorImpactTry: 5000,
  }],
  ['FO_CHECKOUT_EXECUTE', {
    actionKey: 'FO_CHECKOUT_EXECUTE',
    name: 'fo_execute_guest_checkout',
    description: 'Execute guest check-out & folio closure',
    mode: 'EXECUTE',
    departmentNo: 5,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([5])),
    maxSingleActorImpactTry: 25000,
  }],
  ['FO_RESERVATION_CANCEL', {
    actionKey: 'FO_RESERVATION_CANCEL',
    name: 'fo_cancel_reservation',
    description: 'Cancel guest reservation and assess applicable cancellation penalty',
    mode: 'EXECUTE',
    departmentNo: 5,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([5])),
    maxSingleActorImpactTry: 25000,
  }],
  ['NA_EXECUTE', {
    actionKey: 'NA_EXECUTE',
    name: 'na_execute_night_audit',
    description: 'Execute Night Audit business-date closure and statutory mahsup staging',
    mode: 'EXECUTE',
    departmentNo: 16,
    allowedRoleBitmask: createRoleBitmask([
      0, 1, 2, 3, 5, 8,
      ...roleIndicesForCodes([
        'D05_FRONT_OFFICE_MANAGER',
        'D05_ASSISTANT_FOM_DUTY_MANAGER',
        'D05_NIGHT_MANAGER',
        'D05_NIGHT_AUDITOR',
        'D16_CFO_FINANCE_DIRECTOR',
        'D16_FINANCIAL_CONTROLLER',
      ]),
    ]),
  }],
  ['CUTOVER_EXECUTE', {
    actionKey: 'CUTOVER_EXECUTE',
    name: 'cutover_execute_elektra_pipeline',
    description: 'Execute Elektra PMS cutover migration pipeline (requires maker-checker)',
    mode: 'EXECUTE',
    departmentNo: 1,
    allowedRoleBitmask: createRoleBitmask([0, 1, 2, 3, 8]),
    requiresMakerChecker: true,
  }],
  ['OUTBOX_ADMIN', {
    actionKey: 'OUTBOX_ADMIN',
    name: 'outbox_admin_dispatch_and_replay',
    description: 'Administer statutory outbox dispatch and Dead Letter Queue replay',
    mode: 'EXECUTE',
    departmentNo: 1,
    allowedRoleBitmask: createRoleBitmask([
      0, 1, 2, 3, 8,
      ...roleIndicesForCodes([
        'D16_CFO_FINANCE_DIRECTOR',
        'D16_FINANCIAL_CONTROLLER',
      ]),
    ]),
  }],
  ['HK_STATUS_SET', {
    actionKey: 'HK_STATUS_SET',
    name: 'hk_set_room_cleaning_status',
    description: 'Update room cleaning status (Clean / Inspected / DND)',
    mode: 'EXECUTE',
    departmentNo: 7,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([7])),
  }],
  ['SPA_BOOKING_CREATE', {
    actionKey: 'SPA_BOOKING_CREATE',
    name: 'spa_create_cabin_booking',
    description: 'Book thermal spa cabin or family bath suite',
    mode: 'EXECUTE',
    departmentNo: 11,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([11])),
    maxSingleActorImpactTry: 15000,
  }],
  ['FNB_ORDER_BILL', {
    actionKey: 'FNB_ORDER_BILL',
    name: 'fnb_close_restaurant_check',
    description: 'Close and print F&B restaurant check & YN OKC receipt',
    mode: 'EXECUTE',
    departmentNo: 9,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([9])),
    maxSingleActorImpactTry: 20000,
  }],
  ['WMS_PO_RECEIVE', {
    actionKey: 'WMS_PO_RECEIVE',
    name: 'wms_receive_dock_goods',
    description: 'Confirm warehouse goods delivery receipt & lot assignment',
    mode: 'EXECUTE',
    departmentNo: 14,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([14])),
    maxSingleActorImpactTry: 50000,
  }],
  ['TS_CONTRACT_EXECUTE', {
    actionKey: 'TS_CONTRACT_EXECUTE',
    name: 'ts_execute_timeshare_contract',
    description: 'Finalize deeded timeshare contract and senet schedule',
    mode: 'EXECUTE',
    departmentNo: 15,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([15])),
    maxSingleActorImpactTry: 100000,
    requiresMakerChecker: true,
  }],
  ['ENG_WO_CLOSE', {
    actionKey: 'ENG_WO_CLOSE',
    name: 'eng_close_work_order',
    description: 'Mark technical work order resolved and verified',
    mode: 'EXECUTE',
    departmentNo: 8,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([8])),
    maxSingleActorImpactTry: 10000,
  }],
  ['FIN_REBATE_POST', {
    actionKey: 'FIN_REBATE_POST',
    name: 'fin_post_rebate_or_discount',
    description: 'Post commercial rebate or billing discount adjustment',
    mode: 'EXECUTE',
    departmentNo: 16,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([1, 16])),
    maxSingleActorImpactTry: 15000,
    requiresMakerChecker: true,
  }],
  ['SEC_GATE_OVERRIDE', {
    actionKey: 'SEC_GATE_OVERRIDE',
    name: 'sec_override_gate_barrier',
    description: 'Security turnstile / barrier manual override',
    mode: 'EXECUTE',
    departmentNo: 19,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([1, 19])),
    maxSingleActorImpactTry: 5000,
  }],
  ['EXEC_TOGGLE_MUTATE', {
    actionKey: 'EXEC_TOGGLE_MUTATE',
    name: 'exec_mutate_runtime_policy_toggle',
    description: 'Mutate runtime administrative policy toggle',
    mode: 'EXECUTE',
    departmentNo: 1,
    allowedRoleBitmask: createRoleBitmask([0, 1, 2, 8]),
    requiresMakerChecker: true,
  }],
  ['IAM_STAFF_ADMIN', {
    actionKey: 'IAM_STAFF_ADMIN',
    name: 'iam_administer_staff_accounts',
    description: 'Create staff accounts, change staff roles, reset PINs, or toggle active status (D01 Admin/GM + Maker-Checker)',
    mode: 'EXECUTE',
    departmentNo: 1,
    allowedRoleBitmask: createRoleBitmask([2, 8]),
    requiresMakerChecker: true,
  }],
  ['INTEGRATION_CREDENTIAL_ADMIN', {
    actionKey: 'INTEGRATION_CREDENTIAL_ADMIN',
    name: 'integration_administer_credentials',
    description: 'Upsert encrypted external integration credentials and outbound endpoints (D01 Admin/GM + Maker-Checker)',
    mode: 'EXECUTE',
    departmentNo: 1,
    allowedRoleBitmask: createRoleBitmask([2, 8]),
    requiresMakerChecker: true,
  }],
  ['RMS_CANCELLATION_POLICY_UPSERT', {
    actionKey: 'RMS_CANCELLATION_POLICY_UPSERT',
    name: 'rms_upsert_cancellation_policy',
    description: 'Upsert RMS rate-plan cancellation policy tier in canonical PostgreSQL',
    mode: 'EXECUTE',
    departmentNo: 2,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([1, 2, 3])),
  }],
  ['HK_LOAN_ITEM_CUSTODY_LOG', {
    actionKey: 'HK_LOAN_ITEM_CUSTODY_LOG',
    name: 'hk_log_loan_item_custody',
    description: 'Log guest loan-item custody issue or return in housekeeping',
    mode: 'EXECUTE',
    departmentNo: 7,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([1, 5, 6, 7])),
  }],
  ['CMMS_LEGIONELLA_LOG_RECORD', {
    actionKey: 'CMMS_LEGIONELLA_LOG_RECORD',
    name: 'cmms_record_legionella_log',
    description: 'Record Ministry of Health thermal loop Legionella temperature & energy log',
    mode: 'EXECUTE',
    departmentNo: 8,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([1, 7, 8, 11])),
  }],
  ['SEC_SAFE_DEPOSIT_BOX_ASSIGN', {
    actionKey: 'SEC_SAFE_DEPOSIT_BOX_ASSIGN',
    name: 'sec_assign_safe_deposit_box',
    description: 'Assign dual-custody hotel safe deposit box to active guest stay',
    mode: 'EXECUTE',
    departmentNo: 19,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([1, 5, 19])),
  }],
  ['CLINIC_DOMAIN_READ', {
    actionKey: 'CLINIC_DOMAIN_READ',
    name: 'clinic_domain_read',
    description: 'Read clinical medical spa, infirmary, and FTR health intake tables',
    mode: 'READ_ONLY',
    departmentNo: 12,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([11, 12])),
  }],
  ['RMS_DOMAIN_READ', {
    actionKey: 'RMS_DOMAIN_READ',
    name: 'rms_domain_read',
    description: 'Read revenue, rate plan, allotment, and commercial policy tables',
    mode: 'READ_ONLY',
    departmentNo: 2,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([2, 3, 4, 5, 16])),
  }],
  ['RMS_DOMAIN_WRITE', {
    actionKey: 'RMS_DOMAIN_WRITE',
    name: 'rms_domain_write',
    description: 'Mutate commercial allotments, B2B packages, groups, and BEO configs',
    mode: 'EXECUTE',
    departmentNo: 2,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([2, 3, 4])),
  }],
  ['CRM_DOMAIN_READ', {
    actionKey: 'CRM_DOMAIN_READ',
    name: 'crm_domain_read',
    description: 'Read guest CRM, CDP segments, loyalty tiers, concierge, and message templates',
    mode: 'READ_ONLY',
    departmentNo: 6,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([3, 4, 5, 6])),
  }],
  ['CRM_DOMAIN_WRITE', {
    actionKey: 'CRM_DOMAIN_WRITE',
    name: 'crm_domain_write',
    description: 'Mutate CRM segments, loyalty tiers, promos, and guest concierge requests',
    mode: 'EXECUTE',
    departmentNo: 6,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([3, 4, 5, 6])),
  }],
  ['HK_DOMAIN_WRITE', {
    actionKey: 'HK_DOMAIN_WRITE',
    name: 'hk_domain_write',
    description: 'Mutate housekeeping custody, laundry batches, and pool water quality logs',
    mode: 'EXECUTE',
    departmentNo: 7,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([6, 7])),
  }],
  ['ENG_DOMAIN_READ', {
    actionKey: 'ENG_DOMAIN_READ',
    name: 'eng_domain_read',
    description: 'Read engineering, CMMS, equipment maintenance, and statutory inspection tables',
    mode: 'READ_ONLY',
    departmentNo: 8,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([7, 8, 11])),
  }],
  ['ENG_DOMAIN_WRITE', {
    actionKey: 'ENG_DOMAIN_WRITE',
    name: 'eng_domain_write',
    description: 'Mutate engineering, CMMS certificates, and equipment maintenance tables',
    mode: 'EXECUTE',
    departmentNo: 8,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([8, 11])),
  }],
  ['FNB_DOMAIN_READ', {
    actionKey: 'FNB_DOMAIN_READ',
    name: 'fnb_domain_read',
    description: 'Read F&B dining tables, PLU items, recipes, buffet, and POS configs',
    mode: 'READ_ONLY',
    departmentNo: 9,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([9, 10, 14, 16])),
  }],
  ['FNB_DOMAIN_WRITE', {
    actionKey: 'FNB_DOMAIN_WRITE',
    name: 'fnb_domain_write',
    description: 'Mutate F&B tables, menu items, recipes, and restaurant table bookings',
    mode: 'EXECUTE',
    departmentNo: 9,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([9, 10])),
  }],
  ['SPA_DOMAIN_WRITE', {
    actionKey: 'SPA_DOMAIN_WRITE',
    name: 'spa_domain_write',
    description: 'Mutate non-clinical spa resources, menus, schedules, and recreation bookings',
    mode: 'EXECUTE',
    departmentNo: 11,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([11, 13])),
  }],
  ['HR_DOMAIN_READ', {
    actionKey: 'HR_DOMAIN_READ',
    name: 'hr_domain_read',
    description: 'Read HR employee operational cards, leave, shifts, payroll, and Lojman records',
    mode: 'READ_ONLY',
    departmentNo: 17,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([16, 17])),
  }],
  ['HR_DOMAIN_WRITE', {
    actionKey: 'HR_DOMAIN_WRITE',
    name: 'hr_domain_write',
    description: 'Mutate HR operational tables via domain console',
    mode: 'EXECUTE',
    departmentNo: 17,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([17])),
  }],
  ['SEC_DOMAIN_READ', {
    actionKey: 'SEC_DOMAIN_READ',
    name: 'sec_domain_read',
    description: 'Read security patrol logs, main gate access logs, valet custody, and credentials',
    mode: 'READ_ONLY',
    departmentNo: 19,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([5, 19])),
  }],
  ['SEC_DOMAIN_WRITE', {
    actionKey: 'SEC_DOMAIN_WRITE',
    name: 'sec_domain_write',
    description: 'Mutate security patrol logs, valet custody, and credential media passes',
    mode: 'EXECUTE',
    departmentNo: 19,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([5, 19])),
  }],
  ['TS_DOMAIN_WRITE', {
    actionKey: 'TS_DOMAIN_WRITE',
    name: 'ts_domain_write',
    description: 'Mutate timeshare calendar, OPC lead tours, HOA budgets, and proxy votes',
    mode: 'EXECUTE',
    departmentNo: 15,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([15, 16])),
  }],
  ['FIN_DOMAIN_WRITE', {
    actionKey: 'FIN_DOMAIN_WRITE',
    name: 'fin_domain_write',
    description: 'Mutate finance master data, budgets, FX rates, settlements, and terminals',
    mode: 'EXECUTE',
    departmentNo: 16,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([16])),
  }],
  ['IT_CONFIG_READ', {
    actionKey: 'IT_CONFIG_READ',
    name: 'it_config_read',
    description: 'Read integration configs, IPTV, kiosks, WBE, and admin policy toggles',
    mode: 'READ_ONLY',
    departmentNo: 20,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([1, 20])),
  }],
  ['IT_CONFIG_WRITE', {
    actionKey: 'IT_CONFIG_WRITE',
    name: 'it_config_write',
    description: 'Mutate integration channels, IPTV content, kiosks, WBE, and reason codes',
    mode: 'EXECUTE',
    departmentNo: 20,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([1, 20])),
  }],

  // === Unified Inter-Departmental Service Ticket & Communications Actions ===
  ['SERVICE_TICKET_READ', {
    actionKey: 'SERVICE_TICKET_READ',
    name: 'service_ticket_read',
    description: 'Read RBAC & RLS-scoped inter-departmental service tickets and events',
    mode: 'READ_ONLY',
    departmentNo: 1,
    allowedRoleBitmask: createRoleBitmask(Array.from({ length: 157 }, (_, i) => i)),
  }],
  ['SERVICE_TICKET_CREATE', {
    actionKey: 'SERVICE_TICKET_CREATE',
    name: 'service_ticket_create',
    description: 'Create and route an inter-departmental service ticket with selectable visibility scope',
    mode: 'EXECUTE',
    departmentNo: 1,
    allowedRoleBitmask: createRoleBitmask(Array.from({ length: 157 }, (_, i) => i)),
  }],
  ['SERVICE_TICKET_COMMENT_INTERNAL', {
    actionKey: 'SERVICE_TICKET_COMMENT_INTERNAL',
    name: 'service_ticket_comment_internal',
    description: 'Post internal staff communication comment to a visible service ticket thread',
    mode: 'EXECUTE',
    departmentNo: 1,
    allowedRoleBitmask: createRoleBitmask(Array.from({ length: 157 }, (_, i) => i)),
  }],
  ['SERVICE_TICKET_REPLY_GUEST', {
    actionKey: 'SERVICE_TICKET_REPLY_GUEST',
    name: 'service_ticket_reply_guest',
    description: 'Post guest-visible response on a guest-facing service ticket',
    mode: 'EXECUTE',
    departmentNo: 6,
    allowedRoleBitmask: createRoleBitmask(rolesForDepts([1, 3, 5, 6, 9, 11, 12, 15, 16, 20])),
  }],
  ['SERVICE_TICKET_CLAIM_AND_WORK', {
    actionKey: 'SERVICE_TICKET_CLAIM_AND_WORK',
    name: 'service_ticket_claim_and_work',
    description: 'Acknowledge, claim, start work on, or pause a department service ticket',
    mode: 'EXECUTE',
    departmentNo: 1,
    allowedRoleBitmask: createRoleBitmask(Array.from({ length: 157 }, (_, i) => i)),
  }],
  ['SERVICE_TICKET_TRANSFER_DEPT', {
    actionKey: 'SERVICE_TICKET_TRANSFER_DEPT',
    name: 'service_ticket_transfer_dept',
    description: 'Forward/transfer a service ticket to another operational department with mandatory reason',
    mode: 'EXECUTE',
    departmentNo: 1,
    allowedRoleBitmask: createRoleBitmask(Array.from({ length: 157 }, (_, i) => i)),
  }],
  ['SERVICE_TICKET_RESOLVE', {
    actionKey: 'SERVICE_TICKET_RESOLVE',
    name: 'service_ticket_resolve',
    description: 'Resolve a service ticket with resolution summary and recovery metrics',
    mode: 'EXECUTE',
    departmentNo: 1,
    allowedRoleBitmask: createRoleBitmask(Array.from({ length: 157 }, (_, i) => i)),
  }],
  ['SERVICE_TICKET_VERIFY_CLOSE', {
    actionKey: 'SERVICE_TICKET_VERIFY_CLOSE',
    name: 'service_ticket_verify_close',
    description: 'Verify and formally close a resolved service ticket',
    mode: 'EXECUTE',
    departmentNo: 1,
    allowedRoleBitmask: createRoleBitmask(Array.from({ length: 157 }, (_, i) => i)),
  }],
  ['SERVICE_TICKET_REOPEN', {
    actionKey: 'SERVICE_TICKET_REOPEN',
    name: 'service_ticket_reopen',
    description: 'Reopen a resolved or closed service ticket and start a tighter SLA cycle',
    mode: 'EXECUTE',
    departmentNo: 1,
    allowedRoleBitmask: createRoleBitmask(Array.from({ length: 157 }, (_, i) => i)),
  }],
  ['SERVICE_TICKET_DOWNGRADE_VISIBILITY', {
    actionKey: 'SERVICE_TICKET_DOWNGRADE_VISIBILITY',
    name: 'service_ticket_downgrade_visibility',
    description: 'Broaden visibility scope of a restricted ticket (Dept Lead+ / Exec only)',
    mode: 'EXECUTE',
    departmentNo: 1,
    allowedRoleBitmask: createRoleBitmask(Array.from({ length: 157 }, (_, i) => i)),
  }],
  ['SERVICE_TICKET_KPI_READ', {
    actionKey: 'SERVICE_TICKET_KPI_READ',
    name: 'service_ticket_kpi_read',
    description: 'Read operational ticket response-time (FRT/MTTR/SLA/Bounce) KPIs',
    mode: 'READ_ONLY',
    departmentNo: 1,
    allowedRoleBitmask: createRoleBitmask(Array.from({ length: 157 }, (_, i) => i)),
  }],
]);

const EXECUTIVE_GLOBAL_ROLE_INDICES = new Set([0, 1, 2, 3, 4, 5, 8]);
const DUTY_MANAGER_ROLE_INDICES = new Set([6, 9, 32, 33]);
const DEPT_LEAD_ROLE_INDICES = new Set([
  7, 11, 13, 15, 16, 17, 21, 28, 31, 34, 40, 42, 45, 49, 50, 51, 56,
  59, 60, 61, 66, 69, 70, 71, 72, 74, 80, 81, 82, 90, 91, 92, 93, 100,
  105, 106, 111, 114, 116, 120, 121, 129, 130, 131, 137, 145, 146, 151, 152, 155,
]);

/**
 * Deterministic privilege tier resolver over all 157 ROLE_CATALOGUE roles + legacy short aliases:
 * 40 = EXECUTIVE_GLOBAL, 30 = DUTY_MANAGER/QUALITY, 20 = DEPT_LEAD, 10 = DEPT_STAFF.
 */
export function resolveRolePrivilegeTier(roleCode: string): TicketPrivilegeTier {
  const norm = (roleCode || '').trim().toUpperCase();
  if (
    norm === 'SUPER_ADMIN' ||
    norm === 'GENERAL_MANAGER' ||
    norm === 'GM' ||
    norm === 'EAM' ||
    norm === 'SYSTEM_ADMIN'
  ) {
    return 40;
  }
  if (norm === 'DUTY_MANAGER' || norm === 'NIGHT_MANAGER' || norm === 'QUALITY_MANAGER') {
    return 30;
  }
  if (
    norm.endsWith('_DIRECTOR') ||
    norm.endsWith('_MANAGER') ||
    norm.endsWith('_SUPERVISOR') ||
    norm.endsWith('_LEAD') ||
    norm.endsWith('_HEAD') ||
    norm === 'EXECUTIVE_CHEF' ||
    norm === 'CHIEF_ENGINEER' ||
    norm === 'EXECUTIVE_HOUSEKEEPER'
  ) {
    const foundLead = getRoleByCode(norm);
    if (foundLead) {
      if (EXECUTIVE_GLOBAL_ROLE_INDICES.has(foundLead.roleIndex)) return 40;
      if (DUTY_MANAGER_ROLE_INDICES.has(foundLead.roleIndex)) return 30;
    }
    return 20;
  }
  const found = getRoleByCode(norm);
  if (found) {
    if (EXECUTIVE_GLOBAL_ROLE_INDICES.has(found.roleIndex)) return 40;
    if (DUTY_MANAGER_ROLE_INDICES.has(found.roleIndex)) return 30;
    if (DEPT_LEAD_ROLE_INDICES.has(found.roleIndex)) return 20;
  }
  return 10;
}

export function isDepartmentLeadRole(roleCode: string): boolean {
  return resolveRolePrivilegeTier(roleCode) >= 20;
}

// Ensure all PROPOSAL actions carry isProposalAction: true
for (const def of ACTION_REGISTRY.values()) {
  if (def.mode === 'PROPOSAL') {
    def.isProposalAction = true;
  }
}

/**
 * Resolves or builds a 192-bit role bitmask for an actor.
 */
export function resolveActorBitmask(actor: ActorContext): RoleBitmask192 {
  if (actor.roleBitmask) return actor.roleBitmask;
  if (actor.roleIndex !== undefined) {
    return createRoleBitmask([actor.roleIndex]);
  }
  const found = getRoleByCode(actor.roleCode);
  if (found) {
    return createRoleBitmask([found.roleIndex]);
  }
  return [0n, 0n, 0n];
}

/**
 * 3 x 64-bit BigInt (192-bit) ABAC bitmask evaluator can(actor, actionKey, context)
 * Enforces:
 * 1. Active employment & SGK İşe Giriş pre-shift gate (actor.sgkVerified === true)
 * 2. Sworn CPA (YMM) read-only time-window expiry (actor.auditorAccessUntil check)
 * 3. Multi-VKN (actor.allowedVknIds), Building Block (actor.allowedBlockIds), and Outlet (actor.allowedOutletIds) scope intersection
 * 4. Two-Tier Policy Toggle (Engine 7) & Maker-Checker (EXEC-03) threshold evaluation
 */
export function can(
  actor: ActorContext,
  actionKey: string,
  context?: PolicyEvaluationContext,
): CanResult {
  // Gate 1: Active employment & SGK İşe Giriş Pre-Shift Gate
  if (!actor.isActive || !actor.sgkVerified) {
    return {
      allowed: false,
      reason: 'DENIED_SGK_NOT_VERIFIED',
    };
  }

  // Gate 2: Action Registration Check (Default-Deny)
  const action = ACTION_REGISTRY.get(actionKey);
  if (!action) {
    return {
      allowed: false,
      reason: 'DENIED_UNREGISTERED_ACTION',
    };
  }

  // Gate 3: Sworn CPA (YMM) External Auditor Read-Only & Time-Window Expiry Check
  if (actor.isReadonlyYmmAuditor) {
    if (action.mode !== 'READ_ONLY') {
      return {
        allowed: false,
        reason: 'DENIED_YMM_READ_ONLY_VIOLATION',
      };
    }

    if (!actor.auditorAccessUntil) {
      return {
        allowed: false,
        reason: 'DENIED_YMM_TIME_WINDOW_EXPIRED',
      };
    }

    const expiryTime =
      actor.auditorAccessUntil instanceof Date
        ? actor.auditorAccessUntil.getTime()
        : new Date(actor.auditorAccessUntil).getTime();

    if (expiryTime <= Date.now()) {
      return {
        allowed: false,
        reason: 'DENIED_YMM_TIME_WINDOW_EXPIRED',
      };
    }
  }

  // Gate 4: 192-bit (3 x 64-bit BigInt) ABAC Bitmask Check
  const actorMask = resolveActorBitmask(actor);
  const isPermitted = hasBitmaskIntersection(actorMask, action.allowedRoleBitmask);
  if (!isPermitted) {
    return {
      allowed: false,
      reason: 'DENIED_ROLE_NOT_PERMITTED',
    };
  }

  // Gate 5: Multi-VKN Scope Intersection
  if (context?.vknId) {
    if (
      !Array.isArray(actor.allowedVknIds) ||
      (!actor.allowedVknIds.includes(context.vknId) && !actor.allowedVknIds.includes('*'))
    ) {
      return {
        allowed: false,
        reason: 'DENIED_VKN_SCOPE_MISMATCH',
      };
    }
  }

  // Gate 6: Building Block Scope Intersection
  if (context?.blockId && Array.isArray(actor.allowedBlockIds)) {
    if (
      !actor.allowedBlockIds.includes(context.blockId) &&
      !actor.allowedBlockIds.includes('*')
    ) {
      return {
        allowed: false,
        reason: 'DENIED_BLOCK_SCOPE_MISMATCH',
      };
    }
  }

  // Gate 7: Outlet Scope Intersection
  if (context?.outletId && Array.isArray(actor.allowedOutletIds)) {
    if (
      !actor.allowedOutletIds.includes(context.outletId) &&
      !actor.allowedOutletIds.includes('*')
    ) {
      return {
        allowed: false,
        reason: 'DENIED_OUTLET_SCOPE_MISMATCH',
      };
    }
  }

  // Gate 8: Two-Tier Policy Toggle (Engine 7) Check
  if (context?.policyToggles) {
    const toggle = context.policyToggles[actionKey];
    if (toggle === 'DISABLED' || toggle === false) {
      return {
        allowed: false,
        reason: 'DENIED_POLICY_TOGGLE_DISABLED',
      };
    }
  }

  // Gate 9: Indirect Prompt Injection Taint Gate (Blocks proposals if tainted by untrusted free text)
  const isTainted = context?.isTaintedByUntrustedFreeText || context?.taintedByUntrustedFreeText;
  if ((action.mode === 'PROPOSAL' || action.isProposalAction) && isTainted) {
    return {
      allowed: false,
      reason: 'DENIED_PROMPT_INJECTION_TAINT',
    };
  }

  // Gate 10: Maker-Checker (EXEC-03) Threshold Evaluation
  // Only honor non-serializable SERVER_VERIFIED_CHECKER_SYMBOL set server-side after checker authentication.
  const verifiedGrant = context?.[SERVER_VERIFIED_CHECKER_SYMBOL];
  const checkerIdFromGrant =
    typeof verifiedGrant === 'object' && verifiedGrant !== null
      ? verifiedGrant.checkerActorId.trim()
      : '';
  const makerIdFromGrant =
    typeof verifiedGrant === 'object' && verifiedGrant !== null
      ? verifiedGrant.makerActorId.trim()
      : '';
  if (checkerIdFromGrant && (!makerIdFromGrant || checkerIdFromGrant === makerIdFromGrant)) {
    return {
      allowed: false,
      reason: 'SELF_APPROVAL_FORBIDDEN',
    };
  }
  const hasDistinctCheckerApproval =
    Boolean(checkerIdFromGrant && makerIdFromGrant) &&
    checkerIdFromGrant !== makerIdFromGrant &&
    (actor.id === makerIdFromGrant || actor.id === checkerIdFromGrant);
  if (!hasDistinctCheckerApproval) {
    if (context?.financialImpactTry != null) {
      const actorLimit = actor.singleActorLimitTry ?? action.maxSingleActorImpactTry ?? 50000;
      if (context.financialImpactTry > actorLimit || action.requiresMakerChecker) {
        return {
          allowed: false,
          reason: 'REQUIRES_MAKER_CHECKER',
          requiresMakerChecker: true,
        };
      }
    } else if (action.requiresMakerChecker) {
      return {
        allowed: false,
        reason: 'REQUIRES_MAKER_CHECKER',
        requiresMakerChecker: true,
      };
    }
  }

  return {
    allowed: true,
    reason: 'ALLOWED',
  };
}
