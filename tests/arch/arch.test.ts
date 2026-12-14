import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

// Contracts imports
import {
  SCREEN_CATALOGUE,
  TOTAL_SCREEN_COUNT,
  WORKSPACE_SCREEN_COUNT,
  DRAWER_SCREEN_COUNT,
  REPORT_CATALOGUE,
  TOTAL_REPORT_FAMILIES,
  TOTAL_REPORT_VIEWS,
  HOSPITALITY_STRUCTURAL_ALLOWLIST,
  PROHIBITED_EXPORT_KEYWORDS,
  validateStructuralExportPayload,
  extractKeyTokens,
} from '@panoptesh/contracts';

// Kernel imports
import {
  ACTION_REGISTRY,
  AI_COPILOT_TOOL_KEYS,
  can,
  ActorContext,
  REGISTERED_PII_FIELDS,
} from '@panoptesh/kernel';

// DB imports
import {
  AI_RO_VIEW_NAMES,
  buildCanonicalConstraintsSql,
} from '@panoptesh/db';

const ROOT_DIR = path.resolve(__dirname, '../..');
const PACKAGES_DIR = path.join(ROOT_DIR, 'packages');

// ============================================================================
// File Discovery Utilities
// ============================================================================

export function findSourceFiles(
  dir: string,
  options: { excludeTests?: boolean; fileExtensions?: string[] } = {},
): string[] {
  const { excludeTests = true, fileExtensions = ['.ts', '.tsx'] } = options;
  const results: string[] = [];

  if (!fs.existsSync(dir)) {
    return results;
  }

  function scan(currentDir: string) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        if (
          entry.name === 'node_modules' ||
          entry.name === 'dist' ||
          entry.name === '.turbo' ||
          entry.name === '.git' ||
          (excludeTests && (entry.name === '__tests__' || entry.name === 'counter-cases'))
        ) {
          continue;
        }
        scan(fullPath);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name);
        if (!fileExtensions.includes(ext)) {
          continue;
        }
        if (
          excludeTests &&
          (entry.name.endsWith('.test.ts') ||
            entry.name.endsWith('.spec.ts') ||
            entry.name.endsWith('.test.tsx') ||
            entry.name.endsWith('.spec.tsx'))
        ) {
          continue;
        }
        results.push(fullPath);
      }
    }
  }

  scan(dir);
  return results;
}

// ============================================================================
// Rule 1 AST Validator: Strict Package Dependency DAG
// ============================================================================

