import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grantServerVerifiedCheckerApproval } from '@panoptesh/kernel';
import {
  CoreFolioAndNightAuditRepository,
  ExternalIntegrationHubRepository,
  PostgresPoolSqlDriver,
  PostgresSubjectEncryptionKeyRepository,
  ReservationLifecycleRepository,
  TimeshareHoaRepository,
  normalizeStatutoryKdvPct,
  normalizeStatutoryKonaklamaPct,
  resolveKvkkArt9CrossBorderNotice,
} from '../index.js';

const DB_URL =
  process.env['DATABASE_URL'] ??
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Wave-15 Sprint 04 — Turkish Statutory Depth (Package Tax Split, Cayma EOD, KVKK, KBS, e-Defter)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const resRepo = new ReservationLifecycleRepository(driver);
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const tsRepo = new TimeshareHoaRepository(driver);
  const kvkkRepo = new PostgresSubjectEncryptionKeyRepository({ driver });
  const hubRepo = new ExternalIntegrationHubRepository(driver);

  const tenantId = crypto.randomUUID();
  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const unit1Id = crypto.randomUUID();
  const unit2Id = crypto.randomUUID();
  const unit3Id = crypto.randomUUID();
  const staffCheckerId = crypto.randomUUID();

  const businessDate = '2026-06-10';
  const nextBusinessDate = '2026-06-11';

  beforeAll(async () => {
    await driver.withTransaction(async (client) => {
      await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [tenantId]);

      await client.query(
        `INSERT INTO public.resort_tenant_campus (
           tenant_id, campus_code, campus_name, current_business_date, default_currency
         ) VALUES ($1::uuid, $2, 'Wave15 Sprint04 Statutory Resort', $3::date, 'TRY')`,
        [tenantId, `W15S04-${tenantId.slice(0, 6).toUpperCase()}`, businessDate],
      );

      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name,
           entity_role, logo_company_nr, logo_period_nr
         ) VALUES ($1::uuid, $2::uuid, $3, 'Wave15 S04 Otel A.S.', 'Afyonkarahisar VD', 'HOTEL_OPERATOR', 1, 1)`,
        [vknId, tenantId, String(Math.floor(1000000000 + Math.random() * 8999999999))],
      );

      await client.query(
        `UPDATE public.resort_tenant_campus SET seller_vkn_id = $2::uuid WHERE tenant_id = $1::uuid`,
        [tenantId, vknId],
      );

      // Seed valid Turkish statutory tax schedules (10% KDV, 2% Konaklama)
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (
           tenant_id, tax_type_code, rate_percent, effective_from
         ) VALUES
           ($1::uuid, 'KDV_10', 10.0000, DATE '2024-01-01'),
           ($1::uuid, 'KONAKLAMA_VERGISI', 2.0000, DATE '2024-01-01')`,
        [tenantId],
      );

      await client.query(
        `INSERT INTO public.campus_building_block (
           block_id, tenant_id, block_code, block_name, block_type, kbs_authority_type, kbs_tesis_kodu
         ) VALUES ($1::uuid, $2::uuid, 'BLK-A', 'Main Block', 'HOTEL', 'EGM', 'BLOCK-FALLBACK-001')`,
        [blockId, tenantId],
      );

      await client.query(
        `INSERT INTO public.unit_category (
           category_id, tenant_id, category_code, category_name_tr, base_occupancy_adults, max_adults, max_children
         ) VALUES ($1::uuid, $2::uuid, 'STD-UAI', 'Standard UAI Room', 2, 4, 2)`,
        [categoryId, tenantId],
      );

      for (const [uid, num] of [
        [unit1Id, '401'],
        [unit2Id, '402'],
        [unit3Id, '403'],
      ] as const) {
        await client.query(
          `INSERT INTO public.physical_unit (
             unit_id, tenant_id, block_id, category_id, seller_vkn_id,
             unit_number, floor_number, hk_section_code, fo_occupancy_status, hk_condition_status
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6, 4, 'SEC-4', 'VACANT', 'INSPECTED')`,
          [uid, tenantId, blockId, categoryId, vknId, num],
        );
      }

      await client.query(
        `INSERT INTO public.iam_staff_user (
           user_id, tenant_id, username, full_name, role_code, department_no, is_active, privilege_tier
         ) VALUES ($1::uuid, $2::uuid, $3, 'Supervisor Checker', 'GENERAL_MANAGER', 1, TRUE, 30)`,
        [staffCheckerId, tenantId, `checker_${tenantId.slice(0, 6)}`],
      );
    });
  });

  afterAll(async () => {
    await driver.close();
  });

  it('O-P1-1: board_basis_tax_component rejects share_pct != 100.00 and Night Audit splits UAI room/food/alcohol KDV & KV exact to the kurus', async () => {
    // 1. Deferred constraint trigger rejects SUM(share_pct) != 100.00
    await expect(
      driver.withTenantTransaction(tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.board_basis_tax_component (
             tenant_id, board_basis_code, component_code, share_pct, kdv_rate_pct, konaklama_tax_rate_pct,
             usali_schedule_code, logo_gl_account_code, trx_code
           ) VALUES
             ($1::uuid, 'AI', 'ROOM', 60.00, 10.00, 2.00, 'ROOMS', '600.01.001', 'ROOM_NIGHT_AUDIT_REV'),
             ($1::uuid, 'AI', 'FOOD_NON_ALC', 25.00, 10.00, 0.00, 'FNB', '600.02.001', 'PKG_FOOD_NON_ALC_REV')`,
          [tenantId],
        );
      }),
    ).rejects.toThrow(/BOARD_BASIS_TAX_COMPONENT_SUM_INVALID/);

    // 2. Seed valid UAI 100.00% split: ROOM 60% (10% KDV + 2% KV), FOOD_NON_ALC 25% (10% KDV), ALCOHOLIC_BEV 15% (20% KDV)
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.board_basis_tax_component (
           tenant_id, board_basis_code, component_code, share_pct, kdv_rate_pct, konaklama_tax_rate_pct,
           usali_schedule_code, logo_gl_account_code, trx_code
         ) VALUES
           ($1::uuid, 'UAI', 'ROOM', 60.00, 10.00, 2.00, 'ROOMS', '600.01.001', 'ROOM_NIGHT_AUDIT_REV'),
           ($1::uuid, 'UAI', 'FOOD_NON_ALC', 25.00, 10.00, 0.00, 'FNB', '600.02.001', 'PKG_FOOD_NON_ALC_REV'),
           ($1::uuid, 'UAI', 'ALCOHOLIC_BEV', 15.00, 20.00, 0.00, 'FNB', '600.02.020', 'PKG_ALCOHOL_BEV_REV')`,
        [tenantId],
      );
    });

    // 3. Create and check in a 2-night UAI stay at 10,000.00 TRY/night (20,000.00 total)
    const created = await resRepo.createReservation(tenantId, {
      guest: {
        firstName: 'Ahmet',
        lastName: 'Yilmaz',
        citizenshipCountry: 'TR',
        tcknOrPassport: '10000000146',
        birthDate: '1988-05-12',
        gender: 'M',
        fatherName: 'MEHMET',
        motherName: 'AYSE',
      },
      unitId: unit1Id,
      arrivalDate: businessDate,
      departureDate: '2026-06-12',
      adultCount: 2,
      boardBasisCode: 'UAI',
      agreedTotalTry: 20000.0,
    });
    await resRepo.transitionReservationStatus(tenantId, created.reservation_id, 'CHECKED_IN', {
      tcknOrPassport: '10000000146',
      citizenshipCountry: 'TR',
      birthDate: '1988-05-12',
      gender: 'M',
      fatherName: 'MEHMET',
      motherName: 'AYSE',
    });

    // 4. Execute Night Audit for 2026-06-10
    const rollover = await folioRepo.executeNightAuditRollover(tenantId, {
      forceRollover: false,
    });
    expect(rollover.closedBusinessDate).toBe(businessDate);
    expect(rollover.nextBusinessDate).toBe(nextBusinessDate);
    expect(rollover.roomChargesPostedCount).toBe(1);
    expect(rollover.totalRoomRevenuePostedTry).toBe('10000.00');

    // 5. Verify exact ledger entries in PostgreSQL
    const ledgerRows = await driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<{
        entry_direction: string;
        trx_code: string;
        logo_gl_account_code: string;
        kdv_rate_pct: string;
        kdv_amount_try: string;
        konaklama_tax_rate_pct: string;
        konaklama_tax_amt_try: string;
        net_amount_try: string;
        gross_amount_try: string;
        debit_amount_try: string;
        credit_amount_try: string;
      }>(
        `SELECT TRIM(entry_direction) AS entry_direction,
                trx_code,
                logo_gl_account_code,
                kdv_rate_pct::text,
                kdv_amount_try::text,
                konaklama_tax_rate_pct::text,
                konaklama_tax_amt_try::text,
                net_amount_try::text,
                gross_amount_try::text,
                debit_amount_try::text,
                credit_amount_try::text
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid
            AND business_date = $2::date
            AND reference_no = $3`,
        [tenantId, businessDate, `NA:${created.reservation_id}`],
      );
      return res.rows;
    });

    const totalDr = ledgerRows.reduce((acc, r) => acc + Math.round(Number(r.debit_amount_try) * 100), 0);
    const totalCr = ledgerRows.reduce((acc, r) => acc + Math.round(Number(r.credit_amount_try) * 100), 0);
    expect(totalDr).toBe(1_000_000); // 10,000.00 TRY exact
    expect(totalCr).toBe(1_000_000); // Balanced exact to the kurus

    // Alcohol component (15% of 10,000 = 1,500 gross @ 20% KDV, 0% KV -> 1,250.00 net + 250.00 KDV on 391.01.020)
    const alcRev = ledgerRows.find((r) => r.trx_code === 'PKG_ALCOHOL_BEV_REV');
    const alcKdv = ledgerRows.find(
      (r) => r.trx_code === 'ROOM_NIGHT_AUDIT_KDV' && r.logo_gl_account_code === '391.01.020',
    );
    expect(alcRev).toBeDefined();
    expect(alcRev?.net_amount_try).toBe('1250.00');
    expect(alcKdv).toBeDefined();
    expect(alcKdv?.kdv_rate_pct).toBe('20.00');
    expect(alcKdv?.kdv_amount_try).toBe('250.00');

    // Food non-alc component (25% of 10,000 = 2,500 gross @ 10% KDV, 0% KV -> 2,272.73 net + 227.27 KDV)
    const foodRev = ledgerRows.find((r) => r.trx_code === 'PKG_FOOD_NON_ALC_REV');
    expect(foodRev).toBeDefined();
    expect(foodRev?.net_amount_try).toBe('2272.73');

    // Room component (60% of 10,000 = 6,000 gross @ 10% KDV + 2% KV -> 5,357.14 net, 107.14 KV, 535.72 KDV; D1 no compounding)
    const roomRev = ledgerRows.find((r) => r.trx_code === 'ROOM_NIGHT_AUDIT_REV');
    const konakLeg = ledgerRows.find((r) => r.trx_code === 'ROOM_NIGHT_AUDIT_KONAK');
    expect(roomRev).toBeDefined();
    expect(roomRev?.net_amount_try).toBe('5357.14');
    expect(konakLeg).toBeDefined();
    expect(konakLeg?.konaklama_tax_rate_pct).toBe('2.00');
    expect(konakLeg?.konaklama_tax_amt_try).toBe('107.14');

    // Check out unit1 cleanly for subsequent tests
    await resRepo.transitionReservationStatus(tenantId, created.reservation_id, 'CHECKED_OUT', {
      allowOpenBalance: true,
    });
  });

  it('O-P1-2: Cayma 14-day window evaluates cooling_off_ends_at EOD Europe/Istanbul (Day 14 23:55 accepted; Day 15 00:01 rejected)', async () => {
    const buyerProfileId = crypto.randomUUID();
    const contractId = crypto.randomUUID();

    // Signed 20 days ago at 10:00 Europe/Istanbul; cooling_off_ends_at = Day 14 (6 days ago)
    const now = new Date();
    const istanbulFormatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Istanbul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const shiftDate = (daysDelta: number): string => {
      const d = new Date(now.getTime() + daysDelta * 86_400_000);
      return istanbulFormatter.format(d);
    };
    const signedDayStr = shiftDate(-20);
    const day14Str = shiftDate(-6);
    const day15Str = shiftDate(-5);

    const signedAtIso = `${signedDayStr}T10:00:00+03:00`;
    const coolingOffEndsIso = `${day14Str}T10:00:00+03:00`;
    const day14LateIso = `${day14Str}T23:55:00+03:00`;
    const day15EarlyIso = `${day15Str}T00:01:00+03:00`;

    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, first_name, last_name, citizenship_country
         ) VALUES ($1::uuid, $2::uuid, 'Selin', 'Demir', 'TR')`,
        [buyerProfileId, tenantId],
      );
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, buyer_profile_id, contract_no,
           legal_regime, unit_id, annual_period_no, period_nights,
           contract_status, total_contract_price, signed_at, cooling_off_ends_at, handwritten_ack_verified
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5,
           'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum, $6::uuid, 1, 15,
           'ACTIVE', 250000.00, $7::timestamptz, $8::timestamptz, TRUE
         )`,
        [
          contractId,
          tenantId,
          vknId,
          buyerProfileId,
          `TS-EOD-${contractId.slice(0, 6).toUpperCase()}`,
          unit1Id,
          signedAtIso,
          coolingOffEndsIso,
        ],
      );
    });

    const checkerCtx = grantServerVerifiedCheckerApproval(
      {
        id: staffCheckerId,
        isActive: true,
        sgkVerified: true,
      },
      crypto.randomUUID(),
    );

    // Day 15 at 00:01 Europe/Istanbul -> REJECTED with CAYMA_STATUTORY_WINDOW_EXPIRED
    await expect(
      tsRepo.executeContractCaymaReversal(tenantId, contractId, {
        noticeDispatchedAtIso: day15EarlyIso,
        noticeEvidenceRef: 'PTT-NOTER-DAY15-001',
        checkerContext: checkerCtx,
      }),
    ).rejects.toThrow(/CAYMA_STATUTORY_WINDOW_EXPIRED/);

    // Day 14 at 23:55 Europe/Istanbul (14.579 fractional days!) -> ACCEPTED penalty-free
    const res = await tsRepo.executeContractCaymaReversal(tenantId, contractId, {
      noticeDispatchedAtIso: day14LateIso,
      noticeEvidenceRef: 'PTT-NOTER-DAY14-2355',
      checkerContext: checkerCtx,
    });
    expect(res.contractStatus).toBe('CAYMA_RESCINDED');
    expect(res.withinStatutoryWindow).toBe(true);
    expect(res.penaltyFree).toBe(true);
    expect(res.terminationMode).toBe('STATUTORY_14D_PENALTY_FREE');
  });

  it('O-P1-3 & O-P2-16: KVKK erasure redacts outbox payload_jsonb PII, deletes guest_document_attachment, and exposes Art. 9 fra1 notice', async () => {
    const profileId = crypto.randomUUID();
    const outboxId = crypto.randomUUID();
    const attachmentId = crypto.randomUUID();

    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, first_name, last_name, citizenship_country,
           tckn_or_passport, father_name, mother_name, birth_date
         ) VALUES ($1::uuid, $2::uuid, 'Deniz', 'Kaya', 'TR', '10000000146', 'ALI', 'FATMA', DATE '1990-02-14')`,
        [profileId, tenantId],
      );

      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
           payload_jsonb, generated_payload_text, delivery_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 'KBS_EGM', $4,
           $5::jsonb, '<KimlikNo>10000000146</KimlikNo>', 'ACK_CONFIRMED'
         )`,
        [
          outboxId,
          tenantId,
          vknId,
          `KBS-KVKK-TEST-${outboxId}`,
          JSON.stringify({
            eventType: 'GIRIS',
            firstName: 'Deniz',
            lastName: 'Kaya',
            tcknOrPassport: '10000000146',
            birthDate: '1990-02-14',
            fatherName: 'ALI',
            motherName: 'FATMA',
            occupant: {
              profileId,
              firstName: 'Deniz',
              lastName: 'Kaya',
              tcknOrPassport: '10000000146',
              birthDate: '1990-02-14',
              fatherName: 'ALI',
              motherName: 'FATMA',
            },
          }),
        ],
      );

      await client.query(
        `INSERT INTO public.guest_document_attachment (
           attachment_id, tenant_id, profile_id, document_type, file_name, mime_type, storage_uri
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'PASSPORT_SCAN', 'passport-deniz.pdf', 'application/pdf', 's3://vault/deniz.pdf')`,
        [attachmentId, tenantId, profileId],
      );
    });

    // Direct mutation without app.kvkk_redaction_active='true' is still blocked by Sprint 01 trigger
    await expect(
      driver.withTenantTransaction(tenantId, async (client) => {
        await client.query(
          `UPDATE public.integration_transactional_outbox
              SET payload_jsonb = '{"tampered":true}'::jsonb
            WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
          [tenantId, outboxId],
        );
      }),
    ).rejects.toThrow(/OUTBOX_PAYLOAD_IMMUTABLE_AFTER_PENDING/);

    // Execute KVKK crypto-shredding
    const shredRes = await kvkkRepo.shredSubjectEncryptionKeyAndProfile({
      profileId,
      tenantId,
    });
    expect(shredRes.mode).toBe('FULL_SHRED');
    expect(shredRes.redactedOutboxCount).toBeGreaterThanOrEqual(1);
    expect(shredRes.deletedAttachmentCount).toBe(1);

    // Verify outbox PII redacted & attachment deleted
    const verify = await driver.withTenantTransaction(tenantId, async (client) => {
      const ob = await client.query<{ payload_jsonb: Record<string, unknown>; generated_payload_text: string | null }>(
        `SELECT payload_jsonb, generated_payload_text
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
        [tenantId, outboxId],
      );
      const att = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.guest_document_attachment WHERE tenant_id = $1::uuid AND attachment_id = $2::uuid`,
        [tenantId, attachmentId],
      );
      return { ob: ob.rows[0], attCount: att.rows[0]?.cnt ?? -1 };
    });

    expect(verify.attCount).toBe(0);
    expect(verify.ob?.generated_payload_text).toBeNull();
    const p = verify.ob?.payload_jsonb ?? {};
    expect(p['firstName']).toBe('[KVKK_REDACTED]');
    expect(p['lastName']).toBe('[KVKK_REDACTED]');
    expect(p['tcknOrPassport']).toBe('[KVKK_REDACTED]');
    expect(p['birthDate']).toBe('[KVKK_REDACTED]');
    expect(p['fatherName']).toBe('[KVKK_REDACTED]');
    expect(p['motherName']).toBe('[KVKK_REDACTED]');
    const occ = p['occupant'] as Record<string, unknown>;
    expect(occ['tcknOrPassport']).toBe('[KVKK_REDACTED]');
    expect(occ['firstName']).toBe('[KVKK_REDACTED]');

    // O-P2-16: KVKK Art. 9 cross-border notice for fra1
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `UPDATE public.resort_tenant_campus
            SET kvkk_art9_hosting_region = 'fra1',
                kvkk_art9_cross_border_notice_url = 'https://resort.example.com/legal/kvkk-art9'
          WHERE tenant_id = $1::uuid`,
        [tenantId],
      );
    });
    const art9 = await resolveKvkkArt9CrossBorderNotice(driver, tenantId);
    expect(art9.hostingRegion).toBe('fra1');
    expect(art9.isCrossBorderTransfer).toBe(true);
    expect(art9.crossBorderNoticeRequired).toBe(true);
    expect(art9.noticeUrl).toBe('https://resort.example.com/legal/kvkk-art9');
    expect(art9.legalBasis).toBe('KVKK_6698_ART_9_CROSS_BORDER_TRANSFER');
  });

  it('O-P1-9, N-P1-8, O-P1-13: KBS reinstate enqueues fresh events, room-move includes full guests[], and credential facilityCode wins', async () => {
    const created = await resRepo.createReservation(tenantId, {
      guest: {
        firstName: 'Mehmet',
        lastName: 'Ozturk',
        citizenshipCountry: 'TR',
        tcknOrPassport: '10000000146',
        birthDate: '1985-08-20',
        gender: 'M',
        fatherName: 'HASAN',
        motherName: 'ZEYNEP',
      },
      unitId: unit2Id,
      arrivalDate: nextBusinessDate,
      departureDate: '2026-06-14',
      adultCount: 2,
      boardBasisCode: 'BB',
      agreedTotalTry: 9000.0,
    });

    // 1. First Check-In -> KBS-GIRIS-<id>-1
    await resRepo.transitionReservationStatus(tenantId, created.reservation_id, 'CHECKED_IN', {
      tcknOrPassport: '10000000146',
      citizenshipCountry: 'TR',
      birthDate: '1985-08-20',
      gender: 'M',
      fatherName: 'HASAN',
      motherName: 'ZEYNEP',
    });

    // 2. Room Move (unit2 -> unit3) -> KBS_ODA_DEGISIKLIGI with full guests[]
    await resRepo.moveRoomAtomic(tenantId, created.reservation_id, unit3Id, {
      reason: 'GUEST_UPGRADE_REQUEST',
    });

    const odaRows = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ idempotency_key: string; payload_jsonb: Record<string, unknown> }>(
        `SELECT idempotency_key, payload_jsonb
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid
            AND idempotency_key LIKE $2`,
        [tenantId, `KBS-ODA-${created.reservation_id}-%`],
      );
      return r.rows;
    });
    expect(odaRows.length).toBe(1);
    const odaPayload = odaRows[0]!.payload_jsonb;
    expect(odaPayload['eventType']).toBe('KBS_ODA_DEGISIKLIGI');
    const guests = odaPayload['guests'] as Array<Record<string, unknown>>;
    expect(Array.isArray(guests)).toBe(true);
    expect(guests.length).toBeGreaterThanOrEqual(1);
    expect(guests[0]!['firstName']).toBe('Mehmet');
    expect(guests[0]!['lastName']).toBe('Ozturk');
    expect(guests[0]!['identityNumber']).toBe('10000000146');
    expect(guests[0]!['birthDate']).toBe('1985-08-20');
    expect(guests[0]!['nationalityIso3']).toBe('TUR');
    expect(guests[0]!['gender']).toBe('M');

    // 3. First Check-Out -> KBS-CIKIS-<id>-1
    await resRepo.transitionReservationStatus(tenantId, created.reservation_id, 'CHECKED_OUT', {
      allowOpenBalance: true,
    });

    // 4. Simulate reinstated stay: reset to CONFIRMED + INSPECTED room, check-in again, check-out again
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `UPDATE public.reservation_master SET reservation_status = 'CONFIRMED' WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantId, created.reservation_id],
      );
      await client.query(
        `UPDATE public.physical_unit SET fo_occupancy_status = 'VACANT', hk_condition_status = 'INSPECTED' WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantId, unit3Id],
      );
    });

    await resRepo.transitionReservationStatus(tenantId, created.reservation_id, 'CHECKED_IN', {
      tcknOrPassport: '10000000146',
      citizenshipCountry: 'TR',
      birthDate: '1985-08-20',
      gender: 'M',
      fatherName: 'HASAN',
      motherName: 'ZEYNEP',
    });
    await resRepo.transitionReservationStatus(tenantId, created.reservation_id, 'CHECKED_OUT', {
      allowOpenBalance: true,
    });

    const kbsKeys = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ idempotency_key: string }>(
        `SELECT idempotency_key
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid
            AND (idempotency_key LIKE $2 OR idempotency_key LIKE $3)
          ORDER BY created_at ASC`,
        [tenantId, `KBS-GIRIS-${created.reservation_id}-%`, `KBS-CIKIS-${created.reservation_id}-%`],
      );
      return r.rows.map((x) => x.idempotency_key);
    });
    expect(kbsKeys).toContain(`KBS-GIRIS-${created.reservation_id}-1`);
    expect(kbsKeys).toContain(`KBS-GIRIS-${created.reservation_id}-2`);
    expect(kbsKeys).toContain(`KBS-CIKIS-${created.reservation_id}-1`);
    expect(kbsKeys).toContain(`KBS-CIKIS-${created.reservation_id}-2`);

    // 5. O-P1-13: Configured KBS credential facilityCode ALWAYS wins over block/campus fallback
    const wire = hubRepo.buildStatutoryWirePayload(
      'KBS_EGM',
      `KBS-GIRIS-${created.reservation_id}-1`,
      odaPayload,
      {
        fallbackFacilityCode: 'BLOCK-FALLBACK-001',
        kbsCredentials: {
          username: '10000000146',
          password: 'secret',
          facilityCode: 'CRED-TESIS-9999',
        },
      },
    );
    expect(wire.payloadText).toContain('<TesisKodu>CRED-TESIS-9999</TesisKodu>');
    expect(wire.payloadText).not.toContain('<TesisKodu>BLOCK-FALLBACK-001</TesisKodu>');
  });

  it('O-P2-1, O-P2-7, O-P2-15: unsupported KDV rates fail closed, e_defter_locked_until trigger blocks backdated postings, and early-departure KDV policy is configurable', async () => {
    // 1. O-P2-1: Unsupported KDV / Konaklama rates throw explicitly instead of silent rounding
    expect(() => normalizeStatutoryKdvPct(8)).toThrow(/UNSUPPORTED_STATUTORY_KDV_RATE/);
    expect(() => normalizeStatutoryKdvPct(18)).toThrow(/UNSUPPORTED_STATUTORY_KDV_RATE/);
    expect(() => normalizeStatutoryKonaklamaPct(1.5)).toThrow(/UNSUPPORTED_STATUTORY_KONAKLAMA_RATE/);
    expect(normalizeStatutoryKdvPct(0)).toBe(0);
    expect(normalizeStatutoryKdvPct(1)).toBe(1);
    expect(normalizeStatutoryKdvPct(10)).toBe(10);
    expect(normalizeStatutoryKdvPct(20)).toBe(20);

    // 2. O-P2-7: e_defter_locked_until defaults to NULL and DB trigger blocks postings <= lock date
    const defaultLock = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ e_defter_locked_until: string | null }>(
        `SELECT e_defter_locked_until::text FROM public.legal_entity_vkn WHERE vkn_id = $1::uuid`,
        [vknId],
      );
      return r.rows[0]?.e_defter_locked_until ?? null;
    });
    expect(defaultLock).toBeNull();

    // Set e_defter_locked_until = '2026-05-31' and verify backdated ledger INSERT is rejected
    const testRes = await resRepo.createReservation(tenantId, {
      guest: {
        firstName: 'Can',
        lastName: 'Arslan',
        citizenshipCountry: 'TR',
        tcknOrPassport: '10000000146',
        birthDate: '1991-03-10',
        gender: 'M',
        fatherName: 'KEMAL',
        motherName: 'EMINE',
      },
      unitId: unit2Id,
      arrivalDate: nextBusinessDate,
      departureDate: '2026-06-15',
      adultCount: 1,
      boardBasisCode: 'RO',
      agreedTotalTry: 8000.0,
    });
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `UPDATE public.physical_unit SET fo_occupancy_status = 'VACANT', hk_condition_status = 'INSPECTED' WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantId, unit2Id],
      );
    });
    await resRepo.transitionReservationStatus(tenantId, testRes.reservation_id, 'CHECKED_IN', {
      tcknOrPassport: '10000000146',
      citizenshipCountry: 'TR',
      birthDate: '1991-03-10',
      gender: 'M',
      fatherName: 'KEMAL',
      motherName: 'EMINE',
    });

    const winId = await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `UPDATE public.legal_entity_vkn SET e_defter_locked_until = DATE '2026-06-11' WHERE vkn_id = $1::uuid`,
        [vknId],
      );
      const w = await client.query<{ folio_window_id: string }>(
        `SELECT folio_window_id::text FROM public.folio_window WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid LIMIT 1`,
        [tenantId, testRes.reservation_id],
      );
      return w.rows[0]!.folio_window_id;
    });

    await expect(
      driver.withTenantTransaction(tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, business_date,
             entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount
           ) VALUES (
             gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid, DATE '2026-06-11',
             'D', 'BACKDATE_TEST', 'ROOMS', '120.01.001',
             100.00, 10.00, 10.00, 0.00, 0.00,
             110.00, 'TRY', 110.00
           )`,
          [tenantId, winId, vknId],
        );
      }),
    ).rejects.toThrow(/E_DEFTER_PERIOD_LOCKED/);

    // Release e-Defter lock to previous closed date before testing early-departure posting on 2026-06-11
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `UPDATE public.legal_entity_vkn SET e_defter_locked_until = DATE '2026-06-10' WHERE vkn_id = $1::uuid`,
        [vknId],
      );
    });

    // 3. O-P2-15: Early-departure penalty KDV policy (0% statutory compensation)
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `UPDATE public.resort_tenant_campus
            SET early_departure_penalty_kdv_pct = 0.00
          WHERE tenant_id = $1::uuid`,
        [tenantId],
      );
    });

    await resRepo.transitionReservationStatus(tenantId, testRes.reservation_id, 'CHECKED_OUT', {
      allowOpenBalance: true,
      applyEarlyDeparturePolicy: true,
    });

    const earlyDepRows = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{
        trx_code: string;
        kdv_rate_pct: string;
        kdv_amount_try: string;
        gross_amount_try: string;
      }>(
        `SELECT trx_code, kdv_rate_pct::text, kdv_amount_try::text, gross_amount_try::text
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid
            AND folio_window_id = $2::uuid
            AND trx_code LIKE 'EARLY_DEPARTURE%'`,
        [tenantId, winId],
      );
      return r.rows;
    });
    expect(earlyDepRows.length).toBeGreaterThanOrEqual(2);
    for (const row of earlyDepRows) {
      expect(row.kdv_rate_pct).toBe('0.00');
      expect(row.kdv_amount_try).toBe('0.00');
    }
    expect(earlyDepRows.some((r) => r.trx_code.endsWith('_KDV'))).toBe(false);
  });
});
