import { describe, it, expect } from 'vitest';
import {
  computeThreeMarginAndSixComponentVariance,
  ThreeMarginVarianceInput,
  PanopteshPlaneService,
  computeDomainSeparatedHmac,
} from '@panoptesh/domain';
import {
  Decimal,
  toDecimal,
  Money,
  computeThreeDateFxSplit,
} from '@panoptesh/kernel';
import {
  HOSPITALITY_STRUCTURAL_ALLOWLIST,
  PROHIBITED_EXPORT_KEYWORDS,
  validateStructuralExportPayload,
  extractKeyTokens,
} from '@panoptesh/contracts';

describe('Root Step 7 Verification Suite 2: Wave 8 Intelligence Planes & Three-Margin Variance (`tests/wave_8_intelligence_planes.test.ts`)', () => {
  // ===========================================================================
  // 1. Step 7 T-440: Three-Margin Truth
  // ===========================================================================
  describe('T-440: Three-Margin Truth (Quoted, Current, Realised Ops)', () => {
    it('computes quoted, current, and realised ops margins Net of KDV & KV at FX_quoted', () => {
      // 100,000 TRY net revenue base with 10% KDV + 2% KV (taxDivisor = 1.12)
      // Gross = 100,000 * 1.12 = 112,000 TRY
      // Realised gross = 90,000 * 1.12 = 100,800 TRY
      const input: ThreeMarginVarianceInput = {
        quotedGrossRevenueFx: Money.from(112000, 'TRY'),
        realisedGrossRevenueFx: Money.from(100800, 'TRY'),
        fxQuoted: new Decimal('1.00'),
        fxInvoiced: new Decimal('1.05'),
        fxSettledOrTcmbMark: new Decimal('1.10'),
        statutoryKdvRate: new Decimal('0.10'),
        statutoryKvRate: new Decimal('0.02'),
        stdCostAtQuoteTry: Money.from(60000, 'TRY'),
        currentStdCostAtQuotedVolTry: Money.from(63000, 'TRY'),
        stdCostAtBilledVolTry: Money.from(54000, 'TRY'),
        actualIncurredFloorCostTry: Money.from(56500, 'TRY'),
        materialPriceVarianceTry: Money.from(1000, 'TRY'),
        yieldVarianceTry: Money.from(500, 'TRY'),
        labourActualCostTry: Money.from(25000, 'TRY'),
        labourStdCostAtBilledVolTry: Money.from(24000, 'TRY'), // +1000
        utilityActualCostTry: Money.from(11000, 'TRY'),
        utilityStdCostAtBilledVolTry: Money.from(11200, 'TRY'), // -200
        overheadActualCostTry: Money.from(19000, 'TRY'),
        overheadStdCostAtBilledVolTry: Money.from(18800, 'TRY'), // +200
      };

      const result = computeThreeMarginAndSixComponentVariance(input);

      // Quoted Net = 112,000 / 1.12 = 100,000 TRY
      expect(result.quotedNetRevenueTry.amount.toString()).toBe('100000');
      // Realised Net = 100,800 / 1.12 = 90,000 TRY
      expect(result.realisedNetRevenueTry.amount.toString()).toBe('90000');

      // Margin_quoted = R_quoted_net(FX_quoted) - C_std_at_quote = 100,000 - 60,000 = 40,000 TRY
      expect(result.quotedMarginTry.amount.toString()).toBe('40000');

      // Margin_current = R_quoted_net(FX_quoted) - C_current_std_at_quoted_vol = 100,000 - 63,000 = 37,000 TRY
      expect(result.currentMarginTry.amount.toString()).toBe('37000');

      // Margin_realised_ops = R_realised_net(FX_quoted) - C_actual_incurred_floor = 90,000 - 56,500 = 33,500 TRY
      expect(result.realisedMarginOpsTry.amount.toString()).toBe('33500');

      // Total Operational Variance = Margin_quoted - Margin_realised_ops = 40,000 - 33,500 = 6,500 TRY
      expect(result.totalOperationalVarianceTry.amount.toString()).toBe('6500');
    });

    it('correctly handles foreign-denominated contracts (EUR) evaluated at FX_quoted', () => {
      // 10,000 EUR gross revenue base, FX_quoted = 38.00 TRY/EUR
      // Tax: 10% KDV + 2% KV (divisor = 1.12)
      // Quoted Gross EUR = 11,200 EUR => Net EUR = 10,000 EUR => Net TRY @ 38.00 = 380,000 TRY
      // Realised Gross EUR = 10,080 EUR => Net EUR = 9,000 EUR => Net TRY @ 38.00 = 342,000 TRY
      const input: ThreeMarginVarianceInput = {
        quotedGrossRevenueFx: Money.from(11200, 'EUR'),
        realisedGrossRevenueFx: Money.from(10080, 'EUR'),
        fxQuoted: new Decimal('38.00'),
        fxInvoiced: new Decimal('39.50'),
        fxSettledOrTcmbMark: new Decimal('40.20'),
        statutoryKdvRate: new Decimal('0.10'),
        statutoryKvRate: new Decimal('0.02'),
        stdCostAtQuoteTry: Money.from(220000, 'TRY'),
        currentStdCostAtQuotedVolTry: Money.from(225000, 'TRY'),
        stdCostAtBilledVolTry: Money.from(200000, 'TRY'),
        actualIncurredFloorCostTry: Money.from(207000, 'TRY'),
        materialPriceVarianceTry: Money.from(3000, 'TRY'),
        yieldVarianceTry: Money.from(1500, 'TRY'),
        labourActualCostTry: Money.from(90000, 'TRY'),
        labourStdCostAtBilledVolTry: Money.from(88000, 'TRY'), // +2000
        utilityActualCostTry: Money.from(42000, 'TRY'),
        utilityStdCostAtBilledVolTry: Money.from(41500, 'TRY'), // +500
        overheadActualCostTry: Money.from(72000, 'TRY'),
        overheadStdCostAtBilledVolTry: Money.from(72000, 'TRY'), // 0
      };

      const result = computeThreeMarginAndSixComponentVariance(input);

      expect(result.quotedNetRevenueTry.amount.toString()).toBe('380000');
      expect(result.realisedNetRevenueTry.amount.toString()).toBe('342000');
      expect(result.quotedMarginTry.amount.toString()).toBe('160000'); // 380,000 - 220,000
      expect(result.realisedMarginOpsTry.amount.toString()).toBe('135000'); // 342,000 - 207,000
      expect(result.totalOperationalVarianceTry.amount.toString()).toBe('25000'); // 160,000 - 135,000
      expect(result.residualKurus).toBe(0n);
    });
  });

  // ===========================================================================
  // 2. Step 7 T-441: Six-Component Exact Variance & Isolated 3-Date FX Split
  // ===========================================================================
  describe('T-441: Six-Component Exact Variance Decomposition & 3-Date FX Split', () => {
    it('decomposes total operational variance into 6 components with EXACT 0.00 kuruş residual', () => {
      const input: ThreeMarginVarianceInput = {
        quotedGrossRevenueFx: Money.from(224000, 'TRY'), // Net = 200,000 TRY
        realisedGrossRevenueFx: Money.from(190400, 'TRY'), // Net = 170,000 TRY (Delta R = 30,000)
        fxQuoted: new Decimal('1.00'),
        fxInvoiced: new Decimal('1.00'),
        fxSettledOrTcmbMark: new Decimal('1.00'),
        statutoryKdvRate: new Decimal('0.10'),
        statutoryKvRate: new Decimal('0.02'),
        stdCostAtQuoteTry: Money.from(120000, 'TRY'),
        currentStdCostAtQuotedVolTry: Money.from(122000, 'TRY'),
        stdCostAtBilledVolTry: Money.from(105000, 'TRY'), // Delta C_std = 15,000 => Delta Commercial = 30,000 - 15,000 = 15,000
        actualIncurredFloorCostTry: Money.from(112350, 'TRY'), // Actual incurred: 112,350 vs std billed 105,000 (diff = 7,350)
        materialPriceVarianceTry: Money.from(2500, 'TRY'), // Delta material
        yieldVarianceTry: Money.from(1250, 'TRY'), // Delta yield
        labourActualCostTry: Money.from(50000, 'TRY'),
        labourStdCostAtBilledVolTry: Money.from(48000, 'TRY'), // Delta labour = +2,000
        utilityActualCostTry: Money.from(24000, 'TRY'),
        utilityStdCostAtBilledVolTry: Money.from(23200, 'TRY'), // Delta utility = +800
        overheadActualCostTry: Money.from(35850, 'TRY'),
        overheadStdCostAtBilledVolTry: Money.from(35050, 'TRY'), // Delta overhead = +800
      };

      const result = computeThreeMarginAndSixComponentVariance(input);

      // Total variance = (200,000 - 120,000) - (170,000 - 112,350) = 80,000 - 57,650 = 22,350 TRY
      expect(result.totalOperationalVarianceTry.amount.toString()).toBe('22350');

      // Commercial Variance = (200,000 - 170,000) - (120,000 - 105,000) = 30,000 - 15,000 = 15,000 TRY
      expect(result.deltaCommercialTry.amount.toString()).toBe('15000');

      // Sum of remaining 5 cost variances = 2,500 + 1,250 + 2,000 + 800 + 800 = 7,350 TRY
      // Total components = 15,000 + 7,350 = 22,350 TRY
      // EXACT ZERO RESIDUAL KURUŞ GUARANTEE
      expect(result.residualKurus).toBe(0n);
    });

    it('isolates 3-date FX split into commercial drift and accounting kur farkı without distorting operational margin', () => {
      // Net 10,000 EUR
      // FX_quoted = 35.00
      // FX_invoiced = 37.00 (drift = (37 - 35) * 10,000 = +20,000 TRY)
      // FX_settled = 38.50 (accounting kur farki = (38.50 - 37) * 10,000 = +15,000 TRY)
      const input: ThreeMarginVarianceInput = {
        quotedGrossRevenueFx: Money.from(11200, 'EUR'),
        realisedGrossRevenueFx: Money.from(11200, 'EUR'),
        fxQuoted: new Decimal('35.00'),
        fxInvoiced: new Decimal('37.00'),
        fxSettledOrTcmbMark: new Decimal('38.50'),
        statutoryKdvRate: new Decimal('0.10'),
        statutoryKvRate: new Decimal('0.02'),
        stdCostAtQuoteTry: Money.from(200000, 'TRY'),
        currentStdCostAtQuotedVolTry: Money.from(200000, 'TRY'),
        stdCostAtBilledVolTry: Money.from(200000, 'TRY'),
        actualIncurredFloorCostTry: Money.from(200000, 'TRY'),
        materialPriceVarianceTry: Money.from(0, 'TRY'),
        yieldVarianceTry: Money.from(0, 'TRY'),
        labourActualCostTry: Money.from(50000, 'TRY'),
        labourStdCostAtBilledVolTry: Money.from(50000, 'TRY'),
        utilityActualCostTry: Money.from(20000, 'TRY'),
        utilityStdCostAtBilledVolTry: Money.from(20000, 'TRY'),
        overheadActualCostTry: Money.from(30000, 'TRY'),
        overheadStdCostAtBilledVolTry: Money.from(30000, 'TRY'),
      };

      const result = computeThreeMarginAndSixComponentVariance(input);

      // Operational margin is evaluated at FX_quoted (35.00), resulting in:
      // Quoted Margin = 350,000 - 200,000 = 150,000 TRY
      // Realised Ops Margin = 350,000 - 200,000 = 150,000 TRY
      // Operational Variance = 0 TRY
      expect(result.totalOperationalVarianceTry.amount.toString()).toBe('0');
      expect(result.residualKurus).toBe(0n);

      // Commercial FX drift = (37.00 - 35.00) * 10,000 = 20,000 TRY
      expect(result.threeDateFxSplit.commercialFxDriftNetTry.amount.toString()).toBe('20000');

      // Accounting Kur Farkı Gross = (38.50 - 37.00) * 10,000 = 15,000 TRY
      expect(result.threeDateFxSplit.accountingKurFarkiGrossTry.amount.toString()).toBe('15000');
      // KDVK Art. 24/c Internal KDV Extraction (10% KDV): Net = 15,000 / 1.10 = 13,636.36 TRY, KDV = 1,363.64 TRY
      expect(result.threeDateFxSplit.accountingKurFarkiNetTry.amount.toString()).toBe('13636.36');
      expect(result.threeDateFxSplit.accountingKurFarkiKdvTry.amount.toString()).toBe('1363.64');
    });
  });

  // ===========================================================================
  // 3. Panoptesh Frontier Encoded Structural Plane: k >= 5 & Dominance Suppression
  // ===========================================================================
  describe('Frontier Encoded Plane: Cohort Benchmark k >= 5 & (p, q) Dominance Gate', () => {
    it('suppresses cohort benchmark when distinct peer installations < 5', () => {
      const res = PanopteshPlaneService.evaluateCohortBenchmarkK5Gate({
        distinctPeerInstallations: 4,
        peerVolumeShares: [0.3, 0.3, 0.2, 0.2],
      });

      expect(res.status).toBe('SUPPRESSED');
      expect(res.permitted).toBe(false);
      expect(res.reasonKey).toBe('metric.empty.cohort_below_k5_threshold');
      expect(res.message).toContain('below k >= 5 anonymity threshold');
    });

    it('suppresses cohort benchmark when single property contributes > 50% volume', () => {
      const res = PanopteshPlaneService.evaluateCohortBenchmarkK5Gate({
        distinctPeerInstallations: 5,
        peerVolumeShares: [0.52, 0.15, 0.15, 0.10, 0.08],
      });

      expect(res.status).toBe('SUPPRESSED');
      expect(res.permitted).toBe(false);
      expect(res.reasonKey).toBe('metric.empty.cohort_dominance_suppressed');
      expect(res.message).toContain('> 50% dominance cap');
    });

    it('suppresses cohort benchmark when top-2 properties contribute > 75% volume', () => {
      const res = PanopteshPlaneService.evaluateCohortBenchmarkK5Gate({
        distinctPeerInstallations: 5,
        peerVolumeShares: [0.45, 0.35, 0.10, 0.05, 0.05], // 0.45 + 0.35 = 0.80 > 0.75
      });

      expect(res.status).toBe('SUPPRESSED');
      expect(res.permitted).toBe(false);
      expect(res.reasonKey).toBe('metric.empty.cohort_dominance_suppressed');
      expect(res.message).toContain('> 75% dominance cap');
    });

    it('approves cohort benchmark when k >= 5 and no property violates (p, q) dominance', () => {
      const res = PanopteshPlaneService.evaluateCohortBenchmarkK5Gate({
        distinctPeerInstallations: 5,
        peerVolumeShares: [0.30, 0.25, 0.20, 0.15, 0.10], // top 1 = 0.30 <= 0.50, top 2 = 0.55 <= 0.75
      });

      expect(res.status).toBe('OK');
      expect(res.permitted).toBe(true);
      expect(res.reasonKey).toBeUndefined();
    });
  });

  // ===========================================================================
  // 4. Domain-Separated Epoch HMAC Tokens
  // ===========================================================================
  describe('Domain-Separated Epoch HMAC Structural Tokens', () => {
    it('produces 68-char coh_<64-hex> tokens with domain separation and epoch rotation', () => {
      const token1 = computeDomainSeparatedHmac('PHYSICAL_UNIT', 'epoch-2026-Q4', 'unit-101');
      const token2 = computeDomainSeparatedHmac('SPA_SLOT', 'epoch-2026-Q4', 'unit-101');
      const token3 = computeDomainSeparatedHmac('PHYSICAL_UNIT', 'epoch-2027-Q1', 'unit-101');

      // Valid coh_ token format
      expect(token1).toMatch(/^coh_[0-9a-f]{64}$/);
      expect(token2).toMatch(/^coh_[0-9a-f]{64}$/);
      expect(token3).toMatch(/^coh_[0-9a-f]{64}$/);

      // Domain separation: different domain produces different hash
      expect(token1).not.toBe(token2);

      // Epoch rotation: different epoch produces different hash
      expect(token1).not.toBe(token3);
    });
  });

  // ===========================================================================
  // 5. Positive Allowlist, Prohibited Keywords & Forensic Preservation
  // ===========================================================================
  describe('HOSPITALITY_STRUCTURAL_ALLOWLIST & Token-Boundary Scanner', () => {
    it('verifies deededWeekUtilizationRatioPct in TimeshareAndHoaStructure does not contain banned token "owner"', () => {
      const timeshareFields = HOSPITALITY_STRUCTURAL_ALLOWLIST.TimeshareAndHoaStructure;
      expect(timeshareFields).toContain('deededWeekUtilizationRatioPct');

      // Verify no field contains prohibited keywords
      const prohibitedSet = new Set(PROHIBITED_EXPORT_KEYWORDS);
      for (const field of timeshareFields) {
        const tokens = extractKeyTokens(field);
        for (const token of tokens) {
          expect(prohibitedSet.has(token)).toBe(false);
        }
      }
    });

    it('stages compliant structural export into STAGED_FOR_INSPECTION', () => {
      const validPayload = {
        structuralEntities: {
          PhysicalUnitStructure: [
            {
              id_structural_hash: 'coh_1111222233334444555566667777888899990000aaaabbbbccccddddeeeeffff',
              unitCategoryArchetype: 'SUITE_LOCKOFF',
              lockOffDagDepth: 1,
              floorLevelBand: 'HIGH',
              netAreaM2Band: 'BAND_50_85',
              hasPrivateThermalTub: true,
              hasAccessibleDesign: true,
              standardHkEffortCredits: 2.0,
            },
          ],
          TimeshareAndHoaStructure: [
            {
              id_structural_hash: 'coh_aaaabbbbccccddddeeeeffff1111222233334444555566667777888899990000',
              seasonBandCode: 'RED_HIGH',
              contractDurationDays: 14,
              coolingOffBandCode: 'DAYS_4_7',
              rescissionOccurredFlag: false,
              aidatDelayDaysBucket: 'ON_TIME',
              deededWeekUtilizationRatioPct: 91.2,
            },
          ],
        },
      };

      const stageRes = PanopteshPlaneService.stageStructuralExportEnvelope({
        envelopeId: 'ENV-TEST-001',
        installationId: 'INST-BOLU-NARVEN',
        payload: validPayload,
        stagedAt: new Date('2026-11-12T10:00:00Z'),
      });

      expect(stageRes.status).toBe('STAGED_FOR_INSPECTION');
      expect(stageRes.isValid).toBe(true);
      expect(stageRes.prohibitedTokensFound).toHaveLength(0);
      expect(stageRes.unregisteredFields).toHaveLength(0);
      expect(stageRes.payloadSha256).toMatch(/^[0-9a-f]{64}$/);
    });

    it('aborts export containing prohibited keyword (guest / owner) and forensically preserves row', () => {
      const poisonedPayload = {
        structuralEntities: {
          PhysicalUnitStructure: [
            {
              id_structural_hash: 'coh_1111222233334444555566667777888899990000aaaabbbbccccddddeeeeffff',
              guest_full_name: 'Ahmet Yilmaz', // Prohibited token 'guest'!
            },
          ],
        },
      };

      const stageRes = PanopteshPlaneService.stageStructuralExportEnvelope({
        envelopeId: 'ENV-POISON-001',
        installationId: 'INST-BOLU-NARVEN',
        payload: poisonedPayload,
        stagedAt: new Date('2026-11-12T10:00:00Z'),
      });

      // Status must be ABORTED
      expect(stageRes.status).toBe('ABORTED');
      expect(stageRes.isValid).toBe(false);
      expect(stageRes.prohibitedTokensFound).toContain('guest');

      // Forensic preservation invariant: canonical payload, sha256, and envelopeId are intact
      expect(stageRes.envelopeId).toBe('ENV-POISON-001');
      expect(stageRes.canonicalPayloadText).toContain('Ahmet Yilmaz');
      expect(stageRes.payloadSha256).toMatch(/^[0-9a-f]{64}$/);
      expect(stageRes.message).toContain('ABORTED');
    });

    it('aborts export containing unregistered field outside HOSPITALITY_STRUCTURAL_ALLOWLIST', () => {
      const unregisteredPayload = {
        structuralEntities: {
          PhysicalUnitStructure: [
            {
              id_structural_hash: 'coh_1111222233334444555566667777888899990000aaaabbbbccccddddeeeeffff',
              arbitraryTelemetryCode: 'TELE-999',
            },
          ],
        },
      };

      const stageRes = PanopteshPlaneService.stageStructuralExportEnvelope({
        envelopeId: 'ENV-UNREG-001',
        installationId: 'INST-BOLU-NARVEN',
        payload: unregisteredPayload,
        stagedAt: new Date('2026-11-12T10:00:00Z'),
      });

      expect(stageRes.status).toBe('ABORTED');
      expect(stageRes.isValid).toBe(false);
      expect(stageRes.unregisteredFields).toContain('PhysicalUnitStructure.arbitraryTelemetryCode');
    });
  });

  // ===========================================================================
  // 6. Byte-for-Byte SHA256 Approval & Transmission
  // ===========================================================================
  describe('Byte-for-Byte SHA256 Approval & Wire Transmission', () => {
    it('refuses transmission if human inspector sign-off is missing', () => {
      const stagedRow = PanopteshPlaneService.stageStructuralExportEnvelope({
        envelopeId: 'ENV-APPR-001',
        installationId: 'INST-BOLU-NARVEN',
        payload: {
          TimeshareAndHoaStructure: [
            {
              id_structural_hash: 'coh_1111222233334444555566667777888899990000aaaabbbbccccddddeeeeffff',
              seasonBandCode: 'RED_HIGH',
              contractDurationDays: 14,
              coolingOffBandCode: 'DAYS_1_3',
              rescissionOccurredFlag: false,
              aidatDelayDaysBucket: 'ON_TIME',
              deededWeekUtilizationRatioPct: 88.0,
            },
          ],
        },
        stagedAt: new Date(),
      });

      const transmitRes = PanopteshPlaneService.approveAndTransmitStructuralExport(
        stagedRow,
        stagedRow.canonicalPayloadText,
        null, // No inspector!
      );

      expect(transmitRes.success).toBe(false);
      expect(transmitRes.message).toContain('human inspector sign-off is mandatory');
    });

    it('aborts transmission if wire payload differs from staged SHA256 by even a single byte', () => {
      const stagedRow = PanopteshPlaneService.stageStructuralExportEnvelope({
        envelopeId: 'ENV-APPR-002',
        installationId: 'INST-BOLU-NARVEN',
        payload: {
          TimeshareAndHoaStructure: [
            {
              id_structural_hash: 'coh_1111222233334444555566667777888899990000aaaabbbbccccddddeeeeffff',
              seasonBandCode: 'RED_HIGH',
              contractDurationDays: 14,
              coolingOffBandCode: 'DAYS_1_3',
              rescissionOccurredFlag: false,
              aidatDelayDaysBucket: 'ON_TIME',
              deededWeekUtilizationRatioPct: 88.0,
            },
          ],
        },
        stagedAt: new Date(),
      });

      // Tampered wire payload (e.g. appended space or altered value)
      const tamperedWirePayload = stagedRow.canonicalPayloadText + ' ';

      const transmitRes = PanopteshPlaneService.approveAndTransmitStructuralExport(
        stagedRow,
        tamperedWirePayload,
        'usr-cpa-auditor-1',
      );

      expect(transmitRes.success).toBe(false);
      expect(transmitRes.status).toBe('ABORTED');
      expect(transmitRes.message).toContain('byte-level SHA-256 mismatch');
    });

    it('approves and transmits when byte-for-byte SHA256 matches and inspector signs off', () => {
      const stagedRow = PanopteshPlaneService.stageStructuralExportEnvelope({
        envelopeId: 'ENV-APPR-003',
        installationId: 'INST-BOLU-NARVEN',
        payload: {
          TimeshareAndHoaStructure: [
            {
              id_structural_hash: 'coh_1111222233334444555566667777888899990000aaaabbbbccccddddeeeeffff',
              seasonBandCode: 'RED_HIGH',
              contractDurationDays: 14,
              coolingOffBandCode: 'DAYS_1_3',
              rescissionOccurredFlag: false,
              aidatDelayDaysBucket: 'ON_TIME',
              deededWeekUtilizationRatioPct: 88.0,
            },
          ],
        },
        stagedAt: new Date(),
      });

      const transmitRes = PanopteshPlaneService.approveAndTransmitStructuralExport(
        stagedRow,
        stagedRow.canonicalPayloadText,
        'usr-cpa-auditor-1',
      );

      expect(transmitRes.success).toBe(true);
      expect(transmitRes.status).toBe('APPROVED_TRANSMITTED');
      expect(transmitRes.message).toContain('successfully approved and transmitted');
    });
  });

  // ===========================================================================
  // 7. Two-Hop Quarantine: Maker-Checker Non-Self-Approval
  // ===========================================================================
  describe('Two-Hop Quarantine & Maker-Checker Isolation', () => {
    it('blocks self-approval when requestedByUserId equals reviewedByUserId', () => {
      expect(() => {
        PanopteshPlaneService.convertRecommendationToProposal({
          recommendationId: 'REC-REV-001',
          proposalActionKey: 'PRICING_PUBLISH_RATE',
          requestedByUserId: 'usr-revenue-manager-1',
          reviewedByUserId: 'usr-revenue-manager-1', // Self-approval!
          parametersJson: { newRateTry: 4500 },
          currentPreconditionStateHash: 'hash-prev-123',
        });
      }).toThrow('Self-approval violation');
    });

    it('converts recommendation to proposal with PENDING_HUMAN_APPROVAL under distinct Maker-Checker actors', () => {
      const proposal = PanopteshPlaneService.convertRecommendationToProposal({
        recommendationId: 'REC-REV-002',
        proposalActionKey: 'PRICING_PUBLISH_RATE',
        requestedByUserId: 'usr-analyst-1',
        reviewedByUserId: 'usr-director-2',
        parametersJson: { newRateTry: 4500 },
        currentPreconditionStateHash: 'hash-prev-456',
      });

      expect(proposal.status).toBe('PENDING_HUMAN_APPROVAL');
      expect(proposal.recommendationId).toBe('REC-REV-002');
      expect(proposal.proposalActionKey).toBe('PRICING_PUBLISH_RATE');
      expect(proposal.preconditionStateHash).toBe('hash-prev-456');
      expect(proposal.proposalId).toMatch(/^prop-[0-9a-f]{16}$/);
    });
  });
});
