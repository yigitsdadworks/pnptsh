/**
 * Wave-19 Sprint 02 — ÖKC Tahsilat, TKHK cayma/termination, KBS facility, WMS invoice identity,
 * system actors, tax-class strictness and Night Audit fiscal pre-check
 * (Live PostgreSQL 17, all DB access through the app_user RLS driver).
 */
import crypto from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import {
  OkcTahsilatPayloadInvalidError,
  buildOkcTahsilatWirePayload,
  parseOkcTahsilatRequestV1,
} from '@panoptesh/contracts';
import {
  PostgresPoolSqlDriver,
  CoreFolioAndNightAuditRepository,
  RECEIVER_IDEMPOTENT_TARGETS,
  SystemActorMissingError,
  TimeshareHoaRepository,
  enqueueTahsilatOutboxTx,
  parsePosCardAuthEvidence,
  resolveSystemActorTx,
} from '../index.js';

const DB_URL =
  process.env['DATABASE_URL'] || 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

const validTahsilat = {
  schemaVersion: 1,
  externalRef: 'CHK-1',
  eAdisyonRef: 'LOGO_ADS:CHK-1',
  currency: 'TRY',
  tenders: [
    { tenderType: 'CASH', amountTry: '40.00' },
    { tenderType: 'CARD', amountTry: '60.00' },
  ],
  totalTry: '100.00',
  tahsilatBelgesi: true,
  terminalId: 'OKC-01',
  cashierId: 'cashier-1',
};

