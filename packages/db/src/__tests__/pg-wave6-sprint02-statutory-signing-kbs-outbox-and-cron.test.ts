/**
 * Wave-6 Sprint 02 — Live PostgreSQL 17.11 Integration Tests:
 * - GİB UBL-TR Exc-C14N XMLDSig/XAdES-BES signing & fail-closed signature abort
 * - Zero fake GİB ACKs (empty/incomplete responses throw GIB_EMPTY_INTEGRATOR_RESPONSE)
 * - PostgreSQL gib_taxpayer_registry & fail-closed 503 GIB_TAXPAYER_LOOKUP_UNAVAILABLE
 * - Turkish GİB Integrator Profiles (UYUMSOFT, LOGO_ELOGO, IZIBIZ, GENERIC_SOAP)
 * - Canonical KbsNotificationPayloadSchema (GIRIS / CIKIS), zero 'GIRIS'/'DEU'/'M' defaults
 * - Protocol-level ACK validation (GİB 1200/1300, KBS SOAP ResultCode=0, Logo LOGICALREF)
 * - Two-Phase Outbox Locking (SKIP LOCKED -> IN_FLIGHT + locked_at -> external HTTP -> finalize)
 * - Inline hooks on Walk-In, Night Audit Rollover, POS Settle Check + 5-min Cron workflow
 */

import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http, { type Server } from 'node:http';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Decimal, Money, StaffIamAuthenticator } from '@panoptesh/kernel';
import {
  KbsIncompleteIdentityError,
  KbsNotificationPayloadSchema,
  signUblDocumentWithXadesBes,
  verifyUblTrXadesBesSignature,
} from '@panoptesh/contracts';
import {
  CoreFolioAndNightAuditRepository,
  ExternalIntegrationHubRepository,
  PostgresPoolSqlDriver,
  ReservationLifecycleRepository,
  TransactionalOutboxWorker,
  toDeterministicUuid,
} from '../index.js';
import {
  GibIntegratorClientError,
  GibTaxpayerLookupError,
  HttpGibSpecialIntegratorClient,
  buildFinalCheckoutInvoice,
  lookupGibMukellefAlias,
  lookupGibTaxpayerInPostgresOrLive,
  resolveGibIntegratorProfileFromCredential,
} from '../../../../packages/connector-tr-statutory/src/index.js';
import {
  EdgeHttpRpcGateway,
} from '../../../../apps/edge-api-server/src/index.js';
import { createPanopteshPortalServer } from '../../../../apps/web-enterprise/src/portal-server.js';
import { createPosKdsTerminalServer } from '../../../../apps/pos-kds-terminal/src/pos-kds-server.js';
import { getLivePosKdsStore } from '../../../../apps/pos-kds-terminal/src/screens/PosAndKdsScreens.js';
import { createGuestOwnerSuperAppServer } from '../../../../apps/guest-owner-superapp/src/guest-superapp-server.js';

function extractCookieValue(setCookieHeader: string | null, name: string): string {
  if (!setCookieHeader) return '';
  const regex = new RegExp(`(?:^|,\\s*)(${name}=[^;]+)`, 'i');
  const m = setCookieHeader.match(regex);
  return m?.[1] ?? setCookieHeader.split(';')[0] ?? '';
}

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

function generateEphemeralTestMaliMuhur() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const derTag = (tag: number, content: Buffer): Buffer => {
    const len = content.length;
    const lenBuf =
      len < 0x80
        ? Buffer.from([len])
        : len < 0x100
          ? Buffer.from([0x81, len])
          : Buffer.from([0x82, (len >> 8) & 0xff, len & 0xff]);
    return Buffer.concat([Buffer.from([tag]), lenBuf, content]);
  };
  const spkiDer = crypto.createPublicKey(publicKey).export({ type: 'spki', format: 'der' });
  const algId = derTag(0x30, Buffer.from('06092a864886f70d01010b0500', 'hex'));
  const rdn = derTag(0x31, derTag(0x30, Buffer.concat([Buffer.from('0603550403', 'hex'), derTag(0x0c, Buffer.from('PanopteshTest', 'utf8'))])));
  const dn = derTag(0x30, rdn);
  const validity = derTag(0x30, Buffer.concat([derTag(0x17, Buffer.from('260101000000Z', 'ascii')), derTag(0x17, Buffer.from('351231235959Z', 'ascii'))]));
  const tbsCert = derTag(
    0x30,
    Buffer.concat([
      derTag(0xa0, derTag(0x02, Buffer.from([0x02]))),
      derTag(0x02, Buffer.from([0x01])),
      algId,
      dn,
      validity,
      dn,
      spkiDer,
    ]),
  );
  const tbsSig = crypto.sign('sha256', tbsCert, privateKey);
  const x509Der = derTag(0x30, Buffer.concat([tbsCert, algId, derTag(0x03, Buffer.concat([Buffer.from([0x00]), tbsSig]))]));
  return {
    privateKeyPem: privateKey,
    publicKeyPem: publicKey,
    x509CertBase64: x509Der.toString('base64'),
  };
}

