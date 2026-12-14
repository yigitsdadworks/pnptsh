#!/usr/bin/env node
/**
 * Wave-7 Sprint 04 (W7-04.5): Explicit single-tenant deployment provisioning tool.
 *
 * Usage:
 *   DATABASE_URL="postgres://..." node scripts/provision-tenant.mjs --input=<json> [--dry-run]
 *
 * Inserts real company master data in a single PostgreSQL transaction using
 * ON CONFLICT DO NOTHING on natural keys. Never generates fake names, VKNs,
 * prices, or reservations.
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const TOP_LEVEL_KEYS = new Set([
  'tenantSlug',
  'campus',
  'operatorLegalEntity',
  'profitCenters',
  'blocks',
  'unitCategories',
  'units',
  'adminUser',
  'logoServiceCards',
  'tenderGlAccounts',
]);

const CAMPUS_KEYS = new Set(['code', 'name']);
const LEGAL_ENTITY_KEYS = new Set(['vkn', 'title', 'taxOffice']);
const PROFIT_CENTER_KEYS = new Set(['code', 'name', 'departmentNo', 'scheduleCode', 'costCenterCode']);
const BLOCK_KEYS = new Set(['code', 'name', 'blockType']);
const UNIT_CATEGORY_KEYS = new Set(['code', 'name', 'maxAdults', 'maxChildren']);
const UNIT_KEYS = new Set(['blockCode', 'categoryCode', 'unitNumber', 'floorNo', 'sectionCode']);
const ADMIN_USER_KEYS = new Set(['username', 'displayName', 'roleCode']);
const LOGO_CARD_KEYS = new Set(['trxCode', 'logoServiceCode']);
const TENDER_GL_KEYS = new Set(['tenderCode', 'tenderKind', 'logoGlAccountCode']);
const VALID_TENDER_KINDS = new Set(['CASH', 'CARD', 'BANK_TRANSFER', 'OTHER']);
const TENDER_CODE_RE = /^[A-Z][A-Z0-9_]{1,15}$/;
const LOGO_GL_CODE_RE = /^\d{3}(\.\d{2,3}){0,3}$/;

function isPlaceholder(val) {
  return typeof val === 'string' && /^<[^>]+>$/.test(val.trim());
}

function isNonEmptyString(val) {
  return typeof val === 'string' && val.trim().length > 0 && !isPlaceholder(val);
}

function isNonNegInt(val) {
  return typeof val === 'number' && Number.isInteger(val) && val >= 0;
}

function isInt(val) {
  return typeof val === 'number' && Number.isInteger(val);
}

function checkUnknownKeys(obj, allowedKeys, prefix, unknownErrors) {
  for (const k of Object.keys(obj)) {
    if (!allowedKeys.has(k)) {
      unknownErrors.push(prefix ? `${prefix}.${k}` : k);
    }
  }
}

function validateInput(raw, isValidVkn) {
  const missing = [];
  const invalid = [];
  const unknown = [];

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    missing.push('<root>');
    return { missing, invalid, unknown };
  }

  checkUnknownKeys(raw, TOP_LEVEL_KEYS, '', unknown);

  if (!isNonEmptyString(raw.tenantSlug)) {
    missing.push('tenantSlug');
  }

  // campus
  if (!raw.campus || typeof raw.campus !== 'object' || Array.isArray(raw.campus)) {
    missing.push('campus');
  } else {
    checkUnknownKeys(raw.campus, CAMPUS_KEYS, 'campus', unknown);
    if (!isNonEmptyString(raw.campus.code)) missing.push('campus.code');
    if (!isNonEmptyString(raw.campus.name)) missing.push('campus.name');
  }

  // operatorLegalEntity
  if (!raw.operatorLegalEntity || typeof raw.operatorLegalEntity !== 'object' || Array.isArray(raw.operatorLegalEntity)) {
    missing.push('operatorLegalEntity');
  } else {
    checkUnknownKeys(raw.operatorLegalEntity, LEGAL_ENTITY_KEYS, 'operatorLegalEntity', unknown);
    if (!isNonEmptyString(raw.operatorLegalEntity.vkn)) {
      missing.push('operatorLegalEntity.vkn');
    } else {
      const vkn = raw.operatorLegalEntity.vkn.trim();
      if (!/^\d{10}$/.test(vkn) || !isValidVkn(vkn)) {
        invalid.push(`operatorLegalEntity.vkn (${vkn} failed 10-digit Turkish VKN checksum)`);
      }
    }
    if (!isNonEmptyString(raw.operatorLegalEntity.title)) missing.push('operatorLegalEntity.title');
    if (!isNonEmptyString(raw.operatorLegalEntity.taxOffice)) missing.push('operatorLegalEntity.taxOffice');
  }

  // profitCenters
  if (!Array.isArray(raw.profitCenters) || raw.profitCenters.length === 0) {
    missing.push('profitCenters');
  } else {
    raw.profitCenters.forEach((pc, idx) => {
      const p = `profitCenters[${idx}]`;
      if (!pc || typeof pc !== 'object' || Array.isArray(pc)) {
        missing.push(p);
        return;
      }
      checkUnknownKeys(pc, PROFIT_CENTER_KEYS, p, unknown);
      if (!isNonEmptyString(pc.code)) missing.push(`${p}.code`);
      if (!isNonEmptyString(pc.name)) missing.push(`${p}.name`);
      if (!isNonNegInt(pc.departmentNo)) missing.push(`${p}.departmentNo`);
      if (!isNonEmptyString(pc.scheduleCode)) missing.push(`${p}.scheduleCode`);
      if (!isNonEmptyString(pc.costCenterCode)) missing.push(`${p}.costCenterCode`);
    });
  }

  // blocks
  const blockCodes = new Set();
  if (!Array.isArray(raw.blocks) || raw.blocks.length === 0) {
    missing.push('blocks');
  } else {
    raw.blocks.forEach((blk, idx) => {
      const p = `blocks[${idx}]`;
      if (!blk || typeof blk !== 'object' || Array.isArray(blk)) {
        missing.push(p);
        return;
      }
      checkUnknownKeys(blk, BLOCK_KEYS, p, unknown);
      if (!isNonEmptyString(blk.code)) missing.push(`${p}.code`);
      else blockCodes.add(blk.code.trim());
      if (!isNonEmptyString(blk.name)) missing.push(`${p}.name`);
      if (!isNonEmptyString(blk.blockType)) missing.push(`${p}.blockType`);
    });
  }

  // unitCategories
  const categoryCodes = new Set();
  if (!Array.isArray(raw.unitCategories) || raw.unitCategories.length === 0) {
    missing.push('unitCategories');
  } else {
    raw.unitCategories.forEach((cat, idx) => {
      const p = `unitCategories[${idx}]`;
      if (!cat || typeof cat !== 'object' || Array.isArray(cat)) {
        missing.push(p);
        return;
      }
      checkUnknownKeys(cat, UNIT_CATEGORY_KEYS, p, unknown);
      if (!isNonEmptyString(cat.code)) missing.push(`${p}.code`);
      else categoryCodes.add(cat.code.trim());
      if (!isNonEmptyString(cat.name)) missing.push(`${p}.name`);
      if (!isNonNegInt(cat.maxAdults) || cat.maxAdults < 1) missing.push(`${p}.maxAdults`);
      if (!isNonNegInt(cat.maxChildren)) missing.push(`${p}.maxChildren`);
    });
  }

  // units
  if (!Array.isArray(raw.units) || raw.units.length === 0) {
    missing.push('units');
  } else {
    raw.units.forEach((u, idx) => {
      const p = `units[${idx}]`;
      if (!u || typeof u !== 'object' || Array.isArray(u)) {
        missing.push(p);
        return;
      }
      checkUnknownKeys(u, UNIT_KEYS, p, unknown);
      if (!isNonEmptyString(u.blockCode)) missing.push(`${p}.blockCode`);
      else if (blockCodes.size > 0 && !blockCodes.has(u.blockCode.trim())) {
        invalid.push(`${p}.blockCode (${u.blockCode} not declared in blocks[])`);
      }
      if (!isNonEmptyString(u.categoryCode)) missing.push(`${p}.categoryCode`);
      else if (categoryCodes.size > 0 && !categoryCodes.has(u.categoryCode.trim())) {
        invalid.push(`${p}.categoryCode (${u.categoryCode} not declared in unitCategories[])`);
      }
      if (!isNonEmptyString(u.unitNumber)) missing.push(`${p}.unitNumber`);
      if (!isInt(u.floorNo)) missing.push(`${p}.floorNo`);
      if (!isNonEmptyString(u.sectionCode)) missing.push(`${p}.sectionCode`);
    });
  }

  // adminUser
  if (!raw.adminUser || typeof raw.adminUser !== 'object' || Array.isArray(raw.adminUser)) {
    missing.push('adminUser');
  } else {
    checkUnknownKeys(raw.adminUser, ADMIN_USER_KEYS, 'adminUser', unknown);
    if (!isNonEmptyString(raw.adminUser.username)) missing.push('adminUser.username');
    if (!isNonEmptyString(raw.adminUser.displayName)) missing.push('adminUser.displayName');
    if (!isNonEmptyString(raw.adminUser.roleCode)) missing.push('adminUser.roleCode');
  }

  // logoServiceCards
  if (!Array.isArray(raw.logoServiceCards) || raw.logoServiceCards.length === 0) {
    missing.push('logoServiceCards');
  } else {
    raw.logoServiceCards.forEach((card, idx) => {
      const p = `logoServiceCards[${idx}]`;
      if (!card || typeof card !== 'object' || Array.isArray(card)) {
        missing.push(p);
        return;
      }
      checkUnknownKeys(card, LOGO_CARD_KEYS, p, unknown);
      if (!isNonEmptyString(card.trxCode)) missing.push(`${p}.trxCode`);
      if (!isNonEmptyString(card.logoServiceCode)) missing.push(`${p}.logoServiceCode`);
    });
  }

  // tenderGlAccounts (Wave-7 Sprint 10 W7-10.8)
  if (!Array.isArray(raw.tenderGlAccounts) || raw.tenderGlAccounts.length === 0) {
    missing.push('tenderGlAccounts');
  } else {
    let hasCashTender = false;
    raw.tenderGlAccounts.forEach((t, idx) => {
      const p = `tenderGlAccounts[${idx}]`;
      if (!t || typeof t !== 'object' || Array.isArray(t)) {
        missing.push(p);
        return;
      }
      checkUnknownKeys(t, TENDER_GL_KEYS, p, unknown);
      if (!isNonEmptyString(t.tenderCode)) {
        missing.push(`${p}.tenderCode`);
      } else {
        const tc = t.tenderCode.trim().toUpperCase();
        if (!TENDER_CODE_RE.test(tc)) {
          invalid.push(`${p}.tenderCode (${t.tenderCode} must match ^[A-Z][A-Z0-9_]{1,15}$)`);
        }
      }
      if (!isNonEmptyString(t.tenderKind)) {
        missing.push(`${p}.tenderKind`);
      } else {
        const tk = t.tenderKind.trim().toUpperCase();
        if (!VALID_TENDER_KINDS.has(tk)) {
          invalid.push(`${p}.tenderKind (${t.tenderKind} must be one of CASH, CARD, BANK_TRANSFER, OTHER)`);
        } else if (tk === 'CASH') {
          hasCashTender = true;
        }
      }
      if (!isNonEmptyString(t.logoGlAccountCode)) {
        missing.push(`${p}.logoGlAccountCode`);
      } else {
        const gl = t.logoGlAccountCode.trim();
        if (!LOGO_GL_CODE_RE.test(gl)) {
          invalid.push(`${p}.logoGlAccountCode (${t.logoGlAccountCode} must match ^\\d{3}(\\.\\d{2,3}){0,3}$)`);
        }
      }
    });
    if (!hasCashTender) {
      invalid.push('tenderGlAccounts (at least one row with tenderKind: CASH is required)');
    }
  }

  return { missing, invalid, unknown };
}

async function main() {
  const args = process.argv.slice(2);
  let inputPath = '';
  let dryRun = false;

  for (const arg of args) {
    if (arg.startsWith('--input=')) {
      inputPath = arg.slice('--input='.length).trim();
    } else if (arg === '--dry-run') {
      dryRun = true;
    } else {
      console.error(`PROVISION_UNKNOWN_ARG: ${arg}`);
      process.exit(2);
    }
  }

  if (!inputPath) {
    console.error('Usage: node scripts/provision-tenant.mjs --input=<json> [--dry-run]');
    process.exit(2);
  }

  let kernelModule;
  try {
    kernelModule = await import('@panoptesh/kernel');
  } catch {
    kernelModule = await import('../packages/kernel/dist/index.js');
  }
  const { isValidVkn } = kernelModule;

  const resolvedPath = path.resolve(process.cwd(), inputPath);
  if (!fs.existsSync(resolvedPath)) {
    console.error(`PROVISION_INPUT_NOT_FOUND: ${resolvedPath}`);
    process.exit(2);
  }

  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));
  } catch (err) {
    console.error(`PROVISION_INVALID_JSON: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(2);
  }

  const validation = validateInput(parsed, isValidVkn);
  if (validation.missing.length > 0 || validation.unknown.length > 0 || validation.invalid.length > 0) {
    if (validation.missing.length > 0) {
      console.error(`PROVISION_MISSING_FIELDS: ${validation.missing.join(', ')}`);
    }
    if (validation.unknown.length > 0) {
      console.error(`PROVISION_UNKNOWN_FIELDS: ${validation.unknown.join(', ')}`);
    }
    if (validation.invalid.length > 0) {
      console.error(`PROVISION_INVALID_FIELDS: ${validation.invalid.join(', ')}`);
    }
    process.exit(2);
  }

  const dbUrl = process.env['DATABASE_URL'];
  if (!dbUrl) {
    console.error('PROVISION_DATABASE_URL_MISSING: DATABASE_URL environment variable is required.');
    process.exit(1);
  }

  let dbModule;
  try {
    dbModule = await import('@panoptesh/db');
  } catch {
    dbModule = await import('../packages/db/dist/index.js');
  }
  const { PostgresPoolSqlDriver, toDeterministicUuid } = dbModule;

  const tenantSlug = parsed.tenantSlug.trim();
  const tenantUuid = toDeterministicUuid('tenant', tenantSlug);
  const operatorVknUuid = toDeterministicUuid('vkn', `${tenantSlug}:${parsed.operatorLegalEntity.vkn.trim()}`);
  const adminUserUuid = toDeterministicUuid(`staff:${tenantUuid}`, parsed.adminUser.username.trim());
  const todayIso = new Date().toISOString().slice(0, 10);

  const planned = {
    dryRun,
    tenantSlug,
    tenantUuid,
    campus: {
      code: parsed.campus.code.trim(),
      name: parsed.campus.name.trim(),
      businessDate: todayIso,
    },
    operatorLegalEntity: {
      vknUuid: operatorVknUuid,
      vkn: parsed.operatorLegalEntity.vkn.trim(),
      title: parsed.operatorLegalEntity.title.trim(),
      taxOffice: parsed.operatorLegalEntity.taxOffice.trim(),
    },
    profitCenters: parsed.profitCenters.map((pc) => ({
      profitCenterUuid: toDeterministicUuid(`pc:${tenantUuid}`, pc.code.trim()),
      code: pc.code.trim(),
      name: pc.name.trim(),
      departmentNo: pc.departmentNo,
      scheduleCode: pc.scheduleCode.trim(),
      costCenterCode: pc.costCenterCode.trim(),
    })),
    blocks: parsed.blocks.map((blk) => ({
      blockUuid: toDeterministicUuid(`block:${tenantUuid}`, blk.code.trim()),
      code: blk.code.trim(),
      name: blk.name.trim(),
      blockType: blk.blockType.trim(),
    })),
    unitCategories: parsed.unitCategories.map((cat) => ({
      categoryUuid: toDeterministicUuid(`cat:${tenantUuid}`, cat.code.trim()),
      code: cat.code.trim(),
      name: cat.name.trim(),
      maxAdults: cat.maxAdults,
      maxChildren: cat.maxChildren,
    })),
    units: parsed.units.map((u) => ({
      unitUuid: toDeterministicUuid(`unit:${tenantUuid}`, u.unitNumber.trim()),
      blockCode: u.blockCode.trim(),
      categoryCode: u.categoryCode.trim(),
      unitNumber: u.unitNumber.trim(),
      floorNo: u.floorNo,
      sectionCode: u.sectionCode.trim(),
    })),
    adminUser: {
      userUuid: adminUserUuid,
      username: parsed.adminUser.username.trim(),
      displayName: parsed.adminUser.displayName.trim(),
      roleCode: parsed.adminUser.roleCode.trim(),
    },
    logoServiceCards: parsed.logoServiceCards.map((c) => ({
      trxCode: c.trxCode.trim(),
      logoServiceCode: c.logoServiceCode.trim(),
    })),
    tenderGlAccounts: parsed.tenderGlAccounts.map((t) => ({
      tenderCode: t.tenderCode.trim().toUpperCase(),
      tenderKind: t.tenderKind.trim().toUpperCase(),
      logoGlAccountCode: t.logoGlAccountCode.trim(),
    })),
  };

  class DryRunRollbackSentinel extends Error {
    constructor() {
      super('PROVISION_DRY_RUN_ROLLBACK');
    }
  }

  const driver = new PostgresPoolSqlDriver({ connectionString: dbUrl, max: 2 });
  try {
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [tenantUuid]);

      await client.query(
        `INSERT INTO public.resort_tenant_campus (
           tenant_id, campus_code, campus_name, current_business_date, default_currency
         ) VALUES ($1::uuid, $2, $3, $4::date, 'TRY')
         ON CONFLICT (tenant_id) DO NOTHING`,
        [tenantUuid, planned.campus.code, planned.campus.name, planned.campus.businessDate],
      );

      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr
         ) VALUES ($1::uuid, $2::uuid, $3, $4, $5, 'HOTEL_OPERATOR', 1, 1)
         ON CONFLICT (tenant_id, vkn_tax_number) DO NOTHING`,
        [
          operatorVknUuid,
          tenantUuid,
          planned.operatorLegalEntity.vkn,
          planned.operatorLegalEntity.title,
          planned.operatorLegalEntity.taxOffice,
        ],
      );

      const vknRow = await client.query(
        `SELECT vkn_id::text FROM public.legal_entity_vkn
          WHERE tenant_id = $1::uuid AND vkn_tax_number = $2 LIMIT 1`,
        [tenantUuid, planned.operatorLegalEntity.vkn],
      );
      const resolvedVknUuid = vknRow.rows[0]?.vkn_id ?? operatorVknUuid;

      for (const pc of planned.profitCenters) {
        await client.query(
          `INSERT INTO public.profit_center_facility (
             profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr, department_no, usali_schedule_code, logo_cost_center_code
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7, $8)
           ON CONFLICT (tenant_id, facility_code) DO NOTHING`,
          [
            pc.profitCenterUuid,
            tenantUuid,
            resolvedVknUuid,
            pc.code,
            pc.name,
            pc.departmentNo,
            pc.scheduleCode,
            pc.costCenterCode,
          ],
        );
      }

      await client.query(
        `INSERT INTO public.iam_staff_user (
           user_id, tenant_id, username, full_name, role_code, department_no
         ) VALUES ($1::uuid, $2::uuid, $3, $4, $5, 1)
         ON CONFLICT (tenant_id, username) DO NOTHING`,
        [
          adminUserUuid,
          tenantUuid,
          planned.adminUser.username,
          planned.adminUser.displayName,
          planned.adminUser.roleCode,
        ],
      );

      const blockUuidByCode = new Map();
      for (const blk of planned.blocks) {
        await client.query(
          `INSERT INTO public.campus_building_block (
             block_id, tenant_id, block_code, block_name, block_type
           ) VALUES ($1::uuid, $2::uuid, $3, $4, $5)
           ON CONFLICT (tenant_id, block_code) DO NOTHING`,
          [blk.blockUuid, tenantUuid, blk.code, blk.name, blk.blockType],
        );
        const res = await client.query(
          `SELECT block_id::text FROM public.campus_building_block
            WHERE tenant_id = $1::uuid AND block_code = $2 LIMIT 1`,
          [tenantUuid, blk.code],
        );
        blockUuidByCode.set(blk.code, res.rows[0]?.block_id ?? blk.blockUuid);
      }

      const categoryUuidByCode = new Map();
      for (const cat of planned.unitCategories) {
        await client.query(
          `INSERT INTO public.unit_category (
             category_id, tenant_id, category_code, category_name_tr, max_adults, max_children
           ) VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6)
           ON CONFLICT (tenant_id, category_code) DO NOTHING`,
          [cat.categoryUuid, tenantUuid, cat.code, cat.name, cat.maxAdults, cat.maxChildren],
        );
        const res = await client.query(
          `SELECT category_id::text FROM public.unit_category
            WHERE tenant_id = $1::uuid AND category_code = $2 LIMIT 1`,
          [tenantUuid, cat.code],
        );
        categoryUuidByCode.set(cat.code, res.rows[0]?.category_id ?? cat.categoryUuid);
      }

      for (const u of planned.units) {
        const blockId = blockUuidByCode.get(u.blockCode);
        const categoryId = categoryUuidByCode.get(u.categoryCode);
        await client.query(
          `INSERT INTO public.physical_unit (
             unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5::uuid, $6, $7, $8::uuid, 'VACANT', 'INSPECTED')
           ON CONFLICT (tenant_id, unit_number) DO NOTHING`,
          [u.unitUuid, tenantUuid, resolvedVknUuid, u.unitNumber, blockId, u.floorNo, u.sectionCode, categoryId],
        );
      }

      for (const card of planned.logoServiceCards) {
        await client.query(
          `INSERT INTO public.logo_service_card_map (
             tenant_id, trx_code, logo_service_code
           ) VALUES ($1::uuid, $2, $3)
           ON CONFLICT (tenant_id, trx_code) DO NOTHING`,
          [tenantUuid, card.trxCode, card.logoServiceCode],
        );
      }

      for (const tender of planned.tenderGlAccounts) {
        await client.query(
          `INSERT INTO public.folio_tender_gl_account (
             tenant_id, tender_code, tender_kind, logo_gl_account_code, is_active
           ) VALUES ($1::uuid, $2, $3, $4, TRUE)
           ON CONFLICT (tenant_id, tender_code) DO NOTHING`,
          [tenantUuid, tender.tenderCode, tender.tenderKind, tender.logoGlAccountCode],
        );
      }

      if (dryRun) {
        throw new DryRunRollbackSentinel();
      }
    });
  } catch (err) {
    if (err instanceof DryRunRollbackSentinel) {
      console.log(JSON.stringify({ ok: true, rolledBack: true, planned }, null, 2));
      await driver.close();
      process.exit(0);
    }
    await driver.close();
    throw err;
  }

  await driver.close();
  console.log(JSON.stringify({ ok: true, committed: true, provisioned: planned }, null, 2));
}

main().catch((err) => {
  console.error(`PROVISION_FAILED: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