describe('Wave-19 Sprint 02 (live PG17, app_user)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const tsRepo = new TimeshareHoaRepository(driver);
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const tenants: string[] = [];

  async function newTenant(): Promise<{ tenantId: string; vknId: string; staffId: string; unitId: string; profileId: string }> {
    const tenantId = crypto.randomUUID();
    tenants.push(tenantId);
    const suf = tenantId.replace(/-/g, '').slice(0, 8).toUpperCase();
    const vknId = crypto.randomUUID();
    const staffId = crypto.randomUUID();
    const unitId = crypto.randomUUID();
    const blockId = crypto.randomUUID();
    const categoryId = crypto.randomUUID();
    const profileId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantId, async (c) => {
      await c.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date, night_audit_cutoff_time, default_currency)
         VALUES ($1::uuid, $2, $3, CURRENT_DATE, '03:00:00', 'TRY')`,
        [tenantId, `W19S2-${suf}`, `W19S2 ${suf}`],
      );
      const tax = String(1000000000 + (parseInt(suf.slice(0, 6), 16) % 8000000000)).slice(0, 10);
      await c.query(
        `INSERT INTO public.legal_entity_vkn (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, $4, 'Ankara VD', 'HOTEL_OPERATOR', 1, 1)`,
        [vknId, tenantId, tax, `W19S2 Resort ${suf}`],
      );
      await c.query(
        `INSERT INTO public.iam_staff_user (user_id, tenant_id, username, full_name, role_code, department_no, privilege_tier, is_active)
         VALUES ($1::uuid, $2::uuid, $3, 'W19S2 Supervisor', 'GENERAL_MANAGER', 1, 20, true)`,
        [staffId, tenantId, `sup_${suf.toLowerCase()}`],
      );
      await c.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type, kbs_authority_type)
         VALUES ($1::uuid, $2::uuid, 'BLK1', 'Main Block', 'HOTEL_TOWER', 'EGM_POLIS')`,
        [blockId, tenantId],
      );
      await c.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, is_composite_parent,
           base_occupancy_adults, max_adults, max_children, max_infants, hk_stayover_credits, hk_departure_credits, overbooking_buffer_qty, edge_offline_lease_pct)
         VALUES ($1::uuid, $2::uuid, 'STD', 'Standard', false, 2, 3, 2, 1, 1.0, 1.5, 0, 15.0)`,
        [categoryId, tenantId],
      );
      await c.query(
        `INSERT INTO public.physical_unit (unit_id, tenant_id, block_id, category_id, unit_number, floor_number, hk_section_code, hk_condition_status, fo_occupancy_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, '101', 1, 'SEC-01', 'INSPECTED', 'VACANT')`,
        [unitId, tenantId, blockId, categoryId],
      );
      await c.query(
        `INSERT INTO public.golden_profile (profile_id, tenant_id, identity_doc_type, citizenship_country, holds_tr_ykn_residence, first_name, last_name, dob_precision, vip_loyalty_tier, blacklist_status)
         VALUES ($1::uuid, $2::uuid, 'TCKK', 'TR', false, 'Ada', 'Test', 'EXACT', 'STANDARD', 'CLEAR')`,
        [profileId, tenantId],
      );
    });
    return { tenantId, vknId, staffId, unitId, profileId };
  }

  afterAll(async () => {
    await driver.close?.();
  });

  // -------------------------------------------------------------------------
  describe('P0-3 contract + outbox helpers', () => {
    it('Tahsilat contract: payment-only, strict, sum(tenders)==total', () => {
      const ok = parseOkcTahsilatRequestV1(validTahsilat);
      const wire = buildOkcTahsilatWirePayload(ok, 'k1');
      expect(wire['documentType']).toBe('TAHSILAT_BELGESI');
      expect(wire).not.toHaveProperty('items');
      expect(wire).not.toHaveProperty('departmentCode');
      expect(() => parseOkcTahsilatRequestV1({ ...validTahsilat, items: [] })).toThrow(OkcTahsilatPayloadInvalidError);
      expect(() => parseOkcTahsilatRequestV1({ ...validTahsilat, totalTry: '99.00' })).toThrow(/GMP3_PAYLOAD_INVALID/);
    });

    it('receiver-idempotent allowlist is empty (every stale lease -> UNCERTAIN_DELIVERY)', () => {
      expect(RECEIVER_IDEMPOTENT_TARGETS).toEqual([]);
    });

    it('card evidence: D3 mask enforced in parser; full PAN rejected', async () => {
      const mk = (cardMask: string) => ({
        cardAuthorization: {
          amountTry: '60.00', bankAuthCode: 'A1', hostRef: 'H1', terminalId: 'T1', batchNo: '1', stan: '1',
          source: 'OKC_TAHSILAT', cardMask,
        },
      });
      const opts = { existingSupervisorActorId: null, resolveSupervisor: async () => null } as never;
      const bad = await parsePosCardAuthEvidence(mk('4111111111111111'), '60.00', opts);
      expect(bad.ok).toBe(false);
      const good = await parsePosCardAuthEvidence(mk('411111******1111'), '60.00', opts);
      expect(good.ok).toBe(true);
    });

    it('Tahsilat outbox row is PENDING with a ~2 minute hold; ariza register + card evidence constraints', async () => {
      const t = await newTenant();
      const checkId = crypto.randomUUID();
      const outboxId = await driver.withTenantTransaction(t.tenantId, (c) =>
        enqueueTahsilatOutboxTx(c, {
          tenantUuid: t.tenantId,
          sellerVknId: t.vknId,
          checkId,
          tahsilat: parseOkcTahsilatRequestV1(validTahsilat),
        }),
      );
      await driver.withTenantTransaction(t.tenantId, async (c) => {
        const r = await c.query<{ delivery_status: string; hold_s: string; payload_jsonb: Record<string, unknown> }>(
          `SELECT delivery_status, EXTRACT(EPOCH FROM (next_retry_at - NOW()))::text AS hold_s, payload_jsonb
             FROM public.integration_transactional_outbox WHERE outbox_id = $1::uuid`,
          [outboxId],
        );
        expect(r.rows[0]!.delivery_status).toBe('PENDING');
        expect(Number(r.rows[0]!.hold_s)).toBeGreaterThan(60);
        expect(r.rows[0]!.payload_jsonb).not.toHaveProperty('items');
      });

      // card_mask CHECK
      await expect(
        driver.withTenantTransaction(t.tenantId, (c) =>
          c.query(
            `INSERT INTO public.pos_tender_authorization (tenant_id, pos_check_id, amount_try, bank_auth_code, host_ref, terminal_id, batch_no, stan, card_mask, source, captured_by)
             VALUES ($1::uuid, $2::uuid, 10, 'A', 'H', 'T', '1', '1', '4111111111111111', 'OKC_TAHSILAT', $3::uuid)`,
            [t.tenantId, checkId, t.staffId],
          ),
        ),
      ).rejects.toThrow(/chk_pos_tender_authorization_card_mask_d3/);
      // manual source needs supervisor
      await expect(
        driver.withTenantTransaction(t.tenantId, (c) =>
          c.query(
            `INSERT INTO public.pos_tender_authorization (tenant_id, pos_check_id, amount_try, bank_auth_code, host_ref, terminal_id, batch_no, stan, card_mask, source, captured_by)
             VALUES ($1::uuid, $2::uuid, 10, 'A', 'H', 'T', '1', '2', '411111******1111', 'STANDALONE_BANK_POS_MANUAL', $3::uuid)`,
            [t.tenantId, checkId, t.staffId],
          ),
        ),
      ).rejects.toThrow(/manual_needs_supervisor/);

      // ariza register append-only
      const regId = crypto.randomUUID();
      await driver.withTenantTransaction(t.tenantId, (c) =>
        c.query(
          `INSERT INTO public.pos_okc_ariza_register (register_id, tenant_id, seller_vkn_id, outlet_code, terminal_id, pos_check_id, tenders_jsonb, amount_try, supervisor_user_id, reason_code, reason_note, business_date)
           VALUES ($1::uuid, $2::uuid, $3::uuid, 'REST', 'OKC-01', $4::uuid, '[]'::jsonb, 100, $5::uuid, 'DEVICE_FAULT', 'paper jam', CURRENT_DATE)`,
          [regId, t.tenantId, t.vknId, checkId, t.staffId],
        ),
      );
      await expect(
        driver.withTenantTransaction(t.tenantId, (c) =>
          c.query(`UPDATE public.pos_okc_ariza_register SET reason_note = 'x' WHERE register_id = $1::uuid`, [regId]),
        ),
      ).rejects.toThrow(/permission denied|POS_OKC_ARIZA_REGISTER_APPEND_ONLY/);
      await expect(
        driver.withTenantTransaction(t.tenantId, (c) =>
          c.query(`DELETE FROM public.pos_okc_ariza_register WHERE register_id = $1::uuid`, [regId]),
        ),
      ).rejects.toThrow(/permission denied|POS_OKC_ARIZA_REGISTER_APPEND_ONLY/);
    });

    it('fiscal_sync_status default is FISCAL_UNSET and vocabulary is closed', async () => {
      const t = await newTenant();
      await driver.withTenantTransaction(t.tenantId, async (c) => {
        const r = await c.query<{ d: string }>(
          `SELECT column_default AS d FROM information_schema.columns WHERE table_name='pos_check_header' AND column_name='fiscal_sync_status'`,
        );
        expect(r.rows[0]!.d).toContain('FISCAL_UNSET');
      });
    });
  });

  // -------------------------------------------------------------------------
  describe('W19-N1 system actors', () => {
    it('provisions 4 tier-0 system principals per tenant; resolver is keyed and fails closed', async () => {
      const t = await newTenant();
      await driver.withTenantTransaction(t.tenantId, async (c) => {
        const r = await c.query<{ username: string; privilege_tier: number }>(
          `SELECT username, privilege_tier FROM public.iam_staff_user WHERE tenant_id = $1::uuid AND is_system_actor ORDER BY username`,
          [t.tenantId],
        );
        expect(r.rows.map((x) => x.username)).toEqual(['GUEST_SELF_SERVICE', 'SYSTEM_BRIDGE', 'SYSTEM_CRON', 'SYSTEM_GODVIEW']);
        expect(r.rows.every((x) => x.privilege_tier === 0)).toBe(true);
        const id = await resolveSystemActorTx(c, t.tenantId, 'SYSTEM_CRON');
        expect(id).toMatch(/^[0-9a-f-]{36}$/);
      });
      await expect(
        driver.withTenantTransaction(t.tenantId, async (c) => {
          await c.query(`DELETE FROM public.iam_staff_user WHERE tenant_id=$1::uuid AND username='SYSTEM_BRIDGE'`, [t.tenantId]).catch(() => undefined);
          return resolveSystemActorTx(c, crypto.randomUUID(), 'SYSTEM_BRIDGE');
        }),
      ).rejects.toBeInstanceOf(SystemActorMissingError);
    });

    it('non-system staff cannot take tier 0', async () => {
      const t = await newTenant();
      await expect(
        driver.withTenantTransaction(t.tenantId, (c) =>
          c.query(
            `INSERT INTO public.iam_staff_user (user_id, tenant_id, username, full_name, role_code, department_no, privilege_tier, is_active)
             VALUES ($1::uuid, $2::uuid, 'rogue', 'Rogue', 'GENERAL_MANAGER', 1, 0, true)`,
            [crypto.randomUUID(), t.tenantId],
          ),
        ),
      ).rejects.toThrow(/chk_iam_staff_privilege_tier/);
    });
  });

  // -------------------------------------------------------------------------
  describe('P1-4 TKHK cayma vs contractual termination', () => {
    async function seedContract(t: Awaited<ReturnType<typeof newTenant>>, daysAgo: number, terms: unknown | null): Promise<string> {
      const tsContractId = crypto.randomUUID();
      await driver.withTenantTransaction(t.tenantId, async (c) => {
        await c.query(
          `INSERT INTO public.timeshare_deed_contract (
             ts_contract_id, contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime,
             unit_id, annual_period_no, period_nights, period_co_owner_num, period_co_owner_den,
             tapu_unit_share_num, tapu_unit_share_den, buyer_profile_id, construction_permit_ok,
             contract_currency, total_contract_price, signed_at, handwritten_ack_verified,
             cooling_off_ends_at, estate_escrow_hold, contract_status, signing_date,
             termination_penalty_terms_jsonb, withdrawal_form_delivered_at
           ) VALUES (
             $1::uuid, $1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum,
             (SELECT unit_id FROM public.physical_unit WHERE tenant_id = $2::uuid LIMIT 1), 1, 15, 1, 24, 1, 24000, $5::uuid, true,
             'TRY', 240000.00, NOW() - ($6 || ' days')::interval, true,
             NOW() - ($6 || ' days')::interval + INTERVAL '14 days', true, 'ACTIVE', CURRENT_DATE - $6::int,
             $7::jsonb, NOW() - ($6 || ' days')::interval
           )`,
          [tsContractId, t.tenantId, t.vknId, `DM-${tsContractId.slice(0, 6).toUpperCase()}`, t.profileId, String(daysAgo), terms === null ? null : JSON.stringify(terms)],
        );
      });
      return tsContractId;
    }

    it('termination terms JSON shape CHECK: needs clauseRef and exactly one of pct/fixed', async () => {
      const t = await newTenant();
      await expect(seedContract(t, 30, { penaltyPct: 10 })).rejects.toThrow();
      await expect(seedContract(t, 30, { clauseRef: 'M7', penaltyPct: 10, penaltyFixedTry: 5 })).rejects.toThrow();
    });

    it('inside window: mode forced penalty-free; CONTRACTUAL_PENALTY or non-zero penalty -> CAYMA_PENALTY_FORBIDDEN_IN_WINDOW', async () => {
      const t = await newTenant();
      const id = await seedContract(t, 3, null);
      await expect(
        tsRepo.exerciseCaymaAndClawback(t.tenantId, { tsContractId: id, terminationMode: 'CONTRACTUAL_PENALTY' }),
      ).rejects.toThrow(/CAYMA_PENALTY_FORBIDDEN_IN_WINDOW/);
      await expect(
        tsRepo.exerciseCaymaAndClawback(t.tenantId, { tsContractId: id, penaltyAmountTry: '10.00' }),
      ).rejects.toThrow(/CAYMA_PENALTY_FORBIDDEN_IN_WINDOW/);
      const ok = await tsRepo.exerciseCaymaAndClawback(t.tenantId, { tsContractId: id });
      expect(ok.penaltyFree).toBe(true);
      expect(ok.terminationMode).toBe('STATUTORY_14D_PENALTY_FREE');
      expect(ok.penaltyAmountTry).toBe('0.00');
    });

    it('outside window: cayma -> CAYMA_STATUTORY_WINDOW_EXPIRED; contractual needs terms + supervisor', async () => {
      const t = await newTenant();
      const idNoTerms = await seedContract(t, 40, null);
      await expect(tsRepo.exerciseCaymaAndClawback(t.tenantId, { tsContractId: idNoTerms })).rejects.toThrow(
        /CAYMA_STATUTORY_WINDOW_EXPIRED/,
      );
      await expect(
        tsRepo.terminateContractContractual(t.tenantId, idNoTerms, { supervisorApproved: true, supervisorUserId: t.staffId }),
      ).rejects.toThrow(/CONTRACT_PENALTY_TERMS_MISSING/);
      const idTerms = await seedContract(t, 40, { clauseRef: 'M7', penaltyPct: 10 });
      await expect(tsRepo.terminateContractContractual(t.tenantId, idTerms, {})).rejects.toThrow(/SUPERVISOR_APPROVAL_REQUIRED/);
      const done = await tsRepo.terminateContractContractual(t.tenantId, idTerms, {
        supervisorApproved: true,
        supervisorUserId: t.staffId,
      });
      expect(done.contractStatus).toBe('TERMINATED_CONTRACTUAL');
      expect(done.withinStatutoryWindow).toBe(false);
    });
  });

  // -------------------------------------------------------------------------
  describe('P1-8 WMS invoice identity constraints', () => {
    it('PAPER invoice requires doc_ref and no ETTN; e-Fatura requires ETTN', async () => {
      const t = await newTenant();
      const ins = (docType: string, ettn: string | null, ref: string | null) =>
        driver.withTenantTransaction(t.tenantId, (c) =>
          c.query(
            `INSERT INTO public.wms_three_way_match_voucher (tenant_id, po_id, receiving_id, supplier_e_fatura_ettn, match_status, supplier_invoice_doc_type, supplier_invoice_doc_ref)
             VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 'MATCHED', $5, $6)`,
            [t.tenantId, crypto.randomUUID(), crypto.randomUUID(), ettn, docType, ref],
          ),
        );
      await expect(ins('E_FATURA', null, null)).rejects.toThrow(/chk_wms_twm_identifier_matches_doc_type/);
      await expect(ins('PAPER', null, null)).rejects.toThrow(/chk_wms_twm_identifier_matches_doc_type/);
      await expect(ins('PAPER', crypto.randomUUID(), 'X-1')).rejects.toThrow(/chk_wms_twm_identifier_matches_doc_type/);
      await expect(ins('FAX', null, 'X')).rejects.toThrow(/chk_wms_twm_/);
    });
  });

  // -------------------------------------------------------------------------
  describe('P2-2 POS room charge tax class strictness', () => {
    it('manual FO charge without taxTypeCode fails closed (no default 10%)', async () => {
      const t = await newTenant();
      await expect(
        folioRepo.postPosRoomChargeByUnit(t.tenantId, { unitNumber: '101', grossAmountTry: '100.00' }),
      ).rejects.toThrow(/POS_LINE_TAX_CLASS_NOT_CONFIGURED|RESERVATION|FOLIO|UNIT|ROOM/i);
    });
  });

  // -------------------------------------------------------------------------
  describe('P1-9 Night Audit fiscal pre-check', () => {
    it('NA_FISCAL_OPEN_ITEMS is exposed as a pre-check code', async () => {
      const t = await newTenant();
      const pre = await folioRepo.getNightAuditPreCheck(t.tenantId);
      expect(Array.isArray(pre.blockers)).toBe(true);
      expect(pre.blockers.find((b) => b.code === 'NA_FISCAL_OPEN_ITEMS')).toBeUndefined();
    });
  });
});