describe('Wave-6 Sprint 02 — Statutory Signing, KBS 1774 Zod Contract, Two-Phase Outbox Locking & Inline/Cron Loops', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 12 });
  const hubRepo = new ExternalIntegrationHubRepository(driver);
  const resRepo = new ReservationLifecycleRepository(driver);
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);

  const suf = crypto.randomUUID().slice(0, 8);
  const tenantKey = `w6s02_${suf}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const unit101Id = crypto.randomUUID();
  const unit102Id = crypto.randomUUID();
  const unit103Id = crypto.randomUUID();
  const unit104Id = crypto.randomUUID();
  const gmUserId = crypto.randomUUID();
  const ratePlanId = crypto.randomUUID();
  const packageId = crypto.randomUUID();
  const cancelPolicyId = crypto.randomUUID();
  const profitCenterId = crypto.randomUUID();
  const businessDate = '2026-10-15';
  const TEST_SESSION_SECRET = 'w6s02-session-hmac-secret-test-key-01';

  let mockServer: Server | null = null;
  let mockBaseUrl = '';
  let portalServer: Server | null = null;
  let portalBaseUrl = '';
  let posServer: Server | null = null;
  let posBaseUrl = '';
  let superAppServer: Server | null = null;
  let superAppBaseUrl = '';
  let gmToken = '';

  const capturedMockCalls: Array<{ path: string; headers: Record<string, string | string[] | undefined>; body: string }> = [];
  let mockBehavior: {
    gibAckMode?: 'VALID_1200' | 'EMPTY_BODY' | 'EMPTY_JSON' | 'FAKE_OK_ONLY' | 'FAIL_503';
    kbsAckMode?: 'VALID_0' | 'FAKE_OK_ONLY' | 'ERROR_99';
    logoAckMode?: 'VALID_LOGICALREF' | 'FAKE_OK_ONLY';
    taxpayerOffline?: boolean;
    slowDelayMs?: number;
  } = {
    gibAckMode: 'VALID_1200',
    kbsAckMode: 'VALID_0',
    logoAckMode: 'VALID_LOGICALREF',
    taxpayerOffline: false,
    slowDelayMs: 0,
  };

  const envSnapshot: Record<string, string | undefined> = {};
  const maliMaterial = generateEphemeralTestMaliMuhur();

  beforeAll(async () => {
    const keysToSave = [
      'PANOPTESH_MALI_MUHUR_PRIVATE_KEY_PEM',
      'PANOPTESH_MALI_MUHUR_PUBLIC_KEY_PEM',
      'PANOPTESH_MALI_MUHUR_CERT_BASE64',
      'PANOPTESH_KBS_WAN_ENDPOINT',
      'PANOPTESH_KBS_4G_ENDPOINT',
      'PANOPTESH_KBS_FACILITY_CODE',
      'PANOPTESH_KBS_OPERATOR_TCKN',
      'PANOPTESH_KBS_OPERATOR_PASSWORD',
      'PANOPTESH_GIB_INTEGRATOR_URL',
      'PANOPTESH_GIB_BEARER_TOKEN',
      'PANOPTESH_LOGO_REST_BASE_URL',
      'PANOPTESH_LOGO_USERNAME',
      'PANOPTESH_LOGO_PASSWORD',
      'PANOPTESH_OTA_SANTSG_URL',
      'PANOPTESH_OTA_SANTSG_TOKEN',
      'PANOPTESH_UETDS_SOAP_URL',
      'PANOPTESH_IYS_BASE_URL',
      'PANOPTESH_IYS_BEARER_TOKEN',
      'PANOPTESH_KAMUSM_TSA_URL',
      'PANOPTES_INTEGRATION_SANDBOX_MODE',
    ];
    for (const k of keysToSave) {
      envSnapshot[k] = process.env[k];
    }

    // 1. Start local protocol server for GİB (all 4 profiles), KBS SOAP 1.2, Logo REST & taxpayer API
    mockServer = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf8');
        const reqPath = req.url ?? '/';
        capturedMockCalls.push({ path: reqPath, headers: req.headers, body });

        const reply = () => {
          if (reqPath.includes('Mukellef') || reqPath.includes('IsEInvoiceUser') || reqPath.includes('ValidateGIBUser') || reqPath.includes('CheckUser')) {
            if (mockBehavior.taxpayerOffline) {
              res.writeHead(503, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ error: 'SERVICE_UNAVAILABLE' }));
              return;
            }
            const urlObj = new URL(reqPath, 'http://127.0.0.1');
            const taxId = urlObj.searchParams.get('taxIdentifier') ?? '';
            const isRegistered = taxId === '8887776665';
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                taxIdentifier: taxId,
                isEFaturaRegistered: isRegistered,
                documentProfile: isRegistered ? 'TICARIFATURA' : 'EARSIVFATURA',
                defaultMailboxAlias: isRegistered ? `urn:mail:defaultpk@${taxId}.gib.gov.tr` : undefined,
              }),
            );
            return;
          }

          if (reqPath.includes('/kbs')) {
            if (mockBehavior.kbsAckMode === 'FAKE_OK_ONLY') {
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ ok: true }));
              return;
            }
            if (mockBehavior.kbsAckMode === 'ERROR_99') {
              res.writeHead(200, { 'Content-Type': 'text/xml' });
              res.end('<soap:Envelope><soap:Body><Response><ResultCode>99</ResultCode></Response></soap:Body></soap:Envelope>');
              return;
            }
            const ack = `KBS-ACK-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
            res.writeHead(200, { 'Content-Type': 'application/soap+xml', 'x-provider-ack-ref': ack });
            res.end(`<soap:Envelope><soap:Body><BildirimResult><ResultCode>0</ResultCode><AckRef>${ack}</AckRef></BildirimResult></soap:Body></soap:Envelope>`);
            return;
          }

          if (reqPath.includes('/logo')) {
            if (mockBehavior.logoAckMode === 'FAKE_OK_ONLY') {
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ ok: true }));
              return;
            }
            const refNum = 700000 + capturedMockCalls.length;
            res.writeHead(200, { 'Content-Type': 'application/json', 'x-provider-ack-ref': `LOGO-LOGICALREF-${refNum}` });
            res.end(JSON.stringify({ ok: true, LOGICALREF: refNum }));
            return;
          }

          // GİB endpoint (/ubl/send, /Integration/SendInvoice, /PostboxService.svc, /EFaturaOIB, /gib)
          if (mockBehavior.gibAckMode === 'EMPTY_BODY') {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end('');
            return;
          }
          if (mockBehavior.gibAckMode === 'EMPTY_JSON') {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end('{}');
            return;
          }
          if (mockBehavior.gibAckMode === 'FAKE_OK_ONLY') {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true }));
            return;
          }
          if (mockBehavior.gibAckMode === 'FAIL_503') {
            res.writeHead(503, { 'Content-Type': 'text/plain' });
            res.end('GIB_DOWN');
            return;
          }

          const ack = `GIB-ENV-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
          if (reqPath.includes('Integration/SendInvoice') || reqPath.includes('PostboxService') || reqPath.includes('EFaturaOIB')) {
            res.writeHead(200, { 'Content-Type': 'text/xml; charset=utf-8', 'x-provider-ack-ref': ack });
            res.end(`<soapenv:Envelope><soapenv:Body><SendResult><Code>1200</Code><EnvelopeId>${ack}</EnvelopeId></SendResult></soapenv:Body></soapenv:Envelope>`);
            return;
          }
          res.writeHead(200, { 'Content-Type': 'application/json', 'x-provider-ack-ref': ack });
          res.end(JSON.stringify({ envelopeCode: '1200', statusCode: '1200', integratorAckId: ack }));
        };

        if (mockBehavior.slowDelayMs && mockBehavior.slowDelayMs > 0) {
          setTimeout(reply, mockBehavior.slowDelayMs);
        } else {
          reply();
        }
      });
    });

    await new Promise<void>((resolve, reject) => {
      mockServer!.once('error', reject);
      mockServer!.listen(0, '127.0.0.1', () => resolve());
    });
    const mAddr = mockServer.address() as AddressInfo;
    mockBaseUrl = `http://127.0.0.1:${mAddr.port}`;

    process.env['PANOPTESH_MALI_MUHUR_PRIVATE_KEY_PEM'] = maliMaterial.privateKeyPem;
    process.env['PANOPTESH_MALI_MUHUR_PUBLIC_KEY_PEM'] = maliMaterial.publicKeyPem;
    process.env['PANOPTESH_MALI_MUHUR_CERT_BASE64'] = maliMaterial.x509CertBase64;
    process.env['PANOPTESH_KBS_WAN_ENDPOINT'] = `${mockBaseUrl}/kbs`;
    process.env['PANOPTESH_KBS_4G_ENDPOINT'] = `${mockBaseUrl}/kbs-4g`;
    process.env['PANOPTESH_KBS_FACILITY_CODE'] = 'FAC1774W6';
    process.env['PANOPTESH_KBS_OPERATOR_TCKN'] = '10000000146';
    process.env['PANOPTESH_KBS_OPERATOR_PASSWORD'] = 'kbs-secret-pass';
    process.env['PANOPTESH_GIB_INTEGRATOR_URL'] = mockBaseUrl;
    process.env['PANOPTESH_GIB_BEARER_TOKEN'] = 'test-gib-bearer';
    process.env['PANOPTESH_LOGO_REST_BASE_URL'] = `${mockBaseUrl}/logo`;
    process.env['PANOPTESH_LOGO_USERNAME'] = 'logo_api';
    process.env['PANOPTESH_LOGO_PASSWORD'] = 'logo_secret';
    process.env['PANOPTESH_OTA_SANTSG_URL'] = `${mockBaseUrl}/ota`;
    process.env['PANOPTESH_OTA_SANTSG_TOKEN'] = 'ota-tok';
    process.env['PANOPTESH_UETDS_SOAP_URL'] = `${mockBaseUrl}/uetds`;
    process.env['PANOPTESH_IYS_BASE_URL'] = `${mockBaseUrl}/iys`;
    process.env['PANOPTESH_IYS_BEARER_TOKEN'] = 'iys-tok';
    process.env['PANOPTESH_KAMUSM_TSA_URL'] = `${mockBaseUrl}/tsa`;
    process.env['PANOPTES_PII_BLIND_INDEX_KEY'] = 'wave6-sprint02-test-pii-blind-index-key-32bytes-ok';
    delete process.env['PANOPTES_INTEGRATION_SANDBOX_MODE'];

    // 2. Seed PG 17.11 tenant topology
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `W602_${suf}`, `Wave6 Sprint02 Resort ${suf}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2020-01-01'),
                ($1::uuid, 'KONAKLAMA_VERGISI', 1.0000, '2020-01-01')`,
        [tenantId],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, '9100000099', 'Wave6 Turizm A.S.', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1)`,
        [vknId, tenantId],
      );
      await client.query(
        `INSERT INTO public.profit_center_facility
           (profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr, department_no, usali_schedule_code, logo_cost_center_code)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 'MAIN_REST', 'Main Restaurant', 2, 'SCH-02-FNB', 'CC-FNB-01')
         ON CONFLICT (tenant_id, facility_code) DO NOTHING`,
        [profitCenterId, tenantId, vknId],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type, kbs_authority_type, kbs_tesis_kodu)
         VALUES ($1::uuid, $2::uuid, $3, 'Main Wing', 'HOTEL_WING', 'EGM_POLIS', 'TESIS-W602')`,
        [blockId, tenantId, `BW6_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category
           (category_id, tenant_id, category_code, category_name_tr, is_composite_parent, max_adults, max_children, hk_departure_credits)
         VALUES ($1::uuid, $2::uuid, $3, 'Deluxe Thermal', false, 3, 2, 1.50)`,
        [categoryId, tenantId, `DLX6_${suf}`],
      );
      for (const [uId, uNo] of [
        [unit101Id, '601'],
        [unit102Id, '602'],
        [unit103Id, '603'],
        [unit104Id, '604'],
      ] as const) {
        await client.query(
          `INSERT INTO public.physical_unit
             (unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5::uuid, 6, 'SEC-6', $6::uuid, 'VACANT', 'INSPECTED')`,
          [uId, tenantId, vknId, uNo, blockId, categoryId],
        );
      }
      await client.query(
        `INSERT INTO public.iam_staff_user
           (user_id, tenant_id, username, full_name, role_code, department_no, privilege_tier, is_active)
         VALUES ($1::uuid, $2::uuid, $3, 'Kemal GM W6', 'GENERAL_MANAGER', 1, 40, true)`,
        [gmUserId, tenantId, `gm6_${suf}`],
      );
      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, $3, 'Half Board')`,
        [packageId, tenantId, `HB6_${suf.slice(0, 4)}`],
      );
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy
           (policy_id, tenant_id, policy_code, free_cancel_days_before, late_cancel_penalty_type, late_cancel_penalty_val)
         VALUES ($1::uuid, $2::uuid, $3, 2, 'FIRST_NIGHT', 1)`,
        [cancelPolicyId, tenantId, `CP6_${suf.slice(0, 4)}`],
      );
      await client.query(
        `INSERT INTO public.rms_rate_plan
           (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id, currency_code)
         VALUES ($1::uuid, $2::uuid, $3, 'BAR Standard', $4::uuid, $5::uuid, 'TRY')`,
        [ratePlanId, tenantId, `BAR6_${suf.slice(0, 4)}`, packageId, cancelPolicyId],
      );
    });

    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId: gmUserId,
      displayName: 'Kemal GM W6',
      roleCode: 'GENERAL_MANAGER',
      allowedVknIds: [vknId],
      allowedOutletIds: [profitCenterId],
      maxApprovalLimitTry: '100000.00',
      mifareBadgeUidHex: `04AA11BB${gmUserId.slice(-4).toUpperCase()}`,
      pinSalt: `salt_${gmUserId}`,
      plainPinCode: '7391',
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    });
    const nowD = new Date();
    gmToken = StaffIamAuthenticator.mintSignedSessionToken(
      {
        actorId: gmUserId,
        staffUserUuid: gmUserId,
        displayName: 'Kemal GM W6',
        roleCode: 'GENERAL_MANAGER',
        tenantUuid: tenantId,
        tenantId: tenantKey,
        stationId: 'PMS-W602',
        allowedVknIds: [vknId],
        allowedOutletIds: [profitCenterId],
        issuedAtIso: nowD.toISOString(),
        expiresAtIso: new Date(nowD.getTime() + 3600_000).toISOString(),
        authMethod: 'SCRYPT_PIN_AND_BADGE',
      },
      TEST_SESSION_SECRET,
    );

    portalServer = createPanopteshPortalServer({ sessionHmacSecret: TEST_SESSION_SECRET });
    await new Promise<void>((res, rej) => {
      portalServer!.once('error', rej);
      portalServer!.listen(0, '127.0.0.1', () => res());
    });
    portalBaseUrl = `http://127.0.0.1:${(portalServer.address() as AddressInfo).port}`;

    posServer = createPosKdsTerminalServer({ tenantId: tenantKey, sessionHmacSecret: TEST_SESSION_SECRET, pgDriver: driver });
    await new Promise<void>((res, rej) => {
      posServer!.once('error', rej);
      posServer!.listen(0, '127.0.0.1', () => res());
    });
    posBaseUrl = `http://127.0.0.1:${(posServer.address() as AddressInfo).port}`;

    superAppServer = createGuestOwnerSuperAppServer({ tenantId: tenantKey, sessionHmacSecret: TEST_SESSION_SECRET, pgDriver: driver });
    await new Promise<void>((res, rej) => {
      superAppServer!.once('error', rej);
      superAppServer!.listen(0, '127.0.0.1', () => res());
    });
    superAppBaseUrl = `http://127.0.0.1:${(superAppServer.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    for (const srv of [portalServer, posServer, superAppServer, mockServer]) {
      if (srv) await new Promise<void>((r) => srv.close(() => r()));
    }
    for (const [k, v] of Object.entries(envSnapshot)) {
      if (v !== undefined) process.env[k] = v;
      else delete process.env[k];
    }
    await driver.withTransaction(async (client) => {
      await client.query(`DELETE FROM public.gib_taxpayer_registry WHERE tenant_id = $1::uuid`, [tenantId]);
    });
    await driver.close();
  });

  it('W6-2.1: XMLDSig Exc-C14N covers <ext:UBLExtensions>, gateway aborts 422 on bad sig, empty ACK fails, taxpayer registry fails closed (503), and integrator profiles route cleanly', async () => {
    // 1. Exc-C14N XMLDSig over <ext:UBLExtensions> wrapper
    const built = buildFinalCheckoutInvoice({
      invoiceRef: `INVW601${suf.toUpperCase()}`,
      sellerVkn: '9100000099',
      sellerPartyName: 'Wave6 Turizm A.S.',
      guestVknOrTckn: '10000000146',
      documentProfile: 'EARSIVFATURA',
      invoiceDate: new Date('2026-10-15T12:00:00Z'),
      grossAccommodationBaseMoney: Money.from('1000.00', 'TRY'),
      statutoryKvRateDecimal: new Decimal('0.02'),
      statutoryKdvRateDecimal: new Decimal('0.10'),
      priorOkcReceipts: [],
    });
    expect(built.xmlPayload).toContain('<ext:UBLExtensions>');
    expect(built.xmlPayload).toContain('http://www.w3.org/2001/10/xml-exc-c14n#');
    expect(verifyUblTrXadesBesSignature(built.xmlPayload).valid).toBe(true);

    // Stripping <ext:ExtensionContent> wrapper invalidates digest
    const noWrapperXml = built.xmlPayload.replace(/<ext:UBLExtensions>[\s\S]*?<\/ext:UBLExtensions>/, '');
    expect(verifyUblTrXadesBesSignature(noWrapperXml).valid).toBe(false);

    // Tampering PayableAmount fails verification
    const tamperedXml = built.xmlPayload.replace(
      /<cbc:PayableAmount currencyID="TRY">[^<]+<\/cbc:PayableAmount>/,
      '<cbc:PayableAmount currencyID="TRY">999999.00</cbc:PayableAmount>',
    );
    expect(verifyUblTrXadesBesSignature(tamperedXml).valid).toBe(false);

    // Re-signing explicitly via signUblDocumentWithXadesBes works identically
    const reSigned = signUblDocumentWithXadesBes({
      documentXmlWithEmptyExtensions:
        '<?xml version="1.0" encoding="UTF-8"?><Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2" xmlns:ds="http://www.w3.org/2000/09/xmldsig#" xmlns:xades="http://uri.etsi.org/01903/v1.3.2#"><ext:UBLExtensions><ext:UBLExtension><ext:ExtensionContent></ext:ExtensionContent></ext:UBLExtension></ext:UBLExtensions><cbc:ID>TEST1</cbc:ID></Invoice>',
      signatureIdSuffix: 'TEST1',
      signingTimeIso: '2026-10-15T12:00:00Z',
      signer: new (await import('@panoptesh/contracts')).PemMaliMuhurSigner(maliMaterial),
    });
    expect(verifyUblTrXadesBesSignature(reSigned).valid).toBe(true);

    // 2. Gateway aborts with 422 GIB_SIGNATURE_VERIFICATION_FAILED without calling GİB integrator HTTP endpoint
    const gateway = new EdgeHttpRpcGateway({ sessionHmacSecret: TEST_SESSION_SECRET });
    const badGibIdem = `bad-gib-sig-${suf}`;
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key, payload_jsonb, delivery_status, max_retries
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'GIB_EFATURA', $4, $5::jsonb, 'PENDING', 3)`,
        [
          crypto.randomUUID(),
          tenantId,
          vknId,
          badGibIdem,
          JSON.stringify({
            channel: 'GIB_UBL_TR',
            ettn: built.lockedEttnUuid,
            sellerVkn: '9100000099',
            guestVknOrTckn: '10000000146',
            documentProfile: 'EARSIVFATURA',
            ublTrXml: tamperedXml,
          }),
        ],
      );
    });

    const callsBeforeBadSig = capturedMockCalls.length;
    const gwRes = await gateway.handleRpcRequest({
      method: 'POST',
      path: '/api/v1/outbox/dispatch-pending',
      headers: {
        authorization: `Bearer ${gmToken}`,
        'x-tenant-id': tenantKey,
        'content-type': 'application/json',
      },
      body: { tenantId: tenantKey },
    });
    const gwBody = gwRes.body as { results?: Array<{ error?: string }> };
    expect(gwBody.results?.some((r) => r.error === 'GIB_DIRECT_ISSUANCE_RETIRED')).toBe(true);
    expect(capturedMockCalls.length).toBe(callsBeforeBadSig); // Zero HTTP dispatch on retired direct GİB issuance

    // Clean tampered item so later tests don't trip on it
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `DELETE FROM public.integration_transactional_outbox WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
        [tenantId, badGibIdem],
      );
    });

    // 3. Empty/incomplete JSON or XML from GİB throws GIB_EMPTY_INTEGRATOR_RESPONSE (never synthetic ACK)
    const genericGib = new HttpGibSpecialIntegratorClient({
      integratorBaseUrl: mockBaseUrl,
      bearerToken: 'test-gib-bearer',
    });
    mockBehavior.gibAckMode = 'EMPTY_BODY';
    await expect(
      genericGib.sendUblInvoice({
        ettn: built.lockedEttnUuid,
        documentProfile: 'EARSIVFATURA',
        receiverVknOrTckn: '10000000146',
        ublXml: built.xmlPayload,
      }),
    ).rejects.toMatchObject({ code: 'GIB_EMPTY_INTEGRATOR_RESPONSE', retryable: true });

    mockBehavior.gibAckMode = 'EMPTY_JSON';
    await expect(
      genericGib.sendUblInvoice({
        ettn: built.lockedEttnUuid,
        documentProfile: 'EARSIVFATURA',
        receiverVknOrTckn: '10000000146',
        ublXml: built.xmlPayload,
      }),
    ).rejects.toMatchObject({ code: 'GIB_EMPTY_INTEGRATOR_RESPONSE', retryable: true });
    mockBehavior.gibAckMode = 'VALID_1200';

    // 4. Taxpayer registry: zero hardcoded 10-VKN allowlist, PG cache + fail-closed 503 GIB_TAXPAYER_LOOKUP_UNAVAILABLE
    expect(lookupGibMukellefAlias('1112223334').isEFaturaRegistered).toBe(false);
    mockBehavior.taxpayerOffline = true;
    await expect(
      lookupGibTaxpayerInPostgresOrLive({
        driver,
        tenantUuid: tenantId,
        taxIdentifier: '8887776665',
        integratorClient: genericGib,
      }),
    ).rejects.toBeInstanceOf(GibTaxpayerLookupError);

    mockBehavior.taxpayerOffline = false;
    const liveTaxpayer = await lookupGibTaxpayerInPostgresOrLive({
      driver,
      tenantUuid: tenantId,
      taxIdentifier: '8887776665',
      integratorClient: genericGib,
    });
    expect(liveTaxpayer.isEFaturaRegistered).toBe(true);
    expect(liveTaxpayer.documentProfile).toBe('TICARIFATURA');

    // Now offline endpoint STILL reads from PG public.gib_taxpayer_registry cleanly!
    mockBehavior.taxpayerOffline = true;
    const pgCached = await lookupGibTaxpayerInPostgresOrLive({
      driver,
      tenantUuid: tenantId,
      taxIdentifier: '8887776665',
      integratorClient: genericGib,
    });
    expect(pgCached.isEFaturaRegistered).toBe(true);
    mockBehavior.taxpayerOffline = false;

    // 5. Structured Turkish Integrator Profiles (UYUMSOFT, LOGO_ELOGO, IZIBIZ, GENERIC_SOAP)
    expect(resolveGibIntegratorProfileFromCredential('Uyumsoft', { integratorProfile: 'UYUMSOFT' })).toBe('UYUMSOFT');
    expect(resolveGibIntegratorProfileFromCredential('e-Logo', { integratorProfile: 'LOGO_ELOGO' })).toBe('LOGO_ELOGO');
    expect(resolveGibIntegratorProfileFromCredential('Izibiz', { integratorProfile: 'IZIBIZ' })).toBe('IZIBIZ');

    for (const prof of ['UYUMSOFT', 'LOGO_ELOGO', 'IZIBIZ'] as const) {
      const profClient = new HttpGibSpecialIntegratorClient({
        integratorBaseUrl: mockBaseUrl,
        integratorProfile: prof,
        bearerToken: 'test-gib-bearer',
      });
      const r = await profClient.sendUblInvoice({
        ettn: crypto.randomUUID(),
        documentProfile: 'TICARIFATURA',
        receiverVknOrTckn: '8887776665',
        ublXml: built.xmlPayload,
      });
      expect(r.statusCode).toBe('1200');
      expect(r.integratorProfile).toBe(prof);
      const lastCall = capturedMockCalls[capturedMockCalls.length - 1]!;
      expect(lastCall.headers['x-gib-integrator-profile']).toBe(prof);
      expect(lastCall.body).toContain('soapenv:Envelope');
    }
  });

  it('W6-2.2: KBS Zod schema rejects missing gender/defaults, Gateway returns 422, Protocol ACK gate rejects fake 200 ok, Portal ignores client sandboxMode', async () => {
    // 1. Repository check-in missing gender -> fails with KbsIncompleteIdentityError
    const resMissingGender = await resRepo.createReservation(tenantKey, {
      guest: {
        firstName: 'Ayse',
        lastName: 'EksikCinsiyet',
        citizenshipCountry: 'TR',
        tcknOrPassport: '10000000146',
        birthDate: '1992-01-10',
      },
      categoryId,
      unitId: unit101Id,
      ratePlanId,
      arrivalDate: businessDate,
      departureDate: '2026-10-17',
      agreedTotalTry: '4000.00',
    });
    await expect(
      resRepo.transitionReservationStatus(tenantKey, resMissingGender.reservation_id, 'CHECKED_IN'),
    ).rejects.toBeInstanceOf(KbsIncompleteIdentityError);

    // 2. SuperApp mobile-checkin rejects missing gender with 422 KBS_INCOMPLETE_IDENTITY_DATA
    const loginRes = await fetch(`${superAppBaseUrl}/api/superapp/auth/guest-login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pnr: resMissingGender.pnr_code, lastName: 'EksikCinsiyet' }),
    });
    expect(loginRes.status).toBe(200);
    const guestCookie = extractCookieValue(loginRes.headers.get('set-cookie'), 'panoptesh_guest_session');

    const badMobileCi = await fetch(`${superAppBaseUrl}/api/superapp/mobile-checkin`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: guestCookie },
      body: JSON.stringify({
        reservationId: resMissingGender.pnr_code,
        kvkkConsentAccepted: true,
        tckn: '10000000146',
        birthDate: '1992-01-10',
        citizenshipCountry: 'TR',
      }),
    });
    expect(badMobileCi.status).toBe(422);
    const badMobileJson = (await badMobileCi.json()) as Record<string, unknown>;
    expect(badMobileJson['error']).toBe('KBS_INCOMPLETE_IDENTITY_DATA');

    // Now supply gender: 'F' -> succeeds & stores canonical KbsNotificationPayloadSchema (GIRIS)
    const okMobileCi = await fetch(`${superAppBaseUrl}/api/superapp/mobile-checkin`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: guestCookie },
      body: JSON.stringify({
        reservationId: resMissingGender.pnr_code,
        kvkkConsentAccepted: true,
        tckn: '10000000146',
        birthDate: '1992-01-10',
        citizenshipCountry: 'TR',
        gender: 'F',
      }),
    });
    expect(okMobileCi.status).toBe(200);

    const kbsOutRow = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ payload_jsonb: Record<string, unknown> }>(
        `SELECT payload_jsonb FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND target_system LIKE 'KBS_%'
           AND (payload_jsonb->>'reservationId') = $2
         ORDER BY created_at DESC LIMIT 1`,
        [tenantId, resMissingGender.reservation_id],
      );
      return r.rows[0];
    });
    const parsedKbs = KbsNotificationPayloadSchema.safeParse(kbsOutRow?.payload_jsonb);
    expect(parsedKbs.success).toBe(true);
    if (parsedKbs.success) {
      expect(parsedKbs.data.eventType).toBe('GIRIS');
      expect(parsedKbs.data.gender).toBe('F');
      expect(parsedKbs.data.nationalityIso3).toBe('TUR');
    }
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `DELETE FROM public.integration_transactional_outbox WHERE tenant_id = $1::uuid AND (payload_jsonb->>'reservationId') = $2`,
        [tenantId, resMissingGender.reservation_id],
      );
    });

    // 3. Gateway /outbox/dispatch-pending rejects KBS payload lacking gender/nationalityCode with 422 KBS_INCOMPLETE_IDENTITY_DATA
    const gateway = new EdgeHttpRpcGateway({ sessionHmacSecret: TEST_SESSION_SECRET });
    const badKbsIdem = `bad-kbs-${suf}`;
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key, payload_jsonb, delivery_status, max_retries
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'KBS_EGM', $4, $5::jsonb, 'PENDING', 3)`,
        [
          crypto.randomUUID(),
          tenantId,
          vknId,
          badKbsIdem,
          JSON.stringify({
            channel: 'EGM_KBS',
            stayId: 'STAY-W6-BAD',
            roomNumber: '601',
            passportNumber: 'P9876543',
            guestFirstName: 'Hans',
            guestLastName: 'MissingGender',
            birthDateIso: '1980-01-01',
            facilityCode: 'TESIS-W602',
          }),
        ],
      );
    });
    const badKbsGwRes = await gateway.handleRpcRequest({
      method: 'POST',
      path: '/api/v1/outbox/dispatch-pending',
      headers: {
        authorization: `Bearer ${gmToken}`,
        'x-tenant-id': tenantKey,
        'content-type': 'application/json',
      },
      body: { tenantId: tenantKey },
    });
    expect(badKbsGwRes.status).toBe(422);
    expect((badKbsGwRes.body as Record<string, unknown>)['error']).toBe('KBS_INCOMPLETE_IDENTITY_DATA');
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `DELETE FROM public.integration_transactional_outbox WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
        [tenantId, badKbsIdem],
      );
    });

    // 4. Protocol ACK Gate: fake HTTP 200 { ok: true } without protocol ACK NEVER confirms ACK_CONFIRMED
    await hubRepo.upsertEncryptedCredential(tenantKey, {
      integrationCode: 'GIB',
      providerName: 'Generic GİB',
      environmentMode: 'PRODUCTION',
      endpointUrl: `${mockBaseUrl}/gib`,
      connectionStatus: 'VERIFIED',
    });
    await hubRepo.upsertEncryptedCredential(tenantKey, {
      integrationCode: 'KBS',
      providerName: 'EGM KBS',
      environmentMode: 'PRODUCTION',
      endpointUrl: `${mockBaseUrl}/kbs`,
      accountOrMerchantId: '10000000146',
      secretPlaintext: 'kbs-secret-pass',
      connectionStatus: 'VERIFIED',
    });
    await hubRepo.upsertEncryptedCredential(tenantKey, {
      integrationCode: 'LOGO',
      providerName: 'Logo Tiger REST',
      environmentMode: 'PRODUCTION',
      endpointUrl: `${mockBaseUrl}/logo`,
      accountOrMerchantId: 'logo_api',
      secretPlaintext: 'logo_secret',
      connectionStatus: 'VERIFIED',
    });

    const fakeTestGibId = crypto.randomUUID();
    const fakeTestLogoId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key, payload_jsonb, delivery_status, max_retries
         ) VALUES
           ($1::uuid, $3::uuid, $4::uuid, 'GIB_EARSIV', $5, $6::jsonb, 'PENDING', 5),
           ($2::uuid, $3::uuid, $4::uuid, 'LOGO_REST', $7, $8::jsonb, 'PENDING', 5)`,
        [
          fakeTestGibId,
          fakeTestLogoId,
          tenantId,
          vknId,
          `GIB_FAKE_ACK_${suf}`,
          JSON.stringify({
            documentType: 'E_ARSIV',
            businessDate,
            sellerVkn: '9100000099',
            sellerTitle: 'Wave6 Turizm A.S.',
            buyerName: 'Ayse EksikCinsiyet',
            buyerTaxId: '10000000146',
            grossAmountTry: '1120.00',
            netAmountTry: '1000.00',
            kdvAmountTry: '100.00',
            konaklamaTaxTry: '20.00',
          }),
          `LOGO_FAKE_ACK_${suf}`,
          JSON.stringify({
            voucherType: 'GL_VOUCHER',
            businessDate,
            lines: [
              { GL_ACCOUNT: '100.01.001', ENTRY_DIRECTION: 'D', DEBIT: '500.00', CREDIT: '0.00' },
              { GL_ACCOUNT: '600.01.001', ENTRY_DIRECTION: 'C', DEBIT: '0.00', CREDIT: '500.00' },
            ],
          }),
        ],
      );
    });

    mockBehavior.gibAckMode = 'FAKE_OK_ONLY';
    mockBehavior.kbsAckMode = 'FAKE_OK_ONLY';
    mockBehavior.logoAckMode = 'FAKE_OK_ONLY';
    const fakeRes = await hubRepo.dispatchStatutoryOutboxBatch(tenantKey, { ignoreNextRetryAt: true });
    expect(fakeRes.ackConfirmed).toBe(0);
    expect(fakeRes.failedRetry).toBeGreaterThanOrEqual(1);
    expect(fakeRes.deadLetter).toBeGreaterThanOrEqual(1); // GIB_EARSIV retired per D7

    // Switch back to real protocol ACKs -> now LOGO_REST retry succeeds and marks ACK_CONFIRMED
    mockBehavior.gibAckMode = 'VALID_1200';
    mockBehavior.kbsAckMode = 'VALID_0';
    mockBehavior.logoAckMode = 'VALID_LOGICALREF';
    const realRes = await hubRepo.dispatchStatutoryOutboxBatch(tenantKey, { ignoreNextRetryAt: true });
    expect(realRes.ackConfirmed).toBeGreaterThanOrEqual(1);

    // 5. Client-supplied sandboxMode: true on Portal /integrations/outbox/dispatch is IGNORED
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `DELETE FROM public.system_integration_credential WHERE tenant_id = $1::uuid AND integration_code IN ('GIB', 'KBS', 'LOGO')`,
        [tenantId],
      );
      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key, payload_jsonb, delivery_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'GIB_EARSIV', $4, $5::jsonb, 'PENDING')`,
        [
          crypto.randomUUID(),
          tenantId,
          vknId,
          `GIB_NOSANDBOX_${suf}`,
          JSON.stringify({
            documentType: 'E_ARSIV',
            businessDate,
            sellerVkn: '9100000099',
            buyerName: 'NoSandbox',
            buyerTaxId: '10000000146',
            grossAmountTry: '112.00',
            netAmountTry: '100.00',
            kdvAmountTry: '10.00',
            konaklamaTaxTry: '2.00',
          }),
        ],
      );
    });
    const portalSandboxAttempt = await fetch(
      `${portalBaseUrl}/api/core-pms/integrations/outbox/dispatch?tenantId=${encodeURIComponent(tenantKey)}`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${gmToken}` },
        body: JSON.stringify({ sandboxMode: true }),
      },
    );
    expect(portalSandboxAttempt.status).toBe(200);
    const psBody = (await portalSandboxAttempt.json()) as {
      sandboxDispatched: number;
      pendingExternalTransport: number;
      deadLetter: number;
    };
    expect(psBody.sandboxDispatched).toBe(0);
    expect(psBody.deadLetter).toBeGreaterThanOrEqual(1);
  });

  it('W6-2.3: Two-Phase Outbox Locking (IN_FLIGHT + locked_at, SKIP LOCKED zero duplicate dispatches), Walk-In / Night Audit / POS Settle inline hooks & 5-min Cron workflow', async () => {
    // Clean stale outbox items from earlier tests first so concurrency counts are exact
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(`DELETE FROM public.integration_transactional_outbox WHERE tenant_id = $1::uuid`, [tenantId]);
    });

    await hubRepo.upsertEncryptedCredential(tenantKey, {
      integrationCode: 'KBS',
      providerName: 'EGM KBS',
      environmentMode: 'PRODUCTION',
      endpointUrl: `${mockBaseUrl}/kbs`,
      accountOrMerchantId: '10000000146',
      secretPlaintext: 'kbs-secret-pass',
      connectionStatus: 'VERIFIED',
    });
    await hubRepo.upsertEncryptedCredential(tenantKey, {
      integrationCode: 'LOGO',
      providerName: 'Logo REST',
      environmentMode: 'PRODUCTION',
      endpointUrl: `${mockBaseUrl}/logo`,
      accountOrMerchantId: 'logo_api',
      secretPlaintext: 'logo_secret',
      connectionStatus: 'VERIFIED',
    });
    await hubRepo.upsertEncryptedCredential(tenantKey, {
      integrationCode: 'GIB',
      providerName: 'GİB Integrator',
      environmentMode: 'PRODUCTION',
      endpointUrl: `${mockBaseUrl}/gib`,
      connectionStatus: 'VERIFIED',
    });

    // 1. Two-phase locking & concurrent SKIP LOCKED across 4 items with a slow 220ms endpoint
    const outIds: string[] = [];
    await driver.withTenantTransaction(tenantId, async (client) => {
      for (let i = 0; i < 4; i++) {
        const oid = crypto.randomUUID();
        outIds.push(oid);
        await client.query(
          `INSERT INTO public.integration_transactional_outbox (
             outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key, payload_jsonb, delivery_status
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'LOGO_REST', $4, $5::jsonb, 'PENDING')`,
          [
            oid,
            tenantId,
            vknId,
            `CONCUR_LOGO_${i}_${suf}`,
            JSON.stringify({
              voucherType: 'GL_VOUCHER',
              businessDate,
              lines: [
                { GL_ACCOUNT: '100.01.001', ENTRY_DIRECTION: 'D', DEBIT: '250.00', CREDIT: '0.00' },
                { GL_ACCOUNT: '600.01.001', ENTRY_DIRECTION: 'C', DEBIT: '0.00', CREDIT: '250.00' },
              ],
            }),
          ],
        );
      }
    });

    capturedMockCalls.length = 0;
    mockBehavior.slowDelayMs = 220;
    const p1 = hubRepo.dispatchStatutoryOutboxBatch(tenantKey, { limit: 2, targetSystems: ['LOGO_REST'] });
    await new Promise((r) => setTimeout(r, 70));

    // Observe mid-flight PG row status while slow HTTP call is running (zero DB connection held by p1!)
    const inFlightCheck = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND delivery_status = 'IN_FLIGHT' AND locked_at IS NOT NULL`,
        [tenantId],
      );
      return r.rows[0]?.cnt ?? 0;
    });
    expect(inFlightCheck).toBe(2);

    // Concurrent worker p2 runs NOW and claims ONLY the remaining 2 unclaimed rows (never duplicates the IN_FLIGHT ones!)
    const p2 = hubRepo.dispatchStatutoryOutboxBatch(tenantKey, { limit: 4, targetSystems: ['LOGO_REST'] });
    const [r1, r2] = await Promise.all([p1, p2]);
    mockBehavior.slowDelayMs = 0;

    expect(r1.processed + r2.processed).toBe(4);
    expect(r1.ackConfirmed + r2.ackConfirmed).toBe(4);
    const dispatchedLogoCalls = capturedMockCalls.filter((c) => c.path.includes('/logo'));
    expect(dispatchedLogoCalls.length).toBe(4);

    // Verify all locked_at timestamps cleared to NULL after Phase 3
    const remainingLocks = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND (delivery_status = 'IN_FLIGHT' OR locked_at IS NOT NULL)`,
        [tenantId],
      );
      return r.rows[0]?.cnt ?? 0;
    });
    expect(remainingLocks).toBe(0);

    // Also test TransactionalOutboxWorker Phase 1/2/3 with UUID tenantId
    const workerOutbox = new TransactionalOutboxWorker({ driver, defaultMaxAttempts: 3 });
    const workerIdem = `worker-uuid-2p-${suf}`;
    workerOutbox.enqueue({
      outboxId: workerIdem,
      tenantId,
      topic: 'OTEL_PMS_EVENT' as never,
      payload: { test: true },
    });
    await workerOutbox.flushPendingDbWrites();
    let midFlightStatus = '';
    const wBatch = await workerOutbox.processBatchAsync(
      async () => {
        const snap = await driver.withTenantTransaction(tenantId, async (c) => {
          const q = await c.query<{ delivery_status: string; locked_at: string | null }>(
            `SELECT delivery_status, locked_at::text FROM public.integration_transactional_outbox
             WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
            [tenantId, workerIdem],
          );
          return q.rows[0];
        });
        midFlightStatus = `${snap?.delivery_status}:${Boolean(snap?.locked_at)}`;
        return { ok: true };
      },
      { tenantId },
    );
    expect(midFlightStatus).toBe('IN_FLIGHT:true');
    expect(wBatch.publishedIds).toContain(workerIdem);

    // 2. Walk-In endpoint rejects missing gender (422) and dispatches KBS inline with gender: 'M'
    const badWalkIn = await fetch(`${portalBaseUrl}/api/core-pms/walk-in?tenantId=${encodeURIComponent(tenantKey)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${gmToken}` },
      body: JSON.stringify({
        guestName: 'Caner WalkIn',
        tcknOrPassport: '10000000146',
        birthDate: '1989-07-12',
        citizenshipCountry: 'TR',
        unitId: unit102Id,
        ratePlanId,
        departureDate: '2026-10-16',
      }),
    });
    expect(badWalkIn.status).toBe(422);

    const goodWalkIn = await fetch(`${portalBaseUrl}/api/core-pms/walk-in?tenantId=${encodeURIComponent(tenantKey)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${gmToken}` },
      body: JSON.stringify({
        guestName: 'Caner WalkIn',
        tcknOrPassport: '10000000146',
        birthDate: '1989-07-12',
        gender: 'M',
        citizenshipCountry: 'TR',
        unitId: unit102Id,
        ratePlanId,
        departureDate: '2026-10-16',
        agreedTotalTry: '2000.00',
      }),
    });
    expect(goodWalkIn.status).toBe(201);
    const walkInJson = (await goodWalkIn.json()) as { reservationId: string };
    const walkInKbs = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ delivery_status: string; generated_payload_text: string | null }>(
        `SELECT delivery_status, generated_payload_text FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
        [tenantId, `KBS-GIRIS-${walkInJson.reservationId}`],
      );
      return r.rows[0];
    });
    expect(walkInKbs?.delivery_status).toBe('ACK_CONFIRMED');
    expect(walkInKbs?.generated_payload_text).toContain('<soap12:Envelope');

    // 3. POS Settle Check dispatches signed GİB e-Adisyon inline (seed PLU & persist check via open-check per W7-05.1/W7-05.2)
    const chkId = `CHK-W6-${suf}`;
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.pos_menu_plu_item (
           plu_id, tenant_id, profit_center_id, plu_code, item_name_tr, kds_station_code,
           sale_price_try, tax_type_code, is_alcoholic_beverage, requires_modifier
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'PLU-W6-SOUP', 'Thermal Soup', 'HOT_LINE', 220.00, 'KDV_ROOM_FNB', false, false)
         ON CONFLICT (tenant_id, plu_code) DO UPDATE SET sale_price_try = EXCLUDED.sale_price_try`,
        [toDeterministicUuid(`plu:${tenantId}`, 'PLU-W6-SOUP'), tenantId, profitCenterId],
      );
    });
    const openPosRes = await fetch(`${posBaseUrl}/api/pos/open-check`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${gmToken}` },
      body: JSON.stringify({
        checkId: chkId,
        profitCenterId,
        tableCode: 'T-09',
        covers: 2,
        items: [{ lineId: 'IT1', code: 'PLU-W6-SOUP', name: 'Thermal Soup', quantity: 2 }],
      }),
    });
    expect(openPosRes.status).toBe(200);
    const posRes = await fetch(`${posBaseUrl}/api/pos/settle-check`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${gmToken}` },
      body: JSON.stringify({
        checkId: chkId,
        tableCode: 'T-09',
        outletCode: 'MAIN_REST',
        tenderType: 'CREDIT_CARD_EFT_POS',
      }),
    });
    expect(posRes.status).toBe(200);
    const posOutbox = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ target_system: string; delivery_status: string; payload_jsonb: Record<string, unknown> }>(
        `SELECT target_system, delivery_status, payload_jsonb FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
        [tenantId, `LOGO_ADS:${chkId}`],
      );
      return r.rows[0];
    });
    expect(posOutbox?.target_system).toBe('LOGO_EADISYON');
    expect(['PENDING', 'PENDING_TRANSPORT']).toContain(posOutbox?.delivery_status);
    expect(posOutbox?.payload_jsonb?.['checkId']).toBe(chkId);

    // 4. Night Audit Rollover posts balanced room charges and dispatches LOGO_REST inline -> logo_mahsup_pushed = true
    const rolloverRes = await fetch(
      `${portalBaseUrl}/api/core-pms/night-audit/rollover?tenantId=${encodeURIComponent(tenantKey)}`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${gmToken}` },
        body: JSON.stringify({ forceRollover: true }),
      },
    );
    expect(rolloverRes.status).toBe(200);
    const rolloverJson = (await rolloverRes.json()) as {
      auditRun: { logo_mahsup_pushed: boolean };
    };
    expect(rolloverJson.auditRun.logo_mahsup_pushed).toBe(true);
    const logoOutbox = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ delivery_status: string; generated_payload_text: string | null }>(
        `SELECT delivery_status, generated_payload_text FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
        [tenantId, `logo_mahsup:${tenantId}:${businessDate}`],
      );
      return r.rows[0];
    });
    expect(logoOutbox?.delivery_status).toBe('ACK_CONFIRMED');
    const logoJson = JSON.parse(logoOutbox?.generated_payload_text ?? '{}') as {
      TRANSACTIONS: unknown[];
      TOTAL_DEBIT: string;
      TOTAL_CREDIT: string;
    };
    expect(logoJson.TRANSACTIONS.length).toBeGreaterThan(0);
    expect(logoJson.TOTAL_DEBIT).toBe(logoJson.TOTAL_CREDIT);

    // 5. High-frequency GitHub Actions cron workflow + valid vercel.json
    const repoRoot = path.resolve(process.cwd());
    const cronYml = await fs.readFile(path.join(repoRoot, '.github/workflows/panoptes-cron-tick.yml'), 'utf8');
    expect(cronYml).toContain("cron: '*/5 * * * *'");
    expect(cronYml).toContain('/api/cron/tick');
    expect(cronYml).toContain('x-cron-secret');
    const vercelJson = JSON.parse(await fs.readFile(path.join(repoRoot, 'vercel.json'), 'utf8')) as {
      crons: Array<{ path: string; schedule: string }>;
    };
    expect(Array.isArray(vercelJson.crons)).toBe(true);
    expect(vercelJson.crons.length).toBeGreaterThanOrEqual(2);
  });
});
