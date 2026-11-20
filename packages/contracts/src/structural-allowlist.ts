import { z } from 'zod';
import {
  containsRawPii,
  isValidTckn,
  isValidVkn,
  isValidIban,
  isValidLuhnPan,
} from '@panoptesh/kernel';

/**
 * Default for EVERY field in the 153-table schema is PROPRIETARY.
 * Only dimensionless ratios, cycle durations, physical attributes, and
 * domain-separated HMAC structural hashes listed below can enter an ExportEnvelope.
 * ZERO prices, ZERO TRY/FX amounts, ZERO names, and ZERO PII are permitted.
 *
 * Canonical 10 Sections per STEP_7_LOCAL_AI_COPILOT_AND_FRONTIER_ENCODED_PLANE.md §2:
 * 1. PhysicalUnitStructure
 * 2. TurnoverCycleObservation
 * 3. KitchenAndBuffetCycle
 * 4. SpaAndAileBanyosuCycle
 * 5. ThermalAndUtilityBenchmark
 * 6. TimeshareAndHoaStructure (with deededWeekUtilizationRatioPct replacing owner*)
 * 7. EngineeringWorkOrderCycle
 * 8. LaundryAndLinenCycle
 * 9. RecreationAndKidsClubCycle
 * 10. FrontOfficeArrivalDepartureCycle
 */
export const HOSPITALITY_STRUCTURAL_ALLOWLIST = {
  PhysicalUnitStructure: [
    'id_structural_hash', // Weekly epoch HMAC-SHA256 of unit_id (no room # or block name)
    'unitCategoryArchetype', // 'HOTEL_ROOM' | 'SUITE_LOCKOFF' | 'RESIDENCE_1B' | 'RESIDENCE_2B' | 'VILLA_3B'
    'lockOffDagDepth', // 0 (single), 1 (parent-child)
    'floorLevelBand', // 'GROUND' | 'MID' | 'TOP'
    'netAreaM2Band', // 'BAND_30_50' | 'BAND_50_85' | 'BAND_85_150' | 'BAND_150_PLUS'
    'hasPrivateThermalTub', // boolean
    'hasAccessibleDesign', // boolean
    'standardHkEffortCredits', // numeric effort credits
  ],
  TurnoverCycleObservation: [
    'id_structural_hash',
    'dayOfWeekIndex', // 1..7 (e.g., 5 = Friday Devremülk turnover wave)
    'isTimeshareChangeoverWave', // boolean
    'stripDurationMinutes', // integer minutes
    'cleanDurationMinutes', // integer minutes
    'inspectWaitMinutes', // integer minutes
    'totalTurnoverMinutes', // integer minutes
    'pantryLinenParRatioPct', // dimensionless % of par available at shift start
    'lobbyWaitPastSlaMinutes', // integer minutes past 16:00 check-in SLA
  ],
  KitchenAndBuffetCycle: [
    'id_structural_hash',
    'serviceConceptCode', // 'OPEN_BUFFET' | 'ALA_CARTE' | 'BANQUET_BEO'
    'mealPeriodCode', // 'BREAKFAST' | 'LUNCH' | 'DINNER'
    'adultToChildRatioPct', // dimensionless demographic ratio
    'kdsPrepCycleMinutes', // integer minutes from fire to bump
    'panReplenishmentLagMins', // integer minutes
    'bomTheoreticalYieldPct', // dimensionless recipe yield %
    'unconsumedPanWastePct', // dimensionless waste % of prepared weight
  ],
  SpaAndAileBanyosuCycle: [
    'id_structural_hash',
    'resourceArchetype', // 'MASSAGE_CABIN' | 'AILE_BANYOSU_THERMAL_TUB' | 'FTR_CLINIC_BAY'
    'treatmentDurationMinutes', // integer minutes
    'geothermalRefillMinutes', // integer minutes
    'sanitationTurnaroundMins', // integer minutes
    'slotUtilizationRatioPct', // dimensionless %
    'orphanGapMinutesRatioPct', // dimensionless % of schedule lost to unbookable gaps
  ],
  ThermalAndUtilityBenchmark: [
    'id_structural_hash',
    'assetCategory', // 'PLATE_HEX' | 'GEOTHERMAL_LOOP' | 'HVAC_BLOCK' | 'COLDROOM_ZONE'
    'heatingDegreeDayBucket', // ambient weather normalization bucket
    'kwhPerOccupiedRoomNight', // physical energy intensity (kWh / POR, zero monetary cost)
    'waterLitersPerOccupiedRm', // physical water intensity (Liters / POR)
    'hexDeltaPBarRatio', // current delta-P / nominal delta-P ratio
    'foulingResistanceIndex', // dimensionless thermal fouling index R_f
  ],
  TimeshareAndHoaStructure: [
    'id_structural_hash',
    'seasonBandCode', // 'RED_HIGH' | 'WHITE_MID' | 'BLUE_LOW'
    'contractDurationDays', // e.g., >= 15 days under KMK Art. 59
    'coolingOffBandCode', // 'DAYS_1_3' | 'DAYS_4_10' | 'DAYS_11_14' (coarsened bucket)
    'rescissionOccurredFlag', // boolean (zero contract prices or owner PII)
    'aidatDelayDaysBucket', // 'ON_TIME' | 'DELAY_1_30' | 'DELAY_31_60' | 'DELAY_60_PLUS'
    'deededWeekUtilizationRatioPct', // % of deeded nights occupied vs. exchanged/pooled (renamed from owner*)
  ],
  EngineeringWorkOrderCycle: [
    'id_structural_hash',
    'equipmentCategory', // 'ELEVATOR' | 'BOILER' | 'HVAC' | 'PUMP' | 'GENERATOR'
    'mttrMinutes', // mean time to repair minutes
    'firstTimeFixFlag', // boolean
    'preventiveVsCorrectiveRatioPct', // dimensionless ratio
    'dispatchLagMinutes', // integer minutes
  ],
  LaundryAndLinenCycle: [
    'id_structural_hash',
    'linenCategory', // 'BED_SHEET' | 'BATH_TOWEL' | 'BATHROBE' | 'POOL_TOWEL'
    'washDurationMinutes', // integer minutes
    'rewashRatioPct', // dimensionless rewash percentage
    'discardRagRatioPct', // dimensionless rag write-off percentage
    'parStockLevelRatioPct', // par level percentage
  ],
  RecreationAndKidsClubCycle: [
    'id_structural_hash',
    'activityArchetype', // 'KIDS_CLUB_SESSION' | 'SPORTS_RENTAL' | 'EXCURSION_TOUR'
    'sessionDurationMinutes', // integer minutes
    'educatorToChildRatio', // numeric ratio
    'capacityUtilizationRatioPct', // dimensionless percentage
  ],
  FrontOfficeArrivalDepartureCycle: [
    'id_structural_hash',
    'arrivalHourBand', // 'EARLY_08_12' | 'PEAK_12_16' | 'LATE_16_20' | 'NIGHT_20_04'
    'serviceDurationSeconds', // integer seconds
    'queueWaitDurationSeconds', // integer seconds
    'digitalKeyAdoptionRatioPct', // percentage
    'earlyCheckInArrivalRatioPct', // percentage
  ],
} as const;

