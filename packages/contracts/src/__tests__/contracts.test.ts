import { describe, it, expect } from 'vitest';
import {
  SCREEN_CATALOGUE,
  WORKSPACE_SCREEN_COUNT,
  DRAWER_SCREEN_COUNT,
  TOTAL_SCREEN_COUNT,
  getScreenByCode,
  getScreensByDepartment,
} from '../screen-catalogue.js';
import {
  REPORT_CATALOGUE,
  TOTAL_REPORT_FAMILIES,
  TOTAL_REPORT_VIEWS,
  getReportByCode,
  getReportsByDepartment,
} from '../report-catalogue.js';
import {
  assertValidTransition,
  InvalidStateTransitionError,
  STATE_MACHINE_IDS,
} from '../state-machines.js';
import {
  HOSPITALITY_STRUCTURAL_ALLOWLIST,
  PROHIBITED_EXPORT_KEYWORDS,
  validateStructuralExportPayload,
  extractKeyTokens,
  ExportEnvelopeSchema,
} from '../structural-allowlist.js';

describe('@panoptesh/contracts Canonical Specifications', () => {
  // ===========================================================================
  // 1. SCREEN_CATALOGUE Verification (192 Screens across Depts 01..20)
  // ===========================================================================
  describe('Canonical Screen Catalogue', () => {
    it('contains exactly 192 screens matching WORKSPACE_SCREEN_COUNT (129) and DRAWER_SCREEN_COUNT (63)', () => {
      expect(SCREEN_CATALOGUE.length).toBe(192);
      expect(TOTAL_SCREEN_COUNT).toBe(192);

      const workspaces = SCREEN_CATALOGUE.filter((s) => s.type === 'WORKSPACE');
      const drawers = SCREEN_CATALOGUE.filter((s) => s.type === 'DRAWER');

      expect(workspaces.length).toBe(129);
      expect(WORKSPACE_SCREEN_COUNT).toBe(129);

      expect(drawers.length).toBe(63);
      expect(DRAWER_SCREEN_COUNT).toBe(63);
    });

    it('has zero duplicate screen codes across all 192 entries', () => {
      const codes = SCREEN_CATALOGUE.map((s) => s.code.toUpperCase());
      const uniqueCodes = new Set(codes);
      expect(uniqueCodes.size).toBe(192);
    });

    it('covers all 20 resort departments with exact canonical distribution', () => {
      const expectedDistribution: Record<number, number> = {
        1: 19,
        2: 10,
        3: 6,
        4: 10,
        5: 13,
        6: 8,
        7: 7,
        8: 8,
        9: 9,
        10: 7,
        11: 11,
        12: 4,
        13: 8,
        14: 11,
        15: 14,
        16: 12,
        17: 12,
        18: 9,
        19: 7,
        20: 7,
      };

      for (let dept = 1; dept <= 20; dept++) {
        const screens = getScreensByDepartment(dept);
        expect(screens.length).toBe(expectedDistribution[dept]);
      }
    });

    it('includes key flagship operational workspaces and drawers', () => {
      const requiredCodes = [
        'EXEC-01B',
        'EXEC-06A',
        'PMS-01-CFG',
        'PMS-01',
        'PMS-17',
        'SLS-01',
        'SLS-02',
        'FIN-01',
        'FIN-16',
        'TS-01',
        'TS-14',
        'FNB-01',
        'FNB-14',
        'WMS-01A',
        'WMS-13',
        'SPA-01',
        'SPA-13',
        'GX-01',
        'GX-16',
        'OPS-00',
        'OPS-09',
        'SEC-01',
        'SEC-06',
        'MED-01',
        'HR-01',
        'HR-12',
        'APP-01',
        'APP-08',
        'CMS-01',
        'KSK-01',
        'WEB-01',
        'WEB-03',
        'MKT-01',
        'MKT-04',
      ];

      for (const code of requiredCodes) {
        const screen = getScreenByCode(code);
        expect(screen, `Expected screen ${code} to exist in SCREEN_CATALOGUE`).toBeDefined();
        expect(screen?.code).toBe(code);
      }
    });

    it('supports case-insensitive code lookup and graceful undefined for missing codes', () => {
      expect(getScreenByCode('exec-01b')).toBeDefined();
      expect(getScreenByCode('pms-01')).toBeDefined();
      expect(getScreenByCode('NON_EXISTENT_SCREEN')).toBeUndefined();
    });
  });

  // ===========================================================================
  // 2. REPORT_CATALOGUE Verification (32 Families, 142 Views)
  // ===========================================================================
  describe('Canonical Report Catalogue', () => {
    it('contains exactly 32 report families summing to exactly 142 individual report views', () => {
      expect(REPORT_CATALOGUE.length).toBe(32);
      expect(TOTAL_REPORT_FAMILIES).toBe(32);

      const totalViews = REPORT_CATALOGUE.reduce((acc, r) => acc + r.viewCount, 0);
      expect(totalViews).toBe(142);
      expect(TOTAL_REPORT_VIEWS).toBe(142);

      const totalExplicitViews = REPORT_CATALOGUE.reduce((acc, r) => acc + r.views.length, 0);
      expect(totalExplicitViews).toBe(142);
    });

    it('has zero duplicate report codes and zero duplicate family IDs', () => {
      const codes = new Set(REPORT_CATALOGUE.map((r) => r.code));
      const familyIds = new Set(REPORT_CATALOGUE.map((r) => r.familyId));

      expect(codes.size).toBe(32);
      expect(familyIds.size).toBe(32);
    });

    it('resolves report families by RPT-XX code or by familyId', () => {
      const flashByCode = getReportByCode('RPT-01');
      const flashById = getReportByCode('RPT-EXEC-FLASH');

      expect(flashByCode).toBeDefined();
      expect(flashById).toBeDefined();
      expect(flashByCode?.familyId).toBe('RPT-EXEC-FLASH');
      expect(flashById?.code).toBe('RPT-01');

      const usali = getReportByCode('RPT-FIN-USALI');
      expect(usali).toBeDefined();
      expect(usali?.code).toBe('RPT-28');
      expect(usali?.viewCount).toBe(16);
      expect(usali?.sourceTables).toContain('folio_ledger_entry');
      expect(usali?.sourceTables).toContain('logo_gl_mapping_matrix');
    });

    it('retrieves reports by department number', () => {
      const financeReports = getReportsByDepartment(16);
      expect(financeReports.length).toBe(2); // RPT-28 (USALI) and RPT-29 (AR)
      const fCodes = financeReports.map((r) => r.code);
      expect(fCodes).toContain('RPT-28');
      expect(fCodes).toContain('RPT-29');
    });
  });

  // ===========================================================================
  // 3. 18 Core Hospitality State Machines & Transition Verification
  // ===========================================================================
  describe('18 Core Hospitality State Machines', () => {
    it('defines exactly 18 canonical state machine identifiers', () => {
      expect(STATE_MACHINE_IDS.length).toBe(18);
    });

    // 1. Physical Unit Occupancy × HK Condition
    it('enforces Physical Unit Occupancy check-in guard against uninspected rooms', () => {
      // Valid check-in into INSPECTED room
      expect(() => {
        assertValidTransition('physical_unit_occupancy', 'VACANT', 'OCCUPIED', {
          hkConditionStatus: 'INSPECTED',
        });
      }).not.toThrow();

      // Valid check-in for Queue-Room held until ready
      expect(() => {
        assertValidTransition('physical_unit_occupancy', 'VACANT', 'OCCUPIED', {
          hkConditionStatus: 'DIRTY',
          isQueueRoomHeld: true,
        });
      }).not.toThrow();

      // Hard rejection: check-in to DIRTY room without Queue-Room flag
      expect(() => {
        assertValidTransition('physical_unit_occupancy', 'VACANT', 'OCCUPIED', {
          hkConditionStatus: 'DIRTY',
        });
      }).toThrowError(InvalidStateTransitionError);

      // Hard rejection: check-in to CLEAN room before inspector approval
      expect(() => {
        assertValidTransition('physical_unit_occupancy', 'VACANT', 'OCCUPIED', {
          hkConditionStatus: 'CLEAN',
        });
      }).toThrowError(InvalidStateTransitionError);
    });

    // 2. Reservation Lifecycle
    it('enforces Reservation Lifecycle transitions and rejects terminal reversals', () => {
      expect(() => {
        assertValidTransition('reservation_lifecycle', 'CONFIRMED', 'CHECKED_IN');
      }).not.toThrow();

      expect(() => {
        assertValidTransition('reservation_lifecycle', 'CHECKED_IN', 'CHECKED_OUT');
      }).not.toThrow();

      // Rejection: checking in an already checked-out reservation
      expect(() => {
        assertValidTransition('reservation_lifecycle', 'CHECKED_OUT', 'CHECKED_IN');
      }).toThrowError(InvalidStateTransitionError);
    });

    // 3. N-Window Folio Lifecycle
    it('enforces Folio Lifecycle settlement and Maker-Checker reopening', () => {
      expect(() => {
        assertValidTransition('folio_lifecycle', 'OPEN', 'LOCKED_FOR_SETTLEMENT');
        assertValidTransition('folio_lifecycle', 'LOCKED_FOR_SETTLEMENT', 'SETTLED_CLOSED');
      }).not.toThrow();

      // Hard rejection: reopening settled folio without Maker-Checker 2FA
      expect(() => {
        assertValidTransition('folio_lifecycle', 'SETTLED_CLOSED', 'REOPENED_BY_FINANCE_MAKER_CHECKER');
      }).toThrowError(InvalidStateTransitionError);

      // Valid reopening with Maker-Checker approval
      expect(() => {
        assertValidTransition('folio_lifecycle', 'SETTLED_CLOSED', 'REOPENED_BY_FINANCE_MAKER_CHECKER', {
          makerCheckerApproved: true,
        });
      }).not.toThrow();
    });

    // 4. Zero-Downtime Night Audit 13-Stage Pipeline
    it('enforces strict sequential progression in Night Audit 13-Stage pipeline', () => {
      expect(() => {
        assertValidTransition('night_audit_13_stage', 'PREFLIGHT_CHECK', 'SHIFT_CLOSURE_GATE');
        assertValidTransition('night_audit_13_stage', 'SHIFT_CLOSURE_GATE', 'POS_Z_BATCH_RECON');
        assertValidTransition('night_audit_13_stage', 'MERKLE_ANCHOR_SEAL', 'COMPLETED');
      }).not.toThrow();

      // Hard rejection: skipping steps
      expect(() => {
        assertValidTransition('night_audit_13_stage', 'PREFLIGHT_CHECK', 'BUSINESS_DATE_ROLLOVER');
      }).toThrowError(InvalidStateTransitionError);
    });

    // 5. Deeded Devremülk Contract & TKHK Art. 50 14-Day Cooling-Off
    it('enforces TKHK Art. 50 zero-collection guard and 14-day lock on Devremülk contracts', () => {
      // Hard rejection: collecting payment during 14-day cooling-off
      expect(() => {
        assertValidTransition('devremulk_contract_cooling_off', 'SIGNED_14D_COOLING_OFF_LOCKED', 'ACTIVE_UNLOCKED', {
          attemptedAction: 'COLLECT_PAYMENT',
        });
      }).toThrowError(InvalidStateTransitionError);

      // Hard rejection: issuing Senet during 14-day cooling-off
      expect(() => {
        assertValidTransition('devremulk_contract_cooling_off', 'SIGNED_14D_COOLING_OFF_LOCKED', 'ACTIVE_UNLOCKED', {
          attemptedAction: 'ISSUE_SENET',
        });
      }).toThrowError(InvalidStateTransitionError);

      // Hard rejection: unlocking before 14 days
      expect(() => {
        assertValidTransition('devremulk_contract_cooling_off', 'SIGNED_14D_COOLING_OFF_LOCKED', 'ACTIVE_UNLOCKED', {
          coolingOffElapsedDays: 5,
        });
      }).toThrowError(InvalidStateTransitionError);

      // Valid unlock after 14 days
      expect(() => {
        assertValidTransition('devremulk_contract_cooling_off', 'SIGNED_14D_COOLING_OFF_LOCKED', 'ACTIVE_UNLOCKED', {
          coolingOffElapsedDays: 14,
        });
      }).not.toThrow();

      // Valid Cayma within 14 days
      expect(() => {
        assertValidTransition('devremulk_contract_cooling_off', 'SIGNED_14D_COOLING_OFF_LOCKED', 'CAYMA_EXERCISED_WITHIN_14D');
        assertValidTransition('devremulk_contract_cooling_off', 'CAYMA_EXERCISED_WITHIN_14D', 'RESCINDED_REFUNDED');
      }).not.toThrow();
    });

    // 6. Nama Yazılı Senet Note Lifecycle (TKHK Art. 19 Acceleration Guard)
    it('enforces TKHK Art. 19 acceleration guard (>= 2 overdue notes, >= 10% principal, 30d warning)', () => {
      // Valid acceleration meeting all 3 statutory criteria
      expect(() => {
        assertValidTransition('senet_note_lifecycle', 'ACTIVE_IN_VAULT', 'OVERDUE_DEFAULT', {
          isAcceleration: true,
          consecutiveOverdueNotes: 2,
          overduePrincipalRatioPct: 15,
          writtenWarningDays: 30,
        });
      }).not.toThrow();

      // Hard rejection: only 1 overdue note
      expect(() => {
        assertValidTransition('senet_note_lifecycle', 'ACTIVE_IN_VAULT', 'OVERDUE_DEFAULT', {
          isAcceleration: true,
          consecutiveOverdueNotes: 1,
          overduePrincipalRatioPct: 15,
          writtenWarningDays: 30,
        });
      }).toThrowError(InvalidStateTransitionError);

      // Hard rejection: overdue ratio < 10%
      expect(() => {
        assertValidTransition('senet_note_lifecycle', 'ACTIVE_IN_VAULT', 'OVERDUE_DEFAULT', {
          isAcceleration: true,
          consecutiveOverdueNotes: 2,
          overduePrincipalRatioPct: 8,
          writtenWarningDays: 30,
        });
      }).toThrowError(InvalidStateTransitionError);

      // Hard rejection: warning notice < 30 days
      expect(() => {
        assertValidTransition('senet_note_lifecycle', 'ACTIVE_IN_VAULT', 'OVERDUE_DEFAULT', {
          isAcceleration: true,
          consecutiveOverdueNotes: 2,
          overduePrincipalRatioPct: 15,
          writtenWarningDays: 20,
        });
      }).toThrowError(InvalidStateTransitionError);
    });

    // 7. Kitchen KDS
    it('enforces Course-Paced Kitchen KDS state transitions', () => {
      expect(() => {
        assertValidTransition('kitchen_kds', 'HOLD_COURSE', 'FIRED_TO_STATION');
        assertValidTransition('kitchen_kds', 'FIRED_TO_STATION', 'PREP_IN_PROGRESS');
        assertValidTransition('kitchen_kds', 'PREP_IN_PROGRESS', 'EXPO_READY');
        assertValidTransition('kitchen_kds', 'EXPO_READY', 'TABLE_DELIVERED');
      }).not.toThrow();

      expect(() => {
        assertValidTransition('kitchen_kds', 'HOLD_COURSE', 'TABLE_DELIVERED');
      }).toThrowError(InvalidStateTransitionError);
    });

    // 8. 5D Thermal Spa Turnaround
    it('enforces 5D Thermal Spa & Aile Banyosu turnaround cycle', () => {
      expect(() => {
        assertValidTransition('thermal_spa_turnaround', 'BOOKED_RESERVED', 'GUEST_IN_SESSION');
        assertValidTransition('thermal_spa_turnaround', 'GUEST_IN_SESSION', 'SESSION_COMPLETED_DRAINING');
        assertValidTransition('thermal_spa_turnaround', 'SESSION_COMPLETED_DRAINING', 'DISINFECTION_IN_PROGRESS');
        assertValidTransition('thermal_spa_turnaround', 'DISINFECTION_IN_PROGRESS', 'GEOTHERMAL_REFILLING');
        assertValidTransition('thermal_spa_turnaround', 'GEOTHERMAL_REFILLING', 'INSPECTED_READY');
      }).not.toThrow();

      expect(() => {
        assertValidTransition('thermal_spa_turnaround', 'BOOKED_RESERVED', 'INSPECTED_READY');
      }).toThrowError(InvalidStateTransitionError);
    });

    // 9. Gender-Transition Turnstile
    it('enforces Gender-Transition Turnstile state machine and fire fail-open', () => {
      expect(() => {
        assertValidTransition('gender_turnstile', 'MALE_HOURS_ACTIVE', 'DRAIN_SWEEP_LOCKOUT');
        assertValidTransition('gender_turnstile', 'DRAIN_SWEEP_LOCKOUT', 'STAFF_EMPTY_VERIFIED');
        assertValidTransition('gender_turnstile', 'STAFF_EMPTY_VERIFIED', 'FEMALE_HOURS_ACTIVE');
      }).not.toThrow();

      // Fire alarm fail-open
      expect(() => {
        assertValidTransition('gender_turnstile', 'FEMALE_HOURS_ACTIVE', 'FIRE_ALARM_FAIL_OPEN');
        assertValidTransition('gender_turnstile', 'FIRE_ALARM_FAIL_OPEN', 'DRAIN_SWEEP_LOCKOUT');
      }).not.toThrow();

      // Hard rejection: direct male to female transition without drain sweep
      expect(() => {
        assertValidTransition('gender_turnstile', 'MALE_HOURS_ACTIVE', 'FEMALE_HOURS_ACTIVE');
      }).toThrowError(InvalidStateTransitionError);
    });

    // 10. KBS Outbox
    it('enforces Dual KBS Outbox state machine', () => {
      expect(() => {
        assertValidTransition('kbs_outbox', 'STAGED_ON_CHECKIN', 'TRANSMITTING_PRIMARY');
        assertValidTransition('kbs_outbox', 'TRANSMITTING_PRIMARY', 'RETRY_4G_FALLBACK');
        assertValidTransition('kbs_outbox', 'RETRY_4G_FALLBACK', 'ACK_CONFIRMED');
      }).not.toThrow();
    });

    // 11. Logo Outbox
    it('enforces Logo REST API Outbox with Query-Before-Retry check', () => {
      expect(() => {
        assertValidTransition('logo_outbox', 'STAGED', 'QUERY_BEFORE_RETRY_CHECK');
        assertValidTransition('logo_outbox', 'QUERY_BEFORE_RETRY_CHECK', 'DISPATCHED');
        assertValidTransition('logo_outbox', 'DISPATCHED', 'ACK_LOGICALREF_LINKED');
      }).not.toThrow();

      expect(() => {
        assertValidTransition('logo_outbox', 'STAGED', 'ACK_LOGICALREF_LINKED');
      }).toThrowError(InvalidStateTransitionError);
    });

    // 12. Housekeeping Task Corridor
    it('enforces Housekeeping Task Corridor state transitions', () => {
      expect(() => {
        assertValidTransition('hk_task_corridor', 'QUEUED', 'CLEAN_STARTED');
        assertValidTransition('hk_task_corridor', 'CLEAN_STARTED', 'CLEAN_DONE');
        assertValidTransition('hk_task_corridor', 'CLEAN_DONE', 'INSPECTOR_REQUESTED');
        assertValidTransition('hk_task_corridor', 'INSPECTOR_REQUESTED', 'INSPECTED_PASSED');
      }).not.toThrow();

      expect(() => {
        assertValidTransition('hk_task_corridor', 'INSPECTOR_REQUESTED', 'REJECTED_RECLEAN');
        assertValidTransition('hk_task_corridor', 'REJECTED_RECLEAN', 'CLEAN_STARTED');
      }).not.toThrow();
    });

    // 13. Bell Desk Luggage Custody
    it('enforces Bell Desk Luggage Custody state machine', () => {
      expect(() => {
        assertValidTransition('bell_luggage_custody', 'TAGGED_AT_CURB', 'STORAGE_HELD');
        assertValidTransition('bell_luggage_custody', 'STORAGE_HELD', 'DISPATCHED_BELLBOY');
        assertValidTransition('bell_luggage_custody', 'DISPATCHED_BELLBOY', 'IN_TRANSIT');
        assertValidTransition('bell_luggage_custody', 'IN_TRANSIT', 'DELIVERED_TO_ROOM');
      }).not.toThrow();
    });

    // 14. CMMS Work Order & Lock-Off OOO Interlock
    it('enforces CMMS Work Order lifecycle', () => {
      expect(() => {
        assertValidTransition('cmms_work_order', 'OPEN', 'ASSIGNED');
        assertValidTransition('cmms_work_order', 'ASSIGNED', 'IN_PROGRESS');
        assertValidTransition('cmms_work_order', 'IN_PROGRESS', 'PARTS_HOLD');
        assertValidTransition('cmms_work_order', 'PARTS_HOLD', 'IN_PROGRESS');
        assertValidTransition('cmms_work_order', 'IN_PROGRESS', 'COMPLETED_PENDING_HK_RECLEAN');
        assertValidTransition('cmms_work_order', 'COMPLETED_PENDING_HK_RECLEAN', 'VERIFIED_CLOSED');
      }).not.toThrow();
    });

    // 15. Blind Receiving & 3-Way Match
    it('enforces Blind Receiving & 3-Way Match state machine', () => {
      expect(() => {
        assertValidTransition('blind_receiving_3way_match', 'ASN_EXPECTED', 'BLIND_WEIGHED_AT_DOCK');
        assertValidTransition('blind_receiving_3way_match', 'BLIND_WEIGHED_AT_DOCK', 'QUALITY_HACCP_PASSED');
        assertValidTransition('blind_receiving_3way_match', 'QUALITY_HACCP_PASSED', 'THREE_WAY_MATCHED');
        assertValidTransition('blind_receiving_3way_match', 'THREE_WAY_MATCHED', 'POSTED_TO_WMS_AND_LOGO');
      }).not.toThrow();
    });

    // 16. KDVK Art. 13/l Health Tourism Dossier
    it('enforces KDVK Art. 13/l Health Tourism 8-document requirement for Code 325 exemption', () => {
      expect(() => {
        assertValidTransition('health_tourism_dossier', 'DOSSIER_OPEN', 'COLLECTING_8_MANDATORY_DOCS');
      }).not.toThrow();

      // Hard rejection: attempting Code 325 exemption with only 7 documents
      expect(() => {
        assertValidTransition('health_tourism_dossier', 'COLLECTING_8_MANDATORY_DOCS', 'VERIFIED_EXEMPT_CODE_325', {
          mandatoryDocsCount: 7,
        });
      }).toThrowError(InvalidStateTransitionError);

      // Valid exemption with all 8 mandatory documents
      expect(() => {
        assertValidTransition('health_tourism_dossier', 'COLLECTING_8_MANDATORY_DOCS', 'VERIFIED_EXEMPT_CODE_325', {
          mandatoryDocsCount: 8,
        });
      }).not.toThrow();
    });

    // 17. Step 7 ai_action_proposal
    it('enforces Step 7 AI Action Proposal governance lifecycle', () => {
      expect(() => {
        assertValidTransition('ai_action_proposal', 'PENDING_HUMAN_APPROVAL', 'ROUTED_TO_MAKER_CHECKER');
        assertValidTransition('ai_action_proposal', 'ROUTED_TO_MAKER_CHECKER', 'APPROVED_AND_EXECUTED');
      }).not.toThrow();

      expect(() => {
        assertValidTransition('ai_action_proposal', 'PENDING_HUMAN_APPROVAL', 'REJECTED_BY_USER');
        assertValidTransition('ai_action_proposal', 'PENDING_HUMAN_APPROVAL', 'ABORTED_STALE_PRECONDITION');
        assertValidTransition('ai_action_proposal', 'PENDING_HUMAN_APPROVAL', 'EXPIRED_UNACTED');
      }).not.toThrow();
    });

    // 18. Step 7 structural_export_audit_log
    it('enforces Step 7 Structural Export Audit Log transmission guard', () => {
      // Valid transmission: clean payload and inspected by user
      expect(() => {
        assertValidTransition('structural_export_audit_log', 'STAGED_FOR_INSPECTION', 'APPROVED_TRANSMITTED', {
          hasUnregisteredFields: false,
          prohibitedTokenCount: 0,
          inspectedByUserId: 'usr_compliance_lead',
        });
      }).not.toThrow();

      // Hard rejection: attempted transmission with prohibited tokens
      expect(() => {
        assertValidTransition('structural_export_audit_log', 'STAGED_FOR_INSPECTION', 'APPROVED_TRANSMITTED', {
          hasUnregisteredFields: false,
          prohibitedTokenCount: 1,
          inspectedByUserId: 'usr_compliance_lead',
        });
      }).toThrowError(InvalidStateTransitionError);

      // Hard rejection: attempted transmission without inspector user ID
      expect(() => {
        assertValidTransition('structural_export_audit_log', 'STAGED_FOR_INSPECTION', 'APPROVED_TRANSMITTED', {
          hasUnregisteredFields: false,
          prohibitedTokenCount: 0,
          inspectedByUserId: null,
        });
      }).toThrowError(InvalidStateTransitionError);

      // Valid abort on violations
      expect(() => {
        assertValidTransition('structural_export_audit_log', 'STAGED_FOR_INSPECTION', 'ABORTED');
      }).not.toThrow();
    });
  });

  // ===========================================================================
  // 4. Frontier Structural Allowlist & Token-Boundary Scanner
  // ===========================================================================
  describe('Frontier Structural Allowlist & Token-Boundary Scanner', () => {
    it('contains exactly 10 canonical sections in HOSPITALITY_STRUCTURAL_ALLOWLIST', () => {
      const sections = Object.keys(HOSPITALITY_STRUCTURAL_ALLOWLIST);
      expect(sections.length).toBe(10);
      expect(sections).toContain('PhysicalUnitStructure');
      expect(sections).toContain('TurnoverCycleObservation');
      expect(sections).toContain('KitchenAndBuffetCycle');
      expect(sections).toContain('SpaAndAileBanyosuCycle');
      expect(sections).toContain('ThermalAndUtilityBenchmark');
      expect(sections).toContain('TimeshareAndHoaStructure');
      expect(sections).toContain('EngineeringWorkOrderCycle');
      expect(sections).toContain('LaundryAndLinenCycle');
      expect(sections).toContain('RecreationAndKidsClubCycle');
      expect(sections).toContain('FrontOfficeArrivalDepartureCycle');
    });

    it('contains deededWeekUtilizationRatioPct in TimeshareAndHoaStructure without prohibited tokens', () => {
      const timeshareFields = HOSPITALITY_STRUCTURAL_ALLOWLIST.TimeshareAndHoaStructure;
      expect(timeshareFields).toContain('deededWeekUtilizationRatioPct');

      // Ensure zero allowlisted fields in all 10 sections contain prohibited tokens
      const prohibitedSet = new Set<string>(PROHIBITED_EXPORT_KEYWORDS);
      for (const [section, fields] of Object.entries(HOSPITALITY_STRUCTURAL_ALLOWLIST)) {
        for (const field of fields) {
          const tokens = extractKeyTokens(field);
          for (const token of tokens) {
            expect(
              prohibitedSet.has(token),
              `Allowlisted field "${field}" in "${section}" contains prohibited token "${token}"`,
            ).toBe(false);
          }
        }
      }
    });

    it('accepts legitimate allowlisted payloads and parses ExportEnvelopeSchema', () => {
      const validPayload = {
        structuralEntities: {
          PhysicalUnitStructure: [
            {
              id_structural_hash: 'coh_a1b2c3d4e5f60718293a4b5c6d7e8f901234567890abcdef1234567890abcdef',
              unitCategoryArchetype: 'SUITE_LOCKOFF',
              lockOffDagDepth: 1,
              floorLevelBand: 'MID',
              netAreaM2Band: 'BAND_50_85',
              hasPrivateThermalTub: true,
              hasAccessibleDesign: false,
              standardHkEffortCredits: 2.5,
            },
          ],
          TimeshareAndHoaStructure: [
            {
              id_structural_hash: 'coh_9876543210fedcba9876543210fedcba9876543210fedcba9876543210fedcba',
              seasonBandCode: 'RED_HIGH',
              contractDurationDays: 15,
              coolingOffBandCode: 'DAYS_11_14',
              rescissionOccurredFlag: false,
              aidatDelayDaysBucket: 'ON_TIME',
              deededWeekUtilizationRatioPct: 92.5,
            },
          ],
        },
      };

      const result = validateStructuralExportPayload(validPayload);
      expect(result.valid).toBe(true);
      expect(result.violations.length).toBe(0);

      const envelope = {
        header: {
          installationId: 'narven-flagship-001',
          exportId: 'EXP-STRUCT-20261112-001',
          schemaVersion: '2.0.0',
          exportedAt: new Date().toISOString(),
        },
        payload: validPayload,
      };

      const parsed = ExportEnvelopeSchema.safeParse(envelope);
      expect(parsed.success).toBe(true);
    });

    it('rejects unregistered fields and catches prohibited tokens', () => {
      // 1. Unregistered field test
      const unregisteredPayload = {
        structuralEntities: {
          PhysicalUnitStructure: [
            {
              id_structural_hash: 'coh_test_hash',
              unregisteredCustomField: 123,
            },
          ],
        },
      };
      const res1 = validateStructuralExportPayload(unregisteredPayload);
      expect(res1.valid).toBe(false);
      expect(res1.unregisteredFields).toContain('PhysicalUnitStructure.unregisteredCustomField');

      // 2. Prohibited keyword tests: price, try, tckn, guest, owner, iban, embedding
      const prohibitedKeys = [
        'unitPrice',
        'rate_try',
        'buyerTckn',
        'guest_last_name',
        'ownerId',
        'bankIbanNumber',
        'ticket_embedding_vector',
      ];

      for (const forbiddenKey of prohibitedKeys) {
        const payloadWithForbidden = {
          structuralEntities: {
            PhysicalUnitStructure: [
              {
                id_structural_hash: 'coh_test',
                [forbiddenKey]: 'violating_value',
              },
            ],
          },
        };
        const res = validateStructuralExportPayload(payloadWithForbidden);
        expect(res.valid).toBe(false);
        expect(res.violations.length).toBeGreaterThan(0);
      }

      // 3. Extra top-level wrapper key bypass check
      const topLevelBypassPayload = {
        structuralEntities: {
          PhysicalUnitStructure: [
            {
              id_structural_hash: 'coh_valid',
              unitCategoryArchetype: 'SUITE_LOCKOFF',
            },
          ],
        },
        extraLeak: [{ tckn: '10000000146' }],
      };
      const resTop = validateStructuralExportPayload(topLevelBypassPayload);
      expect(resTop.valid).toBe(false);
      expect(resTop.violations).toContain('FORBIDDEN_TOP_LEVEL_FIELD:extraLeak');

      // 4. Value-level raw PII check inside allowlisted field
      const rawPiiValuePayload = {
        structuralEntities: {
          PhysicalUnitStructure: [
            {
              id_structural_hash: 'TR330006100519786457841326',
              unitCategoryArchetype: '10000000146',
            },
          ],
        },
      };
      const resValPii = validateStructuralExportPayload(rawPiiValuePayload);
      expect(resValPii.valid).toBe(false);
      expect(
        resValPii.violations.some((v) => v.startsWith('RAW_PII_VALUE_DETECTED:')),
      ).toBe(true);
    });
  });
});
