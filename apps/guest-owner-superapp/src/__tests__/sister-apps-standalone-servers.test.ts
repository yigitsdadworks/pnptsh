/**
 * @panoptesh/guest-owner-superapp — Sister Apps Standalone Servers Test Suite
 *
 * Comprehensive Vitest HTTP test suite for Guest & Devremülk Co-Owner SuperApp:
 * 1. GET / serves complete server-rendered HTML document with PWA Web Manifest & Service Worker.
 * 2. GET /owner-portal serves Devremülk Owner Portal workstation view.
 * 3. GET /manifest.webmanifest serves valid PWA Manifest (name: 'Narven Guest & Devremülk Co-Owner SuperApp', display: 'standalone').
 * 4. GET /sw.js serves valid Service Worker caching deed certificates, BLE room key credentials, and resort maps.
 * 5. GET /api/superapp/live-state returns initial JSON snapshot of live store.
 * 6. POST /api/superapp/mobile-checkin registers check-in, issues BLE key token, and renders in GET / HTML (data-testid="superapp-live-domain-records").
 * 7. POST /api/superapp/rci-deposit allows >= 15-day period deposit under Law 634 KMK Art. 59 and marks DEPOSITED_RCI.
 * 8. POST /api/superapp/rci-deposit strictly rejects < 15-day periods with 400 KMK_59_MIN_15_DAYS_VIOLATION.
 * 9. POST /api/superapp/aidat-mahsup computes 20% GVK Art. 94 Stopaj (041), VUK Art. 234 Gider Pusulası, and renders in GET /owner-portal HTML.
 * 10. POST /api/superapp/assembly-vote enforces Law 634 KMK Art. 31/1 1/3 single-owner voting cap.
 * 11. POST /api/superapp/assembly-vote enforces Law 634 KMK Art. 31/3 Board Discharge (İbra) conflict exclusion.
 * 12. Enforces zero .toNumber() occurrences across entire guest-owner-superapp codebase.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import type { AddressInfo } from 'node:net';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  createGuestOwnerSuperAppServer,
  resetLiveGuestOwnerSuperAppStore,
  mintGuestOrOwnerSubjectToken,
  type GuestOwnerSuperAppServer,
} from '../index.js';
import { mintSignedSessionToken } from '@panoptesh/kernel';
import {
  ensureTestAuthEnvironment,
  mintSignedTestGuestHeaders,
  mintSignedTestOwnerHeaders,
  mintSignedTestStaffSession,
  TEST_KALE_ENCODER_AES_HEX,
  TEST_PCI_VAULT_KEK,
} from '@panoptesh/kernel/testing';
import {
  MockPcscCardReaderTransport,
  MockVposAcquirerServer,
} from '../../../../tools/hil-hardware-simulators/src/hardware-daemon-simulators.js';
import {
  getSharedPostgresPoolDriver,
  PostgresPoolSqlDriver,
} from '@panoptesh/db';
import { clearTestTenantOperationalStateAsync } from '@panoptesh/db/testing';
import {
  startPciTokenizationVaultDaemon,
  type PciTokenizationVaultDaemonHandle,
} from '@panoptesh/pci-tokenization-vault';
import {
  startStationUsbBridgeDaemon,
  type StationUsbBridgeDaemonHandle,
} from '@panoptesh/station-usb-bridge';

describe('Sister Apps Standalone Servers — Guest & Devremülk Co-Owner SuperApp Server', () => {
  let server: GuestOwnerSuperAppServer;
  let baseUrl: string;
  let usbBridgeHandle: StationUsbBridgeDaemonHandle;
  let vposServer: MockVposAcquirerServer;
  let pciVaultHandle: PciTokenizationVaultDaemonHandle;
  let sessionHmacSecret: string;
  let pciServiceToken: string;
  let hardwareServiceToken: string;
  let cookieHeader: { Cookie: string };
  let authJsonHeaders: Record<string, string>;

  beforeAll(async () => {
    const authEnv = ensureTestAuthEnvironment();
    sessionHmacSecret = authEnv.sessionHmacSecret;
    pciServiceToken = authEnv.pciServiceToken;
    hardwareServiceToken = authEnv.hardwareServiceToken;
    const gmCookie = mintSignedTestStaffSession({}, sessionHmacSecret);
    cookieHeader = { Cookie: gmCookie };
    authJsonHeaders = { 'Content-Type': 'application/json', Cookie: gmCookie };

    await clearTestTenantOperationalStateAsync(getSharedPostgresPoolDriver(), 'test-tenant', 'guest-superapp');
    vposServer = new MockVposAcquirerServer();
    const vposUrl = await vposServer.start('127.0.0.1', 0);
    [usbBridgeHandle, pciVaultHandle] = await Promise.all([
      startStationUsbBridgeDaemon({
        host: '127.0.0.1',
        port: 0,
        masterKeyHex: TEST_KALE_ENCODER_AES_HEX,
        cardReaderTransport: new MockPcscCardReaderTransport(),
        serviceAuthToken: hardwareServiceToken,
      }),
      startPciTokenizationVaultDaemon({
        host: '127.0.0.1',
        port: 0,
        masterKek: TEST_PCI_VAULT_KEK,
        serviceAuthToken: pciServiceToken,
        vposConfig: { gatewayUrl: vposUrl },
        disableDiskStore: true,
      }),
    ]);
    server = createGuestOwnerSuperAppServer({
      tenantId: 'test-tenant',
      sessionHmacSecret,
      hardwareDaemons: {
        usbBridgeUrl: usbBridgeHandle.url,
        hardwareServiceToken,
        pciVaultUrl: pciVaultHandle.url,
        pciServiceToken,
      },
    });
    await new Promise<void>((resolvePromise) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolvePromise();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolvePromise, reject) => {
      server.close((err) => (err ? reject(err) : resolvePromise()));
    });
    await Promise.all([usbBridgeHandle.stop(), pciVaultHandle.stop(), vposServer.stop()]);
  });

  beforeEach(async () => {
    await clearTestTenantOperationalStateAsync(getSharedPostgresPoolDriver(), 'test-tenant', 'guest-superapp');
    resetLiveGuestOwnerSuperAppStore('test-tenant');
  });

  // ==========================================================================
  // 1. Static & PWA Assets
  // ==========================================================================

  it('1. GET / serves complete server-rendered HTML document with PWA Manifest, Service Worker, and interactive forms', async () => {
    const res = await fetch(`${baseUrl}/?tenantId=test-tenant`, { headers: cookieHeader });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');

    const html = await res.text();
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
    expect(html).toContain('navigator.serviceWorker.register(\'/sw.js\')');
    expect(html).toContain('data-testid="guest-owner-superapp-root"');
    expect(html).toContain('data-testid="superapp-nav-bar"');
    expect(html).toContain('data-testid="superapp-interactive-workstations"');
    expect(html).toContain('data-testid="superapp-live-domain-records"');
    expect(html).toContain('data-rpc-form="true"');
  });

  it('2. GET /owner-portal serves Devremülk Owner Portal workstation HTML document', async () => {
    const res = await fetch(`${baseUrl}/owner-portal?tenantId=test-tenant`, { headers: cookieHeader });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');

    const html = await res.text();
    expect(html).toContain('data-testid="app-06-owner-portal"');
    expect(html).toContain('data-testid="tapu-status-panel"');
    expect(html).toContain('data-testid="aidat-ledger-panel"');
    expect(html).toContain('data-testid="rci-rental-pool-panel"');
    expect(html).toContain('data-testid="superapp-live-domain-records"');
  });

  it('3. GET /manifest.webmanifest serves valid PWA Web App Manifest', async () => {
    const res = await fetch(`${baseUrl}/manifest.webmanifest`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/manifest+json');

    const manifest = (await res.json()) as { name: string; display: string; short_name: string };
    expect(manifest.name).toBe('Narven Guest & Devremülk Co-Owner SuperApp');
    expect(manifest.display).toBe('standalone');
    expect(manifest.short_name).toBe('NarvenSuperApp');
  });

  it('4. GET /sw.js serves valid Service Worker script caching offline credentials, deeds, and maps', async () => {
    const res = await fetch(`${baseUrl}/sw.js`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/javascript');

    const sw = await res.text();
    expect(sw).toContain('addEventListener(\'install\'');
    expect(sw).toContain('addEventListener(\'activate\'');
    expect(sw).toContain('addEventListener(\'fetch\'');
    expect(sw).toContain('/certificates/owner-tapu-deed-kmk-634');
    expect(sw).toContain('/credentials/ble-room-key-token');
    expect(sw).toContain('/maps/narven-thermal-resort-map');
  });

  it('5. GET /api/superapp/live-state returns JSON snapshot of live domain store', async () => {
    const res = await fetch(`${baseUrl}/api/superapp/live-state?tenantId=test-tenant`, {
      headers: cookieHeader,
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/json');

    const data = (await res.json()) as {
      ok: boolean;
      tenantId: string;
      revision: number;
      mobileCheckIns: unknown[];
      ownerTapuDeeds: unknown[];
      aidatMahsupStatements: unknown[];
      assemblyBallots: unknown[];
    };

    expect(data.ok).toBe(true);
    expect(data.tenantId).toBe('test-tenant');
    expect(data.revision).toBe(0);
    expect(data.mobileCheckIns.length).toBeGreaterThan(0);
    expect(data.ownerTapuDeeds.length).toBeGreaterThan(0);
    expect(data.aidatMahsupStatements.length).toBeGreaterThan(0);
    expect(data.assemblyBallots.length).toBeGreaterThan(0);
  });

  // ==========================================================================
  // 2. Interactive Workstation RPC Endpoints & Live HTML SSR Sync
  // ==========================================================================

  it('6. POST /api/superapp/mobile-checkin enforces KBS identity verification, issues hardware-encoded BLE key via station-usb-bridge, increments revision, and updates GET / HTML', async () => {
    // Missing TCKN/passport for unverified stay must reject with 400 KBS_IDENTITY_VERIFICATION_REQUIRED
    const unverifiedRes = await fetch(`${baseUrl}/api/superapp/mobile-checkin?tenantId=test-tenant`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        reservationId: 'RES-VIP-UNVERIFIED',
        guestName: 'Anonymous Guest',
        unitNumber: 'Villa Deluxe 108',
      }),
    });
    expect(unverifiedRes.status).toBe(400);
    const unverifiedJson = (await unverifiedRes.json()) as { ok: boolean; error: string };
    expect(unverifiedJson.error).toBe('KBS_IDENTITY_VERIFICATION_REQUIRED');

    const postRes = await fetch(`${baseUrl}/api/superapp/mobile-checkin?tenantId=test-tenant`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        reservationId: 'RES-VIP-994',
        guestName: 'Av. Mehmet Ali Kaya',
        tckn: '24681357994',
        unitNumber: 'Villa Deluxe 108',
      }),
    });

    expect(postRes.status).toBe(200);
    const postJson = (await postRes.json()) as {
      ok: boolean;
      encoderSource: string;
      checkIn: {
        reservationId: string;
        guestName: string;
        unitNumber: string;
        bleKeyTokenId: string;
        status: string;
      };
      revision: number;
    };

    expect(postJson.ok).toBe(true);
    expect(postJson.encoderSource).toBe('STATION_USB_BRIDGE');
    expect(postJson.checkIn.reservationId).toBe('RES-VIP-994');
    expect(postJson.checkIn.guestName).toBe('Av. Mehmet Ali Kaya');
    expect(postJson.checkIn.unitNumber).toBe('Villa Deluxe 108');
    expect(postJson.checkIn.status).toBe('CHECKED_IN_BLE_ISSUED');
    expect(postJson.checkIn.bleKeyTokenId).toMatch(/^KALE-DESFIRE-/);
    expect(postJson.revision).toBe(1);

    // Verify GET / HTML renders new check-in within data-testid="superapp-live-domain-records"
    const getRes = await fetch(`${baseUrl}/?tenantId=test-tenant`, { headers: cookieHeader });
    expect(getRes.status).toBe(200);
    const html = await getRes.text();

    expect(html).toContain('data-testid="superapp-live-domain-records"');
    expect(html).toContain('data-testid="live-checkin-RES-VIP-994"');
    expect(html).toContain('Av. Mehmet Ali Kaya');
    expect(html).toContain('Villa Deluxe 108');
    expect(html).toContain('Rev #1');
  });

  it('7. POST /api/superapp/rci-deposit allows >= 15-day period under Law 634 KMK Art. 59 and deposits into RCI Spacebank', async () => {
    const res = await fetch(`${baseUrl}/api/superapp/rci-deposit?tenantId=test-tenant`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        deedId: 'DEED-KMK-AYDIN-303-P10',
        ownerId: 'OWNER-AYDIN-01',
        unitNumber: 'VILLA-303',
        annualPeriodNumber: 10,
        periodDurationDays: 15,
      }),
    });

    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      ok: boolean;
      deed: {
        deedId: string;
        rciSpacebankStatus: string;
        unitShare: string;
        arsaPayi: string;
        periodDurationDays: number;
      };
      revision: number;
    };

    expect(data.ok).toBe(true);
    expect(data.deed.deedId).toBe('DEED-KMK-AYDIN-303-P10');
    expect(data.deed.rciSpacebankStatus).toBe('DEPOSITED_RCI');
    expect(data.deed.unitShare).toBe('1/24');
    expect(data.deed.arsaPayi).toBe('1/10800');
    expect(data.deed.periodDurationDays).toBe(15);
    expect(data.revision).toBe(1);

    // Verify GET /owner-portal HTML reflects DEPOSITED_RCI
    const htmlRes = await fetch(`${baseUrl}/owner-portal?tenantId=test-tenant`, { headers: cookieHeader });
    const html = await htmlRes.text();
    expect(html).toContain('data-testid="deed-rci-status-DEED-KMK-AYDIN-303-P10"');
    expect(html).toContain('DEPOSITED_RCI');
  });

  it('8. POST /api/superapp/rci-deposit strictly rejects < 15-day periods with 400 KMK_59_MIN_15_DAYS_VIOLATION', async () => {
    const res = await fetch(`${baseUrl}/api/superapp/rci-deposit?tenantId=test-tenant`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        deedId: 'DEED-KMK-ILLEGAL-SHORT-PERIOD',
        ownerId: 'OWNER-REJECTED',
        unitNumber: 'VILLA-101',
        annualPeriodNumber: 20,
        periodDurationDays: 7, // 7 days is illegal for Tapulu Devremülk under Law 634 KMK Art. 59
      }),
    });

    expect(res.status).toBe(400);
    const data = (await res.json()) as { ok: boolean; error: string };
    expect(data.ok).toBe(false);
    expect(data.error).toContain('KMK_59_MIN_15_DAYS_VIOLATION');
    expect(data.error).toContain('cannot be shorter than 15 days');
  });

  it('9. POST /api/superapp/aidat-mahsup computes 20% GVK Art. 94 Stopaj (041), VUK 234 Gider Pusulası, and renders in GET /owner-portal HTML', async () => {
    // Owner with 50,000.00 TRY gross rental share and 15,000.00 TRY Aidat dues:
    // - Gross rental share: 50,000.00 TRY
    // - 20% Stopaj withholding (GVK 94/5-a, Muhtasar 041): 10,000.00 TRY
    // - Net after tax: 40,000.00 TRY
    // - Aidat offset: 15,000.00 TRY
    // - Net payout to owner: 25,000.00 TRY
    const res = await fetch(`${baseUrl}/api/superapp/aidat-mahsup?tenantId=test-tenant`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        statementId: 'MAHSUP-2026-ZEHRA-88',
        ownerId: 'OWNER-ZEHRA-KAYA',
        grossRentalShareTry: '50000.00',
        aidatDueTry: '15000.00',
      }),
    });

    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      ok: boolean;
      statement: {
        statementId: string;
        ownerId: string;
        grossRentalShareTry: string;
        stopajWithholding20PctTry: string;
        netAfterTaxTry: string;
        aidatOffsetTry: string;
        netPayoutTry: string;
        giderPusulasiDocNo: string;
        muhtasarCode: string;
      };
      revision: number;
    };

    expect(data.ok).toBe(true);
    expect(data.statement.statementId).toBe('MAHSUP-2026-ZEHRA-88');
    expect(data.statement.ownerId).toBe('OWNER-ZEHRA-KAYA');
    expect(data.statement.grossRentalShareTry).toBe('50000.00');
    expect(data.statement.stopajWithholding20PctTry).toBe('10000.00');
    expect(data.statement.netAfterTaxTry).toBe('40000.00');
    expect(data.statement.aidatOffsetTry).toBe('15000.00');
    expect(data.statement.netPayoutTry).toBe('25000.00');
    expect(data.statement.muhtasarCode).toBe('041');
    expect(data.statement.giderPusulasiDocNo).toBe('GP-VUK234-MAHSUP-2026-ZEHRA-88');
    expect(data.revision).toBe(1);

    // Verify GET /owner-portal HTML contains the newly generated statement and VUK/GVK metadata
    const portalRes = await fetch(`${baseUrl}/owner-portal?tenantId=test-tenant`, { headers: cookieHeader });
    const portalHtml = await portalRes.text();
    expect(portalHtml).toContain('data-testid="live-mahsup-MAHSUP-2026-ZEHRA-88"');
    expect(portalHtml).toContain('GP-VUK234-MAHSUP-2026-ZEHRA-88');
    expect(portalHtml).toContain('Stopaj (20%): -10000.00 TRY [041]');
    expect(portalHtml).toContain('Net Payout: 25000.00 TRY');
  });

  it('10. POST /api/superapp/assembly-vote enforces Law 634 KMK Art. 31/1 1/3 single-owner voting cap', async () => {
    // Dominant owner with 45/100 (45%) share casting vote on general agenda
    const res = await fetch(`${baseUrl}/api/superapp/assembly-vote?tenantId=test-tenant`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        ballotId: 'BAL-DOM-45',
        resolutionId: 'AGENDA-THERMAL-POOL-EXPANSION',
        voterOwnerId: 'DOMINANT-OWNER-45',
        vote: 'KABUL',
        arsaPayi: '45/100',
        isBoardMember: false,
        totalResortOwners: 3,
      }),
    });

    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      ok: boolean;
      ballot: {
        ballotId: string;
        cappedAtOneThird: boolean;
        boardIbraExcluded: boolean;
        EffectiveVotesCount: number;
      };
      tally: {
        cappedOwnersCount: number;
        isMotionPassed: boolean;
      };
      revision: number;
    };

    expect(data.ok).toBe(true);
    expect(data.ballot.ballotId).toBe('BAL-DOM-45');
    // 45% > 33.33% (1/3) -> strictly capped under Law 634 KMK Art. 31/1
    expect(data.ballot.cappedAtOneThird).toBe(true);
    expect(data.ballot.boardIbraExcluded).toBe(false);
    expect(data.ballot.EffectiveVotesCount).toBe(1);
    expect(data.tally.cappedOwnersCount).toBe(1);
    expect(data.revision).toBe(1);
  });

  it('11. POST /api/superapp/assembly-vote enforces Law 634 KMK Art. 31/3 Board Discharge (İbra) conflict exclusion', async () => {
    // Board member voting on BOARD_DISCHARGE_IBRA agenda
    const res = await fetch(`${baseUrl}/api/superapp/assembly-vote?tenantId=test-tenant`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        ballotId: 'BAL-BOARD-IBRA-CONFLICT',
        resolutionId: 'AGENDA-BOARD-ANNUAL-DISCHARGE',
        voterOwnerId: 'BOARD-MEMBER-MUSTAFA',
        vote: 'KABUL',
        arsaPayi: '1/24',
        isBoardMember: true,
        agendaType: 'BOARD_DISCHARGE_IBRA',
        totalResortOwners: 4,
      }),
    });

    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      ok: boolean;
      ballot: {
        ballotId: string;
        cappedAtOneThird: boolean;
        boardIbraExcluded: boolean;
        EffectiveVotesCount: number;
      };
      tally: {
        excludedBoardConflictBallots: number;
      };
      revision: number;
    };

    expect(data.ok).toBe(true);
    expect(data.ballot.ballotId).toBe('BAL-BOARD-IBRA-CONFLICT');
    // Board member excluded from discharge voting under KMK Art. 31/3
    expect(data.ballot.boardIbraExcluded).toBe(true);
    expect(data.ballot.EffectiveVotesCount).toBe(0);
    expect(data.tally.excludedBoardConflictBallots).toBe(1);
    expect(data.revision).toBe(1);
  });

  it('11b. POST /api/superapp/assembly-vote replays prior ballots in store.assemblyBallots so multi-ballot KMK Art. 31 voting tallies accumulate across sequential requests, and POST /api/superapp/book-bath enforces 5D GiST & 4-header geothermal concurrency solver', async () => {
    const agendaId = 'AGENDA-SPRINT06-MULTI-BALLOT-QUORUM';

    // Request 1: Owner A casts 30/100 KABUL
    const vote1Res = await fetch(`${baseUrl}/api/superapp/assembly-vote?tenantId=test-tenant`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        ballotId: 'BAL-MULTI-1',
        resolutionId: agendaId,
        voterOwnerId: 'OWNER-MULTI-A',
        vote: 'KABUL',
        arsaPayi: '30/100',
        totalResortOwners: 3,
      }),
    });
    expect(vote1Res.status).toBe(200);
    const vote1Json = (await vote1Res.json()) as {
      tally: {
        totalBallotsCast: number;
        totalKabulOwners: number;
        totalKabulArsaPayi: string;
        isMotionPassed: boolean;
      };
    };
    expect(vote1Json.tally.totalBallotsCast).toBe(1);
    expect(vote1Json.tally.totalKabulOwners).toBe(1);
    expect(vote1Json.tally.totalKabulArsaPayi).toBe('3/10');
    expect(vote1Json.tally.isMotionPassed).toBe(false);

    // Request 2: Owner B casts 25/100 KABUL -> Replays Owner A's 30/100 + Owner B's 25/100 = 55/100 (11/20 > 50%) and 2/3 owners (> 50%) -> Motion PASSES!
    const vote2Res = await fetch(`${baseUrl}/api/superapp/assembly-vote?tenantId=test-tenant`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        ballotId: 'BAL-MULTI-2',
        resolutionId: agendaId,
        voterOwnerId: 'OWNER-MULTI-B',
        vote: 'KABUL',
        arsaPayi: '25/100',
        totalResortOwners: 3,
      }),
    });
    expect(vote2Res.status).toBe(200);
    const vote2Json = (await vote2Res.json()) as {
      tally: {
        totalBallotsCast: number;
        totalKabulOwners: number;
        totalKabulArsaPayi: string;
        isHeadcountMajorityMet: boolean;
        isArsaPayiMajorityMet: boolean;
        isMotionPassed: boolean;
      };
    };
    expect(vote2Json.tally.totalBallotsCast).toBe(2);
    expect(vote2Json.tally.totalKabulOwners).toBe(2);
    expect(vote2Json.tally.totalKabulArsaPayi).toBe('11/20');
    expect(vote2Json.tally.isHeadcountMajorityMet).toBe(true);
    expect(vote2Json.tally.isArsaPayiMajorityMet).toBe(true);
    expect(vote2Json.tally.isMotionPassed).toBe(true);

    // Verify POST /api/superapp/book-bath enforces 5D GiST slot overlap exclusion and charges Folio Window 2
    const bath1Res = await fetch(`${baseUrl}/api/superapp/book-bath?tenantId=test-tenant`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        facilityId: 'FAM-BATH-01',
        facilityName: 'Sultan Aile Banyosu #1',
        slotTime: '14:00 - 15:30',
        priceTry: '1200.00',
      }),
    });
    expect(bath1Res.status).toBe(200);
    const bath1Json = (await bath1Res.json()) as {
      ok: boolean;
      updatedFolioBalanceTry: string;
      turnaroundMinutes: number;
    };
    expect(bath1Json.ok).toBe(true);
    expect(bath1Json.turnaroundMinutes).toBe(25);
    expect(bath1Json.updatedFolioBalanceTry).toBe('5250.00');

    // Duplicate slot on /api/superapp/book-bath must return 409 SLOT_ALREADY_BOOKED_GIST_EXCLUSION
    const bathDupRes = await fetch(`${baseUrl}/api/superapp/book-bath?tenantId=test-tenant`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        facilityId: 'FAM-BATH-01',
        facilityName: 'Sultan Aile Banyosu #1',
        slotTime: '14:00 - 15:30',
        priceTry: '1200.00',
      }),
    });
    expect(bathDupRes.status).toBe(409);
    const bathDupJson = (await bathDupRes.json()) as { ok: boolean; error: string };
    expect(bathDupJson.ok).toBe(false);
    expect(bathDupJson.error).toBe('SLOT_ALREADY_BOOKED_GIST_EXCLUSION');
  });

  // ==========================================================================
  // 3. Static Code Governance: AST Gate Verification
  // ==========================================================================

  it('12. strictly ensures zero .toNumber() occurrences across guest-owner-superapp codebase', () => {
    const serverPath = resolve(__dirname, '../guest-superapp-server.tsx');
    const screensPath = resolve(__dirname, '../screens/GuestSuperAppScreens.tsx');
    const indexPath = resolve(__dirname, '../index.ts');

    const serverContent = readFileSync(serverPath, 'utf-8');
    const screensContent = readFileSync(screensPath, 'utf-8');
    const indexContent = readFileSync(indexPath, 'utf-8');

    expect(serverContent).not.toContain('.toNumber()');
    expect(screensContent).not.toContain('.toNumber()');
    expect(indexContent).not.toContain('.toNumber()');
  });

  // ==========================================================================
  // 4. SPOT 6 & 9 Hardening — Auth, Subject Scoping, IDOR, Anti-Spoofing, Overlap & Stopaj
  // ==========================================================================

  it('13. SPOT 6 & 9 enforces unconditional auth, strict subject IDOR scoping on :4103 live-state & mutations, and prevents assembly ballot spoofing', async () => {
    resetLiveGuestOwnerSuperAppStore('spot6-auth-tenant');
    const bridgeEvents: Array<{ eventType: string; payload: Record<string, unknown> }> = [];
    const authServer = createGuestOwnerSuperAppServer({
      tenantId: 'spot6-auth-tenant',
      sessionHmacSecret,
      onCrossAppMutation: (ev) => {
        bridgeEvents.push({ eventType: ev.eventType, payload: ev.payload });
      },
    });
    await new Promise<void>((resolvePromise) => authServer.listen(0, '127.0.0.1', () => resolvePromise()));
    const port = (authServer.address() as AddressInfo).port;
    const authUrl = `http://127.0.0.1:${port}`;

    try {
      // Unauthenticated request denied with 401
      const unauth = await fetch(`${authUrl}/api/superapp/live-state`);
      expect(unauth.status).toBe(401);

      // Owner-scoped signed subject token only returns OWNER-AYDIN-01 deeds & leaks zero other guests' mobile check-ins
      const ownerToken = mintGuestOrOwnerSubjectToken('owner', 'OWNER-AYDIN-01', sessionHmacSecret);
      const scopedRes = await fetch(`${authUrl}/api/superapp/live-state`, {
        headers: { 'x-owner-deed-token': ownerToken },
      });
      expect(scopedRes.status).toBe(200);
      const scopedJson = (await scopedRes.json()) as {
        ownerTapuDeeds: Array<{ ownerId: string }>;
        aidatMahsupStatements: Array<{ ownerId: string }>;
        mobileCheckIns: Array<{ bleKeyTokenId: string | null }>;
      };
      expect(scopedJson.ownerTapuDeeds.every((d) => d.ownerId === 'OWNER-AYDIN-01')).toBe(true);
      expect(scopedJson.aidatMahsupStatements.every((s) => s.ownerId === 'OWNER-AYDIN-01')).toBe(
        true,
      );
      expect(scopedJson.mobileCheckIns).toHaveLength(0);

      // Strict :4103 cross-subject IDOR negative tests (403)
      const guestAHeaders = mintSignedTestGuestHeaders('RES-GUEST-A', sessionHmacSecret);
      const ownerAHeaders = mintSignedTestOwnerHeaders('OWNER-A', sessionHmacSecret);

      // Guest A cannot query Guest B live-state -> 403 SUBJECT_IDOR_FORBIDDEN
      const guestReadOther = await fetch(`${authUrl}/api/superapp/live-state?guestId=RES-GUEST-B`, {
        headers: guestAHeaders,
      });
      expect(guestReadOther.status).toBe(403);
      expect(((await guestReadOther.json()) as { error: string }).error).toBe('SUBJECT_IDOR_FORBIDDEN');

      // Guest A reading their own live-state never receives owner ballots/deeds/mahsup or other guest check-ins
      const guestOwnLive = (await (
        await fetch(`${authUrl}/api/superapp/live-state`, { headers: guestAHeaders })
      ).json()) as {
        mobileCheckIns: Array<{ reservationId: string }>;
        ownerTapuDeeds: unknown[];
        aidatMahsupStatements: unknown[];
        assemblyBallots: unknown[];
      };
      expect(guestOwnLive.ownerTapuDeeds).toHaveLength(0);
      expect(guestOwnLive.aidatMahsupStatements).toHaveLength(0);
      expect(guestOwnLive.assemblyBallots).toHaveLength(0);
      expect(guestOwnLive.mobileCheckIns.every((c) => c.reservationId === 'RES-GUEST-A')).toBe(true);

      // Guest A cannot mobile-checkin for RES-GUEST-B -> 403 SUBJECT_IDOR_FORBIDDEN
      const guestCheckInOther = await fetch(`${authUrl}/api/superapp/mobile-checkin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...guestAHeaders },
        body: JSON.stringify({
          reservationId: 'RES-GUEST-B',
          guestName: 'Other Guest',
          tckn: '24681357994',
          unitNumber: 'VILLA-101',
        }),
      });
      expect(guestCheckInOther.status).toBe(403);
      expect(((await guestCheckInOther.json()) as { error: string }).error).toBe(
        'SUBJECT_IDOR_FORBIDDEN',
      );

      // Guest A cannot call owner endpoints aidat-mahsup, assembly-vote, or rci-deposit -> 403 OWNER_DEED_TOKEN_REQUIRED
      for (const ownerEndpoint of [
        '/api/superapp/aidat-mahsup',
        '/api/superapp/assembly-vote',
        '/api/superapp/rci-deposit',
      ]) {
        const resDenied = await fetch(`${authUrl}${ownerEndpoint}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...guestAHeaders },
          body: JSON.stringify({ ownerId: 'OWNER-A', periodDurationDays: 15 }),
        });
        expect(resDenied.status).toBe(403);
        expect(((await resDenied.json()) as { error: string }).error).toBe(
          'OWNER_DEED_TOKEN_REQUIRED',
        );
      }

      // Owner A cannot invoke aidat-mahsup on Owner B -> 403 OWNER_IDOR_FORBIDDEN
      const ownerCrossMahsup = await fetch(`${authUrl}/api/superapp/aidat-mahsup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...ownerAHeaders },
        body: JSON.stringify({
          statementId: 'MAHSUP-IDOR-CHECK',
          ownerId: 'OWNER-B',
          grossRentalShareTry: '50000.00',
          aidatDueTry: '15000.00',
        }),
      });
      expect(ownerCrossMahsup.status).toBe(403);
      expect(((await ownerCrossMahsup.json()) as { error: string }).error).toBe(
        'OWNER_IDOR_FORBIDDEN',
      );

      // Client-supplied spoofed effectiveVotesCounted / status must never override server KMK Art. 31 calculation
      const staffCookie = mintSignedSessionToken(
        {
          actorId: 'ACTOR-GM-PORTAL-01',
          roleCode: 'GENERAL_MANAGER',
          allowedVknIds: ['VKN_HOTEL_OPCO_01'],
          stationId: 'SUPERAPP-PORTAL',
          issuedAtIso: new Date().toISOString(),
          expiresAtIso: new Date(Date.now() + 3600_000).toISOString(),
          authMethod: 'PBKDF2_SHA256_PIN_AND_BADGE',
        },
        sessionHmacSecret,
      );
      const spoofRes = await fetch(`${authUrl}/api/superapp/assembly-vote`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          cookie: staffCookie,
        },
        body: JSON.stringify({
          resolutionId: 'AGENDA-SPOOF-CHECK',
          voterOwnerId: 'BOARD-DIRECTOR-SPOOF',
          vote: 'KABUL',
          agendaType: 'BOARD_DISCHARGE_IBRA',
          isBoardMember: true,
          arsaShare: '0.20',
          effectiveVotesCounted: 999,
          status: 'COUNTED',
        }),
      });
      expect(spoofRes.status).toBe(200);
      const spoofJson = (await spoofRes.json()) as {
        ballot: { EffectiveVotesCount: number; boardIbraExcluded: boolean };
      };
      expect(spoofJson.ballot.boardIbraExcluded).toBe(true);
      expect(spoofJson.ballot.EffectiveVotesCount).toBe(0);
      const voteEvent = bridgeEvents.find((e) => e.eventType === 'SUPERAPP_ASSEMBLY_VOTE');
      expect(voteEvent?.payload['effectiveVotesCounted']).toBe(0);
      expect(voteEvent?.payload['status']).toBe('EXCLUDED_CONFLICT_OF_INTEREST');
    } finally {
      await new Promise<void>((resolvePromise, reject) =>
        authServer.close((err) => (err ? reject(err) : resolvePromise())),
      );
    }
  }, 15_000);

  it('14. SPOT 6.4 enforces 5D slot time-range + 25m turnaround overlap, deterministic ETTN e-Arşiv express-checkout, and separates Operator Fee vs 20% Stopaj', async () => {
    // 1. Time-range overlap on book-thermal-bath: 10:00 - 11:30 blocks 10:30 - 12:00 and turnaround buffer 11:35 - 12:30
    const b1 = await fetch(`${baseUrl}/api/superapp/book-thermal-bath?tenantId=test-tenant`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        bathSuiteId: 'SLOT-OVERLAP-CHECK',
        slotWindow: '10:00 - 11:30',
        priceTry: '1200.00',
      }),
    });
    expect(b1.status).toBe(200);

    const bOverlap = await fetch(`${baseUrl}/api/superapp/book-thermal-bath?tenantId=test-tenant`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        bathSuiteId: 'SLOT-OVERLAP-CHECK',
        slotWindow: '10:30 - 12:00',
        priceTry: '1200.00',
      }),
    });
    expect(bOverlap.status).toBe(409);
    const bOverlapJson = (await bOverlap.json()) as { ok: boolean; error: string };
    expect(bOverlapJson.error).toBe('SLOT_ALREADY_BOOKED_GIST_EXCLUSION');

    const bTurnaroundOverlap = await fetch(
      `${baseUrl}/api/superapp/book-thermal-bath?tenantId=test-tenant`,
      {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          bathSuiteId: 'SLOT-OVERLAP-CHECK',
          slotWindow: '11:35 - 12:30',
          priceTry: '1200.00',
        }),
      },
    );
    expect(bTurnaroundOverlap.status).toBe(409);

    const bClear = await fetch(`${baseUrl}/api/superapp/book-thermal-bath?tenantId=test-tenant`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        bathSuiteId: 'SLOT-OVERLAP-CHECK',
        slotWindow: '12:00 - 13:30',
        priceTry: '1200.00',
      }),
    });
    expect(bClear.status).toBe(200);

    // 2. Express checkout validates payment token, authorizes against PCI Vault, queues outbox, and issues deterministic UUID ETTN + dynamic eArchiveDocNo
    const badPay = await fetch(`${baseUrl}/api/superapp/express-checkout?tenantId=test-tenant`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({ paymentMethod: 'UNSUPPORTED_CRYPTO' }),
    });
    expect(badPay.status).toBe(400);

    const missingTok = await fetch(`${baseUrl}/api/superapp/express-checkout?tenantId=test-tenant`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        folioId: 'FOLIO-TEST-640',
        reservationId: 'RES-TEST-640',
        paymentMethod: 'SAVED_VCC_TOKEN',
      }),
    });
    expect(missingTok.status).toBe(400);
    expect(((await missingTok.json()) as { error: string }).error).toBe('INVALID_PAYMENT_TOKEN');

    const tokRes = await fetch(`${pciVaultHandle.url}/api/pci/tokenize`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-pci-service-token': pciServiceToken,
      },
      body: JSON.stringify({
        pan: '4111111111111111',
        expiryMonth: 12,
        expiryYear: 2028,
        cvv: '123',
        isVirtualCreditCard: false,
      }),
    });
    expect(tokRes.status).toBe(200);
    const { token: paymentToken } = (await tokRes.json()) as { token: string };

    const okCheckout = await fetch(`${baseUrl}/api/superapp/express-checkout?tenantId=test-tenant`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        folioId: 'FOLIO-TEST-640',
        reservationId: 'RES-TEST-640',
        paymentMethod: 'SAVED_VCC_TOKEN',
        paymentToken,
      }),
    });
    expect(okCheckout.status).toBe(200);
    const coJson = (await okCheckout.json()) as {
      ok: boolean;
      ettnUuid: string;
      eArchiveDocNo: string;
      vposAuthCode: string;
      outboxQueued: boolean;
    };
    expect(coJson.vposAuthCode).toBeTruthy();
    expect(coJson.ettnUuid).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(coJson.eArchiveDocNo).not.toBe('GIB2026000491');
    expect(coJson.eArchiveDocNo).toMatch(/^GIB\d{4}[0-9A-F]{8}$/);
    expect(coJson.outboxQueued).toBe(true);

    // 3. Owner Portal renders distinct 30% Operator Management Share and 20% GVK Art. 94 Stopaj (Code 041)
    const ownerHtml = await (await fetch(`${baseUrl}/owner-portal?tenantId=test-tenant`, { headers: cookieHeader })).text();
    expect(ownerHtml).toContain('-30% Operator Management Share:');
    expect(ownerHtml).toContain('-30000.00 TRY');
    expect(ownerHtml).toContain('-20% GVK Art. 94 Stopaj (Code 041):');
    expect(ownerHtml).toContain('-14000.00 TRY');
  });

  it('15. SPOT 6A/6B persists check-ins, GiST thermal bookings, and express-checkout settlements in PostgreSQL across restart, denies settlement when PCI Vault is offline (402), and returns 503 when PostgreSQL is unreachable', async () => {
    const durableTenant = 'spot6b-durable-tenant';
    await clearTestTenantOperationalStateAsync(getSharedPostgresPoolDriver(), durableTenant);
    resetLiveGuestOwnerSuperAppStore(durableTenant);

    // 1. Offline USB bridge falls back safely to PENDING_FRONT_DESK_ENCODER (bleKeyTokenId: null) — never local SHA-256 BLE-KALE
    const noHardwareServer = createGuestOwnerSuperAppServer({
      tenantId: durableTenant,
      sessionHmacSecret,
    });
    await new Promise<void>((r) => noHardwareServer.listen(0, '127.0.0.1', () => r()));
    const noHwUrl = `http://127.0.0.1:${(noHardwareServer.address() as AddressInfo).port}`;

    try {
      const pendingRes = await fetch(`${noHwUrl}/api/superapp/mobile-checkin`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          reservationId: 'RES-PENDING-ENC-01',
          guestName: 'Dr. Selin Demir',
          tckn: '24681357994',
          unitNumber: 'Suite 404',
        }),
      });
      expect(pendingRes.status).toBe(200);
      const pendingJson = (await pendingRes.json()) as {
        encoderSource: string;
        checkIn: { status: string; bleKeyTokenId: string | null };
      };
      expect(pendingJson.encoderSource).toBe('OFFLINE_PENDING_ENCODER');
      expect(pendingJson.checkIn.status).toBe('PENDING_FRONT_DESK_ENCODER');
      expect(pendingJson.checkIn.bleKeyTokenId).toBeNull();

      // Missing/offline PCI Vault rejects express checkout with 402 and preserves folio balance
      const declinedCheckout = await fetch(`${noHwUrl}/api/superapp/express-checkout`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          reservationId: 'RES-PENDING-ENC-01',
          paymentMethod: 'SAVED_VCC_TOKEN',
          paymentToken: 'tok_pan_offline_vault_test_01',
        }),
      });
      expect(declinedCheckout.status).toBe(402);
      const declinedJson = (await declinedCheckout.json()) as { error: string; reason: string };
      expect(declinedJson.error).toBe('PAYMENT_DECLINED');
      expect(declinedJson.reason).toBe('PCI_VAULT_NOT_CONFIGURED');

      // Book a thermal slot and confirm it persists into PostgreSQL GiST table
      const bathRes = await fetch(`${noHwUrl}/api/superapp/book-thermal-bath`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          bathSuiteId: 'SLOT-PG-PERSIST-01',
          suiteName: 'Sultan Aile Banyosu #PG',
          slotWindow: '15:00 - 16:30',
          priceTry: '1200.00',
        }),
      });
      expect(bathRes.status).toBe(200);
    } finally {
      await new Promise<void>((resolvePromise, reject) =>
        noHardwareServer.close((err) => (err ? reject(err) : resolvePromise())),
      );
    }

    // 2. Clear RAM and verify new server hydrates state + enforces 409 GiST exclusion from PG
    resetLiveGuestOwnerSuperAppStore(durableTenant);
    const restartedServer = createGuestOwnerSuperAppServer({
      tenantId: durableTenant,
      sessionHmacSecret,
    });
    await new Promise<void>((r) => restartedServer.listen(0, '127.0.0.1', () => r()));
    const restartedUrl = `http://127.0.0.1:${(restartedServer.address() as AddressInfo).port}`;

    try {
      const liveAfterRestart = (await (
        await fetch(`${restartedUrl}/api/superapp/live-state`, { headers: cookieHeader })
      ).json()) as {
        mobileCheckIns: Array<{ reservationId: string }>;
        folioBalanceTry: string;
      };
      expect(liveAfterRestart.mobileCheckIns.some((m) => m.reservationId === 'RES-PENDING-ENC-01')).toBe(true);
      expect(liveAfterRestart.folioBalanceTry).toBe('5250.00');

      const dupSlotAfterRestart = await fetch(`${restartedUrl}/api/superapp/book-thermal-bath`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          bathSuiteId: 'SLOT-PG-PERSIST-01',
          slotWindow: '15:00 - 16:30',
          priceTry: '1200.00',
        }),
      });
      expect(dupSlotAfterRestart.status).toBe(409);
    } finally {
      await new Promise<void>((resolvePromise, reject) =>
        restartedServer.close((err) => (err ? reject(err) : resolvePromise())),
      );
      await clearTestTenantOperationalStateAsync(getSharedPostgresPoolDriver(), durableTenant);
    }

    // 3. Dead PostgreSQL returns 503 POSTGRES_PERSISTENCE_UNAVAILABLE
    const deadDriver = new PostgresPoolSqlDriver({
      connectionString: 'postgres://postgres:postgres@127.0.0.1:59999/panoptesh_test',
    });
    const deadServer = createGuestOwnerSuperAppServer({
      tenantId: 'spot6b-dead-pg',
      pgDriver: deadDriver,
      sessionHmacSecret,
    });
    await new Promise<void>((r) => deadServer.listen(0, '127.0.0.1', () => r()));
    const deadUrl = `http://127.0.0.1:${(deadServer.address() as AddressInfo).port}`;

    try {
      const deadRes = await fetch(`${deadUrl}/api/superapp/mobile-checkin`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          reservationId: 'RES-DEAD-PG-01',
          guestName: 'Test Guest',
          tckn: '24681357994',
          unitNumber: 'Suite 404',
        }),
      });
      expect(deadRes.status).toBe(503);
      expect(((await deadRes.json()) as { error: string }).error).toBe('POSTGRES_PERSISTENCE_UNAVAILABLE');
    } finally {
      await new Promise<void>((resolvePromise, reject) =>
        deadServer.close((err) => (err ? reject(err) : resolvePromise())),
      );
      await deadDriver.close().catch(() => {});
    }
  });
});