export type StructuralSectionName = keyof typeof HOSPITALITY_STRUCTURAL_ALLOWLIST;

/**
 * Forbidden commercial, financial, and PII keyword tokens.
 * Scanned on token boundaries across camelCase and snake_case keys.
 */
export const PROHIBITED_EXPORT_KEYWORDS = [
  'tenant',
  'vkn',
  'guest',
  'owner',
  'customer',
  'agency',
  'supplier',
  'price',
  'adr',
  'revpar',
  'cost',
  'revenue',
  'amount',
  'balance',
  'salary',
  'wage',
  'tckn',
  'passport',
  'name',
  'email',
  'phone',
  'iban',
  'address',
  'try',
  'embedding',
] as const;

export interface StructuralValidationResult {
  readonly valid: boolean;
  readonly violations: readonly string[];
  readonly unregisteredFields: readonly string[];
  readonly prohibitedTokensFound: readonly string[];
}

/**
 * Token-boundary keyword scanner: splits key into words across camelCase and snake_case.
 * e.g. "deededWeekUtilizationRatioPct" -> ["deeded", "week", "utilization", "ratio", "pct"]
 * "unit_price_try" -> ["unit", "price", "try"]
 */
export function extractKeyTokens(key: string): string[] {
  return key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
}

export const ALLOWED_TOP_LEVEL_EXPORT_KEYS = new Set<string>([
  'header',
  'payload',
  'structuralEntities',
  'installationId',
  'exportId',
  'schemaVersion',
  'exportedAt',
  'exportTimestampUtc',
  'tenantPseudonymHash',
  'merkleRootHex',
  'signatureHex',
]);

/**
 * Validates a structural export payload against HOSPITALITY_STRUCTURAL_ALLOWLIST
 * and PROHIBITED_EXPORT_KEYWORDS.
 */
