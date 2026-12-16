/**
 * @panoptesh/guest-owner-superapp — Standalone HTTP/PWA Server & Live Interactive Workstations
 *
 * Implements Wave 36 (Plan 11):
 * - Standalone node:http server serving PWA Web Manifest, Service Worker, and server-rendered HTML.
 * - Live Interactive Workstations for Guest & Devremülk Co-Owners:
 *   - POST /api/superapp/mobile-checkin: Issues BLE key tokens (APP-02) and records check-in.
 *   - POST /api/superapp/rci-deposit: Enforces Law 634 KMK Art. 59 (>= 15 days) and deposits into RCI Spacebank.
 *   - POST /api/superapp/aidat-mahsup: Computes 20% GVK Art. 94 Stopaj (041), VUK Art. 234 Gider Pusulası, and Aidat offset.
 *   - POST /api/superapp/assembly-vote: Enforces Law 634 KMK Art. 31 1/3 voting cap and Board İbra conflict exclusion.
 */

import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import { URL } from 'node:url';
import { createHash, createHmac, randomBytes, randomUUID, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import {
  h,
  renderToHtml,
  renderHospitalityAssetHeadLinks,
  renderHospitalityExternalScriptTag,
  tryServeStaticUiAsset,
  type VNode,
} from '@panoptesh/ui';
import {
  Decimal,
  Money,
  RationalShare,
  isValidTckn,
  verifySignedSessionToken,
  verifyStaffUserActiveInPostgresAsync,
  hydrateActorWithLiveRole,
  verifyCryptographicMakerCheckerAsync,
  verifyActorSessionSignature,
  buildActorContextFromSessionPayload,
  getStaffDirectoryMember,
  PostgresStaffSessionStore,
  signBridgeEventPayload,
  signBridgeEventWithHeaders,
  can,
  toClientSafeError,
  type ActorContext,
} from '@panoptesh/kernel';
import {
  KbsIncompleteIdentityError,
  KbsNotificationPayloadSchema,
  normalizeIsoCountryToIso3,
  normalizeKbsGender,
} from '@panoptesh/contracts';
import {
  compileStructuredPdf14Binary,
  evaluateKmkArt31ProxyLimit,
} from '@panoptesh/domain';
import {
  LivePostgresWriteThroughAdapter,
  getSharedPostgresPoolDriver,
  ServiceTicketRepository,
  type TicketCategoryCode,
  ReservationLifecycleRepository,
  CoreFolioAndNightAuditRepository,
  RmsRateCalendarRepository,
  CorePmsOperationsRepository,
  ExternalIntegrationHubRepository,
  CanonicalFnbSpaRepository,
  TimeshareHoaRepository,
  TimeshareConflictError,
  renderOwnerStatementHtml,
  type AidatPaymentMethod,
  toDeterministicUuid,
  resolveOperatorVknTx,
  resolveTenantContextErrorHttpStatus,
  loadSuperAppCanonicalStateAsync,
  resolveActiveFolioWindowByRoomOrReservation,
  resolveTenderGlAccountTx,
  FolioResolutionError,
  isPgConnectivityError,
  PostgresSubjectEncryptionKeyRepository,
  resolveKvkkArt9CrossBorderNotice,
  encryptSubjectPiiFieldWithDek,
  computeIdentityDocBlindIndex,
  decryptProfileIdentityFieldTx,
  encryptProfileIdentityFieldsTx,
  kdvPercentForPluTaxTypeCode,
  type DatabaseQueryClient,
  type PostgresPoolSqlDriver,
} from '@panoptesh/db';
import { DevremulkOwnerPortalController } from './index.js';
import {
  GuestAndOwnerSuperAppScreen,
  getLiveGuestOwnerSuperAppStore,
  type LiveGuestOwnerSuperAppStore,
  type LiveMobileCheckInRecord,
  type LiveOwnerTapuDeedRecord,
  type LiveAidatMahsupStatementRecord,
  type LiveAssemblyBallotRecord,
  type LiveThermalBathBookingRecord,
  type GuestFolioChargeItem,
} from './screens/GuestSuperAppScreens.js';

export interface CrossAppMutationPayload {
  readonly eventId: string;
  readonly sourceApp: 'pos-kds-terminal' | 'staff-mobile-pwa' | 'guest-owner-superapp';
  readonly eventType: string;
  readonly tenantId: string;
  readonly occurredAtIso: string;
  readonly payload: Record<string, unknown>;
}

export interface GuestOwnerSuperAppHardwareDaemons {
  readonly usbBridgeUrl?: string | undefined;
  readonly hardwareServiceToken?: string | undefined;
}

export interface GuestOwnerSuperAppServerOptions {
  readonly tenantId?: string | undefined;
  readonly portalBridgeUrl?: string | undefined;
  readonly requireAuth?: boolean | undefined;
  readonly sessionHmacSecret?: string | undefined;
  readonly bridgeHmacSecret?: string | undefined;
  readonly paymentWebhookSecret?: string | undefined;
  readonly pgDriver?: PostgresPoolSqlDriver | undefined;
  readonly pgAdapter?: LivePostgresWriteThroughAdapter | undefined;
  readonly enablePostgresWriteThrough?: boolean | undefined;
  readonly hardwareDaemons?: GuestOwnerSuperAppHardwareDaemons | undefined;
  readonly onCrossAppMutation?: ((event: CrossAppMutationPayload) => void | Promise<void>) | undefined;
}

function getCurrentBusinessDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export async function resolveBusinessDateTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
): Promise<string> {
  const res = await client.query<{ bd: string | null }>(
    `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS bd
     FROM public.resort_tenant_campus
     WHERE tenant_id = $1::uuid
     LIMIT 1`,
    [tenantUuid],
  );
  const bd = res.rows[0]?.bd;
  if (bd && /^\d{4}-\d{2}-\d{2}$/.test(bd)) {
    return bd;
  }
  throw new Error(
    `MISSING_PROPERTY_BUSINESS_DATE: Property '${tenantUuid}' has no configured current_business_date in public.resort_tenant_campus.`,
  );
}

function toShortSuperAppKey(raw: string, maxLen: number): string {
  const clean = raw.trim() || 'DEFAULT';
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(1, maxLen - 7))}-${createHash('sha256').update(clean).digest('hex').slice(0, 6).toUpperCase()}`;
}

const SUPERAPP_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function requireSuperAppTenantUuid(rawTenantId: string | undefined | null): string {
  const trimmed = typeof rawTenantId === 'string' ? rawTenantId.trim() : '';
  if (!trimmed) {
    throw new Error('SUPERAPP_TENANT_ID_REQUIRED: Explicit tenantId is required.');
  }
  return SUPERAPP_UUID_RE.test(trimmed)
    ? trimmed.toLowerCase()
    : toDeterministicUuid('tenant', trimmed);
}

interface SuperAppResolvedReservation {
  readonly reservationId: string;
  readonly pnrCode: string;
  readonly primaryProfileId: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly tcknOrPassport: string | null;
  readonly citizenshipCountry: string | null;
  readonly birthDate: string | null;
  readonly gender: string | null;
  readonly identityDocType: string | null;
  readonly assignedUnitId: string | null;
  readonly unitNumber: string | null;
  readonly foOccupancyStatus: string | null;
  readonly hkConditionStatus: string | null;
  readonly facilityCode: string | null;
  readonly kbsAuthorityType: string | null;
  readonly arrivalDate: string;
  readonly departureDate: string;
  readonly reservationStatus: string;
  readonly sellerVknId: string | null;
}

async function resolveReservationForSuperAppTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  reservationRef: string,
): Promise<SuperAppResolvedReservation | null> {
  const ref = reservationRef.trim();
  if (!ref) return null;
  const isUuid = SUPERAPP_UUID_RE.test(ref);
  const res = await client.query<{
    reservation_id: string;
    pnr_code: string;
    primary_profile_id: string;
    first_name: string | null;
    last_name: string | null;
    tckn_encrypted: string | null;
    passport_encrypted: string | null;
    key_version: number | null;
    citizenship_country: string | null;
    birth_date: string | null;
    gender: string | null;
    identity_doc_type: string | null;
    assigned_unit_id: string | null;
    unit_number: string | null;
    fo_occupancy_status: string | null;
    hk_condition_status: string | null;
    facility_code: string | null;
    kbs_authority_type: string | null;
    arrival_date: string;
    departure_date: string;
    reservation_status: string;
    unit_vkn_id: string | null;
  }>(
    `SELECT rm.reservation_id::text,
            rm.pnr_code,
            rm.primary_profile_id::text,
            gp.first_name,
            gp.last_name,
            gp.tckn_encrypted,
            gp.passport_encrypted,
            gp.key_version,
            TRIM(gp.citizenship_country) AS citizenship_country,
            TO_CHAR(gp.birth_date, 'YYYY-MM-DD') AS birth_date,
            gp.gender,
            gp.identity_doc_type,
            rm.assigned_unit_id::text,
            pu.unit_number,
            pu.fo_occupancy_status,
            pu.hk_condition_status,
            COALESCE(NULLIF(TRIM(cbb.kbs_tesis_kodu), ''), rtc.campus_code) AS facility_code,
            cbb.kbs_authority_type,
            TO_CHAR(rm.arrival_date, 'YYYY-MM-DD') AS arrival_date,
            TO_CHAR(rm.departure_date, 'YYYY-MM-DD') AS departure_date,
            rm.reservation_status,
            pu.seller_vkn_id::text AS unit_vkn_id
       FROM public.reservation_master rm
       LEFT JOIN public.golden_profile gp
         ON gp.profile_id = rm.primary_profile_id AND gp.tenant_id = rm.tenant_id
       LEFT JOIN public.physical_unit pu
         ON pu.unit_id = rm.assigned_unit_id AND pu.tenant_id = rm.tenant_id
       LEFT JOIN public.campus_building_block cbb
         ON cbb.block_id = pu.block_id AND cbb.tenant_id = pu.tenant_id
       LEFT JOIN public.resort_tenant_campus rtc
         ON rtc.tenant_id = rm.tenant_id
      WHERE rm.tenant_id = $1::uuid
        AND (${isUuid ? 'rm.reservation_id = $2::uuid OR ' : ''}UPPER(rm.pnr_code) = UPPER($2::text))
      ORDER BY rm.created_at DESC
      LIMIT 1`,
    [tenantUuid, ref],
  );
  const row = res.rows[0];
  if (!row) return null;
  const decryptedDoc = await decryptProfileIdentityFieldTx(getSharedPostgresPoolDriver(), client, {
    profileId: row.primary_profile_id,
    tenantId: tenantUuid,
    tcknEncrypted: row.tckn_encrypted,
    passportEncrypted: row.passport_encrypted,
  });
  return {
    reservationId: row.reservation_id,
    pnrCode: row.pnr_code,
    primaryProfileId: row.primary_profile_id,
    firstName: row.first_name ?? 'Guest',
    lastName: row.last_name ?? '',
    tcknOrPassport: decryptedDoc,
    citizenshipCountry: row.citizenship_country ?? null,
    birthDate: row.birth_date ?? null,
    gender: row.gender ?? null,
    identityDocType: row.identity_doc_type ?? null,
    assignedUnitId: row.assigned_unit_id ?? null,
    unitNumber: row.unit_number ?? null,
    foOccupancyStatus: row.fo_occupancy_status ?? null,
    hkConditionStatus: row.hk_condition_status ?? null,
    facilityCode: row.facility_code?.trim() ?? null,
    kbsAuthorityType: row.kbs_authority_type ?? null,
    arrivalDate: row.arrival_date,
    departureDate: row.departure_date,
    reservationStatus: row.reservation_status,
    sellerVknId: row.unit_vkn_id ?? null,
  };
}

interface LiveGuestFolioWindowSummary {
  readonly folioWindowId: string;
  readonly windowNumber: number;
  readonly windowPurpose: string;
  readonly windowStatus: string;
  readonly sellerVknId: string;
  readonly balanceTry: string;
}

interface LiveGuestFolioSnapshot {
  readonly reservation: SuperAppResolvedReservation | null;
  readonly folioBalanceTry: string;
  readonly windows: readonly LiveGuestFolioWindowSummary[];
  readonly folioItems: readonly GuestFolioChargeItem[];
  readonly activeKeys: readonly {
    readonly credentialId: string;
    readonly mediaType: string;
    readonly mifareUidHex: string;
    readonly doorStatus: string;
    readonly revokedAt: string | null;
  }[];
}

async function loadGuestLiveFolioFromPg(
  pgDriver: PostgresPoolSqlDriver,
  tenantId: string,
  reservationRef: string,
): Promise<LiveGuestFolioSnapshot> {
  const tenantUuid = requireSuperAppTenantUuid(tenantId);
  return pgDriver.withTenantTransaction(tenantUuid, async (client) => {
    const reservation = await resolveReservationForSuperAppTx(client, tenantUuid, reservationRef);
    if (!reservation) {
      return {
        reservation: null,
        folioBalanceTry: '0.00',
        windows: [],
        folioItems: [],
        activeKeys: [],
      };
    }

    const winRes = await client.query<{
      folio_window_id: string;
      window_number: number;
      window_purpose: string;
      window_status: string;
      seller_vkn_id: string;
      balance_try: string;
    }>(
      `SELECT fw.folio_window_id::text,
              fw.window_number,
              fw.window_purpose,
              fw.window_status,
              fw.seller_vkn_id::text,
              COALESCE(SUM(
                CASE WHEN le.logo_gl_account_code LIKE '120.01.%'
                     THEN COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0)
                     ELSE 0 END
              ), 0)::numeric(18,2)::text AS balance_try
         FROM public.folio_window fw
         LEFT JOIN public.folio_ledger_entry le
           ON le.folio_window_id = fw.folio_window_id AND le.tenant_id = fw.tenant_id
        WHERE fw.tenant_id = $1::uuid
          AND fw.reservation_id = $2::uuid
        GROUP BY fw.folio_window_id, fw.window_number, fw.window_purpose, fw.window_status, fw.seller_vkn_id
        ORDER BY fw.window_number ASC`,
      [tenantUuid, reservation.reservationId],
    );

    const windows: LiveGuestFolioWindowSummary[] = winRes.rows.map((w) => ({
      folioWindowId: w.folio_window_id,
      windowNumber: Number(w.window_number),
      windowPurpose: w.window_purpose,
      windowStatus: w.window_status,
      sellerVknId: w.seller_vkn_id,
      balanceTry: Money.from(w.balance_try ?? '0.00', 'TRY').amount.toFixed(2),
    }));

    const totalBalance = windows.reduce(
      (acc, w) => acc.add(Money.from(w.balanceTry, 'TRY')),
      Money.zero('TRY'),
    );

    const linesRes = await client.query<{
      entry_id: string;
      business_date: string;
      entry_direction: string;
      trx_code: string;
      usali_schedule_code: string;
      transaction_group: string | null;
      debit_amount_try: string;
      credit_amount_try: string;
      kdv_rate_pct: string;
      konaklama_tax_rate_pct: string;
      description: string | null;
      reference_no: string | null;
      window_number: number;
    }>(
      `SELECT le.entry_id::text,
              TO_CHAR(le.business_date, 'YYYY-MM-DD') AS business_date,
              TRIM(le.entry_direction) AS entry_direction,
              le.trx_code,
              le.usali_schedule_code,
              le.transaction_group,
              COALESCE(le.debit_amount_try, 0)::numeric(18,2)::text AS debit_amount_try,
              COALESCE(le.credit_amount_try, 0)::numeric(18,2)::text AS credit_amount_try,
              COALESCE(le.kdv_rate_pct, 0)::numeric(5,2)::text AS kdv_rate_pct,
              COALESCE(le.konaklama_tax_rate_pct, 0)::numeric(5,2)::text AS konaklama_tax_rate_pct,
              le.description,
              le.reference_no,
              fw.window_number
         FROM public.folio_ledger_entry le
         JOIN public.folio_window fw
           ON fw.folio_window_id = le.folio_window_id AND fw.tenant_id = le.tenant_id
        WHERE le.tenant_id = $1::uuid
          AND fw.reservation_id = $2::uuid
          AND le.logo_gl_account_code LIKE '120.01.%'
        ORDER BY le.occurred_at ASC, le.entry_id ASC`,
      [tenantUuid, reservation.reservationId],
    );

    const fullName = `${reservation.firstName} ${reservation.lastName}`.trim();
    const folioItems: GuestFolioChargeItem[] = linesRes.rows.map((r) => {
      const signedMoney = Money.from(r.debit_amount_try, 'TRY').subtract(Money.from(r.credit_amount_try, 'TRY'));
      const signedStr = signedMoney.amount.toFixed(2);
      const isCredit = signedMoney.toKurus() < 0n;
      const category: GuestFolioChargeItem['category'] = isCredit
        ? 'Settlement'
        : /ROOM|ACCOM/i.test(r.trx_code) || r.usali_schedule_code === 'ROOMS'
          ? 'Accommodation'
          : /SPA|THERM|BATH|CLIN/i.test(r.trx_code) || r.usali_schedule_code === 'SPA_WELLNESS'
            ? 'Thermal Spa'
            : 'F&B Dining';
      return {
        date: r.business_date,
        outlet: `${r.usali_schedule_code} · W${r.window_number}`,
        description: r.description || `${r.trx_code}${r.reference_no ? ` (${r.reference_no})` : ''}`,
        netAmountTry: signedStr,
        amountTry: signedStr,
        category,
        taxNote: isCredit
          ? `Payment Credit (${r.trx_code})`
          : `KDV ${Number(r.kdv_rate_pct)}%${Number(r.konaklama_tax_rate_pct) > 0 ? ` + Konaklama ${Number(r.konaklama_tax_rate_pct)}%` : ''}`,
        reservationId: reservation.pnrCode,
        authorizedByPerson: fullName,
      };
    });

    const keysRes = await client.query<{
      credential_id: string;
      media_type: string;
      mifare_uid_hex: string;
      scope_1_door_status: string;
      revoked_at: string | null;
    }>(
      `SELECT cmp.credential_id::text,
              cmp.media_type,
              cmp.mifare_uid_hex,
              cmp.scope_1_door_status,
              cmp.revoked_at::text
         FROM public.credential_media_pass cmp
         JOIN public.reservation_stay_occupant rso
           ON rso.stay_id = cmp.stay_id AND rso.tenant_id = cmp.tenant_id
        WHERE cmp.tenant_id = $1::uuid
          AND rso.reservation_id = $2::uuid
        ORDER BY cmp.issued_at DESC`,
      [tenantUuid, reservation.reservationId],
    );

    return {
      reservation,
      folioBalanceTry: totalBalance.amount.toFixed(2),
      windows,
      folioItems,
      activeKeys: keysRes.rows.map((k) => ({
        credentialId: k.credential_id,
        mediaType: k.media_type,
        mifareUidHex: k.mifare_uid_hex,
        doorStatus: k.scope_1_door_status,
        revokedAt: k.revoked_at ?? null,
      })),
    };
  });
}

interface ResolvedOwnerDeedContract {
  readonly tsContractId: string;
  readonly contractNo: string;
  readonly buyerProfileId: string;
  readonly unitId: string;
  readonly tapuUnitShareNum: number;
  readonly tapuUnitShareDen: number;
  readonly periodCoOwnerNum: number;
  readonly periodCoOwnerDen: number;
}

async function resolveAuthenticatedOwnerContractsTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  tenantIdText: string,
  ownerSubjectId: string,
  requestedContractRef?: string,
): Promise<readonly ResolvedOwnerDeedContract[]> {
  const cleanOwner = ownerSubjectId.trim();
  if (!cleanOwner) {
    throw new FolioResolutionError(
      422,
      'OWNER_CONTRACT_NOT_FOUND',
      'Authenticated owner identity is required to resolve timeshare deed contracts.',
    );
  }

  let resolvedProfileId: string | null = SUPERAPP_UUID_RE.test(cleanOwner) ? cleanOwner : null;
  if (!resolvedProfileId) {
    const cleanBlindIndex = /^\d{11}$/.test(cleanOwner) ? computeIdentityDocBlindIndex(cleanOwner) : '';
    const credRes = await client.query<{
      profile_id: string | null;
      identity_doc_blind_index: string | null;
      email: string | null;
      phone_e164: string | null;
    }>(
      `SELECT profile_id::text, identity_doc_blind_index, email, phone_e164
         FROM panoptesh_iam.owner_credential
        WHERE tenant_id = $1::uuid
          AND is_active = true
          AND (
            LOWER(owner_id) = LOWER($2)
            OR LOWER(COALESCE(email, '')) = LOWER($2)
            OR ($3 <> '' AND COALESCE(identity_doc_blind_index, '') = $3)
          )
        LIMIT 1`,
      [tenantUuid, cleanOwner, cleanBlindIndex],
    );
    const credRow = credRes.rows[0];
    if (!credRow) {
      const inactiveCheck = await client.query<{ owner_id: string }>(
        `SELECT owner_id
           FROM panoptesh_iam.owner_credential
          WHERE tenant_id = $1::uuid
            AND is_active = false
            AND (
              LOWER(owner_id) = LOWER($2)
              OR LOWER(COALESCE(email, '')) = LOWER($2)
              OR ($3 <> '' AND COALESCE(identity_doc_blind_index, '') = $3)
            )
          LIMIT 1`,
        [tenantUuid, cleanOwner, cleanBlindIndex],
      );
      if (inactiveCheck.rows.length > 0) {
        throw new SuperAppOwnerAuthError(
          401,
          'OWNER_ACCOUNT_DEACTIVATED',
          'Owner account is deactivated or KVKK-shredded.',
        );
      }
    }
    resolvedProfileId = credRow?.profile_id ?? null;

    if (!resolvedProfileId) {
      const fallbackBlindIndex = (credRow?.identity_doc_blind_index ?? '').trim() || cleanBlindIndex;
      const fallbackEmail = (credRow?.email ?? '').trim() || (cleanOwner.includes('@') ? cleanOwner : '');
      const fallbackPhone = (credRow?.phone_e164 ?? '').trim();
      if (fallbackBlindIndex || fallbackEmail || fallbackPhone) {
        const gpRes = await client.query<{ profile_id: string }>(
          `SELECT gp.profile_id::text
             FROM public.golden_profile gp
             JOIN public.timeshare_deed_contract d
               ON d.tenant_id = gp.tenant_id
              AND d.buyer_profile_id = gp.profile_id
              AND d.contract_status NOT IN ('CANCELLED', 'CAYMA_VOIDED', 'CAYMA_RESCINDED')
            WHERE gp.tenant_id = $1::uuid
              AND (
                ($2 <> '' AND gp.identity_doc_blind_index = $2)
                OR ($3 <> '' AND LOWER(COALESCE(gp.email_address, '')) = LOWER($3))
                OR ($4 <> '' AND gp.mobile_phone_e164 = $4)
              )
            ORDER BY d.signed_at DESC
            LIMIT 1`,
          [tenantUuid, fallbackBlindIndex, fallbackEmail, fallbackPhone],
        );
        resolvedProfileId = gpRes.rows[0]?.profile_id ?? null;
      }
    }
  }

  if (!resolvedProfileId) {
    throw new FolioResolutionError(
      422,
      'OWNER_CONTRACT_NOT_FOUND',
      `No verified golden_profile binding found for owner '${cleanOwner}'.`,
    );
  }

  const cleanContractRef = requestedContractRef?.trim() || '';
  const contractRes = await client.query<{
    ts_contract_id: string;
    contract_no: string;
    buyer_profile_id: string;
    unit_id: string;
    tapu_unit_share_num: number;
    tapu_unit_share_den: number;
    period_co_owner_num: number;
    period_co_owner_den: number;
  }>(
    cleanContractRef
      ? `SELECT ts_contract_id::text, contract_no, buyer_profile_id::text, unit_id::text,
                COALESCE(tapu_unit_share_num, 1)::int AS tapu_unit_share_num,
                GREATEST(1, COALESCE(tapu_unit_share_den, 24))::int AS tapu_unit_share_den,
                COALESCE(period_co_owner_num, 1)::int AS period_co_owner_num,
                GREATEST(1, COALESCE(period_co_owner_den, 1))::int AS period_co_owner_den
           FROM public.timeshare_deed_contract
          WHERE tenant_id = $1::uuid
            AND buyer_profile_id = $2::uuid
            AND contract_status NOT IN ('CANCELLED', 'CAYMA_VOIDED', 'CAYMA_RESCINDED')
            AND (ts_contract_id::text = $3 OR UPPER(contract_no) = UPPER($3))
          ORDER BY signed_at DESC`
      : `SELECT ts_contract_id::text, contract_no, buyer_profile_id::text, unit_id::text,
                COALESCE(tapu_unit_share_num, 1)::int AS tapu_unit_share_num,
                GREATEST(1, COALESCE(tapu_unit_share_den, 24))::int AS tapu_unit_share_den,
                COALESCE(period_co_owner_num, 1)::int AS period_co_owner_num,
                GREATEST(1, COALESCE(period_co_owner_den, 1))::int AS period_co_owner_den
           FROM public.timeshare_deed_contract
          WHERE tenant_id = $1::uuid
            AND buyer_profile_id = $2::uuid
            AND contract_status NOT IN ('CANCELLED', 'CAYMA_VOIDED', 'CAYMA_RESCINDED')
          ORDER BY signed_at DESC`,
    cleanContractRef ? [tenantUuid, resolvedProfileId, cleanContractRef] : [tenantUuid, resolvedProfileId],
  );

  if (contractRes.rows.length === 0) {
    throw new FolioResolutionError(
      422,
      'OWNER_CONTRACT_NOT_FOUND',
      `No active timeshare_deed_contract found for authenticated owner '${cleanOwner}'${cleanContractRef ? ` (contract '${cleanContractRef}')` : ''}.`,
    );
  }

  return contractRes.rows.map((r) => ({
    tsContractId: r.ts_contract_id,
    contractNo: r.contract_no,
    buyerProfileId: r.buyer_profile_id,
    unitId: r.unit_id,
    tapuUnitShareNum: r.tapu_unit_share_num,
    tapuUnitShareDen: r.tapu_unit_share_den,
    periodCoOwnerNum: r.period_co_owner_num,
    periodCoOwnerDen: r.period_co_owner_den,
  }));
}

function scryptAsync(
  password: string,
  salt: string,
  keylen: number,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, keylen, options, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}
const OWNER_SCRYPT_N = 16384;
const OWNER_SCRYPT_R = 8;
const OWNER_SCRYPT_P = 1;
const OWNER_SCRYPT_KEYLEN = 32;
const OWNER_LOCKOUT_MAX_ATTEMPTS = 5;
const OWNER_LOCKOUT_DURATION_MS = 15 * 60 * 1000;
const OWNER_TEMP_PASSWORD_TTL_MINUTES = 30;
const DUMMY_OWNER_SCRYPT_HASH =
  '0123456789abcdef0123456789abcdef:scrypt$16384$8$1$a3f1c2d4e5b6a7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2';

// Wave-15 Sprint 01 (N-P0-2): panoptesh_iam.owner_credential is schema-migrated via SQL 042 (no runtime DDL).

export async function hashOwnerPasswordAsync(password: string): Promise<string> {
  const saltHex = randomBytes(16).toString('hex');
  const derived = (await scryptAsync(password, saltHex, OWNER_SCRYPT_KEYLEN, {
    N: OWNER_SCRYPT_N,
    r: OWNER_SCRYPT_R,
    p: OWNER_SCRYPT_P,
  })) as Buffer;
  return `${saltHex}:scrypt$${OWNER_SCRYPT_N}$${OWNER_SCRYPT_R}$${OWNER_SCRYPT_P}$${derived.toString('hex')}`;
}

export async function verifyOwnerPasswordAsync(password: string, storedHash: string): Promise<boolean> {
  const colonIdx = storedHash.indexOf(':');
  if (colonIdx <= 0) return false;
  const saltHex = storedHash.slice(0, colonIdx);
  const rhs = storedHash.slice(colonIdx + 1);
  if (!rhs.startsWith('scrypt$')) return false;
  const parts = rhs.split('$');
  if (parts.length !== 5) return false;
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const expectedHex = parts[4] ?? '';
  if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p) || !/^[0-9a-f]+$/i.test(expectedHex)) {
    return false;
  }
  try {
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const derived = (await scryptAsync(password, saltHex, expectedBuf.length, { N, r, p })) as Buffer;
    return derived.length === expectedBuf.length && timingSafeEqual(derived, expectedBuf);
  } catch {
    return false;
  }
}

export function normalizePhoneE164(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  if (hasPlus) return `+${digits}`;
  // Turkish mobile/landline normalization: 05XXXXXXXXX -> +905XXXXXXXXX, 5XXXXXXXXX -> +905XXXXXXXXX, 905XXXXXXXXX -> +905XXXXXXXXX
  if (digits.length === 11 && digits.startsWith('0')) {
    return `+90${digits.slice(1)}`;
  }
  if (digits.length === 10 && digits.startsWith('5')) {
    return `+90${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('90')) {
    return `+${digits}`;
  }
  return `+${digits}`;
}

const OWNER_RESET_COOLDOWN_MS = 15 * 60 * 1000; // Strictly 1 SMS password reset request per 15 minutes
const GUEST_LOGIN_MAX_ATTEMPTS = 5;
const GUEST_LOGIN_IP_MAX_ATTEMPTS = 10;
const GUEST_LOGIN_SURNAME_MAX_ATTEMPTS = 10;
const GUEST_LOGIN_LOCKOUT_MS = 15 * 60 * 1000;

const UNAMBIGUOUS_BASE32 = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // 31 chars (no 0/O/1/I/L)
const UNAMBIGUOUS_UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // 24 chars
const UNAMBIGUOUS_LOWER = 'abcdefghijkmnopqrstuvwxyz'; // 25 chars
const UNAMBIGUOUS_DIGITS = '23456789'; // 8 chars
const UNAMBIGUOUS_ALPHANUM = UNAMBIGUOUS_UPPER + UNAMBIGUOUS_LOWER + UNAMBIGUOUS_DIGITS; // 57 chars

const COMMON_WEAK_PASSWORD_FRAGMENTS = [
  'narven',
  'password',
  'passw0rd',
  'sifre',
  'şifre',
  'qwerty',
  '12345',
  'admin',
  'termal',
  'hotel',
  'devremulk',
  'devremülk',
];

function pickUnbiasedChar(alphabet: string): string {
  const maxValid = Math.floor(256 / alphabet.length) * alphabet.length;
  for (;;) {
    const b = randomBytes(1)[0]!;
    if (b < maxValid) return alphabet[b % alphabet.length]!;
  }
}

/**
 * Generates a high-entropy, non-sequential, human-typable reservation PNR:
 * `NRV-XXXX-XXXX` (8 unambiguous Crockford Base32 chars -> 31^8 ≈ 8.5e11 combinations, ~39.6 bits).
 */
export function generateCryptoReservationPnr(prefix = 'NRV'): string {
  let g1 = '';
  let g2 = '';
  for (let i = 0; i < 4; i += 1) {
    g1 += pickUnbiasedChar(UNAMBIGUOUS_BASE32);
    g2 += pickUnbiasedChar(UNAMBIGUOUS_BASE32);
  }
  return `${prefix}-${g1}-${g2}`;
}

/**
 * Generates a human-readable yet brute-force-resistant auto-generated password:
 * `XXXX-XXXX-XXXX` (12 unambiguous mixed-case+digit chars -> 57^12 ≈ 1.1e21 combinations, ~70 bits).
 */
export function generateCryptoTempPassword(): string {
  const chars = [
    pickUnbiasedChar(UNAMBIGUOUS_UPPER),
    pickUnbiasedChar(UNAMBIGUOUS_LOWER),
    pickUnbiasedChar(UNAMBIGUOUS_DIGITS),
  ];
  for (let i = 3; i < 12; i += 1) {
    chars.push(pickUnbiasedChar(UNAMBIGUOUS_ALPHANUM));
  }
  // Fisher-Yates shuffle using crypto randomBytes
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomBytes(1)[0]! % (i + 1);
    const tmp = chars[i]!;
    chars[i] = chars[j]!;
    chars[j] = tmp;
  }
  return `${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}`;
}

function foldTurkishAscii(input: string): string {
  return input
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ş/g, 's')
    .replace(/ç/g, 'c')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u');
}

function validateNewPasswordStrength(
  password: string,
  ownerContext?: {
    readonly ownerId?: string | undefined;
    readonly fullName?: string | undefined;
    readonly email?: string | null | undefined;
    readonly tckn?: string | null | undefined;
    readonly phoneE164?: string | null | undefined;
  },
): { valid: boolean; reason?: string } {
  if (password.length < 10) {
    return { valid: false, reason: 'Password must be at least 10 characters long.' };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, reason: 'Password must include at least one uppercase letter.' };
  }
  if (!/[a-z]/.test(password)) {
    return { valid: false, reason: 'Password must include at least one lowercase letter.' };
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, reason: 'Password must include at least one digit.' };
  }
  const foldedPw = foldTurkishAscii(password);
  for (const frag of COMMON_WEAK_PASSWORD_FRAGMENTS) {
    if (foldedPw.includes(foldTurkishAscii(frag))) {
      return {
        valid: false,
        reason: 'Password cannot contain predictable resort or dictionary words.',
      };
    }
  }
  if (ownerContext) {
    const personalTokens: string[] = [];
    if (ownerContext.ownerId) {
      for (const part of ownerContext.ownerId.split(/[-_]+/)) {
        if (part.length >= 3) personalTokens.push(part);
      }
    }
    if (ownerContext.tckn) personalTokens.push(ownerContext.tckn);
    if (ownerContext.email) {
      const localPart = ownerContext.email.split('@')[0] ?? '';
      for (const part of localPart.split(/[._+-]+/)) {
        if (part.length >= 3) personalTokens.push(part);
      }
    }
    if (ownerContext.phoneE164) {
      const digits = ownerContext.phoneE164.replace(/\D/g, '');
      if (digits.length >= 7) personalTokens.push(digits.slice(-7));
    }
    if (ownerContext.fullName) {
      for (const word of ownerContext.fullName.split(/[\s.]+/)) {
        if (word.length >= 3) personalTokens.push(word);
      }
    }
    for (const token of personalTokens) {
      const norm = foldTurkishAscii(token.trim());
      if (norm.length >= 3 && foldedPw.includes(norm)) {
        return {
          valid: false,
          reason: 'Password cannot contain your name, Owner ID, email, TCKN, or phone number.',
        };
      }
    }
  }
  return { valid: true };
}

export async function upsertOwnerCredentialAsync(
  pgDriver: PostgresPoolSqlDriver,
  params: {
    readonly ownerId: string;
    readonly tenantId: string;
    readonly fullName: string;
    readonly email?: string | undefined;
    readonly tckn?: string | undefined;
    readonly identityDocBlindIndex?: string | undefined;
    readonly phoneE164: string;
    readonly passwordPlaintext: string;
    readonly mustChangePassword?: boolean | undefined;
    readonly profileId: string;
  },
): Promise<void> {
  if (!params.profileId || !SUPERAPP_UUID_RE.test(params.profileId.trim())) {
    throw new Error('OWNER_PROFILE_ID_REQUIRED: Valid profileId UUID is required for panoptesh_iam.owner_credential.');
  }
  const tenantUuid = requireSuperAppTenantUuid(params.tenantId);
  const hash = await hashOwnerPasswordAsync(params.passwordPlaintext);
  const normalizedPhone = normalizePhoneE164(params.phoneE164);
  const blindIndex =
    params.identityDocBlindIndex?.trim() ||
    (params.tckn?.trim() ? computeIdentityDocBlindIndex(params.tckn.trim()) : null);

  await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
    await client.query(
      `INSERT INTO panoptesh_iam.owner_credential (
         owner_id, tenant_id, profile_id, full_name, email, identity_doc_blind_index, phone_e164,
         password_hash_scrypt, must_change_password, temp_password_expires_at, failed_attempts,
         locked_until, password_updated_at, updated_at
       ) VALUES ($1, $2::uuid, $3::uuid, $4, $5, $6, $7, $8, $9, NULL, 0, NULL, NOW(), NOW())
       ON CONFLICT (owner_id) DO UPDATE SET
         tenant_id = EXCLUDED.tenant_id,
         profile_id = EXCLUDED.profile_id,
         full_name = EXCLUDED.full_name,
         email = EXCLUDED.email,
         identity_doc_blind_index = COALESCE(EXCLUDED.identity_doc_blind_index, panoptesh_iam.owner_credential.identity_doc_blind_index),
         phone_e164 = EXCLUDED.phone_e164,
         password_hash_scrypt = EXCLUDED.password_hash_scrypt,
         must_change_password = EXCLUDED.must_change_password,
         temp_password_expires_at = NULL,
         last_reset_requested_at = NULL,
         failed_attempts = 0,
         locked_until = NULL,
         password_updated_at = NOW(),
         updated_at = NOW()`,
      [
        params.ownerId,
        tenantUuid,
        params.profileId.trim().toLowerCase(),
        params.fullName,
        params.email ?? null,
        blindIndex,
        normalizedPhone,
        hash,
        Boolean(params.mustChangePassword),
      ],
    );
  });
}

function resolveSuperAppSubjectHmacSecret(overrideSecret?: string): string {
  const configured =
    overrideSecret !== undefined ? overrideSecret : process.env['PANOPTESH_SESSION_HMAC_SECRET'];
  if (!configured || configured.trim().length < 16) {
    throw new Error(
      'SUPERAPP_HMAC_SECRET_NOT_CONFIGURED: PANOPTESH_SESSION_HMAC_SECRET (>= 16 chars) required for guest/owner subject tokens',
    );
  }
  return configured.trim();
}

export function mintGuestOrOwnerSubjectToken(
  subjectType: 'guest' | 'owner',
  subjectId: string,
  overrideSecret?: string,
  tokenOptions?: {
    readonly mustChangePassword?: boolean | undefined;
    readonly expEpochSec?: number | undefined;
    readonly tenantUuid?: string | undefined;
    readonly jti?: string | undefined;
    readonly iatEpochSec?: number | undefined;
  },
): string {
  const secret = resolveSuperAppSubjectHmacSecret(overrideSecret);
  const nowSec = typeof tokenOptions?.iatEpochSec === 'number' ? Math.floor(tokenOptions.iatEpochSec) : Math.floor(Date.now() / 1000);
  const expSec =
    typeof tokenOptions?.expEpochSec === 'number' && Number.isFinite(tokenOptions.expEpochSec)
      ? Math.floor(tokenOptions.expEpochSec)
      : nowSec + 12 * 3600;
  const jti = tokenOptions?.jti?.trim() || randomUUID();
  const payloadObj: Record<string, unknown> = {
    subjectType,
    subjectId,
    jti,
    iat: nowSec,
    exp: expSec,
  };
  if (tokenOptions?.tenantUuid && SUPERAPP_UUID_RE.test(tokenOptions.tenantUuid.trim())) {
    payloadObj['tenantUuid'] = tokenOptions.tenantUuid.trim().toLowerCase();
  }
  if (tokenOptions?.mustChangePassword) {
    payloadObj['mustChangePassword'] = true;
  }
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sigHex = createHmac('sha256', secret).update(payloadB64).digest('hex');
  return `${payloadB64}.${sigHex}`;
}

export interface VerifiedSubjectToken {
  readonly valid: boolean;
  readonly subjectId?: string;
  readonly mustChangePassword?: boolean;
  readonly jti?: string;
  readonly tenantUuid?: string;
  readonly iatEpochSec?: number;
  readonly expEpochSec?: number;
  readonly reason?: string;
}

export function verifyGuestOrOwnerSubjectToken(
  token: string,
  expectedType: 'guest' | 'owner',
  overrideSecret?: string,
  expectedTenantUuid?: string,
): VerifiedSubjectToken {
  const parts = token.trim().split('.');
  if (parts.length !== 2) return { valid: false, reason: 'MALFORMED_SUBJECT_TOKEN' };
  const [payloadB64, sigHex] = parts;
  if (!payloadB64 || !sigHex || !/^[0-9a-f]{64}$/i.test(sigHex)) {
    return { valid: false, reason: 'INVALID_SUBJECT_TOKEN_SIGNATURE_FORMAT' };
  }
  let secret: string;
  try {
    secret = resolveSuperAppSubjectHmacSecret(overrideSecret);
  } catch {
    return { valid: false, reason: 'SUBJECT_HMAC_SECRET_NOT_CONFIGURED' };
  }
  const expectedSigHex = createHmac('sha256', secret).update(payloadB64).digest('hex');
  try {
    if (!timingSafeEqual(Buffer.from(sigHex, 'hex'), Buffer.from(expectedSigHex, 'hex'))) {
      return { valid: false, reason: 'SUBJECT_TOKEN_SIGNATURE_MISMATCH' };
    }
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      subjectType?: string;
      subjectId?: string;
      mustChangePassword?: boolean;
      exp?: number;
      iat?: number;
      jti?: string;
      tenantUuid?: string;
    };
    if (parsed.subjectType !== expectedType || !parsed.subjectId) {
      return { valid: false, reason: 'SUBJECT_TOKEN_TYPE_OR_ID_INVALID' };
    }
    if (typeof parsed.exp !== 'number' || !Number.isFinite(parsed.exp)) {
      return { valid: false, reason: 'SUBJECT_TOKEN_MISSING_EXP' };
    }
    if (Math.floor(Date.now() / 1000) > parsed.exp) {
      return { valid: false, reason: 'SUBJECT_TOKEN_EXPIRED' };
    }
    if (typeof parsed.jti !== 'string' || parsed.jti.trim().length === 0) {
      return { valid: false, reason: 'SUBJECT_TOKEN_MISSING_JTI' };
    }
    const tokenTenantUuid =
      typeof parsed.tenantUuid === 'string' && SUPERAPP_UUID_RE.test(parsed.tenantUuid.trim())
        ? parsed.tenantUuid.trim().toLowerCase()
        : undefined;
    if (
      expectedTenantUuid &&
      SUPERAPP_UUID_RE.test(expectedTenantUuid.trim()) &&
      tokenTenantUuid &&
      tokenTenantUuid !== expectedTenantUuid.trim().toLowerCase()
    ) {
      return { valid: false, reason: 'SUBJECT_TOKEN_TENANT_MISMATCH' };
    }
    return {
      valid: true,
      subjectId: parsed.subjectId,
      mustChangePassword: parsed.mustChangePassword === true,
      jti: parsed.jti.trim(),
      ...(tokenTenantUuid ? { tenantUuid: tokenTenantUuid } : {}),
      ...(typeof parsed.iat === 'number' && Number.isFinite(parsed.iat) ? { iatEpochSec: Math.floor(parsed.iat) } : {}),
      expEpochSec: Math.floor(parsed.exp),
    };
  } catch {
    return { valid: false, reason: 'CORRUPTED_SUBJECT_TOKEN_JSON' };
  }
}

export async function revokeSubjectTokenAsync(
  pgDriver: PostgresPoolSqlDriver,
  input: {
    readonly tenantId: string;
    readonly jti: string;
    readonly subjectType: 'guest' | 'owner';
    readonly subjectId: string;
    readonly reason?: string | undefined;
  },
): Promise<void> {
  const tenantUuid = requireSuperAppTenantUuid(input.tenantId);
  await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
    await client.query(
      `INSERT INTO public.subject_token_revocation (
         jti, tenant_id, subject_type, subject_id, revoked_at, reason
       ) VALUES ($1, $2::uuid, $3, $4, NOW(), $5)
       ON CONFLICT (jti) DO NOTHING`,
      [input.jti.trim(), tenantUuid, input.subjectType, input.subjectId, input.reason ?? 'REVOKED'],
    );
  });
}

export async function verifySubjectTokenRevocationAndFreshnessAsync(
  pgDriver: PostgresPoolSqlDriver,
  tenantId: string,
  subjectType: 'guest' | 'owner',
  tokenCheck: VerifiedSubjectToken,
): Promise<VerifiedSubjectToken> {
  if (!tokenCheck.valid || !tokenCheck.jti || !tokenCheck.subjectId) {
    return tokenCheck;
  }
  const tenantUuid = requireSuperAppTenantUuid(tenantId);
  if (tokenCheck.tenantUuid && tokenCheck.tenantUuid !== tenantUuid) {
    return { valid: false, reason: 'SUBJECT_TOKEN_TENANT_MISMATCH' };
  }
  return pgDriver.withTenantTransaction(tenantUuid, async (client) => {
    const revRes = await client.query<{ jti: string }>(
      `SELECT jti
         FROM public.subject_token_revocation
        WHERE tenant_id = $1::uuid AND jti = $2
        LIMIT 1`,
      [tenantUuid, tokenCheck.jti],
    );
    if (revRes.rows.length > 0) {
      return { valid: false, reason: 'SUBJECT_TOKEN_REVOKED' };
    }
    if (subjectType === 'owner') {
      const pwRes = await client.query<{ password_updated_at: string | Date | null }>(
        `SELECT password_updated_at
           FROM panoptesh_iam.owner_credential
          WHERE tenant_id = $1::uuid
            AND owner_id = $2
            AND is_active = true
          LIMIT 1`,
        [tenantUuid, tokenCheck.subjectId],
      );
      if (pwRes.rows.length === 0) {
        return { valid: false, reason: 'OWNER_ACCOUNT_DEACTIVATED' };
      }
      const pwUpdated = pwRes.rows[0]?.password_updated_at;
      if (pwUpdated && typeof tokenCheck.iatEpochSec === 'number') {
        const pwUpdatedSec = Math.floor(new Date(pwUpdated).getTime() / 1000);
        if (tokenCheck.iatEpochSec < pwUpdatedSec) {
          return { valid: false, reason: 'OWNER_PASSWORD_UPDATED_TOKEN_INVALIDATED' };
        }
      }
    }
    return tokenCheck;
  });
}

export type GuestOwnerSuperAppServer = http.Server;

// ============================================================================
// Service Worker & Web App Manifest Assets
// ============================================================================

export const PWA_MANIFEST_CONTENT = {
  name: 'Panoptes Guest & Co-Owner SuperApp',
  short_name: 'PanoptesSuperApp',
  description: 'Panoptes Resort Guest BLE Digital Key, Thermal Spa Booker & Devremülk Co-Owner Portal PWA',
  start_url: '/',
  display: 'standalone',
  background_color: '#F7F5F0',
  theme_color: '#1E4D45',
  icons: [
    {
      src: '/icons/icon-192.png',
      sizes: '192x192',
      type: 'image/png',
    },
    {
      src: '/icons/icon-512.png',
      sizes: '512x512',
      type: 'image/png',
    },
  ],
};

export const SERVICE_WORKER_JS_CONTENT = `// Panoptesh Guest & Co-Owner SuperApp Service Worker (v2 — network-only for authenticated HTML & APIs)
// Caching static manifest and resort maps only; never caches authenticated HTML pages or user PII
const CACHE_NAME = 'panoptesh-superapp-v3';
const OFFLINE_URLS = [
  '/manifest.webmanifest',
  '/certificates/owner-tapu-deed-kmk-634',
  '/credentials/ble-room-key-token',
  '/maps/campus-resort-map'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(OFFLINE_URLS).catch(() => {});
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(event.request).then((cached) =>
        cached ||
        fetch(event.request).then((response) => {
          if (response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
      )
    );
    return;
  }
  // NEVER serve cached HTML navigations or /api/* responses (prevents stale redirects & cross-session PII leaks)
  if (
    event.request.mode === 'navigate' ||
    reqUrl.pathname === '/' ||
    reqUrl.pathname.startsWith('/api/') ||
    reqUrl.pathname === '/login' ||
    reqUrl.pathname === '/logout' ||
    reqUrl.pathname === '/change-password' ||
    reqUrl.pathname === '/guest' ||
    reqUrl.pathname === '/thermal-spa' ||
    reqUrl.pathname === '/folio-checkout' ||
    reqUrl.pathname === '/owner-portal' ||
    reqUrl.pathname === '/rci-exchange' ||
    reqUrl.pathname === '/rci' ||
    reqUrl.pathname === '/general-assembly' ||
    reqUrl.pathname === '/genel-kurul'
  ) {
    event.respondWith(fetch(event.request));
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) => {
      return (
        cached ||
        fetch(event.request)
          .then((response) => {
            if (response.status === 200 && event.request.url.startsWith(self.location.origin)) {
              const clone = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
            }
            return response;
          })
          .catch(() => cached)
      );
    })
  );
});
`;

// ============================================================================
// HTML Document Renderer
// ============================================================================

export function renderGuestSuperAppDocumentHtml(options: {
  activePath: string;
  activeTabOverride?: 'DIGITAL_KEY' | 'THERMAL_SPA' | 'FOLIO_CHECKOUT' | 'OWNER_PORTAL' | 'ALL' | undefined;
  activeSubView?: 'OVERVIEW' | 'RCI_EXCHANGE' | 'GENERAL_ASSEMBLY' | undefined;
  sessionRole?: 'guest' | 'owner' | 'staff' | undefined;
  authenticatedSubjectId?: string | undefined;
  authenticatedDisplayName?: string | undefined;
  selectedContractId?: string | undefined;
  inRoomMenuItems?: readonly {
    readonly pluId: string;
    readonly pluCode: string;
    readonly itemName: string;
    readonly salePriceTry: string;
    readonly kdsStationCode: string;
    readonly remaining86Portions: number | null;
  }[];
  tenantId?: string | undefined;
  store?: LiveGuestOwnerSuperAppStore | undefined;
}): string {
  const tenantId = options.tenantId?.trim() ?? '';
  const sessionRole = options.sessionRole ?? 'staff';
  const allowOwnerUi = sessionRole !== 'guest';
  const store = options.store ?? getLiveGuestOwnerSuperAppStore(tenantId);
  const rawPath = options.activePath || '/';
  const [pathOnly, queryPart] = rawPath.split('?');
  const path = pathOnly || '/';

  let queryTab: string | undefined;
  let querySubView: string | undefined;
  if (queryPart) {
    const searchParams = new URLSearchParams(queryPart);
    const t = searchParams.get('tab');
    if (t) queryTab = t.toUpperCase();
    const sv = searchParams.get('subview');
    if (sv) querySubView = sv.toUpperCase();
  }

  let activeTab: 'DIGITAL_KEY' | 'THERMAL_SPA' | 'FOLIO_CHECKOUT' | 'OWNER_PORTAL' | 'ALL' = 'ALL';
  if (options.activeTabOverride) {
    activeTab = options.activeTabOverride;
  } else if (
    queryTab === 'DIGITAL_KEY' ||
    queryTab === 'THERMAL_SPA' ||
    queryTab === 'FOLIO_CHECKOUT' ||
    queryTab === 'OWNER_PORTAL' ||
    queryTab === 'ALL'
  ) {
    activeTab = queryTab;
  } else if (path === '/guest') {
    activeTab = 'DIGITAL_KEY';
  } else if (path === '/thermal-spa') {
    activeTab = 'THERMAL_SPA';
  } else if (path === '/folio-checkout') {
    activeTab = 'FOLIO_CHECKOUT';
  } else if (
    path === '/owner-portal' ||
    path === '/rci-exchange' ||
    path === '/rci' ||
    path === '/general-assembly' ||
    path === '/genel-kurul'
  ) {
    activeTab = 'OWNER_PORTAL';
  }

  let activeSubView: 'OVERVIEW' | 'RCI_EXCHANGE' | 'GENERAL_ASSEMBLY' = 'OVERVIEW';
  if (options.activeSubView) {
    activeSubView = options.activeSubView;
  } else if (
    querySubView === 'OVERVIEW' ||
    querySubView === 'RCI_EXCHANGE' ||
    querySubView === 'GENERAL_ASSEMBLY'
  ) {
    activeSubView = querySubView;
  } else if (path === '/general-assembly' || path === '/genel-kurul') {
    activeSubView = 'GENERAL_ASSEMBLY';
  } else if (path === '/rci-exchange' || path === '/rci') {
    activeSubView = 'RCI_EXCHANGE';
  }

  const firstRoomLabel = store.mobileCheckIns[0]?.unitNumber ?? '—';
  const guestDisplayName = options.authenticatedDisplayName || 'Valued Guest';
  const isVercelUnified = process.env['VERCEL'] === '1';
  const guestHomeHref = isVercelUnified ? '/guest' : '/';
  const guestLoginHref = isVercelUnified ? '/guest/login' : '/login';

  const vnode: VNode = (
    <div class="panoptesh-superapp-viewport" data-testid="panoptesh-superapp-viewport">
      {/* Unified 60px Warm Travertine Hospitality Top Bar */}
      <header class="superapp-top-shell neon-guest-header" data-testid="superapp-top-shell">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;">
          <a href={guestHomeHref} style="display:inline-flex;align-items:center;gap:8px;text-decoration:none;">
            <span style="width:9px;height:9px;border-radius:9999px;background:var(--accent-primary);display:inline-block;" />
            <span style="font-family:var(--font-display);font-weight:700;font-size:15px;letter-spacing:-0.01em;color:var(--text-primary);white-space:nowrap;">
              Panoptes Resort
            </span>
          </a>
          <span
            class="font-mono"
            style="font-size:12px;font-weight:600;padding:3px 9px;border-radius:9999px;background:var(--surface-2);color:var(--text-secondary);border:1px solid var(--border-hairline);white-space:nowrap;"
          >
            {firstRoomLabel}
          </span>
        </div>

        <nav class="neon-guest-desktop-nav" data-testid="superapp-nav-bar" style="display:flex;align-items:center;gap:4px;">
          <a href={guestHomeHref} class={`nav-link ${(path === '/' || path === guestHomeHref) && activeTab === 'ALL' ? 'active' : ''}`} data-testid="nav-link-home">
            My Stay
          </a>
          <a href="/guest" class={`nav-link ${path === '/guest' || activeTab === 'DIGITAL_KEY' ? 'active' : ''}`} data-testid="nav-link-guest">
            Door Key
          </a>
          <a href="/thermal-spa" class={`nav-link ${path === '/thermal-spa' || activeTab === 'THERMAL_SPA' ? 'active' : ''}`} data-testid="nav-link-spa">
            Spa &amp; Baths
          </a>
          <a href="/folio-checkout" class={`nav-link ${path === '/folio-checkout' || activeTab === 'FOLIO_CHECKOUT' ? 'active' : ''}`} data-testid="nav-link-folio">
            Folio
          </a>
          {allowOwnerUi && (
            <a
              href="/owner-portal"
              class={`nav-link ${
                path === '/owner-portal' ||
                path === '/rci-exchange' ||
                path === '/rci' ||
                path === '/general-assembly' ||
                path === '/genel-kurul'
                  ? 'active'
                  : ''
              }`}
              data-testid="nav-link-owner"
            >
              Ownership &amp; Tapu
            </a>
          )}
        </nav>

        <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
          <span class="neon-desktop-only" style="font-size:13px;font-weight:500;color:var(--text-secondary);white-space:nowrap;">
            {guestDisplayName}
          </span>
          <button
            type="button"
            class="theme-toggle-btn"
            data-action="toggle-theme"
            data-testid="theme-toggle-btn"
            aria-label="Toggle light and dark theme"
            title="Switch Light / Dark Theme"
          >
            <span class="theme-toggle-icon" aria-hidden="true">☾</span>
            <span class="theme-toggle-label">Dark</span>
          </button>
          <button
            type="button"
            class="nav-link"
            data-testid="superapp-logout-btn"
            data-action="superapp-logout"
            data-login-path={guestLoginHref}
            style="background:var(--surface-2);border:1px solid var(--border-subtle);color:var(--text-primary);padding:6px 12px;border-radius:var(--radius-sm);font-size:12.5px;font-weight:500;cursor:pointer;"
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* Main Screen */}
      {(() => {
        const pgSnap = (store as unknown as Record<string, unknown>)['livePgSuperAppSnapshot'] as
          | {
              spaSlots?: readonly {
                slot_id: string;
                slot_code: string;
                bath_name: string;
                time_window_label: string;
                duration_minutes: number;
                price_try: string;
                thermal_temp_c: string;
              }[];
              deedContracts?: readonly {
                ts_contract_id?: string;
                contract_no: string;
                annual_period_no: number;
                period_nights: number;
                tapu_unit_share_num: number;
                tapu_unit_share_den: number;
                contract_status: string;
                unit_id?: string | null;
                unit_number?: string | null;
              }[];
              aidatAccruals?: readonly {
                ts_contract_id?: string;
                due_date: string;
                principal_amount_try: string;
                paid_principal_try: string;
                simple_delay_comp_try?: string;
              }[];
              rentalPayouts?: readonly {
                ts_contract_id?: string;
                gross_room_revenue_try: string;
                operator_mgmt_share_try: string;
                gvk_stopaj_amount_try: string;
                net_bank_payout_try: string;
                mahsup_settlement_status?: string | null;
              }[];
              agendaItems?: readonly {
                agenda_code: string;
                resolution_title: string;
                quorum_requirement: string;
                resolution_status: string;
              }[];
            }
          | undefined;

        const liveBathSlots = (pgSnap?.spaSlots ?? []).map((s) => ({
          slotId: s.slot_code,
          bathName: s.bath_name,
          slotTime: s.time_window_label,
          thermalTempCelsius: s.thermal_temp_c,
          capacityPersons: 4,
          priceTry: Money.from(s.price_try || '0', 'TRY').amount.toFixed(2),
          isAvailable: true,
          mineralProfile: 'Geothermal Mineral Spring',
          amenities: ['Private Thermal Suite'],
        }));

        const liveOwnerDeeds = (pgSnap?.deedContracts ?? []).map((d) => ({
          contractId: d.ts_contract_id || d.contract_no,
          contractNo: d.contract_no || d.ts_contract_id || 'DEED',
          unitNumber: d.unit_number || d.unit_id || 'VILLA',
          periodCode: `Period ${d.annual_period_no}`,
          weekNumber: d.annual_period_no,
          periodNights: d.period_nights,
          deededShare: `${d.tapu_unit_share_num}/${d.tapu_unit_share_den} Share · ${d.period_nights} Nights`,
          arsaPayi: `${d.tapu_unit_share_num}/${d.tapu_unit_share_den}`,
          tapuStatus: d.contract_status as 'VERIFIED_OFFICIAL',
        }));

        const selectedContractId = options.selectedContractId?.trim() || undefined;
        const matchingSelectedDeed = selectedContractId
          ? (pgSnap?.deedContracts ?? []).find(
              (d) =>
                d.ts_contract_id === selectedContractId || d.contract_no === selectedContractId,
            )
          : undefined;
        const selectedContractUuid = matchingSelectedDeed?.ts_contract_id ?? selectedContractId;

        const firstDeed = matchingSelectedDeed ?? pgSnap?.deedContracts?.[0];
        const liveTapuSummary = firstDeed
          ? {
              periodCode: `Period ${firstDeed.annual_period_no}`,
              weekNumber: firstDeed.annual_period_no,
              deededShare: `${firstDeed.tapu_unit_share_num}/${firstDeed.tapu_unit_share_den} Share · ${firstDeed.period_nights} Nights`,
              arsaPayi: `${firstDeed.tapu_unit_share_num}/${firstDeed.tapu_unit_share_den}`,
              tapuStatus: firstDeed.contract_status as 'VERIFIED_OFFICIAL',
            }
          : undefined;

        const allAidatList = pgSnap?.aidatAccruals ?? [];
        const aidatList = selectedContractUuid
          ? allAidatList.filter((a) => !a.ts_contract_id || a.ts_contract_id === selectedContractUuid)
          : allAidatList;
        const liveAidatLedger =
          aidatList.length > 0
            ? (() => {
                let dueMoney = Money.zero('TRY');
                let paidMoney = Money.zero('TRY');
                let delayMoney = Money.zero('TRY');
                for (const a of aidatList) {
                  dueMoney = dueMoney.add(Money.from(a.principal_amount_try || '0', 'TRY'));
                  paidMoney = paidMoney.add(Money.from(a.paid_principal_try || '0', 'TRY'));
                  delayMoney = delayMoney.add(Money.from(a.simple_delay_comp_try || '0', 'TRY'));
                }
                const remainingDec = dueMoney.amount.minus(paidMoney.amount);
                const remainingMoney = remainingDec.gt(0) ? Money.from(remainingDec, 'TRY') : Money.zero('TRY');
                const latePenaltyPct = dueMoney.amount.gt(0)
                  ? `${delayMoney.amount.div(dueMoney.amount).mul(100).toFixed(1)}%`
                  : '0.0%';
                const yearParsed = parseInt((aidatList[0]?.due_date ?? '').slice(0, 4), 10);
                return {
                  fiscalYear: Number.isFinite(yearParsed) && yearParsed > 2000 ? yearParsed : new Date().getUTCFullYear(),
                  annualDuesDueTry: dueMoney.amount.toFixed(2),
                  paidDuesTry: paidMoney.amount.toFixed(2),
                  remainingBalanceTry: remainingMoney.amount.toFixed(2),
                  latePenaltyPercent: latePenaltyPct,
                };
              })()
            : undefined;

        const allPayoutList = pgSnap?.rentalPayouts ?? [];
        const payoutList = selectedContractUuid
          ? allPayoutList.filter((p) => !p.ts_contract_id || p.ts_contract_id === selectedContractUuid)
          : allPayoutList;
        const liveRentalPayout =
          payoutList.length > 0
            ? (() => {
                let grossMoney = Money.zero('TRY');
                let opFeeMoney = Money.zero('TRY');
                let stopajMoney = Money.zero('TRY');
                let netMoney = Money.zero('TRY');
                let allSettled = true;
                for (const p of payoutList) {
                  grossMoney = grossMoney.add(Money.from(p.gross_room_revenue_try || '0', 'TRY'));
                  opFeeMoney = opFeeMoney.add(Money.from(p.operator_mgmt_share_try || '0', 'TRY'));
                  stopajMoney = stopajMoney.add(Money.from(p.gvk_stopaj_amount_try || '0', 'TRY'));
                  netMoney = netMoney.add(Money.from(p.net_bank_payout_try || '0', 'TRY'));
                  const statusUpper = String(p.mahsup_settlement_status ?? '').toUpperCase();
                  if (statusUpper && statusUpper !== 'SETTLED') {
                    allSettled = false;
                  }
                }
                return {
                  grossIncomeTry: grossMoney.amount.toFixed(2),
                  operatorFeeTry: opFeeMoney.amount.toFixed(2),
                  stopajWithholdingTry: stopajMoney.amount.toFixed(2),
                  netPayoutTry: netMoney.amount.toFixed(2),
                  settlementStatus: (allSettled && netMoney.amount.gt(0) ? 'SETTLED' : 'PENDING_AUDIT') as 'SETTLED' | 'PENDING_AUDIT',
                };
              })()
            : undefined;

        const liveAgendaItems = (pgSnap?.agendaItems ?? []).map((a) => ({
          agendaCode: a.agenda_code,
          resolutionTitle: a.resolution_title,
          quorumRequirement: a.quorum_requirement,
          resolutionStatus: a.resolution_status,
        }));

        const firstCheckIn = store.mobileCheckIns[0];
        const filteredRciStatus = firstDeed?.contract_status
          ? firstDeed.contract_status
          : undefined;
        return (
          <GuestAndOwnerSuperAppScreen
            activeTab={allowOwnerUi ? activeTab : activeTab === 'OWNER_PORTAL' ? 'DIGITAL_KEY' : activeTab}
            activeSubView={allowOwnerUi ? activeSubView : 'OVERVIEW'}
            sessionRole={sessionRole}
            authenticatedSubjectId={options.authenticatedSubjectId}
            authenticatedDisplayName={options.authenticatedDisplayName}
            roomUnitCode={firstCheckIn?.unitNumber ?? 'Unassigned'}
            bathSlots={liveBathSlots}
            selectedContractId={selectedContractId}
            inRoomMenuItems={options.inRoomMenuItems ?? []}
            defaultBookingDate={getCurrentBusinessDate()}
            {...(liveTapuSummary ? { tapuSummary: liveTapuSummary } : {})}
            ownerDeeds={liveOwnerDeeds}
            {...(liveAidatLedger ? { aidatLedger: liveAidatLedger } : {})}
            {...(filteredRciStatus ? { rciExchangeStatus: filteredRciStatus } : {})}
            {...(liveRentalPayout ? { rentalPayout: liveRentalPayout } : {})}
            agendaItems={liveAgendaItems}
            tenantId={tenantId}
            liveState={store}
          />
        );
      })()}

      {/* Live Guest & Co-Owner Concierge & Support Requests */}
      <section
        data-testid="superapp-support-requests-section"
        data-superapp-support-section="true"
        class="superapp-card"
        style="max-width:1160px;width:calc(100% - 32px);margin:0 auto 24px;"
      >
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;border-bottom:1px solid var(--border-hairline);padding-bottom:12px;">
          <div>
            <h3 style="margin:0;font-family:var(--font-display);font-size:16px;font-weight:600;color:var(--text-primary);">
              Concierge &amp; Support Requests
            </h3>
            <p style="margin:3px 0 0;font-size:13px;color:var(--text-secondary);">
              Request housekeeping, extra towels, thermal spa assistance, or co-owner support.
            </p>
          </div>
          <button
            type="button"
            data-superapp-tickets-refresh="true"
            class="neon-btn-secondary"
          >
            Refresh
          </button>
        </div>

        <div
          data-superapp-tickets-banner="true"
          role="status"
          style="display:none;padding:10px 12px;border-radius:var(--radius-sm);font-size:13px;font-weight:500;"
        />

        <form
          data-superapp-ticket-form="true"
          data-testid="superapp-ticket-submit-form"
          style="display:grid;grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));gap:12px;background:var(--surface-2);border:1px solid var(--border-hairline);border-radius:var(--radius-md);padding:16px;"
        >
          <div class="neon-field">
            <label for="sa-ticket-category">Category</label>
            <select
              id="sa-ticket-category"
              name="categoryCode"
              defaultValue={activeTab === 'OWNER_PORTAL' ? 'DEVREMULK_SALES_LEAD' : 'GENERAL_SUPPORT'}
            >
              <option value="GENERAL_SUPPORT">Concierge &amp; General Support</option>
              <option value="HOUSEKEEPING">Housekeeping &amp; Room Amenities</option>
              <option value="REPAIR_CMMS">Suite Maintenance</option>
              <option value="FNB_DISSATISFACTION">Dining &amp; Room Service</option>
              <option value="SPA_MEDICAL">Thermal Spa &amp; Wellness</option>
              <option value="DEVREMULK_SALES_LEAD">Co-Owner Relations</option>
              <option value="BILLING_FINANCE_DISPUTE">Folio &amp; Billing Inquiry</option>
            </select>
          </div>
          <div class="neon-field">
            <label for="sa-ticket-subject">Subject</label>
            <input
              id="sa-ticket-subject"
              name="subject"
              type="text"
              required
              placeholder="e.g. Extra bathrobes, late checkout, spa booking"
            />
          </div>
          <div class="neon-field" style="grid-column:1 / -1;">
            <label for="sa-ticket-desc">Details</label>
            <textarea
              id="sa-ticket-desc"
              name="descriptionText"
              required
              rows={2}
              placeholder="Share any details so our resort team can assist promptly..."
            />
          </div>
          <div style="grid-column:1 / -1;display:flex;justify-content:flex-end;">
            <button
              type="submit"
              data-testid="superapp-ticket-submit-btn"
              class="neon-btn-primary"
              style="padding:9px 18px;min-height:40px;"
            >
              Send Request
            </button>
          </div>
        </form>

        <div data-superapp-tickets-list="true" data-testid="superapp-tickets-list" style="display:flex;flex-direction:column;gap:8px;">
          <div style="font-size:13px;color:var(--text-muted);text-align:center;padding:10px 0;">
            Loading your requests...
          </div>
        </div>
      </section>

      {/* Persistent Mobile Bottom Tab Bar (5 items: Stay, Key, Spa, Folio, Owner) */}
      <nav
        class="neon-bottom-nav"
        aria-label="Guest Navigation"
        style={allowOwnerUi ? 'grid-template-columns:repeat(5, minmax(0, 1fr));' : 'grid-template-columns:repeat(4, minmax(0, 1fr));'}
      >
        <a href={guestHomeHref} class={(path === '/' || path === '/guest') && activeTab === 'ALL' ? 'active' : ''}>
          <span>Stay</span>
        </a>
        <a href="/guest" class={path === '/guest' || activeTab === 'DIGITAL_KEY' ? 'active' : ''}>
          <span>Key</span>
        </a>
        <a href="/thermal-spa" class={path === '/thermal-spa' || activeTab === 'THERMAL_SPA' ? 'active' : ''}>
          <span>Spa</span>
        </a>
        <a href="/folio-checkout" class={path === '/folio-checkout' || activeTab === 'FOLIO_CHECKOUT' ? 'active' : ''}>
          <span>Folio</span>
        </a>
        {allowOwnerUi && (
          <a
            href="/owner-portal"
            class={
              path === '/owner-portal' ||
              path === '/rci-exchange' ||
              path === '/rci' ||
              path === '/general-assembly' ||
              path === '/genel-kurul' ||
              activeTab === 'OWNER_PORTAL'
                ? 'active'
                : ''
            }
          >
            <span>Owner</span>
          </a>
        )}
      </nav>
    </div>
  );

  const screenHtml = renderToHtml(vnode);

  return `<!DOCTYPE html>
<html lang="en" data-theme="travertine">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Panoptes · Guest &amp; Co-Owner Concierge</title>
  <link rel="manifest" href="/manifest.webmanifest" />
  <meta name="theme-color" content="#F7F5F0" />
  <script>(function(){try{var t=localStorage.getItem('panoptes_theme');if(t==='travertine'||t==='dusk'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();</script>
  ${renderHospitalityAssetHeadLinks()}
  <style>
    /* Warm Travertine Hospitality Light (:4103) */
    body {
      background: var(--bg-canvas);
      color: var(--text-primary);
      min-height: 100vh;
      padding: 0;
    }
    .panoptesh-superapp-viewport {
      width: 100%;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 0;
      padding-bottom: 72px;
    }
    .superapp-container {
      max-width: 1280px;
      width: 100%;
      margin: 0 auto;
      padding: 20px 24px 32px;
      background: transparent;
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .owner-portal-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }
    .btn-book-slot {
      max-width: 280px;
    }
    @media (max-width: 767px) {
      .owner-portal-grid {
        grid-template-columns: 1fr;
      }
    }
    .superapp-screen-shell {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .nav-link {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 7px 13px;
      border-radius: var(--radius-sm);
      font-weight: 500;
      font-size: 13px;
      color: var(--text-secondary);
      background: transparent;
      border: 1px solid transparent;
      transition: background-color 0.15s ease, color 0.15s ease;
    }
    .nav-link:hover {
      background: var(--surface-2);
      color: var(--text-primary);
    }
    .nav-link.active {
      background: var(--accent-primary-bg);
      color: var(--accent-primary);
      font-weight: 600;
    }
    .superapp-card {
      background: var(--surface-1);
      border: 1px solid var(--border-hairline);
      border-radius: var(--radius-lg);
      padding: 20px 22px;
      box-shadow: var(--shadow-card);
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .card-header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      border-bottom: 1px solid var(--border-hairline);
      padding-bottom: 12px;
    }
    .card-header h3 {
      margin: 0;
      font-family: var(--font-display);
      font-size: 16px;
      font-weight: 600;
      color: var(--text-primary);
    }
    .section-eyebrow {
      display: block;
      font-size: 12px;
      font-weight: 500;
      color: var(--text-muted);
      margin-bottom: 2px;
    }
    .hero-metrics-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    .hero-metric-box {
      background: var(--surface-1);
      border: 1px solid var(--border-hairline);
      border-radius: var(--radius-md);
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      box-shadow: var(--shadow-card);
    }
    .metric-label {
      font-size: 12px;
      font-weight: 500;
      color: var(--text-secondary);
    }
    .metric-value {
      font-family: var(--font-display);
      font-size: 20px;
      font-weight: 600;
      color: var(--text-primary);
      letter-spacing: -0.02em;
    }
    .metric-sub {
      font-size: 12px;
      color: var(--text-muted);
    }
    .bath-slots-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 12px;
    }
    .bath-slot-card,
    .deed-card,
    .assembly-card,
    .owner-grid-panel,
    .live-subpanel {
      background: var(--surface-2);
      border: 1px solid var(--border-hairline);
      border-radius: var(--radius-md);
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .btn-unlock-key,
    .btn-book-slot,
    .btn-express-checkout,
    .btn-owner-action,
    .btn-sm-action,
    [data-testid="rci-deposit-btn"] {
      background: var(--accent-primary);
      color: var(--tx-on-primary);
      border: 1px solid var(--accent-primary);
      border-radius: var(--radius-sm);
      padding: 10px 16px;
      min-height: 44px;
      font-size: 13.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-unlock-key:hover,
    .btn-book-slot:hover,
    .btn-express-checkout:hover,
    .btn-owner-action:hover,
    .btn-sm-action:hover,
    [data-testid="rci-deposit-btn"]:hover {
      background: var(--accent-primary-hv);
      border-color: var(--accent-primary-hv);
    }
    .promoted-subview-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 14px;
    }
    .folio-table-container {
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
    }
    .folio-table th {
      background: var(--surface-2);
      color: var(--text-secondary);
      font-size: 12px;
      font-weight: 500;
      padding: 9px 12px;
      text-align: left;
      border-bottom: 1px solid var(--border-subtle);
    }
    .folio-table td {
      padding: 10px 12px;
      border-bottom: 1px solid var(--border-hairline);
      font-size: 13px;
      color: var(--text-primary);
    }
    @media (max-width: 767px) {
      .superapp-container {
        padding: 12px 12px 20px;
        gap: 14px;
      }
      .superapp-card {
        padding: 16px;
      }
    }
  </style>
</head>
<body>
  ${screenHtml}
  ${renderHospitalityExternalScriptTag('guest-superapp')}
  <script>
    (function () {
      // Hydrate & submit Guest/Owner Support & Requests (GET/POST /api/superapp/tickets)
      (function initSuperAppSupportTickets() {
        var section = document.querySelector('[data-superapp-support-section="true"]');
        if (!section) return;
        var listEl = section.querySelector('[data-superapp-tickets-list="true"]');
        var bannerEl = section.querySelector('[data-superapp-tickets-banner="true"]');
        var formEl = section.querySelector('[data-superapp-ticket-form="true"]');
        var refreshBtn = section.querySelector('[data-superapp-tickets-refresh="true"]');

        function escHtml(s) {
          return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        }

        function showBanner(msg, isError) {
          if (!bannerEl) return;
          bannerEl.style.display = 'block';
          if (isError) {
            bannerEl.style.background = 'var(--status-alert-bg)';
            bannerEl.style.border = '1px solid rgba(158,51,43,0.35)';
            bannerEl.style.color = 'var(--status-alert-text)';
          } else {
            bannerEl.style.background = 'var(--status-ready-bg)';
            bannerEl.style.border = '1px solid rgba(27,94,67,0.35)';
            bannerEl.style.color = 'var(--status-ready-text)';
          }
          bannerEl.textContent = msg;
        }

        async function loadGuestTickets() {
          if (!listEl) return;
          try {
            var resp = await fetch('/api/superapp/tickets', { credentials: 'same-origin' });
            var data = await resp.json().catch(function () { return {}; });
            if (!resp.ok || !data.ok) {
              var errMsg = 'Unable to load support requests (' + resp.status + '): ' + ((data && (data.message || data.error)) || resp.statusText);
              showBanner(errMsg, true);
              listEl.innerHTML = '<div style="font-size: 0.8rem; color: var(--status-alert-text); text-align: center; padding: 8px 0;">' + escHtml(errMsg) + '</div>';
              return;
            }
            var rawTickets = Array.isArray(data.tickets) ? data.tickets : [];
            var visibleTickets = rawTickets.filter(function (t) { return t && t.is_guest_visible === true; });
            if (visibleTickets.length === 0) {
              listEl.innerHTML = '<div style="font-size: 0.82rem; color: var(--text-muted); text-align: center; padding: 10px 0;">You have no open support requests yet. Use the form above to contact our resort team.</div>';
              return;
            }
            listEl.innerHTML = visibleTickets.map(function (t) {
              var st = String(t.ticket_status || 'NEW');
              var whenStr = t.created_at ? new Date(t.created_at).toLocaleString() : '';
              var stColor = (st === 'RESOLVED' || st === 'VERIFIED_CLOSED') ? '#1B5E43' : (st === 'IN_PROGRESS' || st === 'ACKNOWLEDGED') ? '#1E4D45' : '#9A6B3B';
              return '<div data-testid="superapp-ticket-card-' + escHtml(t.ticket_no) + '" style="background: var(--surface-2); border: 1px solid var(--border-hairline); border-left: 4px solid ' + stColor + '; border-radius: 8px; padding: 10px 12px;">' +
                '<div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 4px;">' +
                  '<span class="font-mono" style="font-size: 0.78rem; font-weight: 700; color: var(--text-primary);">' + escHtml(t.ticket_no) + ' · ' + escHtml(t.category_code) + '</span>' +
                  '<span class="font-mono" style="font-size: 0.72rem; font-weight: 700; color: ' + stColor + ';">' + escHtml(st) + '</span>' +
                '</div>' +
                '<div style="font-size: 0.86rem; font-weight: 600; color: var(--text-primary);">' + escHtml(t.subject) + '</div>' +
                (t.description_text ? '<div style="font-size: 0.78rem; color: var(--text-secondary); margin-top: 2px;">' + escHtml(t.description_text) + '</div>' : '') +
                (t.resolution_summary ? '<div style="font-size: 0.78rem; color: var(--status-ok-text); margin-top: 4px;"><strong>Resolution:</strong> ' + escHtml(t.resolution_summary) + '</div>' : '') +
                (whenStr ? '<div class="font-mono" style="font-size: 0.7rem; color: var(--text-muted); margin-top: 4px;">Submitted: ' + escHtml(whenStr) + '</div>' : '') +
              '</div>';
            }).join('');
          } catch (err) {
            var netMsg = 'Network error loading support requests: ' + String(err);
            showBanner(netMsg, true);
            listEl.innerHTML = '<div style="font-size: 0.8rem; color: var(--status-alert-text); text-align: center; padding: 8px 0;">' + escHtml(netMsg) + '</div>';
          }
        }

        if (formEl) {
          formEl.addEventListener('submit', async function (ev) {
            ev.preventDefault();
            var submitBtn = formEl.querySelector('[data-testid="superapp-ticket-submit-btn"]');
            var fd = new FormData(formEl);
            var payload = {
              categoryCode: String(fd.get('categoryCode') || 'GENERAL_SUPPORT'),
              subject: String(fd.get('subject') || '').trim(),
              descriptionText: String(fd.get('descriptionText') || '').trim(),
              isGuestVisible: true
            };
            if (!payload.subject || !payload.descriptionText) return;
            if (submitBtn) submitBtn.disabled = true;
            try {
              var resp = await fetch('/api/superapp/tickets', {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });
              var data = await resp.json().catch(function () { return {}; });
              if (!resp.ok || !data.ok) {
                showBanner('Request failed (' + resp.status + '): ' + ((data && (data.message || data.error)) || resp.statusText), true);
                return;
              }
              var createdNo = (data.ticket && data.ticket.ticket_no) || 'SUBMITTED';
              showBanner('Request received! Tracking number: ' + createdNo + '. Our resort team has been notified.', false);
              formEl.reset();
              await loadGuestTickets();
            } catch (err) {
              showBanner('Network error submitting request: ' + String(err), true);
            } finally {
              if (submitBtn) submitBtn.disabled = false;
            }
          });
        }

        if (refreshBtn) {
          refreshBtn.addEventListener('click', function () {
            if (bannerEl) bannerEl.style.display = 'none';
            loadGuestTickets();
          });
        }

        loadGuestTickets();
      })();
    })();
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      });
    }
  </script>
</body>
</html>`;
}

// ============================================================================
// 5D Thermal Bath Turnaround & Official PDF 1.4 Statement Helpers
// ============================================================================

function computeTurnaroundWindow25m(slotWindow: string): string {
  const parts = slotWindow.split(/[-–]/).map((s) => s.trim());
  const endPart = parts[1] ?? parts[0] ?? '11:30';
  const hm = endPart.split(':');
  const hh = parseInt(hm[0] ?? '11', 10);
  const mm = parseInt(hm[1] ?? '30', 10);
  if (isNaN(hh) || isNaN(mm)) {
    return `${endPart} + 25m Hydro-Sanitization`;
  }
  const totalEndMinutes = hh * 60 + mm + 25;
  const remMinutes = totalEndMinutes % 60;
  const rawHours = (totalEndMinutes - remMinutes) / 60;
  const endHh = String(rawHours % 24).padStart(2, '0');
  const endMm = String(remMinutes).padStart(2, '0');
  return `${endPart} - ${endHh}:${endMm}`;
}

function parseSlotWindowMinutes(
  slotWindow: string,
  turnaroundMinutes = 25,
): { startMinutes: number; endMinutes: number; endWithTurnaroundMinutes: number } | null {
  const parts = slotWindow.split(/[-–]/).map((s) => s.trim());
  const startMatch = (parts[0] ?? '').match(/^(\d{1,2}):(\d{2})$/);
  const endMatch = (parts[1] ?? '').match(/^(\d{1,2}):(\d{2})$/);
  if (!startMatch || !endMatch) {
    return null;
  }
  const startMinutes = parseInt(startMatch[1]!, 10) * 60 + parseInt(startMatch[2]!, 10);
  let endMinutes = parseInt(endMatch[1]!, 10) * 60 + parseInt(endMatch[2]!, 10);
  if (endMinutes <= startMinutes) {
    endMinutes += 24 * 60;
  }
  return {
    startMinutes,
    endMinutes,
    endWithTurnaroundMinutes: endMinutes + turnaroundMinutes,
  };
}

function doThermalSlotsOverlapWithTurnaround(
  slotA: string,
  slotB: string,
  turnaroundMinutes = 25,
): boolean {
  const parsedA = parseSlotWindowMinutes(slotA, turnaroundMinutes);
  const parsedB = parseSlotWindowMinutes(slotB, turnaroundMinutes);
  if (!parsedA || !parsedB) {
    return slotA.trim() === slotB.trim();
  }
  return (
    parsedA.startMinutes < parsedB.endWithTurnaroundMinutes &&
    parsedB.startMinutes < parsedA.endWithTurnaroundMinutes
  );
}

export function buildSuperAppStatementPdf14(
  docType: string,
  store: LiveGuestOwnerSuperAppStore,
): Buffer {
  const normalizedType = docType.toUpperCase();
  const latestCheckIn = store.mobileCheckIns[store.mobileCheckIns.length - 1];
  const latestDeed = store.ownerTapuDeeds[0];
  const latestMahsup = store.aidatMahsupStatements[store.aidatMahsupStatements.length - 1];

  const titleByType: Record<string, string> = {
    GUEST_FOLIO: 'PANOPTESH HOTEL & RESORT - ITEMIZED GUEST FOLIO & E-ARSIV STATEMENT',
    GIDER_PUSULASI_041:
      'VUK ART. 234 GIDER PUSULASI & GVK ART. 94 (CODE 041) 20% STOPAJ STATEMENT',
    TAPU_DEED_SUMMARY:
      'T.C. TAPU VE KADASTRO (TKGM) - LAW 634 KMK ART. 57/59 DEVREMÜLK TAPU DEED SUMMARY',
    GENERAL_ASSEMBLY_BALLOT:
      'LAW 634 KMK ART. 31 KAT MALİKLERİ GENEL KURULU PROXY & BALLOT STATEMENT',
  };

  const title =
    titleByType[normalizedType] ??
    `PANOPTESH HOTEL & RESORT - OFFICIAL SUPERAPP STATEMENT (${normalizedType})`;

  const lines: string[] = [
    `Document Type: ${normalizedType} | Tenant: ${store.tenantId} | Revision: #${store.revision}`,
    `Encoding: WINANSI_TR_ISO8859_9_DIFFERENCES (/BaseEncoding /WinAnsiEncoding + Turkish ISO-8859-9 /Differences)`,
    `Guest / Co-Owner: ${latestCheckIn?.guestName ?? 'N/A'} | Assigned Unit: ${latestCheckIn?.unitNumber ?? 'N/A'}`,
    `Law 634 KMK Tapu Deed Summary: Period ${latestDeed ? `DÖNEM-K-${latestDeed.annualPeriodNumber}` : 'N/A'} (${latestDeed?.periodDurationDays ?? 0} Gün) | ${latestDeed?.unitShare ?? 'N/A'} Müstakil Tapu Payı | ${latestDeed?.arsaPayi ?? 'N/A'} Arsa Payı`,
    `Active Tapu Deed Record: ${latestDeed?.deedId ?? 'NONE'} | Share: ${latestDeed?.unitShare ?? 'N/A'} | Arsa Payı: ${latestDeed?.arsaPayi ?? 'N/A'} | Status: ${latestDeed?.rciSpacebankStatus ?? 'HOME_RESORT'}`,
    `GVK Art. 94 20% Stopaj Gider Pusulası (Code 041): Doc ${latestMahsup?.giderPusulasiDocNo ?? 'NONE'} | Gross: ${latestMahsup?.grossRentalShareTry ?? '0.00'} TRY | Stopaj (20%): -${latestMahsup?.stopajWithholding20PctTry ?? '0.00'} TRY | Aidat Offset: -${latestMahsup?.aidatOffsetTry ?? '0.00'} TRY | Net Payout: ${latestMahsup?.netPayoutTry ?? '0.00'} TRY`,
    `--------------------------------------------------------------------------------`,
    `LIVE GUEST FOLIO LINES (Balance: ${store.folioBalanceTry} TRY):`,
  ];

  for (const item of store.folioItems) {
    lines.push(
      `  * ${item.date} | ${item.outlet} | ${item.description} | ${item.netAmountTry} TRY (${item.taxNote ?? '10% KDV'})`,
    );
  }

  if (store.bathBookings.length > 0) {
    lines.push(`5D THERMAL FAMILY BATH BOOKINGS (${store.bathBookings.length}):`);
    for (const b of store.bathBookings) {
      lines.push(
        `  * ${b.bookingId} | ${b.bathSuiteId} (${b.suiteName}) | Slot: ${b.slotWindow} | Turnaround: ${b.turnaroundMinutes}m (${b.turnaroundWindow}) | Charged: ${b.priceTry} TRY`,
      );
    }
  }

  if (store.assemblyBallots.length > 0) {
    lines.push(`LAW 634 KMK ART. 31 GENERAL ASSEMBLY BALLOTS (${store.assemblyBallots.length}):`);
    for (const ballot of store.assemblyBallots) {
      lines.push(
        `  * ${ballot.ballotId} | Resolution: ${ballot.resolutionId} | Voter: ${ballot.voterOwnerId} | Vote: ${ballot.vote} | EffectiveVotes: ${ballot.EffectiveVotesCount} | 1/3 Capped: ${ballot.cappedAtOneThird} | Board İbra Excluded: ${ballot.boardIbraExcluded}`,
      );
    }
  }

  return compileStructuredPdf14Binary(title, lines);
}

// ============================================================================
// Request Body Parser
// ============================================================================

async function parseRequestBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk: Buffer | string) => {
      body += chunk.toString();
      if (body.length > 1e6) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      const trimmed = body.trim();
      if (!trimmed) {
        resolve({});
        return;
      }
      const contentType = req.headers['content-type'] ?? '';
      if (contentType.includes('application/json')) {
        try {
          resolve(JSON.parse(trimmed) as Record<string, unknown>);
        } catch (e) {
          reject(e);
        }
      } else if (contentType.includes('application/x-www-form-urlencoded')) {
        const params = new URLSearchParams(trimmed);
        const result: Record<string, unknown> = {};
        for (const [key, val] of params.entries()) {
          result[key] = val;
        }
        resolve(result);
      } else {
        try {
          resolve(JSON.parse(trimmed) as Record<string, unknown>);
        } catch {
          const params = new URLSearchParams(trimmed);
          const result: Record<string, unknown> = {};
          for (const [key, val] of params.entries()) {
            result[key] = val;
          }
          resolve(result);
        }
      }
    });
    req.on('error', reject);
  });
}

function safeJsonStringify(data: unknown): string {
  return JSON.stringify(data, (_key, val) => {
    if (typeof val === 'bigint') {
      return val.toString();
    }
    if (val && typeof val === 'object' && 'numerator' in val && 'denominator' in val) {
      return (val as { toString: () => string }).toString();
    }
    return val;
  });
}

// ============================================================================
// Server Factory
// ============================================================================

const SUPERAPP_BRIDGE_IT_ADMIN_ROLES = new Set([
  'SUPERADMIN',
  'SUPER_ADMIN',
  'SYSTEM_ADMIN',
  'IT_ADMIN',
  'PROPERTY_IT_MANAGER',
  'GENERAL_MANAGER',
  'D01_GENERAL_MANAGER',
  'D01_PLATFORM_SYSTEM_ADMINISTRATOR',
  'D20_PROPERTY_IT_MANAGER',
]);

function isMetadataOrPrivateBridgeHost(hostnameRaw: string): { isMetadata: boolean; isPrivateOrLocal: boolean } {
  const host = hostnameRaw.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === '169.254.169.254' ||
    host.startsWith('169.254.') ||
    host === 'metadata.google.internal' ||
    host === 'metadata' ||
    host.endsWith('.metadata.internal')
  ) {
    return { isMetadata: true, isPrivateOrLocal: true };
  }
  const isLoopbackOrPrivate =
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '::' ||
    host.startsWith('127.') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('fc') ||
    host.startsWith('fd') ||
    host.startsWith('fe80:') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    !host.includes('.');
  return { isMetadata: false, isPrivateOrLocal: isLoopbackOrPrivate };
}

function validateAllowedBridgeUrl(
  rawUrl: string,
  initialBridgeUrl?: string,
): { valid: true; normalizedUrl: string } | { valid: false; reason: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, reason: 'EMPTY_BRIDGE_URL' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: 'MALFORMED_BRIDGE_URL' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, reason: 'UNSUPPORTED_BRIDGE_PROTOCOL' };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'CREDENTIALS_NOT_ALLOWED_IN_BRIDGE_URL' };
  }
  const hostCheck = isMetadataOrPrivateBridgeHost(parsed.hostname);
  if (hostCheck.isMetadata) {
    return { valid: false, reason: 'SSRF_METADATA_IP_BLOCKED' };
  }

  const allowlistedOrigins = new Set<string>();
  const explicitlyLocalTrustedOrigins = new Set<string>();
  const addAllowedCandidate = (candidate: string | undefined, allowLocal: boolean): void => {
    if (!candidate || !candidate.trim()) return;
    const withScheme = /^https?:\/\//i.test(candidate.trim())
      ? candidate.trim()
      : `https://${candidate.trim()}`;
    try {
      const u = new URL(withScheme);
      allowlistedOrigins.add(u.origin);
      if (allowLocal) explicitlyLocalTrustedOrigins.add(u.origin);
    } catch {
      // Ignore malformed env origin entry
    }
  };
  for (const entry of (process.env['PANOPTESH_BRIDGE_ALLOWLIST'] ?? '').split(',')) {
    addAllowedCandidate(entry, true);
  }
  addAllowedCandidate(initialBridgeUrl, true);
  addAllowedCandidate(process.env['PUBLIC_APP_URL'], false);
  addAllowedCandidate(process.env['VERCEL_PROJECT_PRODUCTION_URL'], false);

  if (hostCheck.isPrivateOrLocal && !explicitlyLocalTrustedOrigins.has(parsed.origin)) {
    return { valid: false, reason: 'SSRF_PRIVATE_OR_LOCAL_IP_BLOCKED' };
  }
  if (!allowlistedOrigins.has(parsed.origin)) {
    return { valid: false, reason: 'BRIDGE_URL_NOT_ALLOWLISTED' };
  }
  if (parsed.protocol !== 'https:' && !explicitlyLocalTrustedOrigins.has(parsed.origin)) {
    return { valid: false, reason: 'BRIDGE_URL_REQUIRES_HTTPS' };
  }
  return { valid: true, normalizedUrl: parsed.toString().replace(/\/+$/, '') };
}

export function createGuestOwnerSuperAppServer(
  options?: GuestOwnerSuperAppServerOptions,
): GuestOwnerSuperAppServer {
  const defaultTenantId = options?.tenantId?.trim() ?? '';
  const initialPortalBridgeUrl: string | undefined = options?.portalBridgeUrl;
  let currentPortalBridgeUrl: string | undefined = options?.portalBridgeUrl;
  const bridgeEventsEmitted: CrossAppMutationPayload[] = [];

  const pgPersistenceEnabled = options?.enablePostgresWriteThrough !== false;
  const pgDriver: PostgresPoolSqlDriver | undefined = pgPersistenceEnabled
    ? (options?.pgDriver ?? getSharedPostgresPoolDriver())
    : undefined;
  const _pgWriteThrough =
    options?.pgAdapter ??
    (pgPersistenceEnabled && !options?.pgDriver ? new LivePostgresWriteThroughAdapter() : undefined);
  void _pgWriteThrough;

  const hydratedTenants = new Set<string>();
  const hydratePromises = new Map<string, Promise<void>>();
  const guestLoginAttempts = new Map<string, { count: number; lockedUntilMs: number }>();
  const ownerResetPhoneCooldown = new Map<string, number>(); // key -> cooldownUntilMs (1 req / 15 min)
  const ownerResetIpWindow = new Map<string, number[]>(); // ip -> timestamps within 15 min

  // Wave-5 Sprint 01 (W5-1.3): PostgreSQL-backed atomic rate-limit helpers (public.superapp_rate_limit_bucket)
  async function checkGuestLoginLockoutSec(
    activeTenantId: string,
    keys: readonly string[],
    nowMs: number,
  ): Promise<number | null> {
    if (pgDriver) {
      const tenantUuid = requireSuperAppTenantUuid(activeTenantId);
      const prefixedKeys = keys.map((k) => `GUEST_LOGIN:${k}`);
      const res = await pgDriver.withTenantTransaction(tenantUuid, async (client) =>
        client.query<{ locked_until_ms: string }>(
          `SELECT (EXTRACT(EPOCH FROM locked_until) * 1000)::bigint::text AS locked_until_ms
             FROM public.superapp_rate_limit_bucket
            WHERE tenant_id = $1::uuid
              AND bucket_kind = 'GUEST_LOGIN_ATTEMPT'
              AND bucket_key = ANY($2::text[])
              AND locked_until IS NOT NULL
              AND locked_until > NOW()`,
          [tenantUuid, prefixedKeys],
        ),
      );
      if (res.rows.length > 0) {
        const maxLockedMs = Math.max(...res.rows.map((r) => Number(r.locked_until_ms) || 0));
        if (maxLockedMs > nowMs) {
          return Math.max(1, Math.ceil((maxLockedMs - nowMs) / 1000));
        }
      }
      return null;
    }
    for (const rk of keys) {
      const rec = guestLoginAttempts.get(rk);
      if (rec && rec.lockedUntilMs > nowMs) {
        return Math.max(1, Math.ceil((rec.lockedUntilMs - nowMs) / 1000));
      }
    }
    return null;
  }

  async function recordGuestLoginFailureAsync(
    activeTenantId: string,
    entries: readonly (string | { readonly key: string; readonly maxAttempts: number })[],
    nowMs: number,
  ): Promise<void> {
    const normalized = entries.map((e) =>
      typeof e === 'string' ? { key: e, maxAttempts: GUEST_LOGIN_MAX_ATTEMPTS } : e,
    );
    if (pgDriver) {
      const tenantUuid = requireSuperAppTenantUuid(activeTenantId);
      await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
        for (const { key: rk, maxAttempts } of normalized) {
          const bucketKey = `GUEST_LOGIN:${rk}`;
          await client.query(
            `INSERT INTO public.superapp_rate_limit_bucket (
               bucket_key, tenant_id, bucket_kind, attempt_count, window_started_at, locked_until, updated_at
             ) VALUES (
               $1, $2::uuid, 'GUEST_LOGIN_ATTEMPT', 1, NOW(),
               CASE WHEN 1 >= $3 THEN NOW() + ($4::bigint * INTERVAL '1 millisecond') ELSE NULL END,
               NOW()
             )
             ON CONFLICT (bucket_key) DO UPDATE SET
               attempt_count = CASE
                 WHEN superapp_rate_limit_bucket.locked_until IS NOT NULL
                  AND superapp_rate_limit_bucket.locked_until <= NOW()
                   THEN 1
                 ELSE superapp_rate_limit_bucket.attempt_count + 1
               END,
               window_started_at = CASE
                 WHEN superapp_rate_limit_bucket.locked_until IS NOT NULL
                  AND superapp_rate_limit_bucket.locked_until <= NOW()
                   THEN NOW()
                 ELSE superapp_rate_limit_bucket.window_started_at
               END,
               locked_until = CASE
                 WHEN (CASE
                         WHEN superapp_rate_limit_bucket.locked_until IS NOT NULL
                          AND superapp_rate_limit_bucket.locked_until <= NOW()
                           THEN 1
                         ELSE superapp_rate_limit_bucket.attempt_count + 1
                       END) >= $3
                   THEN NOW() + ($4::bigint * INTERVAL '1 millisecond')
                 ELSE NULL
               END,
               updated_at = NOW()`,
            [bucketKey, tenantUuid, maxAttempts, GUEST_LOGIN_LOCKOUT_MS],
          );
        }
      });
      return;
    }
    for (const { key: rk, maxAttempts } of normalized) {
      const prev = guestLoginAttempts.get(rk);
      const nextCount = prev && prev.lockedUntilMs <= nowMs ? prev.count + 1 : (prev?.count ?? 0) + 1;
      guestLoginAttempts.set(rk, {
        count: nextCount,
        lockedUntilMs: nextCount >= maxAttempts ? nowMs + GUEST_LOGIN_LOCKOUT_MS : 0,
      });
    }
  }

  async function clearGuestLoginAttemptsAsync(
    activeTenantId: string,
    keys: readonly string[],
  ): Promise<void> {
    for (const rk of keys) {
      guestLoginAttempts.delete(rk);
    }
    if (pgDriver) {
      const tenantUuid = requireSuperAppTenantUuid(activeTenantId);
      const prefixedKeys = keys.map((k) => `GUEST_LOGIN:${k}`);
      await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
        await client.query(
          `DELETE FROM public.superapp_rate_limit_bucket
            WHERE tenant_id = $1::uuid
              AND bucket_kind = 'GUEST_LOGIN_ATTEMPT'
              AND bucket_key = ANY($2::text[])`,
          [tenantUuid, prefixedKeys],
        );
      });
    }
  }

  async function checkAndConsumeOwnerResetRateLimitAsync(
    activeTenantId: string,
    phoneCooldownKey: string,
    resetClientIp: string,
    nowResetMs: number,
  ): Promise<{ allowed: true } | { allowed: false; retryAfterSec: number; reason: 'PHONE' | 'IP' }> {
    if (pgDriver) {
      const tenantUuid = requireSuperAppTenantUuid(activeTenantId);
      const phoneBucketKey = `OWNER_RESET_PHONE:${phoneCooldownKey}`;
      const ipBucketKey = `OWNER_RESET_IP:${activeTenantId}:${resetClientIp}`;
      return pgDriver.withTenantTransaction(tenantUuid, async (client) => {
        const phoneCheck = await client.query<{ locked_until_ms: string }>(
          `SELECT (EXTRACT(EPOCH FROM locked_until) * 1000)::bigint::text AS locked_until_ms
             FROM public.superapp_rate_limit_bucket
            WHERE tenant_id = $1::uuid
              AND bucket_key = $2
              AND locked_until IS NOT NULL
              AND locked_until > NOW()`,
          [tenantUuid, phoneBucketKey],
        );
        if (phoneCheck.rows.length > 0) {
          const lockedMs = Number(phoneCheck.rows[0]!.locked_until_ms) || nowResetMs + OWNER_RESET_COOLDOWN_MS;
          return {
            allowed: false as const,
            retryAfterSec: Math.max(1, Math.ceil((lockedMs - nowResetMs) / 1000)),
            reason: 'PHONE' as const,
          };
        }

        const ipCheck = await client.query<{ attempt_count: number; window_started_ms: string }>(
          `SELECT attempt_count,
                  (EXTRACT(EPOCH FROM window_started_at) * 1000)::bigint::text AS window_started_ms
             FROM public.superapp_rate_limit_bucket
            WHERE tenant_id = $1::uuid
              AND bucket_key = $2`,
          [tenantUuid, ipBucketKey],
        );
        const ipRow = ipCheck.rows[0];
        if (ipRow) {
          const windowStartedMs = Number(ipRow.window_started_ms) || 0;
          if (nowResetMs - windowStartedMs < OWNER_RESET_COOLDOWN_MS && ipRow.attempt_count >= 5) {
            return {
              allowed: false as const,
              retryAfterSec: Math.max(1, Math.ceil((windowStartedMs + OWNER_RESET_COOLDOWN_MS - nowResetMs) / 1000)),
              reason: 'IP' as const,
            };
          }
        }

        await client.query(
          `INSERT INTO public.superapp_rate_limit_bucket (
             bucket_key, tenant_id, bucket_kind, attempt_count, window_started_at, locked_until, updated_at
           ) VALUES (
             $1, $2::uuid, 'OWNER_RESET_PHONE_COOLDOWN', 1, NOW(),
             NOW() + ($3::bigint * INTERVAL '1 millisecond'), NOW()
           )
           ON CONFLICT (bucket_key) DO UPDATE SET
             attempt_count = superapp_rate_limit_bucket.attempt_count + 1,
             window_started_at = NOW(),
             locked_until = NOW() + ($3::bigint * INTERVAL '1 millisecond'),
             updated_at = NOW()`,
          [phoneBucketKey, tenantUuid, OWNER_RESET_COOLDOWN_MS],
        );

        await client.query(
          `INSERT INTO public.superapp_rate_limit_bucket (
             bucket_key, tenant_id, bucket_kind, attempt_count, window_started_at, locked_until, updated_at
           ) VALUES (
             $1, $2::uuid, 'OWNER_RESET_IP_WINDOW', 1, NOW(), NULL, NOW()
           )
           ON CONFLICT (bucket_key) DO UPDATE SET
             attempt_count = CASE
               WHEN (NOW() - superapp_rate_limit_bucket.window_started_at) >= ($3::bigint * INTERVAL '1 millisecond')
                 THEN 1
               ELSE superapp_rate_limit_bucket.attempt_count + 1
             END,
             window_started_at = CASE
               WHEN (NOW() - superapp_rate_limit_bucket.window_started_at) >= ($3::bigint * INTERVAL '1 millisecond')
                 THEN NOW()
               ELSE superapp_rate_limit_bucket.window_started_at
             END,
             locked_until = CASE
               WHEN (CASE
                       WHEN (NOW() - superapp_rate_limit_bucket.window_started_at) >= ($3::bigint * INTERVAL '1 millisecond')
                         THEN 1
                       ELSE superapp_rate_limit_bucket.attempt_count + 1
                     END) >= 5
                 THEN (CASE
                         WHEN (NOW() - superapp_rate_limit_bucket.window_started_at) >= ($3::bigint * INTERVAL '1 millisecond')
                           THEN NOW()
                         ELSE superapp_rate_limit_bucket.window_started_at
                       END) + ($3::bigint * INTERVAL '1 millisecond')
               ELSE NULL
             END,
             updated_at = NOW()`,
          [ipBucketKey, tenantUuid, OWNER_RESET_COOLDOWN_MS],
        );

        return { allowed: true as const };
      });
    }

    const phoneLockedUntil = ownerResetPhoneCooldown.get(phoneCooldownKey) ?? 0;
    if (phoneLockedUntil > nowResetMs) {
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((phoneLockedUntil - nowResetMs) / 1000)),
        reason: 'PHONE',
      };
    }
    const recentIpHits = (ownerResetIpWindow.get(resetClientIp) ?? []).filter(
      (ts) => nowResetMs - ts < OWNER_RESET_COOLDOWN_MS,
    );
    if (recentIpHits.length >= 5) {
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((recentIpHits[0]! + OWNER_RESET_COOLDOWN_MS - nowResetMs) / 1000)),
        reason: 'IP',
      };
    }
    ownerResetPhoneCooldown.set(phoneCooldownKey, nowResetMs + OWNER_RESET_COOLDOWN_MS);
    recentIpHits.push(nowResetMs);
    ownerResetIpWindow.set(resetClientIp, recentIpHits);
    return { allowed: true };
  }

  function resolveClientIp(req: IncomingMessage): string {
    const xff = typeof req.headers['x-forwarded-for'] === 'string' ? req.headers['x-forwarded-for'].split(',')[0]?.trim() : '';
    return xff || req.socket.remoteAddress || 'unknown';
  }

  async function ensureSuperAppHydratedFromPostgres(activeTenantId: string): Promise<void> {
    if (!pgDriver) return;
    let p = hydratePromises.get(activeTenantId);
    if (!p) {
      p = (async () => {
        const store = getLiveGuestOwnerSuperAppStore(activeTenantId);
        const [canonical, pgReservations, pgSuperAppSnap] = await Promise.all([
          loadSuperAppCanonicalStateAsync(pgDriver, activeTenantId).catch(() => ({ checkIns: [], netLedgerChargesTry: '0' })),
          new ReservationLifecycleRepository(pgDriver).listReservations(activeTenantId, 100).catch(() => []),
          new CorePmsOperationsRepository(pgDriver).getGuestSuperAppLiveSnapshot(activeTenantId).catch(() => null),
        ]);
        if (pgSuperAppSnap) {
          // Wave-4 Sprint 01 (W4-1.1): NEVER cache guest card tokens or owner deeds/Aidat/payouts onto shared store!
          (store as unknown as Record<string, unknown>)['livePgSuperAppSnapshot'] = {
            spaSlots: pgSuperAppSnap.spaSlots,
            agendaItems: pgSuperAppSnap.agendaItems,
            deedContracts: [],
            aidatAccruals: [],
            rentalPayouts: [],
          };
        }
        if (pgReservations.length > 0) {
          store.mobileCheckIns = pgReservations
            .filter((r) => r.reservation_status === 'CONFIRMED' || r.reservation_status === 'CHECKED_IN')
            .map((r) => ({
              reservationId: r.pnr_code,
              guestName: `${r.guest_first_name} ${r.guest_last_name}`.trim(),
              unitNumber: r.unit_number || 'UNASSIGNED',
              status: r.reservation_status === 'CHECKED_IN' ? 'BLE_KEY_ISSUED' : 'PENDING_FRONT_DESK_ENCODER',
              bleKeyTokenId: r.reservation_status === 'CHECKED_IN' ? `BLE-${r.pnr_code}` : null,
              checkInTimeIso: r.created_at,
            }));
        } else {
          for (const ci of canonical.checkIns) {
            if (!store.mobileCheckIns.some((m) => m.reservationId === ci.reservationId)) {
              store.mobileCheckIns.push({
                reservationId: ci.reservationId,
                guestName: ci.guestName,
                unitNumber: ci.unitNumber,
                status: 'PENDING_FRONT_DESK_ENCODER',
                bleKeyTokenId: null,
                checkInTimeIso: new Date().toISOString(),
              });
            }
          }
        }
        const netChargesDec = new Decimal(canonical.netLedgerChargesTry || '0');
        if (netChargesDec.gt(0) && !hydratedTenants.has(activeTenantId)) {
          const baseBalDec = new Decimal(store.folioBalanceTry || '0');
          store.folioBalanceTry = baseBalDec.plus(netChargesDec).toFixed(2);
        }
        hydratedTenants.add(activeTenantId);
      })().finally(() => {
        hydratePromises.delete(activeTenantId);
      });
      hydratePromises.set(activeTenantId, p);
    }
    await p;
  }

  const BRIDGE_EVENT_PII_KEYS = new Set([
    'bleKeyToken',
    'pnrCode',
    'guestName',
    'roomNumber',
    'voterName',
    'rawSharesOwned',
    'maskedPan',
    'tckn',
    'passportNo',
  ]);
  const MAX_BRIDGE_EVENTS_RING_BUFFER = 500;

  async function emitCrossAppBridgeEvent(
    eventType: string,
    payload: Record<string, unknown>,
    activeTenantId: string = defaultTenantId,
  ): Promise<void> {
    const sanitizedPayload: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(payload)) {
      if (!BRIDGE_EVENT_PII_KEYS.has(k)) {
        sanitizedPayload[k] = v;
      }
    }
    const event: CrossAppMutationPayload = {
      eventId: `EVT-SUPERAPP-${Date.now().toString(36).toUpperCase()}-${bridgeEventsEmitted.length + 1}`,
      sourceApp: 'guest-owner-superapp',
      eventType,
      tenantId: activeTenantId,
      occurredAtIso: new Date().toISOString(),
      payload: sanitizedPayload,
    };
    if (bridgeEventsEmitted.length >= MAX_BRIDGE_EVENTS_RING_BUFFER) {
      bridgeEventsEmitted.splice(0, bridgeEventsEmitted.length - (MAX_BRIDGE_EVENTS_RING_BUFFER - 1));
    }
    bridgeEventsEmitted.push(event);

    if (options?.onCrossAppMutation) {
      await options.onCrossAppMutation(event);
    }

    if (currentPortalBridgeUrl) {
      const targetUrl = `${currentPortalBridgeUrl.replace(/\/+$/, '')}/api/bridge/cross-app-event`;
      const rawPayload = safeJsonStringify(event);
      const bridgeSecret =
        options?.bridgeHmacSecret ?? process.env['PANOPTESH_BRIDGE_HMAC_SECRET'];
      const sigHeaders: Record<string, string> = bridgeSecret
        ? { ...signBridgeEventWithHeaders(rawPayload, bridgeSecret) }
        : {};
      await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...sigHeaders,
        },
        body: rawPayload,
      }).catch(() => {});
    }
  }

  const pgSessionStore = new PostgresStaffSessionStore(pgDriver ?? getSharedPostgresPoolDriver());
  const resolveAllowedCorsOrigin = (req: IncomingMessage): string | null => {
    const origin = req.headers.origin;
    if (!origin || typeof origin !== 'string') return null;
    const configured = process.env['PANOPTESH_ALLOWED_ORIGINS']
      ?.split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const allowed = new Set<string>(
      configured && configured.length > 0
        ? configured
        : [
            'http://127.0.0.1:4100',
            'http://127.0.0.1:4101',
            'http://127.0.0.1:4102',
            'http://127.0.0.1:4103',
            'http://localhost:4100',
            'http://localhost:4101',
            'http://localhost:4102',
            'http://localhost:4103',
          ],
    );
    if (req.headers.host) {
      allowed.add(`http://${req.headers.host}`);
      allowed.add(`https://${req.headers.host}`);
    }
    return allowed.has(origin) ? origin : null;
  };

  const server = http.createServer(async (req: IncomingMessage, res: ServerResponse) => {
    // 1. Strict Origin-Allowlisted CORS Headers
    const allowedCorsOrigin = resolveAllowedCorsOrigin(req);
    if (allowedCorsOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowedCorsOrigin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, X-Session-Token, X-Actor-Context, X-Actor-Signature, X-Guest-Stay-Token, X-Owner-Deed-Token',
    );

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    try {
      const parsedUrl = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
      const pathname = parsedUrl.pathname;

      if (tryServeStaticUiAsset(req, res, pathname, 'guest-superapp')) {
        return;
      }
      const tenantId = parsedUrl.searchParams.get('tenantId') || (req.headers['x-tenant-id'] as string) || defaultTenantId;
      const store = getLiveGuestOwnerSuperAppStore(tenantId);

      // Auth & subject token verification (unconditional on /api/*)
      const sessionSecret = options?.sessionHmacSecret ?? process.env['PANOPTESH_SESSION_HMAC_SECRET'];
      let staffActor: ActorContext | null = null;
      let staffAuthValid = false;

      const actorCtxHdr = req.headers['x-actor-context'] as string | undefined;
      const actorSigHdr = req.headers['x-actor-signature'] as string | undefined;
      if (actorCtxHdr && actorSigHdr && sessionSecret && verifyActorSessionSignature(actorCtxHdr, actorSigHdr, sessionSecret)) {
        try {
          const parsedActor = JSON.parse(actorCtxHdr) as ActorContext;
          if (parsedActor && typeof parsedActor.id === 'string') {
            staffActor = parsedActor;
            staffAuthValid = true;
          }
        } catch {
          staffAuthValid = false;
        }
      } else {
        const rawCookie = String(req.headers['cookie'] ?? '');
        const cookieMatch = rawCookie.match(/panoptesh_session=([^;\s]+)/);
        const sessionCandidate =
          (typeof req.headers['x-session-token'] === 'string' && req.headers['x-session-token']) ||
          (typeof req.headers['authorization'] === 'string'
            ? req.headers['authorization'].replace(/^Bearer\s+/i, '').trim()
            : '') ||
          (cookieMatch ? `panoptesh_session=${cookieMatch[1]}` : '');
        const staffAuth = sessionCandidate
          ? verifySignedSessionToken(sessionCandidate, sessionSecret)
          : { valid: false };
        if (staffAuth.valid && staffAuth.payload) {
          const revoked = await pgSessionStore.isSessionRevokedAsync(sessionCandidate);
          if (!revoked) {
            const actorId = String(staffAuth.payload['actorId'] ?? '');
            const member = actorId ? getStaffDirectoryMember(actorId) : undefined;
            const candidateActor = buildActorContextFromSessionPayload(staffAuth.payload, member);
            let isStaffActive = true;
            let hydratedActor = candidateActor;
            if (pgDriver) {
              const activeRes = await verifyStaffUserActiveInPostgresAsync(
                pgDriver,
                candidateActor.tenantUuid,
                candidateActor.id,
                candidateActor.staffUserUuid,
              );
              isStaffActive = activeRes.active;
              if (isStaffActive) {
                hydratedActor = hydrateActorWithLiveRole(candidateActor, activeRes);
              }
            }
            if (isStaffActive) {
              staffActor = hydratedActor;
              staffAuthValid = true;
            }
          }
        }
      }

      const rawCookieHeader = String(req.headers['cookie'] ?? '');
      const guestCookieMatch = rawCookieHeader.match(/(?:^|;\s*)panoptesh_guest_session=([^;\s]+)/);
      const ownerCookieMatch = rawCookieHeader.match(/(?:^|;\s*)panoptesh_owner_session=([^;\s]+)/);

      const resolvedReqTenantUuid = SUPERAPP_UUID_RE.test(tenantId.trim())
        ? tenantId.trim().toLowerCase()
        : undefined;

      const rawGuestToken =
        (typeof req.headers['x-guest-stay-token'] === 'string' && req.headers['x-guest-stay-token']) ||
        (guestCookieMatch ? decodeURIComponent(guestCookieMatch[1] ?? '') : '');
      let guestTokenCheck: VerifiedSubjectToken = rawGuestToken
        ? verifyGuestOrOwnerSubjectToken(rawGuestToken, 'guest', sessionSecret, resolvedReqTenantUuid)
        : { valid: false };
      if (guestTokenCheck.valid && pgDriver && resolvedReqTenantUuid) {
        guestTokenCheck = await verifySubjectTokenRevocationAndFreshnessAsync(
          pgDriver,
          resolvedReqTenantUuid,
          'guest',
          guestTokenCheck,
        );
      }

      const rawOwnerToken =
        (typeof req.headers['x-owner-deed-token'] === 'string' && req.headers['x-owner-deed-token']) ||
        (ownerCookieMatch ? decodeURIComponent(ownerCookieMatch[1] ?? '') : '');
      let ownerTokenCheck: VerifiedSubjectToken = rawOwnerToken
        ? verifyGuestOrOwnerSubjectToken(rawOwnerToken, 'owner', sessionSecret, resolvedReqTenantUuid)
        : { valid: false };
      if (ownerTokenCheck.valid && pgDriver && resolvedReqTenantUuid) {
        ownerTokenCheck = await verifySubjectTokenRevocationAndFreshnessAsync(
          pgDriver,
          resolvedReqTenantUuid,
          'owner',
          ownerTokenCheck,
        );
      }

      const isPublicSuperAppAuthRoute =
        pathname === '/api/superapp/auth/guest-login' ||
        pathname === '/api/superapp/auth/owner-login' ||
        pathname === '/api/superapp/auth/owner-reset-password' ||
        pathname === '/api/superapp/auth/logout' ||
        pathname === '/api/superapp/payments/intents/webhook' ||
        pathname === '/api/superapp/pg-rates' ||
        pathname === '/api/superapp/pg-spa-slots' ||
        pathname === '/api/superapp/legal/kvkk-disclosure';
      const isChangePasswordRoute = pathname === '/api/superapp/auth/owner-change-password';

      // KVKK Law 6698 Art. 9 cross-border data-transfer disclosure (Wave-15 Sprint 04, O-P2-16)
      if (pathname === '/api/superapp/legal/kvkk-disclosure' && req.method === 'GET') {
        try {
          const tenantUuid = toDeterministicUuid('tenant', tenantId);
          const disclosure = await resolveKvkkArt9CrossBorderNotice(
            pgDriver ?? getSharedPostgresPoolDriver(),
            tenantUuid,
          );
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify({ ok: true, disclosure }));
        } catch (err) {
          const safe = toClientSafeError(err, 500, 'KVKK_DISCLOSURE_FAILED');
          res.writeHead(safe.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
        }
        return;
      }

      if (pathname.startsWith('/api/') && !isPublicSuperAppAuthRoute) {
        if (!staffAuthValid && !guestTokenCheck.valid && !ownerTokenCheck.valid) {
          res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'UNAUTHORIZED',
              message:
                'Valid panoptesh_session, panoptesh_guest_session, panoptesh_owner_session, signed actor header, x-guest-stay-token, or x-owner-deed-token required.',
            }),
          );
          return;
        }
        if (
          !isChangePasswordRoute &&
          !staffAuthValid &&
          ownerTokenCheck.valid &&
          ownerTokenCheck.mustChangePassword === true
        ) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'PASSWORD_CHANGE_REQUIRED',
              message:
                'You must change your temporary password via POST /api/superapp/auth/owner-change-password before accessing Devremülk services.',
            }),
          );
          return;
        }
        if (staffAuthValid && staffActor && pathname !== '/api/bridge/configure') {
          const requiredStaffAction =
            pathname === '/api/superapp/tickets'
              ? req.method === 'POST'
                ? 'SERVICE_TICKET_CREATE'
                : 'SERVICE_TICKET_READ'
              : pathname === '/api/superapp/mobile-checkin' ||
                  pathname === '/api/superapp/express-checkout' ||
                  pathname === '/api/superapp/digital-key/revoke' ||
                  (pathname === '/api/superapp/payments/intents' && req.method === 'POST')
                ? 'FO_CHECKIN_EXECUTE'
                : pathname === '/api/superapp/book-thermal-bath' || pathname === '/api/superapp/book-bath'
                  ? 'SPA_BOOKING_CREATE'
                  : pathname === '/api/superapp/rci-deposit' ||
                      pathname === '/api/superapp/pay-aidat' ||
                      pathname === '/api/superapp/aidat-mahsup' ||
                      pathname === '/api/superapp/assembly-vote' ||
                      pathname === '/api/superapp/owner-statement'
                    ? 'TS_AIDAT_READ'
                    : 'FO_RESERVATION_READ';
          const abac = can(staffActor, requiredStaffAction);
          if (!abac.allowed) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: abac.reason,
                requiredAction: requiredStaffAction,
              }),
            );
            return;
          }
        }
      }

      // 0a. Guest PNR + Last Name Login (POST /api/superapp/auth/guest-login)
      if (pathname === '/api/superapp/auth/guest-login' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        const pnrInput = String(body['pnr'] ?? body['reservationId'] ?? '').trim();
        const lastNameInput = String(body['lastName'] ?? body['surname'] ?? '').trim();
        if (!pnrInput || !lastNameInput) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'MISSING_GUEST_CREDENTIALS',
              message: 'Both reservation PNR and guest last name are required.',
            }),
          );
          return;
        }

        const clientIp = resolveClientIp(req);
        const normLastName = lastNameInput.toLocaleLowerCase('tr-TR');
        const guestRateKey = `${tenantId}:${clientIp}:${pnrInput.toUpperCase()}`;
        const guestPnrKey = `${tenantId}:PNR:${pnrInput.toUpperCase()}`;
        const guestIpKey = `${tenantId}:IP:${clientIp}`;
        const guestIpSurnameKey = `${tenantId}:IP_SURNAME:${clientIp}:${normLastName}`;
        const guestSurnameKey = `${tenantId}:SURNAME:${normLastName}`;
        const nowMs = Date.now();
        const guestLockedRetryAfterSec = await checkGuestLoginLockoutSec(
          tenantId,
          [guestRateKey, guestPnrKey, guestIpKey, guestIpSurnameKey, guestSurnameKey],
          nowMs,
        );
        if (guestLockedRetryAfterSec !== null) {
          res.writeHead(429, {
            'Content-Type': 'application/json; charset=utf-8',
            'Retry-After': String(guestLockedRetryAfterSec),
          });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'GUEST_LOGIN_RATE_LIMITED',
              retryAfterSeconds: guestLockedRetryAfterSec,
              message: 'Too many failed reservation sign-in attempts. Please try again in 15 minutes.',
            }),
          );
          return;
        }

        let matchedReservationId: string | null = null;
        let matchedGuestName: string | null = null;

        if (pgDriver) {
          const tenantUuid = toDeterministicUuid('tenant', tenantId);
          const pgRes = await pgDriver.withTenantTransaction(tenantUuid, async (tx) =>
            tx.query<{ pnr_code: string; first_name: string; last_name: string }>(
              `SELECT rm.pnr_code, gp.first_name, gp.last_name
                 FROM public.reservation_master rm
                 JOIN public.golden_profile gp ON gp.profile_id = rm.primary_profile_id
                WHERE rm.tenant_id = $1::uuid
                  AND UPPER(rm.pnr_code) = UPPER($2)
                  AND (
                    rm.reservation_status IN ('CONFIRMED','GUARANTEED','RESERVED','ASSIGNED','QUEUE_ROOM_HELD','CHECKED_IN')
                    OR (rm.reservation_status = 'CHECKED_OUT' AND rm.departure_date >= CURRENT_DATE - INTERVAL '7 days')
                  )
                LIMIT 1`,
              [tenantUuid, pnrInput],
            ),
          );
          const row = pgRes.rows[0];
          if (row && String(row.last_name ?? '').trim().toLocaleLowerCase('tr-TR') === normLastName) {
            matchedReservationId = row.pnr_code;
            matchedGuestName = `${row.first_name} ${row.last_name}`.trim();
          }
        } else if (!matchedReservationId) {
          const storeMatch = store.mobileCheckIns.find((ci) => {
            if (ci.reservationId.toUpperCase() !== pnrInput.toUpperCase()) return false;
            const tokens = ci.guestName.trim().split(/\s+/);
            const storeLastName = (tokens[tokens.length - 1] ?? '').toLocaleLowerCase('tr-TR');
            return storeLastName === normLastName;
          });
          if (storeMatch) {
            matchedReservationId = storeMatch.reservationId;
            matchedGuestName = storeMatch.guestName;
          }
        }

        if (!matchedReservationId) {
          await recordGuestLoginFailureAsync(
            tenantId,
            [
              { key: guestRateKey, maxAttempts: GUEST_LOGIN_MAX_ATTEMPTS },
              { key: guestPnrKey, maxAttempts: GUEST_LOGIN_MAX_ATTEMPTS },
              { key: guestIpSurnameKey, maxAttempts: GUEST_LOGIN_MAX_ATTEMPTS },
              { key: guestIpKey, maxAttempts: GUEST_LOGIN_IP_MAX_ATTEMPTS },
              { key: guestSurnameKey, maxAttempts: GUEST_LOGIN_SURNAME_MAX_ATTEMPTS },
            ],
            nowMs,
          );
          res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'INVALID_GUEST_PNR_OR_LAST_NAME',
              message: 'Reservation PNR and last name did not match an active stay.',
            }),
          );
          return;
        }

        await clearGuestLoginAttemptsAsync(tenantId, [guestRateKey, guestPnrKey, guestIpSurnameKey]);

        const expEpochSec = Math.floor(Date.now() / 1000) + 12 * 3600;
        const guestToken = mintGuestOrOwnerSubjectToken('guest', matchedReservationId, sessionSecret, {
          expEpochSec,
          ...(resolvedReqTenantUuid ? { tenantUuid: resolvedReqTenantUuid } : {}),
        });
        const secureCookieAttr =
          process.env['NODE_ENV'] === 'production' || process.env['VERCEL'] === '1'
            ? '; Secure'
            : '';
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Set-Cookie': [
            `panoptesh_guest_session=${encodeURIComponent(guestToken)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200${secureCookieAttr}`,
            `panoptesh_owner_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secureCookieAttr}`,
          ],
          'Cache-Control': 'no-store',
        });
        res.end(
          JSON.stringify({
            ok: true,
            subjectType: 'guest',
            reservationId: matchedReservationId,
            guestName: matchedGuestName,
          }),
        );
        return;
      }

      // 0b. Devremülk Co-Owner Login (POST /api/superapp/auth/owner-login)
      if (pathname === '/api/superapp/auth/owner-login' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        const identifier = String(body['identifier'] ?? body['ownerId'] ?? body['email'] ?? body['tckn'] ?? '').trim();
        const password = String(body['password'] ?? '');
        if (!identifier || !password) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'MISSING_OWNER_CREDENTIALS',
              message: 'Owner identifier (email, TCKN, or Owner ID) and password are required.',
            }),
          );
          return;
        }
        if (!pgDriver) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'OWNER_AUTH_STORE_UNAVAILABLE',
              message: 'PostgreSQL credential store is required for Devremülk owner authentication.',
            }),
          );
          return;
        }

        const ownerTenantUuid = requireSuperAppTenantUuid(tenantId);
        const identifierBlindIndex = /^\d{11}$/.test(identifier)
          ? computeIdentityDocBlindIndex(identifier)
          : '';
        const cred = await pgDriver.withTenantTransaction(ownerTenantUuid, async (tx) => {
          const lookupRes = await tx.query<{
            owner_id: string;
            tenant_id: string;
            full_name: string;
            password_hash_scrypt: string;
            must_change_password: boolean;
            temp_password_expires_at: string | Date | null;
            failed_attempts: number;
            locked_until: string | Date | null;
          }>(
            `SELECT owner_id, tenant_id::text, full_name, password_hash_scrypt, must_change_password,
                    temp_password_expires_at, failed_attempts, locked_until
               FROM panoptesh_iam.owner_credential
              WHERE tenant_id = $1::uuid
                AND is_active = true
                AND (
                  LOWER(owner_id) = LOWER($2)
                  OR LOWER(COALESCE(email, '')) = LOWER($2)
                  OR ($3 <> '' AND COALESCE(identity_doc_blind_index, '') = $3)
                )
              LIMIT 1`,
            [ownerTenantUuid, identifier, identifierBlindIndex],
          );
          return lookupRes.rows[0];
        });
        if (!cred) {
          // Constant-time dummy scrypt work to prevent account-existence timing side-channels
          await verifyOwnerPasswordAsync(password, DUMMY_OWNER_SCRYPT_HASH);
          res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'INVALID_OWNER_CREDENTIALS',
              message: 'Invalid Devremülk co-owner credentials.',
            }),
          );
          return;
        }

        if (cred.locked_until && new Date(cred.locked_until).getTime() > Date.now()) {
          res.writeHead(423, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'OWNER_ACCOUNT_LOCKED',
              message: 'Account temporarily locked after repeated failed attempts. Try again later or reset your password via SMS.',
            }),
          );
          return;
        }

        const passwordOk = await verifyOwnerPasswordAsync(password, cred.password_hash_scrypt);
        if (!passwordOk) {
          const nextFailed = Number(cred.failed_attempts ?? 0) + 1;
          const lockedUntilIso =
            nextFailed >= OWNER_LOCKOUT_MAX_ATTEMPTS
              ? new Date(Date.now() + OWNER_LOCKOUT_DURATION_MS).toISOString()
              : null;
          await pgDriver.withTenantTransaction(ownerTenantUuid, async (tx) => {
            await tx.query(
              `UPDATE panoptesh_iam.owner_credential
                  SET failed_attempts = $2,
                      locked_until = $3::timestamptz,
                      updated_at = NOW()
                WHERE tenant_id = $4::uuid AND owner_id = $1`,
              [cred.owner_id, nextFailed, lockedUntilIso, ownerTenantUuid],
            );
          });
          res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'INVALID_OWNER_CREDENTIALS',
              message: 'Invalid Devremülk co-owner credentials.',
            }),
          );
          return;
        }

        if (
          cred.must_change_password &&
          cred.temp_password_expires_at &&
          new Date(cred.temp_password_expires_at).getTime() < Date.now()
        ) {
          res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'TEMP_PASSWORD_EXPIRED',
              message: 'Your temporary SMS password has expired. Please request a new password reset.',
            }),
          );
          return;
        }

        await pgDriver.withTenantTransaction(ownerTenantUuid, async (tx) => {
          await tx.query(
            `UPDATE panoptesh_iam.owner_credential
                SET failed_attempts = 0, locked_until = NULL, updated_at = NOW()
              WHERE tenant_id = $2::uuid AND owner_id = $1`,
            [cred.owner_id, ownerTenantUuid],
          );
        });

        const mustChange = cred.must_change_password === true;
        const maxAgeSec = mustChange ? 1800 : 12 * 3600;
        const ownerToken = mintGuestOrOwnerSubjectToken('owner', cred.owner_id, sessionSecret, {
          mustChangePassword: mustChange,
          expEpochSec: Math.floor(Date.now() / 1000) + maxAgeSec,
          tenantUuid: ownerTenantUuid,
        });
        const secureCookieAttr =
          process.env['NODE_ENV'] === 'production' || process.env['VERCEL'] === '1'
            ? '; Secure'
            : '';
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Set-Cookie': [
            `panoptesh_owner_session=${encodeURIComponent(ownerToken)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secureCookieAttr}`,
            `panoptesh_guest_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secureCookieAttr}`,
          ],
          'Cache-Control': 'no-store',
        });
        res.end(
          JSON.stringify({
            ok: true,
            subjectType: 'owner',
            ownerId: cred.owner_id,
            fullName: cred.full_name,
            mustChangePassword: mustChange,
            ...(mustChange ? { nextAction: 'CHANGE_PASSWORD' } : {}),
          }),
        );
        return;
      }

      // 0c. Devremülk Phone-Verified Password Reset (POST /api/superapp/auth/owner-reset-password)
      if (pathname === '/api/superapp/auth/owner-reset-password' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        const rawPhone = String(body['phoneNumber'] ?? body['phone'] ?? '').trim();
        const normalizedPhone = normalizePhoneE164(rawPhone);
        const uniformMessage =
          'If this phone number matches a registered Devremülk co-owner account, a temporary password has been sent via SMS. You will be required to change it on your first sign-in.';

        if (!normalizedPhone || normalizedPhone.length < 10) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'INVALID_PHONE_NUMBER',
              message: 'Please provide a valid mobile phone number.',
            }),
          );
          return;
        }

        // Strict anti-SMS-bombing throttle: max 1 reset request per 15 minutes per phone number
        // (and max 5 distinct requests per client IP per 15 minutes), persisted in PostgreSQL.
        const nowResetMs = Date.now();
        const phoneCooldownKey = `${tenantId}:${normalizedPhone}`;
        const resetClientIp = resolveClientIp(req);
        const resetThrottle = await checkAndConsumeOwnerResetRateLimitAsync(
          tenantId,
          phoneCooldownKey,
          resetClientIp,
          nowResetMs,
        );
        if (!resetThrottle.allowed) {
          res.writeHead(429, {
            'Content-Type': 'application/json; charset=utf-8',
            'Retry-After': String(resetThrottle.retryAfterSec),
            'Cache-Control': 'no-store',
          });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'PASSWORD_RESET_RATE_LIMITED',
              retryAfterSeconds: resetThrottle.retryAfterSec,
              message:
                resetThrottle.reason === 'PHONE'
                  ? 'Only 1 SMS password reset request is allowed every 15 minutes. Please wait before trying again.'
                  : 'Too many password reset requests from this network. Please wait 15 minutes.',
            }),
          );
          return;
        }

        if (pgDriver) {
          const resetTenantUuid = requireSuperAppTenantUuid(tenantId);
          const matchedOwner = await pgDriver.withTenantTransaction(resetTenantUuid, async (tx) => {
            const ownerLookup = await tx.query<{
              owner_id: string;
              full_name: string;
              phone_e164: string;
              last_reset_requested_at: string | Date | null;
            }>(
              `SELECT owner_id, full_name, phone_e164, last_reset_requested_at
                 FROM panoptesh_iam.owner_credential
                WHERE tenant_id = $1::uuid AND phone_e164 = $2
                LIMIT 1`,
              [resetTenantUuid, normalizedPhone],
            );
            return ownerLookup.rows[0];
          });
          if (
            matchedOwner?.last_reset_requested_at &&
            nowResetMs - new Date(matchedOwner.last_reset_requested_at).getTime() < OWNER_RESET_COOLDOWN_MS
          ) {
            const retryAfterSec = Math.max(
              1,
              Math.ceil(
                (new Date(matchedOwner.last_reset_requested_at).getTime() +
                  OWNER_RESET_COOLDOWN_MS -
                  nowResetMs) /
                  1000,
              ),
            );
            res.writeHead(429, {
              'Content-Type': 'application/json; charset=utf-8',
              'Retry-After': String(retryAfterSec),
              'Cache-Control': 'no-store',
            });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'PASSWORD_RESET_RATE_LIMITED',
                retryAfterSeconds: retryAfterSec,
                message: 'Only 1 SMS password reset request is allowed every 15 minutes. Please wait before trying again.',
              }),
            );
            return;
          }
          if (matchedOwner) {
            const tempPassword = generateCryptoTempPassword();
            const tempHash = await hashOwnerPasswordAsync(tempPassword);
            const expiresAtIso = new Date(
              Date.now() + OWNER_TEMP_PASSWORD_TTL_MINUTES * 60 * 1000,
            ).toISOString();
            const resetIdempotencyKey = `sms-pw-reset:${matchedOwner.owner_id}:${randomUUID()}`;

            const tenantUuid = requireSuperAppTenantUuid(tenantId);
            await pgDriver.withTenantTransaction(tenantUuid, async (tx) => {
              await tx.query(
                `UPDATE panoptesh_iam.owner_credential
                    SET password_hash_scrypt = $2,
                        must_change_password = TRUE,
                        temp_password_expires_at = $3::timestamptz,
                        last_reset_requested_at = NOW(),
                        failed_attempts = 0,
                        locked_until = NULL,
                        password_updated_at = NOW(),
                        updated_at = NOW()
                  WHERE tenant_id = $4::uuid AND owner_id = $1`,
                [matchedOwner.owner_id, tempHash, expiresAtIso, tenantUuid],
              );

              const tenantCtx = await resolveOperatorVknTx(tx, tenantUuid);
              await tx.query(
                `INSERT INTO public.integration_transactional_outbox (
                   tenant_id, seller_vkn_id, target_system, idempotency_key, payload_jsonb, delivery_status
                 ) VALUES ($1::uuid, $2::uuid, 'SMS_PASSWORD_RESET', $3, $4::jsonb, 'PENDING')`,
                [
                  tenantCtx.tenantUuid,
                  tenantCtx.operatorVknUuid,
                  resetIdempotencyKey,
                  JSON.stringify({
                    channel: 'SMS',
                    recipientPhoneE164: matchedOwner.phone_e164,
                    ownerId: matchedOwner.owner_id,
                    fullName: matchedOwner.full_name,
                    template: 'DEVREMULK_TEMP_PASSWORD',
                    tempPassword,
                    expiresAtIso,
                    expiresInMinutes: OWNER_TEMP_PASSWORD_TTL_MINUTES,
                    messageTr: `Panoptesh Devremülk geçici şifreniz: ${tempPassword}. İlk girişte yeni şifre belirlemeniz zorunludur (30 dk geçerlidir).`,
                  }),
                ],
              );
            });
          } else {
            // Equalize timing with a dummy scrypt hash when phone is not found (anti-enumeration)
            await hashOwnerPasswordAsync(generateCryptoTempPassword());
          }
        }

        // Anti-enumeration: ALWAYS return uniform 200 JSON and NEVER expose tempPassword in HTTP body
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(
          JSON.stringify({
            ok: true,
            message: uniformMessage,
          }),
        );
        return;
      }

      // 0d. Devremülk Forced / Voluntary Password Change (POST /api/superapp/auth/owner-change-password)
      if (pathname === '/api/superapp/auth/owner-change-password' && req.method === 'POST') {
        if (!ownerTokenCheck.valid || !ownerTokenCheck.subjectId) {
          res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'OWNER_SESSION_REQUIRED',
              message: 'Valid Devremülk co-owner session is required to change password.',
            }),
          );
          return;
        }
        if (!pgDriver) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'OWNER_AUTH_STORE_UNAVAILABLE',
              message: 'PostgreSQL credential store is unavailable.',
            }),
          );
          return;
        }

        const body = await parseRequestBody(req);
        const currentPassword = String(body['currentPassword'] ?? '');
        const newPassword = String(body['newPassword'] ?? '');
        if (!currentPassword || !newPassword) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'MISSING_PASSWORD_FIELDS',
              message: 'Both currentPassword and newPassword are required.',
            }),
          );
          return;
        }
        if (currentPassword === newPassword) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'PASSWORD_MUST_DIFFER',
              message: 'New password must be different from the current/temporary password.',
            }),
          );
          return;
        }
        const changePwTenantUuid = requireSuperAppTenantUuid(tenantId);
        const cred = await pgDriver.withTenantTransaction(changePwTenantUuid, async (tx) => {
          const credRes = await tx.query<{
            owner_id: string;
            full_name: string;
            email: string | null;
            phone_e164: string;
            password_hash_scrypt: string;
            must_change_password: boolean;
            temp_password_expires_at: string | Date | null;
          }>(
            `SELECT owner_id, full_name, email, phone_e164, password_hash_scrypt,
                    must_change_password, temp_password_expires_at
               FROM panoptesh_iam.owner_credential
              WHERE owner_id = $1 AND tenant_id = $2::uuid
              LIMIT 1`,
            [ownerTokenCheck.subjectId, changePwTenantUuid],
          );
          return credRes.rows[0];
        });
        if (!cred) {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'OWNER_CREDENTIAL_NOT_FOUND',
              message: 'Co-owner credential record was not found.',
            }),
          );
          return;
        }

        const strength = validateNewPasswordStrength(newPassword, {
          ownerId: cred.owner_id,
          fullName: cred.full_name,
          email: cred.email,
          phoneE164: cred.phone_e164,
        });
        if (!strength.valid) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'WEAK_PASSWORD',
              message: strength.reason,
            }),
          );
          return;
        }

        const currentOk = await verifyOwnerPasswordAsync(currentPassword, cred.password_hash_scrypt);
        if (!currentOk) {
          res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'INVALID_CURRENT_PASSWORD',
              message: 'Current/temporary password is incorrect.',
            }),
          );
          return;
        }

        if (
          cred.must_change_password &&
          cred.temp_password_expires_at &&
          new Date(cred.temp_password_expires_at).getTime() < Date.now()
        ) {
          res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'TEMP_PASSWORD_EXPIRED',
              message: 'Temporary password has expired. Please request a new SMS reset.',
            }),
          );
          return;
        }

        const newHash = await hashOwnerPasswordAsync(newPassword);
        await pgDriver.withTenantTransaction(changePwTenantUuid, async (tx) => {
          await tx.query(
            `UPDATE panoptesh_iam.owner_credential
                SET password_hash_scrypt = $2,
                    must_change_password = FALSE,
                    temp_password_expires_at = NULL,
                    failed_attempts = 0,
                    locked_until = NULL,
                    password_updated_at = NOW(),
                    updated_at = NOW()
              WHERE owner_id = $1 AND tenant_id = $3::uuid`,
            [cred.owner_id, newHash, changePwTenantUuid],
          );
        });

        const fullOwnerToken = mintGuestOrOwnerSubjectToken('owner', cred.owner_id, sessionSecret, {
          mustChangePassword: false,
          expEpochSec: Math.floor(Date.now() / 1000) + 12 * 3600,
          tenantUuid: changePwTenantUuid,
        });
        const secureCookieAttr =
          process.env['NODE_ENV'] === 'production' || process.env['VERCEL'] === '1'
            ? '; Secure'
            : '';
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Set-Cookie': `panoptesh_owner_session=${encodeURIComponent(fullOwnerToken)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200${secureCookieAttr}`,
          'Cache-Control': 'no-store',
        });
        res.end(
          JSON.stringify({
            ok: true,
            ownerId: cred.owner_id,
            mustChangePassword: false,
            message: 'Password changed successfully. Full Devremülk co-owner access restored.',
          }),
        );
        return;
      }

      // 0e. SuperApp Logout (POST /api/superapp/auth/logout & GET /logout)
      if (
        (pathname === '/api/superapp/auth/logout' && req.method === 'POST') ||
        (pathname === '/logout' && req.method === 'GET')
      ) {
        if (pgDriver && resolvedReqTenantUuid) {
          if (guestTokenCheck.valid && guestTokenCheck.jti && guestTokenCheck.subjectId) {
            await revokeSubjectTokenAsync(pgDriver, {
              tenantId: resolvedReqTenantUuid,
              jti: guestTokenCheck.jti,
              subjectType: 'guest',
              subjectId: guestTokenCheck.subjectId,
              reason: 'USER_LOGOUT',
            }).catch(() => undefined);
          }
          if (ownerTokenCheck.valid && ownerTokenCheck.jti && ownerTokenCheck.subjectId) {
            await revokeSubjectTokenAsync(pgDriver, {
              tenantId: resolvedReqTenantUuid,
              jti: ownerTokenCheck.jti,
              subjectType: 'owner',
              subjectId: ownerTokenCheck.subjectId,
              reason: 'USER_LOGOUT',
            }).catch(() => undefined);
          }
        }
        const secureCookieAttr =
          process.env['NODE_ENV'] === 'production' || process.env['VERCEL'] === '1'
            ? '; Secure'
            : '';
        const guestLoginPath = process.env['VERCEL'] === '1' ? '/guest/login' : '/login';
        const clearCookies = [
          `panoptesh_guest_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secureCookieAttr}`,
          `panoptesh_owner_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secureCookieAttr}`,
        ];
        if (pathname === '/logout') {
          res.writeHead(302, {
            Location: guestLoginPath,
            'Set-Cookie': clearCookies,
            'Cache-Control': 'no-store',
          });
          res.end();
          return;
        }
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Set-Cookie': clearCookies,
          'Cache-Control': 'no-store',
        });
        res.end(JSON.stringify({ ok: true, loggedOut: true, loginPath: guestLoginPath }));
        return;
      }

      // 1a. Runtime Bridge Configuration API (P0-12: Executive/IT/Admin RBAC + SSRF Allowlist Guard)
      if (pathname === '/api/bridge/configure' && req.method === 'POST') {
        const isBridgeAdmin =
          staffAuthValid &&
          staffActor !== null &&
          staffActor.isActive &&
          SUPERAPP_BRIDGE_IT_ADMIN_ROLES.has(String(staffActor.roleCode ?? '').toUpperCase());
        if (!isBridgeAdmin) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              configured: false,
              error: 'BRIDGE_ADMIN_ROLE_REQUIRED',
              message: 'Executive, IT, or System Admin staff role is required to configure portalBridgeUrl.',
            }),
          );
          return;
        }
        const body = await parseRequestBody(req);
        if (typeof body['portalBridgeUrl'] === 'string') {
          const urlValidation = validateAllowedBridgeUrl(body['portalBridgeUrl'], initialPortalBridgeUrl);
          if (!urlValidation.valid) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                configured: false,
                error: urlValidation.reason,
                message: 'portalBridgeUrl rejected by SSRF/allowlist validation.',
              }),
            );
            return;
          }
          currentPortalBridgeUrl = urlValidation.normalizedUrl;
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            configured: true,
            portalBridgeUrl: currentPortalBridgeUrl ?? null,
          }),
        );
        return;
      }

      // 1b. Emitted Bridge Events Telemetry API (O-P0-4: Restricted to IT_ADMIN / SUPERADMIN staff)
      if (pathname === '/api/bridge/events' && req.method === 'GET') {
        if (!staffAuthValid && !guestTokenCheck.valid && !ownerTokenCheck.valid) {
          res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'UNAUTHORIZED',
              message: 'Authenticated IT_ADMIN or SUPERADMIN staff session required.',
            }),
          );
          return;
        }
        const isBridgeTelemetryAdmin =
          staffAuthValid &&
          staffActor !== null &&
          staffActor.isActive &&
          SUPERAPP_BRIDGE_IT_ADMIN_ROLES.has(String(staffActor.roleCode ?? '').toUpperCase());
        if (!isBridgeTelemetryAdmin) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'BRIDGE_ADMIN_ROLE_REQUIRED',
              message: 'Only authenticated IT_ADMIN or SUPERADMIN staff may read /api/bridge/events.',
            }),
          );
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          safeJsonStringify({
            sourceApp: 'guest-owner-superapp',
            portalBridgeUrl: currentPortalBridgeUrl ?? null,
            emittedCount: bridgeEventsEmitted.length,
            events: bridgeEventsEmitted,
          }),
        );
        return;
      }

      // 2. Web App Manifest (GET /manifest.webmanifest)
      if (pathname === '/manifest.webmanifest' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/manifest+json; charset=utf-8' });
        res.end(JSON.stringify(PWA_MANIFEST_CONTENT));
        return;
      }

      // 3. Service Worker (GET /sw.js)
      if (pathname === '/sw.js' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
        res.end(SERVICE_WORKER_JS_CONTENT);
        return;
      }

      if (pgDriver && pathname !== '/api/bridge/configure' && pathname !== '/api/bridge/events') {
        await ensureSuperAppHydratedFromPostgres(tenantId);
      }

      // 3b. Live PostgreSQL Guest Rates, Spa Bath Slots & Stay Endpoints (Direct DB Spine)
      if (pathname === '/api/superapp/pg-spa-slots' && req.method === 'GET') {
        try {
          const opsRepo = new CorePmsOperationsRepository(getSharedPostgresPoolDriver());
          const slots = await opsRepo.listSpaBathSlots(tenantId);
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: true, source: 'POSTGRESQL_SPA_BATH_SLOT_SCHEDULE', slots }));
          return;
        } catch (err) {
          const safe = toClientSafeError(err, 'PG_SPA_SLOTS_ERROR');
          if (safe.internal) console.error('[/api/superapp/pg-spa-slots]', err);
          res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: safe.internal ? 'PG_SPA_SLOTS_ERROR' : safe.code, message: safe.message }));
          return;
        }
      }

      if (pathname === '/api/superapp/pg-rates' && req.method === 'GET') {
        try {
          const rateRepo = new RmsRateCalendarRepository(getSharedPostgresPoolDriver());
          const rows = await rateRepo.listDailyRates(tenantId, {
            startDate: parsedUrl.searchParams.get('startDate') ?? undefined,
            endDate: parsedUrl.searchParams.get('endDate') ?? undefined,
            limit: 60,
          });
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: true, source: 'POSTGRESQL_RMS_RATE_GRID', rows: rows.filter((r) => !r.stop_sell) }));
          return;
        } catch (err) {
          const safe = toClientSafeError(err, 'PG_RATES_ERROR');
          if (safe.internal) console.error('[/api/superapp/pg-rates]', err);
          res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: safe.internal ? 'PG_RATES_ERROR' : safe.code, message: safe.message }));
          return;
        }
      }

      if (pathname === '/api/superapp/pg-stay' && req.method === 'GET') {
        try {
          const requestedPnr = (parsedUrl.searchParams.get('pnr') ?? guestTokenCheck.subjectId ?? '').trim();
          const authorizedGuestMatch =
            guestTokenCheck.valid === true &&
            typeof guestTokenCheck.subjectId === 'string' &&
            guestTokenCheck.subjectId.trim().length > 0 &&
            requestedPnr.length > 0 &&
            requestedPnr.toUpperCase() === guestTokenCheck.subjectId.trim().toUpperCase();
          if (!staffAuthValid && !authorizedGuestMatch) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'SUBJECT_IDOR_FORBIDDEN' }));
            return;
          }
          if (!requestedPnr) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'PNR_REQUIRED' }));
            return;
          }
          const driver = pgDriver ?? getSharedPostgresPoolDriver();
          const folioRepo = new CoreFolioAndNightAuditRepository(driver);
          const stayTenantUuid = requireSuperAppTenantUuid(tenantId);
          const found = await driver.withTenantTransaction(stayTenantUuid, async (client) => {
            const resRow = await client.query<{
              reservation_id: string;
              tenant_id: string;
              pnr_code: string;
              status: string;
              arrival_date: string;
              departure_date: string;
              unit_id: string | null;
              guest_profile_id: string | null;
            }>(
              `SELECT reservation_id::text, tenant_id::text, pnr_code,
                      reservation_status::text AS status,
                      TO_CHAR(arrival_date, 'YYYY-MM-DD') AS arrival_date,
                      TO_CHAR(departure_date, 'YYYY-MM-DD') AS departure_date,
                      assigned_unit_id::text AS unit_id,
                      primary_profile_id::text AS guest_profile_id
                 FROM public.reservation_master
                WHERE tenant_id = $1::uuid
                  AND UPPER(pnr_code) = UPPER($2)
                LIMIT 1`,
              [stayTenantUuid, requestedPnr],
            );
            return resRow.rows[0] ?? null;
          });
          if (!found) {
            res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'PNR_NOT_FOUND' }));
            return;
          }
          const statement = await folioRepo.getPrintableFolioStatementData(tenantId, found.reservation_id);
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: true, source: 'POSTGRESQL_CORE_PMS', reservation: found, statement }));
          return;
        } catch (err) {
          const safe = toClientSafeError(err, 'PG_STAY_ERROR');
          if (safe.internal) console.error('[/api/superapp/pg-stay]', err);
          res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: safe.internal ? 'PG_STAY_ERROR' : safe.code, message: safe.message }));
          return;
        }
      }

      // 3c. Guest / Owner Self-Service Support Tickets (/api/superapp/tickets) — Strict Guest/Staff RLS
      if (pathname === '/api/superapp/tickets') {
        const driver = pgDriver ?? getSharedPostgresPoolDriver();
        const ticketRepo = new ServiceTicketRepository(driver);
        const tenantUuid = SUPERAPP_UUID_RE.test(tenantId.trim())
          ? tenantId.trim()
          : requireSuperAppTenantUuid(tenantId);

        let ticketActor: {
          tenantId: string;
          actorUserUuid: string;
          actorRoleCode: string;
          actorKind: 'GUEST' | 'STAFF';
          departmentNo: number;
          privilegeTier: 0 | 10 | 20 | 30 | 40;
          supervisedDeptNos?: readonly number[];
          isYmmAuditor?: boolean;
        };
        let resolvedGuestProfileId: string | undefined;

        if (staffAuthValid && staffActor && pathname !== '/api/bridge/configure') {
          const staffRow = await driver.withTenantTransaction(tenantUuid, async (client) => {
            const found = await client.query<{
              user_id: string;
              department_no: number;
              privilege_tier: number;
              supervised_dept_nos: number[] | null;
            }>(
              `SELECT user_id, department_no, privilege_tier, supervised_dept_nos
               FROM public.iam_staff_user
               WHERE tenant_id = $1::uuid AND is_active = true
                 AND (LOWER(username) = LOWER($2) OR user_id::text = $2)
               LIMIT 1`,
              [tenantUuid, staffActor.id],
            );
            return found.rows[0] ?? null;
          });
          if (!staffRow) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'UNKNOWN_STAFF_ACCOUNT' }));
            return;
          }
          const tier = (
            staffRow.privilege_tier === 40 ||
            staffRow.privilege_tier === 30 ||
            staffRow.privilege_tier === 20
              ? staffRow.privilege_tier
              : 10
          ) as 10 | 20 | 30 | 40;
          ticketActor = {
            tenantId,
            actorUserUuid: staffRow.user_id,
            actorRoleCode: staffActor.roleCode,
            actorKind: 'STAFF',
            departmentNo: staffRow.department_no,
            privilegeTier: tier,
            supervisedDeptNos: Array.isArray(staffRow.supervised_dept_nos)
              ? staffRow.supervised_dept_nos
              : staffActor.supervisedDeptNos,
            isYmmAuditor: Boolean(staffActor.isReadonlyYmmAuditor),
          };
        } else {
          const subjectId = (guestTokenCheck.subjectId || ownerTokenCheck.subjectId || '').trim();
          if (!subjectId) {
            res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'UNAUTHENTICATED_GUEST_PROFILE' }));
            return;
          }
          const profRes = await driver.withTenantTransaction(tenantUuid, async (client) => {
            if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(subjectId)) {
              const byId = await client.query<{ profile_id: string }>(
                `SELECT profile_id FROM public.golden_profile WHERE tenant_id = $1::uuid AND profile_id = $2::uuid LIMIT 1`,
                [tenantUuid, subjectId],
              );
              if (byId.rows[0]) return byId.rows[0].profile_id;
            }
            const byRes = await client.query<{ primary_profile_id: string }>(
              `SELECT primary_profile_id
               FROM public.reservation_master
               WHERE tenant_id = $1::uuid
                 AND (UPPER(pnr_code) = UPPER($2) OR reservation_id::text = $2)
               LIMIT 1`,
              [tenantUuid, subjectId],
            );
            return byRes.rows[0]?.primary_profile_id ?? null;
          });
          if (!profRes) {
            res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'UNAUTHENTICATED_GUEST_PROFILE' }));
            return;
          }
          resolvedGuestProfileId = profRes;
          ticketActor = {
            tenantId,
            actorUserUuid: profRes,
            actorRoleCode: 'GUEST_SUPERAPP',
            actorKind: 'GUEST',
            departmentNo: 18,
            privilegeTier: 0,
          };
        }

        try {
          if (req.method === 'GET') {
            const tickets = await ticketRepo.listTickets(ticketActor, { limit: 50 });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, tickets }));
            return;
          }
          if (req.method === 'POST') {
            const body = (await parseRequestBody(req)) as Record<string, unknown>;
            const category = String(body['categoryCode'] || 'GENERAL_SUPPORT') as TicketCategoryCode;
            const defaultDept =
              category === 'REPAIR_CMMS' ? 8
                : category === 'HOUSEKEEPING' ? 7
                  : category === 'FNB_DISSATISFACTION' ? 9
                    : category === 'SPA_MEDICAL' ? 11
                      : category === 'DEVREMULK_SALES_LEAD' ? 15
                        : category === 'BILLING_FINANCE_DISPUTE' ? 16
                          : 6;
            const ticket = await ticketRepo.createTicket(ticketActor, {
              inboundChannel: ticketActor.actorKind === 'GUEST' ? 'GUEST_SUPERAPP' : 'FRONT_DESK',
              categoryCode: category,
              priorityCode: 'NORMAL',
              subject: String(body['subject'] || 'Guest Support Request'),
              descriptionText: String(body['descriptionText'] || body['message'] || ''),
              targetDepartmentNo: Number(body['targetDepartmentNo'] || defaultDept),
              visibilityScope: category === 'FNB_DISSATISFACTION' ? 'DEPT_LEAD_ONLY' : 'DEPARTMENT_ALL',
              isGuestVisible: ticketActor.actorKind === 'GUEST' ? true : Boolean(body['isGuestVisible']),
              profileId: resolvedGuestProfileId ?? (typeof body['profileId'] === 'string' ? body['profileId'] : undefined),
            });
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ticket }));
            return;
          }
        } catch (err) {
          const safe = toClientSafeError(err, 'SUPERAPP_TICKET_ERROR');
          if (safe.internal) console.error('[/api/superapp/tickets]', err);
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: safe.internal ? 'SUPERAPP_TICKET_ERROR' : safe.code, message: safe.message }));
          return;
        }
      }

      // 4. Live State JSON Telemetry (GET /api/superapp/live-state) — Strict Subject Scoping (Anti-IDOR)
      if (pathname === '/api/superapp/live-state' && req.method === 'GET') {
        const requestedGuestId =
          parsedUrl.searchParams.get('guestId') ||
          (typeof req.headers['x-guest-id'] === 'string' ? req.headers['x-guest-id'] : '') ||
          undefined;
        const requestedOwnerId =
          parsedUrl.searchParams.get('ownerId') ||
          (typeof req.headers['x-owner-id'] === 'string' ? req.headers['x-owner-id'] : '') ||
          undefined;

        if (!staffAuthValid) {
          if (requestedGuestId && requestedGuestId !== guestTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'SUBJECT_IDOR_FORBIDDEN',
                message: 'Caller token cannot query another guest reservationId.',
              }),
            );
            return;
          }
          if (requestedOwnerId && requestedOwnerId !== ownerTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'OWNER_IDOR_FORBIDDEN',
                message: 'Caller token cannot query another ownerId.',
              }),
            );
            return;
          }
        }

        const scopedGuestId = staffAuthValid ? requestedGuestId : guestTokenCheck.subjectId;
        const scopedOwnerId = staffAuthValid ? requestedOwnerId : ownerTokenCheck.subjectId;
        const isSubjectScoped = !staffAuthValid || Boolean(scopedGuestId || scopedOwnerId);

        const mobileCheckIns = isSubjectScoped
          ? store.mobileCheckIns
              .filter(
                (ci) =>
                  Boolean(scopedGuestId) &&
                  (ci.reservationId === scopedGuestId || ci.guestName === scopedGuestId),
              )
              .map((ci) => ({ ...ci }))
          : store.mobileCheckIns;

        const ownerTapuDeeds = isSubjectScoped
          ? store.ownerTapuDeeds.filter((d) => Boolean(scopedOwnerId) && d.ownerId === scopedOwnerId)
          : store.ownerTapuDeeds;

        const aidatMahsupStatements = isSubjectScoped
          ? store.aidatMahsupStatements.filter(
              (s) => Boolean(scopedOwnerId) && s.ownerId === scopedOwnerId,
            )
          : store.aidatMahsupStatements;

        const assemblyBallots = isSubjectScoped
          ? store.assemblyBallots.filter(
              (b) => Boolean(scopedOwnerId) && b.voterOwnerId === scopedOwnerId,
            )
          : store.assemblyBallots;

        const bathBookings = isSubjectScoped
          ? store.bathBookings.filter(
              (b) => Boolean(scopedGuestId) && b.reservationId === scopedGuestId,
            )
          : store.bathBookings;

        const scopedFolioItems = isSubjectScoped
          ? store.folioItems.filter(
              (f) => Boolean(scopedGuestId) && f.reservationId === scopedGuestId,
            )
          : store.folioItems;

        const ownsDefaultStay =
          !isSubjectScoped ||
          (Boolean(scopedGuestId) &&
            store.mobileCheckIns.some((ci) => ci.reservationId === scopedGuestId));

        let folioItems: readonly GuestFolioChargeItem[] =
          !isSubjectScoped
            ? store.folioItems
            : scopedFolioItems.length > 0
              ? scopedFolioItems
              : [];

        let folioBalanceTry = !isSubjectScoped
          ? store.folioBalanceTry
          : ownsDefaultStay && scopedFolioItems.length > 0
            ? scopedFolioItems
                .reduce(
                  (acc, item) => acc.add(Money.from(item.netAmountTry, 'TRY')),
                  Money.zero('TRY'),
                )
                .amount.toFixed(2)
            : '0.00';

        const matchedCheckIn = scopedGuestId
          ? mobileCheckIns.find((ci) => ci.reservationId === scopedGuestId)
          : undefined;
        let reservationStatus: string = !isSubjectScoped
          ? store.reservationStatus
          : (matchedCheckIn?.status ?? 'NONE');

        if (pgDriver && scopedGuestId) {
          const pgFolio = await loadGuestLiveFolioFromPg(pgDriver, tenantId, scopedGuestId);
          if (pgFolio.reservation) {
            folioItems = pgFolio.folioItems;
            folioBalanceTry = pgFolio.folioBalanceTry;
            reservationStatus = pgFolio.reservation.reservationStatus;
          }
        }

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            tenantId: store.tenantId,
            revision: store.revision,
            mobileCheckIns,
            ownerTapuDeeds,
            aidatMahsupStatements,
            assemblyBallots,
            bathBookings,
            folioBalanceTry,
            folioItems,
            reservationStatus,
            ...(isSubjectScoped
              ? { scopedSubject: { guestId: scopedGuestId ?? null, ownerId: scopedOwnerId ?? null } }
              : {}),
          }),
        );
        return;
      }

      // 4b. GET /api/superapp/folio — Live PostgreSQL Guest Folio Statement (real 120.01.% AR lines & balance)
      if (pathname === '/api/superapp/folio' && req.method === 'GET') {
        if (!pgDriver) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'POSTGRES_REQUIRED', message: 'Live folio requires PostgreSQL.' }));
          return;
        }
        const queryResRef = parsedUrl.searchParams.get('reservationId') || parsedUrl.searchParams.get('pnr') || '';
        if (!staffAuthValid) {
          if (!guestTokenCheck.valid || !guestTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'GUEST_STAY_TOKEN_REQUIRED' }));
            return;
          }
          if (queryResRef && queryResRef.toUpperCase() !== guestTokenCheck.subjectId.toUpperCase()) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'SUBJECT_IDOR_FORBIDDEN' }));
            return;
          }
        }
        const targetResRef = (!staffAuthValid && guestTokenCheck.subjectId) || queryResRef;
        if (!targetResRef) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'RESERVATION_ID_REQUIRED' }));
          return;
        }
        const snapshot = await loadGuestLiveFolioFromPg(pgDriver, tenantId, targetResRef);
        if (!snapshot.reservation) {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'RESERVATION_NOT_FOUND' }));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            reservation: snapshot.reservation,
            folioBalanceTry: snapshot.folioBalanceTry,
            windows: snapshot.windows,
            folioItems: snapshot.folioItems,
            activeKeys: snapshot.activeKeys,
          }),
        );
        return;
      }

      // 4c. POST /api/superapp/digital-key/revoke — Revoke Lost/Stolen Digital Key & Log Front Desk Reissue Ticket
      if (pathname === '/api/superapp/digital-key/revoke' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        if (!pgDriver) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'POSTGRES_REQUIRED' }));
          return;
        }
        if (!staffAuthValid) {
          if (!guestTokenCheck.valid || !guestTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'GUEST_STAY_TOKEN_REQUIRED' }));
            return;
          }
          if (body.reservationId && String(body.reservationId).toUpperCase() !== guestTokenCheck.subjectId.toUpperCase()) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'SUBJECT_IDOR_FORBIDDEN' }));
            return;
          }
        }
        const targetResRef =
          (!staffAuthValid && guestTokenCheck.subjectId) ||
          String(body.reservationId ?? '').trim();
        if (!targetResRef) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'RESERVATION_ID_REQUIRED' }));
          return;
        }
        const revokeReason = String(body.reason ?? 'LOST_PHONE_GUEST_REPORTED').trim().slice(0, 64);
        const actorLabel = staffAuthValid
          ? `STAFF:${staffActor?.userId ?? 'FRONT_DESK'}`
          : `GUEST:${guestTokenCheck.subjectId}`;
        const tenantUuid = SUPERAPP_UUID_RE.test(tenantId.trim())
          ? tenantId.trim()
          : requireSuperAppTenantUuid(tenantId);

        const revokeResult = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
          const resolved = await resolveReservationForSuperAppTx(client, tenantUuid, targetResRef);
          if (!resolved) {
            return null;
          }
          const specificCredId =
            typeof body.credentialId === 'string' && SUPERAPP_UUID_RE.test(body.credentialId.trim())
              ? body.credentialId.trim()
              : null;
          const upd = await client.query<{ credential_id: string; mifare_uid_hex: string }>(
            `UPDATE public.credential_media_pass cmp
                SET scope_1_door_status = 'REVOKED',
                    revoked_at = NOW(),
                    revoked_reason = $3,
                    revoked_by_actor = $4
               FROM public.reservation_stay_occupant rso
              WHERE cmp.tenant_id = $1::uuid
                AND rso.tenant_id = $1::uuid
                AND cmp.stay_id = rso.stay_id
                AND rso.reservation_id = $2::uuid
                AND cmp.scope_1_door_status <> 'REVOKED'
                AND ($5::uuid IS NULL OR cmp.credential_id = $5::uuid)
              RETURNING cmp.credential_id::text, cmp.mifare_uid_hex`,
            [tenantUuid, resolved.reservationId, revokeReason, actorLabel, specificCredId],
          );
          return {
            resolved,
            revokedRows: upd.rows,
          };
        });

        if (!revokeResult) {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'RESERVATION_NOT_FOUND' }));
          return;
        }

        // Create Front Desk key-reissue ticket in PostgreSQL
        let ticketId: string | null = null;
        try {
          const ticketRepo = new ServiceTicketRepository(pgDriver);
          if (staffAuthValid && !staffActor?.roleCode?.trim()) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'STAFF_ROLE_CODE_REQUIRED' }));
            return;
          }
          const ticket = await ticketRepo.createTicket(
            {
              tenantId,
              actorKind: staffAuthValid ? 'STAFF' : 'GUEST',
              actorUserUuid: staffAuthValid ? (staffActor?.userId ?? revokeResult.resolved.primaryProfileId) : revokeResult.resolved.primaryProfileId,
              actorRoleCode: staffAuthValid ? staffActor!.roleCode!.trim() : 'GUEST',
              departmentNo: staffAuthValid ? 5 : 18,
              privilegeTier: staffAuthValid ? 20 : 0,
            },
            {
              inboundChannel: staffAuthValid ? 'FRONT_DESK' : 'GUEST_SUPERAPP',
              categoryCode: 'GENERAL_SUPPORT',
              priorityCode: 'HIGH',
              subject: `Digital Key Revoked — Room ${revokeResult.resolved.unitNumber ?? 'Unassigned'} (${revokeResult.resolved.pnrCode})`,
              descriptionText: `Guest/Staff revoked ${revokeResult.revokedRows.length} digital key(s). Reason: ${revokeReason}. Please verify ID and reissue room keycard/BLE credential.`,
              // P1-09: Route Lost Phone / Revoke Digital Key security tickets to Campus Security (Dept 19) or Front Office (Dept 5), never Dept 1 GM
              targetDepartmentNo: /LOST|STOLEN|THEFT|SECURITY/i.test(revokeReason) ? 19 : 5,
              visibilityScope: 'DEPARTMENT_ALL',
              isGuestVisible: true,
              profileId: revokeResult.resolved.primaryProfileId,
              ...(revokeResult.resolved.assignedUnitId ? { unitId: revokeResult.resolved.assignedUnitId } : {}),
            },
          );
          ticketId = ticket.ticket_id;
        } catch {
          // Non-fatal if ticket catalog/actor constraint differs; key is already REVOKED in PG
        }

        // Sync in-memory store check-in status if present
        const memCi = store.mobileCheckIns.find(
          (ci) =>
            ci.reservationId.toUpperCase() === revokeResult.resolved.pnrCode.toUpperCase() ||
            ci.reservationId === revokeResult.resolved.reservationId,
        );
        if (memCi) {
          memCi.bleKeyTokenId = null;
        }

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            status: 'REVOKED',
            reservationId: revokeResult.resolved.reservationId,
            pnrCode: revokeResult.resolved.pnrCode,
            unitNumber: revokeResult.resolved.unitNumber,
            revokedCount: revokeResult.revokedRows.length,
            revokedCredentialIds: revokeResult.revokedRows.map((r) => r.credential_id),
            ticketId,
            reason: revokeReason,
          }),
        );
        return;
      }

      // 4e. POST /api/superapp/payments/intents — Create Persisted 3DS / Pay-by-Link / Pre-Auth / EFT Payment Intent in PG
      if (pathname === '/api/superapp/payments/intents' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        if (!pgDriver) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'POSTGRES_REQUIRED' }));
          return;
        }
        if (!staffAuthValid) {
          if (!guestTokenCheck.valid || !guestTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'GUEST_STAY_TOKEN_REQUIRED' }));
            return;
          }
          if (body.reservationId && String(body.reservationId).toUpperCase() !== guestTokenCheck.subjectId.toUpperCase()) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'SUBJECT_IDOR_FORBIDDEN' }));
            return;
          }
        }
        const rawTsContractId = String(body.tsContractId ?? body.ts_contract_id ?? '').trim();
        const targetResRef =
          (!staffAuthValid && guestTokenCheck.subjectId) ||
          String(body.reservationId ?? '').trim();
        if (!targetResRef && !rawTsContractId) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'RESERVATION_ID_REQUIRED' }));
          return;
        }
        const rawMethod = String(body.paymentMethod ?? '3DS_CREDIT_CARD').toUpperCase();
        const validIntentMethods = new Set([
          '3DS_CREDIT_CARD',
          'CARD_3DS_TOKEN',
          'SAVED_VCC_TOKEN',
          'APPLE_GOOGLE_PAY',
          'EFT_IBAN_REF',
        ]);
        if (!validIntentMethods.has(rawMethod)) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'INVALID_PAYMENT_METHOD', paymentMethod: rawMethod }));
          return;
        }
        // Wave-14 Sprint 02 (P0-2 / Decision D3): Fail closed with HTTP 503 for all non-EFT online card payment intents until a live Turkish PSP is integrated
        if (rawMethod !== 'EFT_IBAN_REF') {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'ONLINE_CARD_PAYMENT_PROVIDER_NOT_CONFIGURED',
              message:
                'Online card payment provider is not configured. Please use EFT_IBAN_REF (bank transfer) or settle at Front Desk.',
              paymentMethod: rawMethod,
            }),
          );
          return;
        }
        const intentType = String(body.intentType ?? 'EFT_IBAN').toUpperCase();
        const vposGatewayCode = String(body.vposGatewayCode ?? 'EFT_FAST_IBAN').slice(0, 24);
        const initialStatus = 'PENDING_VERIFICATION';

        const tenantUuid = SUPERAPP_UUID_RE.test(tenantId.trim())
          ? tenantId.trim()
          : requireSuperAppTenantUuid(tenantId);
        const folioRepo = new CoreFolioAndNightAuditRepository(pgDriver);

        const created = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
          let resolvedTsContract: { ts_contract_id: string; buyer_profile_id: string } | null = null;
          if (rawTsContractId && SUPERAPP_UUID_RE.test(rawTsContractId)) {
            const tsCheck = await client.query<{
              ts_contract_id: string;
              buyer_profile_id: string;
              within_cooling_off: boolean;
              cooling_off_ends_at: string | null;
            }>(
              `SELECT ts_contract_id::text,
                      buyer_profile_id::text,
                      (
                        public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at) IS NULL
                        OR public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at) > NOW()
                      ) AS within_cooling_off,
                      public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at)::text AS cooling_off_ends_at
                 FROM public.timeshare_deed_contract
                WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid
                LIMIT 1`,
              [tenantUuid, rawTsContractId],
            );
            const tsRow = tsCheck.rows[0];
            if (tsRow?.within_cooling_off) {
              return {
                error: 'TKHK6502_COOLING_OFF_NO_PAYMENT' as const,
                statusCode: 422 as const,
                message: `TKHK 6502 Art. 50: No payment intent may be taken during the 14-day cooling-off window (ends ${tsRow.cooling_off_ends_at ?? ''}).`,
                liveBalanceTry: '0.00',
              };
            }
            if (tsRow) {
              resolvedTsContract = {
                ts_contract_id: tsRow.ts_contract_id,
                buyer_profile_id: tsRow.buyer_profile_id,
              };
            }
          }

          const resolved = targetResRef
            ? await resolveReservationForSuperAppTx(client, tenantUuid, targetResRef)
            : null;
          if (!resolved && !resolvedTsContract) return null;

          const liveBalanceTry = resolved
            ? await folioRepo.getReservationBalanceTry(tenantId, resolved.reservationId)
            : '0.00';
          const requestedMoney =
            body.amountTry !== undefined
              ? Money.from(String(body.amountTry), 'TRY')
              : Money.from(liveBalanceTry, 'TRY');
          if (requestedMoney.toKurus() <= 0n) {
            return { error: 'AMOUNT_MUST_BE_POSITIVE' as const, statusCode: 400 as const, liveBalanceTry };
          }

          const winRes = resolved
            ? await client.query<{ folio_window_id: string }>(
                `SELECT folio_window_id::text FROM public.folio_window
                  WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
                  ORDER BY window_number ASC LIMIT 1`,
                [tenantUuid, resolved.reservationId],
              )
            : { rows: [] };
          const folioWindowId = winRes.rows[0]?.folio_window_id ?? null;
          const paymentIntentId = randomUUID();
          const holdToken = randomUUID();
          const idempotencyKey =
            typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()
              ? body.idempotencyKey.trim().slice(0, 128)
              : `INTENT:${resolved?.reservationId ?? resolvedTsContract?.ts_contract_id}:${Date.now()}:${paymentIntentId.slice(0, 8)}`;
          const paymentTokenRef =
            rawMethod === 'EFT_IBAN_REF' && typeof body.paymentToken === 'string' && body.paymentToken.trim()
              ? body.paymentToken.trim().slice(0, 128)
              : null;
          const expiresAt = new Date(Date.now() + 30 * 60_000).toISOString();

          const ins = await client.query<{
            payment_intent_id: string;
            reservation_id: string | null;
            ts_contract_id: string | null;
            amount_requested: string;
            currency_code: string;
            vpos_gateway_code: string;
            payment_method: string;
            intent_type: string;
            webhook_status: string;
            expires_at: string;
          }>(
            `INSERT INTO public.pay_by_link_intent (
               payment_intent_id, tenant_id, reservation_id, ts_contract_id, owner_profile_id,
               hold_generation_token,
               amount_requested, currency_code, installment_count, vpos_gateway_code,
               webhook_status, expires_at, payment_method, intent_type,
               payment_token_ref, idempotency_key, folio_window_id
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
               $6::uuid,
               $7::numeric(18,2), 'TRY', $8::smallint, $9,
               $10, $11::timestamptz, $12, $13,
               $14, $15, $16::uuid
             )
             ON CONFLICT (tenant_id, idempotency_key) WHERE idempotency_key IS NOT NULL
             DO UPDATE SET updated_at = NOW()
             RETURNING payment_intent_id::text, reservation_id::text, ts_contract_id::text, amount_requested::text,
                       TRIM(currency_code) AS currency_code, vpos_gateway_code, payment_method,
                       intent_type, webhook_status, expires_at::text`,
            [
              paymentIntentId,
              tenantUuid,
              resolved?.reservationId ?? null,
              resolvedTsContract?.ts_contract_id ?? null,
              resolvedTsContract?.buyer_profile_id ?? null,
              holdToken,
              requestedMoney.amount.toFixed(2),
              Math.max(1, Math.min(12, Number(body.installmentCount ?? 1) || 1)),
              vposGatewayCode,
              initialStatus,
              expiresAt,
              rawMethod,
              intentType,
              paymentTokenRef,
              idempotencyKey,
              folioWindowId,
            ],
          );
          return { intent: ins.rows[0]!, liveBalanceTry };
        });

        if (!created) {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'RESERVATION_NOT_FOUND' }));
          return;
        }
        if ('error' in created) {
          const errStatus: number = typeof created.statusCode === 'number' ? created.statusCode : 400;
          res.writeHead(errStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: created.error,
              ...('message' in created && created.message ? { message: created.message } : {}),
              folioBalanceTry: created.liveBalanceTry,
            }),
          );
          return;
        }
        res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            paymentIntent: created.intent,
            folioBalanceTry: created.liveBalanceTry,
          }),
        );
        return;
      }

      // 4f. GET /api/superapp/payments/intents — List Persisted Payment Intents for Reservation
      if (pathname === '/api/superapp/payments/intents' && req.method === 'GET') {
        if (!pgDriver) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'POSTGRES_REQUIRED' }));
          return;
        }
        const queryResRef = parsedUrl.searchParams.get('reservationId') || '';
        if (!staffAuthValid) {
          if (!guestTokenCheck.valid || !guestTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'GUEST_STAY_TOKEN_REQUIRED' }));
            return;
          }
          if (queryResRef && queryResRef.toUpperCase() !== guestTokenCheck.subjectId.toUpperCase()) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'SUBJECT_IDOR_FORBIDDEN' }));
            return;
          }
        }
        const targetResRef = (!staffAuthValid && guestTokenCheck.subjectId) || queryResRef;
        const tenantUuid = SUPERAPP_UUID_RE.test(tenantId.trim())
          ? tenantId.trim()
          : requireSuperAppTenantUuid(tenantId);
        const rows = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
          const resolved = targetResRef
            ? await resolveReservationForSuperAppTx(client, tenantUuid, targetResRef)
            : null;
          if (targetResRef && !resolved) return null;
          const resQ = await client.query(
            `SELECT payment_intent_id::text, reservation_id::text, amount_requested::text,
                    TRIM(currency_code) AS currency_code, vpos_gateway_code, payment_method,
                    intent_type, webhook_status, bank_rrn_auth_code,
                    webhook_verified_at::text, captured_at::text, expires_at::text, created_at::text
               FROM public.pay_by_link_intent
              WHERE tenant_id = $1::uuid
                AND ($2::uuid IS NULL OR reservation_id = $2::uuid)
              ORDER BY created_at DESC
              LIMIT 50`,
            [tenantUuid, resolved?.reservationId ?? null],
          );
          return resQ.rows;
        });
        if (rows === null) {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'RESERVATION_NOT_FOUND' }));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, paymentIntents: rows }));
        return;
      }

      // 4g. POST /api/superapp/payments/intents/webhook — Verified 3DS / Pay-by-Link / Pre-Auth Gateway Callback
      if (pathname === '/api/superapp/payments/intents/webhook' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        if (!pgDriver) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'POSTGRES_REQUIRED' }));
          return;
        }
        const webhookSecret = (
          options?.paymentWebhookSecret ??
          process.env['PANOPTESH_PAYMENT_WEBHOOK_SECRET'] ??
          ''
        ).trim();
        if (!webhookSecret) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'PAYMENT_WEBHOOK_SECRET_NOT_CONFIGURED',
              message: 'PANOPTESH_PAYMENT_WEBHOOK_SECRET must be configured before accepting payment webhooks.',
            }),
          );
          return;
        }
        const providedSig = String(req.headers['x-payment-webhook-signature'] ?? '').trim();
        const paymentIntentId = String(body.paymentIntentId ?? '').trim();
        const nextStatus = String(body.status ?? body.webhookStatus ?? '').toUpperCase();
        const bankRrnAuthCode = String(body.bankRrnAuthCode ?? body.authCode ?? '').trim().slice(0, 32);

        const expectedSig = createHmac('sha256', webhookSecret)
          .update(`${paymentIntentId}:${nextStatus}:${bankRrnAuthCode}`)
          .digest('hex');

        const providedBuf = Buffer.from(providedSig, 'utf8');
        const expectedBuf = Buffer.from(expectedSig, 'utf8');
        const sigMatches =
          providedBuf.length > 0 &&
          providedBuf.length === expectedBuf.length &&
          timingSafeEqual(providedBuf, expectedBuf);

        const hasFinanceAuditAbac =
          staffAuthValid && staffActor !== null && can(staffActor, 'FIN_AUDIT_VERIFY').allowed;

        if (!sigMatches) {
          if (!hasFinanceAuditAbac) {
            if (staffAuthValid) {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'FIN_AUDIT_VERIFY_REQUIRED',
                  message:
                    'Staff-triggered payment webhook updates require FIN_AUDIT_VERIFY privilege or a valid x-payment-webhook-signature HMAC-SHA256 header.',
                }),
              );
              return;
            }
            res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'INVALID_WEBHOOK_SIGNATURE',
                message: 'Valid x-payment-webhook-signature HMAC-SHA256 header required.',
              }),
            );
            return;
          }

          // Wave-16 Sprint 02 (O-P0-2): Manual CAPTURED/BANK_CONFIRMED without valid PSP HMAC
          // requires cryptographic dual-control Maker-Checker approval (signed approverSessionToken + approvalNonce).
          if (nextStatus === 'CAPTURED' || nextStatus === 'BANK_CONFIRMED') {
            if (!pgDriver) {
              res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'POSTGRES_PERSISTENCE_UNAVAILABLE',
                  message: 'PostgreSQL driver is required for cryptographic Maker-Checker verification.',
                }),
              );
              return;
            }
            const rawApproverToken =
              typeof body['approverSessionToken'] === 'string' && body['approverSessionToken'].trim()
                ? body['approverSessionToken'].trim()
                : typeof req.headers['x-approver-session'] === 'string' && req.headers['x-approver-session'].trim()
                  ? req.headers['x-approver-session'].trim()
                  : '';
            const rawApprovalNonce =
              typeof body['approvalNonce'] === 'string' && body['approvalNonce'].trim()
                ? body['approvalNonce'].trim()
                : typeof req.headers['x-approval-nonce'] === 'string' && req.headers['x-approval-nonce'].trim()
                  ? req.headers['x-approval-nonce'].trim()
                  : '';

            const mcResult = await verifyCryptographicMakerCheckerAsync({
              driver: pgDriver,
              makerActor: staffActor!,
              approverSessionToken: rawApproverToken,
              approvalNonce: rawApprovalNonce,
              actionScope: 'payment:manual-capture',
              requestFingerprint: `${paymentIntentId}|${nextStatus}|${String(body['bankRrnAuthCode'] ?? '')}`,
              requiredActionKeys: ['FIN_AUDIT_VERIFY', 'FIN_REBATE_POST'],
              hmacSecret: sessionSecret,
            });
            if (!mcResult.ok) {
              res.writeHead(mcResult.status, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: mcResult.error,
                  message: mcResult.message,
                }),
              );
              return;
            }
          }
        }
        if (!SUPERAPP_UUID_RE.test(paymentIntentId)) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'INVALID_PAYMENT_INTENT_ID' }));
          return;
        }
        const allowedWebhookStatuses = new Set([
          'AUTHORIZED',
          'VERIFIED',
          'BANK_CONFIRMED',
          'PRE_AUTH_HELD',
          'CAPTURED',
          'DECLINED',
          'FAILED',
          'CANCELLED',
        ]);
        if (!allowedWebhookStatuses.has(nextStatus)) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'INVALID_WEBHOOK_STATUS', status: nextStatus }));
          return;
        }
        if (
          (nextStatus === 'AUTHORIZED' ||
            nextStatus === 'CAPTURED' ||
            nextStatus === 'VERIFIED' ||
            nextStatus === 'BANK_CONFIRMED') &&
          !bankRrnAuthCode
        ) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'BANK_RRN_AUTH_CODE_REQUIRED' }));
          return;
        }

        const tenantUuid = SUPERAPP_UUID_RE.test(tenantId.trim())
          ? tenantId.trim()
          : requireSuperAppTenantUuid(tenantId);
        const webhookResult = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
          const existingRes = await client.query<{
            webhook_status: string | null;
            payment_method: string | null;
            vpos_gateway_code: string | null;
          }>(
            `SELECT webhook_status, payment_method, vpos_gateway_code
               FROM public.pay_by_link_intent
              WHERE tenant_id = $1::uuid
                AND payment_intent_id = $2::uuid
              FOR UPDATE`,
            [tenantUuid, paymentIntentId],
          );
          const existingRow = existingRes.rows[0];
          if (!existingRow) {
            return { outcome: 'NOT_FOUND' as const };
          }
          if (String(existingRow.webhook_status ?? '').toUpperCase() === 'SETTLED') {
            return { outcome: 'ALREADY_SETTLED' as const };
          }
          // Wave-14 Sprint 02 (P0-2 / Decision D3): Block capturing/authorizing non-EFT (IYZICO_3DS / card) intents when no live PSP is configured
          const existingMethod = String(existingRow.payment_method ?? '').toUpperCase();
          const existingGateway = String(existingRow.vpos_gateway_code ?? '').toUpperCase();
          const isPositiveSettlementTransition =
            nextStatus === 'CAPTURED' ||
            nextStatus === 'AUTHORIZED' ||
            nextStatus === 'VERIFIED' ||
            nextStatus === 'BANK_CONFIRMED' ||
            nextStatus === 'PRE_AUTH_HELD';
          if (
            isPositiveSettlementTransition &&
            (existingMethod !== 'EFT_IBAN_REF' || existingGateway.includes('IYZICO'))
          ) {
            return { outcome: 'ONLINE_CARD_NOT_CONFIGURED' as const };
          }
          const upd = await client.query<{
            payment_intent_id: string;
            reservation_id: string;
            webhook_status: string;
            bank_rrn_auth_code: string | null;
            webhook_verified_at: string | null;
            captured_at: string | null;
          }>(
            `UPDATE public.pay_by_link_intent
                SET webhook_status = $3::varchar,
                    bank_rrn_auth_code = COALESCE(NULLIF($4::varchar, ''), bank_rrn_auth_code),
                    webhook_verified_at = NOW(),
                    captured_at = CASE WHEN $3::varchar IN ('CAPTURED', 'VERIFIED', 'BANK_CONFIRMED') THEN NOW() ELSE captured_at END,
                    updated_at = NOW()
              WHERE tenant_id = $1::uuid
                AND payment_intent_id = $2::uuid
                AND COALESCE(webhook_status, '') <> 'SETTLED'
              RETURNING payment_intent_id::text, reservation_id::text, webhook_status,
                        bank_rrn_auth_code, webhook_verified_at::text, captured_at::text`,
            [tenantUuid, paymentIntentId, nextStatus, bankRrnAuthCode],
          );
          return { outcome: 'UPDATED' as const, row: upd.rows[0] ?? null };
        });

        if (webhookResult.outcome === 'NOT_FOUND' || (webhookResult.outcome === 'UPDATED' && !webhookResult.row)) {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'PAYMENT_INTENT_NOT_FOUND' }));
          return;
        }
        if (webhookResult.outcome === 'ALREADY_SETTLED') {
          res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'PAYMENT_INTENT_ALREADY_SETTLED',
              message: 'Payment intent is already SETTLED and cannot be replayed.',
            }),
          );
          return;
        }
        if (webhookResult.outcome === 'ONLINE_CARD_NOT_CONFIGURED') {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'ONLINE_CARD_PAYMENT_PROVIDER_NOT_CONFIGURED',
              message:
                'Non-EFT online card payment intents cannot be captured or verified without a configured Turkish PSP integration.',
            }),
          );
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, paymentIntent: webhookResult.row }));
        return;
      }

      // 5. POST /api/superapp/mobile-checkin (Sprint 09: Real PG Stay, KBS 1774 + KVKK + Signature, HK INSPECTED Gate, Real KBS_EGM Outbox)
      if (pathname === '/api/superapp/mobile-checkin' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        if (!staffAuthValid) {
          if (!guestTokenCheck.valid || !guestTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'GUEST_STAY_TOKEN_REQUIRED',
                message: 'Guest check-in requires a valid x-guest-stay-token or staff session.',
              }),
            );
            return;
          }
          if (body.reservationId && String(body.reservationId).toUpperCase() !== guestTokenCheck.subjectId.toUpperCase()) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'SUBJECT_IDOR_FORBIDDEN',
                message: 'Guest stay token reservationId does not match requested reservationId.',
              }),
            );
            return;
          }
        }
        const reservationRef =
          (!staffAuthValid && guestTokenCheck.subjectId) ||
          String(body.reservationId || '').trim();
        if (!reservationRef) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'RESERVATION_ID_REQUIRED',
              message: 'A valid reservationId or PNR is required for mobile pre-check-in.',
            }),
          );
          return;
        }

        // KBS Law 1774 identity fields + KVKK consent + digital signature
        const rawTcknOrPassport = String(
          body.tcknOrPassport ?? body.tckn ?? body.tcKimlikNo ?? body.passportNo ?? body.passportNumber ?? '',
        ).trim();
        const rawTckn = String(body.tckn ?? body.tcKimlikNo ?? (/^\d{11}$/.test(rawTcknOrPassport) ? rawTcknOrPassport : '')).trim();
        const rawPassport = String(
          body.passportNo ?? body.passportNumber ?? (!/^\d{11}$/.test(rawTcknOrPassport) ? rawTcknOrPassport : ''),
        ).trim();
        const tcknVerified = rawTckn.length > 0 && isValidTckn(rawTckn);
        const passportVerified = rawPassport.length >= 5 && /^[A-Z0-9-]{5,24}$/i.test(rawPassport);
        const rawCitizenship = String(body.citizenshipCountry ?? body.nationalityIso3 ?? '').trim().toUpperCase();
        const citizenshipCountry =
          normalizeIsoCountryToIso3(rawCitizenship) ? rawCitizenship : '';
        const rawBirthDate = String(body.birthDate ?? '').trim();
        const birthDateValid = /^\d{4}-\d{2}-\d{2}$/.test(rawBirthDate);
        const requestedGender = normalizeKbsGender(
          typeof body.gender === 'string'
            ? body.gender
            : typeof body.guestGender === 'string'
              ? body.guestGender
              : null,
        );
        const idDocumentRef =
          typeof body.idDocumentRef === 'string' && body.idDocumentRef.trim()
            ? body.idDocumentRef.trim().slice(0, 512)
            : typeof body.idDocumentBase64 === 'string' && body.idDocumentBase64.trim()
              ? `data:id-upload;sha256:${createHash('sha256').update(body.idDocumentBase64.trim()).digest('hex')}`
              : null;
        // Wave-16 Sprint 03 (O-P2-11): Separate mandatory Law 1774 KBS identity processing
        // (KVKK Art. 5/2-ç statutory legal obligation — informational notice, NEVER gated on
        // explicit/marketing consent) from optional marketing/commercial explicit consent.
        const kbsStatutoryLegalBasis = 'KVKK_ART_5_2_C_LAW_1774_KBS' as const;
        const marketingConsent =
          body.marketingConsent === true || body.iysMarketingConsent === true;
        const kvkkConsentAccepted =
          marketingConsent || body.kvkkConsent === true || body.kvkkConsentAccepted === true;
        const kvkkConsentVersion =
          typeof body.kvkkConsentVersion === 'string' && body.kvkkConsentVersion.trim().length > 0
            ? body.kvkkConsentVersion.trim().slice(0, 64)
            : null;
        const rawSignature = String(body.digitalSignatureData ?? body.regCardSignatureUri ?? '').trim();
        const digitalSignatureHash = rawSignature
          ? createHash('sha256').update(rawSignature).digest('hex')
          : null;
        void kbsStatutoryLegalBasis;
        if (!citizenshipCountry) {
          res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'CITIZENSHIP_REQUIRED',
              message: 'Explicit valid ISO-3166 citizenshipCountry is required for KBS / KVKK mobile check-in.',
            }),
          );
          return;
        }
        if ((citizenshipCountry === 'TR' || citizenshipCountry === 'TUR') && !tcknVerified) {
          res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'INVALID_TURKISH_TCKN',
              message:
                'Turkish citizens (TR/TUR) must provide a valid 11-digit T.C. Kimlik Numarası (TCKN) for KBS Law 1774 mobile check-in.',
            }),
          );
          return;
        }

        if (!pgDriver) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'POSTGRES_PERSISTENCE_UNAVAILABLE',
              message: 'Mobile pre-check-in requires live PostgreSQL reservation & room readiness verification.',
            }),
          );
          return;
        }

        const tenantUuid = SUPERAPP_UUID_RE.test(tenantId.trim())
          ? tenantId.trim()
          : requireSuperAppTenantUuid(tenantId);
        const nowIso = new Date().toISOString();

        // First look up real reservation + profile + assigned physical_unit + building block + open folio window + live tenant business_date + monotonic DB key seq
        const preLookupResult = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
          const resolved = await resolveReservationForSuperAppTx(client, tenantUuid, reservationRef);
          const liveBusinessDate = await resolveBusinessDateTx(client, tenantUuid);
          const seqRes = await client.query<{ seq_no: number }>(
            `SELECT nextval('public.credential_media_pass_kale_seq')::int AS seq_no`,
          );
          let resolvedBuildingBlock: string | null = null;
          let resolvedFolioWindowId: string | null = null;
          if (resolved?.assignedUnitId) {
            const blkRes = await client.query<{ block_code: string | null }>(
              `SELECT COALESCE(b.block_code, u.block_id::text) AS block_code
                 FROM public.physical_unit u
                 LEFT JOIN public.campus_building_block b
                   ON b.tenant_id = u.tenant_id AND b.block_id = u.block_id
                WHERE u.tenant_id = $1::uuid AND u.unit_id = $2::uuid
                LIMIT 1`,
              [tenantUuid, resolved.assignedUnitId],
            );
            resolvedBuildingBlock = blkRes.rows[0]?.block_code?.trim() || null;
          }
          if (resolved?.reservationId) {
            const fwRes = await client.query<{ folio_window_id: string | null }>(
              `SELECT folio_window_id::text AS folio_window_id
                 FROM public.folio_window
                WHERE tenant_id = $1::uuid
                  AND reservation_id = $2::uuid
                  AND window_status = 'OPEN'
                ORDER BY window_number ASC
                LIMIT 1`,
              [tenantUuid, resolved.reservationId],
            );
            resolvedFolioWindowId = fwRes.rows[0]?.folio_window_id?.trim() || null;
          }
          return {
            resolved,
            liveBusinessDate,
            nextSequenceCounter: Number(seqRes.rows[0]?.seq_no ?? 1000),
            resolvedBuildingBlock,
            resolvedFolioWindowId,
          };
        });
        const preLookup = preLookupResult.resolved;
        const preBusinessDate = preLookupResult.liveBusinessDate;
        const nextSequenceCounter = preLookupResult.nextSequenceCounter;
        const resolvedBuildingBlock = preLookupResult.resolvedBuildingBlock;
        const resolvedFolioWindowId = preLookupResult.resolvedFolioWindowId;

        if (!preLookup) {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'RESERVATION_NOT_FOUND',
              message: `No reservation found for '${reservationRef}'.`,
            }),
          );
          return;
        }

        // Validate optional companions (sharers) array for KBS Law 1774 compliance
        interface NormalizedCompanion {
          readonly firstName: string;
          readonly lastName: string;
          readonly identityDocType: 'TCKK' | 'PASSPORT';
          readonly tcknOrPassport: string;
          readonly citizenshipCountry: string;
          readonly nationalityIso3: string;
          readonly gender: 'M' | 'F';
          readonly birthDate: string;
        }
        const normalizedCompanions: NormalizedCompanion[] = [];
        if (Array.isArray(body.companions)) {
          for (let idx = 0; idx < body.companions.length; idx++) {
            const rawComp = body.companions[idx] as Record<string, unknown> | null;
            if (!rawComp || typeof rawComp !== 'object') continue;
            const cFirst = String(rawComp.firstName ?? '').trim();
            const cLast = String(rawComp.lastName ?? '').trim();
            const cDoc = String(rawComp.tcknOrPassport ?? rawComp.tckn ?? rawComp.passportNo ?? '').trim();
            const cIsTckn = /^\d{11}$/.test(cDoc) && isValidTckn(cDoc);
            const cIsPassport = !cIsTckn && cDoc.length >= 5 && /^[A-Z0-9-]{5,24}$/i.test(cDoc);
            const cCitRaw = String(rawComp.citizenshipCountry ?? rawComp.nationalityIso3 ?? (cIsTckn ? 'TR' : '')).trim();
            const cIso3 = normalizeIsoCountryToIso3(cCitRaw);
            const cGender = normalizeKbsGender(String(rawComp.gender ?? rawComp.guestGender ?? ''));
            const cBirth = String(rawComp.birthDate ?? '').trim();
            if (!cFirst || !cLast || (!cIsTckn && !cIsPassport) || !/^\d{4}-\d{2}-\d{2}$/.test(cBirth) || !cIso3 || !cGender) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'KBS_INCOMPLETE_IDENTITY_DATA',
                  companionIndex: idx,
                  message:
                    'Each companion requires firstName, lastName, valid TCKN or passportNo, citizenshipCountry, gender (M/F), and birthDate (YYYY-MM-DD).',
                }),
              );
              return;
            }
            normalizedCompanions.push({
              firstName: cFirst,
              lastName: cLast,
              identityDocType: cIsTckn ? 'TCKK' : 'PASSPORT',
              tcknOrPassport: cDoc,
              citizenshipCountry: cIso3 === 'TUR' ? 'TR' : cCitRaw.slice(0, 2).toUpperCase(),
              nationalityIso3: cIso3,
              gender: cGender,
              birthDate: cBirth,
            });
          }
        }

        const resolvedGuestName =
          String(body.guestName ?? '').trim() ||
          `${preLookup.firstName} ${preLookup.lastName}`.trim();
        const effectiveIdentityDoc =
          (tcknVerified ? rawTckn : passportVerified ? rawPassport : preLookup.tcknOrPassport) ?? '';
        const effectiveIdentityVerified =
          tcknVerified ||
          passportVerified ||
          (effectiveIdentityDoc.length >= 5 && (isValidTckn(effectiveIdentityDoc) || /^[A-Z0-9-]{5,24}$/i.test(effectiveIdentityDoc)));
        const rawEffectiveNat = citizenshipCountry;
        const effectiveNationalityIso3 = normalizeIsoCountryToIso3(rawEffectiveNat);
        const effectiveCitizenship = effectiveNationalityIso3 === 'TUR'
          ? 'TR'
          : (rawEffectiveNat.trim().toUpperCase().slice(0, 2) || '');
        const effectiveBirthDate = birthDateValid ? rawBirthDate : preLookup.birthDate;
        const effectiveGender = requestedGender ?? normalizeKbsGender(preLookup.gender);

        if (!resolvedGuestName || !effectiveIdentityVerified) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'KBS_IDENTITY_VERIFICATION_REQUIRED',
              message:
                'KBS Law 1774 verification failed: guestName and valid Turkish TCKN or passportNo required.',
            }),
          );
          return;
        }
        if (!effectiveBirthDate) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'KBS_BIRTH_DATE_REQUIRED',
              message: 'KBS Law 1774 verification requires birthDate (YYYY-MM-DD).',
            }),
          );
          return;
        }
        if (!effectiveGender || !effectiveNationalityIso3) {
          res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'KBS_INCOMPLETE_IDENTITY_DATA',
              message: 'KBS Law 1774 verification requires gender (M/F) and citizenship/nationality ISO code.',
            }),
          );
          return;
        }
        // KVKK Art. 5/2-ç: Law 1774 KBS identity reporting is a mandatory statutory obligation
        // (informational notice only — never blocked by optional marketingConsent).

        // Wave-2 Sprint 03 (W2-3.2): Enforce businessDate >= arrivalDate gate!
        // Never flip reservation_status = 'CHECKED_IN' or issue active door keys before arrival_date.
        const isBeforeArrivalDate = preBusinessDate < preLookup.arrivalDate;

        // Check HK INSPECTED & FO availability gate on assigned physical_unit
        const isAlreadyCheckedInSameRoom =
          preLookup.reservationStatus === 'CHECKED_IN' &&
          Boolean(preLookup.assignedUnitId) &&
          preLookup.foOccupancyStatus === 'OCCUPIED';
        const roomIsReadyForCheckIn =
          !isBeforeArrivalDate &&
          Boolean(preLookup.assignedUnitId) &&
          ((preLookup.hkConditionStatus === 'INSPECTED' &&
            (preLookup.foOccupancyStatus === 'VACANT' || preLookup.foOccupancyStatus === 'RESERVED')) ||
            isAlreadyCheckedInSameRoom);

        const usbBridgeUrl =
          options?.hardwareDaemons?.usbBridgeUrl ??
          process.env['PANOPTESH_KALE_BLE_API_URL'] ??
          process.env['PANOPTESH_USB_BRIDGE_URL'];

        // Mint HMAC-SHA256 signed expiring mobile key bound to reservation + unit + monotonic DB sequence
        const credUuid = toDeterministicUuid(`cred:${tenantUuid}`, preLookup.reservationId);
        const unitNumber = preLookup.unitNumber ?? String(body.unitNumber || body.roomNumber || 'Unassigned');
        const keyExpiresAtIso = new Date(Date.now() + 24 * 3600_000).toISOString();
        const keySignPayload = `${credUuid}:${preLookup.reservationId}:${unitNumber}:${nextSequenceCounter}:${keyExpiresAtIso}`;
        const keyHmacSecret = resolveSuperAppSubjectHmacSecret(options?.sessionHmacSecret);
        const mobileKeyHmac = createHmac('sha256', keyHmacSecret).update(keySignPayload).digest('hex');
        const signedMobileKeyToken = `kale_ble_v1.${credUuid}.${nextSequenceCounter}.${Math.floor(Date.parse(keyExpiresAtIso) / 1000)}.${mobileKeyHmac}`;

        let bleKeyTokenId: string | null = null;
        let checkInStatus: LiveMobileCheckInRecord['status'] = isBeforeArrivalDate
          ? 'PRE_CHECKED_IN_AWAITING_ARRIVAL_DATE'
          : roomIsReadyForCheckIn
            ? 'PENDING_FRONT_DESK_ENCODER'
            : 'PRE_CHECKED_IN_AWAITING_ROOM';
        let encoderSource:
          | 'STATION_USB_BRIDGE'
          | 'OFFLINE_PENDING_ENCODER'
          | 'AWAITING_ROOM_READY'
          | 'AWAITING_ARRIVAL_DATE' = isBeforeArrivalDate
          ? 'AWAITING_ARRIVAL_DATE'
          : roomIsReadyForCheckIn
            ? 'OFFLINE_PENDING_ENCODER'
            : 'AWAITING_ROOM_READY';

        // Only call Kale BLE encoder if the assigned room is actually INSPECTED and ready,
        // and both buildingBlock and folioWindowId were resolved from PostgreSQL!
        // P0-09 & O-P2-5: Require DB-resolved building block and open folio window.
        if (roomIsReadyForCheckIn && usbBridgeUrl && resolvedBuildingBlock && resolvedFolioWindowId) {
          try {
            const validUntilIso = `${preLookup.departureDate}T12:00:00.000Z`;
            const hwToken =
              options?.hardwareDaemons?.hardwareServiceToken ??
              process.env['PANOPTESH_HARDWARE_SERVICE_TOKEN'] ??
              '';
            const encodeRes = await fetch(
              `${usbBridgeUrl.replace(/\/+$/, '')}/api/usb/kale-encode`,
              {
                method: 'POST',
                headers: {
                  'content-type': 'application/json',
                  ...(hwToken ? { 'x-hardware-service-token': hwToken } : {}),
                },
                body: JSON.stringify({
                  encoderStationId: 'SUPERAPP_BLE_PROVISIONER',
                  stayId: preLookup.reservationId,
                  folioWindowId: resolvedFolioWindowId,
                  buildingBlock: resolvedBuildingBlock,
                  primaryDoorAddr: preLookup.unitNumber ?? 'Unassigned',
                  validFromIso: nowIso,
                  validUntilIso,
                  keySequenceCounter: nextSequenceCounter,
                  overridePreviousGuestKeys: true,
                  doorActivationState: 'ACTIVE',
                }),
              },
            );
            if (encodeRes.ok) {
              const encoded = (await encodeRes.json()) as {
                success?: boolean;
                writeSuccess?: boolean;
                encodedPayloadHex?: string;
                keySequenceCounter?: number;
              };
              if (encoded.writeSuccess === true && typeof encoded.encodedPayloadHex === 'string' && encoded.encodedPayloadHex.length > 0) {
                bleKeyTokenId = signedMobileKeyToken;
                checkInStatus = 'CHECKED_IN_BLE_ISSUED';
                encoderSource = 'STATION_USB_BRIDGE';
              }
            }
          } catch {
            // Encoder daemon offline: remain PENDING_FRONT_DESK_ENCODER without issuing ACTIVE pass or OCCUPIED room
          }
        }

        const checkIn: LiveMobileCheckInRecord = {
          reservationId: preLookup.pnrCode,
          guestName: resolvedGuestName,
          unitNumber,
          bleKeyTokenId,
          status: checkInStatus,
          checkInTimeIso: nowIso,
        };

        const txOutcome = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
          const businessDate = await resolveBusinessDateTx(client, tenantUuid);
          const vknRes = await client.query<{ vkn_id: string }>(
            `SELECT vkn_id::text FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid LIMIT 1`,
            [tenantUuid],
          );
          const sellerVknId = preLookup.sellerVknId ?? vknRes.rows[0]?.vkn_id;
          if (!sellerVknId) {
            throw new Error('LEGAL_ENTITY_VKN_NOT_FOUND');
          }

          // 1. Persist KBS 1774 identity fields + encrypted TCKN/Passport + ID ref + KVKK consent & version to golden_profile
          const nameParts = resolvedGuestName.split(/\s+/);
          const firstName = nameParts[0] || preLookup.firstName;
          const lastName = nameParts.slice(1).join(' ') || preLookup.lastName;
          const identityDocType = tcknVerified ? 'TCKK' : 'PASSPORT';
          const keyRepo = new PostgresSubjectEncryptionKeyRepository({ driver: pgDriver });
          const subjectDek = await keyRepo.ensureOrLoadSubjectDekTx(client, {
            profileId: preLookup.primaryProfileId,
            tenantId: tenantUuid,
          });
          const tcknPlaintext = tcknVerified
            ? rawTckn
            : identityDocType === 'TCKK'
              ? effectiveIdentityDoc
              : '';
          const passportPlaintext = passportVerified
            ? rawPassport
            : identityDocType === 'PASSPORT'
              ? effectiveIdentityDoc
              : '';
          const tcknEncryptedVal = tcknPlaintext
            ? encryptSubjectPiiFieldWithDek(tcknPlaintext, subjectDek.dekBuffer, subjectDek.keyVersion)
            : null;
          const passportEncryptedVal = passportPlaintext
            ? encryptSubjectPiiFieldWithDek(passportPlaintext, subjectDek.dekBuffer, subjectDek.keyVersion)
            : null;

          const identityBlindIndex = computeIdentityDocBlindIndex(effectiveIdentityDoc);
          await client.query(
            `UPDATE public.golden_profile
                SET identity_doc_type = $3,
                    tckn_or_passport = NULL,
                    identity_doc_blind_index = $4,
                    citizenship_country = $5,
                    birth_date = $6::date,
                    first_name = $7,
                    last_name = $8,
                    id_document_ref = COALESCE($9, id_document_ref),
                    kvkk_consent_accepted = $10::boolean,
                    kvkk_consent_at = CASE WHEN $10::boolean THEN COALESCE(kvkk_consent_at, NOW()) ELSE kvkk_consent_at END,
                    kvkk_consent_version = $12,
                    tckn_encrypted = COALESCE($13, tckn_encrypted),
                    passport_encrypted = COALESCE($14, passport_encrypted),
                    key_version = $15,
                    gender = $11
              WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
            [
              tenantUuid,
              preLookup.primaryProfileId,
              identityDocType,
              identityBlindIndex,
              effectiveCitizenship,
              effectiveBirthDate,
              firstName,
              lastName,
              idDocumentRef,
              kvkkConsentAccepted,
              effectiveGender,
              kvkkConsentVersion,
              tcknEncryptedVal,
              passportEncryptedVal,
              subjectDek.keyVersion,
            ],
          );

          // Ensure primary folio_window (window 1) exists for this real reservation
          const resFolioWin = await client.query<{ folio_window_id: string }>(
            `INSERT INTO public.folio_window (
               folio_window_id, tenant_id, reservation_id, window_number, window_purpose,
               seller_vkn_id, payer_profile_id, window_status
             ) VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'ACCOMMODATION', $4::uuid, $5::uuid, 'OPEN')
             ON CONFLICT (reservation_id, window_number) DO UPDATE SET
               window_status = folio_window.window_status
             RETURNING folio_window_id::text`,
            [randomUUID(), tenantUuid, preLookup.reservationId, sellerVknId, preLookup.primaryProfileId],
          );
          const resolvedPrimaryWindowId = resFolioWin.rows[0]!.folio_window_id;

          // Compute completed months at arrival from real birthDate & arrivalDate
          const birthMs = Date.parse(`${effectiveBirthDate}T00:00:00Z`);
          const arrivalMs = Date.parse(`${preLookup.arrivalDate}T00:00:00Z`);
          const completedMonths = Number.isFinite(birthMs) && Number.isFinite(arrivalMs) && arrivalMs >= birthMs
            ? Math.min(1200, Math.max(0, Math.floor((arrivalMs - birthMs) / (30.4375 * 86_400_000))))
            : 360;

          const stayUuid = toDeterministicUuid(`stay:${tenantUuid}`, preLookup.reservationId);
          const sigUri = rawSignature ? rawSignature.slice(0, 512) : preLookup.pnrCode;
          const isPreArrivalTx = businessDate < preLookup.arrivalDate;
          const awaitingStatus = isPreArrivalTx
            ? ('PRE_CHECKED_IN_AWAITING_ARRIVAL_DATE' as const)
            : ('PRE_CHECKED_IN_AWAITING_ROOM' as const);

          // Helper to persist companion sharers into golden_profile + reservation_stay_occupant (+ optional KBS_EGM outbox)
          const persistCompanionsTx = async (checkedInNow: boolean): Promise<Array<{ profileId: string; stayId: string; fullName: string }>> => {
            const persisted: Array<{ profileId: string; stayId: string; fullName: string }> = [];
            for (const comp of normalizedCompanions) {
              const compBlindIndex = computeIdentityDocBlindIndex(comp.tcknOrPassport);
              const existingProf = await client.query<{ profile_id: string }>(
                `SELECT profile_id::text FROM public.golden_profile
                  WHERE tenant_id = $1::uuid AND identity_doc_blind_index = $2
                  LIMIT 1`,
                [tenantUuid, compBlindIndex],
              );
              const compProfileId =
                existingProf.rows[0]?.profile_id ??
                toDeterministicUuid(`companion:${tenantUuid}`, `${preLookup.reservationId}:${comp.tcknOrPassport}`);

              if (existingProf.rows[0]) {
                const compEnc = await encryptProfileIdentityFieldsTx(pgDriver, client, {
                  profileId: compProfileId,
                  tenantId: tenantUuid,
                  rawDocument: comp.tcknOrPassport,
                  identityDocType: comp.identityDocType,
                });
                await client.query(
                  `UPDATE public.golden_profile
                      SET identity_doc_type = $3,
                          citizenship_country = $4,
                          birth_date = $5::date,
                          first_name = $6,
                          last_name = $7,
                          kvkk_consent_accepted = $8::boolean,
                          kvkk_consent_at = CASE WHEN $8::boolean THEN COALESCE(kvkk_consent_at, NOW()) ELSE kvkk_consent_at END,
                          gender = $9,
                          tckn_or_passport = NULL,
                          tckn_encrypted = COALESCE($10, tckn_encrypted),
                          passport_encrypted = COALESCE($11, passport_encrypted),
                          identity_doc_blind_index = $12,
                          key_version = $13
                    WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
                  [
                    tenantUuid,
                    compProfileId,
                    comp.identityDocType,
                    comp.citizenshipCountry,
                    comp.birthDate,
                    comp.firstName,
                    comp.lastName,
                    kvkkConsentAccepted,
                    comp.gender,
                    compEnc.tcknEncrypted,
                    compEnc.passportEncrypted,
                    compEnc.identityDocBlindIndex,
                    compEnc.keyVersion,
                  ],
                );
              } else {
                await client.query(
                  `INSERT INTO public.golden_profile (
                     profile_id, tenant_id, identity_doc_type, tckn_or_passport,
                     citizenship_country, first_name, last_name, birth_date,
                     gender, kvkk_consent_accepted, kvkk_consent_at
                   ) VALUES (
                     $1::uuid, $2::uuid, $3, NULL,
                     $4, $5, $6, $7::date,
                     $8, $9::boolean, NOW()
                   )
                   ON CONFLICT (profile_id) DO UPDATE SET
                     first_name = EXCLUDED.first_name,
                     last_name = EXCLUDED.last_name,
                     birth_date = EXCLUDED.birth_date,
                     gender = EXCLUDED.gender,
                     kvkk_consent_accepted = EXCLUDED.kvkk_consent_accepted`,
                  [
                    compProfileId,
                    tenantUuid,
                    comp.identityDocType,
                    comp.citizenshipCountry,
                    comp.firstName,
                    comp.lastName,
                    comp.birthDate,
                    comp.gender,
                    kvkkConsentAccepted,
                  ],
                );
                const compEnc = await encryptProfileIdentityFieldsTx(pgDriver, client, {
                  profileId: compProfileId,
                  tenantId: tenantUuid,
                  rawDocument: comp.tcknOrPassport,
                  identityDocType: comp.identityDocType,
                });
                await client.query(
                  `UPDATE public.golden_profile
                      SET tckn_or_passport = NULL,
                          tckn_encrypted = $3,
                          passport_encrypted = $4,
                          identity_doc_blind_index = $5,
                          key_version = $6
                    WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
                  [
                    tenantUuid,
                    compProfileId,
                    compEnc.tcknEncrypted,
                    compEnc.passportEncrypted,
                    compEnc.identityDocBlindIndex,
                    compEnc.keyVersion,
                  ],
                );
              }

              const compBirthMs = Date.parse(`${comp.birthDate}T00:00:00Z`);
              const compMonths =
                Number.isFinite(compBirthMs) && Number.isFinite(arrivalMs) && arrivalMs >= compBirthMs
                  ? Math.min(1200, Math.max(0, Math.floor((arrivalMs - compBirthMs) / (30.4375 * 86_400_000))))
                  : 360;
              const compStayId = toDeterministicUuid(
                `stay:${tenantUuid}`,
                `${preLookup.reservationId}:companion:${compProfileId}`,
              );

              if (preLookup.assignedUnitId) {
                await client.query(
                  `INSERT INTO public.reservation_stay_occupant (
                     stay_id, tenant_id, seller_vkn_id, unit_id, arrival_date, departure_date,
                     reservation_id, profile_id, sharer_arrival_date, sharer_departure_date,
                     completed_months_at_ref, target_folio_window_id, reg_card_signature_uri,
                     kbs_arrival_status, occupant_status, pre_checkin_status,
                     kvkk_consent_accepted, kvkk_consent_at, digital_signature_hash, business_date
                   ) VALUES (
                     $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, $6::date,
                     $7::uuid, $8::uuid, $5::date, $6::date,
                     $9::smallint, $10::uuid, $11,
                     $12, $13, $14,
                     $15::boolean, NOW(), $16, $17::date
                   )
                   ON CONFLICT (tenant_id, reservation_id, profile_id) DO UPDATE SET
                     kbs_arrival_status = EXCLUDED.kbs_arrival_status,
                     occupant_status = EXCLUDED.occupant_status,
                     pre_checkin_status = EXCLUDED.pre_checkin_status,
                     kvkk_consent_accepted = EXCLUDED.kvkk_consent_accepted,
                     kvkk_consent_at = NOW()`,
                  [
                    compStayId,
                    tenantUuid,
                    sellerVknId,
                    preLookup.assignedUnitId,
                    preLookup.arrivalDate,
                    preLookup.departureDate,
                    preLookup.reservationId,
                    compProfileId,
                    compMonths,
                    resolvedPrimaryWindowId,
                    sigUri,
                    checkedInNow ? 'PENDING_KBS_DISPATCH' : 'PENDING_CHECKIN',
                    checkedInNow ? 'IN_HOUSE' : 'PRE_CHECKED_IN',
                    checkedInNow ? 'CHECKED_IN' : awaitingStatus,
                    kvkkConsentAccepted,
                    digitalSignatureHash,
                    businessDate,
                  ],
                );
              }

              if (checkedInNow) {
                const kbsCompTarget = String(preLookup.kbsAuthorityType ?? '').toUpperCase().includes('JANDARMA')
                  ? 'KBS_JANDARMA'
                  : 'KBS_EGM';
                const compKbsPayload = KbsNotificationPayloadSchema.parse({
                  eventType: 'GIRIS',
                  identityNumber: comp.tcknOrPassport,
                  documentType: comp.identityDocType === 'TCKK' ? 'TC_KIMLIK_KARTI' : 'YABANCI_PASAPORT',
                  firstName: comp.firstName,
                  lastName: comp.lastName,
                  birthDate: comp.birthDate,
                  nationalityIso3: comp.nationalityIso3,
                  gender: comp.gender,
                  roomNumber: unitNumber,
                  eventTimestampIso: nowIso,
                  facilityCode: preLookup.facilityCode || '',
                  jurisdiction: kbsCompTarget === 'KBS_JANDARMA' ? 'JANDARMA' : 'EGM_POLIS',
                  reservationId: preLookup.reservationId,
                  pnrCode: preLookup.pnrCode,
                  stayId: compStayId,
                  arrivalDate: preLookup.arrivalDate,
                  departureDate: preLookup.departureDate,
                  businessDate,
                });
                await client.query(
                  `INSERT INTO public.integration_transactional_outbox (
                     outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
                     payload_jsonb, delivery_status
                   ) VALUES (
                     $1::uuid, $2::uuid, $3::uuid, $4, $5, $6::jsonb, 'PENDING'
                   )
                   ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
                  [
                    randomUUID(),
                    tenantUuid,
                    sellerVknId,
                    kbsCompTarget,
                    `KBS_GIRIS:${preLookup.reservationId}:${compStayId}`,
                    JSON.stringify({
                      ...compKbsPayload,
                      occupantRole: 'COMPANION_SHARER',
                      profileId: compProfileId,
                      unitNumber,
                      identityDocType: comp.identityDocType,
                      tcknOrPassport: comp.tcknOrPassport,
                      citizenshipCountry: comp.citizenshipCountry,
                      kvkkConsentAccepted,
                    }),
                  ],
                );
              }

              persisted.push({
                profileId: compProfileId,
                stayId: compStayId,
                fullName: `${comp.firstName} ${comp.lastName}`.trim(),
              });
            }
            return persisted;
          };

          const encoderOfflineOrFailed = checkInStatus === 'PENDING_FRONT_DESK_ENCODER';
          if (isPreArrivalTx || !roomIsReadyForCheckIn || encoderOfflineOrFailed) {
            // Either businessDate < arrivalDate, room is NOT INSPECTED / NOT READY, OR keycard encoder is offline/failed:
            // Record pre-check-in data without flipping reservation_master to CHECKED_IN, physical_unit to OCCUPIED,
            // or marking credential_media_pass = 'ACTIVE'!
            const effectivePendingStatus = encoderOfflineOrFailed ? 'PENDING_FRONT_DESK_ENCODER' : awaitingStatus;
            if (preLookup.assignedUnitId) {
              await client.query(
                `INSERT INTO public.reservation_stay_occupant (
                   stay_id, tenant_id, seller_vkn_id, unit_id, arrival_date, departure_date,
                   reservation_id, profile_id, sharer_arrival_date, sharer_departure_date,
                   completed_months_at_ref, target_folio_window_id, reg_card_signature_uri,
                   kbs_arrival_status, occupant_status, pre_checkin_status,
                   kvkk_consent_accepted, kvkk_consent_at, digital_signature_hash, business_date
                 ) VALUES (
                   $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, $6::date,
                   $7::uuid, $8::uuid, $5::date, $6::date,
                   $9::smallint, $10::uuid, $11,
                   'PENDING_CHECKIN', 'PRE_CHECKED_IN', $15,
                   $12::boolean, NOW(), $13, $14::date
                 )
                 ON CONFLICT (stay_id) DO UPDATE SET
                   target_folio_window_id = EXCLUDED.target_folio_window_id,
                   reg_card_signature_uri = EXCLUDED.reg_card_signature_uri,
                   kbs_arrival_status = 'PENDING_CHECKIN',
                   occupant_status = 'PRE_CHECKED_IN',
                   pre_checkin_status = EXCLUDED.pre_checkin_status,
                   kvkk_consent_accepted = EXCLUDED.kvkk_consent_accepted,
                   kvkk_consent_at = NOW(),
                   digital_signature_hash = COALESCE(EXCLUDED.digital_signature_hash, reservation_stay_occupant.digital_signature_hash)`,
                [
                  stayUuid,
                  tenantUuid,
                  sellerVknId,
                  preLookup.assignedUnitId,
                  preLookup.arrivalDate,
                  preLookup.departureDate,
                  preLookup.reservationId,
                  preLookup.primaryProfileId,
                  completedMonths,
                  resolvedPrimaryWindowId,
                  sigUri,
                  kvkkConsentAccepted,
                  digitalSignatureHash,
                  businessDate,
                  effectivePendingStatus,
                ],
              );
            }
            const persistedCompanions = await persistCompanionsTx(false);
            return {
              preCheckInStatus: effectivePendingStatus,
              roomReady: roomIsReadyForCheckIn && !isPreArrivalTx,
              kbsOutboxQueued: false,
              credentialId: null as string | null,
              businessDate,
              companions: persistedCompanions,
            };
          }

          // Room IS INSPECTED and available: execute real check-in!
          await client.query(
            `UPDATE public.reservation_master
                SET reservation_status = 'CHECKED_IN'
              WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
            [tenantUuid, preLookup.reservationId],
          );

          await client.query(
            `UPDATE public.physical_unit
                SET fo_occupancy_status = 'OCCUPIED'
              WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
            [tenantUuid, preLookup.assignedUnitId],
          );

          // Upsert reservation_stay_occupant with real arrival/departure dates & PENDING_KBS_DISPATCH (NEVER fake SENT_CONFIRMED!)
          await client.query(
            `INSERT INTO public.reservation_stay_occupant (
               stay_id, tenant_id, seller_vkn_id, unit_id, arrival_date, departure_date,
               reservation_id, profile_id, sharer_arrival_date, sharer_departure_date,
               completed_months_at_ref, target_folio_window_id, reg_card_signature_uri,
               kbs_arrival_status, occupant_status, pre_checkin_status,
               kvkk_consent_accepted, kvkk_consent_at, digital_signature_hash, business_date
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, $6::date,
               $7::uuid, $8::uuid, $5::date, $6::date,
               $9::smallint, $10::uuid, $11,
               'PENDING_KBS_DISPATCH', 'IN_HOUSE', 'CHECKED_IN',
               $12::boolean, NOW(), $13, $14::date
             )
             ON CONFLICT (stay_id) DO UPDATE SET
               target_folio_window_id = EXCLUDED.target_folio_window_id,
               reg_card_signature_uri = EXCLUDED.reg_card_signature_uri,
               kbs_arrival_status = 'PENDING_KBS_DISPATCH',
               occupant_status = 'IN_HOUSE',
               pre_checkin_status = 'CHECKED_IN',
               kvkk_consent_accepted = EXCLUDED.kvkk_consent_accepted,
               kvkk_consent_at = NOW(),
               digital_signature_hash = COALESCE(EXCLUDED.digital_signature_hash, reservation_stay_occupant.digital_signature_hash)`,
            [
              stayUuid,
              tenantUuid,
              sellerVknId,
              preLookup.assignedUnitId,
              preLookup.arrivalDate,
              preLookup.departureDate,
              preLookup.reservationId,
              preLookup.primaryProfileId,
              completedMonths,
              resolvedPrimaryWindowId,
              sigUri,
              kvkkConsentAccepted,
              digitalSignatureHash,
              businessDate,
            ],
          );

          // Issue HMAC-signed expiring credential_media_pass bound to stay_id, primary_profile_id, and monotonic DB sequence
          await client.query(
            `INSERT INTO public.credential_media_pass (
               credential_id, tenant_id, stay_id, holder_profile_id, target_folio_window_id,
               media_type, mifare_uid_hex, kale_key_seq_counter, scope_1_door_status,
               scope_2_wallet_mode, scope_4_board_code, key_token_hmac, expires_at
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
               'BLE_MOBILE_KEY', $6, $7, 'ACTIVE', 'FOLIO_CHARGING_ENABLED', 'FB_THERMAL',
               $8, $9::timestamptz
             )
             ON CONFLICT (credential_id) DO UPDATE SET
               target_folio_window_id = EXCLUDED.target_folio_window_id,
               mifare_uid_hex = EXCLUDED.mifare_uid_hex,
               kale_key_seq_counter = EXCLUDED.kale_key_seq_counter,
               scope_1_door_status = EXCLUDED.scope_1_door_status,
               key_token_hmac = EXCLUDED.key_token_hmac,
               expires_at = EXCLUDED.expires_at,
               revoked_at = NULL,
               revoked_reason = NULL`,
            [
              credUuid,
              tenantUuid,
              stayUuid,
              preLookup.primaryProfileId,
              resolvedPrimaryWindowId,
              `HMAC-${mobileKeyHmac.slice(0, 27)}`,
              nextSequenceCounter,
              signedMobileKeyToken,
              keyExpiresAtIso,
            ],
          );

          // Enqueue canonical KbsNotificationPayloadSchema row for Law 1774 police/gendarmerie dispatch
          const kbsTargetPrimary = String(preLookup.kbsAuthorityType ?? '').toUpperCase().includes('JANDARMA')
            ? 'KBS_JANDARMA'
            : 'KBS_EGM';
          const primaryKbsPayload = KbsNotificationPayloadSchema.parse({
            eventType: 'GIRIS',
            identityNumber: effectiveIdentityDoc,
            documentType: identityDocType === 'TCKK' ? 'TC_KIMLIK_KARTI' : 'YABANCI_PASAPORT',
            firstName,
            lastName,
            birthDate: effectiveBirthDate,
            nationalityIso3: effectiveNationalityIso3,
            gender: effectiveGender,
            roomNumber: unitNumber,
            eventTimestampIso: nowIso,
            facilityCode: preLookup.facilityCode || '',
            jurisdiction: kbsTargetPrimary === 'KBS_JANDARMA' ? 'JANDARMA' : 'EGM_POLIS',
            reservationId: preLookup.reservationId,
            pnrCode: preLookup.pnrCode,
            stayId: stayUuid,
            arrivalDate: preLookup.arrivalDate,
            departureDate: preLookup.departureDate,
            businessDate,
          });
          await client.query(
            `INSERT INTO public.integration_transactional_outbox (
               outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
               payload_jsonb, delivery_status
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4, $5, $6::jsonb, 'PENDING'
             )
             ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
            [
              randomUUID(),
              tenantUuid,
              sellerVknId,
              kbsTargetPrimary,
              `KBS_GIRIS:${preLookup.reservationId}:${stayUuid}`,
              JSON.stringify({
                ...primaryKbsPayload,
                profileId: preLookup.primaryProfileId,
                unitNumber,
                identityDocType,
                tcknOrPassport: effectiveIdentityDoc,
                citizenshipCountry: effectiveCitizenship,
                kvkkConsentAccepted,
                idDocumentRef,
              }),
            ],
          );

          const persistedCompanions = await persistCompanionsTx(true);

          return {
            preCheckInStatus: 'CHECKED_IN' as const,
            roomReady: true,
            kbsOutboxQueued: true,
            credentialId: credUuid,
            businessDate,
            companions: persistedCompanions,
          };
        });

        // W5-2.1: Inline critical KBS 1774 dispatch when a live endpoint is configured (env or DB credential)
        if (txOutcome.kbsOutboxQueued) {
          await new ExternalIntegrationHubRepository(pgDriver).dispatchCriticalStatutoryOutboxIfConfigured(
            tenantId,
            { targetSystems: ['KBS_EGM', 'KBS_JANDARMA'] },
          );
        }

        await emitCrossAppBridgeEvent(
          'SUPERAPP_MOBILE_CHECKIN',
          {
            reservationId: preLookup.reservationId,
            status: checkIn.status,
            preCheckInStatus: txOutcome.preCheckInStatus,
            roomReady: txOutcome.roomReady,
            kbsOutboxQueued: txOutcome.kbsOutboxQueued,
            companionsPersistedCount: txOutcome.companions.length,
            encoderSource,
          },
          tenantId,
        );

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            checkIn,
            preCheckInStatus: txOutcome.preCheckInStatus,
            roomReady: txOutcome.roomReady,
            roomHkCondition: preLookup.hkConditionStatus,
            roomFoOccupancy:
              txOutcome.preCheckInStatus === 'CHECKED_IN' ? 'OCCUPIED' : preLookup.foOccupancyStatus,
            businessDate: txOutcome.businessDate,
            arrivalDate: preLookup.arrivalDate,
            departureDate: preLookup.departureDate,
            kbsOutboxQueued: txOutcome.kbsOutboxQueued,
            credentialId: txOutcome.credentialId,
            keySequenceCounter: nextSequenceCounter,
            mobileKeyToken: bleKeyTokenId,
            keyExpiresAtIso: txOutcome.credentialId ? keyExpiresAtIso : null,
            companionsPersistedCount: txOutcome.companions.length,
            companions: txOutcome.companions,
            encoderSource,
          }),
        );
        return;
      }

      // 6. POST /api/superapp/rci-deposit (Law 634 KMK Art. 59: >= 15 days)
      if (pathname === '/api/superapp/rci-deposit' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        if (!staffAuthValid) {
          if (!ownerTokenCheck.valid || !ownerTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'OWNER_DEED_TOKEN_REQUIRED',
                message: 'RCI Spacebank deposit requires a verified x-owner-deed-token or staff session.',
              }),
            );
            return;
          }
          const reqOwner = body.ownerId ?? body.ownerName;
          if (reqOwner && String(reqOwner) !== ownerTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'OWNER_IDOR_FORBIDDEN',
                message: 'Owner deed token subject does not match requested ownerId.',
              }),
            );
            return;
          }
        }
        const rawDurationVal = body.periodDurationDays ?? body.periodDays;
        const rawDuration =
          rawDurationVal !== undefined
            ? typeof rawDurationVal === 'number'
              ? rawDurationVal
              : parseInt(String(rawDurationVal), 10)
            : 15;

        // Statutory validation: Minimum 15 days for Tapulu Devremülk under Law 634 KMK Art. 59
        if (isNaN(rawDuration) || rawDuration < 15) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'KMK_59_MIN_15_DAYS_VIOLATION: Deeded Tapulu Devremülk period duration cannot be shorter than 15 days under Law 634 KMK Art. 59. Minimum 15 days required for RCI Spacebank deposit.',
            }),
          );
          return;
        }

        const deedId = body.deedId ? String(body.deedId) : body.contractId ? String(body.contractId) : undefined;
        const existingDeed = deedId ? store.ownerTapuDeeds.find((d) => d.deedId === deedId) : undefined;
        if (!staffAuthValid && existingDeed && existingDeed.ownerId !== ownerTokenCheck.subjectId) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'OWNER_IDOR_FORBIDDEN',
              message: 'Cannot deposit a Tapu deed belonging to another co-owner.',
            }),
          );
          return;
        }
        const ownerId =
          (!staffAuthValid && ownerTokenCheck.subjectId) ||
          String(body.ownerId || body.ownerName || '').trim();
        if (!ownerId) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'OWNER_ID_REQUIRED',
              message: 'A verified ownerId is required for RCI Spacebank deposit.',
            }),
          );
          return;
        }
        const unitNumber = String(body.unitNumber || '');
        const annualPeriodNumber =
          body.annualPeriodNumber !== undefined
            ? typeof body.annualPeriodNumber === 'number'
              ? body.annualPeriodNumber
              : parseInt(String(body.annualPeriodNumber), 10) || 10
            : 10;

        const deed: LiveOwnerTapuDeedRecord = existingDeed
          ? { ...existingDeed, rciSpacebankStatus: 'DEPOSITED_RCI' }
          : {
              deedId: deedId || `DEED-KMK-${ownerId}-${unitNumber.replace(/\s+/g, '')}-P${annualPeriodNumber}`,
              ownerId,
              unitNumber,
              annualPeriodNumber,
              periodDurationDays: rawDuration,
              unitShare: String(body.unitShare || ''),
              arsaPayi: String(body.arsaPayi || ''),
              rciSpacebankStatus: 'DEPOSITED_RCI',
              registeredAtIso: new Date().toISOString(),
            };

        const contractId = String(body.contractId || deed.deedId);
        const ownerName = String(body.ownerName || deed.ownerId);
        const rciSpacebankDepositId = String(
          body.rciSpacebankDepositId || `RCI-DEP-${deed.deedId}`,
        );
        const rciTradingPowerPoints =
          typeof body.rciTradingPowerPoints === 'number'
            ? body.rciTradingPowerPoints
            : parseInt(String(body.rciTradingPowerPoints ?? '28'), 10) || 28;

        const nextRevision = store.revision + 1;
        const applyRciMemory = (): void => {
          const idx = store.ownerTapuDeeds.findIndex((d) => d.deedId === deed.deedId);
          if (idx >= 0) {
            store.ownerTapuDeeds[idx] = deed;
          } else {
            store.ownerTapuDeeds.push(deed);
          }
          store.revision = nextRevision;
        };

        const usageYear =
          body.usageYear !== undefined && Number.isFinite(Number(body.usageYear))
            ? Math.trunc(Number(body.usageYear))
            : new Date().getUTCFullYear();
        let lockedElection: {
          electionId: string;
          tsContractId: string;
          usageYear: number;
          annualPeriodNo: number;
          electionPath: string;
          electionStatus: string;
          rciSpacebankRef: string | null;
        } | null = null;

        if (pgDriver) {
          const tenantUuid = SUPERAPP_UUID_RE.test(tenantId.trim())
          ? tenantId.trim()
          : requireSuperAppTenantUuid(tenantId);
          try {
            const targetContract = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
              const tenantCtx = await resolveOperatorVknTx(client, tenantUuid);
              const ownerContracts = await resolveAuthenticatedOwnerContractsTx(
                client,
                tenantCtx.tenantUuid,
                tenantId,
                deed.ownerId || String(body.ownerId || ''),
                contractId || undefined,
              );
              return { tenantUuid: tenantCtx.tenantUuid, contract: ownerContracts[0]! };
            });

            const tsHoaRepo = new TimeshareHoaRepository(pgDriver);
            lockedElection = await tsHoaRepo.lockAnnualUsageElection(targetContract.tenantUuid, {
              tsContractId: targetContract.contract.tsContractId,
              usageYear,
              electionPath: 'DEPOSITED_RCI',
              annualPeriodNo: annualPeriodNumber,
              periodDurationDays: rawDuration,
              rciSpacebankRef: rciSpacebankDepositId,
              rciTradingPowerPoints,
            });

            applyRciMemory();
          } catch (txErr: unknown) {
            if (txErr instanceof FolioResolutionError) {
              res.writeHead(txErr.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: txErr.code, message: txErr.message }));
              return;
            }
            if (txErr instanceof TimeshareConflictError) {
              res.writeHead(txErr.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: txErr.code,
                  message: txErr.message,
                  details: txErr.details,
                }),
              );
              return;
            }
            throw txErr;
          }
        } else {
          applyRciMemory();
        }

        await emitCrossAppBridgeEvent(
          'SUPERAPP_RCI_DEPOSIT',
          {
            contractId,
            ownerName,
            periodDays: rawDuration,
            rciSpacebankDepositId,
            rciTradingPowerPoints,
          },
          tenantId,
        );

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, deed, election: lockedElection, revision: store.revision }));
        return;
      }

      // 6a. GET /api/superapp/owner-statement (Wave-7 Sprint 11 W7-11.4: Dated Timeshare Owner Account Statement)
      if (pathname === '/api/superapp/owner-statement' && req.method === 'GET') {
        const fromDate = (parsedUrl.searchParams.get('from') ?? '').trim();
        const toDate = (parsedUrl.searchParams.get('to') ?? '').trim();
        const format = (parsedUrl.searchParams.get('format') ?? 'json').trim().toLowerCase();
        const lang = (parsedUrl.searchParams.get('lang') ?? 'tr').trim().toLowerCase() === 'en' ? 'en' : 'tr';

        if (!staffAuthValid && (!ownerTokenCheck.valid || !ownerTokenCheck.subjectId)) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'OWNER_DEED_TOKEN_REQUIRED',
              message: 'Owner account statement requires a verified x-owner-deed-token or staff session.',
            }),
          );
          return;
        }

        if (!fromDate || !toDate) {
          res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'OWNER_STATEMENT_PERIOD_INVALID',
              message: 'Both from and to dates (YYYY-MM-DD) are required.',
            }),
          );
          return;
        }

        if (!pgDriver) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'POSTGRES_PERSISTENCE_UNAVAILABLE',
              message: 'Database connection is not configured.',
            }),
          );
          return;
        }

        const tenantUuid = SUPERAPP_UUID_RE.test(tenantId.trim())
          ? tenantId.trim()
          : toDeterministicUuid('tenant', tenantId.trim());

        try {
          let resolvedOwnerProfileId: string;
          if (staffAuthValid) {
            const staffRequestedProfileId = (parsedUrl.searchParams.get('ownerProfileId') ?? '').trim();
            if (!staffRequestedProfileId) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'OWNER_REFERENCE_REQUIRED',
                  message: 'ownerProfileId query parameter is required on staff path.',
                }),
              );
              return;
            }
            resolvedOwnerProfileId = staffRequestedProfileId;
          } else {
            // Owner path: ignore any ownerProfileId or contractNo query parameter; derive strictly from authenticated owner token
            resolvedOwnerProfileId = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
              const ownerContracts = await resolveAuthenticatedOwnerContractsTx(
                client,
                tenantUuid,
                tenantId,
                ownerTokenCheck.subjectId!,
              );
              return ownerContracts[0]!.buyerProfileId;
            });
          }

          const tsRepo = new TimeshareHoaRepository(pgDriver);
          const statement = await tsRepo.getOwnerAccountStatement(tenantUuid, {
            ownerProfileId: resolvedOwnerProfileId,
            fromDate,
            toDate,
          });

          if (format === 'html') {
            const html = renderOwnerStatementHtml(statement, { lang });
            res.writeHead(200, {
              'Content-Type': 'text/html; charset=utf-8',
              'Cache-Control': 'no-store',
            });
            res.end(html);
            return;
          }
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify({ ok: true, statement }));
          return;
        } catch (err: unknown) {
          if (err instanceof TimeshareConflictError) {
            const safe = toClientSafeError(err, err.code);
            res.writeHead(err.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: err.code, message: safe.message }));
            return;
          }
          if (err instanceof FolioResolutionError) {
            const safe = toClientSafeError(err, err.code);
            res.writeHead(err.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: err.code, message: safe.message }));
            return;
          }
          throw err;
        }
      }

      // 6b. POST /api/superapp/pay-aidat (Direct Owner Aidat Card 3DS / EFT Payment -> FIFO Interest-First + Balanced GL)
      if (pathname === '/api/superapp/pay-aidat' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        if (!staffAuthValid) {
          if (!ownerTokenCheck.valid || !ownerTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'OWNER_DEED_TOKEN_REQUIRED',
                message: 'Direct Aidat payment requires a verified x-owner-deed-token or staff session.',
              }),
            );
            return;
          }
          if (body.ownerId && String(body.ownerId) !== ownerTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'OWNER_IDOR_FORBIDDEN',
                message: 'Owner deed token subject does not match requested ownerId.',
              }),
            );
            return;
          }
        }

        if (!pgDriver) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'DATABASE_UNAVAILABLE',
              message: 'Direct Aidat payment requires live PostgreSQL persistence.',
            }),
          );
          return;
        }

        const rawAmount = body.paidAmountTry ?? body.amountTry;
        if (rawAmount === undefined || rawAmount === null || String(rawAmount).trim() === '') {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'INVALID_PAYMENT_AMOUNT',
              message: 'amountTry (or paidAmountTry) is required.',
            }),
          );
          return;
        }

        const rawMethod = String(body.paymentMethod || 'CARD_3DS').trim().toUpperCase();
        const isEftMethod =
          rawMethod === 'EFT_IBAN' ||
          rawMethod === 'EFT_IBAN_REF' ||
          rawMethod === 'EFT' ||
          rawMethod === 'BANK_TRANSFER';
        const isCashMethod = rawMethod === 'CASH';
        if (isCashMethod && !staffAuthValid) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'STAFF_AUTH_REQUIRED_FOR_CASH_AIDAT',
              message: 'Cash Aidat settlement requires authenticated staff session.',
            }),
          );
          return;
        }
        const paymentMethod: AidatPaymentMethod = isEftMethod
          ? 'EFT_IBAN'
          : isCashMethod
            ? 'CASH'
            : 'CARD_3DS';

        let paidMoney: Money;
        try {
          paidMoney = Money.from(String(rawAmount).trim(), 'TRY');
        } catch {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'INVALID_PAYMENT_AMOUNT', message: 'Invalid decimal amountTry.' }));
          return;
        }
        if (paidMoney.toKurus() <= 0n) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'INVALID_PAYMENT_AMOUNT', message: 'amountTry must be positive.' }));
          return;
        }

        const ownerId =
          (!staffAuthValid && ownerTokenCheck.subjectId) ||
          String(body.ownerId || '');
        const rawContractId = body.contractId ?? body.tsContractId ?? body.deedId;
        const contractId = rawContractId ? String(rawContractId).trim() : undefined;
        const paymentIntentIdParam =
          typeof body.paymentIntentId === 'string' && SUPERAPP_UUID_RE.test(body.paymentIntentId.trim())
            ? body.paymentIntentId.trim()
            : undefined;
        const paymentTokenRef = String(
          body.paymentTokenRef ?? body.paymentToken ?? body.cardTokenRef ?? body.paymentRef ?? '',
        ).trim();
        const ibanRef = String(
          body.ibanRef ?? body.ibanReference ?? body.paymentRef ?? body.paymentToken ?? body.referenceNo ?? '',
        ).trim();
        const paymentDate =
          typeof body.paymentDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.paymentDate)
            ? body.paymentDate
            : undefined;

        const tenantUuid = SUPERAPP_UUID_RE.test(tenantId.trim())
          ? tenantId.trim()
          : requireSuperAppTenantUuid(tenantId);
        try {
          const resolved = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const tenantCtx = await resolveOperatorVknTx(client, tenantUuid);
            const ownerContracts = await resolveAuthenticatedOwnerContractsTx(
              client,
              tenantCtx.tenantUuid,
              tenantId,
              ownerId,
              contractId,
            );
            return { tenantUuid: tenantCtx.tenantUuid, contract: ownerContracts[0]! };
          });

          let verifiedPaymentRef: string | undefined = isCashMethod ? (ibanRef || paymentTokenRef || 'CASH_DESK') : undefined;
          let settledIntentId: string | null = null;
          let vposAuthCode: string | null = null;

          // Wave-4 Sprint 01 (W4-1.2): Enforce verified payment (PCI Vault or verified pay_by_link_intent) / EFT 202 hold!
          if (isEftMethod) {
            const verifiedEftIntent = await pgDriver.withTenantTransaction(resolved.tenantUuid, async (client) => {
              const r = await client.query<{
                payment_intent_id: string;
                amount_requested: string;
                webhook_status: string;
                bank_rrn_auth_code: string | null;
              }>(
                paymentIntentIdParam
                  ? `SELECT payment_intent_id::text, amount_requested::text, webhook_status, bank_rrn_auth_code
                       FROM public.pay_by_link_intent
                      WHERE tenant_id = $1::uuid
                        AND payment_intent_id = $2::uuid
                        AND ts_contract_id = $3::uuid
                        AND webhook_status IN ('VERIFIED', 'BANK_CONFIRMED', 'AUTHORIZED', 'CAPTURED')
                        AND bank_rrn_auth_code IS NOT NULL
                      LIMIT 1`
                  : `SELECT payment_intent_id::text, amount_requested::text, webhook_status, bank_rrn_auth_code
                       FROM public.pay_by_link_intent
                      WHERE tenant_id = $1::uuid
                        AND ts_contract_id = $2::uuid
                        AND payment_method = 'EFT_IBAN_REF'
                        AND payment_token_ref = $3
                        AND webhook_status IN ('VERIFIED', 'BANK_CONFIRMED', 'AUTHORIZED', 'CAPTURED')
                        AND bank_rrn_auth_code IS NOT NULL
                      ORDER BY updated_at DESC
                      LIMIT 1`,
                paymentIntentIdParam
                  ? [
                      resolved.tenantUuid,
                      paymentIntentIdParam,
                      resolved.contract.tsContractId,
                    ]
                  : [
                      resolved.tenantUuid,
                      resolved.contract.tsContractId,
                      ibanRef.slice(0, 128),
                    ],
              );
              return r.rows[0] ?? null;
            });

            if (
              verifiedEftIntent &&
              verifiedEftIntent.bank_rrn_auth_code &&
              Money.from(verifiedEftIntent.amount_requested, 'TRY').toKurus() >= paidMoney.toKurus()
            ) {
              settledIntentId = verifiedEftIntent.payment_intent_id;
              verifiedPaymentRef = verifiedEftIntent.bank_rrn_auth_code;
            } else {
              const pendingIntentId = await pgDriver.withTenantTransaction(resolved.tenantUuid, async (client) => {
                const coolCheck = await client.query<{
                  within_cooling_off: boolean;
                  cooling_off_ends_at: string | null;
                }>(
                  `SELECT (
                            public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at) IS NULL
                            OR public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at) > NOW()
                          ) AS within_cooling_off,
                          public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at)::text AS cooling_off_ends_at
                     FROM public.timeshare_deed_contract
                    WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid
                    LIMIT 1`,
                  [resolved.tenantUuid, resolved.contract.tsContractId],
                );
                if (coolCheck.rows[0]?.within_cooling_off) {
                  throw new TimeshareConflictError(
                    'TKHK6502_COOLING_OFF_NO_PAYMENT',
                    `TKHK 6502 Art. 50: No payment intent may be taken during the 14-day cooling-off window (ends ${coolCheck.rows[0].cooling_off_ends_at ?? ''}).`,
                    422,
                  );
                }
                const newId = randomUUID();
                const refKey = (ibanRef || `EFT-${Date.now()}`).slice(0, 48).toUpperCase();
                const idempKey = `AIDAT_EFT_PENDING:${resolved.contract.tsContractId}:${refKey}:${paidMoney.amount.toFixed(2)}`;
                const ins = await client.query<{ payment_intent_id: string }>(
                  `INSERT INTO public.pay_by_link_intent (
                     payment_intent_id, tenant_id, reservation_id, ts_contract_id, owner_profile_id,
                     hold_generation_token, amount_requested, currency_code, installment_count,
                     vpos_gateway_code, webhook_status, expires_at, payment_method, intent_type,
                     payment_token_ref, idempotency_key
                   ) VALUES (
                     $1::uuid, $2::uuid, NULL, $3::uuid, $4::uuid,
                     $5::uuid, $6::numeric(18,2), 'TRY', 1,
                     'EFT_FAST_IBAN', 'PENDING_VERIFICATION', NOW() + INTERVAL '72 hours', 'EFT_IBAN_REF', 'EFT_IBAN',
                     $7, $8
                   )
                   ON CONFLICT (tenant_id, idempotency_key) WHERE idempotency_key IS NOT NULL
                   DO UPDATE SET updated_at = NOW()
                   RETURNING payment_intent_id::text`,
                  [
                    newId,
                    resolved.tenantUuid,
                    resolved.contract.tsContractId,
                    resolved.contract.buyerProfileId,
                    randomUUID(),
                    paidMoney.amount.toFixed(2),
                    (ibanRef || 'EFT-UNSPECIFIED').slice(0, 128),
                    idempKey,
                  ],
                );
                return ins.rows[0]!.payment_intent_id;
              });

              const ticketRepo = new ServiceTicketRepository(pgDriver);
              const financeTicket = await ticketRepo.createTicket(
                {
                  tenantId: resolved.tenantUuid,
                  actorUserUuid: resolved.contract.buyerProfileId,
                  actorRoleCode: 'OWNER',
                  actorKind: 'GUEST',
                  departmentNo: 18,
                  privilegeTier: 0,
                },
                {
                  inboundChannel: 'GUEST_SUPERAPP',
                  categoryCode: 'BILLING_FINANCE_DISPUTE',
                  subcategoryCode: 'EFT_AIDAT_VERIFICATION',
                  priorityCode: 'HIGH',
                  subject: `Aidat EFT/IBAN Bank Verification Required — ${resolved.contract.contractNo} (${paidMoney.amount.toFixed(2)} TRY)`,
                  descriptionText: `Owner submitted unverified EFT/IBAN reference "${ibanRef || 'UNSPECIFIED'}" for Aidat payment (${paidMoney.amount.toFixed(2)} TRY) on contract ${resolved.contract.contractNo}. Payment Intent ${pendingIntentId} is PENDING_VERIFICATION. Aidat debt remains open until Finance verifies bank receipt.`,
                  // P1-09: Route EFT bank-transfer verification tickets to Operational Finance & Accounting (Dept 16)
                  targetDepartmentNo: 16,
                  visibilityScope: 'DEPARTMENT_ALL',
                  isGuestVisible: true,
                  unitId: resolved.contract.unitId,
                  profileId: resolved.contract.buyerProfileId,
                  clientIdempotencyKey: `AIDAT_EFT_VERIFY_TKT:${pendingIntentId}`,
                },
              );

              res.writeHead(202, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: true,
                  status: 'PENDING_BANK_VERIFICATION',
                  settled: false,
                  tsContractId: resolved.contract.tsContractId,
                  contractNo: resolved.contract.contractNo,
                  paymentIntentId: pendingIntentId,
                  webhookStatus: 'PENDING_VERIFICATION',
                  financeTicketId: financeTicket.ticket_id,
                  financeTicketNo: financeTicket.ticket_no,
                  amountTry: paidMoney.amount.toFixed(2),
                  message:
                    'EFT/IBAN Aidat reference recorded and queued for Finance bank verification. Aidat balance remains open until verified.',
                }),
              );
              return;
            }
          } else if (!isCashMethod) {
            // Card-based Aidat payment (CARD_3DS | SAVED_VCC_TOKEN | etc.)
            let verifiedCardIntent: {
              payment_intent_id: string;
              amount_requested: string;
              bank_rrn_auth_code: string | null;
            } | null = null;
            if (paymentIntentIdParam) {
              verifiedCardIntent = await pgDriver.withTenantTransaction(resolved.tenantUuid, async (client) => {
                const r = await client.query<{
                  payment_intent_id: string;
                  amount_requested: string;
                  bank_rrn_auth_code: string | null;
                }>(
                  `SELECT payment_intent_id::text, amount_requested::text, bank_rrn_auth_code
                     FROM public.pay_by_link_intent
                    WHERE tenant_id = $1::uuid
                      AND payment_intent_id = $2::uuid
                      AND ts_contract_id = $3::uuid
                      AND webhook_status IN ('AUTHORIZED', 'VERIFIED', 'BANK_CONFIRMED', 'CAPTURED', 'PAID')
                      AND bank_rrn_auth_code IS NOT NULL
                    LIMIT 1`,
                  [
                    resolved.tenantUuid,
                    paymentIntentIdParam,
                    resolved.contract.tsContractId,
                  ],
                );
                return r.rows[0] ?? null;
              });
            }

            if (
              verifiedCardIntent &&
              verifiedCardIntent.bank_rrn_auth_code &&
              Money.from(verifiedCardIntent.amount_requested, 'TRY').toKurus() >= paidMoney.toKurus()
            ) {
              settledIntentId = verifiedCardIntent.payment_intent_id;
              vposAuthCode = verifiedCardIntent.bank_rrn_auth_code;
              verifiedPaymentRef = verifiedCardIntent.bank_rrn_auth_code;
            } else {
              res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'ONLINE_CARD_PAYMENT_PROVIDER_NOT_CONFIGURED',
                  message: 'Online card payment is not available. Pay at the front desk or by bank transfer.',
                }),
              );
              return;
            }
          }

          const tsHoaRepo = new TimeshareHoaRepository(pgDriver);
          const result = await tsHoaRepo.postAidatPartialPaymentFifo(resolved.tenantUuid, {
            tsContractId: resolved.contract.tsContractId,
            paidAmountTry: paidMoney.amount.toFixed(2),
            paymentMethod,
            ...(paymentDate ? { paymentDate } : {}),
            ...(verifiedPaymentRef ? { paymentRef: verifiedPaymentRef } : {}),
          });

          if (settledIntentId) {
            await pgDriver.withTenantTransaction(resolved.tenantUuid, async (client) => {
              await client.query(
                `UPDATE public.pay_by_link_intent
                    SET webhook_status = 'SETTLED', captured_at = COALESCE(captured_at, NOW()), updated_at = NOW()
                  WHERE tenant_id = $1::uuid AND payment_intent_id = $2::uuid`,
                [resolved.tenantUuid, settledIntentId],
              );
            });
          }

          store.revision += 1;
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: true,
              ...result,
              ...(vposAuthCode ? { vposAuthCode } : {}),
              revision: store.revision,
            }),
          );
          return;
        } catch (txErr: unknown) {
          if (txErr instanceof FolioResolutionError) {
            res.writeHead(txErr.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: txErr.code, message: txErr.message }));
            return;
          }
          if (txErr instanceof TimeshareConflictError) {
            res.writeHead(txErr.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: txErr.code, message: txErr.message }));
            return;
          }
          throw txErr;
        }
      }

      // 7. POST /api/superapp/aidat-mahsup (GVK Art. 70/94 Stopaj 041, VUK Art. 234 Gider Pusulası, KMK Art. 20 5%/mo Overdue Interest)
      if (pathname === '/api/superapp/aidat-mahsup' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        if (!staffAuthValid) {
          if (!ownerTokenCheck.valid || !ownerTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'OWNER_DEED_TOKEN_REQUIRED',
                message: 'Aidat mahsup settlement requires a verified x-owner-deed-token or staff session.',
              }),
            );
            return;
          }
          if (body.ownerId && String(body.ownerId) !== ownerTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'OWNER_IDOR_FORBIDDEN',
                message: 'Owner deed token subject does not match requested ownerId.',
              }),
            );
            return;
          }
        }
        const statementId = String(body.statementId || body.contractId || `MAHSUP-${Date.now()}`);
        const ownerId =
          (!staffAuthValid && ownerTokenCheck.subjectId) ||
          String(body.ownerId || '').trim();
        if (!ownerId) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'OWNER_ID_REQUIRED',
              message: 'A verified ownerId is required for rental pool mahsup statement.',
            }),
          );
          return;
        }
        const unitCode = String(body.unitCode || body.unitNumber || '');

        let grossOwnerShareMoney: Money;
        if (body.grossRentalShareTry !== undefined) {
          grossOwnerShareMoney = Money.from(String(body.grossRentalShareTry), 'TRY');
        } else if (body.grossRentalRevenueTry !== undefined) {
          grossOwnerShareMoney = Money.from(String(body.grossRentalRevenueTry), 'TRY');
        } else if (body.grossRentalIncome !== undefined) {
          // 70% owner share of gross rental pool income via zero-residual Money allocation
          const totalPoolMoney = Money.from(String(body.grossRentalIncome), 'TRY');
          grossOwnerShareMoney = totalPoolMoney.multiply('0.70');
        } else {
          grossOwnerShareMoney = Money.zero('TRY');
        }

        // 20% Stopaj withholding under Law 193 GVK Art. 94/5-a (Muhtasar Code 041) using @panoptesh/kernel Money
        const stopajWithholdingMoney = grossOwnerShareMoney.multiply('0.20');
        const netAfterTaxMoney = grossOwnerShareMoney.subtract(stopajWithholdingMoney);

        let baseAidatDueMoney: Money;
        if (body.aidatDueTry !== undefined) {
          baseAidatDueMoney = Money.from(String(body.aidatDueTry), 'TRY');
        } else if (body.outstandingAidat !== undefined) {
          baseAidatDueMoney = Money.from(String(body.outstandingAidat), 'TRY');
        } else {
          baseAidatDueMoney = Money.zero('TRY');
        }

        // Law 634 KMK Art. 20: Statutory 5%/month overdue penalty (Gecikme Tazminatı) when monthsOverdue > 0
        const monthsOverdueRaw = body.monthsOverdue ?? body.overdueMonths ?? 0;
        const monthsOverdue =
          typeof monthsOverdueRaw === 'number'
            ? Math.max(0, monthsOverdueRaw)
            : Math.max(0, parseInt(String(monthsOverdueRaw), 10) || 0);
        const overduePenaltyRate = new Decimal('0.05').times(monthsOverdue);
        const overdueInterestPenaltyMoney =
          monthsOverdue > 0 ? baseAidatDueMoney.multiply(overduePenaltyRate) : Money.zero('TRY');
        const totalAidatDueMoney = baseAidatDueMoney.add(overdueInterestPenaltyMoney);

        const aidatOffsetMoney =
          netAfterTaxMoney.toKurus() >= totalAidatDueMoney.toKurus()
            ? totalAidatDueMoney
            : netAfterTaxMoney;
        const remainingAidatDueMoney =
          totalAidatDueMoney.toKurus() > aidatOffsetMoney.toKurus()
            ? totalAidatDueMoney.subtract(aidatOffsetMoney)
            : Money.zero('TRY');
        const netPayoutMoney = netAfterTaxMoney.subtract(aidatOffsetMoney);

        // Wave-14 Sprint 02 (P0-3 / Decision D7): Logo ERP is the sole issuer of legal VUK Art. 234 Gider Pusulası numbers
        const giderPusulasiDocNo: string | null = null;

        const statement: LiveAidatMahsupStatementRecord = {
          statementId,
          ownerId,
          grossRentalShareTry: grossOwnerShareMoney.amount.toFixed(2),
          stopajWithholding20PctTry: stopajWithholdingMoney.amount.toFixed(2),
          netAfterTaxTry: netAfterTaxMoney.amount.toFixed(2),
          aidatOffsetTry: aidatOffsetMoney.amount.toFixed(2),
          netPayoutTry: netPayoutMoney.amount.toFixed(2),
          ...(monthsOverdue > 0
            ? {
                overdueInterestPenaltyTry: overdueInterestPenaltyMoney.amount.toFixed(2),
                monthsOverdue,
              }
            : {}),
          giderPusulasiDocNo,
          muhtasarCode: '041',
          settledAtIso: new Date().toISOString(),
        };

        const nextRevision = store.revision + 1;
        let finalStatement: LiveAidatMahsupStatementRecord = statement;
        let finalRemainingAidatDueMoney: Money = remainingAidatDueMoney;
        let finalOverduePenaltyMoney: Money = overdueInterestPenaltyMoney;
        let mahsupJournalBatchId: string | null = null;
        let mahsupSettledPayoutIds: string[] = [];
        let mahsupAlreadySettled = false;
        let mahsupAidatPaymentResult: unknown = null;
        let giderPusulasiInvoiceId: string | null = null;
        let giderPusulasiOutboxId: string | null = null;
        if (pgDriver) {
          const tenantUuid = SUPERAPP_UUID_RE.test(tenantId.trim())
          ? tenantId.trim()
          : requireSuperAppTenantUuid(tenantId);
          try {
            const resolvedContract = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
              const tenantCtx = await resolveOperatorVknTx(client, tenantUuid);
              const businessDate = await resolveBusinessDateTx(client, tenantCtx.tenantUuid);
              const requestedMahsupContractId = body.contractId ?? body.tsContractId ?? body.deedId;
              const ownerContracts = await resolveAuthenticatedOwnerContractsTx(
                client,
                tenantCtx.tenantUuid,
                tenantId,
                ownerId,
                requestedMahsupContractId ? String(requestedMahsupContractId).trim() : undefined,
              );
              return {
                tenantUuid: tenantCtx.tenantUuid,
                sellerVknId: tenantCtx.operatorVknUuid,
                businessDate,
                targetContract: ownerContracts[0]!,
              };
            });

            // Wave-2 Sprint 03 (W2-3.3): Delegate directly to TimeshareHoaRepository.executeRentalPoolMahsup
            // Processes ONLY UNSETTLED consignment payouts, applies FIFO against existing unpaid hoa_aidat_installment_accrual rows,
            // and posts balanced hoa_gl_journal_entry rows (zero double-counting, 100% idempotent on replay).
            const tsHoaRepo = new TimeshareHoaRepository(pgDriver);
            const mahsupResult = await tsHoaRepo.executeRentalPoolMahsup(resolvedContract.tenantUuid, {
              tsContractId: resolvedContract.targetContract.tsContractId,
              fiscalYear: Number(resolvedContract.businessDate.slice(0, 4)) || new Date().getUTCFullYear(),
              paymentDate: resolvedContract.businessDate,
              settleUnsettledPayoutsOnly: true,
            });

            const dbNetDistMoney = Money.from(mahsupResult.netDistributableTry, 'TRY');
            const dbStopajMoney = Money.from(mahsupResult.gvkStopajAmountTry, 'TRY');
            const dbNetAfterTaxMoney = dbNetDistMoney.subtract(dbStopajMoney);
            const dbAidatOffsetMoney = Money.from(mahsupResult.aidatMahsupOffsetTry, 'TRY');
            const dbNetPayoutMoney = Money.from(mahsupResult.netBankPayoutTry, 'TRY');
            const dbDelayCompMoney = Money.from(
              mahsupResult.aidatPaymentResult?.allocatedDelayCompTry ?? '0.00',
              'TRY',
            );
            finalOverduePenaltyMoney = dbDelayCompMoney;

            // Compute live remaining unpaid Aidat balance from PG after FIFO settlement
            const remAidatStr =
              mahsupResult.aidatPaymentResult?.remainingAidatBalanceTry ??
              (await pgDriver.withTenantTransaction(resolvedContract.tenantUuid, async (client) => {
                const r = await client.query<{ rem: string }>(
                  `SELECT COALESCE(SUM(
                            GREATEST(0, principal_amount_try - paid_principal_try) +
                            GREATEST(0, simple_delay_comp_try - COALESCE(paid_delay_comp_try, 0.00))
                          ), 0.00)::numeric(18,2)::text AS rem
                     FROM public.hoa_aidat_installment_accrual
                    WHERE tenant_id = $1::uuid
                      AND ts_contract_id = $2::uuid
                      AND accrual_status <> 'SETTLED'`,
                  [resolvedContract.tenantUuid, resolvedContract.targetContract.tsContractId],
                );
                return r.rows[0]?.rem ?? '0.00';
              }));
            finalRemainingAidatDueMoney = Money.from(remAidatStr, 'TRY');
            mahsupJournalBatchId = mahsupResult.aidatPaymentResult?.journalBatchId ?? null;
            mahsupSettledPayoutIds = mahsupResult.settledPayoutIds;
            mahsupAlreadySettled = mahsupResult.alreadySettled;
            mahsupAidatPaymentResult = mahsupResult.aidatPaymentResult;

            // Wave-14 Sprint 02 (P0-3 / Decision D7): Queue GIDER_PUSULASI_041 in e_document_invoice (NULL GİB number/ETTN) + LOGO_GIDER_PUSULASI outbox
            const gpIdempotencyKey = `LOGO_GP:${mahsupResult.payoutId ?? resolvedContract.targetContract.tsContractId}:${resolvedContract.businessDate}`;
            const queuedGp = await pgDriver.withTenantTransaction(resolvedContract.tenantUuid, async (client) => {
              const existingOutbox = await client.query<{ outbox_id: string; payload_jsonb: { invoiceId?: string } | null }>(
                `SELECT outbox_id::text, payload_jsonb
                   FROM public.integration_transactional_outbox
                  WHERE tenant_id = $1::uuid
                    AND idempotency_key = $2
                  LIMIT 1`,
                [resolvedContract.tenantUuid, gpIdempotencyKey],
              );
              if (existingOutbox.rows[0]) {
                return {
                  invoiceId: existingOutbox.rows[0].payload_jsonb?.invoiceId ?? null,
                  outboxId: existingOutbox.rows[0].outbox_id,
                };
              }
              const newInvoiceId = randomUUID();
              const newOutboxId = randomUUID();
              await client.query(
                `INSERT INTO public.e_document_invoice (
                   invoice_id, tenant_id, folio_window_id, seller_vkn_id, buyer_cari_id,
                   gib_ettn_uuid, document_type, gib_invoice_number, fiscal_document_ts,
                   business_date, already_sent_to_gib, logo_sync_status
                 ) VALUES (
                   $1::uuid, $2::uuid, NULL, $3::uuid, NULL,
                   NULL, 'GIDER_PUSULASI_041', NULL, NOW(),
                   $4::date, false, 'QUEUED'
                 )`,
                [
                  newInvoiceId,
                  resolvedContract.tenantUuid,
                  resolvedContract.sellerVknId,
                  resolvedContract.businessDate,
                ],
              );
              await client.query(
                `INSERT INTO public.integration_transactional_outbox (
                   outbox_id, tenant_id, seller_vkn_id, target_system,
                   idempotency_key, payload_jsonb, delivery_status
                 ) VALUES (
                   $1::uuid, $2::uuid, $3::uuid, 'LOGO_GIDER_PUSULASI',
                   $4, $5::jsonb, 'PENDING'
                 )
                 ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
                [
                  newOutboxId,
                  resolvedContract.tenantUuid,
                  resolvedContract.sellerVknId,
                  gpIdempotencyKey,
                  JSON.stringify({
                    invoiceId: newInvoiceId,
                    documentType: 'GIDER_PUSULASI_041',
                    muhtasarCode: '041',
                    tsContractId: resolvedContract.targetContract.tsContractId,
                    ownerId,
                    businessDate: resolvedContract.businessDate,
                    grossRentalShareTry: mahsupResult.grossRoomRevenueTry,
                    stopajWithholding20PctTry: mahsupResult.gvkStopajAmountTry,
                    netAfterTaxTry: dbNetAfterTaxMoney.amount.toFixed(2),
                    aidatOffsetTry: dbAidatOffsetMoney.amount.toFixed(2),
                    netPayoutTry: dbNetPayoutMoney.amount.toFixed(2),
                    settledPayoutIds: mahsupResult.settledPayoutIds,
                  }),
                ],
              );
              return { invoiceId: newInvoiceId, outboxId: newOutboxId };
            });
            giderPusulasiInvoiceId = queuedGp.invoiceId;
            giderPusulasiOutboxId = queuedGp.outboxId;

            finalStatement = {
              statementId: mahsupResult.payoutId ?? statementId,
              ownerId,
              grossRentalShareTry: mahsupResult.grossRoomRevenueTry,
              stopajWithholding20PctTry: mahsupResult.gvkStopajAmountTry,
              netAfterTaxTry: dbNetAfterTaxMoney.amount.toFixed(2),
              aidatOffsetTry: dbAidatOffsetMoney.amount.toFixed(2),
              netPayoutTry: dbNetPayoutMoney.amount.toFixed(2),
              ...(dbDelayCompMoney.toKurus() > 0n
                ? { overdueInterestPenaltyTry: dbDelayCompMoney.amount.toFixed(2) }
                : {}),
              giderPusulasiDocNo,
              muhtasarCode: '041',
              settledAtIso: new Date().toISOString(),
            };

            store.aidatMahsupStatements.push(finalStatement);
            store.revision = nextRevision;
          } catch (txErr: unknown) {
            if (txErr instanceof FolioResolutionError) {
              res.writeHead(txErr.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: txErr.code, message: txErr.message }));
              return;
            }
            if (txErr instanceof TimeshareConflictError) {
              res.writeHead(txErr.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: txErr.code, message: txErr.message }));
              return;
            }
            throw txErr;
          }
        } else {
          store.aidatMahsupStatements.push(finalStatement);
          store.revision = nextRevision;
        }

        await emitCrossAppBridgeEvent(
          'SUPERAPP_AIDAT_MAHSUP',
          {
            contractId: String(body.contractId || finalStatement.statementId),
            unitCode,
            grossRentalRevenueTry: finalStatement.grossRentalShareTry,
            stopajWithholding20PctTry: finalStatement.stopajWithholding20PctTry,
            netAidatOffsetCreditTry: finalStatement.aidatOffsetTry,
            remainingHoaAidatPayableTry: finalRemainingAidatDueMoney.amount.toFixed(2),
            ...(finalOverduePenaltyMoney.toKurus() > 0n
              ? {
                  overdueInterestPenaltyTry: finalOverduePenaltyMoney.amount.toFixed(2),
                  monthsOverdue,
                }
              : {}),
          },
          tenantId,
        );

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            statement: finalStatement,
            giderPusulasiDocNo: null,
            giderPusulasiInvoiceId,
            giderPusulasiOutboxId,
            remainingAidatDueTry: finalRemainingAidatDueMoney.amount.toFixed(2),
            overdueInterestPenaltyTry: finalOverduePenaltyMoney.amount.toFixed(2),
            monthsOverdue,
            journalBatchId: mahsupJournalBatchId,
            settledPayoutIds: mahsupSettledPayoutIds,
            alreadySettled: mahsupAlreadySettled,
            aidatPaymentResult: mahsupAidatPaymentResult,
            revision: store.revision,
          }),
        );
        return;
      }

      // 8. POST /api/superapp/assembly-vote (Law 634 KMK Art. 31 Quorum & Caps)
      if (pathname === '/api/superapp/assembly-vote' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        if (!staffAuthValid) {
          if (!ownerTokenCheck.valid || !ownerTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'OWNER_DEED_TOKEN_REQUIRED',
                message: 'General assembly voting requires a verified x-owner-deed-token or staff session.',
              }),
            );
            return;
          }
          const reqVoterOwner = body.voterOwnerId ?? body.ownerId;
          if (reqVoterOwner && String(reqVoterOwner) !== ownerTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'OWNER_IDOR_FORBIDDEN',
                message: 'Owner deed token subject does not match requested voterOwnerId.',
              }),
            );
            return;
          }
        }
        const ballotId = String(body.ballotId || `BAL-${Date.now()}-${Math.floor(Math.random() * 1000)}`);
        const resolutionId = String(body.resolutionId || body.agendaItemId || '');
        const voterOwnerId =
          (!staffAuthValid && ownerTokenCheck.subjectId) ||
          String(body.voterOwnerId || body.voterName || body.ownerId || 'OWNER-01');
        const vote = (String(body.vote || 'KABUL').toUpperCase()) as 'KABUL' | 'RED' | 'CEKIMSER';
        const isBoardMember = body.isBoardMember === true || body.isBoardMember === 'true';
        const proxyRepresentativeId =
          body.proxyRepresentativeId || body.proxyOwnerId
            ? String(body.proxyRepresentativeId || body.proxyOwnerId)
            : undefined;
        const agendaType = (body.agendaType || body.resolutionType || 'STANDARD') as 'STANDARD' | 'BOARD_DISCHARGE_IBRA' | 'MANAGER_AUDIT_DISPUTE';

        const parseArsaPayiShare = (rawVal: unknown, numVal?: unknown, denVal?: unknown): RationalShare => {
          if (typeof rawVal === 'string' && rawVal.includes('/')) {
            const parts = rawVal.split('/');
            return new RationalShare(BigInt(parts[0]!.trim()), BigInt(parts[1]!.trim()));
          }
          if (numVal && denVal) {
            return new RationalShare(BigInt(String(numVal)), BigInt(String(denVal)));
          }
          return RationalShare.from(1n, 24n);
        };

        const arsaShare = parseArsaPayiShare(
          body.arsaPayi,
          body.arsaPayiNumerator,
          body.arsaPayiDenominator,
        );

        // Law 634 KMK Art. 31/1: 1/3 single-owner voting cap
        const ONE_THIRD = RationalShare.from(1n, 3n);
        const cappedAtOneThird = arsaShare.greaterThan(ONE_THIRD);

        // Law 634 KMK Art. 31/3: Conflict-of-interest exclusion for board members during discharge (İbra)
        const boardIbraExcluded = isBoardMember && (agendaType === 'BOARD_DISCHARGE_IBRA' || agendaType === 'MANAGER_AUDIT_DISPUTE');
        const EffectiveVotesCount = boardIbraExcluded ? 0 : 1;

        const ballotRecord: LiveAssemblyBallotRecord = {
          ballotId,
          resolutionId,
          voterOwnerId,
          EffectiveVotesCount,
          cappedAtOneThird,
          boardIbraExcluded,
          vote,
          arsaPayi: arsaShare.toString(),
          ...(proxyRepresentativeId ? { proxyRepresentativeId } : {}),
          isBoardMember,
          votedAtIso: new Date().toISOString(),
        };

        // Replay prior & current ballots cleanly without dirtying RAM before PG commits
        const existingBallotIdx = store.assemblyBallots.findIndex(
          (b) => b.resolutionId === resolutionId && b.voterOwnerId === voterOwnerId,
        );
        const nextBallots = [...store.assemblyBallots];
        if (existingBallotIdx >= 0) {
          nextBallots[existingBallotIdx] = ballotRecord;
        } else {
          nextBallots.push(ballotRecord);
        }

        const controller = new DevremulkOwnerPortalController();
        const priorAndCurrentBallots = nextBallots.filter((b) => b.resolutionId === resolutionId);
        for (const bRec of priorAndCurrentBallots) {
          controller.castAssemblyBallot({
            ballotId: bRec.ballotId,
            ownerId: bRec.voterOwnerId,
            agendaItemId: bRec.resolutionId,
            vote: bRec.vote ?? 'KABUL',
            arsaPayi: parseArsaPayiShare(bRec.arsaPayi),
            ...(bRec.proxyRepresentativeId ? { proxyOwnerId: bRec.proxyRepresentativeId } : {}),
            ...(bRec.isBoardMember !== undefined ? { isBoardMember: bRec.isBoardMember } : {}),
          });
        }

        // P1-07: NEVER trust client-supplied body.totalResortOwners; computed strictly from PostgreSQL below
        let totalOwners = Math.max(1, new Set(store.ownerTapuDeeds.map((d) => d.ownerId).filter(Boolean)).size);

        // Wave-2 Sprint 03 (W2-3.3): Persist proxy_holder_profile_id + assembly_session_id in PostgreSQL
        // and enforce KMK Art. 31 5% (1/20) proxy cap purely from live PostgreSQL counts inside the transaction!
        const nextRevision = store.revision + 1;
        let finalBallotRecord: LiveAssemblyBallotRecord = ballotRecord;
        let finalArsaShare: RationalShare = arsaShare;
        let finalCappedAtOneThird = cappedAtOneThird;
        let persistedProxyHolderProfileId: string | null = null;
        let persistedAssemblySessionId: string | null = null;
        if (pgDriver) {
          const tenantUuid = SUPERAPP_UUID_RE.test(tenantId.trim())
          ? tenantId.trim()
          : requireSuperAppTenantUuid(tenantId);
          try {
            const pgVoteResult = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
              const tenantCtx = await resolveOperatorVknTx(client, tenantUuid);
              const businessDate = await resolveBusinessDateTx(client, tenantCtx.tenantUuid);
              const ownerContracts = await resolveAuthenticatedOwnerContractsTx(
                client,
                tenantCtx.tenantUuid,
                tenantId,
                voterOwnerId,
                body.contractId ? String(body.contractId) : undefined,
              );

              // Compute statutory arsaPayi strictly from public.timeshare_deed_contract (NEVER trust client arsaPayi!)
              let dbArsaShare = RationalShare.from(0n, 1n);
              for (const c of ownerContracts) {
                const unitShare = RationalShare.from(BigInt(c.tapuUnitShareNum), BigInt(c.tapuUnitShareDen));
                const coOwnerShare = RationalShare.from(BigInt(c.periodCoOwnerNum), BigInt(c.periodCoOwnerDen));
                dbArsaShare = dbArsaShare.add(unitShare.multiply(coOwnerShare));
              }
              finalArsaShare = dbArsaShare;
              finalCappedAtOneThird = dbArsaShare.greaterThan(ONE_THIRD);
              const resolvedOwnerProfileId = ownerContracts[0]!.buyerProfileId;
              const assemblySessionId = String(body.assemblySessionId || resolutionId || businessDate).slice(0, 64);

              // P1-07: Always compute totalOwners strictly from PostgreSQL timeshare_deed_contract (ignore client totalResortOwners)
              const ownerCountRes = await client.query<{ cnt: number }>(
                `SELECT COUNT(DISTINCT buyer_profile_id)::int AS cnt
                 FROM public.timeshare_deed_contract
                 WHERE tenant_id = $1::uuid
                   AND contract_status NOT IN ('CANCELLED', 'CAYMA_RESCINDED')`,
                [tenantCtx.tenantUuid],
              );
              const dbCount = Number(ownerCountRes.rows[0]?.cnt ?? 0);
              totalOwners = dbCount > 0 ? dbCount : 1;

              // Resolve proxy_holder_profile_id as a real golden_profile UUID when proxyRepresentativeId is provided
              let resolvedProxyHolderProfileId: string | null = null;
              if (proxyRepresentativeId && proxyRepresentativeId !== voterOwnerId) {
                if (SUPERAPP_UUID_RE.test(proxyRepresentativeId)) {
                  const foundProxy = await client.query<{ profile_id: string }>(
                    `SELECT profile_id::text FROM public.golden_profile
                      WHERE tenant_id = $1::uuid AND profile_id = $2::uuid
                      LIMIT 1`,
                    [tenantCtx.tenantUuid, proxyRepresentativeId],
                  );
                  if (foundProxy.rows[0]?.profile_id) {
                    resolvedProxyHolderProfileId = foundProxy.rows[0].profile_id;
                  }
                }
                if (!resolvedProxyHolderProfileId) {
                  throw new Error(
                    `PROXY_PROFILE_NOT_FOUND: Proxy representative profile '${proxyRepresentativeId}' does not exist in golden_profile.`,
                  );
                }
              }

              // Enforce Law 634 KMK Art. 31/4 Proxy Limit purely from live PostgreSQL counts inside the transaction!
              if (resolvedProxyHolderProfileId && resolvedProxyHolderProfileId !== resolvedOwnerProfileId) {
                const pgCountRes = await client.query<{ held_cnt: number }>(
                  `SELECT COUNT(DISTINCT owner_profile_id)::int AS held_cnt
                     FROM public.hoa_general_assembly_proxy_vote
                    WHERE tenant_id = $1::uuid
                      AND assembly_session_id = $2
                      AND proxy_holder_profile_id = $3::uuid
                      AND owner_profile_id <> $4::uuid`,
                  [tenantCtx.tenantUuid, assemblySessionId, resolvedProxyHolderProfileId, resolvedOwnerProfileId],
                );
                const pgHeldWithCurrent = Number(pgCountRes.rows[0]?.held_cnt ?? 0) + 1;
                const proxyEval = evaluateKmkArt31ProxyLimit(totalOwners, pgHeldWithCurrent);
                if (!proxyEval.allowed) {
                  return { rejected: true as const, proxyEval };
                }
              }

              finalBallotRecord = {
                ...ballotRecord,
                cappedAtOneThird: finalCappedAtOneThird,
                arsaPayi: dbArsaShare.toString(),
              };
              if (existingBallotIdx >= 0) {
                nextBallots[existingBallotIdx] = finalBallotRecord;
              } else {
                nextBallots[nextBallots.length - 1] = finalBallotRecord;
              }

              const assemblyVoteUuid = toDeterministicUuid(
                `hoa_proxy:${tenantCtx.tenantUuid}`,
                `${assemblySessionId}:${resolvedOwnerProfileId}`,
              );
              const resolutionNo =
                (Math.abs(createHash('sha256').update(resolutionId).digest().readInt16BE(0)) % 30000) + 1;
              const ballotUuid = toDeterministicUuid(`hoa_ballot:${tenantCtx.tenantUuid}`, ballotId);
              const rawShareStr = dbArsaShare.toDecimal().toFixed(4);

              await client.query(
                `INSERT INTO public.hoa_general_assembly_proxy_vote (
                   assembly_vote_id, tenant_id, assembly_date, assembly_session_id,
                   owner_profile_id, proxy_holder_profile_id,
                   raw_share_votes, capped_effective_votes, ibra_conflict_excluded
                 ) VALUES ($1::uuid, $2::uuid, $3::date, $4, $5::uuid, $6::uuid, $7::numeric(10,4), $8::numeric(10,4), $9)
                 ON CONFLICT (assembly_vote_id) DO UPDATE SET
                   assembly_session_id = EXCLUDED.assembly_session_id,
                   proxy_holder_profile_id = EXCLUDED.proxy_holder_profile_id,
                   raw_share_votes = EXCLUDED.raw_share_votes,
                   capped_effective_votes = EXCLUDED.capped_effective_votes,
                   ibra_conflict_excluded = EXCLUDED.ibra_conflict_excluded`,
                [
                  assemblyVoteUuid,
                  tenantCtx.tenantUuid,
                  businessDate,
                  assemblySessionId,
                  resolvedOwnerProfileId,
                  resolvedProxyHolderProfileId,
                  rawShareStr,
                  finalCappedAtOneThird ? '0.3333' : rawShareStr,
                  boardIbraExcluded,
                ],
              );

              await client.query(
                `INSERT INTO public.hoa_assembly_resolution_vote (
                   ballot_id, tenant_id, assembly_vote_id, resolution_no, resolution_title,
                   is_ibra_release_vote, vote_choice, counted_votes
                 ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7, $8::numeric(10,4))
                 ON CONFLICT (assembly_vote_id, resolution_no) DO UPDATE SET
                   vote_choice = EXCLUDED.vote_choice,
                   counted_votes = EXCLUDED.counted_votes`,
                [
                  ballotUuid,
                  tenantCtx.tenantUuid,
                  assemblyVoteUuid,
                  resolutionNo,
                  resolutionId,
                  boardIbraExcluded,
                  vote,
                  EffectiveVotesCount.toFixed(4),
                ],
              );

              store.assemblyBallots = nextBallots;
              store.revision = nextRevision;
              return {
                rejected: false as const,
                proxyHolderProfileId: resolvedProxyHolderProfileId,
                assemblySessionId,
              };
            });

            if (pgVoteResult.rejected) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'KMK_ART_31_PROXY_CAP_EXCEEDED',
                  message: `Proxy holder ${proxyRepresentativeId} exceeds KMK Art. 31 statutory cap (${pgVoteResult.proxyEval.heldProxyCount} > ${pgVoteResult.proxyEval.maxProxiesAllowed} for ${pgVoteResult.proxyEval.totalIndependentUnits} units).`,
                  proxyLimitEvaluation: pgVoteResult.proxyEval,
                }),
              );
              return;
            }
            persistedProxyHolderProfileId = pgVoteResult.proxyHolderProfileId;
            persistedAssemblySessionId = pgVoteResult.assemblySessionId;
          } catch (txErr: unknown) {
            if (txErr instanceof FolioResolutionError) {
              res.writeHead(txErr.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: txErr.code, message: txErr.message }));
              return;
            }
            throw txErr;
          }
        } else {
          // Non-PG fallback (unit tests without DB)
          if (proxyRepresentativeId && proxyRepresentativeId !== voterOwnerId) {
            const heldProxyCount =
              body.heldProxyCount !== undefined && Number.isFinite(Number(body.heldProxyCount))
                ? Math.max(1, Math.trunc(Number(body.heldProxyCount)))
                : nextBallots.filter(
                    (b) =>
                      b.resolutionId === resolutionId &&
                      b.proxyRepresentativeId === proxyRepresentativeId &&
                      b.voterOwnerId !== proxyRepresentativeId,
                  ).length;
            const proxyEval = evaluateKmkArt31ProxyLimit(totalOwners, heldProxyCount);
            if (!proxyEval.allowed) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'KMK_ART_31_PROXY_CAP_EXCEEDED',
                  message: `Proxy holder ${proxyRepresentativeId} exceeds KMK Art. 31 statutory cap (${proxyEval.heldProxyCount} > ${proxyEval.maxProxiesAllowed} for ${proxyEval.totalIndependentUnits} units).`,
                  proxyLimitEvaluation: proxyEval,
                }),
              );
              return;
            }
          }
          store.assemblyBallots = nextBallots;
          store.revision = nextRevision;
        }

        // Re-tally with authoritative DB arsaPayi shares
        const finalController = new DevremulkOwnerPortalController();
        for (const bRec of nextBallots.filter((b) => b.resolutionId === resolutionId)) {
          finalController.castAssemblyBallot({
            ballotId: bRec.ballotId,
            ownerId: bRec.voterOwnerId,
            agendaItemId: bRec.resolutionId,
            vote: bRec.vote ?? 'KABUL',
            arsaPayi: parseArsaPayiShare(bRec.arsaPayi),
            ...(bRec.proxyRepresentativeId ? { proxyOwnerId: bRec.proxyRepresentativeId } : {}),
            ...(bRec.isBoardMember !== undefined ? { isBoardMember: bRec.isBoardMember } : {}),
          });
        }
        const tally = finalController.tallyAssemblyVote(resolutionId, totalOwners, {
          agendaType,
          enforceKmkArt31Caps: true,
        });

        await emitCrossAppBridgeEvent(
          'SUPERAPP_ASSEMBLY_VOTE',
          {
            ballotId: finalBallotRecord.ballotId,
            resolutionType: agendaType,
            effectiveVotesCounted: EffectiveVotesCount,
            status: boardIbraExcluded
              ? 'EXCLUDED_CONFLICT_OF_INTEREST'
              : finalCappedAtOneThird
                ? 'CAPPED_AT_ONE_THIRD'
                : 'COUNTED',
            tallyMotionPassed: tally.isMotionPassed,
          },
          tenantId,
        );

        const serializedTally = {
          agendaItemId: tally.agendaItemId,
          totalResortOwners: tally.totalResortOwners,
          totalBallotsCast: tally.totalBallotsCast,
          totalKabulOwners: tally.totalKabulOwners,
          totalRedOwners: tally.totalRedOwners,
          totalCekimserOwners: tally.totalCekimserOwners,
          totalKabulArsaPayi: tally.totalKabulArsaPayi.toString(),
          totalRedArsaPayi: tally.totalRedArsaPayi.toString(),
          isHeadcountMajorityMet: tally.isHeadcountMajorityMet,
          isArsaPayiMajorityMet: tally.isArsaPayiMajorityMet,
          isMotionPassed: tally.isMotionPassed,
          cappedOwnersCount: tally.cappedOwnersCount,
          cappedProxiesCount: tally.cappedProxiesCount,
          excludedBoardConflictBallots: tally.excludedBoardConflictBallots,
          agendaType: tally.agendaType,
        };

        const jsonOut = safeJsonStringify({
          ok: true,
          ballot: finalBallotRecord,
          proxyHolderProfileId: persistedProxyHolderProfileId,
          assemblySessionId: persistedAssemblySessionId,
          tally: serializedTally,
          revision: store.revision,
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(jsonOut);
        return;
      }

      // 8a. POST /api/superapp/book-thermal-bath & /api/superapp/book-bath (Wave-3 Sprint 05: PG-First Future Dates + GiST 25m Buffer + Medical Contraindication Screening)
      if (
        (pathname === '/api/superapp/book-thermal-bath' || pathname === '/api/superapp/book-bath') &&
        req.method === 'POST'
      ) {
        const body = await parseRequestBody(req);
        if (!staffAuthValid) {
          if (!guestTokenCheck.valid || !guestTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'GUEST_STAY_TOKEN_REQUIRED',
                message: 'Thermal bath booking requires a valid x-guest-stay-token or staff session.',
              }),
            );
            return;
          }
          const reqResId = body.reservationId ?? body.guestId;
          if (reqResId && String(reqResId) !== guestTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'SUBJECT_IDOR_FORBIDDEN',
                message: 'Guest stay token reservationId does not match requested reservationId.',
              }),
            );
            return;
          }
        }
        if (!pgDriver) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'PERSISTENCE_REQUIRED',
              message: 'Thermal bath booking requires live PostgreSQL persistence.',
            }),
          );
          return;
        }

        const scopedReservationId =
          (!staffAuthValid && guestTokenCheck.subjectId) ||
          (body.reservationId ? String(body.reservationId).trim() : undefined);
        const bathSuiteId = String(
          body.bathSuiteId || body.cabinId || body.slotId || body.facilityId || 'SLOT-BATH-10',
        ).trim();
        const suiteName = String(body.suiteName || body.bathName || body.facilityName || '').trim();
        const slotWindow = String(body.slotWindow || body.slotTime || '').trim();
        const guestName = String(body.guestName || 'Guest');
        const roomNumber = String(body.roomNumber || body.unitNumber || 'Unassigned').trim();
        const guestsCount =
          typeof body.guestsCount === 'number'
            ? body.guestsCount
            : parseInt(String(body.guestsCount ?? '4'), 10) || 4;
        const explicitStartTime = typeof body.startTime === 'string' ? body.startTime.trim() : '';
        const explicitBookingDate = typeof body.bookingDate === 'string' ? body.bookingDate.trim() : '';
        const explicitStartTs =
          typeof body.appointmentStartTs === 'string'
            ? body.appointmentStartTs.trim()
            : typeof body.slotStartIso === 'string'
              ? body.slotStartIso.trim()
              : '';
        const explicitDuration =
          body.durationMinutes !== undefined && Number.isFinite(Number(body.durationMinutes))
            ? Number(body.durationMinutes)
            : undefined;
        const therapistUserId =
          typeof body.therapistUserId === 'string' && body.therapistUserId.trim()
            ? body.therapistUserId.trim()
            : undefined;

        const tenantUuid = SUPERAPP_UUID_RE.test(tenantId.trim())
          ? tenantId.trim()
          : requireSuperAppTenantUuid(tenantId);

        try {
          const resolvedContext = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const tenantCtx = await resolveOperatorVknTx(client, tenantUuid);
            const businessDate = await resolveBusinessDateTx(client, tenantCtx.tenantUuid);
            const resolvedFolio = await resolveActiveFolioWindowByRoomOrReservation(client, tenantCtx.tenantUuid, {
              reservationId: scopedReservationId,
              unitNumber:
                !scopedReservationId && roomNumber && roomNumber.toUpperCase() !== 'UNASSIGNED'
                  ? roomNumber
                  : undefined,
              departmentCode: 'SPA',
              trxCode: 'THERMAL_BATH_WINDOW2',
              defaultWindowNumber: 2,
              sellerVknId: tenantCtx.operatorVknUuid,
            });

            const resDates = await client.query<{
              arrival_date: string;
              departure_date: string;
              primary_profile_id: string;
            }>(
              `SELECT arrival_date::text, departure_date::text, primary_profile_id::text
                 FROM public.reservation_master
                WHERE tenant_id = $1::uuid
                  AND reservation_id = $2::uuid
                LIMIT 1`,
              [tenantCtx.tenantUuid, resolvedFolio.reservationId],
            );
            const stayRow = resDates.rows[0];
            if (!stayRow) {
              throw new FolioResolutionError(404, 'RESERVATION_NOT_FOUND', 'Active stay reservation not found.');
            }

            // Determine bookingDate (YYYY-MM-DD in Europe/Istanbul, defaulting to tenant current_business_date)
            let targetDate = explicitBookingDate || businessDate;
            if (!explicitBookingDate && explicitStartTs) {
              const parsedExplicit = new Date(explicitStartTs);
              if (!Number.isNaN(parsedExplicit.getTime())) {
                const trtDateParts = new Intl.DateTimeFormat('en-CA', {
                  timeZone: 'Europe/Istanbul',
                  year: 'numeric',
                  month: '2-digit',
                  day: '2-digit',
                }).format(parsedExplicit);
                targetDate = trtDateParts;
              }
            }
            if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
              throw new FolioResolutionError(
                400,
                'INVALID_BOOKING_DATE',
                `bookingDate '${targetDate}' must be formatted as YYYY-MM-DD.`,
              );
            }
            if (targetDate < stayRow.arrival_date || targetDate > stayRow.departure_date) {
              throw new FolioResolutionError(
                422,
                'BOOKING_DATE_OUTSIDE_STAY_WINDOW',
                `Requested thermal bath date ${targetDate} is outside guest stay window [${stayRow.arrival_date}, ${stayRow.departure_date}].`,
              );
            }

            // Resolve start time & duration (constructing exact +03:00 Europe/Istanbul timestamp)
            const parsedSlot = slotWindow ? parseSlotWindowMinutes(slotWindow, 25) : null;
            let startHH = '10';
            let startMM = '00';
            let durationMinutes = explicitDuration ?? (parsedSlot ? Math.max(15, parsedSlot.endMinutes - parsedSlot.startMinutes) : 90);
            let appointmentStartIso: string;

            if (explicitStartTime) {
              const m = explicitStartTime.match(/^(\d{1,2}):(\d{2})$/);
              if (!m) {
                throw new FolioResolutionError(
                  400,
                  'INVALID_START_TIME',
                  `startTime '${explicitStartTime}' must be formatted as HH:MM.`,
                );
              }
              const hhNum = parseInt(m[1]!, 10);
              const mmNum = parseInt(m[2]!, 10);
              if (hhNum < 0 || hhNum > 23 || mmNum < 0 || mmNum > 59) {
                throw new FolioResolutionError(
                  400,
                  'INVALID_START_TIME',
                  `startTime '${explicitStartTime}' is out of valid 00:00..23:59 range.`,
                );
              }
              startHH = String(hhNum).padStart(2, '0');
              startMM = String(mmNum).padStart(2, '0');
              appointmentStartIso = new Date(`${targetDate}T${startHH}:${startMM}:00+03:00`).toISOString();
            } else if (explicitStartTs && !Number.isNaN(new Date(explicitStartTs).getTime())) {
              appointmentStartIso = new Date(explicitStartTs).toISOString();
              const trtTime = new Intl.DateTimeFormat('en-GB', {
                timeZone: 'Europe/Istanbul',
                hour: '2-digit',
                minute: '2-digit',
                hour12: false,
              }).format(new Date(appointmentStartIso));
              const [hPart, mPart] = trtTime.split(':');
              startHH = hPart || '10';
              startMM = mPart || '00';
            } else if (parsedSlot) {
              startHH = String(Math.floor(parsedSlot.startMinutes / 60)).padStart(2, '0');
              startMM = String(parsedSlot.startMinutes % 60).padStart(2, '0');
              appointmentStartIso = new Date(`${targetDate}T${startHH}:${startMM}:00+03:00`).toISOString();
            } else {
              appointmentStartIso = new Date(`${targetDate}T10:00:00+03:00`).toISOString();
            }

            // Resolve spa_service_menu_item (optional lookup by serviceId UUID, service_code, bathSuiteId, or suiteName)
            const requestedServiceRef =
              typeof body.serviceId === 'string' && body.serviceId.trim()
                ? body.serviceId.trim()
                : bathSuiteId;
            const serviceRes = await client.query<{
              service_id: string;
              service_name_tr: string;
              duration_minutes: number;
              sale_price_try: string;
              requires_medical_clearance: boolean;
            }>(
              SUPERAPP_UUID_RE.test(requestedServiceRef)
                ? `SELECT service_id::text, service_name_tr, duration_minutes, sale_price_try::text, requires_medical_clearance
                     FROM public.spa_service_menu_item
                    WHERE tenant_id = $1::uuid AND service_id = $2::uuid
                    LIMIT 1`
                : `SELECT service_id::text, service_name_tr, duration_minutes, sale_price_try::text, requires_medical_clearance
                     FROM public.spa_service_menu_item
                    WHERE tenant_id = $1::uuid
                      AND (UPPER(service_code) = UPPER($2) OR UPPER(service_name_tr) = UPPER($3))
                    ORDER BY (UPPER(service_code) = UPPER($2)) DESC
                    LIMIT 1`,
              SUPERAPP_UUID_RE.test(requestedServiceRef)
                ? [tenantCtx.tenantUuid, requestedServiceRef]
                : [tenantCtx.tenantUuid, requestedServiceRef, suiteName || requestedServiceRef],
            );
            const serviceRow = serviceRes.rows[0] ?? null;
            if (!explicitDuration && !parsedSlot && serviceRow?.duration_minutes) {
              durationMinutes = Number(serviceRow.duration_minutes);
            }

            // Resolve cabin_id (by UUID or cabin_code in spa_cabin_resource)
            let resolvedCabinId = '';
            if (SUPERAPP_UUID_RE.test(bathSuiteId)) {
              const cabRes = await client.query<{ cabin_id: string }>(
                `SELECT cabin_id::text FROM public.spa_cabin_resource
                  WHERE tenant_id = $1::uuid AND cabin_id = $2::uuid LIMIT 1`,
                [tenantCtx.tenantUuid, bathSuiteId],
              );
              resolvedCabinId = cabRes.rows[0]?.cabin_id ?? '';
            }
            if (!resolvedCabinId) {
              const cabinCode = toShortSuperAppKey(bathSuiteId, 24);
              const existingCab = await client.query<{ cabin_id: string }>(
                `SELECT cabin_id::text FROM public.spa_cabin_resource
                  WHERE tenant_id = $1::uuid AND UPPER(cabin_code) = UPPER($2)
                  LIMIT 1`,
                [tenantCtx.tenantUuid, cabinCode],
              );
              if (existingCab.rows[0]?.cabin_id) {
                resolvedCabinId = existingCab.rows[0].cabin_id;
              } else {
                throw new Error(
                  `SPA_CABIN_NOT_FOUND: Thermal bath cabin '${cabinCode}' is not provisioned in spa_cabin_resource.`,
                );
              }
            }

            const startTotalMins = parseInt(startHH, 10) * 60 + parseInt(startMM, 10);
            const endTotalMins = startTotalMins + durationMinutes;
            const endHH = String(Math.floor(endTotalMins / 60) % 24).padStart(2, '0');
            const endMM = String(endTotalMins % 60).padStart(2, '0');
            const normalizedSlotWindow = slotWindow || `${startHH}:${startMM} - ${endHH}:${endMM}`;

            return {
              tenantUuid: tenantCtx.tenantUuid,
              bookingDate: targetDate,
              appointmentStartIso,
              durationMinutes,
              normalizedSlotWindow,
              reservationId: resolvedFolio.reservationId,
              guestProfileId: stayRow.primary_profile_id,
              cabinId: resolvedCabinId,
              serviceId: serviceRow?.service_id,
              serviceName: serviceRow?.service_name_tr || suiteName || 'Private Thermal Family Bath',
              servicePriceTry: serviceRow?.sale_price_try,
              serviceRequiresMedical: serviceRow?.requires_medical_clearance,
            };
          });

          // Delegate directly to CanonicalFnbSpaRepository.bookSpaAppointmentAtomic
          // (enforces 25-min thermal buffer GiST 23P01 + spa_health_intake_form contraindication clearance)
          const spaRepo = new CanonicalFnbSpaRepository(pgDriver);
          const requiresMedicalClearance =
            body.requiresMedicalClearance !== undefined
              ? Boolean(body.requiresMedicalClearance)
              : resolvedContext.serviceRequiresMedical !== undefined
                ? Boolean(resolvedContext.serviceRequiresMedical)
                : true;
          const bookingResult = await spaRepo.bookSpaAppointmentAtomic(resolvedContext.tenantUuid, {
            guestProfileId: resolvedContext.guestProfileId,
            cabinId: resolvedContext.cabinId,
            ...(resolvedContext.serviceId ? { serviceId: resolvedContext.serviceId } : {}),
            reservationId: resolvedContext.reservationId,
            ...(therapistUserId ? { therapistUserId } : {}),
            appointmentStartTs: resolvedContext.appointmentStartIso,
            durationMinutes: resolvedContext.durationMinutes,
            requiresThermalRefill: body.requiresThermalRefill !== false,
            requiresMedicalClearance,
            folioWindowNumber: 2,
            postToFolio: true,
            ...(resolvedContext.servicePriceTry
              ? { grossAmountTry: resolvedContext.servicePriceTry }
              : body.priceTry !== undefined && new Decimal(String(body.priceTry || '0')).gt(0)
                ? { grossAmountTry: String(body.priceTry) }
                : {}),
          });

          const chargedTry = bookingResult.folioPosting?.grossAmountTry ?? '0.00';
          const turnaroundWindow = computeTurnaroundWindow25m(resolvedContext.normalizedSlotWindow);
          const bookingId = bookingResult.booking.spa_booking_id;
          const updatedBalanceTry = await new CoreFolioAndNightAuditRepository(pgDriver)
            .getReservationBalanceTry(tenantId, resolvedContext.reservationId)
            .catch(() => chargedTry);
          const folioItemRecord: GuestFolioChargeItem = {
            reservationId: resolvedContext.reservationId,
            date: resolvedContext.bookingDate,
            outlet: `${resolvedContext.serviceName} (Folio Window 2)`,
            description: `5D Thermal Family Bath (${resolvedContext.bookingDate} ${resolvedContext.normalizedSlotWindow}) + 25m Hydro-Sanitization Turnaround`,
            netAmountTry: chargedTry,
            category: 'Thermal Spa',
            taxNote: 'Folio Window 2',
          };
          const bookingRecord: LiveThermalBathBookingRecord = {
            bookingId,
            reservationId: resolvedContext.reservationId,
            bathSuiteId,
            suiteName: resolvedContext.serviceName,
            slotWindow: resolvedContext.normalizedSlotWindow,
            guestName,
            roomNumber,
            priceTry: chargedTry,
            guestsCount,
            turnaroundMinutes: 25,
            turnaroundWindow,
            hydroSanitizationRequired: true,
            turnaroundStatus: 'HYDRO_SANITIZATION_25M_TURNAROUND',
            geothermalHeaderValidated: true,
            folioWindow: 2,
            bookedAtIso: new Date().toISOString(),
          };

          await emitCrossAppBridgeEvent(
            'SUPERAPP_THERMAL_BATH_BOOKED',
            {
              bookingId,
              bathSuiteId,
              cabinId: resolvedContext.cabinId,
              suiteName: resolvedContext.serviceName,
              bookingDate: resolvedContext.bookingDate,
              slotWindow: resolvedContext.normalizedSlotWindow,
              guestName,
              roomNumber,
              guestsCount,
              turnaroundMinutes: 25,
              turnaroundWindow,
              hydroSanitizationRequired: true,
              geothermalHeaderValidated: true,
              folioWindow: 2,
              chargedTry,
              updatedFolioBalanceTry: updatedBalanceTry,
            },
            tenantId,
          );

          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: true,
              bookingId,
              spaBookingId: bookingId,
              reservationId: resolvedContext.reservationId,
              cabinId: resolvedContext.cabinId,
              bathSuiteId,
              suiteName: resolvedContext.serviceName,
              bookingDate: resolvedContext.bookingDate,
              appointmentStartTs: bookingResult.booking.appointment_start_ts,
              appointmentEndTs: bookingResult.booking.appointment_end_ts,
              effectiveBlockEndTs: bookingResult.booking.effective_block_end_ts,
              slotWindow: resolvedContext.normalizedSlotWindow,
              turnaroundMinutes: 25,
              turnaroundWindow,
              hydroSanitizationRequired: true,
              geothermalHeaderValidated: true,
              folioWindow: 2,
              chargedTry,
              updatedFolioBalanceTry: updatedBalanceTry,
              folioItem: folioItemRecord,
              folioPosting: bookingResult.folioPosting,
              booking: {
                ...bookingRecord,
                facilityId: bathSuiteId,
                facilityName: resolvedContext.serviceName,
                slotTime: resolvedContext.normalizedSlotWindow,
                status: 'CONFIRMED_GEOTHERMAL_FILL_SCHEDULED',
              },
            }),
          );
          return;
        } catch (txErr: unknown) {
          if (txErr instanceof FolioResolutionError) {
            res.writeHead(txErr.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: txErr.code, message: txErr.message }));
            return;
          }
          const pgCode =
            typeof txErr === 'object' && txErr !== null && 'code' in txErr
              ? String((txErr as { code?: unknown }).code ?? '')
              : '';
          if (pgCode === '23P01') {
            res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'SLOT_ALREADY_BOOKED_GIST_EXCLUSION',
                message: 'Requested thermal bath cabin or therapist overlaps an existing booking (including 25-minute thermal turnaround buffer).',
                bathSuiteId,
                turnaroundMinutes: 25,
              }),
            );
            return;
          }
          const errStatusCode =
            typeof txErr === 'object' && txErr !== null
              ? 'httpStatus' in txErr && typeof (txErr as { httpStatus?: unknown }).httpStatus === 'number'
                ? Number((txErr as { httpStatus: number }).httpStatus)
                : 'statusCode' in txErr && typeof (txErr as { statusCode?: unknown }).statusCode === 'number'
                  ? Number((txErr as { statusCode: number }).statusCode)
                  : null
              : null;
          if (errStatusCode) {
            res.writeHead(errStatusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: pgCode || 'SPA_BOOKING_REJECTED',
                message: txErr instanceof Error ? txErr.message : String(txErr),
              }),
            );
            return;
          }
          throw txErr;
        }
      }

      // 8a-pdf. GET /api/superapp/documents/pdf (P1-08: Official Binary PDF 1.4 Statements from Authoritative PostgreSQL)
      if (pathname === '/api/superapp/documents/pdf' && req.method === 'GET') {
        const docType = (parsedUrl.searchParams.get('type') || 'GUEST_FOLIO').toUpperCase();
        const isOwnerDoc =
          docType === 'GIDER_PUSULASI_041' ||
          docType === 'TAPU_DEED_SUMMARY' ||
          docType === 'GENERAL_ASSEMBLY_BALLOT';
        if (!staffAuthValid) {
          if (isOwnerDoc && (!ownerTokenCheck.valid || !ownerTokenCheck.subjectId)) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'OWNER_DEED_TOKEN_REQUIRED' }));
            return;
          }
          if (!isOwnerDoc && (!guestTokenCheck.valid || !guestTokenCheck.subjectId)) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'GUEST_STAY_TOKEN_REQUIRED' }));
            return;
          }
        }

        const requestedResRef = staffAuthValid
          ? (parsedUrl.searchParams.get('reservationId') || guestTokenCheck.subjectId || null)
          : (guestTokenCheck.subjectId || null);
        const requestedOwnerRef = staffAuthValid
          ? (parsedUrl.searchParams.get('ownerId') || parsedUrl.searchParams.get('contractId') || ownerTokenCheck.subjectId || null)
          : (ownerTokenCheck.subjectId || null);

        let pdfStoreView: LiveGuestOwnerSuperAppStore = {
          ...store,
          mobileCheckIns: [],
          ownerTapuDeeds: [],
          aidatMahsupStatements: [],
          assemblyBallots: [],
          bathBookings: [],
          folioItems: [],
          folioBalanceTry: '0.00',
        };

        if (pgDriver) {
          const tenantUuid = SUPERAPP_UUID_RE.test(tenantId.trim())
            ? tenantId.trim()
            : requireSuperAppTenantUuid(tenantId);

          pdfStoreView = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            // 1. Authoritative Guest Folio & Stay from public.folio_ledger_entry + reservation_master
            const resMetaRes = await client.query<{
              reservation_id: string;
              pnr_code: string;
              guest_name: string;
              unit_number: string | null;
            }>(
              `SELECT rm.reservation_id::text,
                      rm.pnr_code,
                      TRIM(COALESCE(gp.first_name, '') || ' ' || COALESCE(gp.last_name, '')) AS guest_name,
                      pu.unit_number
                 FROM public.reservation_master rm
                 LEFT JOIN public.golden_profile gp ON gp.profile_id = rm.primary_profile_id AND gp.tenant_id = rm.tenant_id
                 LEFT JOIN public.physical_unit pu ON pu.unit_id = rm.assigned_unit_id AND pu.tenant_id = rm.tenant_id
                WHERE rm.tenant_id = $1::uuid
                  AND (
                    $2::text IS NULL
                    OR UPPER(rm.pnr_code) = UPPER($2)
                    OR rm.reservation_id::text = $2
                  )
                ORDER BY rm.created_at DESC
                LIMIT 1`,
              [tenantUuid, requestedResRef],
            );
            const resMeta = resMetaRes.rows[0] ?? null;

            const folioRowsRes = resMeta
              ? await client.query<{
                  entry_id: string;
                  entry_date: string;
                  trx_code: string;
                  description: string;
                  entry_direction: string;
                  gross_amount_try: string;
                  kdv_rate_pct: string;
                  konaklama_tax_rate_pct: string;
                }>(
                  `SELECT le.entry_id::text,
                          TO_CHAR(le.business_date, 'YYYY-MM-DD') AS entry_date,
                          le.trx_code,
                          COALESCE(le.description, le.trx_code) AS description,
                          le.entry_direction,
                          le.gross_amount_try::text AS gross_amount_try,
                          COALESCE(le.kdv_rate_pct, 0)::text AS kdv_rate_pct,
                          COALESCE(le.konaklama_tax_rate_pct, 0)::text AS konaklama_tax_rate_pct
                     FROM public.folio_ledger_entry le
                     INNER JOIN public.folio_window fw ON fw.folio_window_id = le.folio_window_id AND fw.tenant_id = le.tenant_id
                    WHERE le.tenant_id = $1::uuid
                      AND fw.reservation_id = $2::uuid
                    ORDER BY le.occurred_at ASC, le.entry_id ASC
                    LIMIT 200`,
                  [tenantUuid, resMeta.reservation_id],
                )
              : { rows: [] };

            let runningBalance = new Decimal(0);
            const pgFolioItems = folioRowsRes.rows.map((r) => {
              const amt = new Decimal(r.gross_amount_try || '0');
              const isCredit =
                r.entry_direction.toUpperCase() === 'C' || r.entry_direction.toUpperCase() === 'CREDIT';
              runningBalance = isCredit ? runningBalance.minus(amt) : runningBalance.plus(amt);
              return {
                itemId: r.entry_id,
                reservationId: resMeta?.pnr_code ?? resMeta?.reservation_id ?? '',
                date: r.entry_date,
                outlet: r.trx_code,
                description: r.description,
                netAmountTry: (isCredit ? amt.negated() : amt).toFixed(2),
                taxNote: `${r.kdv_rate_pct}% KDV / ${r.konaklama_tax_rate_pct}% KV`,
              };
            });

            // 2. Authoritative Tapu Deeds from public.timeshare_deed_contract
            const deedsRes = await client.query<{
              ts_contract_id: string;
              contract_no: string;
              annual_period_no: number;
              period_nights: number;
              period_co_owner_num: string;
              period_co_owner_den: string;
              tapu_unit_share_num: string;
              tapu_unit_share_den: string;
              contract_status: string;
              buyer_profile_id: string;
              unit_number: string | null;
            }>(
              `SELECT c.ts_contract_id::text,
                      c.contract_no,
                      c.annual_period_no::int,
                      c.period_nights::int,
                      c.period_co_owner_num::text,
                      c.period_co_owner_den::text,
                      c.tapu_unit_share_num::text,
                      c.tapu_unit_share_den::text,
                      c.contract_status,
                      c.buyer_profile_id::text,
                      pu.unit_number
                 FROM public.timeshare_deed_contract c
                 LEFT JOIN public.physical_unit pu ON pu.unit_id = c.unit_id AND pu.tenant_id = c.tenant_id
                WHERE c.tenant_id = $1::uuid
                  AND (
                    $2::text IS NULL
                    OR c.buyer_profile_id::text = $2
                    OR c.ts_contract_id::text = $2
                    OR UPPER(c.contract_no) = UPPER($2)
                  )
                ORDER BY c.signed_at DESC NULLS LAST, c.ts_contract_id ASC
                LIMIT 50`,
              [tenantUuid, requestedOwnerRef],
            );

            const pgOwnerTapuDeeds = deedsRes.rows.map((d) => ({
              deedId: d.contract_no || d.ts_contract_id,
              ownerId: d.buyer_profile_id,
              unitNumber: d.unit_number ?? 'UNASSIGNED',
              annualPeriodNumber: d.annual_period_no,
              periodDurationDays: d.period_nights,
              unitShare: `${d.period_co_owner_num}/${d.period_co_owner_den}`,
              arsaPayi: `${d.tapu_unit_share_num}/${d.tapu_unit_share_den}`,
              rciSpacebankStatus: d.contract_status as LiveGuestOwnerSuperAppStore['ownerTapuDeeds'][number]['rciSpacebankStatus'],
            }));

            // 3. Authoritative Gider Pusulası (Code 041) & Rental Pool Payouts from public.rental_pool_consignment_payout
            const payoutsRes = await client.query<{
              payout_id: string;
              ts_contract_id: string;
              owner_profile_id: string;
              fiscal_year: number;
              gross_room_revenue_try: string;
              gvk_stopaj_amount_try: string;
              aidat_mahsup_offset_try: string;
              net_bank_payout_try: string;
              logo_ext_ref_uid: string | null;
              mahsup_settlement_status: string;
            }>(
              `SELECT p.payout_id::text,
                      p.ts_contract_id::text,
                      p.owner_profile_id::text,
                      p.fiscal_year::int,
                      p.gross_room_revenue_try::text,
                      p.gvk_stopaj_amount_try::text,
                      p.aidat_mahsup_offset_try::text,
                      p.net_bank_payout_try::text,
                      p.logo_ext_ref_uid,
                      p.mahsup_settlement_status
                 FROM public.rental_pool_consignment_payout p
                WHERE p.tenant_id = $1::uuid
                  AND (
                    $2::text IS NULL
                    OR p.owner_profile_id::text = $2
                    OR p.ts_contract_id::text = $2
                  )
                ORDER BY p.fiscal_year DESC, p.payout_id DESC
                LIMIT 25`,
              [tenantUuid, requestedOwnerRef],
            );

            const pgAidatMahsupStatements = payoutsRes.rows.map((p) => ({
              statementId: p.payout_id,
              ownerId: p.owner_profile_id,
              giderPusulasiDocNo: p.logo_ext_ref_uid ?? null,
              grossRentalShareTry: new Decimal(p.gross_room_revenue_try || '0').toFixed(2),
              stopajWithholding20PctTry: new Decimal(p.gvk_stopaj_amount_try || '0').toFixed(2),
              aidatOffsetTry: new Decimal(p.aidat_mahsup_offset_try || '0').toFixed(2),
              netPayoutTry: new Decimal(p.net_bank_payout_try || '0').toFixed(2),
              settledAt: p.mahsup_settlement_status,
            }));

            // 4. Authoritative KMK Art. 31 General Assembly Ballots from public.hoa_general_assembly_proxy_vote
            const ballotsRes = await client.query<{
              assembly_vote_id: string;
              assembly_session_id: string | null;
              owner_profile_id: string;
              raw_share_votes: string;
              capped_effective_votes: string;
              ibra_conflict_excluded: boolean;
              vote_choice: string | null;
            }>(
              `SELECT pv.assembly_vote_id::text,
                      pv.assembly_session_id,
                      pv.owner_profile_id::text,
                      pv.raw_share_votes::text,
                      pv.capped_effective_votes::text,
                      pv.ibra_conflict_excluded,
                      rv.vote_choice
                 FROM public.hoa_general_assembly_proxy_vote pv
                 LEFT JOIN public.hoa_assembly_resolution_vote rv
                   ON rv.assembly_vote_id = pv.assembly_vote_id AND rv.tenant_id = pv.tenant_id
                WHERE pv.tenant_id = $1::uuid
                  AND ($2::text IS NULL OR pv.owner_profile_id::text = $2)
                ORDER BY pv.assembly_date DESC, pv.assembly_vote_id DESC
                LIMIT 50`,
              [tenantUuid, requestedOwnerRef],
            );

            const pgAssemblyBallots = ballotsRes.rows.map((b) => {
              const rawDec = new Decimal(b.raw_share_votes || '0');
              const effDec = new Decimal(b.capped_effective_votes || '0');
              const sessionId = b.assembly_session_id?.trim() ?? '';
              const rawVoteChoice = b.vote_choice?.trim().toUpperCase() ?? '';
              const voteChoice = rawVoteChoice === 'RET' ? 'RED' : rawVoteChoice;
              if (!sessionId || (voteChoice !== 'KABUL' && voteChoice !== 'RED' && voteChoice !== 'CEKIMSER')) {
                throw new Error(
                  `GA_BALLOT_RECORD_INCOMPLETE: Ballot ${b.assembly_vote_id} is missing assembly_session_id or valid vote_choice.`,
                );
              }
              return {
                ballotId: b.assembly_vote_id,
                resolutionId: sessionId,
                voterOwnerId: b.owner_profile_id,
                vote: voteChoice,
                arsaPayi: rawDec.toFixed(4),
                EffectiveVotesCount: effDec.toFixed(4),
                cappedAtOneThird: effDec.lessThan(rawDec),
                boardIbraExcluded: b.ibra_conflict_excluded,
                castAt: new Date().toISOString(),
              };
            });

            return {
              ...store,
              mobileCheckIns: resMeta
                ? [
                    {
                      reservationId: resMeta.pnr_code,
                      guestName: resMeta.guest_name || 'Guest',
                      unitNumber: resMeta.unit_number ?? 'UNASSIGNED',
                      bleKeyTokenId: null,
                      status: 'CHECKED_IN_BLE_ISSUED' as const,
                      checkInTimeIso: new Date().toISOString(),
                    },
                  ]
                : [],
              ownerTapuDeeds: pgOwnerTapuDeeds,
              aidatMahsupStatements: pgAidatMahsupStatements,
              assemblyBallots: pgAssemblyBallots,
              bathBookings: [],
              folioItems: pgFolioItems,
              folioBalanceTry: runningBalance.toFixed(2),
            };
          });
        }

        const pdfBuffer = buildSuperAppStatementPdf14(docType, pdfStoreView);
        res.writeHead(200, {
          'Content-Type': 'application/pdf',
          'X-Panoptesh-Pdf-Encoding': 'WINANSI_TR_ISO8859_9_DIFFERENCES',
          'X-Panoptesh-Pdf-Source': pgDriver ? 'POSTGRESQL' : 'UNAVAILABLE',
          'Content-Disposition': `attachment; filename="panoptesh-superapp-${docType.toLowerCase()}.pdf"`,
          'Content-Length': String(pdfBuffer.length),
        });
        res.end(pdfBuffer);
        return;
      }

      // 8b. POST /api/superapp/book-bath is unified with 8a above (PG-first CanonicalFnbSpaRepository.bookSpaAppointmentAtomic).

      // 8c. POST /api/superapp/express-checkout (Sprint 09: Full End-to-End Real PG Express Checkout)
      if (pathname === '/api/superapp/express-checkout' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        if (!staffAuthValid) {
          if (!guestTokenCheck.valid || !guestTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'GUEST_STAY_TOKEN_REQUIRED',
                message: 'Express checkout requires a valid x-guest-stay-token or staff session.',
              }),
            );
            return;
          }
          if (body.reservationId && String(body.reservationId).toUpperCase() !== guestTokenCheck.subjectId.toUpperCase()) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'SUBJECT_IDOR_FORBIDDEN',
                message: 'Guest stay token reservationId does not match requested reservationId.',
              }),
            );
            return;
          }
        }

        if (!pgDriver) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'PERSISTENCE_REQUIRED',
              message: 'Express checkout requires live PostgreSQL folio balance & stay lifecycle persistence.',
            }),
          );
          return;
        }

        const reservationRef =
          (!staffAuthValid && guestTokenCheck.subjectId) ||
          String(body.reservationId || '').trim();
        if (!reservationRef) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'RESERVATION_ID_REQUIRED',
              message: 'A valid reservationId or PNR is required for express checkout.',
            }),
          );
          return;
        }

        const rawPaymentMethod = String(body.paymentMethod ?? '').trim().toUpperCase();
        const allowedPaymentMethods = new Set([
          'SAVED_VCC_TOKEN',
          'APPLE_GOOGLE_PAY',
          '3DS_CREDIT_CARD',
          'CARD_3DS_TOKEN',
          'EFT_IBAN_REF',
        ]);
        if ((rawPaymentMethod && !allowedPaymentMethods.has(rawPaymentMethod)) || body.settlementStatus === 'FAILED') {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'PAYMENT_SETTLEMENT_VALIDATION_FAILED',
              paymentMethod: rawPaymentMethod,
            }),
          );
          return;
        }
        const paymentMethod = (rawPaymentMethod || '3DS_CREDIT_CARD') as
          | 'SAVED_VCC_TOKEN'
          | 'APPLE_GOOGLE_PAY'
          | '3DS_CREDIT_CARD'
          | 'CARD_3DS_TOKEN'
          | 'EFT_IBAN_REF';
        const isEftMethod = paymentMethod === 'EFT_IBAN_REF';
        const paymentToken = String(body.paymentToken ?? body.ibanReference ?? '').trim();
        const paymentIntentIdInput =
          typeof body.paymentIntentId === 'string' && SUPERAPP_UUID_RE.test(body.paymentIntentId.trim())
            ? body.paymentIntentId.trim()
            : null;

        const tenantUuid = SUPERAPP_UUID_RE.test(tenantId.trim())
          ? tenantId.trim()
          : requireSuperAppTenantUuid(tenantId);

        // 1. Resolve real reservation & true 120.01.% Guest Ledger AR balance from PostgreSQL (NEVER global RAM!)
        const preSnapshot = await loadGuestLiveFolioFromPg(pgDriver, tenantId, reservationRef);
        if (!preSnapshot.reservation) {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'RESERVATION_NOT_FOUND',
              message: `No reservation found for '${reservationRef}'.`,
            }),
          );
          return;
        }

        const resolvedRes = preSnapshot.reservation;

        // P0-11: Express checkout is strictly restricted to CHECKED_IN reservations (reject CANCELLED / CHECKED_OUT / CONFIRMED with 409)
        if (resolvedRes.reservationStatus !== 'CHECKED_IN') {
          res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'RESERVATION_NOT_CHECKED_IN',
              reservationStatus: resolvedRes.reservationStatus,
              message: `Express checkout requires CHECKED_IN status (current status: ${resolvedRes.reservationStatus}).`,
            }),
          );
          return;
        }

        // Wave-2 Sprint 03 (W2-3.1): Scope Express Checkout STRICTLY to guest-payable windows!
        // Never auto-settle AGENCY / CORPORATE / GROUP_MASTER / CITY_LEDGER / CLINIC or payer_cari_id != null windows.
        const isGuestPayableWindow = (w: {
          window_number: number;
          window_purpose: string | null;
          payer_cari_id: string | null;
        }): boolean => {
          if (w.payer_cari_id !== null) return false;
          const purpose = String(w.window_purpose ?? '').toUpperCase();
          if (/(AGENCY|CORPORATE|GROUP_MASTER|CITY_LEDGER|B2B|TOUR_OPERATOR|COMPANY|CLINIC|MEDICAL|SGK)/.test(purpose)) {
            return false;
          }
          return w.window_number === 1 || w.window_number === 2 || w.window_number === 4 || purpose.startsWith('GUEST');
        };

        const preWindowRows = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
          const r = await client.query<{
            folio_window_id: string;
            window_number: number;
            window_purpose: string | null;
            payer_cari_id: string | null;
            seller_vkn_id: string;
            balance_try: string;
          }>(
            `SELECT fw.folio_window_id::text,
                    fw.window_number,
                    fw.window_purpose,
                    fw.payer_cari_id::text,
                    fw.seller_vkn_id::text,
                    COALESCE(SUM(
                      CASE WHEN le.logo_gl_account_code LIKE '120.01.%'
                           THEN COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0)
                           ELSE 0 END
                    ), 0)::numeric(18,2)::text AS balance_try
               FROM public.folio_window fw
               LEFT JOIN public.folio_ledger_entry le
                 ON le.folio_window_id = fw.folio_window_id AND le.tenant_id = fw.tenant_id
              WHERE fw.tenant_id = $1::uuid
                AND fw.reservation_id = $2::uuid
              GROUP BY fw.folio_window_id, fw.window_number, fw.window_purpose, fw.payer_cari_id, fw.seller_vkn_id
              ORDER BY fw.window_number ASC`,
            [tenantUuid, resolvedRes.reservationId],
          );
          return r.rows;
        });

        const guestPayablePreWindows = preWindowRows.filter(isGuestPayableWindow);
        let guestPayableMoney = Money.zero('TRY');
        for (const w of guestPayablePreWindows) {
          const wm = Money.from(w.balance_try ?? '0.00', 'TRY');
          if (wm.toKurus() > 0n) {
            guestPayableMoney = guestPayableMoney.add(wm);
          }
        }
        const settledMoney = guestPayableMoney;

        if (body.expectedAmountTry !== undefined) {
          const expectedMoney = Money.from(String(body.expectedAmountTry), 'TRY');
          if (!settledMoney.equals(expectedMoney)) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'SETTLEMENT_AMOUNT_MISMATCH',
                expectedAmountTry: expectedMoney.amount.toFixed(2),
                folioBalanceTry: settledMoney.amount.toFixed(2),
              }),
            );
            return;
          }
        }

        const settledAmountTry = settledMoney.amount.toFixed(2);
        const hasPositiveBalance = settledMoney.toKurus() > 0n;
        const folioId = `FOLIO-${resolvedRes.pnrCode}`;
        const roomNumber = resolvedRes.unitNumber ?? 'Unassigned';
        const guestName = `${resolvedRes.firstName} ${resolvedRes.lastName}`.trim();
        const requestEArsivInvoice =
          body.requestEArsivInvoice === undefined ? true : Boolean(body.requestEArsivInvoice);
        const invoiceProfile = String(body.invoiceProfile ?? 'E_ARSIV').toUpperCase() === 'E_FATURA'
          ? 'E_FATURA_INVOICE'
          : 'E_ARSIV_INVOICE';

        // 2. Payment Settlement Verification Gate when live 120.01.% balance > 0
        let vposAuthCode = 'ZERO_BAL_CO';
        let maskedPan: string | null = null;
        let cardBrand: string | null = null;
        let settledIntentId: string | null = paymentIntentIdInput;

        if (hasPositiveBalance) {
          if (body.skipPayment === true || (isEftMethod && !paymentIntentIdInput && !paymentToken)) {
            res.writeHead(402, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'OUTSTANDING_FOLIO_BALANCE_REQUIRES_PAYMENT',
                message: `Cannot check out with outstanding Guest Ledger AR balance of ${settledAmountTry} TRY without verified payment settlement.`,
                folioBalanceTry: settledAmountTry,
              }),
            );
            return;
          }

          if (paymentIntentIdInput) {
            // Verify persisted payment intent in PostgreSQL (3DS / Pay-by-Link / Pre-Auth)
            const intentRow = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
              const r = await client.query<{
                payment_intent_id: string;
                reservation_id: string;
                amount_requested: string;
                webhook_status: string;
                bank_rrn_auth_code: string | null;
              }>(
                `SELECT payment_intent_id::text, reservation_id::text, amount_requested::text,
                        webhook_status, bank_rrn_auth_code
                   FROM public.pay_by_link_intent
                  WHERE tenant_id = $1::uuid AND payment_intent_id = $2::uuid
                  LIMIT 1`,
                [tenantUuid, paymentIntentIdInput],
              );
              return r.rows[0] ?? null;
            });

            const verifiedIntentStatuses = new Set(['AUTHORIZED', 'CAPTURED', 'VERIFIED', 'BANK_CONFIRMED']);
            if (
              !intentRow ||
              intentRow.reservation_id !== resolvedRes.reservationId ||
              !verifiedIntentStatuses.has(intentRow.webhook_status) ||
              !intentRow.bank_rrn_auth_code
            ) {
              res.writeHead(402, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'PAYMENT_INTENT_NOT_AUTHORIZED',
                  message: 'Persisted payment intent must be AUTHORIZED, CAPTURED, VERIFIED, or BANK_CONFIRMED via verified webhook before checkout.',
                  webhookStatus: intentRow?.webhook_status ?? 'NOT_FOUND',
                  folioBalanceTry: settledAmountTry,
                }),
              );
              return;
            }
            const intentMoney = Money.from(intentRow.amount_requested, 'TRY');
            if (intentMoney.toKurus() < settledMoney.toKurus()) {
              res.writeHead(402, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'PAYMENT_INTENT_AMOUNT_INSUFFICIENT',
                  intentAmountTry: intentMoney.amount.toFixed(2),
                  folioBalanceTry: settledAmountTry,
                }),
              );
              return;
            }
            vposAuthCode = intentRow.bank_rrn_auth_code;
          } else if (isEftMethod) {
            if (
              paymentToken.toUpperCase() === 'INVALID' ||
              !/^(TR\d{8,24}|EFT[-_A-Za-z0-9]{4,48}|IBAN[-_A-Za-z0-9]{4,48}|REF[-_A-Za-z0-9]{4,48})$/i.test(paymentToken)
            ) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'INVALID_EFT_IBAN_REFERENCE',
                  message: 'Valid IBAN (TR...) or EFT transfer reference (EFT-..., IBAN-..., REF-...) is required for EFT_IBAN_REF settlement.',
                }),
              );
              return;
            }

            // Wave-2 Sprint 03 (W2-3.1): NEVER settle or check out immediately on an unverified self-attested EFT string!
            // Check if a bank/cashier-verified pay_by_link_intent already exists for this reservation & reference.
            const verifiedEftIntent = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
              const r = await client.query<{
                payment_intent_id: string;
                amount_requested: string;
                webhook_status: string;
                bank_rrn_auth_code: string | null;
              }>(
                `SELECT payment_intent_id::text, amount_requested::text, webhook_status, bank_rrn_auth_code
                   FROM public.pay_by_link_intent
                  WHERE tenant_id = $1::uuid
                    AND reservation_id = $2::uuid
                    AND payment_method = 'EFT_IBAN_REF'
                    AND payment_token_ref = $3
                    AND webhook_status IN ('VERIFIED', 'BANK_CONFIRMED', 'AUTHORIZED', 'CAPTURED')
                    AND bank_rrn_auth_code IS NOT NULL
                  ORDER BY updated_at DESC
                  LIMIT 1`,
                [tenantUuid, resolvedRes.reservationId, paymentToken.slice(0, 128)],
              );
              return r.rows[0] ?? null;
            });

            if (
              verifiedEftIntent &&
              verifiedEftIntent.bank_rrn_auth_code &&
              Money.from(verifiedEftIntent.amount_requested, 'TRY').toKurus() >= settledMoney.toKurus()
            ) {
              settledIntentId = verifiedEftIntent.payment_intent_id;
              vposAuthCode = verifiedEftIntent.bank_rrn_auth_code;
            } else {
              // Persist PENDING_VERIFICATION payment intent + Front Desk notification service_ticket and return HTTP 202!
              const primaryGuestWinId = guestPayablePreWindows[0]?.folio_window_id ?? null;
              const pendingIntentId = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
                const newId = randomUUID();
                const idempKey = `EFT_PENDING:${resolvedRes.reservationId}:${paymentToken.slice(0, 48).toUpperCase()}`;
                const ins = await client.query<{ payment_intent_id: string }>(
                  `INSERT INTO public.pay_by_link_intent (
                     payment_intent_id, tenant_id, reservation_id, hold_generation_token,
                     amount_requested, currency_code, installment_count, vpos_gateway_code,
                     webhook_status, expires_at, payment_method, intent_type,
                     payment_token_ref, idempotency_key, folio_window_id
                   ) VALUES (
                     $1::uuid, $2::uuid, $3::uuid, $4::uuid,
                     $5::numeric(18,2), 'TRY', 1, 'EFT_FAST_IBAN',
                     'PENDING_VERIFICATION', NOW() + INTERVAL '24 hours', 'EFT_IBAN_REF', 'EFT_IBAN',
                     $6, $7, $8::uuid
                   )
                   ON CONFLICT (tenant_id, idempotency_key) WHERE idempotency_key IS NOT NULL
                   DO UPDATE SET updated_at = NOW()
                   RETURNING payment_intent_id::text`,
                  [
                    newId,
                    tenantUuid,
                    resolvedRes.reservationId,
                    randomUUID(),
                    settledAmountTry,
                    paymentToken.slice(0, 128),
                    idempKey,
                    primaryGuestWinId,
                  ],
                );
                return ins.rows[0]!.payment_intent_id;
              });

              const ticketRepo = new ServiceTicketRepository(pgDriver);
              const frontDeskTicket = await ticketRepo.createTicket(
                {
                  tenantId: tenantUuid,
                  actorUserUuid: resolvedRes.primaryProfileId,
                  actorRoleCode: 'GUEST',
                  actorKind: 'GUEST',
                  departmentNo: 18,
                  privilegeTier: 0,
                },
                {
                  inboundChannel: 'GUEST_SUPERAPP',
                  callerName: guestName,
                  categoryCode: 'BILLING_FINANCE_DISPUTE',
                  subcategoryCode: 'EFT_BANK_VERIFICATION',
                  priorityCode: 'HIGH',
                  subject: `EFT/IBAN Bank Verification Required — ${resolvedRes.pnrCode} (${settledAmountTry} TRY)`,
                  descriptionText: `Guest submitted unverified EFT/IBAN reference "${paymentToken}" for Express Checkout (${settledAmountTry} TRY). Payment Intent ${pendingIntentId} is PENDING_VERIFICATION. Verify bank dekont or HMAC webhook before completing checkout.`,
                  // P1-09: Route EFT bank-transfer verification tickets to Operational Finance & Accounting (Dept 16)
                  targetDepartmentNo: 16,
                  visibilityScope: 'DEPARTMENT_ALL',
                  isGuestVisible: true,
                  unitId: resolvedRes.assignedUnitId,
                  profileId: resolvedRes.primaryProfileId,
                  reservationId: resolvedRes.reservationId,
                  folioWindowId: primaryGuestWinId,
                  clientIdempotencyKey: `EFT_VERIFY_TKT:${pendingIntentId}`,
                },
              );

              res.writeHead(202, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: true,
                  status: 'PENDING_BANK_VERIFICATION',
                  checkoutCompleted: false,
                  reservationStatus: resolvedRes.reservationStatus,
                  paymentIntentId: pendingIntentId,
                  webhookStatus: 'PENDING_VERIFICATION',
                  frontDeskTicketId: frontDeskTicket.ticket_id,
                  frontDeskTicketNo: frontDeskTicket.ticket_no,
                  folioBalanceTry: settledAmountTry,
                  message:
                    'EFT/IBAN reference recorded and queued for bank/cashier verification. Stay remains CHECKED_IN and folio balance remains open until verified.',
                }),
              );
              return;
            }
          } else {
            // D3: Online card capture/storage is disabled until a PSP is chosen — fail closed before any posting.
            res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'ONLINE_CARD_PAYMENT_PROVIDER_NOT_CONFIGURED',
                message: 'Online card payment is not available. Pay at the front desk or by bank transfer.',
              }),
            );
            return;
          }
        }

        const nowIso = new Date().toISOString();
        const nextOutboxIdx = (store.outboxEvents?.length ?? 0) + 1;
        const outboxEventId = `OUTBOX-LOGO-INV-${nextOutboxIdx}-${resolvedRes.reservationId.slice(0, 8).toUpperCase()}`;
        const settlementDescription = hasPositiveBalance
          ? `1-Click Express Checkout Settlement (${paymentMethod} · Auth ${vposAuthCode})`
          : 'Zero-Balance Express Checkout';

        const applyCheckoutMemory = (): void => {
          // Per-request state is authoritative in PG; no shared module-level store mutation.
        };

        // 3. Atomic PostgreSQL Express Checkout Transaction
        let checkoutTxSummary: {
          remainingBalanceTry: string;
          closedWindowsCount: number;
          settledWindowIds: string[];
          untouchedNonGuestWindowIds: string[];
          eDocumentInvoiceId: string | null;
          eDocumentInvoices: Array<{
            readonly invoiceId: string;
            readonly sellerVknId: string;
            readonly folioWindowIds: readonly string[];
          }>;
          cashierShiftSessionId: string | null;
          settlementChannel: 'SELF_SERVICE_GATEWAY';
          revokedKeysCount: number;
          hkTaskId: string | null;
          gibOutboxId: string | null;
          gibOutboxIds: string[];
          kbsOutboxId: string;
          paymentIntentId: string | null;
        };

        try {
          checkoutTxSummary = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const lockedRes = await client.query<{ reservation_status: string }>(
              `SELECT reservation_status
                 FROM public.reservation_master
                WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
                FOR UPDATE`,
              [tenantUuid, resolvedRes.reservationId],
            );
            const liveResStatus = lockedRes.rows[0]?.reservation_status ?? '';
            if (liveResStatus !== 'CHECKED_IN') {
              throw new FolioResolutionError(
                409,
                'RESERVATION_NOT_CHECKED_IN',
                `Express checkout requires CHECKED_IN status (current status: ${liveResStatus || 'MISSING'}).`,
              );
            }
            const businessDate = await resolveBusinessDateTx(client, tenantUuid);

            // Resolve all folio windows & per-120.01.% AR sub-account balances for this reservation
            const winBalRes = await client.query<{
              folio_window_id: string;
              window_number: number;
              window_purpose: string | null;
              payer_cari_id: string | null;
              seller_vkn_id: string;
              gl_account_code: string;
              balance_try: string;
            }>(
              `SELECT fw.folio_window_id::text,
                      fw.window_number,
                      fw.window_purpose,
                      fw.payer_cari_id::text,
                      fw.seller_vkn_id::text,
                      COALESCE(le.logo_gl_account_code, '120.01.001') AS gl_account_code,
                      COALESCE(SUM(
                        CASE WHEN le.logo_gl_account_code LIKE '120.01.%'
                             THEN COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0)
                             ELSE 0 END
                      ), 0)::numeric(18,2)::text AS balance_try
                 FROM public.folio_window fw
                 LEFT JOIN public.folio_ledger_entry le
                   ON le.folio_window_id = fw.folio_window_id
                  AND le.tenant_id = fw.tenant_id
                  AND le.logo_gl_account_code LIKE '120.01.%'
                WHERE fw.tenant_id = $1::uuid
                  AND fw.reservation_id = $2::uuid
                GROUP BY fw.folio_window_id, fw.window_number, fw.window_purpose, fw.payer_cari_id, fw.seller_vkn_id, le.logo_gl_account_code
                ORDER BY fw.window_number ASC, gl_account_code ASC`,
              [tenantUuid, resolvedRes.reservationId],
            );

            const guestPayableRows = winBalRes.rows.filter(isGuestPayableWindow);
            const guestWindowIdList = Array.from(new Set(guestPayableRows.map((r) => r.folio_window_id)));
            const untouchedNonGuestWindowIds = Array.from(
              new Set(
                winBalRes.rows
                  .filter((r) => !isGuestPayableWindow(r))
                  .map((r) => r.folio_window_id),
              ),
            );

            const stayLookup = await client.query<{ stay_id: string }>(
              `SELECT stay_id::text FROM public.reservation_stay_occupant
                WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
                ORDER BY created_at ASC LIMIT 1`,
              [tenantUuid, resolvedRes.reservationId],
            );
            const primaryStayId = stayLookup.rows[0]?.stay_id ?? null;
            const primaryWindow = guestPayableRows[0] ?? winBalRes.rows[0];
            const fallbackVknRes = !primaryWindow?.seller_vkn_id && !resolvedRes.sellerVknId
              ? await client.query<{ vkn_id: string }>(
                  `SELECT vkn_id::text FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid LIMIT 1`,
                  [tenantUuid],
                )
              : null;
            const sellerVknId = primaryWindow?.seller_vkn_id ?? resolvedRes.sellerVknId ?? fallbackVknRes?.rows[0]?.vkn_id;
            if (!sellerVknId) {
              throw new Error('LEGAL_ENTITY_VKN_NOT_FOUND');
            }

            // 3a. Settle ONLY guest-payable folio windows with positive 120.01.% balance (per actual 120.01.% GL sub-account!)
            const tenderCode = isEftMethod
              ? 'EFT_IBAN'
              : paymentMethod === 'APPLE_GOOGLE_PAY'
                ? 'APPLE_PAY'
                : 'CARD_3DS';
            if (hasPositiveBalance) {
              const resolvedTender = await resolveTenderGlAccountTx(client, tenantUuid, tenderCode);
              for (const w of guestPayableRows) {
                const wMoney = Money.from(w.balance_try ?? '0.00', 'TRY');
                if (wMoney.toKurus() <= 0n) continue;
                const wAmtStr = wMoney.amount.toFixed(2);
                const arGlAccount = w.gl_account_code.startsWith('120.01.') ? w.gl_account_code : '120.01.001';
                const payBatchId = randomUUID();
                const trxCredit = `PAY_${tenderCode}`.slice(0, 24);
                const trxDebit = `PAY_${tenderCode}_DR`.slice(0, 24);
                const refText = vposAuthCode.slice(0, 64);

                await client.query(
                  `INSERT INTO public.folio_ledger_entry (
                     entry_id, tenant_id, folio_window_id, seller_vkn_id, stay_id, unit_id,
                     business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
                     is_non_fiscal_passthrough, net_amount_try, kdv_rate_pct, kdv_amount_try,
                     konaklama_tax_rate_pct, konaklama_tax_amt_try, gross_amount_try,
                     fx_currency_code, fx_amount, tcmb_fx_rate, prior_okc_receipt_ref,
                     debit_amount_try, credit_amount_try, amount_net_try, is_revenue,
                     transaction_group, journal_batch_id, description, reference_no
                   ) VALUES (
                     $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid,
                     $7::date, 'D', $8, 'SETTLEMENT', $13,
                     true, $9::numeric(18,2), 0, 0.00,
                     0, 0.00, $9::numeric(18,2),
                     'TRY', $9::numeric(18,2), 1.000000, $10,
                     $9::numeric(18,2), 0.00, $9::numeric(18,2), false,
                     'PAYMENT', $11::uuid, $12, $10
                   )`,
                  [
                    randomUUID(),
                    tenantUuid,
                    w.folio_window_id,
                    w.seller_vkn_id,
                    primaryStayId,
                    resolvedRes.assignedUnitId,
                    businessDate,
                    trxDebit,
                    wAmtStr,
                    refText,
                    payBatchId,
                    settlementDescription,
                    resolvedTender.glAccountCode,
                  ],
                );
                await client.query(
                  `INSERT INTO public.folio_ledger_entry (
                     entry_id, tenant_id, folio_window_id, seller_vkn_id, stay_id, unit_id,
                     business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
                     is_non_fiscal_passthrough, net_amount_try, kdv_rate_pct, kdv_amount_try,
                     konaklama_tax_rate_pct, konaklama_tax_amt_try, gross_amount_try,
                     fx_currency_code, fx_amount, tcmb_fx_rate, prior_okc_receipt_ref,
                     debit_amount_try, credit_amount_try, amount_net_try, is_revenue,
                     transaction_group, journal_batch_id, description, reference_no
                   ) VALUES (
                     $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid,
                     $7::date, 'C', $8, 'SETTLEMENT', $13,
                     true, $9::numeric(18,2), 0, 0.00,
                     0, 0.00, $9::numeric(18,2),
                     'TRY', $9::numeric(18,2), 1.000000, $10,
                     0.00, $9::numeric(18,2), $9::numeric(18,2), false,
                     'PAYMENT', $11::uuid, $12, $10
                   )`,
                  [
                    randomUUID(),
                    tenantUuid,
                    w.folio_window_id,
                    w.seller_vkn_id,
                    primaryStayId,
                    resolvedRes.assignedUnitId,
                    businessDate,
                    trxCredit,
                    wAmtStr,
                    refText,
                    payBatchId,
                    settlementDescription,
                    arGlAccount,
                  ],
                );
              }

              // Persist / update pay_by_link_intent to SETTLED
              if (settledIntentId) {
                await client.query(
                  `UPDATE public.pay_by_link_intent
                      SET webhook_status = 'SETTLED',
                          captured_at = COALESCE(captured_at, NOW()),
                          updated_at = NOW()
                    WHERE tenant_id = $1::uuid AND payment_intent_id = $2::uuid`,
                  [tenantUuid, settledIntentId],
                );
              } else {
                const newIntentId = randomUUID();
                settledIntentId = newIntentId;
                await client.query(
                  `INSERT INTO public.pay_by_link_intent (
                     payment_intent_id, tenant_id, reservation_id, hold_generation_token,
                     amount_requested, currency_code, installment_count, vpos_gateway_code,
                     webhook_status, bank_rrn_auth_code, expires_at,
                     payment_method, intent_type, payment_token_ref, idempotency_key,
                     folio_window_id, webhook_verified_at, captured_at
                   ) VALUES (
                     $1::uuid, $2::uuid, $3::uuid, $4::uuid,
                     $5::numeric(18,2), 'TRY', 1, $6,
                     'SETTLED', $7, NOW() + INTERVAL '30 minutes',
                     $8, $9, $10, $11,
                     $12::uuid, NOW(), NOW()
                   )`,
                  [
                    newIntentId,
                    tenantUuid,
                    resolvedRes.reservationId,
                    randomUUID(),
                    settledAmountTry,
                    'EFT_FAST_IBAN',
                    vposAuthCode.slice(0, 32),
                    paymentMethod,
                    'EFT_IBAN',
                    paymentToken.slice(0, 128),
                    `CO_SETTLE:${resolvedRes.reservationId}:${newIntentId}`,
                    primaryWindow?.folio_window_id ?? null,
                  ],
                );
              }
            }

            // Verify post-settlement 120.01.% Guest Ledger AR balance across GUEST-PAYABLE windows is strictly 0.00 TRY
            const postBalRes =
              guestWindowIdList.length > 0
                ? await client.query<{ balance_try: string }>(
                    `SELECT COALESCE(SUM(
                              CASE WHEN le.logo_gl_account_code LIKE '120.01.%'
                                   THEN COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0)
                                   ELSE 0 END
                            ), 0)::numeric(18,2)::text AS balance_try
                       FROM public.folio_window fw
                       LEFT JOIN public.folio_ledger_entry le
                         ON le.folio_window_id = fw.folio_window_id AND le.tenant_id = fw.tenant_id
                      WHERE fw.tenant_id = $1::uuid
                        AND fw.folio_window_id = ANY($2::uuid[])`,
                    [tenantUuid, guestWindowIdList],
                  )
                : { rows: [{ balance_try: '0.00' }] };
            const remainingBalanceTry = Money.from(postBalRes.rows[0]?.balance_try ?? '0.00', 'TRY').amount.toFixed(2);
            if (Money.from(remainingBalanceTry, 'TRY').toKurus() !== 0n) {
              throw new Error(`POST_SETTLEMENT_BALANCE_NOT_ZERO:${remainingBalanceTry}`);
            }

            // 3b-i & 3b-ii. Wave-13 P0-02: Group guest-payable windows strictly by seller_vkn_id;
            // create ONE e_document_invoice + ONE LOGO_SALES_INVOICE outbox row per distinct seller_vkn_id
            // and stamp each folio_window ONLY with the invoice matching its own seller_vkn_id (D7: Logo is sole legal issuer).
            const windowsToInvoiceRows =
              guestPayableRows.length > 0 ? guestPayableRows : primaryWindow ? [primaryWindow] : [];
            const windowsBySellerVkn = new Map<string, Set<string>>();
            for (const row of windowsToInvoiceRows) {
              const rowVknId = row.seller_vkn_id?.trim() ?? '';
              if (!rowVknId) {
                throw new Error(`LEGAL_ENTITY_VKN_NOT_FOUND: Folio window ${row.folio_window_id} has no seller_vkn_id.`);
              }
              let bucket = windowsBySellerVkn.get(rowVknId);
              if (!bucket) {
                bucket = new Set<string>();
                windowsBySellerVkn.set(rowVknId, bucket);
              }
              bucket.add(row.folio_window_id);
            }

            const createdInvoices: Array<{
              readonly invoiceId: string;
              readonly sellerVknId: string;
              readonly folioWindowIds: readonly string[];
            }> = [];
            const gibOutboxIds: string[] = [];
            let closedWindowsCount = 0;

            for (const [groupSellerVknId, windowIdSet] of windowsBySellerVkn.entries()) {
              const groupWindowIds = Array.from(windowIdSet);
              const groupInvoiceId = randomUUID();
              await client.query(
                `INSERT INTO public.e_document_invoice (
                   invoice_id, tenant_id, folio_window_id, seller_vkn_id, buyer_cari_id,
                   gib_ettn_uuid, document_type, gib_invoice_number, fiscal_document_ts,
                   business_date, earliest_checkout_date, already_sent_to_gib, logo_sync_status
                 ) VALUES (
                   $1::uuid, $2::uuid, $3::uuid, $4::uuid, NULL,
                   NULL, $5, NULL, NOW(),
                   $6::date, $6::date, false, 'QUEUED'
                 )`,
                [
                  groupInvoiceId,
                  tenantUuid,
                  groupWindowIds[0] ?? null,
                  groupSellerVknId,
                  invoiceProfile,
                  businessDate,
                ],
              );

              // Close ONLY guest-payable folio windows belonging to this seller_vkn_id (never close AGENCY/CORPORATE windows!)
              const groupClosedRes = await client.query<{ folio_window_id: string }>(
                `UPDATE public.folio_window
                    SET window_status = 'CLOSED',
                        e_document_invoice_id = $3::uuid
                  WHERE tenant_id = $1::uuid
                    AND folio_window_id = ANY($2::uuid[])
                    AND seller_vkn_id = $4::uuid
                  RETURNING folio_window_id::text`,
                [tenantUuid, groupWindowIds, groupInvoiceId, groupSellerVknId],
              );
              closedWindowsCount += groupClosedRes.rows.length;

              const groupOutboxId = randomUUID();
              await client.query(
                `INSERT INTO public.integration_transactional_outbox (
                   outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
                   payload_jsonb, delivery_status
                 ) VALUES (
                   $1::uuid, $2::uuid, $3::uuid, 'LOGO_SALES_INVOICE', $4, $5::jsonb, 'PENDING'
                 )
                 ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
                [
                  groupOutboxId,
                  tenantUuid,
                  groupSellerVknId,
                  `LOGO_INV:${groupInvoiceId}`,
                  JSON.stringify({
                    invoiceId: groupInvoiceId,
                    sellerVknId: groupSellerVknId,
                    folioWindowIds: groupWindowIds,
                  }),
                ],
              );
              createdInvoices.push({
                invoiceId: groupInvoiceId,
                sellerVknId: groupSellerVknId,
                folioWindowIds: groupWindowIds,
              });
              gibOutboxIds.push(groupOutboxId);
            }

            const eDocumentInvoiceId = createdInvoices[0]?.invoiceId ?? null;
            const gibOutboxId = gibOutboxIds[0] ?? null;

            // 3b-iii. Wave-13 P0-09: Self-service SuperApp express checkout settles via online PSP / EFT gateway
            // and MUST NEVER mutate or pollute any physical front-desk cashier_shift_session.system_expected_card.
            const cashierShiftSessionId: string | null = null;
            const settlementChannel = 'SELF_SERVICE_GATEWAY' as const;

            // P0-11: Capture all active non-primary stay companions BEFORE marking occupants CHECKED_OUT so KBS_CIKIS is emitted for ALL occupants
            const departingCompanionsRes = await client.query<{
              stay_id: string;
              profile_id: string;
              first_name: string;
              last_name: string;
              citizenship_country: string;
              tckn_encrypted: string | null;
              passport_encrypted: string | null;
              birth_date: string | null;
              gender: string | null;
            }>(
              `SELECT o.stay_id::text,
                      o.profile_id::text,
                      p.first_name,
                      p.last_name,
                      TRIM(p.citizenship_country) AS citizenship_country,
                      p.tckn_encrypted,
                      p.passport_encrypted,
                      TO_CHAR(p.birth_date, 'YYYY-MM-DD') AS birth_date,
                      p.gender
                 FROM public.reservation_stay_occupant o
                 INNER JOIN public.golden_profile p ON p.profile_id = o.profile_id
                WHERE o.tenant_id = $1::uuid
                  AND o.reservation_id = $2::uuid
                  AND o.profile_id <> $3::uuid
                  AND o.occupant_status NOT IN ('CANCELLED', 'VOIDED', 'NO_SHOW', 'CHECKED_OUT')`,
              [tenantUuid, resolvedRes.reservationId, resolvedRes.primaryProfileId],
            );

            // 3c. Transition reservation_master & ALL reservation_stay_occupant rows to CHECKED_OUT
            await client.query(
              `UPDATE public.reservation_master
                  SET reservation_status = 'CHECKED_OUT'
                WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
              [tenantUuid, resolvedRes.reservationId],
            );

            await client.query(
              `UPDATE public.reservation_stay_occupant
                  SET occupant_status = 'CHECKED_OUT',
                      pre_checkin_status = 'CHECKED_OUT',
                      kbs_departure_status = 'PENDING_KBS_DISPATCH'
                WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
              [tenantUuid, resolvedRes.reservationId],
            );

            // 3d. Transition physical_unit to VACANT + DIRTY & spawn DEPARTURE_CLEAN HK task
            let hkTaskId: string | null = null;
            if (resolvedRes.assignedUnitId) {
              await client.query(
                `UPDATE public.physical_unit
                    SET fo_occupancy_status = 'VACANT',
                        hk_condition_status = 'DIRTY'
                  WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
                [tenantUuid, resolvedRes.assignedUnitId],
              );

              hkTaskId = randomUUID();
              await client.query(
                `INSERT INTO public.hk_room_cleaning_task (
                   hk_task_id, tenant_id, seller_vkn_id, unit_id, business_date,
                   task_type, effort_credits, queue_position_order, task_status, notes
                 ) VALUES (
                   $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date,
                   'DEPARTURE_CLEAN', 1.50, 1, 'QUEUED', $6
                 )`,
                [
                  hkTaskId,
                  tenantUuid,
                  sellerVknId,
                  resolvedRes.assignedUnitId,
                  businessDate,
                  `Auto-spawned by SuperApp Express Checkout (${resolvedRes.pnrCode})`,
                ],
              );
            }

            // 3e. Revoke all active credential_media_pass digital keys for this reservation
            const revokedKeysRes = await client.query<{ credential_id: string }>(
              `UPDATE public.credential_media_pass cmp
                  SET scope_1_door_status = 'REVOKED',
                      revoked_at = NOW(),
                      revoked_reason = 'EXPRESS_CHECKOUT',
                      revoked_by_actor = $3
                 FROM public.reservation_stay_occupant rso
                WHERE cmp.tenant_id = $1::uuid
                  AND rso.tenant_id = $1::uuid
                  AND cmp.stay_id = rso.stay_id
                  AND rso.reservation_id = $2::uuid
                  AND cmp.scope_1_door_status <> 'REVOKED'
                RETURNING cmp.credential_id::text`,
              [
                tenantUuid,
                resolvedRes.reservationId,
                staffAuthValid ? `STAFF:${staffActor?.userId ?? 'FRONT_DESK'}` : `GUEST:${resolvedRes.pnrCode}`,
              ],
            );

            // 3f. LOGO_SALES_INVOICE outbox rows already enqueued per distinct seller_vkn_id in step 3b-i above.

            // 3g. Validate & enqueue canonical KbsNotificationPayloadSchema (CIKIS) into integration_transactional_outbox
            const kbsCoNatIso3 = normalizeIsoCountryToIso3(resolvedRes.citizenshipCountry);
            const kbsCoGender = normalizeKbsGender(resolvedRes.gender);
            const kbsCoParsed = KbsNotificationPayloadSchema.safeParse({
              eventType: 'CIKIS',
              identityNumber: resolvedRes.tcknOrPassport ?? '',
              documentType:
                kbsCoNatIso3 === 'TUR' && /^[1-9]\d{10}$/.test(resolvedRes.tcknOrPassport ?? '')
                  ? 'TC_KIMLIK_KARTI'
                  : 'YABANCI_PASAPORT',
              firstName: resolvedRes.firstName,
              lastName: resolvedRes.lastName,
              birthDate: resolvedRes.birthDate ?? '',
              nationalityIso3: kbsCoNatIso3 ?? '',
              gender: kbsCoGender ?? '',
              roomNumber,
              eventTimestampIso: nowIso,
              facilityCode: resolvedRes.facilityCode ?? '',
              jurisdiction: String(resolvedRes.kbsAuthorityType ?? '').toUpperCase().includes('JANDARMA')
                ? 'JANDARMA'
                : 'EGM_POLIS',
              reservationId: resolvedRes.reservationId,
              pnrCode: resolvedRes.pnrCode,
              arrivalDate: resolvedRes.arrivalDate,
              departureDate: businessDate,
              businessDate,
            });
            if (!kbsCoParsed.success) {
              throw new KbsIncompleteIdentityError(
                kbsCoParsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
              );
            }

            const kbsOutboxId = randomUUID();
            await client.query(
              `INSERT INTO public.integration_transactional_outbox (
                 outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
                 payload_jsonb, delivery_status
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, 'KBS_CIKIS', $4, $5::jsonb, 'PENDING'
               )
               ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
              [
                kbsOutboxId,
                tenantUuid,
                sellerVknId,
                `KBS_CIKIS:${resolvedRes.reservationId}:${businessDate}`,
                JSON.stringify({
                  ...kbsCoParsed.data,
                  unitNumber: roomNumber,
                  guestName,
                  tcknOrPassport: resolvedRes.tcknOrPassport,
                  checkedOutAtIso: nowIso,
                }),
              ],
            );

            // P0-11: Emit KBS_CIKIS for every non-primary companion/sharer occupant in reservation_stay_occupant
            const coJurisdiction = String(resolvedRes.kbsAuthorityType ?? '').toUpperCase().includes('JANDARMA')
              ? 'JANDARMA'
              : 'EGM_POLIS';
            for (const comp of departingCompanionsRes.rows) {
              const compIdentityNumber = (
                (await decryptProfileIdentityFieldTx(pgDriver, client, {
                  profileId: comp.profile_id,
                  tenantId: tenantUuid,
                  tcknEncrypted: comp.tckn_encrypted,
                  passportEncrypted: comp.passport_encrypted,
                })) ?? ''
              ).trim();
              const compNatIso3 = normalizeIsoCountryToIso3(comp.citizenship_country);
              const compGender = normalizeKbsGender(comp.gender);
              const compDocType =
                compNatIso3 === 'TUR' && /^[1-9]\d{10}$/.test(compIdentityNumber)
                  ? 'TC_KIMLIK_KARTI'
                  : 'YABANCI_PASAPORT';
              const compParsed = KbsNotificationPayloadSchema.safeParse({
                eventType: 'CIKIS',
                identityNumber: compIdentityNumber,
                documentType: compDocType,
                firstName: comp.first_name.trim(),
                lastName: comp.last_name.trim(),
                birthDate: comp.birth_date ?? '',
                nationalityIso3: compNatIso3 ?? '',
                gender: compGender ?? '',
                roomNumber,
                eventTimestampIso: nowIso,
                facilityCode: resolvedRes.facilityCode ?? '',
                jurisdiction: coJurisdiction,
                reservationId: resolvedRes.reservationId,
                pnrCode: resolvedRes.pnrCode,
                arrivalDate: resolvedRes.arrivalDate,
                departureDate: businessDate,
                businessDate,
              });
              if (!compParsed.success) {
                throw new KbsIncompleteIdentityError([
                  `KBS_1774_COMPANION_REQUIRED_FIELDS_MISSING(${comp.profile_id})`,
                  ...compParsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
                ]);
              }
              await client.query(
                `INSERT INTO public.integration_transactional_outbox (
                   outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
                   payload_jsonb, delivery_status
                 ) VALUES (
                   $1::uuid, $2::uuid, $3::uuid, 'KBS_CIKIS', $4, $5::jsonb, 'PENDING'
                 )
                 ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
                [
                  randomUUID(),
                  tenantUuid,
                  sellerVknId,
                  `KBS_CIKIS:${resolvedRes.reservationId}:${comp.profile_id}:${businessDate}`,
                  JSON.stringify({
                    ...compParsed.data,
                    unitNumber: roomNumber,
                    guestName: `${comp.first_name} ${comp.last_name}`.trim(),
                    occupantProfileId: comp.profile_id,
                    stayId: comp.stay_id,
                    checkedOutAtIso: nowIso,
                  }),
                ],
              );
            }

            applyCheckoutMemory();
            return {
              remainingBalanceTry,
              closedWindowsCount,
              settledWindowIds: guestWindowIdList,
              untouchedNonGuestWindowIds,
              eDocumentInvoiceId,
              eDocumentInvoices: createdInvoices,
              cashierShiftSessionId,
              settlementChannel,
              revokedKeysCount: revokedKeysRes.rows.length,
              hkTaskId,
              gibOutboxId,
              gibOutboxIds,
              kbsOutboxId,
              paymentIntentId: settledIntentId,
            };
          });
        } catch (txErr: unknown) {
          if (txErr instanceof KbsIncompleteIdentityError) {
            res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'KBS_INCOMPLETE_IDENTITY_DATA',
                message: txErr.message,
                issues: txErr.issues,
              }),
            );
            return;
          }
          if (txErr instanceof FolioResolutionError) {
            res.writeHead(txErr.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: txErr.code, message: txErr.message }));
            return;
          }
          throw txErr;
        }

        // W5-2.1 / W7-02.2: Inline critical Logo sales invoice & KBS 1774 departure dispatch when a live endpoint is configured
        await new ExternalIntegrationHubRepository(pgDriver).dispatchCriticalStatutoryOutboxIfConfigured(
          tenantId,
          {
            targetSystems: [
              'LOGO_SALES_INVOICE',
              'KBS_CIKIS',
              'KBS_EGM',
              'KBS_JANDARMA',
            ],
          },
        );

        await emitCrossAppBridgeEvent(
          'SUPERAPP_EXPRESS_CHECKOUT_COMPLETED',
          {
            folioId,
            reservationId: resolvedRes.reservationId,
            paymentMethod,
            vposAuthCode,
            ...(cardBrand ? { cardBrand } : {}),
            requestEArsivInvoice,
            gibInvoiceNumber: null,
            logoSyncStatus: 'QUEUED',
            ettnUuid: null,
            eArchiveDocNo: null,
            outboxEventId,
            gibOutboxId: checkoutTxSummary.gibOutboxId,
            kbsOutboxId: checkoutTxSummary.kbsOutboxId,
            hkTaskId: checkoutTxSummary.hkTaskId,
            revokedKeysCount: checkoutTxSummary.revokedKeysCount,
            closedWindowsCount: checkoutTxSummary.closedWindowsCount,
            outboxQueued: true,
            settledAmountTry,
            remainingFolioBalanceTry: checkoutTxSummary.remainingBalanceTry,
            eArsivStaged: true,
            status: 'CHECKED_OUT_EXPRESS',
          },
          tenantId,
        );

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            data: {
              reservationId: resolvedRes.reservationId,
              pnrCode: resolvedRes.pnrCode,
              roomNumber,
              guestName,
              paymentMethod,
              vposAuthCode,
              paymentIntentId: checkoutTxSummary.paymentIntentId,
              eDocumentInvoiceId: checkoutTxSummary.eDocumentInvoiceId,
              eDocumentInvoices: checkoutTxSummary.eDocumentInvoices,
              cashierShiftSessionId: checkoutTxSummary.cashierShiftSessionId,
              settlementChannel: checkoutTxSummary.settlementChannel,
              settledWindowIds: checkoutTxSummary.settledWindowIds,
              untouchedNonGuestWindowIds: checkoutTxSummary.untouchedNonGuestWindowIds,
              gibInvoiceNumber: null,
              logoSyncStatus: 'QUEUED',
              ettnUuid: null,
              eArchiveDocNo: null,
              outboxEventId,
              gibOutboxId: checkoutTxSummary.gibOutboxId,
              gibOutboxIds: checkoutTxSummary.gibOutboxIds,
              kbsOutboxId: checkoutTxSummary.kbsOutboxId,
              hkTaskId: checkoutTxSummary.hkTaskId,
              revokedKeysCount: checkoutTxSummary.revokedKeysCount,
              closedWindowsCount: checkoutTxSummary.closedWindowsCount,
              outboxQueued: true,
              settledAmountTry,
              remainingFolioBalanceTry: checkoutTxSummary.remainingBalanceTry,
              eArsivStaged: true,
              status: 'CHECKED_OUT_EXPRESS',
            },
            reservationId: resolvedRes.reservationId,
            pnrCode: resolvedRes.pnrCode,
            roomNumber,
            guestName,
            paymentMethod,
            vposAuthCode,
            paymentIntentId: checkoutTxSummary.paymentIntentId,
            eDocumentInvoiceId: checkoutTxSummary.eDocumentInvoiceId,
            eDocumentInvoices: checkoutTxSummary.eDocumentInvoices,
            cashierShiftSessionId: checkoutTxSummary.cashierShiftSessionId,
            settlementChannel: checkoutTxSummary.settlementChannel,
            settledWindowIds: checkoutTxSummary.settledWindowIds,
            untouchedNonGuestWindowIds: checkoutTxSummary.untouchedNonGuestWindowIds,
            ...(maskedPan ? { maskedPan } : {}),
            ...(cardBrand ? { cardBrand } : {}),
            gibInvoiceNumber: null,
            logoSyncStatus: 'QUEUED',
            ettnUuid: null,
            eArchiveDocNo: null,
            outboxEventId,
            gibOutboxId: checkoutTxSummary.gibOutboxId,
            gibOutboxIds: checkoutTxSummary.gibOutboxIds,
            kbsOutboxId: checkoutTxSummary.kbsOutboxId,
            hkTaskId: checkoutTxSummary.hkTaskId,
            revokedKeysCount: checkoutTxSummary.revokedKeysCount,
            closedWindowsCount: checkoutTxSummary.closedWindowsCount,
            outboxQueued: true,
            settledAmountTry,
            remainingFolioBalanceTry: checkoutTxSummary.remainingBalanceTry,
            eArsivStaged: true,
            status: 'CHECKED_OUT_EXPRESS',
            checkout: {
              folioId,
              reservationId: resolvedRes.reservationId,
              pnrCode: resolvedRes.pnrCode,
              roomNumber,
              guestName,
              paymentMethod,
              vposAuthCode,
              gibInvoiceNumber: null,
              logoSyncStatus: 'QUEUED',
              ettnUuid: null,
              eArchiveDocNo: null,
              outboxEventId,
              outboxQueued: true,
              settledAmountTry,
              remainingBalanceTry: checkoutTxSummary.remainingBalanceTry,
              remainingFolioBalanceTry: checkoutTxSummary.remainingBalanceTry,
              eArsivStaged: true,
              status: 'CHECKED_OUT_EXPRESS',
              checkedOutAtIso: nowIso,
            },
            revision: store.revision,
          }),
        );
        return;
      }

      // 8d. Offline PWA Cacheable Credentials, Tapu Certificates & Resort Maps
      if (
        req.method === 'GET' &&
        (pathname.startsWith('/certificates/') ||
          pathname.startsWith('/credentials/') ||
          pathname.startsWith('/maps/'))
      ) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            assetPath: pathname,
            tenantId,
            revision: store.revision,
            cachedOfflineReady: true,
          }),
        );
        return;
      }

      // 8e. Server-Rendered SuperApp Authentication & Password Reset Screens (GET /login, GET /change-password)
      if (req.method === 'GET' && (pathname === '/login' || pathname === '/change-password')) {
        if (pathname === '/change-password' && !ownerTokenCheck.valid) {
          const guestLoginPath = process.env['VERCEL'] === '1' ? '/guest/login' : '/login';
          res.writeHead(302, { Location: guestLoginPath, 'Cache-Control': 'no-store' });
          res.end();
          return;
        }
        const isForceChange = pathname === '/change-password' || ownerTokenCheck.mustChangePassword === true;
        const authHtml = `<!DOCTYPE html>
<html lang="en" data-theme="travertine">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Panoptes Resort · Guest &amp; Co-Owner Sign In</title>
  <script>(function(){try{var t=localStorage.getItem('panoptes_theme');if(t==='travertine'||t==='dusk'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();</script>
  <link rel="stylesheet" href="/assets/fonts/fonts.css" />
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    :root, [data-theme="travertine"] {
      --a-bg: #F7F5F0;
      --a-card: #FFFFFF;
      --a-subtle: #F7F5F0;
      --a-border: #E6E0D5;
      --a-text: #1C1A17;
      --a-sub: #5C554C;
      --a-label: #4A453E;
      --a-in-bg: #FBF9F5;
      --a-in-bd: #D6CFC2;
      --a-accent: #1E4D45;
      --a-accent-hv: #163C35;
      --a-on-accent: #FFFFFF;
      --a-ok-bg: #EBF5F0;
      --a-ok-bd: #1E4D45;
      --a-ok-tx: #1B5E43;
      --a-err-bg: #FAEAE8;
      --a-err-bd: #9E332B;
      --a-err-tx: #9E332B;
      --a-toggle-bg: #EFECE5;
      --a-toggle-bd: #DDD6C8;
    }
    [data-theme="dusk"] {
      --a-bg: #161513;
      --a-card: #1F1D1A;
      --a-subtle: #272420;
      --a-border: #2F2B25;
      --a-text: #F3EFE7;
      --a-sub: #B4ACA0;
      --a-label: #B4ACA0;
      --a-in-bg: #272420;
      --a-in-bd: #3A352E;
      --a-accent: #5DA38E;
      --a-accent-hv: #4D8F7B;
      --a-on-accent: #161513;
      --a-ok-bg: rgba(93, 163, 142, 0.14);
      --a-ok-bd: #5DA38E;
      --a-ok-tx: #86C5B2;
      --a-err-bg: rgba(212, 106, 98, 0.14);
      --a-err-bd: #D46A62;
      --a-err-tx: #E58C85;
      --a-toggle-bg: #272420;
      --a-toggle-bd: #3A352E;
    }
    body {
      margin: 0;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--a-bg);
      color: var(--a-text);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      position: relative;
    }
    .auth-theme-corner {
      position: fixed;
      top: 14px;
      right: 16px;
      z-index: 20;
    }
    .theme-toggle-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      height: 32px;
      padding: 0 10px;
      background: var(--a-toggle-bg);
      border: 1px solid var(--a-toggle-bd);
      border-radius: 9999px;
      color: var(--a-text);
      font-family: inherit;
      font-size: 12px;
      font-weight: 500;
      line-height: 1;
      cursor: pointer;
    }
    .split-shell {
      width: 100%;
      max-width: 920px;
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      background: var(--a-card);
      border: 1px solid var(--a-border);
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.14);
    }
    .story-pane {
      background: linear-gradient(155deg, #1E4D45 0%, #153832 100%);
      color: #F7F5F0;
      padding: 36px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 24px;
    }
    .story-eyebrow {
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: rgba(247, 245, 240, 0.78);
    }
    .story-pane h2 {
      font-family: 'Newsreader', Georgia, serif;
      font-size: 30px;
      font-weight: 400;
      line-height: 1.2;
      margin: 10px 0 10px;
      color: #FFFFFF;
    }
    .story-pane p {
      margin: 0;
      font-size: 14px;
      line-height: 1.55;
      color: rgba(247, 245, 240, 0.85);
    }
    .story-highlights {
      display: flex;
      flex-direction: column;
      gap: 10px;
      font-size: 13px;
      color: rgba(247, 245, 240, 0.9);
    }
    .card {
      padding: 34px 32px;
      background: var(--a-card);
      display: flex;
      flex-direction: column;
    }
    h1 {
      margin: 0 0 6px 0;
      font-family: 'Newsreader', Georgia, serif;
      font-size: 24px;
      font-weight: 500;
      color: var(--a-text);
    }
    .sub { margin: 0 0 20px 0; font-size: 13.5px; color: var(--a-sub); line-height: 1.45; }
    .tabs {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 6px;
      padding: 4px;
      background: var(--a-subtle);
      border: 1px solid var(--a-border);
      border-radius: 10px;
      margin-bottom: 18px;
    }
    .tab-btn {
      padding: 9px 12px;
      border-radius: 7px;
      border: none;
      background: transparent;
      color: var(--a-sub);
      font-size: 13.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .tab-btn.active {
      background: var(--a-accent);
      color: var(--a-on-accent);
    }
    .panel { display: none; }
    .panel.active { display: block; }
    label { display: block; font-size: 12.5px; font-weight: 600; color: var(--a-label); margin-bottom: 6px; margin-top: 12px; }
    input {
      width: 100%;
      padding: 11px 12px;
      border-radius: 8px;
      border: 1px solid var(--a-in-bd);
      background: var(--a-in-bg);
      color: var(--a-text);
      font-size: 14px;
    }
    input:focus {
      outline: 2px solid rgba(93, 163, 142, 0.3);
      border-color: var(--a-accent);
      background: var(--a-card);
    }
    button.submit {
      width: 100%;
      margin-top: 18px;
      padding: 12px;
      min-height: 44px;
      border-radius: 8px;
      border: 1px solid var(--a-accent);
      background: var(--a-accent);
      color: var(--a-on-accent);
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    button.submit:hover { background: var(--a-accent-hv); }
    .aux-link {
      background: none;
      border: none;
      padding: 0;
      color: var(--a-accent);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      text-decoration: underline;
      margin-top: 12px;
    }
    .msg { margin-top: 14px; padding: 10px 12px; border-radius: 8px; font-size: 13px; display: none; }
    .msg.ok { display: block; background: var(--a-ok-bg); border: 1px solid var(--a-ok-bd); color: var(--a-ok-tx); }
    .msg.err { display: block; background: var(--a-err-bg); border: 1px solid var(--a-err-bd); color: var(--a-err-tx); }
    .hint { margin-top: 14px; font-size: 12.5px; color: var(--a-sub); line-height: 1.5; }
    @media (max-width: 780px) {
      body { padding: 54px 14px 14px; align-items: flex-start; }
      .split-shell { grid-template-columns: 1fr; }
      .story-pane { display: none; }
      .card { padding: 24px 20px; }
    }
    @media (max-width: 480px) {
      .theme-toggle-btn .theme-toggle-label { display: none; }
    }
  </style>
</head>
<body>
  <div class="auth-theme-corner">
    <button type="button" class="theme-toggle-btn" data-action="toggle-theme" data-testid="theme-toggle-btn" aria-label="Toggle light and dark theme" title="Switch Light / Dark Theme"><span class="theme-toggle-icon" aria-hidden="true">☾</span><span class="theme-toggle-label">Dark</span></button>
  </div>
  <div class="split-shell">
    <aside class="story-pane" aria-hidden="true">
      <div>
        <span class="story-eyebrow">Panoptes Thermal Wellness Resort</span>
        <h2>Mineral Springs, Suite Access &amp; Co-Owner Stewardship.</h2>
        <p>Sign in with your reservation confirmation or co-owner credentials to unlock your suite key, book private family thermal baths, review your itemized folio, and vote on assembly resolutions.</p>
      </div>
      <div class="story-highlights">
        <div>✓ Digital Bluetooth Room Key</div>
        <div>✓ Private Aile Banyosu Reservations</div>
        <div>✓ Itemized Folio &amp; Official e-Arşiv Invoices</div>
        <div>✓ Devremülk Tapu, Aidat &amp; RCI Exchange</div>
      </div>
    </aside>

    <div class="card" data-testid="superapp-auth-card">
      <h1>Panoptes Guest &amp; Co-Owner SuperApp</h1>
      <p class="sub">${isForceChange ? 'First-Login Security: Please set a new personal password to activate your Devremülk session.' : 'Access your stay as a Hotel Guest or sign in to the Devremülk Co-Owner Portal.'}</p>
      ${
        isForceChange
          ? `<div class="panel active" id="panel-change-password" data-testid="superapp-force-change-password-panel">
        <form id="form-change-password">
          <label for="cp-current">Current / Temporary SMS Password</label>
          <input id="cp-current" name="currentPassword" type="password" required autocomplete="current-password" />
          <label for="cp-new">New Password (min 10 chars, upper + lower + digit)</label>
          <input id="cp-new" name="newPassword" type="password" required minlength="10" autocomplete="new-password" />
          <label for="cp-confirm">Confirm New Password</label>
          <input id="cp-confirm" name="confirmPassword" type="password" required minlength="10" autocomplete="new-password" />
          <button class="submit" type="submit">Update Password &amp; Continue</button>
        </form>
        <div id="auth-msg" class="msg"></div>
      </div>`
          : `<div class="tabs" role="tablist">
        <button type="button" class="tab-btn active" data-tab="owner" data-testid="tab-owner-login">Co-Owner</button>
        <button type="button" class="tab-btn" data-tab="guest" data-testid="tab-guest-login">Hotel Guest</button>
      </div>
      <div class="panel active" id="panel-owner" data-testid="superapp-owner-login-panel">
        <form id="form-owner-login">
          <label for="owner-id">Email, TCKN, or Owner ID</label>
          <input id="owner-id" name="identifier" type="text" placeholder="Owner ID or email" required />
          <label for="owner-pw">Password</label>
          <input id="owner-pw" name="password" type="password" required autocomplete="current-password" />
          <button class="submit" type="submit">Sign In to Co-Owner Portal</button>
        </form>
        <div>
          <button type="button" class="aux-link tab-btn-link" data-tab="reset" data-testid="tab-owner-reset">Forgot password? Reset via SMS</button>
        </div>
      </div>
      <div class="panel" id="panel-guest" data-testid="superapp-guest-login-panel">
        <form id="form-guest-login">
          <label for="guest-pnr">Reservation Confirmation (PNR)</label>
          <input id="guest-pnr" name="pnr" type="text" placeholder="Reservation PNR" required />
          <label for="guest-last">Guest Last Name</label>
          <input id="guest-last" name="lastName" type="text" placeholder="Last Name" required />
          <button class="submit" type="submit">Access Stay &amp; Digital Key</button>
        </form>
      </div>
      <div class="panel" id="panel-reset" data-testid="superapp-owner-reset-panel">
        <form id="form-owner-reset">
          <label for="reset-phone">Registered Mobile Phone Number</label>
          <input id="reset-phone" name="phoneNumber" type="tel" placeholder="+90 5XX XXX XX XX" required />
          <button class="submit" type="submit">Send Temporary Password via SMS</button>
        </form>
        <p class="hint">If the phone number matches your registered Devremülk co-owner profile, a temporary password will be sent via SMS.</p>
        <div>
          <button type="button" class="aux-link tab-btn-link" data-tab="owner">Back to Co-Owner Sign In</button>
        </div>
      </div>
      <div id="auth-msg" class="msg"></div>`
      }
    </div>
  </div>
  <script>
    (function () {
      function syncLoginThemeBtns() {
        var isDusk = document.documentElement.getAttribute('data-theme') === 'dusk';
        document.querySelectorAll('.theme-toggle-btn, [data-action="toggle-theme"]').forEach(function (b) {
          b.setAttribute('aria-pressed', isDusk ? 'true' : 'false');
          b.innerHTML = isDusk
            ? '<span class="theme-toggle-icon" aria-hidden="true">☀</span><span class="theme-toggle-label">Light</span>'
            : '<span class="theme-toggle-icon" aria-hidden="true">☾</span><span class="theme-toggle-label">Dark</span>';
        });
      }
      syncLoginThemeBtns();
      document.addEventListener('click', function (ev) {
        var btn = ev.target && ev.target.closest && ev.target.closest('[data-action="toggle-theme"]');
        if (!btn) return;
        ev.preventDefault();
        var next = document.documentElement.getAttribute('data-theme') === 'dusk' ? 'travertine' : 'dusk';
        document.documentElement.setAttribute('data-theme', next);
        try { localStorage.setItem('panoptes_theme', next); } catch (_e) {}
        syncLoginThemeBtns();
      });
      if ('caches' in window) {
        caches.keys().then(function (keys) {
          keys.forEach(function (k) { caches.delete(k); });
        }).catch(function () {});
      }
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then(function (regs) {
          regs.forEach(function (r) { r.update().catch(function () {}); });
        }).catch(function () {});
      }
      var msgEl = document.getElementById('auth-msg');
      function showMsg(text, ok) {
        if (!msgEl) return;
        msgEl.textContent = text;
        msgEl.className = 'msg ' + (ok ? 'ok' : 'err');
      }
      document.querySelectorAll('.tab-btn, .tab-btn-link').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var target = btn.getAttribute('data-tab');
          document.querySelectorAll('.tab-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-tab') === target); });
          document.querySelectorAll('.panel').forEach(function (p) { p.classList.remove('active'); });
          var panel = document.getElementById('panel-' + target);
          if (panel) panel.classList.add('active');
          if (msgEl) msgEl.className = 'msg';
        });
      });
      var ownerForm = document.getElementById('form-owner-login');
      if (ownerForm) {
        ownerForm.addEventListener('submit', async function (e) {
          e.preventDefault();
          var fd = new FormData(ownerForm);
          var res = await fetch('/api/superapp/auth/owner-login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ identifier: fd.get('identifier'), password: fd.get('password') })
          });
          var data = await res.json();
          if (!res.ok) { showMsg(data.message || data.error || 'Login failed', false); return; }
          if (data.mustChangePassword) {
            window.location.href = '/change-password';
            return;
          }
          window.location.href = '/owner-portal';
        });
      }
      var guestForm = document.getElementById('form-guest-login');
      if (guestForm) {
        guestForm.addEventListener('submit', async function (e) {
          e.preventDefault();
          var fd = new FormData(guestForm);
          var res = await fetch('/api/superapp/auth/guest-login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pnr: fd.get('pnr'), lastName: fd.get('lastName') })
          });
          var data = await res.json();
          if (!res.ok) { showMsg(data.message || data.error || 'Login failed', false); return; }
          window.location.href = '/guest';
        });
      }
      var resetForm = document.getElementById('form-owner-reset');
      if (resetForm) {
        resetForm.addEventListener('submit', async function (e) {
          e.preventDefault();
          var fd = new FormData(resetForm);
          var res = await fetch('/api/superapp/auth/owner-reset-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phoneNumber: fd.get('phoneNumber') })
          });
          var data = await res.json();
          showMsg(data.message || data.error || 'Request processed.', res.ok);
        });
      }
      var cpForm = document.getElementById('form-change-password');
      if (cpForm) {
        cpForm.addEventListener('submit', async function (e) {
          e.preventDefault();
          var fd = new FormData(cpForm);
          if (fd.get('newPassword') !== fd.get('confirmPassword')) {
            showMsg('New password and confirmation do not match.', false);
            return;
          }
          var res = await fetch('/api/superapp/auth/owner-change-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ currentPassword: fd.get('currentPassword'), newPassword: fd.get('newPassword') })
          });
          var data = await res.json();
          if (!res.ok) { showMsg(data.message || data.error || 'Password change failed', false); return; }
          showMsg(data.message || 'Password updated. Redirecting...', true);
          window.location.href = '/owner-portal';
        });
      }
    })();
  </script>
</body>
</html>`;
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(authHtml);
        return;
      }

      // 8b. GET /api/superapp/in-room-menu & POST /api/superapp/in-room-order (Live PG PLU + POS/KDS + Folio Room Charge)
      if (pathname === '/api/superapp/in-room-menu' && req.method === 'GET') {
        if (!pgDriver) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'POSTGRES_PERSISTENCE_UNAVAILABLE' }));
          return;
        }
        const tenantUuid = SUPERAPP_UUID_RE.test(tenantId.trim())
          ? tenantId.trim()
          : requireSuperAppTenantUuid(tenantId);
        const menuItems = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
          const r = await client.query<{
            plu_id: string;
            plu_code: string;
            item_name_tr: string;
            sale_price_try: string;
            kds_station_code: string;
            tax_type_code: string;
            remaining_86_portions: number | null;
          }>(
            `SELECT plu_id::text, plu_code, item_name_tr, sale_price_try::numeric(18,2)::text AS sale_price_try,
                    kds_station_code, tax_type_code, remaining_86_portions
               FROM public.pos_menu_plu_item
              WHERE tenant_id = $1::uuid
                AND (remaining_86_portions IS NULL OR remaining_86_portions > 0)
              ORDER BY plu_code ASC
              LIMIT 100`,
            [tenantUuid],
          );
          return r.rows.map((row) => ({
            pluId: row.plu_id,
            pluCode: row.plu_code,
            itemName: row.item_name_tr,
            salePriceTry: row.sale_price_try,
            kdsStationCode: row.kds_station_code,
            taxTypeCode: row.tax_type_code,
            remaining86Portions: row.remaining_86_portions,
          }));
        });
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, items: menuItems }));
        return;
      }

      if (pathname === '/api/superapp/in-room-order' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        if (!staffAuthValid && (!guestTokenCheck.valid || !guestTokenCheck.subjectId)) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'GUEST_STAY_TOKEN_REQUIRED',
              message: 'In-room dining order requires an authenticated guest stay or staff session.',
            }),
          );
          return;
        }
        const reservationRef =
          !staffAuthValid && guestTokenCheck.subjectId
            ? body.reservationId
              ? String(body.reservationId).trim()
              : guestTokenCheck.subjectId
            : String(body.reservationId ?? '').trim();
        if (
          !staffAuthValid &&
          guestTokenCheck.subjectId &&
          body.reservationId &&
          String(body.reservationId).toUpperCase() !== guestTokenCheck.subjectId.toUpperCase()
        ) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'SUBJECT_IDOR_FORBIDDEN' }));
          return;
        }
        if (!reservationRef) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'RESERVATION_ID_REQUIRED' }));
          return;
        }
        const rawItems = Array.isArray(body.items)
          ? (body.items as Array<Record<string, unknown>>)
          : body.pluId || body.pluCode
            ? [{ pluId: body.pluId, pluCode: body.pluCode, quantity: body.quantity ?? 1 }]
            : [];
        if (rawItems.length === 0) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'IN_ROOM_ORDER_ITEMS_REQUIRED' }));
          return;
        }
        if (!pgDriver) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'PERSISTENCE_REQUIRED',
              message: 'In-room dining orders post to the folio ledger and require PostgreSQL persistence.',
            }),
          );
          return;
        }

        const tenantUuid = SUPERAPP_UUID_RE.test(tenantId.trim())
          ? tenantId.trim()
          : requireSuperAppTenantUuid(tenantId);
        const requestedWindow = Number(body.windowNumber ?? 1) === 2 ? 2 : 1;
        const allergyNotes =
          typeof body.notes === 'string' && body.notes.trim().length > 0
            ? body.notes.trim().slice(0, 240)
            : null;

        try {
          const orderTx = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const stayLookup = await resolveReservationForSuperAppTx(client, tenantUuid, reservationRef);
            if (!stayLookup) {
              throw new FolioResolutionError(404, 'RESERVATION_NOT_FOUND', `Reservation '${reservationRef}' not found.`);
            }
            if (stayLookup.reservationStatus !== 'CHECKED_IN') {
              throw new FolioResolutionError(
                422,
                'GUEST_NOT_CHECKED_IN',
                `In-room ordering requires CHECKED_IN stay (current status: ${stayLookup.reservationStatus}).`,
              );
            }
            const resFlagsRes = await client.query<{ no_post_flag: boolean | null }>(
              `SELECT COALESCE(no_post_flag, FALSE) AS no_post_flag
                 FROM public.reservation_master
                WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
                LIMIT 1`,
              [tenantUuid, stayLookup.reservationId],
            );
            if (resFlagsRes.rows[0]?.no_post_flag) {
              throw new FolioResolutionError(409, 'ROOM_NO_POST_ENABLED', 'Room No-Post lock prevents in-room folio charging.');
            }

            const businessDate = await resolveBusinessDateTx(client, tenantUuid);
            const resolvedWin = await resolveActiveFolioWindowByRoomOrReservation(client, tenantUuid, {
              reservationId: stayLookup.reservationId,
              departmentCode: 'FNB',
              trxCode: 'FNB_ROOM_SERVICE',
              defaultWindowNumber: requestedWindow,
            });

            const waiterRes = await client.query<{ user_id: string }>(
              `SELECT user_id::text FROM public.iam_staff_user
                WHERE tenant_id = $1::uuid AND is_active = true
                ORDER BY user_id ASC LIMIT 1`,
              [tenantUuid],
            );
            const waiterUserId = waiterRes.rows[0]?.user_id;
            if (!waiterUserId) {
              throw new FolioResolutionError(422, 'POS_OPERATOR_NOT_CONFIGURED', 'No active staff operator configured for POS dispatch.');
            }

            const stayRes = await client.query<{ stay_id: string }>(
              `SELECT stay_id::text FROM public.reservation_stay_occupant
                WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
                LIMIT 1`,
              [tenantUuid, stayLookup.reservationId],
            );
            const stayId = stayRes.rows[0]?.stay_id ?? null;

            const resolvedLines: Array<{
              pluId: string;
              pluCode: string;
              itemName: string;
              profitCenterId: string;
              kdsStationCode: string;
              quantity: number;
              unitPriceTry: string;
              lineTotalDec: Decimal;
              kdvRatePct: 1 | 10 | 20;
            }> = [];
            let orderTotalDec = new Decimal(0);

            for (const rawItem of rawItems) {
              const pluIdRaw = typeof rawItem.pluId === 'string' ? rawItem.pluId.trim() : '';
              const pluCodeRaw = typeof rawItem.pluCode === 'string' ? rawItem.pluCode.trim() : '';
              const qtyNum = Math.trunc(Number(rawItem.quantity ?? 1));
              if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
                throw new FolioResolutionError(400, 'INVALID_ORDER_QUANTITY', 'Item quantity must be a positive integer.');
              }
              const pluRes = await client.query<{
                plu_id: string;
                plu_code: string;
                item_name_tr: string;
                profit_center_id: string;
                kds_station_code: string;
                sale_price_try: string;
                remaining_86_portions: number | null;
                tax_type_code: string;
                is_alcoholic_beverage: boolean;
              }>(
                SUPERAPP_UUID_RE.test(pluIdRaw)
                  ? `SELECT plu_id::text, plu_code, item_name_tr, profit_center_id::text,
                            kds_station_code, sale_price_try::numeric(18,2)::text AS sale_price_try,
                            remaining_86_portions, tax_type_code, COALESCE(is_alcoholic_beverage, false) AS is_alcoholic_beverage
                       FROM public.pos_menu_plu_item
                      WHERE tenant_id = $1::uuid AND plu_id = $2::uuid
                      FOR UPDATE`
                  : `SELECT plu_id::text, plu_code, item_name_tr, profit_center_id::text,
                            kds_station_code, sale_price_try::numeric(18,2)::text AS sale_price_try,
                            remaining_86_portions, tax_type_code, COALESCE(is_alcoholic_beverage, false) AS is_alcoholic_beverage
                       FROM public.pos_menu_plu_item
                      WHERE tenant_id = $1::uuid AND UPPER(plu_code) = UPPER($2)
                      FOR UPDATE`,
                [tenantUuid, SUPERAPP_UUID_RE.test(pluIdRaw) ? pluIdRaw : pluCodeRaw],
              );
              const plu = pluRes.rows[0];
              if (!plu) {
                throw new FolioResolutionError(404, 'POS_PLU_NOT_FOUND', `Menu item ${pluIdRaw || pluCodeRaw} not found.`);
              }
              if (plu.remaining_86_portions !== null && plu.remaining_86_portions < qtyNum) {
                throw new FolioResolutionError(422, 'POS_ITEM_86D', `Menu item ${plu.item_name_tr} is out of stock (remaining: ${plu.remaining_86_portions}).`);
              }
              if (plu.remaining_86_portions !== null) {
                await client.query(
                  `UPDATE public.pos_menu_plu_item
                      SET remaining_86_portions = remaining_86_portions - $3
                    WHERE tenant_id = $1::uuid AND plu_id = $2::uuid`,
                  [tenantUuid, plu.plu_id, qtyNum],
                );
              }
              const kdvRatePct: 1 | 10 | 20 = plu.is_alcoholic_beverage
                ? 20
                : kdvPercentForPluTaxTypeCode(plu.tax_type_code);
              const unitDec = new Decimal(plu.sale_price_try);
              const lineDec = unitDec.mul(qtyNum).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
              orderTotalDec = orderTotalDec.plus(lineDec);
              resolvedLines.push({
                pluId: plu.plu_id,
                pluCode: plu.plu_code,
                itemName: plu.item_name_tr,
                profitCenterId: plu.profit_center_id,
                kdsStationCode: plu.kds_station_code,
                quantity: qtyNum,
                unitPriceTry: unitDec.toFixed(2),
                lineTotalDec: lineDec,
                kdvRatePct,
              });
            }

            const posCheckId = randomUUID();
            const checkCode = `IRD-${posCheckId.slice(0, 8).toUpperCase()}`;
            const profitCenterId = resolvedLines[0]!.profitCenterId;
            await client.query(
              `INSERT INTO public.pos_check_header (
                 pos_check_id, tenant_id, profit_center_id, seller_vkn_id,
                 waiter_user_id, stay_id, folio_window_id, business_date,
                 guest_cover_count, check_code, check_status, settlement_tender
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, $4::uuid,
                 $5::uuid, $6::uuid, $7::uuid, $8::date,
                 1, $9, 'POSTED_ROOM_CHARGE', 'ROOM_CHARGE'
               )`,
              [
                posCheckId,
                tenantUuid,
                profitCenterId,
                resolvedWin.sellerVknId,
                waiterUserId,
                stayId,
                resolvedWin.folioWindowId,
                businessDate,
                checkCode,
              ],
            );

            const ticketCodes: string[] = [];
            for (let idx = 0; idx < resolvedLines.length; idx++) {
              const line = resolvedLines[idx]!;
              const checkLineId = randomUUID();
              const lineNetStr = line.lineTotalDec.toFixed(2);
              await client.query(
                `INSERT INTO public.pos_check_line (
                   check_line_id, tenant_id, seller_vkn_id, pos_check_id,
                   plu_id, seat_no, course_no, quantity,
                   unit_price_try, net_payable_try, fire_status, allergy_notes
                 ) VALUES (
                   $1::uuid, $2::uuid, $3::uuid, $4::uuid,
                   $5::uuid, 1, 1, $6::numeric(10,3),
                   $7::numeric(18,2), $8::numeric(18,2), 'FIRED', $9
                 )`,
                [
                  checkLineId,
                  tenantUuid,
                  resolvedWin.sellerVknId,
                  posCheckId,
                  line.pluId,
                  line.quantity.toFixed(3),
                  line.unitPriceTry,
                  lineNetStr,
                  allergyNotes,
                ],
              );
              const tCode = `${checkCode}-${idx + 1}`;
              ticketCodes.push(tCode);
              await client.query(
                `INSERT INTO public.pos_kds_ticket_state (
                   check_line_id, tenant_id, seller_vkn_id, kds_station_code,
                   kds_status, fired_at, ticket_code, course_number, ticket_type, allergy_notes
                 ) VALUES (
                   $1::uuid, $2::uuid, $3::uuid, $4,
                   'FIRED', NOW(), $5, 1, 'ORDER', $6
                 )`,
                [
                  checkLineId,
                  tenantUuid,
                  resolvedWin.sellerVknId,
                  line.kdsStationCode,
                  tCode,
                  allergyNotes,
                ],
              );
            }

            // P0-11: Post multi-KDV-bucket (1%/10%/20%) folio charges ATOMICALLY inside the SAME PG transaction
            // so a locked/closed folio rolls back KDS firing and 86 inventory decrement (never cooks free food!).
            const kdvBucketLines = new Map<1 | 10 | 20, typeof resolvedLines>();
            for (const line of resolvedLines) {
              const bucket = kdvBucketLines.get(line.kdvRatePct) ?? [];
              bucket.push(line);
              kdvBucketLines.set(line.kdvRatePct, bucket);
            }

            const folioRepo = new CoreFolioAndNightAuditRepository(pgDriver);
            const postedEntries: Array<{
              entryId: string;
              kdvRatePct: 1 | 10 | 20;
              grossAmountTry: string;
              kdvAmountTry: string;
              netAmountTry: string;
              trxCode: string;
            }> = [];

            for (const rate of [1, 10, 20] as const) {
              const linesForRate = kdvBucketLines.get(rate);
              if (!linesForRate || linesForRate.length === 0) continue;
              const bucketGrossDec = linesForRate.reduce(
                (acc, l) => acc.plus(l.lineTotalDec),
                new Decimal(0),
              );
              if (!bucketGrossDec.gt(0)) continue;
              const bucketTrxCode =
                rate === 1
                  ? 'FNB_ROOM_SRV_01'
                  : rate === 20
                    ? 'FNB_ROOM_SRV_20'
                    : 'FNB_ROOM_SERVICE';
              const entry = await folioRepo.postFolioChargeWithClient(client, tenantUuid, {
                reservationId: stayLookup.reservationId,
                windowNumber: resolvedWin.windowNumber,
                trxCode: bucketTrxCode,
                grossAmountTry: bucketGrossDec.toFixed(2),
                applyAccommodationTax: false,
                explicitKdvRatePct: rate,
                description: `In-Room Dining (${checkCode}, KDV ${rate}%): ${linesForRate.map((l) => `${l.quantity}x ${l.itemName}`).join(', ')}`,
                referenceNo: checkCode,
              });
              postedEntries.push({
                entryId: entry.entry_id,
                kdvRatePct: rate,
                grossAmountTry: entry.gross_amount_try,
                kdvAmountTry: entry.kdv_amount_try,
                netAmountTry: entry.net_amount_try,
                trxCode: entry.trx_code,
              });
            }

            return {
              reservationId: stayLookup.reservationId,
              pnrCode: stayLookup.pnrCode,
              unitNumber: stayLookup.unitNumber ?? 'Suite',
              windowNumber: resolvedWin.windowNumber,
              folioWindowId: resolvedWin.folioWindowId,
              posCheckId,
              checkCode,
              ticketCodes,
              totalAmountTry: orderTotalDec.toFixed(2),
              folioEntryId: postedEntries[0]?.entryId ?? null,
              postedEntries,
              lines: resolvedLines.map((l) => ({
                pluId: l.pluId,
                pluCode: l.pluCode,
                itemName: l.itemName,
                quantity: l.quantity,
                unitPriceTry: l.unitPriceTry,
                lineTotalTry: l.lineTotalDec.toFixed(2),
                kdvRatePct: l.kdvRatePct,
                kdsStationCode: l.kdsStationCode,
              })),
            };
          });

          const folioRepoAfter = new CoreFolioAndNightAuditRepository(pgDriver);
          const updatedBalanceTry = await folioRepoAfter
            .getReservationBalanceTry(tenantId, orderTx.reservationId)
            .catch(() => orderTx.totalAmountTry);

          await emitCrossAppBridgeEvent(
            'SUPERAPP_IN_ROOM_ORDER',
            { ...orderTx, updatedFolioBalanceTry: updatedBalanceTry },
            tenantId,
          );

          res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: true,
              ...orderTx,
              updatedFolioBalanceTry: updatedBalanceTry,
            }),
          );
          return;
        } catch (err: unknown) {
          if (err instanceof FolioResolutionError) {
            const safe = toClientSafeError(err, err.code);
            res.writeHead(err.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: err.code, message: safe.message }));
            return;
          }
          const errMsg = err instanceof Error ? err.message : String(err);
          if (errMsg.includes('FOLIO_WINDOW_CLOSED') || errMsg.includes('ROOM_NOT_OCCUPIED_OR_NO_POST')) {
            res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: errMsg.includes('FOLIO_WINDOW_CLOSED') ? 'FOLIO_WINDOW_CLOSED' : 'ROOM_NOT_OCCUPIED_OR_NO_POST',
                message: 'Folio window is locked or closed; in-room order and KDS ticket were rolled back.',
              }),
            );
            return;
          }
          throw err;
        }
      }

      // 9. Server-Rendered HTML Workstations (GET /, /guest, /thermal-spa, /folio-checkout, /owner-portal, /rci-exchange, /rci, /general-assembly, /genel-kurul)
      if (
        req.method === 'GET' &&
        (pathname === '/' ||
          pathname === '/guest' ||
          pathname === '/thermal-spa' ||
          pathname === '/folio-checkout' ||
          pathname === '/owner-portal' ||
          pathname === '/rci-exchange' ||
          pathname === '/rci' ||
          pathname === '/general-assembly' ||
          pathname === '/genel-kurul')
      ) {
        if (!staffAuthValid && !guestTokenCheck.valid && !ownerTokenCheck.valid) {
          const isVercelUnified = process.env['VERCEL'] === '1';
          const guestLoginPath = isVercelUnified ? '/guest/login' : '/login';
          const defaultReturn = isVercelUnified ? '/guest' : '/';
          res.writeHead(302, {
            Location: `${guestLoginPath}?returnTo=${encodeURIComponent(req.url ?? defaultReturn)}`,
            'Cache-Control': 'no-store',
          });
          res.end();
          return;
        }
        if (!staffAuthValid && ownerTokenCheck.valid && ownerTokenCheck.mustChangePassword === true) {
          res.writeHead(302, {
            Location: '/change-password',
            'Cache-Control': 'no-store',
          });
          res.end();
          return;
        }
        const sessionRole: 'guest' | 'owner' | 'staff' = staffAuthValid
          ? 'staff'
          : ownerTokenCheck.valid
            ? 'owner'
            : 'guest';

        if (
          sessionRole === 'guest' &&
          (pathname === '/owner-portal' ||
            pathname === '/rci-exchange' ||
            pathname === '/rci' ||
            pathname === '/general-assembly' ||
            pathname === '/genel-kurul')
        ) {
          res.writeHead(302, {
            Location: '/guest',
            'Cache-Control': 'no-store',
          });
          res.end();
          return;
        }

        const rawTabParam = parsedUrl.searchParams.get('tab')?.toUpperCase();
        const activeTabOverride =
          rawTabParam === 'DIGITAL_KEY' ||
          rawTabParam === 'THERMAL_SPA' ||
          rawTabParam === 'FOLIO_CHECKOUT' ||
          (rawTabParam === 'OWNER_PORTAL' && sessionRole !== 'guest') ||
          rawTabParam === 'ALL'
            ? rawTabParam
            : undefined;

        // Wave-6 Sprint 05: Strictly isolate & clone scopedStore per request for ALL roles (staff, guest, owner)
        // Staff SSR hydrates from PG instead of inheriting mutated global guest bathBookings or folioItems.
        const scopedStore: LiveGuestOwnerSuperAppStore =
          sessionRole === 'staff'
            ? {
                ...store,
                folioBalanceTry: '0.00',
                folioItems: [],
                bathBookings: [],
                mobileCheckIns: [],
                ownerTapuDeeds: store.ownerTapuDeeds.map((d) => ({ ...d })),
                aidatMahsupStatements: [...store.aidatMahsupStatements],
                assemblyBallots: [...store.assemblyBallots],
                ...(store.outboxEvents ? { outboxEvents: [...store.outboxEvents] } : {}),
              }
            : sessionRole === 'guest'
              ? {
                  ...store,
                  folioBalanceTry: '0.00',
                  folioItems: [],
                  bathBookings: [],
                  mobileCheckIns: [],
                  ownerTapuDeeds: [],
                  aidatMahsupStatements: [],
                  assemblyBallots: [],
                }
              : {
                  ...store,
                  folioBalanceTry: '0.00',
                  folioItems: [],
                  bathBookings: [],
                  mobileCheckIns: [],
                  ownerTapuDeeds: store.ownerTapuDeeds
                    .filter((d) => Boolean(ownerTokenCheck.subjectId) && d.ownerId === ownerTokenCheck.subjectId)
                    .map((d) => ({ ...d })),
                  aidatMahsupStatements: store.aidatMahsupStatements.filter(
                    (s) => Boolean(ownerTokenCheck.subjectId) && s.ownerId === ownerTokenCheck.subjectId,
                  ),
                  assemblyBallots: store.assemblyBallots.filter(
                    (b) => Boolean(ownerTokenCheck.subjectId) && b.voterOwnerId === ownerTokenCheck.subjectId,
                  ),
                };

        let authenticatedSubjectId: string | undefined;
        let authenticatedDisplayName: string | undefined;
        // Wave-4 Sprint 01 (W4-1.1): Never inherit shared store's livePgSuperAppSnapshot for guest/owner tokens or financials;
        // load strictly subject-scoped snapshot per authenticated guest or owner onto scopedStore only!
        const sharedCatalogSnap = (store as unknown as Record<string, unknown>)['livePgSuperAppSnapshot'] as
          | {
              spaSlots?: readonly unknown[];
              agendaItems?: readonly unknown[];
            }
          | undefined;
        (scopedStore as unknown as Record<string, unknown>)['livePgSuperAppSnapshot'] = {
          spaSlots: sharedCatalogSnap?.spaSlots ?? [],
          agendaItems: sharedCatalogSnap?.agendaItems ?? [],
          deedContracts: [],
          aidatAccruals: [],
          rentalPayouts: [],
        };

        if (sessionRole === 'guest' && guestTokenCheck.subjectId) {
          authenticatedSubjectId = guestTokenCheck.subjectId;
          if (pgDriver) {
            try {
              const livePg = await loadGuestLiveFolioFromPg(pgDriver, tenantId, guestTokenCheck.subjectId);
              if (livePg.reservation) {
                authenticatedDisplayName = `${livePg.reservation.firstName} ${livePg.reservation.lastName}`.trim();
                scopedStore.folioBalanceTry = livePg.folioBalanceTry;
                scopedStore.folioItems = [...livePg.folioItems];
                const activeKey = livePg.activeKeys.find((k) => k.doorStatus === 'ACTIVE');
                const anyKey = livePg.activeKeys[0];
                const derivedStatus: LiveMobileCheckInRecord['status'] =
                  livePg.reservation.reservationStatus === 'CHECKED_OUT'
                    ? 'CHECKED_OUT_EXPRESS'
                    : activeKey
                      ? 'CHECKED_IN_BLE_ISSUED'
                      : anyKey?.doorStatus === 'REVOKED'
                        ? 'KEY_REVOKED'
                        : 'PRE_CHECKED_IN_AWAITING_ROOM';
                const ssrKeyToken = activeKey
                  ? await pgDriver
                      .withTenantTransaction(requireSuperAppTenantUuid(tenantId), async (client) => {
                        const kRes = await client.query<{ key_token_hmac: string | null }>(
                          `SELECT key_token_hmac FROM public.credential_media_pass
                            WHERE tenant_id = $1::uuid AND credential_id = $2::uuid LIMIT 1`,
                          [requireSuperAppTenantUuid(tenantId), activeKey.credentialId],
                        );
                        return kRes.rows[0]?.key_token_hmac ?? activeKey.mifareUidHex;
                      })
                      .catch(() => activeKey.mifareUidHex)
                  : null;
                scopedStore.mobileCheckIns = [
                  {
                    reservationId: livePg.reservation.pnrCode,
                    guestName: authenticatedDisplayName,
                    unitNumber: livePg.reservation.unitNumber ?? 'Unassigned',
                    bleKeyTokenId: ssrKeyToken,
                    status: derivedStatus,
                  },
                ];
                const guestPgSnap = await new CorePmsOperationsRepository(pgDriver)
                  .getGuestSuperAppLiveSnapshot(tenantId, {
                    reservationId: livePg.reservation.reservationId,
                    guestProfileId: livePg.reservation.primaryProfileId,
                  })
                  .catch(() => null);
                if (guestPgSnap) {
                  (scopedStore as unknown as Record<string, unknown>)['livePgSuperAppSnapshot'] = guestPgSnap;
                }
              }
            } catch {
              // Fall back to in-memory store check-in match
            }
          }
          if (!authenticatedDisplayName) {
            const ciMatch = store.mobileCheckIns.find((c) => c.reservationId === guestTokenCheck.subjectId);
            if (ciMatch) authenticatedDisplayName = ciMatch.guestName;
          }
        } else if (sessionRole === 'owner' && ownerTokenCheck.subjectId) {
          authenticatedSubjectId = ownerTokenCheck.subjectId;
          if (pgDriver) {
            try {
              const hydrateOwnerTenantUuid = requireSuperAppTenantUuid(tenantId);
              let resolvedOwnerProfileId: string | null = SUPERAPP_UUID_RE.test(ownerTokenCheck.subjectId)
                ? ownerTokenCheck.subjectId
                : null;
              const oRow = await pgDriver.withTenantTransaction(hydrateOwnerTenantUuid, async (tx) => {
                const oRes = await tx.query<{ full_name: string; profile_id: string | null }>(
                  `SELECT full_name, profile_id::text
                     FROM panoptesh_iam.owner_credential
                    WHERE owner_id = $1 AND tenant_id = $2::uuid
                    LIMIT 1`,
                  [ownerTokenCheck.subjectId, hydrateOwnerTenantUuid],
                );
                return oRes.rows[0];
              });
              if (oRow?.full_name) authenticatedDisplayName = oRow.full_name;
              if (oRow?.profile_id) resolvedOwnerProfileId = oRow.profile_id;

              // Wave-5 Sprint 01 (W5-1.2): Fallback when owner_credential.profile_id IS NULL
              if (!resolvedOwnerProfileId) {
                const ownerTenantUuid = requireSuperAppTenantUuid(tenantId);
                const fallbackContracts = await pgDriver
                  .withTenantTransaction(ownerTenantUuid, async (client) =>
                    resolveAuthenticatedOwnerContractsTx(
                      client,
                      ownerTenantUuid,
                      tenantId,
                      ownerTokenCheck.subjectId!,
                    ),
                  )
                  .catch(() => []);
                if (fallbackContracts.length > 0) {
                  resolvedOwnerProfileId = fallbackContracts[0]!.buyerProfileId;
                }
              }

              if (resolvedOwnerProfileId) {
                const ownerPgSnap = await new CorePmsOperationsRepository(pgDriver)
                  .getGuestSuperAppLiveSnapshot(tenantId, { ownerProfileId: resolvedOwnerProfileId })
                  .catch(() => null);
                if (ownerPgSnap) {
                  (scopedStore as unknown as Record<string, unknown>)['livePgSuperAppSnapshot'] = ownerPgSnap;
                  // Hydrate scopedStore.ownerTapuDeeds from the owner's real timeshare_deed_contract rows
                  const hydratedDeeds: LiveOwnerTapuDeedRecord[] = ownerPgSnap.deedContracts.map((d) => ({
                    deedId: d.contract_no || d.ts_contract_id,
                    ownerId: ownerTokenCheck.subjectId!,
                    unitNumber: d.unit_number || d.unit_id || 'VILLA',
                    annualPeriodNumber: d.annual_period_no,
                    periodDurationDays: d.period_nights,
                    unitShare: `${d.tapu_unit_share_num}/${d.tapu_unit_share_den}`,
                    arsaPayi: `${d.tapu_unit_share_num}/${d.tapu_unit_share_den}`,
                    rciSpacebankStatus: 'OWNED_ACTIVE',
                    ...(d.signed_at ? { registeredAtIso: d.signed_at } : {}),
                  }));
                  const existingDeedIds = new Set(scopedStore.ownerTapuDeeds.map((d) => d.deedId));
                  scopedStore.ownerTapuDeeds = [
                    ...scopedStore.ownerTapuDeeds,
                    ...hydratedDeeds.filter((d) => !existingDeedIds.has(d.deedId)),
                  ];
                }
              }
            } catch {
              // Ignore lookup error
            }
          }
        } else if (sessionRole === 'staff' && pgDriver) {
          // Staff SSR hydrates operational thermal bath bookings directly from PG (never leaking mutated guest globals)
          try {
            const staffTenantUuid = requireSuperAppTenantUuid(tenantId);
            const pgStaffData = await pgDriver.withTenantTransaction(staffTenantUuid, async (client) => {
              const spaRows = await client.query<{
                spa_booking_id: string;
                reservation_id: string | null;
                cabin_code: string;
                guest_name: string;
                appointment_date: string;
                slot_start: string;
                slot_end: string;
                turnaround_end: string;
                price_try: string;
              }>(
                `SELECT b.spa_booking_id::text, b.reservation_id::text,
                        COALESCE(c.cabin_code, b.cabin_id::text) AS cabin_code,
                        TRIM(COALESCE(gp.first_name, '') || ' ' || COALESCE(gp.last_name, '')) AS guest_name,
                        b.appointment_date::text,
                        TO_CHAR(b.appointment_start_ts AT TIME ZONE 'Europe/Istanbul', 'HH24:MI') AS slot_start,
                        TO_CHAR(b.appointment_end_ts AT TIME ZONE 'Europe/Istanbul', 'HH24:MI') AS slot_end,
                        TO_CHAR(b.effective_block_end_ts AT TIME ZONE 'Europe/Istanbul', 'HH24:MI') AS turnaround_end,
                        COALESCE(svc.sale_price_try, 0.00)::numeric(18,2)::text AS price_try
                   FROM public.spa_appointment_booking b
                   LEFT JOIN public.spa_cabin_resource c ON c.cabin_id = b.cabin_id AND c.tenant_id = b.tenant_id
                   LEFT JOIN public.golden_profile gp ON gp.profile_id = b.guest_profile_id AND gp.tenant_id = b.tenant_id
                   LEFT JOIN public.spa_service_menu_item svc ON svc.service_id = b.service_id AND svc.tenant_id = b.tenant_id
                  WHERE b.tenant_id = $1::uuid AND b.booking_status NOT IN ('CANCELLED', 'VOIDED')
                  ORDER BY b.appointment_start_ts DESC
                  LIMIT 25`,
                [staffTenantUuid],
              );
              return spaRows.rows;
            });
            scopedStore.bathBookings = pgStaffData.map((r) => ({
              bookingId: r.spa_booking_id,
              reservationId: r.reservation_id ?? '',
              bathSuiteId: r.cabin_code,
              suiteName: r.cabin_code,
              slotWindow: `${r.slot_start} - ${r.slot_end}`,
              guestName: r.guest_name || 'Guest',
              roomNumber: 'Resort Suite',
              priceTry: r.price_try,
              guestsCount: 2,
              turnaroundMinutes: 25,
              turnaroundWindow: `${r.slot_end} - ${r.turnaround_end}`,
              hydroSanitizationRequired: true,
              turnaroundStatus: 'HYDRO_SANITIZATION_25M_TURNAROUND',
              geothermalHeaderValidated: true,
              folioWindow: 2,
              bookedAtIso: `${r.appointment_date}T${r.slot_start}:00Z`,
            }));
          } catch {
            // Keep clean empty array if PG unavailable
          }
        }

        const selectedContractId = parsedUrl.searchParams.get('contractId')?.trim() || undefined;
        let inRoomMenuItems: Array<{
          pluId: string;
          pluCode: string;
          itemName: string;
          salePriceTry: string;
          kdsStationCode: string;
          remaining86Portions: number | null;
        }> = [];
        if (pgDriver) {
          try {
            const menuTenantUuid = requireSuperAppTenantUuid(tenantId);
            inRoomMenuItems = await pgDriver.withTenantTransaction(menuTenantUuid, async (client) => {
              const r = await client.query<{
                plu_id: string;
                plu_code: string;
                item_name_tr: string;
                sale_price_try: string;
                kds_station_code: string;
                remaining_86_portions: number | null;
              }>(
                `SELECT plu_id::text, plu_code, item_name_tr,
                        sale_price_try::numeric(18,2)::text AS sale_price_try,
                        kds_station_code, remaining_86_portions
                   FROM public.pos_menu_plu_item
                  WHERE tenant_id = $1::uuid
                    AND (remaining_86_portions IS NULL OR remaining_86_portions > 0)
                  ORDER BY plu_code ASC
                  LIMIT 50`,
                [menuTenantUuid],
              );
              return r.rows.map((row) => ({
                pluId: row.plu_id,
                pluCode: row.plu_code,
                itemName: row.item_name_tr,
                salePriceTry: row.sale_price_try,
                kdsStationCode: row.kds_station_code,
                remaining86Portions: row.remaining_86_portions,
              }));
            });
          } catch {
            // Empty menu when unconfigured
          }
        }

        const html = renderGuestSuperAppDocumentHtml({
          activePath: req.url ?? pathname,
          activeTabOverride,
          sessionRole,
          authenticatedSubjectId,
          authenticatedDisplayName,
          selectedContractId,
          inRoomMenuItems,
          tenantId,
          store: scopedStore,
        });
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store, private',
        });
        res.end(html);
        return;
      }

      // 10. Fallback 404
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(safeJsonStringify({ ok: false, error: `Route not found: ${pathname}` }));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      const pgCode = String((err as { code?: unknown })?.code ?? '');
      if (isPgConnectivityError(err)) {
        if (!res.headersSent) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        }
        res.end(
          safeJsonStringify({
            ok: false,
            error: 'POSTGRES_PERSISTENCE_UNAVAILABLE',
            message,
          }),
        );
        return;
      }
      if (pgCode === '23P01' || message.includes('spa_appointment_cabin_excl')) {
        if (!res.headersSent) {
          res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
        }
        res.end(
          safeJsonStringify({
            ok: false,
            error: 'SLOT_ALREADY_BOOKED_GIST_EXCLUSION',
            message,
          }),
        );
        return;
      }
      if (err instanceof KbsIncompleteIdentityError) {
        const safe = toClientSafeError(err, err.code);
        if (!res.headersSent) {
          res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
        }
        res.end(
          safeJsonStringify({
            ok: false,
            error: err.code,
            message: safe.message,
            issues: err.issues,
          }),
        );
        return;
      }
      const ctxStatus = resolveTenantContextErrorHttpStatus(err);
      if (ctxStatus !== null) {
        const safe = toClientSafeError(err, 'TENANT_CONTEXT_ERROR');
        if (!res.headersSent) {
          res.writeHead(ctxStatus, { 'Content-Type': 'application/json; charset=utf-8' });
        }
        res.end(
          safeJsonStringify({
            ok: false,
            error: safe.code,
            message: safe.message,
          }),
        );
        return;
      }
      const safe = toClientSafeError(err, 'SUPERAPP_INTERNAL_ERROR');
      if (safe.internal) console.error('[guest-owner-superapp]', err);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      }
      res.end(
        safeJsonStringify({
          ok: false,
          error: safe.code,
          message: safe.message,
        }),
      );
    }
  });

  return server;
}