export function checkPackageDagImports(filePath: string, content: string): string[] {
  const violations: string[] = [];
  const normalizedPath = filePath.replace(/\\/g, '/');
  const sourceFile = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true);

  const isKernel = normalizedPath.includes('/packages/kernel/');
  const isContracts = normalizedPath.includes('/packages/contracts/');

  function checkSpecifier(specifier: string, node: ts.Node) {
    if (isKernel) {
      if (
        specifier.startsWith('@panoptesh/contracts') ||
        specifier.startsWith('@panoptesh/db') ||
        specifier.startsWith('@panoptesh/domain') ||
        specifier.includes('../contracts') ||
        specifier.includes('../db') ||
        specifier.includes('../domain')
      ) {
        const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart());
        violations.push(
          `Arch Rule 1 violation in ${filePath}:${line + 1}: @panoptesh/kernel must NEVER import from @panoptesh/contracts, @panoptesh/db, or @panoptesh/domain. Detected import: '${specifier}'`,
        );
      }
    } else if (isContracts) {
      if (
        specifier.startsWith('@panoptesh/db') ||
        specifier.startsWith('@panoptesh/domain') ||
        specifier.includes('../db') ||
        specifier.includes('../domain')
      ) {
        const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart());
        violations.push(
          `Arch Rule 1 violation in ${filePath}:${line + 1}: @panoptesh/contracts may ONLY import from @panoptesh/kernel (never @panoptesh/db or @panoptesh/domain). Detected import: '${specifier}'`,
        );
      }
    }
  }

  function visit(node: ts.Node) {
    if (ts.isImportDeclaration(node)) {
      if (ts.isStringLiteral(node.moduleSpecifier)) {
        checkSpecifier(node.moduleSpecifier.text, node);
      }
    } else if (ts.isExportDeclaration(node)) {
      if (node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
        checkSpecifier(node.moduleSpecifier.text, node);
      }
    } else if (ts.isCallExpression(node)) {
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments.length > 0) {
        const firstArg = node.arguments[0];
        if (ts.isStringLiteral(firstArg)) {
          checkSpecifier(firstArg.text, node);
        }
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return violations;
}

// ============================================================================
// Rule 2 AST Validator: Zero Float Financial Coercion
// ============================================================================

const MONETARY_QUANTITY_TOKENS = new Set([
  'amount',
  'price',
  'quantity',
  'balance',
  'subtotal',
  'cost',
  'onHand',
  'wage',
  'rate',
  'fee',
  'weight',
  'kdv',
  'vat',
  'tax',
  'rebate',
  'unitPrice',
  'totalPrice',
  'totalAmount',
  'folioBalance',
  'earlyBirdDiscount',
  'campaignDiscount',
]);

export function checkZeroFloatCoercion(filePath: string, content: string): string[] {
  const violations: string[] = [];
  const sourceFile = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true);

  function isMonetaryOrQuantityProp(node: ts.Node): boolean {
    if (ts.isPropertyAccessExpression(node)) {
      return MONETARY_QUANTITY_TOKENS.has(node.name.text);
    }
    if (ts.isIdentifier(node)) {
      return MONETARY_QUANTITY_TOKENS.has(node.text);
    }
    return false;
  }

  function hasMonetaryOrQuantitySubtree(node: ts.Node): boolean {
    if (isMonetaryOrQuantityProp(node)) return true;
    let found = false;
    ts.forEachChild(node, (child) => {
      if (!found && hasMonetaryOrQuantitySubtree(child)) {
        found = true;
      }
    });
    return found;
  }

  function visit(node: ts.Node) {
    // 1. Check parseFloat(...) and Number.parseFloat(...) on monetary/quantity expressions
    if (ts.isCallExpression(node)) {
      let isParseFloat = false;
      if (ts.isIdentifier(node.expression) && node.expression.text === 'parseFloat') {
        isParseFloat = true;
      } else if (
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === 'parseFloat' &&
        ts.isIdentifier(node.expression.expression) &&
        node.expression.expression.text === 'Number'
      ) {
        isParseFloat = true;
      }

      if (isParseFloat && node.arguments.length > 0) {
        const arg = node.arguments[0];
        if (hasMonetaryOrQuantitySubtree(arg)) {
          const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart());
          violations.push(
            `Arch Rule 2 violation in ${filePath}:${line + 1}: Banned parseFloat(...) on monetary/quantity expression: '${node.getText(sourceFile)}'`,
          );
        }
      }

      // Check Number(x.amount) / Number(x.price) on monetary/quantity properties
      let isNumberCast = false;
      if (ts.isIdentifier(node.expression) && node.expression.text === 'Number') {
        isNumberCast = true;
      }
      if (isNumberCast && node.arguments.length > 0) {
        const arg = node.arguments[0];
        if (isMonetaryOrQuantityProp(arg)) {
          const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart());
          violations.push(
            `Arch Rule 2 violation in ${filePath}:${line + 1}: Banned Number(...) coercion on monetary/quantity property: '${node.getText(sourceFile)}'`,
          );
        }
      }
    }

    // 2. Check unary plus (+x.amount, +x.price)
    if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.PlusToken) {
      if (isMonetaryOrQuantityProp(node.operand)) {
        const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart());
        violations.push(
          `Arch Rule 2 violation in ${filePath}:${line + 1}: Banned unary plus (+) on monetary/quantity property: '${node.getText(sourceFile)}'`,
        );
      }
    }

    // 3. Check binary arithmetic (+ - * / %) on Money/Quantity properties
    if (ts.isBinaryExpression(node)) {
      const op = node.operatorToken.kind;
      const isArithmeticOp =
        op === ts.SyntaxKind.PlusToken ||
        op === ts.SyntaxKind.MinusToken ||
        op === ts.SyntaxKind.AsteriskToken ||
        op === ts.SyntaxKind.SlashToken ||
        op === ts.SyntaxKind.PercentToken;

      if (isArithmeticOp) {
        const leftIsMQ = isMonetaryOrQuantityProp(node.left);
        const rightIsMQ = isMonetaryOrQuantityProp(node.right);

        // String concatenation with '+' is permitted if one operand is a string literal
        const isStringConcat =
          op === ts.SyntaxKind.PlusToken &&
          (ts.isStringLiteral(node.left) ||
            ts.isStringLiteral(node.right) ||
            ts.isNoSubstitutionTemplateLiteral(node.left) ||
            ts.isNoSubstitutionTemplateLiteral(node.right));

        if (!isStringConcat && (leftIsMQ || rightIsMQ)) {
          const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart());
          violations.push(
            `Arch Rule 2 violation in ${filePath}:${line + 1}: Banned raw float math on Money/Quantity property: '${node.getText(sourceFile)}'. Use Decimal/Money methods (.plus, .minus, .times, .dividedBy) instead.`,
          );
        }
      }
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return violations;
}

