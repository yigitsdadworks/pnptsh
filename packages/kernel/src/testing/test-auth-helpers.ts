/**
 * @panoptesh/kernel/testing — Shared Cryptographic Test Auth Helpers
 *
 * Strictly for automated test suites and ephemeral test cluster fixtures.
 * Never import in production application or gateway runtime modules.
 */

import { createHmac } from 'node:crypto';
import { type ActorContext, getRoleByCode } from '../policy/action-registry.js';
import {
  type SgkEmploymentStatus,
  type StaffDirectoryMember,
  type SignedSessionTokenPayload,
  clearRegisteredStaffDirectory,
  mintSignedActorContextHeaders,
  mintSignedSessionToken,
  registerStaffDirectoryMember,
  resolveTenantUuidFromIdentifier,
  signBridgeEventPayload,
} from '../policy/staff-auth-verifier.js';

export const TEST_DEFAULT_TENANT_ID = 'panoptes-vitest-tenant-01';
export const TEST_DEFAULT_TENANT_UUID = resolveTenantUuidFromIdentifier(TEST_DEFAULT_TENANT_ID);

export const TEST_SESSION_HMAC_SECRET =
  'panoptesh-vitest-session-hmac-secret-2026-high-entropy-9f4a';
export const TEST_BRIDGE_HMAC_SECRET =
  'panoptesh-vitest-bridge-hmac-secret-2026-high-entropy-7c2b';
export const TEST_PCI_SERVICE_TOKEN = 'panoptesh-vitest-pci-service-token-2026-9a3d';
export const TEST_HARDWARE_SERVICE_TOKEN = 'panoptesh-vitest-hw-service-token-2026-4e1c';
export const TEST_PCI_VAULT_KEK = 'panoptesh-vitest-pci-vault-aes256-kek-material-32b';
export const TEST_KALE_ENCODER_AES_HEX = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
export const TEST_ESCROW_HMAC_SECRET = 'panoptesh-vitest-escrow-hmac-secret-2026-6f8a';

export interface TestStaffSeedProfile {
  readonly actorId: string;
  readonly displayName: string;
  readonly roleCode: string;
  readonly allowedVknIds: readonly string[];
  readonly allowedOutletIds: readonly string[];
  readonly sgkEmploymentStatus: SgkEmploymentStatus;
  readonly pinSalt: string;
  readonly pinCode: string;
  readonly mifareBadgeUidHex: string;
  readonly maxApprovalLimitTry: string;
}

export const TEST_STAFF_PINS: Readonly<Record<string, string>> = {
  'ACTOR-GM-PORTAL-01': '847291',
  'ACTOR-FO-CASHIER-01': '519304',
  'ACTOR-NIGHT-AUDITOR-01': '2026',
  'ACTOR-FIN-CONTROLLER-01': '4829',
  'ACTOR-SPA-DIRECTOR-01': '628147',
  'ACTOR-POS-CAPTAIN-01': '736491',
  'ACTOR-HK-SUPERVISOR-01': '9384',
  'ACTOR-TS-DIRECTOR-01': '394812',
  'ACTOR-TERMINATED-STAFF-99': '648219',
  'ACTOR-SUSPENDED-STAFF-98': '529174',
  'ACTOR-FD-01': '714928',
  'ACTOR-FIN-01': '826415',
  'ACTOR-HK-01': '915382',
  'ACTOR-WAIT-104': '4829',
  'ACTOR-AUDITOR-99': '4829',
  'ACTOR-OPERATOR-8899': '4321',
  'ACTOR-CLIENT-A-FINANCE': '4829',
  'ACTOR-CLIENT-B-HK': '9384',
  'ACTOR-SWAPPED-01': '638291',
  'ACTOR-NA-01': '2026',
  'ACTOR-POS-01': '749183',
  'ACTOR-MED-01': '851924',
  'ACTOR-TS-01': '962835',
};

