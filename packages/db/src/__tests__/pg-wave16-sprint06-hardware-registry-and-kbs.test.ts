import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PostgresPoolSqlDriver,
  CoreFolioAndNightAuditRepository,
  checkDatabaseSchemaParityAsync,
  EXPECTED_MIGRATION_STEP,
} from '../index.js';
import {
  buildKbsInnerXmlFromPayload,
  buildKbsSoap12Request,
  DEFAULT_KBS_SOAP_TIMEOUT_MS,
  getKbsDialectProfile,
  parseAndValidateKbsOutboxPayload,
  resolveKbsAuthorityDialect,
} from '@panoptesh/contracts';
import { dispatchKbsSoap12Request } from '../../../connector-tr-statutory/src/index.js';
import {
  BoundedEscPosSpoolQueue,
  ESCPOS_MAX_SPOOL_QUEUE_DEPTH,
  EscPosSpoolQueueFullError,
  detectStaleOrOfflineHardwareDevicesAsync,
  recordHardwareDeviceHeartbeatAsync,
  startEdgeLanHardwareDaemon,
} from '../../../../apps/edge-lan-hardware-service/src/index.js';
import { getGodViewHardwareDeviceAlarmsAsync } from '../../../../apps/web-enterprise/src/portal-server.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Wave-16 Sprint 06 — Hardware Daemon Packaging, DB Device Registry & KBS Certification Readiness (Live PG 17.11)', () => {
  let driver: PostgresPoolSqlDriver;
  let folioRepo: CoreFolioAndNightAuditRepository;

  const tenantA = crypto.randomUUID();
  const tenantB = crypto.randomUUID();
  const suf = crypto.randomBytes(4).toString('hex');
  const businessDate = '2026-09-01';
  const vknA = crypto.randomUUID();
  const staffA = crypto.randomUUID();

  beforeAll(async () => {
    driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
    folioRepo = new CoreFolioAndNightAuditRepository(driver);

    await driver.query(
      `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
       VALUES ($1::uuid, $2, 'Wave16 S06 Campus A', $5::date),
              ($3::uuid, $4, 'Wave16 S06 Campus B', $5::date)`,
      [tenantA, `W16S06A_${suf}`, tenantB, `W16S06B_${suf}`, businessDate],
    );

    await driver.withTenantTransaction(tenantA, async (client) => {
      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role,
           logo_company_nr, logo_period_nr
         ) VALUES (
           $1::uuid, $2::uuid, $3, 'Wave16 S06 Otel A.S.', 'Bolu VD', 'HOTEL_OPERATOR', '001', '01'
         )`,
        [vknA, tenantA, `51${suf.replace(/[^0-9]/g, '').padEnd(8, '3').slice(0, 8)}`],
      );
      await client.query(
        `INSERT INTO public.iam_staff_user (
           user_id, tenant_id, username, full_name, role_code, department_no,
           password_argon2_hash, allowed_vkn_ids, is_active
         ) VALUES (
           $1::uuid, $2::uuid, $3, 'Night Auditor S06', 'NIGHT_AUDITOR', 1,
           'argon2id$test', ARRAY[$4::uuid], true
         )`,
        [staffA, tenantA, `na_s06_${suf}`, vknA],
      );
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (
           tenant_id, tax_type_code, rate_percent, effective_from
         ) VALUES
           ($1::uuid, 'KDV_ROOM', 10.00, '2025-01-01'::date),
           ($1::uuid, 'KONAKLAMA', 2.00, '2025-01-01'::date)
         ON CONFLICT DO NOTHING`,
        [tenantA],
      );
    });
  });

  afterAll(async () => {
    await driver.query(
      `DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`,
      [tenantB],
    );
    await driver.close();
  });

  it('1. Migration 051 (step 54) enforces Force-RLS, CHECK constraints, app_user grants, tenant_revision triggers & God-View alarms', async () => {
    expect(EXPECTED_MIGRATION_STEP).toBeGreaterThanOrEqual(54);
    const parity = await checkDatabaseSchemaParityAsync(driver);
    expect(parity.ok).toBe(true);
    expect(parity.appliedStep).toBeGreaterThanOrEqual(54);

    // Verify Force-RLS on public.hardware_device_registry
    const rlsRes = await driver.query<{ relrowsecurity: boolean; relforcerowsecurity: boolean }>(
      `SELECT c.relrowsecurity, c.relforcerowsecurity
         FROM pg_class c
         JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relname = 'hardware_device_registry'`,
    );
    expect(rlsRes.rows[0]?.relrowsecurity).toBe(true);
    expect(rlsRes.rows[0]?.relforcerowsecurity).toBe(true);

    // Verify trg_tenant_rev_ins/upd/del triggers
    const trgRes = await driver.query<{ tgname: string }>(
      `SELECT tgname FROM pg_trigger
        WHERE tgrelid = 'public.hardware_device_registry'::regclass
          AND NOT tgisinternal
        ORDER BY tgname`,
    );
    const trgNames = trgRes.rows.map((r) => r.tgname);
    expect(trgNames).toContain('trg_tenant_rev_ins');
    expect(trgNames).toContain('trg_tenant_rev_upd');
    expect(trgNames).toContain('trg_tenant_rev_del');

    // Verify CHECK constraints reject invalid device_kind and transport_kind
    await expect(
      driver.withTenantTransaction(tenantA, (client) =>
        client.query(
          `INSERT INTO public.hardware_device_registry (
             tenant_id, device_code, device_kind, station_code, transport_kind, endpoint_host, endpoint_port
           ) VALUES ($1::uuid, 'BAD_KIND_01', 'INVALID_DEVICE', 'ST-01', 'TCP_RAW', '192.168.50.99', 9100)`,
          [tenantA],
        ),
      ),
    ).rejects.toThrow(/check constraint|hardware_device_registry_device_kind_check/i);

    await expect(
      driver.withTenantTransaction(tenantA, (client) =>
        client.query(
          `INSERT INTO public.hardware_device_registry (
             tenant_id, device_code, device_kind, station_code, transport_kind, endpoint_host, endpoint_port
           ) VALUES ($1::uuid, 'BAD_TR_01', 'ESCPOS_PRINTER', 'ST-01', 'CARRIER_PIGEON', '192.168.50.99', 9100)`,
          [tenantA],
        ),
      ),
    ).rejects.toThrow(/check constraint|hardware_device_registry_transport_kind_check/i);

    // Insert 3 devices for tenantA: one ONLINE fresh, one OFFLINE, one ONLINE but stale heartbeat
    await driver.withTenantTransaction(tenantA, async (client) => {
      await client.query(
        `INSERT INTO public.hardware_device_registry (
           tenant_id, device_code, device_kind, station_code, transport_kind,
           endpoint_host, endpoint_port, health_status, last_heartbeat_at
         ) VALUES
           ($1::uuid, 'PRN_HOT_01', 'ESCPOS_PRINTER', 'KITCHEN_HOT', 'TCP_RAW', '192.168.50.21', 9100, 'ONLINE', NOW()),
           ($1::uuid, 'OKC_FD_01', 'OKC_GMP3', 'FRONT_DESK_01', 'TCP_RAW', '192.168.50.31', 4444, 'OFFLINE', NOW() - INTERVAL '10 minutes'),
           ($1::uuid, 'KALE_FD_01', 'KALE_ENCODER', 'FRONT_DESK_01', 'PCSC_NFC', '192.168.50.41', 8444, 'ONLINE', NOW() - INTERVAL '5 minutes')`,
        [tenantA],
      );
    });

    // Cross-tenant Force-RLS isolation: tenantB sees 0 rows
    const tenantBCount = await driver.withTenantTransaction(tenantB, async (client) => {
      const r = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.hardware_device_registry`,
      );
      return r.rows[0]?.cnt ?? -1;
    });
    expect(tenantBCount).toBe(0);

    // God-View offline & stale alarm detection
    const godViewAlarms = await getGodViewHardwareDeviceAlarmsAsync(driver, tenantA, 90);
    expect(godViewAlarms.offlineCount).toBe(1);
    expect(godViewAlarms.staleCount).toBe(1);
    expect(godViewAlarms.alarms.map((a) => a.deviceCode).sort()).toEqual(['KALE_FD_01', 'OKC_FD_01']);

    // Heartbeat update clears stale alarm for KALE_FD_01
    await driver.withTenantTransaction(tenantA, async (client) => {
      const hb = await recordHardwareDeviceHeartbeatAsync(
        (sql, params) => client.query<Record<string, unknown>>(sql, params),
        { tenantUuid: tenantA, deviceCode: 'KALE_FD_01', healthStatus: 'ONLINE' },
      );
      expect(hb?.healthStatus).toBe('ONLINE');
      expect(hb?.lastHeartbeatAt).toBeTruthy();

      const remainingAlarms = await detectStaleOrOfflineHardwareDevicesAsync(
        (sql, params) => client.query<Record<string, unknown>>(sql, params),
        tenantA,
        90,
      );
      expect(remainingAlarms.map((a) => a.deviceCode)).toEqual(['OKC_FD_01']);
    });
  });

  it('2. Both hardware daemons declare bin/start entrypoints, systemd/Windows templates exist, and ESC/POS spool queue is bounded + DB-backed', async () => {
    // 2a. Verify package.json bin/start and compiled dist/daemon-main.js
    const edgePkg = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'apps/edge-lan-hardware-service/package.json'), 'utf8'),
    );
    const usbPkg = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'apps/station-usb-bridge/package.json'), 'utf8'),
    );
    expect(edgePkg.bin?.['panoptesh-edge-lan-daemon']).toBe('./dist/daemon-main.js');
    expect(edgePkg.scripts?.start).toBe('node ./dist/daemon-main.js');
    expect(usbPkg.bin?.['panoptesh-station-usb-bridge']).toBe('./dist/daemon-main.js');
    expect(usbPkg.scripts?.start).toBe('node ./dist/daemon-main.js');

    const edgeCompiled = path.join(REPO_ROOT, 'apps/edge-lan-hardware-service/dist/daemon-main.js');
    const usbCompiled = path.join(REPO_ROOT, 'apps/station-usb-bridge/dist/daemon-main.js');
    expect(fs.existsSync(edgeCompiled)).toBe(true);
    expect(fs.existsSync(usbCompiled)).toBe(true);
    expect(fs.readFileSync(edgeCompiled, 'utf8').startsWith('#!/usr/bin/env node')).toBe(true);
    expect(fs.readFileSync(usbCompiled, 'utf8').startsWith('#!/usr/bin/env node')).toBe(true);

    // 2b. Verify systemd & Windows service templates with mTLS env documentation
    const edgeUnit = fs.readFileSync(
      path.join(REPO_ROOT, 'deploy/hardware-daemons/panoptesh-edge-lan.service'),
      'utf8',
    );
    const usbUnit = fs.readFileSync(
      path.join(REPO_ROOT, 'deploy/hardware-daemons/panoptesh-station-usb.service'),
      'utf8',
    );
    const winPs1 = fs.readFileSync(
      path.join(REPO_ROOT, 'deploy/hardware-daemons/install-windows-services.ps1'),
      'utf8',
    );
    for (const tpl of [edgeUnit, usbUnit, winPs1]) {
      expect(tpl).toContain('PANOPTESH_DAEMON_TLS_KEY_PATH');
      expect(tpl).toContain('PANOPTESH_DAEMON_TLS_CERT_PATH');
      expect(tpl).toContain('PANOPTESH_DAEMON_TLS_CA_PATH');
    }

    // 2c. Bounded spool queue defaults to 1,000 and fails closed when full
    const defaultQueue = new BoundedEscPosSpoolQueue();
    expect(defaultQueue.capacity()).toBe(ESCPOS_MAX_SPOOL_QUEUE_DEPTH);
    expect(ESCPOS_MAX_SPOOL_QUEUE_DEPTH).toBe(1000);

    const tinyQueue = new BoundedEscPosSpoolQueue(2);
    tinyQueue.enqueue({
      deviceCode: 'PRN_HOT_01',
      endpointHost: '192.168.50.21',
      endpointPort: 9100,
      rawHex: '1b40',
      byteLength: 2,
      decodedPc857Text: 'A',
      hasCutCommand: true,
      receivedAtUtc: new Date().toISOString(),
    });
    tinyQueue.enqueue({
      deviceCode: 'PRN_HOT_01',
      endpointHost: '192.168.50.21',
      endpointPort: 9100,
      rawHex: '1b40',
      byteLength: 2,
      decodedPc857Text: 'B',
      hasCutCommand: true,
      receivedAtUtc: new Date().toISOString(),
    });
    expect(() =>
      tinyQueue.enqueue({
        deviceCode: 'PRN_HOT_01',
        endpointHost: '192.168.50.21',
        endpointPort: 9100,
        rawHex: '1b40',
        byteLength: 2,
        decodedPc857Text: 'C',
        hasCutCommand: true,
        receivedAtUtc: new Date().toISOString(),
      }),
    ).toThrow(EscPosSpoolQueueFullError);

    // 2d. Live daemon resolves DB-registered printer (192.168.50.21:9100) — zero loopback stub
    const prevBypass = process.env['PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT'];
    process.env['PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT'] = 'true';
    const dispatchedTargets: Array<{ host: string; port: number; bytes: number }> = [];
    const token = 'test-edge-s06-token';
    const daemon = await startEdgeLanHardwareDaemon({
      httpPort: 0,
      serviceAuthToken: token,
      maxSpoolQueueDepth: 2,
      heartbeatIntervalMs: 0,
      pgTenantUuid: tenantA,
      pgQueryFn: (sql, params) =>
        driver.withTenantTransaction(tenantA, (client) =>
          client.query<Record<string, unknown>>(sql, params),
        ),
      escPosTransport: {
        send: async (host, port, payload) => {
          dispatchedTargets.push({ host, port, bytes: payload.length });
        },
      },
    });

    try {
      expect(daemon.tcpServer).toBeUndefined();

      // Dispatch to DB-registered PRN_HOT_01
      const r1 = await fetch(`${daemon.httpUrl}/api/escpos/spool-tcp`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-hardware-service-token': token,
        },
        body: JSON.stringify({ deviceCode: 'PRN_HOT_01', text: 'Siparis #101\n' }),
      });
      expect(r1.status).toBe(200);
      const j1 = (await r1.json()) as Record<string, unknown>;
      expect(j1['deviceCode']).toBe('PRN_HOT_01');
      expect(j1['endpointHost']).toBe('192.168.50.21');
      expect(j1['endpointPort']).toBe(9100);
      expect(dispatchedTargets[0]).toMatchObject({ host: '192.168.50.21', port: 9100 });

      // Unregistered device fails closed (503 ESCPOS_PRINTER_NOT_REGISTERED)
      const rUnreg = await fetch(`${daemon.httpUrl}/api/escpos/spool-tcp`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-hardware-service-token': token,
        },
        body: JSON.stringify({ deviceCode: 'NO_SUCH_PRINTER', text: 'Test\n' }),
      });
      expect(rUnreg.status).toBe(503);
      const jUnreg = (await rUnreg.json()) as Record<string, unknown>;
      expect(jUnreg['error']).toBe('ESCPOS_PRINTER_NOT_REGISTERED');

      // Second job fills bounded queue (capacity=2), third job fails closed (503 ESCPOS_SPOOL_QUEUE_FULL)
      const r2 = await fetch(`${daemon.httpUrl}/api/escpos/spool-tcp`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-hardware-service-token': token,
        },
        body: JSON.stringify({ deviceCode: 'PRN_HOT_01', text: 'Siparis #102\n' }),
      });
      expect(r2.status).toBe(200);

      const r3 = await fetch(`${daemon.httpUrl}/api/escpos/spool-tcp`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-hardware-service-token': token,
        },
        body: JSON.stringify({ deviceCode: 'PRN_HOT_01', text: 'Siparis #103\n' }),
      });
      expect(r3.status).toBe(503);
      const j3 = (await r3.json()) as Record<string, unknown>;
      expect(j3['error']).toBe('ESCPOS_SPOOL_QUEUE_FULL');

      // Daemon heartbeat updates DB
      const updatedCount = await daemon.runHeartbeatOnce();
      expect(updatedCount).toBeGreaterThanOrEqual(1);
    } finally {
      await daemon.stop();
      if (prevBypass === undefined) {
        delete process.env['PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT'];
      } else {
        process.env['PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT'] = prevBypass;
      }
    }
  });

  it('3. EGM KBS & Jandarma JBS SOAP 1.2 dialects pass golden XML fixture validation (GIRIS, CIKIS, ODA_DEGISIKLIGI) + certification checklist exists', async () => {
    expect(resolveKbsAuthorityDialect('EGM_POLIS')).toBe('EGM_KBS_SOAP');
    expect(resolveKbsAuthorityDialect('JANDARMA')).toBe('JANDARMA_JBS_SOAP');
    expect(getKbsDialectProfile('EGM_KBS_SOAP').endpointUrl).toContain('kbs.egm.gov.tr');
    expect(getKbsDialectProfile('JANDARMA_JBS_SOAP').endpointUrl).toContain('jbs.jandarma.gov.tr');

    const dialects = [
      {
        dialect: 'EGM_KBS_SOAP' as const,
        jurisdiction: 'EGM_POLIS' as const,
        expectedNs: 'https://kbs.egm.gov.tr/KBS_Tesis_Servis',
        expectedOp: 'MusteriBildirim',
        expectedAuthority: 'EMNIYET_GENEL_MUDURLUGU',
      },
      {
        dialect: 'JANDARMA_JBS_SOAP' as const,
        jurisdiction: 'JANDARMA' as const,
        expectedNs: 'https://jbs.jandarma.gov.tr/JBS_Tesis_Servis',
        expectedOp: 'KonaklamaBildirim',
        expectedAuthority: 'JANDARMA_GENEL_KOMUTANLIGI',
      },
    ];

    const eventTypes = ['GIRIS', 'CIKIS', 'ODA_DEGISIKLIGI'] as const;

    for (const d of dialects) {
      for (const eventType of eventTypes) {
        const validated = parseAndValidateKbsOutboxPayload({
          eventType,
          tckn: '10000000146',
          firstName: 'Ahmet & Ali',
          lastName: 'Yilmaz <VIP>',
          birthDate: '1985-04-12',
          citizenshipCountry: 'TR',
          gender: 'M',
          roomNumber: '402',
          eventTimestampIso: '2026-09-01T14:30:00Z',
          facilityCode: 'FAC-1774-09',
          jurisdiction: d.jurisdiction,
          guests: [
            {
              identityNumber: '10000000146',
              documentType: 'TC_KIMLIK_KARTI',
              firstName: 'Ahmet & Ali',
              lastName: 'Yilmaz <VIP>',
              birthDate: '1985-04-12',
              citizenshipCountry: 'TR',
              gender: 'M',
            },
            {
              identityNumber: 'DE9876543',
              documentType: 'YABANCI_PASAPORT',
              firstName: 'Klara',
              lastName: 'Weber',
              birthDate: '1988-09-21',
              citizenshipCountry: 'DE',
              gender: 'F',
            },
          ],
        });

        const innerXml = buildKbsInnerXmlFromPayload(validated, `idem-${d.dialect}-${eventType}`);
        const req = buildKbsSoap12Request({
          innerXmlPayload: innerXml,
          dialect: d.dialect,
          eventType,
          facilityCode: 'FAC-1774-09',
          operatorTckn: '10000000146',
          operatorPassword: 'P@ss&<Secret>',
          timeoutMs: 8000,
        });

        expect(req.dialect).toBe(d.dialect);
        expect(req.timeoutMs).toBe(8000);
        expect(req.headers['Content-Type']).toContain(`action="${d.expectedNs}/${d.expectedOp}/${eventType}"`);
        expect(req.headers.SOAPAction).toBe(`"${d.expectedNs}/${d.expectedOp}/${eventType}"`);
        expect(req.envelopeXml).toContain(`xmlns:kbs="${d.expectedNs}"`);
        expect(req.envelopeXml).toContain(`<kbs:${d.expectedOp}>`);
        expect(req.envelopeXml).toContain(`kbsAuthority="${d.expectedAuthority}"`);
        expect(req.envelopeXml).toContain(`<IslemTipi>${eventType}</IslemTipi>`);
        // Strict XML escaping
        expect(req.envelopeXml).toContain('AHMET &amp; ALI');
        expect(req.envelopeXml).toContain('YILMAZ &lt;VIP&gt;');
        expect(req.envelopeXml).toContain('P@ss&amp;&lt;Secret&gt;');
        // Primary + companion guests emitted
        expect(req.envelopeXml).toContain('<KimlikNo>10000000146</KimlikNo>');
        expect(req.envelopeXml).toContain('<KimlikNo>DE9876543</KimlikNo>');
        expect(req.envelopeXml).toContain('<Uyruk>DEU</Uyruk>');
      }
    }

    // Verify dispatchKbsSoap12Request passes AbortSignal and validates ACK
    let observedSignal: AbortSignal | null | undefined;
    const prepared = buildKbsSoap12Request({
      innerXmlPayload: '<KbsKonaklamaBildirim />',
      dialect: 'EGM_KBS_SOAP',
      eventType: 'GIRIS',
      facilityCode: 'FAC-1774-09',
      operatorTckn: '10000000146',
      operatorPassword: 'secret',
    });
    expect(prepared.timeoutMs).toBe(DEFAULT_KBS_SOAP_TIMEOUT_MS);

    const dispatchRes = await dispatchKbsSoap12Request(prepared, async (_url, init) => {
      observedSignal = init?.signal;
      return new Response(
        `<soap:Envelope><soap:Body><ResultCode>0</ResultCode><AckRef>EGM-ACK-2026-01</AckRef></soap:Body></soap:Envelope>`,
        { status: 200, headers: { 'content-type': 'application/soap+xml' } },
      );
    });
    expect(observedSignal).toBeDefined();
    expect(dispatchRes.acknowledged).toBe(true);
    expect(dispatchRes.ackRef).toBe('EGM-ACK-2026-01');

    // Verify docs/KBS_CERTIFICATION_CHECKLIST.md exists and is honest
    const checklistPath = path.join(REPO_ROOT, 'docs/KBS_CERTIFICATION_CHECKLIST.md');
    expect(fs.existsSync(checklistPath)).toBe(true);
    const checklist = fs.readFileSync(checklistPath, 'utf8');
    expect(checklist).toContain('EGM_KBS_SOAP');
    expect(checklist).toContain('JANDARMA_JBS_SOAP');
    expect(checklist).toContain('No live authority certification is claimed');
  });

  it('4. Night Audit pre-check surfaces KBS_DELIVERY_FAILURES as WARNING_REQUIRES_COMPLIANCE_ACK and allows non-blocking rollover with audited compliance escalation', async () => {
    // Seed a DEAD_LETTER KBS outbox row for tenantA (with zero financial/operational blockers)
    await driver.withTenantTransaction(tenantA, async (client) => {
      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, target_system, idempotency_key,
           payload_jsonb, delivery_status
         ) VALUES (
           $1::uuid, $2::uuid, 'KBS_EGM', $3,
           '{"eventType":"GIRIS","roomNumber":"101"}'::jsonb, 'DEAD_LETTER'
         )`,
        [crypto.randomUUID(), tenantA, `kbs-dead-letter-${suf}`],
      );
    });

    const pre = await folioRepo.getNightAuditPreCheck(tenantA);
    expect(pre.kbsDeliveryFailuresCount).toBe(1);
    expect(pre.canRollover).toBe(true);
    expect(pre.canRolloverCleanly).toBe(true);
    expect(pre.complianceWarnings).toHaveLength(1);
    expect(pre.complianceWarnings[0]).toMatchObject({
      code: 'KBS_DELIVERY_FAILURES',
      severity: 'WARNING_REQUIRES_COMPLIANCE_ACK',
      count: 1,
    });

    // Rollover succeeds WITHOUT forceRollover (no financial deadlock during EGM/Jandarma outage)
    const rollover = await folioRepo.executeNightAuditRollover(tenantA, {
      actorUserId: staffA,
    });
    expect(rollover.closedBusinessDate).toBe(businessDate);
    expect(rollover.nextBusinessDate).toBe('2026-09-02');

    // Verify audited compliance escalation event was persisted in public.audit_trail_events
    const auditRows = await driver.withTenantTransaction(tenantA, async (client) => {
      const r = await client.query<{
        action_type: string;
        reason_code: string;
        public_diff_jsonb: Record<string, unknown>;
        event_sha256: string;
      }>(
        `SELECT action_type, reason_code, public_diff_jsonb, event_sha256
           FROM public.audit_trail_events
          WHERE tenant_id = $1::uuid
            AND action_type = 'KBS_COMPLIANCE_ESCALATION'`,
        [tenantA],
      );
      return r.rows;
    });
    expect(auditRows).toHaveLength(1);
    expect(auditRows[0]?.reason_code).toBe('KBS_OUTAGE_WARNING_ACK');
    expect(auditRows[0]?.public_diff_jsonb).toMatchObject({
      closedDate: businessDate,
      code: 'KBS_DELIVERY_FAILURES',
      severity: 'WARNING_REQUIRES_COMPLIANCE_ACK',
      kbsDeliveryFailuresCount: 1,
      nonBlockingFinancialRollover: true,
    });
    expect(auditRows[0]?.event_sha256).toMatch(/^[a-f0-9]{64}$/);
  });
});