// ============================================================================
// ARCHITECTURE TEST GATES (Rules 1 to 5)
// ============================================================================

describe('Milestone 1 Part D: Static AST & Architecture Gate', () => {
  // ==========================================================================
  // Arch Rule 1 (Strict Package Dependency DAG)
  // ==========================================================================
  describe('Arch Rule 1: Strict Package Dependency DAG', () => {
    it('enforces that @panoptesh/kernel NEVER imports from @panoptesh/contracts, @panoptesh/db, or @panoptesh/domain', () => {
      const kernelFiles = findSourceFiles(path.join(PACKAGES_DIR, 'kernel/src'));
      expect(kernelFiles.length).toBeGreaterThan(0);

      const allViolations: string[] = [];
      for (const file of kernelFiles) {
        const content = fs.readFileSync(file, 'utf8');
        const violations = checkPackageDagImports(file, content);
        allViolations.push(...violations);
      }

      expect(
        allViolations,
        `Detected DAG violations in @panoptesh/kernel:\n${allViolations.join('\n')}`,
      ).toEqual([]);
    });

    it('enforces that @panoptesh/contracts may ONLY import from @panoptesh/kernel (never @panoptesh/db or @panoptesh/domain)', () => {
      const contractsFiles = findSourceFiles(path.join(PACKAGES_DIR, 'contracts/src'));
      expect(contractsFiles.length).toBeGreaterThan(0);

      const allViolations: string[] = [];
      for (const file of contractsFiles) {
        const content = fs.readFileSync(file, 'utf8');
        const violations = checkPackageDagImports(file, content);
        allViolations.push(...violations);
      }

      expect(
        allViolations,
        `Detected DAG violations in @panoptesh/contracts:\n${allViolations.join('\n')}`,
      ).toEqual([]);
    });

    it('proves fail-closed detection with synthetic DAG counter-cases', () => {
      // Negative control 1: kernel importing contracts
      const kernelImportingContracts = `import { SCREEN_CATALOGUE } from '@panoptesh/contracts';`;
      const v1 = checkPackageDagImports('/packages/kernel/src/leak.ts', kernelImportingContracts);
      expect(v1.length).toBe(1);
      expect(v1[0]).toContain('@panoptesh/kernel must NEVER import from @panoptesh/contracts');

      // Negative control 2: kernel importing domain
      const kernelImportingDomain = `import { folioEngine } from '@panoptesh/domain';`;
      const v2 = checkPackageDagImports('/packages/kernel/src/leak.ts', kernelImportingDomain);
      expect(v2.length).toBe(1);
      expect(v2[0]).toContain('@panoptesh/kernel must NEVER import');

      // Negative control 3: kernel importing db
      const kernelImportingDb = `import { prisma } from '@panoptesh/db';`;
      const v3 = checkPackageDagImports('/packages/kernel/src/leak.ts', kernelImportingDb);
      expect(v3.length).toBe(1);
      expect(v3[0]).toContain('@panoptesh/kernel must NEVER import');

      // Negative control 4: contracts importing domain
      const contractsImportingDomain = `import { FolioEngine } from '@panoptesh/domain';`;
      const v4 = checkPackageDagImports('/packages/contracts/src/leak.ts', contractsImportingDomain);
      expect(v4.length).toBe(1);
      expect(v4[0]).toContain('@panoptesh/contracts may ONLY import from @panoptesh/kernel');

      // Positive control: contracts importing kernel
      const contractsImportingKernel = `import { Money, ACTION_REGISTRY } from '@panoptesh/kernel';`;
      const vOk = checkPackageDagImports('/packages/contracts/src/valid.ts', contractsImportingKernel);
      expect(vOk).toEqual([]);
    });
  });

  // ==========================================================================
  // Arch Rule 2 (Zero Float Financial Coercion)
  // ==========================================================================
  describe('Arch Rule 2: Zero Float Financial Coercion', () => {
    it('scans all .ts files in packages/ (excluding tests) with TypeScript AST and confirms zero parseFloat or raw float math', () => {
      const allFiles = findSourceFiles(PACKAGES_DIR, { excludeTests: true });
      expect(allFiles.length).toBeGreaterThanOrEqual(10);

      const allViolations: string[] = [];
      for (const file of allFiles) {
        const content = fs.readFileSync(file, 'utf8');
        const violations = checkZeroFloatCoercion(file, content);
        allViolations.push(...violations);
      }

      expect(
        allViolations,
        `Detected Zero Float Coercion violations in packages/:\n${allViolations.join('\n')}`,
      ).toEqual([]);
    });

    it('proves fail-closed detection with synthetic float coercion counter-cases', () => {
      // Negative control 1: parseFloat on amount property
      const code1 = `const x = parseFloat(item.amount);`;
      const v1 = checkZeroFloatCoercion('sample.ts', code1);
      expect(v1.length).toBe(1);
      expect(v1[0]).toContain('Banned parseFloat(...) on monetary/quantity expression');

      // Negative control 2: parseFloat on price expression
      const code2 = `const p = Number.parseFloat(req.body.price);`;
      const v2 = checkZeroFloatCoercion('sample.ts', code2);
      expect(v2.length).toBe(1);
      expect(v2[0]).toContain('Banned parseFloat(...) on monetary/quantity expression');

      // Negative control 3: Binary math on .amount
      const code3 = `const total = itemA.amount + itemB.amount;`;
      const v3 = checkZeroFloatCoercion('sample.ts', code3);
      expect(v3.length).toBe(1);
      expect(v3[0]).toContain('Banned raw float math on Money/Quantity property');

      // Negative control 4: Binary multiplication on .quantity and .price
      const code4 = `const lineTotal = item.quantity * item.price;`;
      const v4 = checkZeroFloatCoercion('sample.ts', code4);
      expect(v4.length).toBe(1);
      expect(v4[0]).toContain('Banned raw float math on Money/Quantity property');

      // Negative control 5: Unary plus on .amount
      const code5 = `const num = +folio.amount;`;
      const v5 = checkZeroFloatCoercion('sample.ts', code5);
      expect(v5.length).toBe(1);
      expect(v5[0]).toContain('Banned unary plus (+) on monetary/quantity property');

      // Negative control 6: Number() coercion on .price
      const code6 = `const num = Number(entry.price);`;
      const v6 = checkZeroFloatCoercion('sample.ts', code6);
      expect(v6.length).toBe(1);
      expect(v6[0]).toContain('Banned Number(...) coercion on monetary/quantity property');

      // Positive controls: Decimal.js / Money / Quantity proper usage
      const validCode = `
        const sum = itemA.amount.plus(itemB.amount);
        const diff = itemA.amount.minus(itemB.amount);
        const multiplied = item.amount.times(100);
        const parsedInt = parseInt("42", 10);
        const msg = "Total is: " + label;
      `;
      const vOk = checkZeroFloatCoercion('valid.ts', validCode);
      expect(vOk).toEqual([]);
    });
  });

  // ==========================================================================
  // Arch Rule 3 (192-Screen & 32-Report Catalogue Completeness & Permission Binding)
  // ==========================================================================
  describe('Arch Rule 3: 192-Screen & 32-Report Catalogue Completeness & Permission Binding', () => {
    it('asserts TOTAL_SCREEN_COUNT === 192 exactly partitioned into 129 WORKSPACE and 63 DRAWER screens', () => {
      expect(TOTAL_SCREEN_COUNT).toBe(192);
      expect(SCREEN_CATALOGUE.length).toBe(192);
      expect(WORKSPACE_SCREEN_COUNT).toBe(129);
      expect(DRAWER_SCREEN_COUNT).toBe(63);

      const workspaces = SCREEN_CATALOGUE.filter((s) => s.type === 'WORKSPACE');
      const drawers = SCREEN_CATALOGUE.filter((s) => s.type === 'DRAWER');

      expect(workspaces.length).toBe(129);
      expect(drawers.length).toBe(63);
      expect(workspaces.length + drawers.length).toBe(192);
    });

    it('asserts REPORT_CATALOGUE contains exactly 32 families summing to 142 individual report views', () => {
      expect(REPORT_CATALOGUE.length).toBe(32);
      expect(TOTAL_REPORT_FAMILIES).toBe(32);
      expect(TOTAL_REPORT_VIEWS).toBe(142);

      const totalViews = REPORT_CATALOGUE.reduce((acc, r) => acc + r.viewCount, 0);
      expect(totalViews).toBe(142);

      const totalExplicitViews = REPORT_CATALOGUE.reduce((acc, r) => acc + r.views.length, 0);
      expect(totalExplicitViews).toBe(142);
    });

    it('verifies that all 192 screen codes and 32 report codes are globally unique', () => {
      const screenCodes = new Set(SCREEN_CATALOGUE.map((s) => s.code.toUpperCase()));
      expect(screenCodes.size).toBe(192);

      const reportCodes = new Set(REPORT_CATALOGUE.map((r) => r.code.toUpperCase()));
      expect(reportCodes.size).toBe(32);

      const reportFamilyIds = new Set(REPORT_CATALOGUE.map((r) => r.familyId));
      expect(reportFamilyIds.size).toBe(32);
    });

    it('verifies that every requiredPermissionKey in SCREEN_CATALOGUE exists in ACTION_REGISTRY', () => {
      expect(ACTION_REGISTRY.size).toBeGreaterThanOrEqual(58);

      let screensWithPermissionCount = 0;
      for (const screen of SCREEN_CATALOGUE) {
        if (screen.requiredPermissionKey) {
          screensWithPermissionCount++;
          expect(
            ACTION_REGISTRY.has(screen.requiredPermissionKey),
            `Screen ${screen.code} requiredPermissionKey '${screen.requiredPermissionKey}' must exist in ACTION_REGISTRY`,
          ).toBe(true);
        }
      }

      // Proves permission binding is actively configured and verified
      expect(screensWithPermissionCount).toBeGreaterThanOrEqual(10);
    });
  });

  // ==========================================================================
  // Arch Rule 4 (KVKK PII Registry & Step 7 HOSPITALITY_STRUCTURAL_ALLOWLIST Safety)
  // ==========================================================================
  describe('Arch Rule 4: KVKK PII Registry & Step 7 HOSPITALITY_STRUCTURAL_ALLOWLIST Safety', () => {
    it('asserts that every field name in HOSPITALITY_STRUCTURAL_ALLOWLIST passes the token-boundary prohibited keyword scanner', () => {
      const prohibitedSet = new Set<string>(PROHIBITED_EXPORT_KEYWORDS);
      const sections = Object.entries(HOSPITALITY_STRUCTURAL_ALLOWLIST);

      expect(sections.length).toBe(10);

      for (const [sectionName, fields] of sections) {
        for (const field of fields) {
          const tokens = extractKeyTokens(field);
          for (const token of tokens) {
            expect(
              prohibitedSet.has(token),
              `Self-blocking collision: allowlisted field '${field}' in section '${sectionName}' contains prohibited token '${token}'`,
            ).toBe(false);
          }
        }
      }
    });

    it('verifies zero self-blocking collisions like owner after deededWeekUtilizationRatioPct rename', () => {
      const timeshareFields = HOSPITALITY_STRUCTURAL_ALLOWLIST.TimeshareAndHoaStructure;
      expect(timeshareFields).toContain('deededWeekUtilizationRatioPct');

      // Verify that no field in TimeshareAndHoaStructure starts with or contains 'owner'
      for (const field of timeshareFields) {
        const tokens = extractKeyTokens(field);
        expect(tokens).not.toContain('owner');
      }
    });

    it('asserts that zero fields in REGISTERED_PII_FIELDS appear in HOSPITALITY_STRUCTURAL_ALLOWLIST', () => {
      expect(REGISTERED_PII_FIELDS.length).toBeGreaterThan(0);

      const allowlistFieldSet = new Set<string>();
      for (const fields of Object.values(HOSPITALITY_STRUCTURAL_ALLOWLIST)) {
        for (const f of fields) {
          allowlistFieldSet.add(f.toLowerCase());
        }
      }

      for (const pii of REGISTERED_PII_FIELDS) {
        expect(
          allowlistFieldSet.has(pii.field.toLowerCase()),
          `KVKK PII field '${pii.field}' from model '${pii.model}' must NEVER be in HOSPITALITY_STRUCTURAL_ALLOWLIST`,
        ).toBe(false);
      }
    });

    it('verifies validateStructuralExportPayload rejects payloads containing prohibited tokens or unregistered fields', () => {
      // 1. Rejects prohibited keyword 'owner_name'
      const payloadWithProhibitedToken = {
        TimeshareAndHoaStructure: [
          {
            id_structural_hash: 'coh_test123',
            owner_name: 'John Doe',
          },
        ],
      };
      const res1 = validateStructuralExportPayload(payloadWithProhibitedToken);
      expect(res1.valid).toBe(false);
      expect(res1.prohibitedTokensFound).toContain('owner');

      // 2. Rejects unregistered field 'unknownTelemetryMetric'
      const payloadWithUnregisteredField = {
        ThermalAndUtilityBenchmark: [
          {
            id_structural_hash: 'coh_test456',
            unknownTelemetryMetric: 99.9,
          },
        ],
      };
      const res2 = validateStructuralExportPayload(payloadWithUnregisteredField);
      expect(res2.valid).toBe(false);
      expect(res2.unregisteredFields).toContain('ThermalAndUtilityBenchmark.unknownTelemetryMetric');
    });
  });

  // ==========================================================================
  // Arch Rule 5 (58 Step 7 AI Copilot Tools & 14 Proposable Tool Enum Alignment)
  // ==========================================================================
  describe('Arch Rule 5: 58 Step 7 AI Copilot Tools & 14 Proposable Tool Enum Alignment', () => {
    it('verifies that all 58 AI Copilot tool permission keys are registered in ACTION_REGISTRY', () => {
      expect(AI_COPILOT_TOOL_KEYS.length).toBe(58);

      for (const toolKey of AI_COPILOT_TOOL_KEYS) {
        expect(
          ACTION_REGISTRY.has(toolKey),
          `AI Copilot tool '${toolKey}' must be registered in ACTION_REGISTRY`,
        ).toBe(true);
      }
    });

    it('asserts exactly 14 AI Copilot tools have mode === PROPOSAL and isProposalAction: true', () => {
      const proposalTools = AI_COPILOT_TOOL_KEYS.filter((key) => {
        const action = ACTION_REGISTRY.get(key);
        return action?.mode === 'PROPOSAL';
      });

      expect(proposalTools.length).toBe(14);

      for (const key of proposalTools) {
        const action = ACTION_REGISTRY.get(key);
        expect(action?.mode).toBe('PROPOSAL');
        expect(
          action?.isProposalAction,
          `Proposal tool '${key}' must have isProposalAction === true`,
        ).toBe(true);
      }

      // Check non-proposal tools do not have mode === 'PROPOSAL'
      const nonProposalTools = AI_COPILOT_TOOL_KEYS.filter((key) => {
        const action = ACTION_REGISTRY.get(key);
        return action?.mode !== 'PROPOSAL';
      });
      expect(nonProposalTools.length).toBe(44); // 58 - 14 = 44
    });

    it('proves that Prompt Injection Taint Gate automatically blocks all 14 PROPOSAL tools when tainted', () => {
      const authorizedExecutiveActor: ActorContext = {
        id: 'actor-gm-1',
        roleCode: 'GENERAL_MANAGER',
        roleIndex: 2,
        isActive: true,
        sgkVerified: true,
        allowedVknIds: ['VKN-1', 'VKN-2'],
      };

      const proposalTools = AI_COPILOT_TOOL_KEYS.filter((key) => {
        return ACTION_REGISTRY.get(key)?.mode === 'PROPOSAL';
      });
      expect(proposalTools.length).toBe(14);

      // 1. Tainted evaluation: Every single one of the 14 proposal tools MUST be blocked
      for (const toolKey of proposalTools) {
        const resultWithIsTainted = can(authorizedExecutiveActor, toolKey, {
          isTaintedByUntrustedFreeText: true,
        });
        expect(
          resultWithIsTainted.allowed,
          `Proposal tool '${toolKey}' must be blocked by taint gate when isTaintedByUntrustedFreeText = true`,
        ).toBe(false);
        expect(resultWithIsTainted.reason).toBe('DENIED_PROMPT_INJECTION_TAINT');

        const resultWithTaintedAlias = can(authorizedExecutiveActor, toolKey, {
          taintedByUntrustedFreeText: true,
        });
        expect(
          resultWithTaintedAlias.allowed,
          `Proposal tool '${toolKey}' must be blocked by taint gate when taintedByUntrustedFreeText = true`,
        ).toBe(false);
        expect(resultWithTaintedAlias.reason).toBe('DENIED_PROMPT_INJECTION_TAINT');
      }

      // 2. Clean evaluation: Proposal tools are NOT blocked by prompt injection taint gate
      for (const toolKey of proposalTools) {
        const cleanResult = can(authorizedExecutiveActor, toolKey, {
          isTaintedByUntrustedFreeText: false,
        });
        expect(cleanResult.reason).not.toBe('DENIED_PROMPT_INJECTION_TAINT');
      }

      // 3. Read-only tools are NOT blocked by taint gate
      const readOnlyResult = can(authorizedExecutiveActor, 'FO_ARRIVAL_READ', {
        isTaintedByUntrustedFreeText: true,
      });
      expect(readOnlyResult.allowed).toBe(true);
      expect(readOnlyResult.reason).toBe('ALLOWED');
    });
  });

  // ============================================================================
  // Arch Rule 6: Carbon Audit Repo-Wide Zero-Float (.toNumber), PCI Vault & 31-View Masking Gates
  // ============================================================================
  describe('Arch Rule 6: Carbon Audit Repo-Wide Zero-Float (.toNumber), PCI Vault & 31-View Masking Gates', () => {
    it('enforces Zero .toNumber() Gate across all non-test source files in packages/, apps/, and tools/', () => {
      const sourceFiles = [
        ...findSourceFiles(path.join(ROOT_DIR, 'packages'), { excludeTests: true }),
        ...findSourceFiles(path.join(ROOT_DIR, 'apps'), { excludeTests: true }),
        ...findSourceFiles(path.join(ROOT_DIR, 'tools'), { excludeTests: true }),
      ];

      expect(sourceFiles.length).toBeGreaterThan(50);

      const violations: Array<{ file: string; line: number; match: string }> = [];

      for (const filePath of sourceFiles) {
        const content = fs.readFileSync(filePath, 'utf-8');
        if (content.includes('.toNumber(')) {
          const lines = content.split('\n');
          lines.forEach((lineText, idx) => {
            if (lineText.includes('.toNumber(')) {
              violations.push({
                file: path.relative(ROOT_DIR, filePath),
                line: idx + 1,
                match: lineText.trim(),
              });
            }
          });
        }
      }

      expect(
        violations,
        `Detected floating-point .toNumber() calls in source files: ${JSON.stringify(violations, null, 2)}`,
      ).toEqual([]);
    });

    it('enforces Decision D3 Zero Card Vault / Zero PAN Persistence Gate in connector-ota-santsg', () => {
      const otaIndexPath = path.join(ROOT_DIR, 'packages/connector-ota-santsg/src/index.ts');
      expect(fs.existsSync(otaIndexPath)).toBe(true);

      const content = fs.readFileSync(otaIndexPath, 'utf-8');

      // Decision D3: zero payment-card data stored, tokenized, or encrypted on disk/in-memory
      expect(content).not.toContain('aes-256-gcm');
      expect(content).not.toContain('createCipheriv');
      expect(content).not.toContain("createHash('sha256').update(input.rawPan");
      expect(content).not.toContain('createHash("sha256").update(input.rawPan');
      expect(content).not.toContain('encryptedPan');
      expect(content).not.toContain('cardVault');
    });

    it('enforces 31 Masked AI Views Gate and zero SELECT * views', () => {
      const allViews = Array.from(AI_RO_VIEW_NAMES);
      // Asserts 31 views are defined (via length === 31 or Array.from)
      expect(allViews.length === 31 || (AI_RO_VIEW_NAMES as readonly string[]).length === 31).toBe(true);
      expect(allViews).toHaveLength(31);

      const ddlStatements = buildCanonicalConstraintsSql();
      const viewStatements = ddlStatements.filter((stmt) =>
        stmt.includes('CREATE OR REPLACE VIEW ai_ro_'),
      );

      expect(viewStatements.length).toBe(31);

      // Asserts zero CREATE OR REPLACE VIEW ai_ro_ statements contain SELECT * FROM
      for (const stmt of viewStatements) {
        expect(stmt).not.toContain('SELECT * FROM');
      }
    });
  });
});
