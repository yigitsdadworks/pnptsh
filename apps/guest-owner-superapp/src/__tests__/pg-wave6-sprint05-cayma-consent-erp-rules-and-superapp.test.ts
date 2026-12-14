/**
 * Wave-6 Sprint 05 — Live PostgreSQL 17.11 + Real HTTP Integration Test
 *
 * Strictly verifies every Wave-6 Sprint 05 remediation deliverable without mocks or shortcuts:
 * 1. W6-5.1: TKHK 6502 Art. 50 14-day Timeshare Cayma against server NOW():
 *    - Expired contract (signed 20 days ago) rejects penalty-free rescission with
 *      422 CAYMA_STATUTORY_WINDOW_EXPIRED even if client backdates noticeDate.
 *    - Expired contract succeeds ONLY via CONTRACTUAL_PENALTY + supervisorApproved=true
 *      with active PG supervisorUserId, setting penaltyFree=false, voiding Senets (CANCELLED_CAYMA),
 *      clawing back commissions, persisting balanced GL + immutable ts_refund_payable.
 *    - Within-14d contract (signed 5 days ago) succeeds even if client spoofs expired noticeDate.
 *    - Edge RPC processContractCaymaNotice propagates real penaltyFree & refundPayableId.
 * 2. W6-5.2: Explicit KVKK / Medical Consent, Citizenship Validation & PG PII Encryption:
 *    - spa_health_intake_form defaults strictly to thermal_clearance_status='PENDING_REVIEW'
 *      and kvkk_signed=false; missing kvkkSigned fails 422 KVKK_CONSENT_REQUIRED.
 *    - Clinical notes + TCKN + passport are encrypted with AES-256-GCM DEK in PG.
 *    - SuperApp /mobile-checkin rejects missing KVKK consent (422 KVKK_CONSENT_REQUIRED) and
 *      missing/invalid citizenship (422 CITIZENSHIP_REQUIRED, zero 'DE' fallback).
 *    - OtaChannelManagerRepository rejects missing citizenship with 422 CITIZENSHIP_REQUIRED.
 *    - getDefaultSubjectEncryptionKeyRepository() resolves to PostgresSubjectEncryptionKeyVault;
 *      shredSubjectEncryptionKeyAndProfile nulls encrypted_dek, tckn_encrypted, passport_encrypted,
 *      and clinical_notes_encrypted while keeping folio_ledger_entry & e_document_invoice intact.
 * 3. W6-5.3: Secondary ERP /api/screen-action Rule Routing & Direct /api/pms/* PG Execution:
 *    - TS-11 rejects contracts inside cooling-off / non-manager actors; succeeds via
 *      executeWebTapuResaleTransfer when all 4 statutory gates pass.
 *    - TS-12 ignores client kmk31_cap / cappedEffectiveVotes, enforces PG 1/3 Arsa Payi cap,
 *      blocks >5% proxy cap (409 KMK_ART_31_PROXY_CAP_EXCEEDED), and sets 0.0000 for board Ibra.
 *    - SPA-01 enforces 25m thermal buffer (409) & medical clearance (422); Direct DynamicCRUD
 *      SPA_BOOKING shortcut rejects with 422 SPA_BOOKING_CANONICAL_REQUIRED.
 *    - EXEC-03 reject persists in PG maker_checker_approval_request & blocks self-review (403).
 *    - Remaining /api/pms/* routes (look-to-book-quote, group-rooming-import, night-audit-action,
 *      folio-split-transfer, guest-profile-update) execute against PG directly.
 * 4. W6-5.4: SuperApp Store Isolation, Multi-Deed Filter, In-Room Ordering, HMAC Expiring Mobile Key,
 *    and PostgreSQL-Backed PCI Vault with KMS Key Rotation & Hosted Tokenization.
 */
import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CanonicalFnbSpaRepository,
  CoreFolioAndNightAuditRepository,
  DynamicDomainTableRepository,
  EnvKvkkKmsProvider,
  OtaChannelManagerRepository,
  PostgresPoolSqlDriver,
  PostgresSubjectEncryptionKeyRepository,
  TimeshareConflictError,
  TimeshareHoaRepository,
  toDeterministicUuid,
} from '@panoptesh/db';
import { seedSisterAppBaselineFixtureTx } from '@panoptesh/db/testing';
import {
  PostgresSubjectEncryptionKeyVault,
  getDefaultSubjectEncryptionKeyRepository,
} from '@panoptesh/domain';
import { getHospitalityInteractiveClientScript } from '@panoptesh/ui';
import {
  startPciTokenizationVaultDaemon,
  type PciTokenizationVaultDaemonHandle,
} from '../../../pci-tokenization-vault/src/index.js';
import {
  createGuestOwnerSuperAppServer,
  mintGuestOrOwnerSubjectToken,
} from '../guest-superapp-server.js';
import { createPanopteshPortalServer } from '../../../web-enterprise/src/portal-server.js';
import { DOMAIN_ROUTER_HANDLERS } from '../../../edge-api-server/src/routers/domain-router-handlers.js';
import { mintSignedTestStaffSession } from '../../../../packages/kernel/src/testing/test-auth-helpers.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';
process.env['DATABASE_URL'] = DB_URL;

const SESSION_SECRET = 'wave6-sprint05-test-hmac-secret-32chars!';
process.env['PANOPTESH_SESSION_HMAC_SECRET'] = SESSION_SECRET;
process.env['PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT'] = 'true';

const KEK_V1_HEX = 'a1'.repeat(32);
const KEK_V2_HEX = 'b2'.repeat(32);
process.env['PANOPTESH_KVKK_MASTER_KEK_HEX'] = KEK_V1_HEX;
process.env['PANOPTES_PCI_VAULT_KEK'] = KEK_V1_HEX;

const PCI_SERVICE_TOKEN = 'w6-sprint05-pci-service-token';
process.env['PANOPTESH_PCI_SERVICE_TOKEN'] = PCI_SERVICE_TOKEN;

function mintSubjectToken(kind: 'guest' | 'owner', subjectId: string): string {
  return mintGuestOrOwnerSubjectToken(kind, subjectId, SESSION_SECRET);
}