export const TEST_CANONICAL_STAFF_DIRECTORY: readonly TestStaffSeedProfile[] = [
  {
    actorId: 'ACTOR-GM-PORTAL-01',
    displayName: 'Genel Müdür — Kemalettin Narven',
    roleCode: 'GENERAL_MANAGER',
    allowedVknIds: ['9990001111', '9990002222', '9990003333', '9990004444', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-SPA-01', 'OUTLET-BAR-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_gm_01',
    pinCode: TEST_STAFF_PINS['ACTOR-GM-PORTAL-01']!,
    mifareBadgeUidHex: 'BADGE-GM-01',
    maxApprovalLimitTry: '1000000.00',
  },
  {
    actorId: 'ACTOR-FO-CASHIER-01',
    displayName: 'Ön Büro Kasiyeri — Selin Demir',
    roleCode: 'FRONT_DESK_CASHIER',
    allowedVknIds: ['9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-FO-DESK-01', 'OUTLET-MAIN-REST'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_fo_cashier_01',
    pinCode: TEST_STAFF_PINS['ACTOR-FO-CASHIER-01']!,
    mifareBadgeUidHex: '04A1B2C3D4E502',
    maxApprovalLimitTry: '50000.00',
  },
  {
    actorId: 'ACTOR-NIGHT-AUDITOR-01',
    displayName: 'Gece Denetçisi — Emre Yılmaz',
    roleCode: 'NIGHT_AUDITOR',
    allowedVknIds: ['9990001111', '9990002222', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-FO-DESK-01', 'OUTLET-MAIN-REST'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_night_auditor_01',
    pinCode: TEST_STAFF_PINS['ACTOR-NIGHT-AUDITOR-01']!,
    mifareBadgeUidHex: '04A1B2C3D4E503',
    maxApprovalLimitTry: '250000.00',
  },
  {
    actorId: 'ACTOR-FIN-CONTROLLER-01',
    displayName: 'Mali İşler Kontrolörü — Murat Kaya',
    roleCode: 'FINANCIAL_CONTROLLER',
    allowedVknIds: ['9990001111', '9990002222', '9990003333', '9990004444', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-SPA-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_fin_ctrl_01',
    pinCode: TEST_STAFF_PINS['ACTOR-FIN-CONTROLLER-01']!,
    mifareBadgeUidHex: '04A1B2C3D4E504',
    maxApprovalLimitTry: '500000.00',
  },
  {
    actorId: 'ACTOR-SPA-DIRECTOR-01',
    displayName: 'Termal & Spa Direktörü — Derya Aksoy',
    roleCode: 'SPA_WELLNESS_DIRECTOR',
    allowedVknIds: ['9990002222', '9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-SPA-01', 'OUTLET-FTR-CLINIC-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_spa_dir_01',
    pinCode: TEST_STAFF_PINS['ACTOR-SPA-DIRECTOR-01']!,
    mifareBadgeUidHex: '04A1B2C3D4E505',
    maxApprovalLimitTry: '100000.00',
  },
  {
    actorId: 'ACTOR-POS-CAPTAIN-01',
    displayName: 'F&B Restoran Kaptanı — Burak Şahin',
    roleCode: 'FB_OUTLET_CAPTAIN',
    allowedVknIds: ['9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-BAR-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_pos_capt_01',
    pinCode: TEST_STAFF_PINS['ACTOR-POS-CAPTAIN-01']!,
    mifareBadgeUidHex: '04A1B2C3D4E506',
    maxApprovalLimitTry: '25000.00',
  },
  {
    actorId: 'ACTOR-HK-SUPERVISOR-01',
    displayName: 'Kat Hizmetleri Şefi — Fatma Çelik',
    roleCode: 'HK_FLOOR_SUPERVISOR',
    allowedVknIds: ['9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-HK-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_hk_sup_01',
    pinCode: TEST_STAFF_PINS['ACTOR-HK-SUPERVISOR-01']!,
    mifareBadgeUidHex: '04A1B2C3D4E507',
    maxApprovalLimitTry: '15000.00',
  },
  {
    actorId: 'ACTOR-TS-DIRECTOR-01',
    displayName: 'Devremülk Sözleşme Direktörü — Hakan Arslan',
    roleCode: 'TIMESHARE_SALES_DIRECTOR',
    allowedVknIds: ['9990003333', '9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-TS-SALES-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_ts_dir_01',
    pinCode: TEST_STAFF_PINS['ACTOR-TS-DIRECTOR-01']!,
    mifareBadgeUidHex: '04A1B2C3D4E508',
    maxApprovalLimitTry: '350000.00',
  },
  {
    actorId: 'ACTOR-TERMINATED-STAFF-99',
    displayName: 'İşten Ayrılmış Personel — Eski Kayıt',
    roleCode: 'FRONT_DESK_AGENT',
    allowedVknIds: ['9990001111'],
    allowedOutletIds: [],
    sgkEmploymentStatus: 'TERMINATED',
    pinSalt: 'salt_nrv_terminated_99',
    pinCode: TEST_STAFF_PINS['ACTOR-TERMINATED-STAFF-99']!,
    mifareBadgeUidHex: '04DEAD00000099',
    maxApprovalLimitTry: '0.00',
  },
  {
    actorId: 'ACTOR-SUSPENDED-STAFF-98',
    displayName: 'Askıya Alınmış Personel — İzinli/Disiplin',
    roleCode: 'FRONT_DESK_AGENT',
    allowedVknIds: ['9990001111'],
    allowedOutletIds: [],
    sgkEmploymentStatus: 'SUSPENDED',
    pinSalt: 'salt_nrv_suspended_98',
    pinCode: TEST_STAFF_PINS['ACTOR-SUSPENDED-STAFF-98']!,
    mifareBadgeUidHex: '04SUSP00000098',
    maxApprovalLimitTry: '0.00',
  },
  {
    actorId: 'ACTOR-FD-01',
    displayName: 'Ön Büro Resepsiyonisti — Elif Yıldız',
    roleCode: 'D05_FRONT_DESK_AGENT',
    allowedVknIds: ['9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-FO-DESK-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_fd_01',
    pinCode: TEST_STAFF_PINS['ACTOR-FD-01']!,
    mifareBadgeUidHex: 'BADGE-FD-01',
    maxApprovalLimitTry: '50000.00',
  },
  {
    actorId: 'ACTOR-FIN-01',
    displayName: 'Muhasebe Uzmanı — Kerem Aydın',
    roleCode: 'D16_ACCOUNTING_CLERK',
    allowedVknIds: ['9990001111', '9990002222', '9990003333', '9990004444', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-MAIN-REST'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_fin_01',
    pinCode: TEST_STAFF_PINS['ACTOR-FIN-01']!,
    mifareBadgeUidHex: 'BADGE-FIN-01',
    maxApprovalLimitTry: '150000.00',
  },
  {
    actorId: 'ACTOR-HK-01',
    displayName: 'Kat Hizmetleri Görevlisi — Ayşe Yılmaz',
    roleCode: 'D07_HOUSEKEEPING_ATTENDANT',
    allowedVknIds: ['9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-HK-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_hk_01',
    pinCode: TEST_STAFF_PINS['ACTOR-HK-01']!,
    mifareBadgeUidHex: 'BADGE-HK-01',
    maxApprovalLimitTry: '5000.00',
  },
  {
    actorId: 'ACTOR-WAIT-104',
    displayName: 'POS Garson — Caner Özkan',
    roleCode: 'D09_POS_WAITER',
    allowedVknIds: ['9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-BAR-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_wait_104',
    pinCode: TEST_STAFF_PINS['ACTOR-WAIT-104']!,
    mifareBadgeUidHex: 'BADGE-WAIT-104',
    maxApprovalLimitTry: '10000.00',
  },
  {
    actorId: 'ACTOR-AUDITOR-99',
    displayName: 'Mali Kontrolör — Sinan Koç',
    roleCode: 'D16_FINANCE_CONTROLLER',
    allowedVknIds: ['9990001111', '9990002222', '9990003333', '9990004444', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-FO-DESK-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_auditor_99',
    pinCode: TEST_STAFF_PINS['ACTOR-AUDITOR-99']!,
    mifareBadgeUidHex: 'BADGE-AUDITOR-99',
    maxApprovalLimitTry: '500000.00',
  },
  {
    actorId: 'ACTOR-OPERATOR-8899',
    displayName: 'Ön Büro Süpervizörü — Zeynep Kaya',
    roleCode: 'D04_FRONT_DESK_SUPERVISOR',
    allowedVknIds: ['9990001111', '9990002222', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-FO-DESK-01', 'OUTLET-MAIN-REST'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_op_8899',
    pinCode: TEST_STAFF_PINS['ACTOR-OPERATOR-8899']!,
    mifareBadgeUidHex: 'BADGE-NFC-8899',
    maxApprovalLimitTry: '100000.00',
  },
  {
    actorId: 'ACTOR-CLIENT-A-FINANCE',
    displayName: 'CFO Finans Direktörü — Hakan Yalçın',
    roleCode: 'CFO_FINANCE_DIRECTOR',
    allowedVknIds: ['9990001111', '9990002222', '9990003333', '9990004444', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-SPA-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_client_a_fin',
    pinCode: TEST_STAFF_PINS['ACTOR-CLIENT-A-FINANCE']!,
    mifareBadgeUidHex: 'BADGE-CLIENT-A-FIN',
    maxApprovalLimitTry: '750000.00',
  },
  {
    actorId: 'ACTOR-CLIENT-B-HK',
    displayName: 'Kat Hizmetleri Görevlisi — Sevgi Kara',
    roleCode: 'HK_MAID',
    allowedVknIds: ['9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-HK-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_client_b_hk',
    pinCode: TEST_STAFF_PINS['ACTOR-CLIENT-B-HK']!,
    mifareBadgeUidHex: 'BADGE-CLIENT-B-HK',
    maxApprovalLimitTry: '5000.00',
  },
  {
    actorId: 'ACTOR-SWAPPED-01',
    displayName: 'Ön Büro Vardiya Operatörü — Mert Demir',
    roleCode: 'FRONT_DESK_AGENT',
    allowedVknIds: ['9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-FO-DESK-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_swapped_01',
    pinCode: TEST_STAFF_PINS['ACTOR-SWAPPED-01']!,
    mifareBadgeUidHex: 'BADGE-SWAPPED-01',
    maxApprovalLimitTry: '50000.00',
  },
  {
    actorId: 'ACTOR-NA-01',
    displayName: 'Gece Denetçisi (F12 Preset) — Emre Yılmaz',
    roleCode: 'NIGHT_AUDITOR',
    allowedVknIds: ['9990001111', '9990002222', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-FO-DESK-01', 'OUTLET-MAIN-REST'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_na_01',
    pinCode: TEST_STAFF_PINS['ACTOR-NA-01']!,
    mifareBadgeUidHex: 'BADGE-NA-01',
    maxApprovalLimitTry: '250000.00',
  },
  {
    actorId: 'ACTOR-POS-01',
    displayName: 'F&B Kasiyeri (F12 Preset) — Burak Şahin',
    roleCode: 'FNB_CASHIER',
    allowedVknIds: ['9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-BAR-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_pos_01',
    pinCode: TEST_STAFF_PINS['ACTOR-POS-01']!,
    mifareBadgeUidHex: 'BADGE-POS-01',
    maxApprovalLimitTry: '25000.00',
  },
  {
    actorId: 'ACTOR-MED-01',
    displayName: 'FTR Medikal Direktörü (F12 Preset) — Dr. Derya Aksoy',
    roleCode: 'MEDICAL_DIRECTOR',
    allowedVknIds: ['9990002222', '9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-SPA-01', 'OUTLET-FTR-CLINIC-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_med_01',
    pinCode: TEST_STAFF_PINS['ACTOR-MED-01']!,
    mifareBadgeUidHex: 'BADGE-MED-01',
    maxApprovalLimitTry: '100000.00',
  },
  {
    actorId: 'ACTOR-TS-01',
    displayName: 'Devremülk Yöneticisi (F12 Preset) — Hakan Arslan',
    roleCode: 'TIMESHARE_ADMIN',
    allowedVknIds: ['9990003333', '9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-TS-SALES-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_ts_01',
    pinCode: TEST_STAFF_PINS['ACTOR-TS-01']!,
    mifareBadgeUidHex: 'BADGE-TS-01',
    maxApprovalLimitTry: '350000.00',
  },
];

/**
 * Seeds the runtime staff directory with deterministic test fixtures.
 */
export function seedTestStaffDirectory(resetFirst: boolean = false): readonly StaffDirectoryMember[] {
  if (resetFirst) {
    clearRegisteredStaffDirectory();
  }
  return TEST_CANONICAL_STAFF_DIRECTORY.map((profile) =>
    registerStaffDirectoryMember({
      actorId: profile.actorId,
      displayName: profile.displayName,
      roleCode: profile.roleCode,
      allowedVknIds: profile.allowedVknIds,
      allowedOutletIds: profile.allowedOutletIds,
      sgkEmploymentStatus: profile.sgkEmploymentStatus,
      pinSalt: profile.pinSalt,
      plainPinCode: profile.pinCode,
      mifareBadgeUidHex: profile.mifareBadgeUidHex,
      maxApprovalLimitTry: profile.maxApprovalLimitTry,
    }),
  );
}

/**
 * Configures isolated test secrets across env vars and seeds the test staff directory.
 */
export function ensureTestAuthEnvironment(): {
  sessionHmacSecret: string;
  bridgeHmacSecret: string;
  pciServiceToken: string;
  hardwareServiceToken: string;
} {
  process.env['PANOPTESH_SESSION_HMAC_SECRET'] ??= TEST_SESSION_HMAC_SECRET;
  process.env['PANOPTESH_BRIDGE_HMAC_SECRET'] ??= TEST_BRIDGE_HMAC_SECRET;
  process.env['PANOPTESH_PCI_SERVICE_TOKEN'] ??= TEST_PCI_SERVICE_TOKEN;
  process.env['PANOPTESH_HARDWARE_SERVICE_TOKEN'] ??= TEST_HARDWARE_SERVICE_TOKEN;
  process.env['PANOPTES_PCI_VAULT_KEK'] ??= TEST_PCI_VAULT_KEK;
  process.env['PANOPTESH_KALE_ENCODER_AES_HEX'] ??= TEST_KALE_ENCODER_AES_HEX;
  process.env['PANOPTESH_ESCROW_HMAC_SECRET'] ??= TEST_ESCROW_HMAC_SECRET;
  seedTestStaffDirectory();
  return {
    sessionHmacSecret: process.env['PANOPTESH_SESSION_HMAC_SECRET'],
    bridgeHmacSecret: process.env['PANOPTESH_BRIDGE_HMAC_SECRET'],
    pciServiceToken: process.env['PANOPTESH_PCI_SERVICE_TOKEN'],
    hardwareServiceToken: process.env['PANOPTESH_HARDWARE_SERVICE_TOKEN'],
  };
}

/**
 * Returns a test General Manager ActorContext for test suites.
 */
export function getTestGmActor(overrides: Partial<ActorContext> = {}): ActorContext {
  const roleDef = getRoleByCode(overrides.roleCode ?? 'GENERAL_MANAGER');
  const resolvedTenantUuid =
    overrides.tenantUuid ??
    (overrides.tenantId ? resolveTenantUuidFromIdentifier(overrides.tenantId) : TEST_DEFAULT_TENANT_UUID);
  return {
    id: 'ACTOR-GM-PORTAL-01',
    tenantUuid: resolvedTenantUuid,
    ...(overrides.tenantId ? { tenantId: overrides.tenantId } : {}),
    roleCode: 'GENERAL_MANAGER',
    roleIndex: roleDef?.roleIndex ?? 2,
    roleBitmask: [0xffffffffffffffffn, 0xffffffffffffffffn, 0xffffffffffffffffn],
    isActive: true,
    sgkVerified: true,
    allowedVknIds: ['9990001111', '9990002222', '9990003333', '9990004444', 'VKN-HOTEL-01'],
    allowedBlockIds: ['BLOCK-A1', 'BLOCK-B2', 'BLOCK-C3'],
    allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-SPA-01', 'OUTLET-BAR-01'],
    singleActorLimitTry: 1000000,
    ...overrides,
  };
}

/**
 * Mints a signed `panoptesh_session=<token>` cookie string for tests.
 */
export function mintSignedTestStaffSession(
  overrides: Partial<SignedSessionTokenPayload> = {},
  secret?: string,
): string {
  const { sessionHmacSecret } = ensureTestAuthEnvironment();
  const effectiveSecret = secret ?? sessionHmacSecret;
  const now = Date.now();
  const resolvedTenantUuid =
    overrides.tenantUuid ??
    (overrides.tenantId ? resolveTenantUuidFromIdentifier(overrides.tenantId) : TEST_DEFAULT_TENANT_UUID);
  const payload: SignedSessionTokenPayload = {
    actorId: 'ACTOR-GM-PORTAL-01',
    tenantUuid: resolvedTenantUuid,
    ...(overrides.tenantId ? { tenantId: overrides.tenantId } : {}),
    roleCode: 'GENERAL_MANAGER',
    allowedVknIds: ['9990001111', '9990002222', '9990003333', '9990004444', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-SPA-01', 'OUTLET-BAR-01'],
    allowedBlockIds: ['BLOCK-A1', 'BLOCK-B2', 'BLOCK-C3'],
    sgkVerified: true,
    stationId: 'TEST-PORTAL-01',
    maxApprovalLimitTry: '1000000.00',
    issuedAtIso: new Date(now).toISOString(),
    expiresAtIso: new Date(now + 12 * 3600_000).toISOString(),
    authMethod: 'PBKDF2_SHA256_PIN_AND_BADGE',
    ...overrides,
  };
  return mintSignedSessionToken(payload, effectiveSecret);
}

/**
 * Produces signed gateway `x-actor-context` + `x-actor-signature` headers (with `exp`, `jti`, `tenantUuid`) for test requests.
 */
export function mintSignedTestGatewayHeaders(
  actor: ActorContext = getTestGmActor(),
  secret?: string,
): Record<string, string> {
  const { sessionHmacSecret } = ensureTestAuthEnvironment();
  const effectiveSecret = secret ?? sessionHmacSecret;
  return mintSignedActorContextHeaders(actor, effectiveSecret);
}

function buildTestSubjectToken(
  subjectType: 'guest' | 'owner',
  subjectId: string,
  secret: string,
): string {
  const payloadB64 = Buffer.from(
    JSON.stringify({ subjectType, subjectId }),
    'utf8',
  ).toString('base64url');
  const sigHex = createHmac('sha256', secret.trim()).update(payloadB64).digest('hex');
  return `${payloadB64}.${sigHex}`;
}

/**
 * Produces signed `x-guest-stay-token` header scoped to a reservation ID for SuperApp tests.
 */
export function mintSignedTestGuestHeaders(
  reservationId: string,
  secret?: string,
): Record<string, string> {
  const { sessionHmacSecret } = ensureTestAuthEnvironment();
  return {
    'x-guest-stay-token': buildTestSubjectToken('guest', reservationId, secret ?? sessionHmacSecret),
  };
}

/**
 * Produces signed `x-owner-deed-token` header scoped to an owner ID for SuperApp tests.
 */
export function mintSignedTestOwnerHeaders(
  ownerId: string,
  secret?: string,
): Record<string, string> {
  const { sessionHmacSecret } = ensureTestAuthEnvironment();
  return {
    'x-owner-deed-token': buildTestSubjectToken('owner', ownerId, secret ?? sessionHmacSecret),
  };
}

/**
 * Signs a cross-app bridge webhook payload with `X-Panoptesh-Bridge-Signature`.
 */
export function mintSignedTestBridgeHeaders(
  rawBody: string,
  secret?: string,
): Record<string, string> {
  const { bridgeHmacSecret } = ensureTestAuthEnvironment();
  return {
    'x-panoptesh-bridge-signature': signBridgeEventPayload(rawBody, secret ?? bridgeHmacSecret),
  };
}
