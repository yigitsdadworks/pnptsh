/**
 * Wave-18 Sprint 01 — ÖKC / GMP-3 Zero-Fabrication Fiscal Integrity,
 * Gider Pusulası DOC_NUMBER & D6 Fallback Purge (Live PostgreSQL 17.11)
 *
 * Proves all 4 findings: O-P0-1, O-P1-2, O-P2-7, O-P2-8.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Money } from '@panoptesh/kernel';
import {
  PostgresPoolSqlDriver,
  ExternalIntegrationHubRepository,
  DYNAMIC_DOMAIN_TABLE_REGISTRY,
} from '../index.js';
import {
  HttpLogoRestApiClient,
  pushGiderPusulasiVoucher,
} from '@panoptesh/connector-logo-rest';
import {
  Gmp3FiscalDispatcher,
  encodeGmp3DeviceFiscalResponseTlv,
  parseGmp3DeviceFiscalResponse,
  startEdgeLanHardwareDaemon,
  type EdgeLanHardwareDaemonHandle,
} from '../../../../apps/edge-lan-hardware-service/src/index.js';
import { TouchPosTerminalController } from '../../../../apps/pos-kds-terminal/src/index.js';
import {
  DurableHospitalitySagaOrchestrator,
  PersistentEdgeStateStore,
} from '../../../../apps/edge-api-server/src/persistence/persistent-router-bridge.js';
import { importElektraOpeningBalancesTx } from '../../../../tools/elektra-cutover-cli/src/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

const DATABASE_URL =
  process.env['DATABASE_URL'] ?? 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

async function startLocalTcpOkcStub(
  responseBuilder: () => Buffer,
): Promise<{ host: string; port: number; close: () => Promise<void> }> {
  return new Promise((resolve, reject) => {
    const server = net.createServer((socket) => {
      socket.once('data', () => {
        socket.write(responseBuilder());
        socket.end();
      });
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Failed to bind local TCP ÖKC stub'));
        return;
      }
      resolve({
        host: '127.0.0.1',
        port: addr.port,
        close: () => new Promise<void>((res) => server.close(() => res())),
      });
    });
  });
}

describe('Wave-18 Sprint 01 — ÖKC Zero-Fabrication, Gider Pusulası DOC_NUMBER & D6 Purge (Live PG)', () => {
  let driver: PostgresPoolSqlDriver;
  const createdTenantIds: string[] = [];

  beforeAll(async () => {
    driver = new PostgresPoolSqlDriver(DATABASE_URL);
  });

  afterAll(async () => {
    for (const tenantId of createdTenantIds) {
      await driver
        .withTransaction(async (client) => {
          await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [
            tenantId,
          ]);
        })
        .catch(() => {});
    }
    await driver.close();
  });

  async function seedLiveTenantFixture() {
    const tenantId = crypto.randomUUID();
    const vknId = crypto.randomUUID();
    const staffUserId = crypto.randomUUID();
    const blockId = crypto.randomUUID();
    const unitCategoryId = crypto.randomUUID();
    const unitId = crypto.randomUUID();
    const profileId = crypto.randomUUID();
    const reservationId = crypto.randomUUID();
    const folioWindowId = crypto.randomUUID();
    const businessDate = '2026-08-18';
    const vknDigits = String(1000000000 + Math.floor(Math.random() * 8999999999));

    await driver.withTransaction(async (client) => {
      await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [tenantId]);
      await client.query(
        `INSERT INTO public.resort_tenant_campus (
           tenant_id, campus_code, campus_name, current_business_date, default_currency
         ) VALUES ($1::uuid, $2, 'Wave18 Sprint01 Resort', $3::date, 'TRY')`,
        [tenantId, `W18S1-${tenantId.slice(0, 8)}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, entity_role, legal_title, vkn_tax_number, tax_office_name,
           logo_company_nr, logo_period_nr
         ) VALUES ($1::uuid, $2::uuid, 'HOTEL_OPERATOR', 'Wave18 Operator A.S.', $3, 'Afyon VD', 18, 1)`,
        [vknId, tenantId, vknDigits],
      );
      await client.query(
        `UPDATE public.resort_tenant_campus SET seller_vkn_id = $2::uuid WHERE tenant_id = $1::uuid`,
        [tenantId, vknId],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (
           block_id, tenant_id, block_code, block_name, block_type, kbs_authority_type, kbs_tesis_kodu
         ) VALUES ($1::uuid, $2::uuid, 'BLK-W18', 'Wave18 Block', 'HOTEL_WING', 'POLICE_EGM', 'TESIS-W18')`,
        [blockId, tenantId],
      );
      await client.query(
        `INSERT INTO public.unit_category (
           category_id, tenant_id, category_code, category_name_tr,
           base_occupancy_adults, max_adults, max_children, max_infants
         ) VALUES ($1::uuid, $2::uuid, 'STD', 'Standard', 2, 2, 1, 1)`,
        [unitCategoryId, tenantId],
      );
      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, block_id, category_id, seller_vkn_id, unit_number, floor_number,
           hk_section_code, fo_occupancy_status, hk_condition_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '1801', 1, 'S1', 'OCCUPIED', 'INSPECTED')`,
        [unitId, tenantId, blockId, unitCategoryId, vknId],
      );
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, first_name, last_name, citizenship_country
         ) VALUES ($1::uuid, $2::uuid, 'Deniz', 'Arslan', 'TR')`,
        [profileId, tenantId],
      );
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, channel_source_code,
           booked_category_id, assigned_unit_id, arrival_date, departure_date,
           adult_count, child_count, agreed_total_try, board_basis_code, reservation_status
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, 'DIRECT',
           $5::uuid, $6::uuid, $7::date, ($7::date + INTERVAL '2 days')::date,
           2, 0, 1500.00, 'RO', 'CHECKED_IN'
         )`,
        [
          reservationId,
          tenantId,
          `PNR-W18-${tenantId.slice(0, 6)}`,
          profileId,
          unitCategoryId,
          unitId,
          businessDate,
        ],
      );
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, seller_vkn_id,
           window_number, window_purpose, window_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 1, 'ACCOMMODATION', 'OPEN')`,
        [folioWindowId, tenantId, reservationId, vknId],
      );
      await client.query(
        `INSERT INTO public.folio_tender_gl_account (
           tenant_id, tender_code, tender_kind, logo_gl_account_code, is_active
         ) VALUES
           ($1::uuid, 'CASH', 'CASH', '100.01.001', true),
           ($1::uuid, 'CARD_1', 'CARD', '108.01.001', true),
           ($1::uuid, 'CREDIT_CARD', 'CARD', '108.01.001', true)
         ON CONFLICT (tenant_id, tender_code) DO UPDATE
           SET logo_gl_account_code = EXCLUDED.logo_gl_account_code, is_active = true`,
        [tenantId],
      );
    });

    createdTenantIds.push(tenantId);
    return {
      tenantId,
      vknId,
      vknDigits,
      staffUserId,
      unitId,
      profileId,
      reservationId,
      folioWindowId,
      businessDate,
    };
  }

  it('1. O-P0-1: Edge daemon & Gmp3FiscalDispatcher NEVER fabricate GMP3-TR-*, Z=1, EJ_*, or gib.gov.tr/okc/qr; bare 0x06 ACK yields FISCAL_PENDING + NULL, real TLV yields SYNCED, missing required fields fail closed 400', async () => {
    const bareAckOkc = await startLocalTcpOkcStub(() => Buffer.from([0x06]));
    const realTlvPayload = encodeGmp3DeviceFiscalResponseTlv({
      fiscalReceiptNo: 'BEKO-300TR-0042-000189',
      zReportNo: 42,
      receiptNumber: 189,
      ekuuHash: 'EKUU-SHA256-REAL-9988',
      gibQrPayload: 'https://ebelge.gib.gov.tr/real-device-qr/42/189',
    });
    const realTlvOkc = await startLocalTcpOkcStub(() => realTlvPayload);

    // Verify TLV round-trip parser directly
    const parsedReal = parseGmp3DeviceFiscalResponse(realTlvPayload.toString('hex'));
    expect(parsedReal).toEqual({
      fiscalReceiptNo: 'BEKO-300TR-0042-000189',
      zReportNo: 42,
      receiptNumber: 189,
      ekuuHash: 'EKUU-SHA256-REAL-9988',
      gibQrPayload: 'https://ebelge.gib.gov.tr/real-device-qr/42/189',
    });
    expect(parseGmp3DeviceFiscalResponse('06')).toEqual({
      fiscalReceiptNo: null,
      zReportNo: null,
      receiptNumber: null,
      ekuuHash: null,
      gibQrPayload: null,
    });

    const prevBypass = process.env['PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT'];
    process.env['PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT'] = 'true';
    const token = 'w18-hw-token-test';

    let bareDaemon: EdgeLanHardwareDaemonHandle | null = null;
    let realDaemon: EdgeLanHardwareDaemonHandle | null = null;
    let unconfiguredDaemon: EdgeLanHardwareDaemonHandle | null = null;

    try {
      // A. Direct dispatcher against bare 0x06 ACK -> FISCAL_PENDING + all NULL identifiers
      const directDisp = new Gmp3FiscalDispatcher();
      directDisp.registerTerminal('OKC-BARE', bareAckOkc.host, bareAckOkc.port);
      const bareRes = await directDisp.dispatchFiscalReceipt({
        terminalId: 'OKC-BARE',
        cashierId: 'CASHIER-1',
        receiptNumber: 0,
        items: [
          {
            departmentCode: 2,
            name: 'Kahve',
            unitAmount: Money.from('120.00', 'TRY'),
            unitQty: 1,
            kdvPercent: 10,
          },
        ],
        tenders: [{ tenderType: 'CASH', amount: Money.from('120.00', 'TRY') }],
      });
      expect(bareRes.fiscalStatus).toBe('FISCAL_PENDING');
      expect(bareRes.okcReceiptNo).toBeNull();
      expect(bareRes.fiscalSlipUid).toBeNull();
      expect(bareRes.zReportNo).toBeNull();
      expect(bareRes.zReportNumber).toBeNull();
      expect(bareRes.receiptNumber).toBeNull();
      expect(bareRes.ejHash).toBeNull();
      expect(bareRes.ejArchiveHash).toBeNull();
      expect(bareRes.gibQrUrl).toBeNull();
      expect(bareRes.qrCodeData).toBeNull();

      // B. Edge daemon HTTP /api/gmp3/pair-and-print with bare 0x06 ACK
      bareDaemon = await startEdgeLanHardwareDaemon({
        host: '127.0.0.1',
        httpPort: 0,
        serviceAuthToken: token,
        gmp3TcpHost: bareAckOkc.host,
        gmp3TcpPort: bareAckOkc.port,
      });
      const bareHttp = await fetch(`${bareDaemon.httpUrl}/api/gmp3/pair-and-print`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hardware-service-token': token,
        },
        body: JSON.stringify({
          terminalId: 'OKC_FRONT_DESK_01',
          cashierId: 'STAFF-1',
          amountTry: '250.00',
          kdvPercent: 10,
          tenderType: 'CASH',
        }),
      });
      expect(bareHttp.status).toBe(200);
      const bareJson = (await bareHttp.json()) as Record<string, unknown>;
      expect(bareJson['fiscalStatus']).toBe('FISCAL_PENDING');
      expect(bareJson['okcReceiptNo']).toBeNull();
      expect(bareJson['fiscalSlipUid']).toBeNull();
      expect(bareJson['zReportNo']).toBeNull();
      expect(bareJson['ejHash']).toBeNull();
      expect(bareJson['gibQrUrl']).toBeNull();
      expect(JSON.stringify(bareJson)).not.toContain('GMP3-TR-');
      expect(JSON.stringify(bareJson)).not.toContain('gib.gov.tr/okc/qr');
      expect(JSON.stringify(bareJson)).not.toContain('EJ_');

      // C. Fail-closed 400 when kdvPercent or tenderType is missing (no silent 10% or CREDIT_CARD)
      const missingKdv = await fetch(`${bareDaemon.httpUrl}/api/gmp3/pair-and-print`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-hardware-service-token': token },
        body: JSON.stringify({ amountTry: '250.00', tenderType: 'CASH' }),
      });
      expect(missingKdv.status).toBe(400);
      expect(((await missingKdv.json()) as Record<string, unknown>)['error']).toBe(
        'RECEIPT_KDV_PERCENT_REQUIRED',
      );

      const missingTender = await fetch(`${bareDaemon.httpUrl}/api/gmp3/pair-and-print`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-hardware-service-token': token },
        body: JSON.stringify({ amountTry: '250.00', kdvPercent: 10 }),
      });
      expect(missingTender.status).toBe(400);
      expect(((await missingTender.json()) as Record<string, unknown>)['error']).toBe(
        'RECEIPT_TENDER_TYPE_REQUIRED',
      );

      // D. Fail-closed 400 when daemon has no configured ÖKC device endpoint
      const prevGmpHost = process.env['PANOPTESH_GMP3_TCP_HOST'];
      delete process.env['PANOPTESH_GMP3_TCP_HOST'];
      try {
        unconfiguredDaemon = await startEdgeLanHardwareDaemon({
          host: '127.0.0.1',
          httpPort: 0,
          serviceAuthToken: token,
        });
        const noEndpoint = await fetch(`${unconfiguredDaemon.httpUrl}/api/gmp3/pair-and-print`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-hardware-service-token': token },
          body: JSON.stringify({ amountTry: '250.00', kdvPercent: 10, tenderType: 'CASH' }),
        });
        expect(noEndpoint.status).toBe(400);
        expect(((await noEndpoint.json()) as Record<string, unknown>)['error']).toBe(
          'GMP3_DEVICE_ENDPOINT_REQUIRED',
        );
      } finally {
        if (prevGmpHost !== undefined) process.env['PANOPTESH_GMP3_TCP_HOST'] = prevGmpHost;
      }

      // E. Real device-returned TLV fiscal identifiers -> SYNCED with exact device values
      realDaemon = await startEdgeLanHardwareDaemon({
        host: '127.0.0.1',
        httpPort: 0,
        serviceAuthToken: token,
        gmp3TcpHost: realTlvOkc.host,
        gmp3TcpPort: realTlvOkc.port,
      });
      const realHttp = await fetch(`${realDaemon.httpUrl}/api/gmp3/pair-and-print`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-hardware-service-token': token },
        body: JSON.stringify({
          terminalId: 'OKC_FRONT_DESK_01',
          cashierId: 'STAFF-1',
          items: [{ name: 'Konaklama', unitAmount: '1000.00', unitQty: 1, kdvPercent: 10 }],
          tenders: [{ tenderType: 'CREDIT_CARD', amountTry: '1000.00' }],
        }),
      });
      expect(realHttp.status).toBe(200);
      const realJson = (await realHttp.json()) as Record<string, unknown>;
      expect(realJson['fiscalStatus']).toBe('SYNCED');
      expect(realJson['okcReceiptNo']).toBe('BEKO-300TR-0042-000189');
      expect(realJson['zReportNo']).toBe(42);
      expect(realJson['receiptNumber']).toBe(189);
      expect(realJson['ejHash']).toBe('EKUU-SHA256-REAL-9988');
      expect(realJson['gibQrUrl']).toBe('https://ebelge.gib.gov.tr/real-device-qr/42/189');

      // F. TouchPosTerminalController: unconfigured -> FISCAL_PENDING (never 10.10.0.10 or SYNCED)
      const prevEdgeUrl = process.env['PANOPTESH_EDGE_LAN_URL'];
      const prevHost = process.env['PANOPTESH_GMP3_TCP_HOST'];
      delete process.env['PANOPTESH_EDGE_LAN_URL'];
      delete process.env['PANOPTESH_GMP3_TCP_HOST'];
      try {
        const uncfgPos = new TouchPosTerminalController('POS-UNCFG', {
          hmacSecret: 'test-hmac-secret-w18',
        });
        const settleReq = {
          checkId: 'CHK-W18-1',
          waiterEmployeeId: 'WAITER-1',
          outlet: {
            outletId: 'OUT-1',
            outletName: 'Lobby Bar',
            sellerVkn: '1234567890',
            sellerTitle: 'Wave18 Operator A.S.',
            isTapdkAlcoholLicensed: true,
            isProhibitedAlcoholZone: false,
          },
          customer: { customerType: 'WALK_IN' as const },
          lines: [
            {
              plu: {
                pluCode: 'PLU-TEA',
                name: 'Cay',
                departmentCode: 2,
                kdvPercent: 10 as const,
                unitPrice: Money.from('100.00', 'TRY'),
                isAlcoholic: false,
              },
              quantity: 1,
              lineGross: Money.from('100.00', 'TRY'),
              lineKdv: Money.from('9.09', 'TRY'),
              lineNet: Money.from('90.91', 'TRY'),
            },
          ],
          tenders: [{ tenderType: 'CASH' as const, amount: Money.from('100.00', 'TRY') }],
          isNetworkOnline: true,
        };
        const uncfgRes = await uncfgPos.settleCheck(settleReq);
        expect(uncfgRes.fiscalSyncStatus).toBe('FISCAL_PENDING');
        expect(uncfgRes.fiscalReceipt).toBeNull();
        expect(uncfgRes.fiscalOfflineError).toBe('GMP3_EDGE_DAEMON_NOT_CONFIGURED');

        // Pointed at real TLV edge daemon -> SYNCED with real device receipt number
        const syncedPos = new TouchPosTerminalController('POS-SYNCED', {
          hmacSecret: 'test-hmac-secret-w18',
          edgeLanUrl: realDaemon.httpUrl,
          hardwareServiceToken: token,
        });
        const syncedRes = await syncedPos.settleCheck(settleReq);
        expect(syncedRes.fiscalSyncStatus).toBe('SYNCED');
        expect(syncedRes.fiscalReceipt?.okcReceiptNo).toBe('BEKO-300TR-0042-000189');
      } finally {
        if (prevEdgeUrl !== undefined) process.env['PANOPTESH_EDGE_LAN_URL'] = prevEdgeUrl;
        if (prevHost !== undefined) process.env['PANOPTESH_GMP3_TCP_HOST'] = prevHost;
      }
    } finally {
      if (bareDaemon) await bareDaemon.stop();
      if (realDaemon) await realDaemon.stop();
      if (unconfiguredDaemon) await unconfiguredDaemon.stop();
      await bareAckOkc.close();
      await realTlvOkc.close();
      if (prevBypass === undefined) delete process.env['PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT'];
      else process.env['PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT'] = prevBypass;
    }
  });

  it('2. O-P2-8 & O-P0-1: executeGmp3FiscalSplitTenderSaga sends valid amountTry/items[]/tenders[] (no HTTP 400) and persists FISCAL_PENDING + NULL on bare ACK or SYNCED on real device TLV', async () => {
    const fx = await seedLiveTenantFixture();
    const bareAckOkc = await startLocalTcpOkcStub(() => Buffer.from([0x06]));
    const realTlvOkc = await startLocalTcpOkcStub(() =>
      encodeGmp3DeviceFiscalResponseTlv({
        fiscalReceiptNo: 'INGENICO-IDE280-0019-000501',
        zReportNo: 19,
        receiptNumber: 501,
        ekuuHash: 'EKUU-SAGA-REAL-501',
        gibQrPayload: 'https://ebelge.gib.gov.tr/real-device-qr/19/501',
      }),
    );

    const prevBypass = process.env['PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT'];
    const prevEdgeUrl = process.env['PANOPTESH_EDGE_LAN_URL'];
    const prevToken = process.env['PANOPTESH_HARDWARE_SERVICE_TOKEN'];
    process.env['PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT'] = 'true';
    const token = 'w18-saga-hw-token';
    process.env['PANOPTESH_HARDWARE_SERVICE_TOKEN'] = token;

    let bareDaemon: EdgeLanHardwareDaemonHandle | null = null;
    let realDaemon: EdgeLanHardwareDaemonHandle | null = null;

    try {
      bareDaemon = await startEdgeLanHardwareDaemon({
        host: '127.0.0.1',
        httpPort: 0,
        serviceAuthToken: token,
        gmp3TcpHost: bareAckOkc.host,
        gmp3TcpPort: bareAckOkc.port,
      });
      realDaemon = await startEdgeLanHardwareDaemon({
        host: '127.0.0.1',
        httpPort: 0,
        serviceAuthToken: token,
        gmp3TcpHost: realTlvOkc.host,
        gmp3TcpPort: realTlvOkc.port,
      });

      const store = new PersistentEdgeStateStore();
      const orchestrator = new DurableHospitalitySagaOrchestrator(store);
      const baseSagaInput = {
        tenantId: fx.tenantId,
        actor: {
          id: fx.staffUserId,
          tenantUuid: fx.tenantId,
          roleCode: 'D05_NIGHT_AUDITOR',
          departmentNo: 5,
          privilegeTier: 50,
          isActive: true,
          sgkVerified: true,
          allowedVknIds: [fx.vknId],
          permissions: ['FO_FOLIO_POST'],
        },
        folioId: fx.folioWindowId,
        guestId: fx.profileId,
        sellerVknId: fx.vknId,
        terminalIp: bareAckOkc.host,
        totalAmount: Money.from('1500.00', 'TRY'),
        tenders: [
          { tenderType: 'CASH' as const, amount: Money.from('500.00', 'TRY') },
          { tenderType: 'CARD_1' as const, amount: Money.from('1000.00', 'TRY') },
        ],
        fiscalItems: [
          {
            name: 'Konaklama Bedeli',
            quantity: 1,
            unitPrice: Money.from('1500.00', 'TRY'),
            vatRatePercent: 10,
          },
        ],
      };

      // A. Against bare 0x06 ACK daemon: succeeds (NO HTTP 400!) and returns FISCAL_PENDING + NULL IDs
      process.env['PANOPTESH_EDGE_LAN_URL'] = bareDaemon.httpUrl;
      const bareSagaRes = await orchestrator.executeGmp3FiscalSplitTenderSaga(baseSagaInput);
      expect(bareSagaRes.error).toBeUndefined();
      expect(bareSagaRes.sagaStatus).toBe('COMPLETED_SUCCESS');
      expect(bareSagaRes.fiscalStatus).toBe('FISCAL_PENDING');
      expect(bareSagaRes.fiscalSlipUid).toBeNull();
      expect(bareSagaRes.zReportNumber).toBeNull();
      expect(bareSagaRes.receiptNumber).toBeNull();
      expect(bareSagaRes.qrCodeData).toBeNull();

      // B. Against real TLV daemon: succeeds with SYNCED + real device identifiers
      process.env['PANOPTESH_EDGE_LAN_URL'] = realDaemon.httpUrl;
      const realSagaRes = await orchestrator.executeGmp3FiscalSplitTenderSaga({
        ...baseSagaInput,
        terminalIp: realTlvOkc.host,
      });
      expect(realSagaRes.sagaStatus).toBe('COMPLETED_SUCCESS');
      expect(realSagaRes.fiscalStatus).toBe('SYNCED');
      expect(realSagaRes.fiscalSlipUid).toBe('INGENICO-IDE280-0019-000501');
      expect(realSagaRes.zReportNumber).toBe(19);
      expect(realSagaRes.receiptNumber).toBe(501);
      expect(realSagaRes.qrCodeData).toBe('https://ebelge.gib.gov.tr/real-device-qr/19/501');
    } finally {
      if (bareDaemon) await bareDaemon.stop();
      if (realDaemon) await realDaemon.stop();
      await bareAckOkc.close();
      await realTlvOkc.close();
      if (prevBypass === undefined) delete process.env['PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT'];
      else process.env['PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT'] = prevBypass;
      if (prevEdgeUrl === undefined) delete process.env['PANOPTESH_EDGE_LAN_URL'];
      else process.env['PANOPTESH_EDGE_LAN_URL'] = prevEdgeUrl;
      if (prevToken === undefined) delete process.env['PANOPTESH_HARDWARE_SERVICE_TOKEN'];
      else process.env['PANOPTESH_HARDWARE_SERVICE_TOKEN'] = prevToken;
    }
  });

  it('3. O-P1-2: pushGiderPusulasiVoucher, queryByDocTrackNr, and ExternalIntegrationHubRepository return/persist NULL when Logo omits DOC_NUMBER or echoes docTrackNr', async () => {
    const fx = await seedLiveTenantFixture();
    const gpInput = {
      docTrackNr: 'GPTRK-W18-ECHO',
      businessDate: fx.businessDate,
      arpCode: '320.TS.W18',
      ownerFullName: 'Deniz Arslan',
      grossAmountTry: '10000.00',
      stopajRatePct: '20.00',
      withholdingTaxTry: '2000.00',
      netPayableTry: '8000.00',
      description: 'Wave18 Gider Pusulasi',
      muhtasarCode: '041' as const,
      statutoryBasis: '213_VUK_ART_234_6502_TKHK_ART_50',
    };

    const mkLogoClient = (mode: 'OMIT_DOC' | 'ECHO_TRACK_NR' | 'DIRECT_NO_DOC' | 'REAL_DOC') =>
      new HttpLogoRestApiClient({
        baseUrl: 'https://logo-test.local',
        username: 'logo_admin',
        password: 'logo_secret_test',
        firmNr: '181',
        fetchImpl: async (input, init) => {
          const url = String(input);
          const method = init?.method ?? 'GET';
          if (url.endsWith('/api/v1/token')) {
            return new Response(JSON.stringify({ access_token: 'tok', expires_in: 3600 }), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            });
          }
          if (method === 'GET' && url.includes('/api/v1/purchaseInvoices')) {
            if (mode === 'OMIT_DOC') {
              return new Response(JSON.stringify({ items: [{ INTERNAL_REFERENCE: 88001 }] }), {
                status: 200,
                headers: { 'content-type': 'application/json' },
              });
            }
            if (mode === 'ECHO_TRACK_NR') {
              return new Response(
                JSON.stringify({
                  items: [{ INTERNAL_REFERENCE: 88002, DOC_NUMBER: 'GPTRK-W18-ECHO' }],
                }),
                { status: 200, headers: { 'content-type': 'application/json' } },
              );
            }
            if (mode === 'DIRECT_NO_DOC') {
              return new Response(JSON.stringify({ INTERNAL_REFERENCE: 88003 }), {
                status: 200,
                headers: { 'content-type': 'application/json' },
              });
            }
            return new Response(
              JSON.stringify({
                items: [{ INTERNAL_REFERENCE: 88004, DOC_NUMBER: 'GP-2026-000777' }],
              }),
              { status: 200, headers: { 'content-type': 'application/json' } },
            );
          }
          return new Response(JSON.stringify({ INTERNAL_REFERENCE: 88099 }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        },
      });

    // Direct connector assertions
    const omitRes = await pushGiderPusulasiVoucher(gpInput, mkLogoClient('OMIT_DOC'));
    expect(omitRes.status).toBe('ACK_LOGICALREF_LINKED');
    expect(omitRes.logicalRef).toBe(88001);
    expect(omitRes.giderPusulasiNumber).toBeNull();

    const echoRes = await pushGiderPusulasiVoucher(gpInput, mkLogoClient('ECHO_TRACK_NR'));
    expect(echoRes.status).toBe('ACK_LOGICALREF_LINKED');
    expect(echoRes.logicalRef).toBe(88002);
    expect(echoRes.giderPusulasiNumber).toBeNull();

    const directRes = await pushGiderPusulasiVoucher(gpInput, mkLogoClient('DIRECT_NO_DOC'));
    expect(directRes.status).toBe('ACK_LOGICALREF_LINKED');
    expect(directRes.logicalRef).toBe(88003);
    expect(directRes.giderPusulasiNumber).toBeNull();

    const realRes = await pushGiderPusulasiVoucher(gpInput, mkLogoClient('REAL_DOC'));
    expect(realRes.status).toBe('ACK_LOGICALREF_LINKED');
    expect(realRes.logicalRef).toBe(88004);
    expect(realRes.giderPusulasiNumber).toBe('GP-2026-000777');

    // Live PostgreSQL writeback test via ExternalIntegrationHubRepository
    const contractId = crypto.randomUUID();
    const refundPayableId = crypto.randomUUID();
    const outboxId = crypto.randomUUID();

    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, buyer_profile_id, contract_no,
           legal_regime, unit_id, annual_period_no, period_nights,
           period_co_owner_num, period_co_owner_den, tapu_unit_share_num, tapu_unit_share_den,
           construction_permit_ok, contract_currency, total_contract_price, signed_at,
           handwritten_ack_verified, cooling_off_ends_at, estate_escrow_hold, contract_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, 'TS-W18-001',
           'KMK_634_DEED_MIN_15D', $5::uuid, 12, 15,
           1, 24, 1, 24,
           true, 'TRY', 300000.00, NOW() - INTERVAL '3 days',
           true, NOW() + INTERVAL '11 days', false, 'TERMINATED'
         )`,
        [contractId, fx.tenantId, fx.vknId, fx.profileId, fx.unitId],
      );
      await client.query(
        `INSERT INTO public.ts_refund_payable (
           refund_payable_id, tenant_id, ts_contract_id, buyer_profile_id,
           refund_amount_try, penalty_amount_try, termination_mode, penalty_free,
           statutory_window_verified, payable_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid,
           50000.00, 0.00, 'STATUTORY_14D_PENALTY_FREE', true, true, 'ACCRUED'
         )`,
        [refundPayableId, fx.tenantId, contractId, fx.profileId],
      );
      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
           payload_jsonb, delivery_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'LOGO_GIDER_PUSULASI', $4, $5::jsonb, 'PENDING')`,
        [
          outboxId,
          fx.tenantId,
          fx.vknId,
          `LOGO_GP_W18:${refundPayableId}`,
          JSON.stringify({
            eventType: 'TIMESHARE_CAYMA_GIDER_PUSULASI',
            statutoryBasis: '213_VUK_ART_234_6502_TKHK_ART_50',
            refundPayableId,
            tsContractId: contractId,
            contractNo: 'TS-W18-001',
            DOC_TRACK_NR: 'GPTRK-W18-ECHO',
            businessDate: fx.businessDate,
            grossRefundBaseTry: '50000.00',
            withholdingTaxTry: '0.00',
            netRefundPayableTry: '50000.00',
          }),
        ],
      );
    });

    const hub = new ExternalIntegrationHubRepository(driver);
    const prevLogoUrl = process.env['PANOPTESH_LOGO_BASE_URL'];
    const prevLogoUser = process.env['PANOPTESH_LOGO_USERNAME'];
    const prevLogoPass = process.env['PANOPTESH_LOGO_PASSWORD'];
    process.env['PANOPTESH_LOGO_BASE_URL'] = 'https://logo-test.local';
    process.env['PANOPTESH_LOGO_USERNAME'] = 'logo_admin';
    process.env['PANOPTESH_LOGO_PASSWORD'] = 'logo_secret_test';
    try {
      const dispatchRes = await hub.dispatchStatutoryOutboxBatch(fx.tenantId, {
        targetSystems: ['LOGO_GIDER_PUSULASI'],
        logoClientFactory: () => mkLogoClient('ECHO_TRACK_NR'),
      });
      expect(dispatchRes.ackConfirmed).toBe(1);
    } finally {
      if (prevLogoUrl === undefined) delete process.env['PANOPTESH_LOGO_BASE_URL'];
      else process.env['PANOPTESH_LOGO_BASE_URL'] = prevLogoUrl;
      if (prevLogoUser === undefined) delete process.env['PANOPTESH_LOGO_USERNAME'];
      else process.env['PANOPTESH_LOGO_USERNAME'] = prevLogoUser;
      if (prevLogoPass === undefined) delete process.env['PANOPTESH_LOGO_PASSWORD'];
      else process.env['PANOPTESH_LOGO_PASSWORD'] = prevLogoPass;
    }

    const dbRow = await driver.withTenantTransaction(fx.tenantId, async (client) => {
      const r = await client.query<{
        logo_logical_ref: number | null;
        gider_pusulasi_number: string | null;
      }>(
        `SELECT logo_logical_ref, gider_pusulasi_number
           FROM public.ts_refund_payable
          WHERE tenant_id = $1::uuid AND refund_payable_id = $2::uuid`,
        [fx.tenantId, refundPayableId],
      );
      return r.rows[0];
    });
    expect(dbRow?.logo_logical_ref).toBe(88002);
    expect(dbRow?.gider_pusulasi_number).toBeNull();
  });

  it('4. O-P2-7: Elektra cutover rejects missing non-TRY FX rate, dynamic-domain-table-repository removes 450000/2026 defaults, and W18.S1.* static gates pass 100%', async () => {
    const fx = await seedLiveTenantFixture();

    // 4a. Elektra opening balances fail closed ELEKTRA_MISSING_FX_RATE for non-TRY without tcmbFxRate
    await expect(
      driver.withTenantTransaction(fx.tenantId, async (client) => {
        await importElektraOpeningBalancesTx(client, {
          tenantId: fx.tenantId,
          cutoverDate: '2026-08-17',
          records: [
            {
              sourceRecordId: 'ELK-EUR-NOFX-1',
              folioWindowId: fx.folioWindowId,
              sellerVknId: fx.vknId,
              category: 'IN_HOUSE_FOLIO',
              amountTry: '3500.00',
              currencyCode: 'EUR',
              fxAmount: '100.00',
            },
          ],
        });
      }),
    ).rejects.toThrow(/ELEKTRA_MISSING_FX_RATE/);

    // 4b. dynamic-domain-table-repository metadata has no '450000' or '2026' defaults
    const contractPriceField = DYNAMIC_DOMAIN_TABLE_REGISTRY['timeshare_deed_contract']?.fields.find(
      (f) => f.column === 'total_contract_price',
    );
    expect(contractPriceField).toBeDefined();
    expect(contractPriceField?.defaultValue).toBeUndefined();

    const usageYearField = DYNAMIC_DOMAIN_TABLE_REGISTRY['ts_annual_usage_election']?.fields.find(
      (f) => f.column === 'usage_year',
    );
    expect(usageYearField).toBeDefined();
    expect(usageYearField?.defaultValue).toBeUndefined();

    // 4c. Static zero-fallback gates including W18.S1.1..W18.S1.3 pass 100%
    const gateOutput = execFileSync(
      'node',
      [path.join(REPO_ROOT, 'scripts/verify-zero-fallback-gates.mjs'), '--static-only'],
      { cwd: REPO_ROOT, encoding: 'utf8' },
    );
    expect(gateOutput).toContain('[PASS] W18.S1.1:');
    expect(gateOutput).toContain('[PASS] W18.S1.2:');
    expect(gateOutput).toContain('[PASS] W18.S1.3:');
    expect(fs.existsSync(path.join(REPO_ROOT, 'scripts/verify-zero-fallback-gates.mjs'))).toBe(true);
  });
});