export function validateStructuralExportPayload(payload: unknown): StructuralValidationResult {
  const violations: string[] = [];
  const unregisteredFields: string[] = [];
  const prohibitedTokensFound: string[] = [];

  if (!payload || typeof payload !== 'object') {
    return {
      valid: false,
      violations: ['Payload must be a non-null object'],
      unregisteredFields: [],
      prohibitedTokensFound: [],
    };
  }

  const rawObj = payload as Record<string, unknown>;
  if (rawObj.structuralEntities && typeof rawObj.structuralEntities === 'object') {
    for (const topKey of Object.keys(rawObj)) {
      if (!ALLOWED_TOP_LEVEL_EXPORT_KEYS.has(topKey)) {
        violations.push(`FORBIDDEN_TOP_LEVEL_FIELD:${topKey}`);
        unregisteredFields.push(topKey);
      }
    }
  }

  const structuralEntities =
    rawObj.structuralEntities && typeof rawObj.structuralEntities === 'object'
      ? (rawObj.structuralEntities as Record<string, unknown>)
      : rawObj;

  const prohibitedSet = new Set<string>(PROHIBITED_EXPORT_KEYWORDS);
  const allowlistMap = HOSPITALITY_STRUCTURAL_ALLOWLIST as Record<string, readonly string[]>;

  function scanValueForForbiddenKeys(val: unknown, path: string): void {
    if (val === null || val === undefined) return;
    if (typeof val === 'string') {
      if (containsRawPii(val)) {
        violations.push(`RAW_PII_VALUE_DETECTED:${path}`);
        const tcknMatches = val.match(/\b[1-9]\d{10}\b/g);
        if (tcknMatches?.some((m) => isValidTckn(m))) {
          prohibitedTokensFound.push('RAW_TCKN_IN_VALUE');
        }
        const vknMatches = val.match(/\b\d{10}\b/g);
        if (!val.startsWith('coh_') && vknMatches?.some((m) => isValidVkn(m))) {
          prohibitedTokensFound.push('RAW_VKN_IN_VALUE');
        }
        const ibanMatches = val.match(
          /\b[A-Z]{2}\d{2}(?:\s*[A-Z0-9]{4}){3,7}(?:\s*[A-Z0-9]{1,4})?\b/gi,
        );
        if (ibanMatches?.some((m) => isValidIban(m.replace(/\s+/g, '')))) {
          prohibitedTokensFound.push('RAW_IBAN_IN_VALUE');
        }
        const panMatches = val.match(/\b(?:\d{4}[ -]?){3}\d{4}\b|\b\d{13,19}\b/g);
        if (panMatches?.some((m) => isValidLuhnPan(m.replace(/[\s-]+/g, '')))) {
          prohibitedTokensFound.push('RAW_CARD_PAN_IN_VALUE');
        }
      }
      return;
    }
    if (Array.isArray(val)) {
      for (let idx = 0; idx < val.length; idx++) {
        scanValueForForbiddenKeys(val[idx], `${path}[${idx}]`);
      }
      return;
    }
    if (typeof val === 'object') {
      for (const [subKey, subVal] of Object.entries(val as Record<string, unknown>)) {
        const subTokens = extractKeyTokens(subKey);
        for (const token of subTokens) {
          if (prohibitedSet.has(token)) {
            violations.push(`Prohibited token "${token}" found in nested key "${path}.${subKey}"`);
            prohibitedTokensFound.push(token);
          }
        }
        scanValueForForbiddenKeys(subVal, `${path}.${subKey}`);
      }
    }
  }

  for (const [sectionName, records] of Object.entries(structuralEntities)) {
    // Also scan sectionName itself for prohibited tokens
    for (const secToken of extractKeyTokens(sectionName)) {
      if (prohibitedSet.has(secToken)) {
        violations.push(`Prohibited token "${secToken}" found in section "${sectionName}"`);
        prohibitedTokensFound.push(secToken);
      }
    }

    if (!allowlistMap[sectionName]) {
      const msg = `Unregistered section: "${sectionName}" is not in HOSPITALITY_STRUCTURAL_ALLOWLIST`;
      violations.push(msg);
      unregisteredFields.push(sectionName);
    }

    const allowedFields = allowlistMap[sectionName]
      ? new Set<string>(allowlistMap[sectionName])
      : null;

    if (!Array.isArray(records)) {
      violations.push(`Section "${sectionName}" must contain an array of records`);
      continue;
    }

    for (let i = 0; i < records.length; i++) {
      const rec = records[i];
      if (!rec || typeof rec !== 'object') {
        violations.push(`Section "${sectionName}" record at index ${i} is not an object`);
        continue;
      }

      for (const key of Object.keys(rec)) {
        // 1. Positive allowlist check
        if (allowedFields && !allowedFields.has(key)) {
          const msg = `Unregistered field "${key}" in section "${sectionName}"`;
          violations.push(msg);
          unregisteredFields.push(`${sectionName}.${key}`);
        }

        // 2. Token-boundary prohibited keyword scan
        const tokens = extractKeyTokens(key);
        for (const token of tokens) {
          if (prohibitedSet.has(token)) {
            const msg = `Prohibited token "${token}" found in key "${key}" (section: "${sectionName}")`;
            violations.push(msg);
            prohibitedTokensFound.push(token);
          }
        }

        // 3. Value-level PII scan
        scanValueForForbiddenKeys(
          (rec as Record<string, unknown>)[key],
          `${sectionName}[${i}].${key}`,
        );
      }
    }
  }

  return {
    valid: violations.length === 0,
    violations,
    unregisteredFields,
    prohibitedTokensFound,
  };
}

/**
 * Zod schema for structural ExportEnvelope conforming to Step 7.
 */
export const ExportEnvelopeHeaderSchema = z.object({
  installationId: z.string().min(1),
  exportId: z.string().min(1),
  schemaVersion: z.string().min(1),
  exportedAt: z.string().datetime(),
});

export const ExportEnvelopeSchema = z.object({
  header: ExportEnvelopeHeaderSchema,
  payload: z.object({
    structuralEntities: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
  }),
});

export type ExportEnvelope = z.infer<typeof ExportEnvelopeSchema>;
