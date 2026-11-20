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
  type GuestOwnerSuperAppServer,
} from '../index.js';

describe('Sister Apps Standalone Servers — Guest & Devremülk Co-Owner SuperApp Server', () => {
  let server: GuestOwnerSuperAppServer;
  let baseUrl: string;

  beforeAll(async () => {
    server = createGuestOwnerSuperAppServer({ tenantId: 'test-tenant' });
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
  });

  beforeEach(() => {
    resetLiveGuestOwnerSuperAppStore('test-tenant');
  });

  // ==========================================================================
  // 1. Static & PWA Assets
  // ==========================================================================

  it('1. GET / serves complete server-rendered HTML document with PWA Manifest, Service Worker, and interactive forms', async () => {
    const res = await fetch(`${baseUrl}/?tenantId=test-tenant`);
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
    const res = await fetch(`${baseUrl}/owner-portal?tenantId=test-tenant`);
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
    const res = await fetch(`${baseUrl}/api/superapp/live-state?tenantId=test-tenant`);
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

  it('6. POST /api/superapp/mobile-checkin registers check-in, issues BLE key, increments revision, and updates GET / HTML', async () => {
    const postRes = await fetch(`${baseUrl}/api/superapp/mobile-checkin?tenantId=test-tenant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reservationId: 'RES-VIP-994',
        guestName: 'Av. Mehmet Ali Kaya',
        unitNumber: 'Villa Deluxe 108',
      }),
    });

    expect(postRes.status).toBe(200);
    const postJson = (await postRes.json()) as {
      ok: boolean;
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
    expect(postJson.checkIn.reservationId).toBe('RES-VIP-994');
    expect(postJson.checkIn.guestName).toBe('Av. Mehmet Ali Kaya');
    expect(postJson.checkIn.unitNumber).toBe('Villa Deluxe 108');
    expect(postJson.checkIn.status).toBe('CHECKED_IN_BLE_ISSUED');
    expect(postJson.checkIn.bleKeyTokenId).toMatch(/^BLE-KALE-/);
    expect(postJson.revision).toBe(1);

    // Verify GET / HTML renders new check-in within data-testid="superapp-live-domain-records"
    const getRes = await fetch(`${baseUrl}/?tenantId=test-tenant`);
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
      headers: { 'Content-Type': 'application/json' },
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
    const htmlRes = await fetch(`${baseUrl}/owner-portal?tenantId=test-tenant`);
    const html = await htmlRes.text();
    expect(html).toContain('data-testid="deed-rci-status-DEED-KMK-AYDIN-303-P10"');
    expect(html).toContain('DEPOSITED_RCI');
  });

  it('8. POST /api/superapp/rci-deposit strictly rejects < 15-day periods with 400 KMK_59_MIN_15_DAYS_VIOLATION', async () => {
    const res = await fetch(`${baseUrl}/api/superapp/rci-deposit?tenantId=test-tenant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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
      headers: { 'Content-Type': 'application/json' },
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
    const portalRes = await fetch(`${baseUrl}/owner-portal?tenantId=test-tenant`);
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
      headers: { 'Content-Type': 'application/json' },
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
      headers: { 'Content-Type': 'application/json' },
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
      headers: { 'Content-Type': 'application/json' },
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
      headers: { 'Content-Type': 'application/json' },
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
      headers: { 'Content-Type': 'application/json' },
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
      headers: { 'Content-Type': 'application/json' },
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
});