async function httpRequest(
  baseUrl: string,
  path: string,
  options?: { method?: string; headers?: Record<string, string>; body?: unknown },
): Promise<{
  status: number;
  headers: Headers;
  text: string;
  json: Record<string, unknown> | null;
}> {
  const res = await fetch(`${baseUrl}${path}`, {
    method: options?.method ?? 'GET',
    headers: {
      ...(options?.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(options?.headers ?? {}),
    },
    ...(options?.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const text = await res.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, text, json };
}

describe('Wave-6 Sprint 05 — Cayma 14d, Explicit KVKK/Medical Consent, PII Encryption, ERP Rule Routing & SuperApp PG Hardening (Live PG 17.11)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 12 });
  const tsRepo = new TimeshareHoaRepository(driver);
  const spaRepo = new CanonicalFnbSpaRepository(driver);
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const otaRepo = new OtaChannelManagerRepository(driver);
  const dynRepo = new DynamicDomainTableRepository(driver);
  const kvkkKeyRepo = new PostgresSubjectEncryptionKeyRepository({
    driver,
    kmsProvider: new EnvKvkkKmsProvider(),
  });

  const tenantSlug = `w6s05_${crypto.randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantSlug);
  const suf = tenantUuid.slice(0, 8).toUpperCase();
  const businessDate = new Date().toISOString().slice(0, 10);
  const futureCheckInDate = new Date(Date.now() + 10 * 86400_000).toISOString().slice(0, 10);
  const futureCheckOutDate = new Date(Date.now() + 12 * 86400_000).toISOString().slice(0, 10);

  // Actors
  const gmUserId = crypto.randomUUID();
  const receptionistUserId = crypto.randomUUID();
  const gmUsername = `gm.w6s05.${suf.toLowerCase()}`;
  const receptionistUsername = `fo.w6s05.${suf.toLowerCase()}`;
  let staffGmCookie = '';
  let staffFoCookie = '';

  // Timeshare Cayma & Tapu fixtures
  const buyerProfileId = crypto.randomUUID();
  const sellerProfileId = crypto.randomUUID();
  const boardMemberProfileId = crypto.randomUUID();
  const unitExpiredId = crypto.randomUUID();
  const unitValidId = crypto.randomUUID();
  const unitEdgeCaymaId = crypto.randomUUID();
  const unitResaleId = crypto.randomUUID();
  const unitCoolingResaleId = crypto.randomUUID();
  const expiredContractId = crypto.randomUUID();
  const validContractId = crypto.randomUUID();
  const edgeContractId = crypto.randomUUID();
  const resaleClearedContractId = crypto.randomUUID();
  const resaleCoolingContractId = crypto.randomUUID();

  // Multi-deed owner fixtures (2 deeds)
  const multiOwnerProfileId = crypto.randomUUID();
  const multiUnit1Id = crypto.randomUUID();
  const multiUnit2Id = crypto.randomUUID();
  const multiDeed1Id = crypto.randomUUID();
  const multiDeed2Id = crypto.randomUUID();
  const multiDeed1No = `TS-MD1-${suf}`;
  const multiDeed2No = `TS-MD2-${suf}`;
  const multiAidat1Id = crypto.randomUUID();
  const multiAidat2Id = crypto.randomUUID();

  // Guest SuperApp + Consent/PII + Spa + In-Room Dining + Direct PMS fixtures
  const guestProfileId = crypto.randomUUID();
  const guestUnitId = crypto.randomUUID();
  const guestUnitNumber = `S${suf.slice(0, 4)}`;
  const guestResId = crypto.randomUUID();
  const guestPnr = `WG6${suf}`;
  const spaGuestClearedId = crypto.randomUUID();
  const spaGuestUncleanedId = crypto.randomUUID();
  const spaCabinId = crypto.randomUUID();
  const spaServiceId = crypto.randomUUID();
  const inRoomPluId = crypto.randomUUID();
  const inRoomPluCode = `IRD-STEAK-${suf}`;

  // Direct PMS fixtures
  const noShowResId = crypto.randomUUID();
  const splitResId = crypto.randomUUID();
  const splitTargetUnitId = crypto.randomUUID();
  const roomingUnit1Id = crypto.randomUUID();
  const directRatePlanCode = `BARW6_${suf}`;
  const directCategoryCode = `STDW6_${suf}`;
  const otaChannelId = crypto.randomUUID();

  // Maker-checker fixtures
  const approvalSelfId = crypto.randomUUID();
  const approvalPeerId = crypto.randomUUID();

  let vposServer: http.Server;
  let vposPort = 0;
  let pciVault: PciTokenizationVaultDaemonHandle | null = null;
  let superAppServer: http.Server;
  let superAppUrl = '';
  let portalServer: http.Server;
  let portalUrl = '';

  const prevAllowedOrigins = process.env['PANOPTES_ALLOWED_PCI_ORIGINS'];
  const prevPublicVaultUrl = process.env['PANOPTES_PCI_VAULT_PUBLIC_URL'];
  const prevPciKeyVer = process.env['PANOPTES_PCI_KMS_KEY_VERSION'];
  const prevPciKekRing = process.env['PANOPTES_PCI_KEK_RING_JSON'];

  beforeAll(async () => {
    vposServer = http.createServer((req, res) => {
      req.on('data', () => {});
      req.on('end', () => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            approved: true,
            authCode: `AUTH-W6-${Date.now().toString(36).toUpperCase().slice(-6)}`,
            rrn: `RRN${Date.now().toString().slice(-9)}`,
          }),
        );
      });
    });
    await new Promise<void>((resolve) => vposServer.listen(0, '127.0.0.1', resolve));
    vposPort = (vposServer.address() as AddressInfo).port;

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantSlug, businessDate);

      await client.query(
        `UPDATE public.resort_tenant_campus
            SET current_business_date = $2::date,
                timezone = 'Europe/Istanbul'
          WHERE tenant_id = $1::uuid`,
        [tenantUuid, businessDate],
      );
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2020-01-01'),
                ($1::uuid, 'KONAKLAMA_VERGISI', 1.0000, '2020-01-01')`,
        [tenantUuid],
      );

      // 1. Staff users: General Manager (tier 40) + Front Office Receptionist (tier 10)
      await client.query(
        `INSERT INTO public.iam_staff_user (
           user_id, tenant_id, username, full_name, role_code, privilege_tier,
           department_no, is_active
         ) VALUES
           ($1::uuid, $2::uuid, $3, 'W6S05 GM Supervisor', 'GENERAL_MANAGER', 40, 1, true),
           ($4::uuid, $2::uuid, $5, 'W6S05 Receptionist', 'D05_RECEPTIONIST_FRONT_DESK_AGENT', 10, 5, true)`,
        [gmUserId, tenantUuid, gmUsername, receptionistUserId, receptionistUsername],
      );

      // 2. Physical units
      for (const [uid, num] of [
        [unitExpiredId, `TE1${suf.slice(0, 3)}`],
        [unitValidId, `TV1${suf.slice(0, 3)}`],
        [unitEdgeCaymaId, `TC1${suf.slice(0, 3)}`],
        [unitResaleId, `TR1${suf.slice(0, 3)}`],
        [unitCoolingResaleId, `TL1${suf.slice(0, 3)}`],
        [multiUnit1Id, `M1${suf.slice(0, 4)}`],
        [multiUnit2Id, `M2${suf.slice(0, 4)}`],
        [guestUnitId, guestUnitNumber],
        [splitTargetUnitId, `P1${suf.slice(0, 4)}`],
        [roomingUnit1Id, `R1${suf.slice(0, 4)}`],
      ] as const) {
        await client.query(
          `INSERT INTO public.physical_unit (
             unit_id, tenant_id, block_id, category_id, unit_number,
             floor_number, hk_section_code, fo_occupancy_status, hk_condition_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5,
             2, 'SEC-W6', 'VACANT', 'INSPECTED'
           )`,
          [uid, tenantUuid, baseline.blockUuid, baseline.categoryUuid, num],
        );
      }

      // 3. Golden profiles
      for (const [pid, first, last, country] of [
        [buyerProfileId, 'Ahmet', 'CaymaBuyer', 'TR'],
        [sellerProfileId, 'Mehmet', 'ResaleSeller', 'TR'],
        [boardMemberProfileId, 'Kemal', 'BoardChair', 'TR'],
        [multiOwnerProfileId, 'Deniz', 'MultiOwner', 'TR'],
        [guestProfileId, 'Leyla', 'SuperAppGuest', 'TR'],
        [spaGuestClearedId, 'Canan', 'SpaCleared', 'TR'],
        [spaGuestUncleanedId, 'Burak', 'SpaPending', 'TR'],
      ] as const) {
        await client.query(
          `INSERT INTO public.golden_profile (
             profile_id, tenant_id, first_name, last_name, citizenship_country,
             mobile_phone_e164, email_address
           ) VALUES (
             $1::uuid, $2::uuid, $3, $4, $5, '+905551234567', $6
           )`,
          [pid, tenantUuid, first, last, country, `${first.toLowerCase()}.${suf.toLowerCase()}@example.com`],
        );
      }

      // 4. Timeshare deed contracts
      const contractsToInsert: ReadonlyArray<{
        id: string;
        no: string;
        unitId: string;
        periodNo: number;
        ownerId: string;
        price: number;
        daysAgo: number;
        status: string;
      }> = [
        { id: expiredContractId, no: `TS-EXP-${suf}`, unitId: unitExpiredId, periodNo: 1, ownerId: buyerProfileId, price: 450000, daysAgo: 20, status: 'ACTIVE_DEEDED' },
        { id: validContractId, no: `TS-VAL-${suf}`, unitId: unitValidId, periodNo: 2, ownerId: buyerProfileId, price: 360000, daysAgo: 5, status: 'COOLING_OFF_LOCKED' },
        { id: edgeContractId, no: `TS-EDG-${suf}`, unitId: unitEdgeCaymaId, periodNo: 3, ownerId: buyerProfileId, price: 390000, daysAgo: 4, status: 'COOLING_OFF_LOCKED' },
        { id: resaleClearedContractId, no: `TS-RSL-${suf}`, unitId: unitResaleId, periodNo: 4, ownerId: sellerProfileId, price: 520000, daysAgo: 30, status: 'ACTIVE_DEEDED' },
        { id: resaleCoolingContractId, no: `TS-CLK-${suf}`, unitId: unitCoolingResaleId, periodNo: 5, ownerId: sellerProfileId, price: 510000, daysAgo: 3, status: 'COOLING_OFF_LOCKED' },
        { id: multiDeed1Id, no: multiDeed1No, unitId: multiUnit1Id, periodNo: 10, ownerId: multiOwnerProfileId, price: 600000, daysAgo: 45, status: 'VERIFIED_OFFICIAL' },
        { id: multiDeed2Id, no: multiDeed2No, unitId: multiUnit2Id, periodNo: 18, ownerId: multiOwnerProfileId, price: 700000, daysAgo: 40, status: 'VERIFIED_OFFICIAL' },
      ];
      for (const c of contractsToInsert) {
        await client.query(
          `INSERT INTO public.timeshare_deed_contract (
             ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
             annual_period_no, period_nights, tapu_unit_share_num, tapu_unit_share_den,
             period_co_owner_num, period_co_owner_den, buyer_profile_id, total_contract_price,
             signed_at, handwritten_ack_verified, cooling_off_ends_at, contract_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum, $5::uuid,
             $6, 15, 1, 24, 1, 1, $7::uuid, $8::numeric(18,2),
             NOW() - ($9::int * INTERVAL '1 day'), true, NOW() - (($9::int - 14) * INTERVAL '1 day'), $10
           )`,
          [
            c.id,
            tenantUuid,
            baseline.vknUuid,
            c.no,
            c.unitId,
            c.periodNo,
            c.ownerId,
            c.price.toFixed(2),
            c.daysAgo,
            c.status,
          ],
        );
      }

      // Senets + commissions for expired, valid, and edge contracts
      for (const cid of [expiredContractId, validContractId, edgeContractId] as const) {
        for (const seq of [1, 2] as const) {
          await client.query(
            `INSERT INTO public.promissory_senet_note (
               tenant_id, seller_vkn_id, ts_contract_id, installment_seq_no, total_installments, due_date, amount_try, custody_status
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4, 2, CURRENT_DATE + 30, 50000.00, 'IN_VAULT'
             )`,
            [tenantUuid, baseline.vknUuid, cid, seq],
          );
        }
        await client.query(
          `INSERT INTO public.ts_qa_and_commission_ledger (
             tenant_id, ts_contract_id, qa_officer_user_id, qa_10pt_script_passed,
             recipient_user_id, recipient_role, commission_amount_try, commission_state
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, true, $3::uuid, 'SALES_REP', 15000.00, 'LOCKED_IN_COOLING_OFF'
           )`,
          [tenantUuid, cid, gmUserId],
        );
      }

      // Multi-deed Aidat accruals & distinct RCI usage elections
      await client.query(
        `INSERT INTO public.hoa_aidat_installment_accrual (
           aidat_id, tenant_id, seller_vkn_id, budget_project_id, ts_contract_id, due_date,
           principal_amount_try, paid_principal_try, simple_delay_comp_try, billing_year_month, accrual_status
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::date, 11111.00, 0.00, 0.00, '2026-06', 'OPEN'),
           ($7::uuid, $2::uuid, $3::uuid, $4::uuid, $8::uuid, $6::date, 22222.00, 0.00, 0.00, '2026-07', 'OPEN')`,
        [
          multiAidat1Id,
          tenantUuid,
          baseline.vknUuid,
          baseline.hoaBudgetUuid,
          multiDeed1Id,
          businessDate,
          multiAidat2Id,
          multiDeed2Id,
        ],
      );
      await client.query(
        `INSERT INTO public.ts_annual_usage_election (
           tenant_id, ts_contract_id, usage_year, election_path, annual_period_no, rci_spacebank_ref, election_status
         ) VALUES
           ($1::uuid, $2::uuid, 2026, 'RCI_SPACEBANK_DEPOSIT', 10, $4, 'LOCKED'),
           ($1::uuid, $3::uuid, 2026, 'RCI_SPACEBANK_DEPOSIT', 18, $5, 'LOCKED')`,
        [tenantUuid, multiDeed1Id, multiDeed2Id, `RCI-MD1-${suf}`, `RCI-MD2-${suf}`],
      );

      // 5. Guest SuperApp reservation + Folio + Invoice (for KVKK shred preservation test)
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
           channel_source_code, arrival_date, departure_date, adult_count, child_count,
           reservation_status, agreed_total_try, hold_generation_token
         ) VALUES
           ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT', $7::date, $8::date, 2, 0, 'CONFIRMED', 5000.00, $9::uuid),
           ($10::uuid, $2::uuid, $11, $4::uuid, $5::uuid, NULL, 'DIRECT', $7::date, $8::date, 1, 0, 'CONFIRMED', 2500.00, $12::uuid),
           ($13::uuid, $2::uuid, $14, $4::uuid, $5::uuid, $15::uuid, 'DIRECT', $7::date, $8::date, 2, 0, 'CHECKED_IN', 4000.00, $16::uuid)`,
        [
          guestResId,
          tenantUuid,
          guestPnr,
          guestProfileId,
          baseline.categoryUuid,
          guestUnitId,
          businessDate,
          futureCheckInDate,
          crypto.randomUUID(),
          noShowResId,
          `NS6${suf}`,
          crypto.randomUUID(),
          splitResId,
          `SP6${suf}`,
          splitTargetUnitId,
          crypto.randomUUID(),
        ],
      );

      const splitWin1Id = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, window_number, seller_vkn_id, window_purpose, window_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 1, $4::uuid, 'GUEST_ACCOMMODATION', 'OPEN'
         )`,
        [splitWin1Id, tenantUuid, splitResId, baseline.vknUuid],
      );
      await client.query(
        `INSERT INTO public.reservation_stay_occupant (
           stay_id, tenant_id, seller_vkn_id, unit_id, arrival_date, departure_date,
           reservation_id, profile_id, sharer_arrival_date, sharer_departure_date,
           target_folio_window_id, occupant_status, business_date
         ) VALUES (
           gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid, $4::date, $5::date,
           $6::uuid, $7::uuid, $4::date, $5::date,
           $8::uuid, 'IN_HOUSE', $4::date
         )`,
        [
          tenantUuid,
          baseline.vknUuid,
          splitTargetUnitId,
          businessDate,
          futureCheckInDate,
          splitResId,
          guestProfileId,
          splitWin1Id,
        ],
      );
      await client.query(
        `INSERT INTO public.e_document_invoice (
           invoice_id, tenant_id, folio_window_id, seller_vkn_id, gib_ettn_uuid, document_type,
           gib_invoice_number, fiscal_document_ts, business_date
         ) VALUES (
           gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid, gen_random_uuid(), 'E_ARSIV',
           $4, NOW(), $5::date
         )`,
        [tenantUuid, splitWin1Id, baseline.vknUuid, `W6S${suf.slice(0, 7)}01`, businessDate],
      );

      // 6. Spa fixtures (thermal cabin, service requiring medical clearance & thermal refill)
      await client.query(
        `INSERT INTO public.spa_cabin_resource (
           cabin_id, tenant_id, seller_vkn_id, cabin_code, is_private_family_bath, aile_banyosu_state
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, true, 'READY_INSPECTED'
         )`,
        [spaCabinId, tenantUuid, baseline.vknUuid, `THERM-${suf}`],
      );
      await client.query(
        `INSERT INTO public.spa_service_menu_item (
           service_id, tenant_id, profit_center_id, service_code, service_name_tr,
           duration_minutes, turnaround_buffer_mins, required_modality_tag,
           requires_thermal_refill, requires_medical_clearance, service_classification, sale_price_try
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, 'Thermal Hydro Therapy',
           60, 25, 'HYDROTHERAPY', true, true, 'MEDICAL_FTR_CURE', 1850.00
         )`,
        [spaServiceId, tenantUuid, baseline.profitCenterUuid, `HYD-${suf}`],
      );

      // 7. In-Room Dining PLU item
      await client.query(
        `INSERT INTO public.pos_menu_plu_item (
           plu_id, tenant_id, profit_center_id, plu_code, item_name_tr,
           kds_station_code, target_prep_minutes, sale_price_try, tax_type_code, remaining_86_portions
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, 'Afyon Sucuklu Tost & Ayran',
           'HOT_LINE', 12, 420.00, 'KDV_ROOM_FNB', 25
         )`,
        [inRoomPluId, tenantUuid, baseline.profitCenterUuid, inRoomPluCode],
      );

      // 8. OTA connection & SKU mapping + Direct RMS category/rate plan for look-to-book-quote
      const otaCatId = crypto.randomUUID();
      const otaPkgId = crypto.randomUUID();
      const otaPolId = crypto.randomUUID();
      const otaRpId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.unit_category (
           category_id, tenant_id, category_code, category_name_tr, base_occupancy_adults, max_adults, max_children, max_infants
         ) VALUES ($1::uuid, $2::uuid, $3, 'W6 Standard Thermal', 2, 2, 1, 1)`,
        [otaCatId, tenantUuid, directCategoryCode],
      );
      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, block_id, category_id, unit_number,
           floor_number, hk_section_code, fo_occupancy_status, hk_condition_status
         ) VALUES (
           gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid, $4,
           3, 'SEC-W6', 'VACANT', 'INSPECTED'
         )`,
        [tenantUuid, baseline.blockUuid, otaCatId, `OT1${suf.slice(0, 3)}`],
      );
      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, $3, 'BB Package')`,
        [otaPkgId, tenantUuid, `BB_${suf}`],
      );
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy (
           policy_id, tenant_id, policy_code, deposit_pct_at_booking, free_cancel_days_before, late_cancel_penalty_type, late_cancel_penalty_val
         ) VALUES ($1::uuid, $2::uuid, $3, 0.00, 1, 'FIRST_NIGHT', 100.00)`,
        [otaPolId, tenantUuid, `FLEX_${suf}`],
      );
      await client.query(
        `INSERT INTO public.rms_rate_plan (
           rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id
         ) VALUES ($1::uuid, $2::uuid, $3, 'BAR Thermal Flex', $4::uuid, $5::uuid)`,
        [otaRpId, tenantUuid, directRatePlanCode, otaPkgId, otaPolId],
      );
      await client.query(
        `INSERT INTO public.rms_daily_rate_restriction_grid (
           tenant_id, rate_plan_id, category_id, stay_date, single_rate, double_rate, extra_adult_rate
         )
         SELECT $1::uuid, $2::uuid, $3::uuid, d::date, 4000.00, 4800.00, 1000.00
           FROM generate_series($4::date, ($4::date + INTERVAL '20 days')::date, INTERVAL '1 day') AS d`,
        [tenantUuid, otaRpId, otaCatId, businessDate],
      );
      await client.query(
        `INSERT INTO public.channel_manager_connection (
           channel_id, tenant_id, channel_code, channel_name, endpoint_url, is_active
         ) VALUES ($1::uuid, $2::uuid, 'BOOKING_COM', 'Booking.com W6', 'https://ota.example.invalid/hook', true)`,
        [otaChannelId, tenantUuid],
      );
      await client.query(
        `INSERT INTO public.channel_sku_mapping (
           tenant_id, channel_id, category_id, rate_plan_id, external_room_code, external_rate_code
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 'EXT-STD', 'EXT-BAR')`,
        [tenantUuid, otaChannelId, otaCatId, otaRpId],
      );

      // 9. Maker-checker approval requests (one by GM to test self-review block, one by receptionist to test GM rejection)
      await client.query(
        `INSERT INTO public.maker_checker_approval_request (
           approval_id, tenant_id, screen_code, action_code, target_aggregate_type, target_aggregate_id,
           maker_user_id, maker_reason_code, before_state_jsonb, proposed_after_jsonb, approval_status
         ) VALUES
           ($1::uuid, $2::uuid, 'EXEC-03', 'FOLIO_REBATE', 'FOLIO', gen_random_uuid(), $3::uuid, 'RATE_ADJ', '{}'::jsonb, '{"rebate":500}'::jsonb, 'PENDING'),
           ($4::uuid, $2::uuid, 'EXEC-03', 'FOLIO_REBATE', 'FOLIO', gen_random_uuid(), $5::uuid, 'RATE_ADJ', '{}'::jsonb, '{"rebate":750}'::jsonb, 'PENDING')`,
        [approvalSelfId, tenantUuid, gmUserId, approvalPeerId, receptionistUserId],
      );
    });

    await folioRepo.postFolioCharge(tenantSlug, {
      reservationId: splitResId,
      windowNumber: 1,
      trxCode: 'ROOM_ACCOM',
      grossAmountTry: '1000.00',
      description: 'Accommodation Split Src',
    });

    // Start PCI Vault Daemon (PG-backed, v1 KEK)
    pciVault = await startPciTokenizationVaultDaemon({
      port: 0,
      host: '127.0.0.1',
      serviceAuthToken: PCI_SERVICE_TOKEN,
      masterKek: KEK_V1_HEX,
      keyVersion: 1,
      pgConnectionString: DB_URL,
      disableDiskStore: true,
      vposConfig: {
        gatewayUrl: `http://127.0.0.1:${vposPort}/vpos`,
        apiKey: 'w6-vpos-api-key',
      },
    });

    // Start SuperApp server first so we know its origin for PCI Vault allowlisted CORS
    superAppServer = createGuestOwnerSuperAppServer({
      pgDriver: driver,
      hardwareDaemons: {
        pciVaultUrl: pciVault.url,
        pciServiceToken: PCI_SERVICE_TOKEN,
      },
    });
    await new Promise<void>((resolve) => superAppServer.listen(0, '127.0.0.1', resolve));
    const saPort = (superAppServer.address() as AddressInfo).port;
    superAppUrl = `http://127.0.0.1:${saPort}`;

    process.env['PANOPTES_PCI_VAULT_PUBLIC_URL'] = pciVault.url;
    process.env['PANOPTES_ALLOWED_PCI_ORIGINS'] = `${superAppUrl},http://127.0.0.1:${saPort}`;

    // Start Portal server (:4100)
    portalServer = createPanopteshPortalServer();
    await new Promise<void>((resolve) => portalServer.listen(0, '127.0.0.1', resolve));
    const pPort = (portalServer.address() as AddressInfo).port;
    portalUrl = `http://127.0.0.1:${pPort}`;

    const gmTok = mintSignedTestStaffSession({
      actorId: gmUsername,
      staffUserUuid: gmUserId,
      tenantId: tenantSlug,
      tenantUuid,
      roleCode: 'GENERAL_MANAGER',
      secret: SESSION_SECRET,
    }).replace(/^panoptesh_session=/, '');
    staffGmCookie = `panoptesh_session=${gmTok}; panoptesh_staff_session=${gmTok}`;

    const foTok = mintSignedTestStaffSession({
      actorId: receptionistUsername,
      staffUserUuid: receptionistUserId,
      tenantId: tenantSlug,
      tenantUuid,
      roleCode: 'D05_RECEPTIONIST_FRONT_DESK_AGENT',
      secret: SESSION_SECRET,
    }).replace(/^panoptesh_session=/, '');
    staffFoCookie = `panoptesh_session=${foTok}; panoptesh_staff_session=${foTok}`;
  });

  afterAll(async () => {
    if (prevAllowedOrigins === undefined) delete process.env['PANOPTES_ALLOWED_PCI_ORIGINS'];
    else process.env['PANOPTES_ALLOWED_PCI_ORIGINS'] = prevAllowedOrigins;
    if (prevPublicVaultUrl === undefined) delete process.env['PANOPTES_PCI_VAULT_PUBLIC_URL'];
    else process.env['PANOPTES_PCI_VAULT_PUBLIC_URL'] = prevPublicVaultUrl;
    if (prevPciKeyVer === undefined) delete process.env['PANOPTES_PCI_KMS_KEY_VERSION'];
    else process.env['PANOPTES_PCI_KMS_KEY_VERSION'] = prevPciKeyVer;
    if (prevPciKekRing === undefined) delete process.env['PANOPTES_PCI_KEK_RING_JSON'];
    else process.env['PANOPTES_PCI_KEK_RING_JSON'] = prevPciKekRing;

    if (portalServer) await new Promise<void>((r) => portalServer.close(() => r()));
    if (superAppServer) await new Promise<void>((r) => superAppServer.close(() => r()));
    if (pciVault) await pciVault.stop();
    if (vposServer) await new Promise<void>((r) => vposServer.close(() => r()));
    await driver.close();
  });

  it('1. W6-5.1: TKHK 6502 Art. 50 14-day Cayma rejects >14d expired contracts (even with backdated noticeDate) unless CONTRACTUAL_PENALTY + supervisor, reverses Senets & posts balanced GL + immutable ts_refund_payable', async () => {
    // 1a. Contract signed 20 days ago -> HTTP POST with spoofed backdated noticeDate rejects 422 CAYMA_STATUTORY_WINDOW_EXPIRED
    const backdatedNotice = new Date(Date.now() - 18 * 86400_000).toISOString().slice(0, 10);
    const expiredRes = await httpRequest(portalUrl, '/api/core-pms/timeshare/trigger-cayma-clawback', {
      method: 'POST',
      headers: { Cookie: staffGmCookie },
      body: {
        tenantId: tenantSlug,
        tsContractId: expiredContractId,
        noticeDate: backdatedNotice,
      },
    });
    expect(expiredRes.status, `expiredRes=${expiredRes.text}`).toBe(422);
    expect(expiredRes.json?.['error']).toBe('CAYMA_STATUTORY_WINDOW_EXPIRED');

    // Direct repository executeContractCaymaReversal enforces the exact same 14-day server gate
    await expect(tsRepo.executeContractCaymaReversal(tenantUuid, expiredContractId)).rejects.toThrowError(
      TimeshareConflictError,
    );

    // 1b. CONTRACTUAL_PENALTY without supervisor approval rejects 422 SUPERVISOR_APPROVAL_REQUIRED
    const noSupRes = await httpRequest(portalUrl, '/api/core-pms/timeshare/trigger-cayma-clawback', {
      method: 'POST',
      headers: { Cookie: staffGmCookie },
      body: {
        tenantId: tenantSlug,
        tsContractId: expiredContractId,
        terminationMode: 'CONTRACTUAL_PENALTY',
        supervisorApproved: false,
      },
    });
    expect(noSupRes.status).toBe(422);
    expect(noSupRes.json?.['error']).toBe('SUPERVISOR_APPROVAL_REQUIRED');

    // 1c. CONTRACTUAL_PENALTY WITH supervisorApproved=true succeeds with non-penalty-free deduction
    const penaltyRes = await httpRequest(portalUrl, '/api/core-pms/timeshare/trigger-cayma-clawback', {
      method: 'POST',
      headers: { Cookie: staffGmCookie },
      body: {
        tenantId: tenantSlug,
        tsContractId: expiredContractId,
        terminationMode: 'CONTRACTUAL_PENALTY',
        supervisorApproved: true,
        supervisorUserId: gmUserId,
        penaltyAmountTry: '25000.00',
      },
    });
    expect(penaltyRes.status, `penaltyRes=${penaltyRes.text}`).toBe(200);
    expect(penaltyRes.json?.['penaltyFree']).toBe(false);
    expect(penaltyRes.json?.['terminationMode']).toBe('CONTRACTUAL_PENALTY');
    expect(penaltyRes.json?.['penaltyAmountTry']).toBe('25000.00');
    expect(penaltyRes.json?.['refundAmountTry']).toBe('425000.00');
    expect(penaltyRes.json?.['voidedSenetCount']).toBe(2);
    expect(penaltyRes.json?.['clawedBackCommissionCount']).toBe(1);

    // Verify Senets are CANCELLED_CAYMA, immutable ts_refund_payable exists, and GL journal is balanced
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const senetCheck = await client.query<{ custody_status: string }>(
        `SELECT custody_status FROM public.promissory_senet_note WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [tenantUuid, expiredContractId],
      );
      expect(senetCheck.rows.map((r) => r.custody_status)).toEqual(['CANCELLED_CAYMA', 'CANCELLED_CAYMA']);

      const payableCheck = await client.query<{
        refund_payable_id: string;
        penalty_free: boolean;
        termination_mode: string;
        refund_amount_try: string;
        penalty_amount_try: string;
      }>(
        `SELECT refund_payable_id::text, penalty_free, termination_mode, refund_amount_try::text, penalty_amount_try::text
           FROM public.ts_refund_payable
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [tenantUuid, expiredContractId],
      );
      expect(payableCheck.rows[0]?.penalty_free).toBe(false);
      expect(payableCheck.rows[0]?.termination_mode).toBe('CONTRACTUAL_PENALTY');
      expect(payableCheck.rows[0]?.refund_amount_try).toBe('425000.00');
      expect(payableCheck.rows[0]?.penalty_amount_try).toBe('25000.00');

      const glCheck = await client.query<{ d_sum: string; c_sum: string }>(
        `SELECT COALESCE(SUM(debit_amount_try), 0)::text AS d_sum,
                COALESCE(SUM(credit_amount_try), 0)::text AS c_sum
           FROM public.hoa_gl_journal_entry
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [tenantUuid, expiredContractId],
      );
      expect(glCheck.rows[0]?.d_sum).toBe('450000.00');
      expect(glCheck.rows[0]?.c_sum).toBe('450000.00');
    });

    // 1d. Valid contract (5 days old) ignores client-spoofed expired noticeDate & succeeds penalty-free
    const validRes = await httpRequest(portalUrl, '/api/core-pms/timeshare/trigger-cayma-clawback', {
      method: 'POST',
      headers: { Cookie: staffGmCookie },
      body: {
        tenantId: tenantSlug,
        tsContractId: validContractId,
        noticeDate: '2099-12-31',
      },
    });
    expect(validRes.status, `validRes=${validRes.text}`).toBe(200);
    expect(validRes.json?.['penaltyFree']).toBe(true);
    expect(validRes.json?.['terminationMode']).toBe('STATUTORY_14D_PENALTY_FREE');
    expect(validRes.json?.['contractStatus']).toBe('CAYMA_RESCINDED');

    // 1e. Edge RPC processContractCaymaNotice enforces server NOW() and does NOT hardcode penaltyFree: true
    const caymaHandler = DOMAIN_ROUTER_HANDLERS.devremulkContractCayma?.['processContractCaymaNotice'];
    expect(typeof caymaHandler).toBe('function');
    const edgeOut = (await caymaHandler!(
      { tenantId: tenantSlug, contractId: edgeContractId },
      {
        rpcId: crypto.randomUUID(),
        router: 'devremulkContractCayma',
        procedure: 'processContractCaymaNotice',
        callType: 'MUTATION',
        tenantId: tenantSlug,
        actor: {
          id: gmUserId,
          tenantUuid,
          tenantId: tenantSlug,
          roleCode: 'GENERAL_MANAGER',
          isActive: true,
          sgkVerified: true,
          allowedVknIds: [],
        },
      },
    )) as Record<string, unknown>;
    expect(edgeOut['penaltyFree']).toBe(true);
    expect(typeof edgeOut['refundPayableId']).toBe('string');
  });

  it('2. W6-5.2: Medical intake defaults PENDING_REVIEW/FALSE, rejects missing kvkkSigned & missing citizenship (no DE fallback), encrypts TCKN/passport/clinical notes via PG KMS DEK & shreds cleanly', async () => {
    // 2a. Verify DB table defaults on public.spa_health_intake_form
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const defIns = await client.query<{ thermal_clearance_status: string; kvkk_signed: boolean }>(
        `INSERT INTO public.spa_health_intake_form (tenant_id, guest_profile_id, guest_name)
         VALUES ($1::uuid, $2::uuid, 'Defaults Check')
         RETURNING thermal_clearance_status, kvkk_signed`,
        [tenantUuid, spaGuestUncleanedId],
      );
      expect(defIns.rows[0]?.thermal_clearance_status).toBe('PENDING_REVIEW');
      expect(defIns.rows[0]?.kvkk_signed).toBe(false);
    });

    // 2b. Repository rejects missing kvkkSigned with 422 KVKK_CONSENT_REQUIRED
    await expect(
      spaRepo.signSpaHealthIntakeClearance(tenantUuid, {
        guestProfileId: guestProfileId,
        guestName: 'Leyla SuperAppGuest',
      }),
    ).rejects.toMatchObject({ code: 'KVKK_CONSENT_REQUIRED', httpStatus: 422 });

    // 2c. Valid signSpaHealthIntakeClearance encrypts clinicalNotes and records consent timestamp/version
    const intakeOk = await spaRepo.signSpaHealthIntakeClearance(tenantUuid, {
      guestProfileId: spaGuestClearedId,
      guestName: 'Canan SpaCleared',
      kvkkSigned: true,
      kvkkConsentVersion: 'KVKK-HEALTH-2026-V2',
      clinicalNotes: 'Mild lumbar disc herniation at L4-L5',
      thermalClearanceStatus: 'CLEARED',
      physicianClearedBy: gmUserId,
    });
    expect(intakeOk.thermal_clearance_status).toBe('CLEARED');
    expect(intakeOk.kvkk_signed).toBe(true);
    expect(intakeOk.kvkk_consent_version).toBe('KVKK-HEALTH-2026-V2');
    expect(intakeOk.kvkk_consent_timestamp).toBeTruthy();
    expect(intakeOk.clinical_notes_encrypted).toBeTruthy();
    expect(intakeOk.clinical_notes_encrypted).not.toContain('lumbar');

    const decNotes = await kvkkKeyRepo.decryptFieldForSubjectAsync({
      tenantId: tenantUuid,
      profileId: spaGuestClearedId,
      encryptedValue: intakeOk.clinical_notes_encrypted!,
    });
    expect(decNotes).toBe('Mild lumbar disc herniation at L4-L5');

    // 2d. OTA ingestion rejects missing citizenship with 422 CITIZENSHIP_REQUIRED (zero 'DE' fallback!)
    const otaMissingCit = await otaRepo.ingestOtaReservationWebhook(tenantUuid, {
      channelCode: 'BOOKING_COM',
      externalReservationId: `OTA-NOCIT-${suf}`,
      action: 'CREATE',
      externalRoomCode: 'EXT-STD',
      externalRateCode: 'EXT-BAR',
      checkInDate: futureCheckInDate,
      checkOutDate: futureCheckOutDate,
      guestFirstName: 'Hans',
      guestLastName: 'MissingCitizenship',
    });
    expect(otaMissingCit.ok).toBe(false);
    expect(otaMissingCit.statusCode).toBe(422);
    expect(otaMissingCit.error).toBe('CITIZENSHIP_REQUIRED');

    // 2e. SuperApp mobile-checkin rejects missing KVKK consent (422) and missing/invalid citizenship (422)
    const guestCookie = `panoptesh_guest_session=${mintSubjectToken('guest', guestResId)}`;
    const noKvkkCi = await httpRequest(superAppUrl, `/api/superapp/mobile-checkin?tenantId=${encodeURIComponent(tenantSlug)}`, {
      method: 'POST',
      headers: { Cookie: guestCookie },
      body: {
        reservationId: guestResId,
        tckn: '10000000146',
        birthDate: '1990-05-12',
        citizenshipCountry: 'TR',
        gender: 'F',
        kvkkConsent: false,
      },
    });
    expect(noKvkkCi.status).toBe(422);
    expect(noKvkkCi.json?.['error']).toBe('KVKK_CONSENT_REQUIRED');

    const noCitCi = await httpRequest(superAppUrl, `/api/superapp/mobile-checkin?tenantId=${encodeURIComponent(tenantSlug)}`, {
      method: 'POST',
      headers: { Cookie: guestCookie },
      body: {
        reservationId: guestResId,
        tckn: '10000000146',
        birthDate: '1990-05-12',
        gender: 'F',
        kvkkConsent: true,
        kvkkConsentVersion: 'KVKK-6698-2026-V1',
        citizenshipCountry: 'XX',
      },
    });
    expect(noCitCi.status).toBe(422);
    expect(noCitCi.json?.['error']).toBe('CITIZENSHIP_REQUIRED');

    // 2f. Valid mobile-checkin stores AES-256-GCM encrypted TCKN on golden_profile (not plaintext)
    const okCi = await httpRequest(superAppUrl, `/api/superapp/mobile-checkin?tenantId=${encodeURIComponent(tenantSlug)}`, {
      method: 'POST',
      headers: { Cookie: guestCookie },
      body: {
        reservationId: guestResId,
        tckn: '10000000146',
        passportNumber: 'U12345678',
        birthDate: '1990-05-12',
        citizenshipCountry: 'TR',
        gender: 'F',
        kvkkConsent: true,
        kvkkConsentVersion: 'KVKK-6698-2026-V1',
      },
    });
    expect(okCi.status, `okCi=${okCi.text}`).toBe(200);
    expect(okCi.json?.['preCheckInStatus']).toBe('CHECKED_IN');

    let storedTcknEnc = '';
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const profRes = await client.query<{
        tckn_encrypted: string | null;
        passport_encrypted: string | null;
        kvkk_consent_version: string | null;
      }>(
        `SELECT tckn_encrypted, passport_encrypted, kvkk_consent_version
           FROM public.golden_profile
          WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
        [tenantUuid, guestProfileId],
      );
      expect(profRes.rows[0]?.tckn_encrypted).toBeTruthy();
      expect(profRes.rows[0]?.tckn_encrypted).not.toContain('10000000146');
      expect(profRes.rows[0]?.passport_encrypted).toBeTruthy();
      expect(profRes.rows[0]?.passport_encrypted).not.toContain('U12345678');
      expect(profRes.rows[0]?.kvkk_consent_version).toBe('KVKK-6698-2026-V1');
      storedTcknEnc = profRes.rows[0]!.tckn_encrypted!;
    });

    const decTckn = await kvkkKeyRepo.decryptFieldForSubjectAsync({
      tenantId: tenantUuid,
      profileId: guestProfileId,
      encryptedValue: storedTcknEnc,
    });
    expect(decTckn).toBe('10000000146');

    // 2g. Domain vault defaults to PG PostgresSubjectEncryptionKeyVault & crypto-shredding preserves financial ledgers
    const defaultRepo = getDefaultSubjectEncryptionKeyRepository();
    expect(defaultRepo).toBeInstanceOf(PostgresSubjectEncryptionKeyVault);

    // Shred spaGuestClearedId (which also has clinical_notes_encrypted) + verify PG wiping
    await kvkkKeyRepo.shredSubjectEncryptionKeyAndProfile({
      tenantId: tenantUuid,
      profileId: spaGuestClearedId,
      dsarId: crypto.randomUUID(),
    });

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const keyRes = await client.query<{ encrypted_dek: string | null; shredded_at: string | null }>(
        `SELECT encrypted_dek, shredded_at::text
           FROM public.subject_encryption_keys
          WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
        [tenantUuid, spaGuestClearedId],
      );
      expect(keyRes.rows[0]?.encrypted_dek).toBeNull();
      expect(keyRes.rows[0]?.shredded_at).toBeTruthy();

      const wipedNotes = await client.query<{ clinical_notes_encrypted: string | null }>(
        `SELECT clinical_notes_encrypted
           FROM public.spa_health_intake_form
          WHERE tenant_id = $1::uuid AND guest_profile_id = $2::uuid`,
        [tenantUuid, spaGuestClearedId],
      );
      expect(wipedNotes.rows.every((r) => r.clinical_notes_encrypted === null)).toBe(true);

      // Financial & statutory e-document tables MUST stay intact after shredding
      const finCount = await client.query<{ fle: number; inv: number }>(
        `SELECT (SELECT COUNT(*)::int FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid) AS fle,
                (SELECT COUNT(*)::int FROM public.e_document_invoice WHERE tenant_id = $1::uuid) AS inv`,
        [tenantUuid],
      );
      expect(finCount.rows[0]!.fle).toBeGreaterThanOrEqual(2);
      expect(finCount.rows[0]!.inv).toBeGreaterThanOrEqual(1);
    });
    await expect(
      kvkkKeyRepo.decryptFieldForSubjectAsync({
        tenantId: tenantUuid,
        profileId: spaGuestClearedId,
        encryptedValue: intakeOk.clinical_notes_encrypted!,
      }),
    ).rejects.toThrow();
  });

  it('3. W6-5.3: Secondary ERP /api/screen-action (TS-11, TS-12, SPA-01, EXEC-03) and /api/pms/* execute real PG rules with zero RAM/bypass fallbacks', async () => {
    const postScreenAction = (screenCode: string, payload: Record<string, unknown>, cookie = staffGmCookie) =>
      httpRequest(portalUrl, '/api/screen-action', {
        method: 'POST',
        headers: { Cookie: cookie },
        body: { tenantId: tenantSlug, screenCode, actionType: 'MUTATION', payload },
      });

    // 3a. Direct DynamicCRUD SPA_BOOKING bypass is blocked
    await expect(
      dynRepo.insertRow(tenantUuid, 'spa_appointment_booking', {
        fkPreset: 'SPA_BOOKING',
        guest_name: 'Bypass Attempt',
      }),
    ).rejects.toMatchObject({ code: 'SPA_BOOKING_CANONICAL_REQUIRED', statusCode: 422 });

    // 3b. SPA-01 rejects un-cleared guest (422), accepts cleared guest, and rejects overlapping slot within 25m thermal buffer (409)
    const spaSlotTs = `${futureCheckInDate}T11:00:00+03:00`;
    const spaOverlapTs = `${futureCheckInDate}T12:10:00+03:00`; // within 60m + 25m = 85m buffer!
    const spaUncleaned = await postScreenAction('SPA-01', {
      guestProfileId: spaGuestUncleanedId,
      cabinId: spaCabinId,
      serviceId: spaServiceId,
      appointmentStartTs: spaSlotTs,
      requiresMedicalClearance: true,
      requiresThermalRefill: true,
      postToFolio: false,
    });
    expect(spaUncleaned.status).toBe(422);

    const spaGuest2ClearedId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.golden_profile (profile_id, tenant_id, first_name, last_name, citizenship_country)
         VALUES ($1::uuid, $2::uuid, 'Selim', 'Cleared', 'TR')`,
        [spaGuest2ClearedId, tenantUuid],
      );
    });
    await spaRepo.signSpaHealthIntakeClearance(tenantUuid, {
      guestProfileId: spaGuest2ClearedId,
      kvkkSigned: true,
      thermalClearanceStatus: 'CLEARED',
      physicianClearedBy: gmUserId,
    });
    const spaBooked = await postScreenAction('SPA-01', {
      guestProfileId: spaGuest2ClearedId,
      cabinId: spaCabinId,
      serviceId: spaServiceId,
      appointmentStartTs: spaSlotTs,
      requiresMedicalClearance: true,
      requiresThermalRefill: true,
      postToFolio: false,
    });
    expect(spaBooked.status, `spaBooked=${spaBooked.text}`).toBe(200);

    const spaConflict = await postScreenAction('SPA-01', {
      guestProfileId: spaGuest2ClearedId,
      cabinId: spaCabinId,
      serviceId: spaServiceId,
      appointmentStartTs: spaOverlapTs,
      requiresMedicalClearance: true,
      requiresThermalRefill: true,
      postToFolio: false,
    });
    expect(spaConflict.status).toBe(409);

    // 3c. TS-11 rejects contract still inside 14-day cooling-off window; accepts cleared deed when GM executes
    const tapuCooling = await postScreenAction('TS-11', {
      ts_contract_id: resaleCoolingContractId,
      seller_profile_id: sellerProfileId,
      buyer_profile_id: buyerProfileId,
      webtapuApplicationNo: `WT-COOL-${suf}`,
    });
    expect(tapuCooling.status).toBe(409);
    expect(tapuCooling.json?.['error']).toBe('GATE_COOLING_OFF_NOT_EXPIRED');

    const tapuOk = await postScreenAction('TS-11', {
      ts_contract_id: resaleClearedContractId,
      seller_profile_id: sellerProfileId,
      buyer_profile_id: buyerProfileId,
      webtapuApplicationNo: `WT-OK-${suf}`,
    });
    expect(tapuOk.status, `tapuOk=${tapuOk.text}`).toBe(200);
    expect((tapuOk.json?.['row'] as Record<string, unknown>)?.['webtapu_application_no']).toBe(`WT-OK-${suf}`);

    // 3d. TS-12 enforces PG KMK Art. 31 rules: ignores kmk31_cap / cappedEffectiveVotes, enforces 1/3 cap, 5% proxy cap (409), and board Ibra = 0
    const vote13 = await postScreenAction('TS-12', {
      assemblyDate: businessDate,
      ownerProfileId: multiOwnerProfileId,
      rawShareVotes: 15,
      totalPoolShares: 30,
      cappedEffectiveVotes: 15,
      kmk31_cap: 15,
    });
    expect(vote13.status, `vote13=${vote13.text}`).toBe(200);
    const vote13Rec = vote13.json?.['row'] as Record<string, unknown>;
    expect(Number(vote13Rec['capped_effective_votes'])).toBe(10); // 1/3 of 30 = 10

    const voteProxyExceed = await postScreenAction('TS-12', {
      assemblyDate: businessDate,
      ownerProfileId: sellerProfileId,
      proxyHolderProfileId: buyerProfileId,
      rawShareVotes: 5,
      totalPoolShares: 30,
      totalIndependentUnits: 20, // 5% of 20 = 1, max 2; pass heldProxyCount=3 -> 409!
      heldProxyCount: 3,
    });
    expect(voteProxyExceed.status).toBe(409);
    expect(voteProxyExceed.json?.['error']).toBe('KMK_ART_31_PROXY_CAP_EXCEEDED');

    const voteBoardIbra = await postScreenAction('TS-12', {
      assemblyDate: businessDate,
      ownerProfileId: boardMemberProfileId,
      rawShareVotes: 8,
      totalPoolShares: 30,
      isBoardMember: true,
      isIbraResolution: true,
    });
    expect(voteBoardIbra.status).toBe(200);
    const voteBoardRec = voteBoardIbra.json?.['row'] as Record<string, unknown>;
    expect(Number(voteBoardRec['capped_effective_votes'])).toBe(0);
    expect(voteBoardRec['ibra_conflict_excluded']).toBe(true);

    // 3e. EXEC-03 reject blocks self-review (403) and persists REJECTED in public.maker_checker_approval_request
    const selfReject = await httpRequest(portalUrl, '/api/screen-action', {
      method: 'POST',
      headers: { Cookie: staffGmCookie },
      body: {
        tenantId: tenantSlug,
        screenCode: 'EXEC-03',
        actionType: 'MUTATION',
        payload: { proposalId: approvalSelfId, buttonAction: 'reject-maker-checker' },
      },
    });
    expect(selfReject.status, `selfReject=${selfReject.text}`).toBe(403);
    expect(selfReject.json?.['error']).toBe('MAKER_CHECKER_SELF_REVIEW_PROHIBITED');

    const peerReject = await httpRequest(portalUrl, '/api/screen-action', {
      method: 'POST',
      headers: { Cookie: staffGmCookie },
      body: {
        tenantId: tenantSlug,
        screenCode: 'EXEC-03',
        actionType: 'MUTATION',
        payload: { proposalId: approvalPeerId, buttonAction: 'reject-maker-checker' },
      },
    });
    expect(peerReject.status, `peerReject=${peerReject.text}`).toBe(200);
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ approval_status: string }>(
        `SELECT approval_status FROM public.maker_checker_approval_request WHERE tenant_id = $1::uuid AND approval_id = $2::uuid`,
        [tenantUuid, approvalPeerId],
      );
      expect(r.rows[0]?.approval_status).toBe('REJECTED');
    });

    // 3f. Remaining /api/pms/* routes hit PG directly
    const l2bRes = await httpRequest(portalUrl, `/api/pms/look-to-book-quote?tenantId=${encodeURIComponent(tenantSlug)}`, {
      method: 'POST',
      headers: { Cookie: staffFoCookie },
      body: {
        tenantId: tenantSlug,
        roomCategory: directCategoryCode,
        ratePlanCode: directRatePlanCode,
        checkInDate: businessDate,
        checkOutDate: new Date(Date.parse(`${businessDate}T00:00:00Z`) + 2 * 86400_000).toISOString().slice(0, 10),
        adults: 2,
      },
    });
    expect(l2bRes.status, `l2bRes=${l2bRes.text}`).toBe(200);
    expect(l2bRes.json?.['persistedToPostgres']).toBe(true);

    const roomingRes = await httpRequest(portalUrl, `/api/pms/group-rooming-import?tenantId=${encodeURIComponent(tenantSlug)}`, {
      method: 'POST',
      headers: { Cookie: staffFoCookie },
      body: {
        tenantId: tenantSlug,
        groupCode: `MICEW6-${suf}`,
        groupName: 'W6 Thermal Symposium',
        arrivalDate: futureCheckInDate,
        departureDate: futureCheckOutDate,
        rows: [
          { guestName: 'Emre GroupGuest', unitId: roomingUnit1Id, checkInDate: futureCheckInDate, checkOutDate: futureCheckOutDate, boardCode: 'BB', agreedTotalTry: 9600 },
        ],
      },
    });
    expect(roomingRes.status, `roomingRes=${roomingRes.text}`).toBe(201);
    expect(roomingRes.json?.['persistedToPostgres']).toBe(true);

    const naRes = await httpRequest(portalUrl, `/api/pms/night-audit-action?tenantId=${encodeURIComponent(tenantSlug)}`, {
      method: 'POST',
      headers: { Cookie: staffGmCookie },
      body: { tenantId: tenantSlug, actionType: 'PROCESS_NO_SHOW', reservationId: noShowResId },
    });
    expect(naRes.status, `naRes=${naRes.text}`).toBe(200);

    const splitRes = await httpRequest(portalUrl, `/api/pms/folio-split-transfer?tenantId=${encodeURIComponent(tenantSlug)}`, {
      method: 'POST',
      headers: { Cookie: staffFoCookie },
      body: {
        tenantId: tenantSlug,
        reservationId: splitResId,
        sourceWindowNumber: 1,
        targetWindowNumber: 2,
        operationMode: 'AMOUNT',
        amountTry: 400,
        reason: 'Corporate split W6',
      },
    });
    expect(splitRes.status, `splitRes=${splitRes.text}`).toBe(200);

    const profRes = await httpRequest(portalUrl, `/api/pms/guest-profile-update?tenantId=${encodeURIComponent(tenantSlug)}`, {
      method: 'POST',
      headers: { Cookie: staffFoCookie },
      body: {
        tenantId: tenantSlug,
        profileId: guestProfileId,
        vipLoyaltyTier: 'PLATINUM_VIP',
      },
    });
    expect(profRes.status, `profRes=${profRes.text}`).toBe(200);
    expect((profRes.json?.['profile'] as Record<string, unknown>)?.['vip_loyalty_tier']).toBe('PLATINUM_VIP');
  });

  it('4. W6-5.4: SuperApp store isolation (no staff bath leak), multi-deed ?contractId= filter, PG in-room dining menu/order + KDS/Folio, HMAC expiring BLE key + DB sequence, PG PCI Vault KEK rotation & hosted tokenization', async () => {
    const guestCookie = `panoptesh_guest_session=${mintSubjectToken('guest', guestResId)}`;
    const ownerCookie = `panoptesh_owner_session=${mintSubjectToken('owner', multiOwnerProfileId)}`;

    // 4a. Un-cleared guest cannot presume medical clearance for thermal bath (422); explicit KVKK medical clearance enables booking, and /staff SSR does NOT leak guest bath bookings
    const bathSlotDate = futureCheckInDate;
    const uncleanedBathRes = await httpRequest(superAppUrl, `/api/superapp/book-thermal-bath?tenantId=${encodeURIComponent(tenantSlug)}`, {
      method: 'POST',
      headers: { Cookie: guestCookie },
      body: {
        reservationId: guestResId,
        bathSuiteId: spaCabinId,
        suiteName: `IsolatedBath-${suf}`,
        bookingDate: bathSlotDate,
        startTime: '14:00',
        guestsCount: 2,
        priceTry: '950.00',
      },
    });
    expect(uncleanedBathRes.status).toBe(422);

    await spaRepo.signSpaHealthIntakeClearance(tenantUuid, {
      guestProfileId,
      guestName: 'Leyla SuperAppGuest',
      kvkkSigned: true,
      thermalClearanceStatus: 'CLEARED',
      physicianClearedBy: gmUserId,
    });

    const bathRes = await httpRequest(superAppUrl, `/api/superapp/book-thermal-bath?tenantId=${encodeURIComponent(tenantSlug)}`, {
      method: 'POST',
      headers: { Cookie: guestCookie },
      body: {
        reservationId: guestResId,
        bathSuiteId: spaCabinId,
        suiteName: `IsolatedBath-${suf}`,
        bookingDate: bathSlotDate,
        startTime: '14:00',
        guestsCount: 2,
        priceTry: '950.00',
      },
    });
    expect(bathRes.status, `bathRes=${bathRes.text}`).toBe(200);

    // Ensure staff SSR sees isolated PG store (no leaked hardcoded defaults & isolated request hydration)
    const staffSsr = await httpRequest(superAppUrl, `/?tenantId=${encodeURIComponent(tenantSlug)}`, {
      headers: { Cookie: staffGmCookie },
    });
    expect(staffSsr.status).toBe(200);
    const emptyTenantSlug = `isolated_empty_${suf}`;
    const isolatedStaffTok = mintSignedTestStaffSession({
      actorId: gmUsername,
      staffUserUuid: gmUserId,
      tenantId: emptyTenantSlug,
      tenantUuid: toDeterministicUuid('tenant', emptyTenantSlug),
      roleCode: 'GENERAL_MANAGER',
      secret: SESSION_SECRET,
    }).replace(/^panoptesh_session=/, '');
    const staffNoTenantSsr = await httpRequest(superAppUrl, `/thermal-spa?tenantId=${encodeURIComponent(emptyTenantSlug)}`, {
      headers: { Cookie: `panoptesh_session=${isolatedStaffTok}; panoptesh_staff_session=${isolatedStaffTok}` },
    });
    expect(staffNoTenantSsr.status).toBe(200);
    expect(staffNoTenantSsr.text).not.toContain(`IsolatedBath-${suf}`);

    // 4b. Multi-deed Owner Portal ?contractId= filtering
    const deed2FilterHtml = await httpRequest(
      superAppUrl,
      `/owner-portal?tenantId=${encodeURIComponent(tenantSlug)}&contractId=${encodeURIComponent(multiDeed2Id)}`,
      { headers: { Cookie: ownerCookie } },
    );
    expect(deed2FilterHtml.status).toBe(200);
    expect(deed2FilterHtml.text).toContain('owner-contract-filter-select');
    expect(deed2FilterHtml.text).toContain(multiDeed2No);
    expect(deed2FilterHtml.text).toContain('22222.00');
    expect(deed2FilterHtml.text).not.toContain('11111.00');
    const rciPanelHtml = deed2FilterHtml.text.match(/data-testid="rci-panel"[\s\S]*?(?=data-testid="(?:aidat-ledger-card|rental-payout-card|general-assembly-card|mahsup-card)"|<\/section>)/)?.[0] ?? '';
    expect(rciPanelHtml).toContain(multiDeed2No);
    expect(rciPanelHtml).not.toContain(multiDeed1No);
    const tapuPeriodHtml = deed2FilterHtml.text.match(/data-testid="tapu-period-code"[^>]*>([^<]*)</)?.[1] ?? '';
    expect(tapuPeriodHtml).toContain('Period 18');
    expect(tapuPeriodHtml).not.toContain('Period 10');

    // 4c. In-Room Dining: GET /api/superapp/in-room-menu & POST /api/superapp/in-room-order -> PG POS check + KDS ticket + Folio debit
    const menuRes = await httpRequest(superAppUrl, `/api/superapp/in-room-menu?tenantId=${encodeURIComponent(tenantSlug)}`, {
      headers: { Cookie: guestCookie },
    });
    expect(menuRes.status).toBe(200);
    const items = menuRes.json?.['items'] as Array<Record<string, unknown>>;
    expect(items.some((i) => i['pluCode'] === inRoomPluCode)).toBe(true);

    const orderRes = await httpRequest(superAppUrl, `/api/superapp/in-room-order?tenantId=${encodeURIComponent(tenantSlug)}`, {
      method: 'POST',
      headers: { Cookie: guestCookie },
      body: {
        reservationId: guestResId,
        pluId: inRoomPluId,
        quantity: 2,
        notes: 'Extra crispy please',
      },
    });
    expect(orderRes.status, `orderRes=${orderRes.text}`).toBe(201);
    expect(orderRes.json?.['totalAmountTry']).toBe('840.00');
    const posCheckId = String(orderRes.json?.['posCheckId'] ?? '');
    expect(posCheckId).toBeTruthy();

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const kdsRes = await client.query<{ kds_status: string; kds_station_code: string; allergy_notes: string | null }>(
        `SELECT k.kds_status, k.kds_station_code, k.allergy_notes
           FROM public.pos_kds_ticket_state k
           JOIN public.pos_check_line l ON l.check_line_id = k.check_line_id
          WHERE k.tenant_id = $1::uuid AND l.pos_check_id = $2::uuid`,
        [tenantUuid, posCheckId],
      );
      expect(kdsRes.rows[0]?.kds_status).toBe('FIRED');
      expect(kdsRes.rows[0]?.kds_station_code).toBe('HOT_LINE');
      expect(kdsRes.rows[0]?.allergy_notes).toBe('Extra crispy please');
    });

    // 4d. Mobile Key HMAC-SHA256 expiring token backed by DB sequence credential_media_pass_kale_seq
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const keyRowRes = await client.query<{
        credential_id: string;
        key_token_hmac: string | null;
        expires_at: string | null;
        mifare_uid_hex: string | null;
        kale_key_seq_counter: string | null;
      }>(
        `SELECT cmp.credential_id::text, cmp.key_token_hmac, cmp.expires_at::text,
                cmp.mifare_uid_hex, cmp.kale_key_seq_counter::text
           FROM public.credential_media_pass cmp
           JOIN public.reservation_stay_occupant rso ON rso.stay_id = cmp.stay_id AND rso.tenant_id = cmp.tenant_id
          WHERE cmp.tenant_id = $1::uuid AND rso.reservation_id = $2::uuid
          ORDER BY cmp.issued_at DESC LIMIT 1`,
        [tenantUuid, guestResId],
      );
      const kr = keyRowRes.rows[0];
      expect(kr).toBeTruthy();
      expect(kr!.key_token_hmac).toMatch(/^kale_ble_v1\.[0-9a-f-]{36}\.\d+\.\d+\.[0-9a-f]{64}$/);
      expect(kr!.expires_at).toBeTruthy();
      expect(new Date(kr!.expires_at!).getTime()).toBeGreaterThan(Date.now());
      expect(Number(kr!.kale_key_seq_counter)).toBeGreaterThanOrEqual(1);
      expect(kr!.mifare_uid_hex).toMatch(/^HMAC-[0-9a-f]+$/);
      expect(kr!.key_token_hmac).not.toContain('SEED');
    });

    // 4e. Hosted tokenization directly from client origin to PCI Vault + PG persistence + KEK rotation + vault restart
    const hostedSess = await httpRequest(superAppUrl, `/api/superapp/payments/hosted-session?tenantId=${encodeURIComponent(tenantSlug)}`, {
      method: 'POST',
      headers: { Cookie: guestCookie },
      body: {},
    });
    expect(hostedSess.status, `hostedSess=${hostedSess.text}`).toBe(200);
    const hostedTokenizeUrl = String(hostedSess.json?.['hostedTokenizeUrl'] ?? '');
    const hostedGrant = String(hostedSess.json?.['hostedGrant'] ?? '');
    expect(hostedTokenizeUrl).toContain('/api/pci/hosted-tokenize');
    expect(hostedGrant).toContain('.');

    const hostedTokRes = await fetch(hostedTokenizeUrl, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: superAppUrl,
        'x-pci-hosted-grant': hostedGrant,
      },
      body: JSON.stringify({
        pan: '4532015112830366',
        expiryMonth: 12,
        expiryYear: 2029,
        cardholderName: 'Leyla SuperAppGuest',
      }),
    });
    expect(hostedTokRes.headers.get('access-control-allow-origin')).toBe(superAppUrl);
    expect(hostedTokRes.status).toBe(200);
    const hostedTokJson = (await hostedTokRes.json()) as Record<string, unknown>;
    const persistedToken = String(hostedTokJson['token'] ?? '');
    expect(persistedToken.startsWith('tok_')).toBe(true);

    // Verify token persisted in PG public.pci_vault_token_store at key_version=1
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const vtRes = await client.query<{ key_version: number; encrypted_pan: string; last4: string }>(
        `SELECT key_version, encrypted_pan, last4 FROM public.pci_vault_token_store WHERE tenant_id = $1::uuid AND token = $2`,
        [tenantUuid, persistedToken],
      );
      expect(vtRes.rows[0]?.key_version).toBe(1);
      expect(vtRes.rows[0]?.last4).toBe('0366');
      expect(vtRes.rows[0]?.encrypted_pan).not.toContain('4532015112830366');
    });

    // Rotate KEK to v2 via /api/pci/rotate-kek
    const rotateRes = await httpRequest(pciVault!.url, '/api/pci/rotate-kek', {
      method: 'POST',
      headers: { 'x-pci-service-token': PCI_SERVICE_TOKEN },
      body: { newKekSecret: KEK_V2_HEX, newKeyVersion: 2, tenantId: tenantUuid },
    });
    expect(rotateRes.status, `rotateRes=${rotateRes.text}`).toBe(200);
    expect(Number(rotateRes.json?.['activeKeyVersion'])).toBe(2);
    expect(Number(rotateRes.json?.['rotatedCount'])).toBeGreaterThanOrEqual(1);

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const vtRes = await client.query<{ key_version: number }>(
        `SELECT key_version FROM public.pci_vault_token_store WHERE tenant_id = $1::uuid AND token = $2`,
        [tenantUuid, persistedToken],
      );
      expect(vtRes.rows[0]?.key_version).toBe(2);
    });

    // Stop v1 vault & spin up a FRESH vault instance hydrated from PostgreSQL with KEK v2!
    await pciVault!.stop();
    process.env['PANOPTES_PCI_KMS_KEY_VERSION'] = '2';
    process.env['PANOPTES_PCI_KEK_RING_JSON'] = JSON.stringify({ '1': KEK_V1_HEX, '2': KEK_V2_HEX });
    pciVault = await startPciTokenizationVaultDaemon({
      port: 0,
      host: '127.0.0.1',
      serviceAuthToken: PCI_SERVICE_TOKEN,
      masterKek: KEK_V2_HEX,
      keyVersion: 2,
      pgConnectionString: DB_URL,
      disableDiskStore: true,
      vposConfig: {
        gatewayUrl: `http://127.0.0.1:${vposPort}/vpos`,
        apiKey: 'w6-vpos-api-key',
      },
    });
    const chargeAfterRestart = await httpRequest(pciVault.url, '/api/pci/authorize-and-charge', {
      method: 'POST',
      headers: { 'x-pci-service-token': PCI_SERVICE_TOKEN },
      body: {
        tenantId: tenantUuid,
        token: persistedToken,
        amount: '100.00',
        currency: 'TRY',
        merchantTransactionRef: `W6-RESTART-${suf}`,
      },
    });
    expect(chargeAfterRestart.status, `chargeAfterRestart=${chargeAfterRestart.text}`).toBe(200);
    expect(chargeAfterRestart.json?.['success']).toBe(true);

    // Verify UI client script renders hosted tokenization, in-room order, and multi-deed contract filter wiring
    const guestScript = getHospitalityInteractiveClientScript('guest-superapp');
    expect(guestScript).toContain('/api/superapp/payments/hosted-session');
    expect(guestScript).toContain('/api/superapp/in-room-order');
    expect(guestScript).toContain('owner-contract-filter-select');
  });
});
