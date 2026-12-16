/**
 * @panoptesh/db — Dynamic Domain Table Repository (Strict Allowlisted PostgreSQL OLTP CRUD)
 *
 * Provides strictly allowlisted, parameterized ($1..$n), tenant-RLS-enforced
 * SELECT / INSERT / DELETE operations across all canonical & extension domain
 * tables in PostgreSQL 17.11 (`public.*`) so every screen across Departments 01-20
 * reads live rows from PostgreSQL and persists real records to PostgreSQL.
 */

import crypto from 'node:crypto';
import type { SqlQueryDriver } from '../pg-pool-driver.js';
import type { DatabaseQueryClient } from '../read-replica.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';

export interface DomainTableFieldSpec {
  readonly column: string;
  readonly label: string;
  readonly type: 'text' | 'number' | 'date' | 'boolean' | 'select';
  readonly required?: boolean;
  readonly defaultValue?: string;
  readonly options?: readonly string[];
  readonly fkLookup?: {
    readonly tableKey: string;
    readonly valueColumn: string;
    readonly labelColumn: string;
  };
}

export interface DomainTableDefinition {
  readonly key: string;
  readonly tableName: string;
  readonly pkColumn: string;
  readonly pkType?: 'uuid' | 'text' | 'date';
  readonly compositePk?: readonly { readonly column: string; readonly type: 'uuid' | 'text' | 'date' }[];
  readonly appendOnly?: boolean;
  readonly readOnly?: boolean;
  readonly hardDeleteForbidden?: boolean;
  readonly workflowOwnedColumns?: readonly {
    readonly column: string;
    readonly onInsert:
      | { readonly kind: 'COPY_FROM'; readonly fromColumn: string }
      | { readonly kind: 'FIELD_DEFAULT' }
      | { readonly kind: 'ZERO' };
    readonly onUpdate: 'IMMUTABLE' | 'MAKER_CHECKER_TRANSITION';
  }[];
  readonly readPermission: string;
  readonly writePermission: string;
  readonly orderByColumn: string;
  readonly fields: readonly DomainTableFieldSpec[];
  readonly fkPreset?: 'NONE' | 'EMPLOYEE' | 'GOP' | 'SECURITY' | 'GATE' | 'INFIRMARY' | 'VOUCHER' | 'RECIPE' | 'CHANNEL' | 'CABIN' | 'WATER' | 'QUALITY' | 'TRANSPORT' | 'RATE_PLAN' | 'UTILITY' | 'POS_PROFIT_CENTER' | 'CASHIER_SHIFT' | 'TS_PERIOD' | 'OPC_TOUR' | 'TS_CONTRACT' | 'HOA_BUDGET' | 'HOA_AIDAT' | 'RETAIL_LEASE' | 'CREDENTIAL_PASS' | 'MAKER_CHECKER' | 'SHIFT_TERMINAL' | 'ADMIN_POLICY' | 'AUDIT_LOG' | 'SHIFT_HANDOVER' | 'GROUP_BLOCK' | 'PAY_BY_LINK' | 'B2B_CONTRACT' | 'B2B_CONTRACT_CHILD' | 'B2B_ALLOTMENT' | 'CORP_RATE' | 'BEO_EVENT' | 'E_DOC_INVOICE' | 'AR_SETTLEMENT' | 'WMS_REQUISITION' | 'WMS_RFQ' | 'WMS_RECEIVING' | 'WMS_THREE_WAY' | 'WMS_LOT' | 'WMS_MOVEMENT' | 'REST_RESERVATION' | 'BUFFET_PAN' | 'STEWARDING_OE' | 'HK_DEMIRBAS' | 'TS_DEED_CONTRACT' | 'OWNER_PROFILE' | 'TS_CONTRACT_OWNER' | 'TS_TAPU_TRANSFER' | 'TS_CONTRACT_STAFF' | 'CONCIERGE_SLA' | 'LOST_FOUND_STAFF' | 'BELL_RESERVATION' | 'KIDS_CUSTODY' | 'PARTICIPANT_PROFILE' | 'SPA_BOOKING' | 'FTR_CLINICAL' | 'SELLER_VKN' | 'FOLIO_LEDGER';
}

export class DomainCrudError extends Error {
  constructor(
    public readonly code: string,
    public readonly statusCode: number,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(`${code}: ${message}`);
    this.name = 'DomainCrudError';
  }
}

export interface DomainCrudMutationContext {
  readonly actorId?: string | undefined;
  readonly actorUserUuid?: string | undefined;
  readonly screenCode?: string | undefined;
  readonly reasonCode?: string | undefined;
  readonly expectedUpdatedAt?: string | undefined;
  readonly expectedVersion?: number | undefined;
}

export const DYNAMIC_DOMAIN_TABLE_REGISTRY: Readonly<Record<string, DomainTableDefinition>> = {
  // === Extension Tables (002_dynamic_alpha_extensions.sql) ===
  cms_iptv_content_item: {
    key: 'cms_iptv_content_item',
    tableName: 'cms_iptv_content_item',
    pkColumn: 'content_id',
    orderByColumn: 'updated_at',
    readPermission: 'IT_CONFIG_READ',
    writePermission: 'IT_CONFIG_WRITE',
    fields: [
      { column: 'channel_code', label: 'Channel', type: 'select', required: true, defaultValue: 'IPTV', options: ['IPTV', 'WEB_PORTAL', 'SUPERAPP', 'KIOSK'] },
      { column: 'title', label: 'Title', type: 'text', required: true },
      { column: 'locale_code', label: 'Locale', type: 'select', defaultValue: 'tr', options: ['tr', 'en', 'de', 'ru', 'ar'] },
      { column: 'content_type', label: 'Type', type: 'select', defaultValue: 'COMPENDIUM', options: ['COMPENDIUM', 'BANNER', 'WELCOME_MSG', 'PROMO'] },
      { column: 'publish_status', label: 'Status', type: 'select', defaultValue: 'PUBLISHED', options: ['PUBLISHED', 'DRAFT', 'ARCHIVED'] },
      { column: 'target_segment', label: 'Segment', type: 'text', defaultValue: 'ALL_GUESTS' },
    ],
  },
  kiosk_terminal_fleet: {
    key: 'kiosk_terminal_fleet',
    tableName: 'kiosk_terminal_fleet',
    pkColumn: 'kiosk_id',
    orderByColumn: 'terminal_code',
    readPermission: 'IT_CONFIG_READ',
    writePermission: 'IT_CONFIG_WRITE',
    fields: [
      { column: 'terminal_code', label: 'Terminal Code', type: 'text', required: true },
      { column: 'location_label', label: 'Location', type: 'text', required: true },
      { column: 'online_status', label: 'Status', type: 'select', defaultValue: 'ONLINE', options: ['ONLINE', 'MAINTENANCE', 'OFFLINE'] },
      { column: 'key_card_stock', label: 'Key Stock', type: 'number', defaultValue: '150' },
      { column: 'passport_scanner_state', label: 'Passport Scanner', type: 'select', defaultValue: 'READY', options: ['READY', 'CALIBRATING', 'FAULT'] },
      { column: 'pos_pinpad_state', label: 'POS PINPad', type: 'select', defaultValue: 'READY', options: ['READY', 'OFFLINE'] },
    ],
  },
  hr_recruitment_candidate: {
    key: 'hr_recruitment_candidate',
    tableName: 'hr_recruitment_candidate',
    pkColumn: 'candidate_id',
    orderByColumn: 'created_at',
    readPermission: 'HR_DOMAIN_READ',
    writePermission: 'HR_DOMAIN_WRITE',
    fields: [
      { column: 'full_name', label: 'Candidate Name', type: 'text', required: true },
      { column: 'position_title', label: 'Position', type: 'text', required: true },
      { column: 'department_code', label: 'Department', type: 'select', defaultValue: 'FO', options: ['FO', 'HK', 'FNB', 'SPA', 'TECH', 'SEC', 'HR', 'FIN'] },
      { column: 'pipeline_stage', label: 'Stage', type: 'select', defaultValue: 'SCREENING', options: ['SCREENING', 'INTERVIEW', 'OFFER', 'HIRED', 'REJECTED'] },
      { column: 'expected_salary_try', label: 'Expected Salary (TRY)', type: 'number', defaultValue: '35000' },
      { column: 'source_channel', label: 'Source', type: 'text', defaultValue: 'DIRECT' },
    ],
  },
  hr_payroll_advance_garnishment: {
    key: 'hr_payroll_advance_garnishment',
    tableName: 'hr_payroll_advance_garnishment',
    pkColumn: 'record_id',
    orderByColumn: 'created_at',
    hardDeleteForbidden: true,
    readPermission: 'HR_DOMAIN_READ',
    writePermission: 'HR_DOMAIN_WRITE',
    fields: [
      { column: 'employee_name', label: 'Employee', type: 'text', required: true },
      { column: 'record_type', label: 'Type', type: 'select', defaultValue: 'SALARY_ADVANCE', options: ['SALARY_ADVANCE', 'COURT_GARNISHMENT', 'BES_DEDUCTION'] },
      { column: 'amount_try', label: 'Amount (TRY)', type: 'number', required: true, defaultValue: '5000' },
      { column: 'installment_count', label: 'Installments', type: 'number', defaultValue: '1' },
      { column: 'deduction_status', label: 'Status', type: 'select', defaultValue: 'ACTIVE', options: ['ACTIVE', 'SETTLED', 'PAUSED'] },
      { column: 'reference_no', label: 'Ref / File No', type: 'text' },
    ],
  },
  hr_exit_clearance_record: {
    key: 'hr_exit_clearance_record',
    tableName: 'hr_exit_clearance_record',
    pkColumn: 'clearance_id',
    orderByColumn: 'created_at',
    readPermission: 'HR_DOMAIN_READ',
    writePermission: 'HR_DOMAIN_WRITE',
    fields: [
      { column: 'employee_name', label: 'Employee', type: 'text', required: true },
      { column: 'department_code', label: 'Department', type: 'select', defaultValue: 'FO', options: ['FO', 'HK', 'FNB', 'SPA', 'TECH', 'SEC', 'HR', 'FIN'] },
      { column: 'exit_date', label: 'Exit Date', type: 'date' },
      { column: 'sgk_exit_code', label: 'SGK Code', type: 'text', defaultValue: '03' },
      { column: 'clearance_status', label: 'Status', type: 'select', defaultValue: 'PENDING', options: ['PENDING', 'CLEARED', 'HOLD'] },
    ],
  },
  crm_loyalty_member_tier: {
    key: 'crm_loyalty_member_tier',
    tableName: 'crm_loyalty_member_tier',
    pkColumn: 'member_id',
    orderByColumn: 'enrolled_at',
    readPermission: 'CRM_DOMAIN_READ',
    writePermission: 'CRM_DOMAIN_WRITE',
    workflowOwnedColumns: [
      { column: 'points_balance', onInsert: { kind: 'ZERO' }, onUpdate: 'IMMUTABLE' },
    ],
    fields: [
      { column: 'member_code', label: 'Member Code', type: 'text', required: true },
      { column: 'guest_name', label: 'Guest Name', type: 'text', required: true },
      { column: 'tier_level', label: 'Tier', type: 'select', defaultValue: 'SILVER', options: ['SILVER', 'GOLD', 'PLATINUM', 'DIAMOND'] },
      { column: 'points_balance', label: 'Points', type: 'number', defaultValue: '1000' },
      { column: 'lifetime_stays', label: 'Stays', type: 'number', defaultValue: '1' },
      { column: 'lifetime_spend_try', label: 'LTV (TRY)', type: 'number', defaultValue: '25000' },
    ],
  },
  crm_cdp_rfm_segment: {
    key: 'crm_cdp_rfm_segment',
    tableName: 'crm_cdp_rfm_segment',
    pkColumn: 'segment_id',
    orderByColumn: 'updated_at',
    readPermission: 'CRM_DOMAIN_READ',
    writePermission: 'CRM_DOMAIN_WRITE',
    fields: [
      { column: 'segment_code', label: 'Segment Code', type: 'text', required: true },
      { column: 'segment_name', label: 'Segment Name', type: 'text', required: true },
      { column: 'rfm_rule', label: 'RFM Rule', type: 'text', required: true, defaultValue: 'R>=4 AND F>=3' },
      { column: 'member_count', label: 'Members', type: 'number', defaultValue: '0' },
      { column: 'avg_ltv_try', label: 'Avg LTV (TRY)', type: 'number', defaultValue: '0' },
      { column: 'iys_opt_in_pct', label: 'IYS Opt-In %', type: 'number', defaultValue: '0' },
    ],
  },
  mkt_promo_code_campaign: {
    key: 'mkt_promo_code_campaign',
    tableName: 'mkt_promo_code_campaign',
    pkColumn: 'promo_id',
    orderByColumn: 'valid_from',
    readPermission: 'CRM_DOMAIN_READ',
    writePermission: 'CRM_DOMAIN_WRITE',
    fields: [
      { column: 'promo_code', label: 'Promo Code', type: 'text', required: true },
      { column: 'campaign_name', label: 'Campaign Name', type: 'text', required: true },
      { column: 'discount_type', label: 'Type', type: 'select', defaultValue: 'PERCENT', options: ['PERCENT', 'FLAT_TRY'] },
      { column: 'discount_value', label: 'Value', type: 'number', required: true, defaultValue: '15' },
      { column: 'usage_limit', label: 'Limit', type: 'number', defaultValue: '500' },
    ],
  },
  spa_health_intake_form: {
    key: 'spa_health_intake_form',
    tableName: 'spa_health_intake_form',
    pkColumn: 'intake_id',
    orderByColumn: 'signed_at',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'CLINIC_DOMAIN_READ',
    writePermission: 'SPA_DOMAIN_WRITE',
    fields: [
      { column: 'guest_name', label: 'Guest Name', type: 'text', required: true },
      { column: 'unit_number', label: 'Unit No', type: 'text' },
      { column: 'contraindication_flags', label: 'Contraindications', type: 'text', defaultValue: 'NONE' },
      { column: 'thermal_clearance_status', label: 'Clearance', type: 'select', defaultValue: 'PENDING_REVIEW', options: ['PENDING_REVIEW', 'CLEARED', 'MEDICAL_HOLD', 'CONTRAINDICATED_HOLD', 'REJECTED'] },
    ],
  },
  spa_equipment_maintenance_log: {
    key: 'spa_equipment_maintenance_log',
    tableName: 'spa_equipment_maintenance_log',
    pkColumn: 'equipment_log_id',
    orderByColumn: 'updated_at',
    readPermission: 'ENG_DOMAIN_READ',
    writePermission: 'ENG_DOMAIN_WRITE',
    fields: [
      { column: 'equipment_code', label: 'Equipment Code', type: 'text', required: true },
      { column: 'equipment_name', label: 'Equipment Name', type: 'text', required: true },
      { column: 'zone_name', label: 'Zone', type: 'text', defaultValue: 'THERMAL_MAIN' },
      { column: 'operational_status', label: 'Status', type: 'select', defaultValue: 'OPERATIONAL', options: ['OPERATIONAL', 'MAINTENANCE', 'OUT_OF_SERVICE'] },
      { column: 'next_service_date', label: 'Next Service', type: 'date' },
    ],
  },
  web_booking_engine_config: {
    key: 'web_booking_engine_config',
    tableName: 'web_booking_engine_config',
    pkColumn: 'config_id',
    orderByColumn: 'updated_at',
    readPermission: 'IT_CONFIG_READ',
    writePermission: 'IT_CONFIG_WRITE',
    fields: [
      { column: 'channel_name', label: 'Channel Name', type: 'text', required: true },
      { column: 'currency_code', label: 'Currency', type: 'select', defaultValue: 'TRY', options: ['TRY', 'EUR', 'USD', 'GBP'] },
      { column: 'min_stay_nights', label: 'Min Nights', type: 'number', defaultValue: '1' },
      { column: 'conversion_rate_pct', label: 'Conv. %', type: 'number', defaultValue: '0' },
    ],
  },

  // === Canonical Existing PostgreSQL Tables ===
  hr_employee_operational_card: {
    key: 'hr_employee_operational_card',
    tableName: 'hr_employee_operational_card',
    pkColumn: 'employee_id',
    orderByColumn: 'full_name',
    fkPreset: 'EMPLOYEE',
    readPermission: 'HR_DOMAIN_READ',
    writePermission: 'HR_DOMAIN_WRITE',
    fields: [
      { column: 'full_name', label: 'Full Name', type: 'text', required: true },
      { column: 'tckn_no', label: 'TCKN (11 digits)', type: 'text', required: true },
      { column: 'department_no', label: 'Dept No', type: 'number', defaultValue: '1' },
      { column: 'role_code', label: 'Role Code', type: 'text', defaultValue: 'STAFF' },
      { column: 'worker_type', label: 'Worker Type', type: 'select', defaultValue: 'FULL_TIME', options: ['FULL_TIME', 'SEASONAL', 'INTERN', 'CONTRACTOR'] },
      { column: 'employment_status', label: 'Status', type: 'select', defaultValue: 'ACTIVE', options: ['ACTIVE', 'ON_LEAVE', 'TERMINATED'] },
    ],
  },
  hr_lojman_bed_assignment: {
    key: 'hr_lojman_bed_assignment',
    tableName: 'hr_lojman_bed_assignment',
    pkColumn: 'lojman_bed_id',
    orderByColumn: 'building_room_code',
    readPermission: 'HR_DOMAIN_READ',
    writePermission: 'HR_DOMAIN_WRITE',
    fields: [
      { column: 'building_room_code', label: 'Dorm Room', type: 'text', required: true },
      { column: 'bed_no', label: 'Bed No', type: 'number', required: true, defaultValue: '1' },
      { column: 'dominant_shift_band', label: 'Shift Band', type: 'select', defaultValue: 'DAY', options: ['DAY', 'EVENING', 'NIGHT'] },
    ],
  },
  hr_isg_safety_certificate: {
    key: 'hr_isg_safety_certificate',
    tableName: 'hr_isg_safety_certificate',
    pkColumn: 'cert_id',
    orderByColumn: 'expires_on_date',
    fkPreset: 'EMPLOYEE',
    hardDeleteForbidden: true,
    readPermission: 'HR_DOMAIN_READ',
    writePermission: 'HR_DOMAIN_WRITE',
    fields: [
      { column: 'cert_type', label: 'Certificate Type', type: 'select', required: true, defaultValue: 'ISG_BASIC', options: ['ISG_BASIC', 'HYGIENE_PORTOR', 'FIRST_AID', 'FIRE_SAFETY', 'LIFEGUARD'] },
      { column: 'expires_on_date', label: 'Expires On', type: 'date', required: true },
    ],
  },
  hr_leave_accrual_and_request: {
    key: 'hr_leave_accrual_and_request',
    tableName: 'hr_leave_accrual_and_request',
    pkColumn: 'leave_request_id',
    orderByColumn: 'leave_start_date',
    fkPreset: 'EMPLOYEE',
    readPermission: 'HR_DOMAIN_READ',
    writePermission: 'HR_DOMAIN_WRITE',
    workflowOwnedColumns: [
      { column: 'approval_status', onInsert: { kind: 'FIELD_DEFAULT' }, onUpdate: 'MAKER_CHECKER_TRANSITION' },
    ],
    fields: [
      { column: 'leave_type', label: 'Leave Type', type: 'select', required: true, defaultValue: 'ANNUAL', options: ['ANNUAL', 'SICK_RAPOR', 'UNPAID', 'MATERNITY'] },
      { column: 'leave_start_date', label: 'Start Date', type: 'date', required: true },
      { column: 'leave_end_date', label: 'End Date', type: 'date', required: true },
      { column: 'days_or_hours_deducted', label: 'Days', type: 'number', defaultValue: '1' },
      { column: 'approval_status', label: 'Status', type: 'select', defaultValue: 'PENDING', options: ['PENDING', 'APPROVED', 'REJECTED'] },
    ],
  },
  hr_shift_roster_assignment: {
    key: 'hr_shift_roster_assignment',
    tableName: 'hr_shift_roster_assignment',
    pkColumn: 'shift_id',
    orderByColumn: 'shift_date',
    fkPreset: 'EMPLOYEE',
    readPermission: 'HR_DOMAIN_READ',
    writePermission: 'HR_DOMAIN_WRITE',
    fields: [
      { column: 'shift_date', label: 'Shift Date', type: 'date', required: true },
      { column: 'net_working_hours', label: 'Net Hours', type: 'number', defaultValue: '8' },
      { column: 'shuttle_route_code', label: 'Shuttle Route', type: 'text', defaultValue: 'ROUTE-A' },
    ],
  },
  hr_variable_earning_export_line: {
    key: 'hr_variable_earning_export_line',
    tableName: 'hr_variable_earning_export_line',
    pkColumn: 'earning_line_id',
    orderByColumn: 'payroll_month',
    fkPreset: 'EMPLOYEE',
    hardDeleteForbidden: true,
    readPermission: 'HR_DOMAIN_READ',
    writePermission: 'HR_DOMAIN_WRITE',
    fields: [
      { column: 'payroll_month', label: 'Month (YYYY-MM)', type: 'text', required: true },
      { column: 'earning_source', label: 'Source', type: 'select', defaultValue: 'TRONC_POOL', options: ['TRONC_POOL', 'SPA_COMMISSION', 'TIMESHARE_BONUS', 'OVERTIME'] },
      { column: 'logo_bordro_earning_code', label: 'Bordro Code', type: 'text', defaultValue: 'PRIM-01' },
      { column: 'amount_try', label: 'Amount (TRY)', type: 'number', required: true, defaultValue: '2500' },
      { column: 'tax_calculation_basis', label: 'Tax Basis', type: 'select', defaultValue: 'GROSS', options: ['GROSS', 'NET'] },
    ],
  },
  medical_insurance_gop_guarantee: {
    key: 'medical_insurance_gop_guarantee',
    tableName: 'medical_insurance_gop_guarantee',
    pkColumn: 'gop_id',
    orderByColumn: 'gop_reference_no',
    fkPreset: 'GOP',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'CLINIC_DOMAIN_READ',
    writePermission: 'SPA_DOMAIN_WRITE',
    fields: [
      { column: 'gop_reference_no', label: 'GOP Ref No', type: 'text', required: true },
      { column: 'approved_limit_eur', label: 'Approved Limit (EUR)', type: 'number', required: true, defaultValue: '5000' },
      { column: 'patient_copay_eur', label: 'Copay (EUR)', type: 'number', defaultValue: '0' },
    ],
  },
  security_incident_and_patrol_log: {
    key: 'security_incident_and_patrol_log',
    tableName: 'security_incident_and_patrol_log',
    pkColumn: 'sec_record_id',
    orderByColumn: 'occurred_at',
    fkPreset: 'SECURITY',
    readPermission: 'SEC_DOMAIN_READ',
    writePermission: 'SEC_DOMAIN_WRITE',
    fields: [
      { column: 'record_type', label: 'Record Type', type: 'select', required: true, defaultValue: 'PATROL_CHECK', options: ['PATROL_CHECK', 'INCIDENT_TUTANAK', 'LOCK_AUDIT', 'ALARM_RESPONSE'] },
      { column: 'campus_zone_code', label: 'Campus Zone', type: 'text', required: true, defaultValue: 'MAIN_GATE' },
      { column: 'cctv_camera_bookmark', label: 'CCTV / Notes', type: 'text' },
    ],
  },
  main_gate_access_log: {
    key: 'main_gate_access_log',
    tableName: 'main_gate_access_log',
    pkColumn: 'gate_entry_id',
    orderByColumn: 'entered_at',
    fkPreset: 'GATE',
    hardDeleteForbidden: true,
    readPermission: 'SEC_DOMAIN_READ',
    writePermission: 'SEC_DOMAIN_WRITE',
    fields: [
      { column: 'lane_category', label: 'Lane', type: 'select', required: true, defaultValue: 'GUEST_VEHICLE', options: ['GUEST_VEHICLE', 'CONTRACTOR', 'SUPPLIER_DELIVERY', 'VIP_SHUTTLE'] },
      { column: 'vehicle_plate', label: 'Vehicle Plate', type: 'text', required: true },
    ],
  },
  infirmary_and_muster_log: {
    key: 'infirmary_and_muster_log',
    tableName: 'infirmary_and_muster_log',
    pkColumn: 'med_muster_id',
    orderByColumn: 'recorded_at',
    fkPreset: 'INFIRMARY',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'CLINIC_DOMAIN_READ',
    writePermission: 'SPA_DOMAIN_WRITE',
    fields: [
      { column: 'record_category', label: 'Category', type: 'select', required: true, defaultValue: 'GUEST_FIRST_AID', options: ['GUEST_FIRST_AID', 'STAFF_INJURY', 'NARCOTICS_AUDIT', 'EMERGENCY_MUSTER'] },
    ],
  },
  spa_cabin_resource: {
    key: 'spa_cabin_resource',
    tableName: 'spa_cabin_resource',
    pkColumn: 'cabin_id',
    orderByColumn: 'cabin_code',
    fkPreset: 'CABIN',
    readPermission: 'SPA_SLOT_READ',
    writePermission: 'SPA_DOMAIN_WRITE',
    fields: [
      { column: 'cabin_code', label: 'Cabin Code', type: 'text', required: true },
      { column: 'aile_banyosu_state', label: 'State', type: 'select', defaultValue: 'READY', options: ['READY', 'OCCUPIED', 'DRAINING', 'SANITIZING', 'REFILLING', 'OOO'] },
    ],
  },
  pool_thermal_water_quality_log: {
    key: 'pool_thermal_water_quality_log',
    tableName: 'pool_thermal_water_quality_log',
    pkColumn: 'water_log_id',
    orderByColumn: 'tested_at',
    fkPreset: 'WATER',
    hardDeleteForbidden: true,
    readPermission: 'SPA_SLOT_READ',
    writePermission: 'SPA_DOMAIN_WRITE',
    fields: [
      { column: 'basin_code', label: 'Basin Code', type: 'text', required: true },
      { column: 'basin_regime_type', label: 'Regime', type: 'select', defaultValue: 'THERMAL_NATURAL', options: ['THERMAL_NATURAL', 'CHLORINATED_POOL', 'KIDS_SPLASH'] },
      { column: 'water_temp_celsius', label: 'Temp (C)', type: 'number', required: true, defaultValue: '39.5' },
      { column: 'ph_value', label: 'pH', type: 'number', required: true, defaultValue: '7.2' },
      { column: 'free_chlorine_ppm', label: 'Free Cl (ppm)', type: 'number', defaultValue: '0.8' },
    ],
  },
  culinary_recipe_bom_header: {
    key: 'culinary_recipe_bom_header',
    tableName: 'culinary_recipe_bom_header',
    pkColumn: 'recipe_id',
    orderByColumn: 'recipe_code',
    fkPreset: 'RECIPE',
    readPermission: 'FNB_DOMAIN_READ',
    writePermission: 'FNB_DOMAIN_WRITE',
    fields: [
      { column: 'recipe_code', label: 'Recipe Code', type: 'text', required: true },
      { column: 'recipe_name_tr', label: 'Recipe Name', type: 'text', required: true },
      { column: 'portion_yield_count', label: 'Portions', type: 'number', defaultValue: '10' },
      { column: 'calculated_portion_cost', label: 'Portion Cost (TRY)', type: 'number', defaultValue: '85.00' },
    ],
  },
  channel_manager_connection: {
    key: 'channel_manager_connection',
    tableName: 'channel_manager_connection',
    pkColumn: 'channel_id',
    orderByColumn: 'channel_code',
    fkPreset: 'CHANNEL',
    readPermission: 'IT_CONFIG_READ',
    writePermission: 'IT_CONFIG_WRITE',
    fields: [
      { column: 'channel_code', label: 'Channel Code', type: 'text', required: true },
      { column: 'channel_name', label: 'Channel Name', type: 'text', required: true },
      { column: 'external_hotel_id', label: 'External Hotel ID', type: 'text' },
      { column: 'sync_protocol', label: 'Protocol', type: 'select', defaultValue: 'OTA_XML_2015B', options: ['OTA_XML_2015B', 'REST_JSON', 'HTNG_SOAP'] },
      { column: 'endpoint_url', label: 'Endpoint URL', type: 'text', required: true, defaultValue: 'https://ota.panoptes.local/sync' },
      { column: 'commission_default_pct', label: 'Commission %', type: 'number', defaultValue: '15.00' },
    ],
  },
  system_integration_credential: {
    key: 'system_integration_credential',
    tableName: 'system_integration_credential',
    pkColumn: 'credential_id',
    orderByColumn: 'integration_code',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'IT_CONFIG_READ',
    writePermission: 'IT_CONFIG_WRITE',
    fields: [
      { column: 'integration_code', label: 'Integration', type: 'select', required: true, defaultValue: 'KBS_JANDARMA', options: ['KBS_JANDARMA', 'GIB_EFATURA', 'VPOS_GARANTI', 'VPOS_IYZICO', 'OTA_BOOKING', 'OTA_EXPEDIA', 'SMS_NETGSM', 'SMTP_MAIL'] },
      { column: 'provider_name', label: 'Provider Name', type: 'text', required: true },
      { column: 'environment_mode', label: 'Mode', type: 'select', defaultValue: 'SANDBOX', options: ['SANDBOX', 'PRODUCTION'] },
      { column: 'endpoint_url', label: 'Endpoint URL', type: 'text' },
      { column: 'account_or_merchant_id', label: 'Account / Merchant ID', type: 'text' },
      { column: 'connection_status', label: 'Status', type: 'select', defaultValue: 'UNCONFIGURED', options: ['UNCONFIGURED', 'CONFIGURED', 'VERIFIED', 'ERROR'] },
    ],
  },
  guest_message_template: {
    key: 'guest_message_template',
    tableName: 'guest_message_template',
    pkColumn: 'template_id',
    orderByColumn: 'template_code',
    readPermission: 'CRM_DOMAIN_READ',
    writePermission: 'CRM_DOMAIN_WRITE',
    fields: [
      { column: 'template_code', label: 'Template Code', type: 'select', required: true, defaultValue: 'RESERVATION_CONFIRM', options: ['RESERVATION_CONFIRM', 'PRE_ARRIVAL', 'CHECKIN_WELCOME', 'CANCELLATION_NOTICE', 'FOLIO_RECEIPT', 'POST_STAY_SURVEY'] },
      { column: 'locale_code', label: 'Locale', type: 'select', defaultValue: 'tr', options: ['tr', 'en', 'de', 'ru', 'ar'] },
      { column: 'channel_type', label: 'Channel', type: 'select', defaultValue: 'EMAIL', options: ['EMAIL', 'SMS', 'WHATSAPP'] },
      { column: 'subject_line', label: 'Subject', type: 'text', required: true },
      { column: 'body_template', label: 'Message Body', type: 'text', required: true },
    ],
  },
  fx_daily_exchange_rate: {
    key: 'fx_daily_exchange_rate',
    tableName: 'fx_daily_exchange_rate',
    pkColumn: 'fx_rate_id',
    orderByColumn: 'rate_date',
    hardDeleteForbidden: true,
    readPermission: 'FIN_AUDIT_VERIFY',
    writePermission: 'FIN_DOMAIN_WRITE',
    fields: [
      { column: 'rate_date', label: 'Date', type: 'date', required: true },
      { column: 'currency_code', label: 'Currency', type: 'select', required: true, defaultValue: 'EUR', options: ['EUR', 'USD', 'GBP', 'CHF', 'SAR'] },
      { column: 'buy_rate_try', label: 'Buy (TRY)', type: 'number', required: true },
      { column: 'sell_rate_try', label: 'Sell (TRY)', type: 'number', required: true },
      { column: 'source_code', label: 'Source', type: 'select', required: true, options: ['TCMB', 'HOTEL_DESK', 'ECB'] },
    ],
  },
  rms_board_basis_supplement: {
    key: 'rms_board_basis_supplement',
    tableName: 'rms_board_basis_supplement',
    pkColumn: 'supplement_id',
    orderByColumn: 'board_basis_code',
    readPermission: 'RMS_DOMAIN_READ',
    writePermission: 'RMS_DOMAIN_WRITE',
    fields: [
      { column: 'board_basis_code', label: 'Board Code', type: 'select', required: true, defaultValue: 'HB', options: ['RO', 'BB', 'HB', 'FB', 'AI', 'UAI'] },
      { column: 'board_basis_name', label: 'Board Name', type: 'text', required: true },
      { column: 'adult_supplement_try', label: 'Adult/Night (TRY)', type: 'number', required: true, defaultValue: '850' },
      { column: 'child_supplement_try', label: 'Child/Night (TRY)', type: 'number', required: true, defaultValue: '425' },
    ],
  },
  statutory_tax_rate_schedule: {
    key: 'statutory_tax_rate_schedule',
    tableName: 'statutory_tax_rate_schedule',
    pkColumn: 'tax_schedule_id',
    orderByColumn: 'effective_from',
    hardDeleteForbidden: true,
    readPermission: 'FIN_AUDIT_VERIFY',
    writePermission: 'FIN_DOMAIN_WRITE',
    fields: [
      { column: 'tax_type_code', label: 'Tax Type', type: 'select', required: true, defaultValue: 'KDV_ACCOM', options: ['KDV_ACCOM', 'KONAKLAMA_VERGISI', 'KDV_FNB', 'KDV_SPA'] },
      { column: 'rate_percent', label: 'Rate (%)', type: 'number', required: true, defaultValue: '10' },
      { column: 'effective_from', label: 'Effective From', type: 'date', required: true },
      { column: 'presidential_decree_ref', label: 'Decree / Legal Ref', type: 'text' },
    ],
  },
  ota_sync_audit_log: {
    key: 'ota_sync_audit_log',
    tableName: 'ota_sync_audit_log',
    pkColumn: 'sync_log_id',
    orderByColumn: 'occurred_at',
    hardDeleteForbidden: true,
    readPermission: 'RMS_DOMAIN_READ',
    writePermission: 'RMS_DOMAIN_WRITE',
    fields: [
      { column: 'channel_code', label: 'Channel', type: 'text', required: true },
      { column: 'sync_direction', label: 'Direction', type: 'select', defaultValue: 'OUTBOUND', options: ['OUTBOUND', 'INBOUND'] },
      { column: 'operation_type', label: 'Operation', type: 'text', required: true },
      { column: 'sync_status', label: 'Status', type: 'select', defaultValue: 'SUCCESS', options: ['SUCCESS', 'FAILED', 'QUEUED'] },
      { column: 'reference_code', label: 'Ref', type: 'text' },
    ],
  },
  payment_card_preauth: {
    key: 'payment_card_preauth',
    tableName: 'payment_card_preauth',
    pkColumn: 'preauth_id',
    orderByColumn: 'created_at',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'FIN_AUDIT_VERIFY',
    writePermission: 'FIN_DOMAIN_WRITE',
    fields: [
      { column: 'card_brand', label: 'Brand', type: 'select', defaultValue: 'VISA', options: ['VISA', 'MASTERCARD', 'TROY', 'AMEX'] },
      { column: 'auth_code', label: 'Auth Code', type: 'text' },
      { column: 'amount_try', label: 'Amount (TRY)', type: 'number', required: true, defaultValue: '5000' },
      { column: 'preauth_status', label: 'Status', type: 'select', defaultValue: 'AUTHORIZED', options: ['AUTHORIZED', 'CAPTURED', 'RELEASED', 'EXPIRED'] },
    ],
  },
  cancellation_deposit_policy: {
    key: 'cancellation_deposit_policy',
    tableName: 'cancellation_deposit_policy',
    pkColumn: 'policy_id',
    orderByColumn: 'policy_code',
    readPermission: 'RMS_DOMAIN_READ',
    writePermission: 'RMS_CANCELLATION_POLICY_UPSERT',
    fields: [
      { column: 'policy_code', label: 'Policy Code', type: 'text', required: true, defaultValue: 'FLEX_72H' },
      { column: 'deposit_pct_at_booking', label: 'Deposit %', type: 'number', required: true, defaultValue: '30' },
      { column: 'balance_due_days_before', label: 'Balance Due (Days)', type: 'number', required: true, defaultValue: '7' },
      { column: 'free_cancel_days_before', label: 'Free Cancel (Days)', type: 'number', required: true, defaultValue: '3' },
      { column: 'late_cancel_penalty_type', label: 'Penalty Type', type: 'select', required: true, defaultValue: 'FIRST_NIGHT', options: ['FIRST_NIGHT', 'PERCENT_TOTAL', 'FIXED_TRY'] },
      { column: 'late_cancel_penalty_val', label: 'Penalty Value', type: 'number', required: true, defaultValue: '1' },
    ],
  },
  guest_document_attachment: {
    key: 'guest_document_attachment',
    tableName: 'guest_document_attachment',
    pkColumn: 'attachment_id',
    orderByColumn: 'uploaded_at',
    hardDeleteForbidden: true,
    readPermission: 'FO_RESERVATION_READ',
    writePermission: 'CRM_DOMAIN_WRITE',
    fields: [
      { column: 'document_type', label: 'Doc Type', type: 'select', required: true, defaultValue: 'PASSPORT_SCAN', options: ['PASSPORT_SCAN', 'TCKN_ID_SCAN', 'SIGNED_REG_CARD', 'VISA_COPY', 'MEDICAL_CLEARANCE'] },
      { column: 'file_name', label: 'File Name', type: 'text', required: true },
      { column: 'mime_type', label: 'MIME', type: 'select', defaultValue: 'application/pdf', options: ['application/pdf', 'image/jpeg', 'image/png'] },
      { column: 'storage_uri', label: 'Storage URI / Key', type: 'text', required: true },
    ],
  },
  rms_child_age_bracket: {
    key: 'rms_child_age_bracket',
    tableName: 'rms_child_age_bracket',
    pkColumn: 'bracket_id',
    orderByColumn: 'min_months',
    readPermission: 'RMS_DOMAIN_READ',
    writePermission: 'RMS_DOMAIN_WRITE',
    fields: [
      { column: 'bracket_code', label: 'Bracket Code', type: 'select', required: true, defaultValue: 'INFANT', options: ['INFANT', 'TODDLER', 'JUNIOR', 'TEEN_ADULT'] },
      { column: 'min_months', label: 'Min Months', type: 'number', required: true, defaultValue: '0' },
      { column: 'max_months', label: 'Max Months', type: 'number', required: true, defaultValue: '23' },
      { column: 'discount_percent', label: 'Discount %', type: 'number', required: true, defaultValue: '100' },
      { column: 'first_child_free', label: '1st Child Free', type: 'boolean', defaultValue: 'false' },
    ],
  },
  spa_bath_slot_schedule: {
    key: 'spa_bath_slot_schedule',
    tableName: 'spa_bath_slot_schedule',
    pkColumn: 'slot_id',
    orderByColumn: 'slot_code',
    readPermission: 'SPA_SLOT_READ',
    writePermission: 'SPA_DOMAIN_WRITE',
    fields: [
      { column: 'slot_code', label: 'Slot Code', type: 'text', required: true },
      { column: 'bath_name', label: 'Bath / Suite Name', type: 'text', required: true },
      { column: 'time_window_label', label: 'Time Window', type: 'text', required: true, defaultValue: '10:00 - 11:30' },
      { column: 'duration_minutes', label: 'Minutes', type: 'number', defaultValue: '90' },
      { column: 'price_try', label: 'Price (TRY)', type: 'number', required: true, defaultValue: '1200' },
      { column: 'thermal_temp_c', label: 'Temp (°C)', type: 'number', defaultValue: '40.0' },
    ],
  },
  pos_dining_table: {
    key: 'pos_dining_table',
    tableName: 'pos_dining_table',
    pkColumn: 'table_id',
    orderByColumn: 'table_number',
    fkPreset: 'POS_PROFIT_CENTER',
    readPermission: 'FNB_DOMAIN_READ',
    writePermission: 'FNB_DOMAIN_WRITE',
    fields: [
      { column: 'table_number', label: 'Table No', type: 'text', required: true },
      { column: 'max_seats', label: 'Seats', type: 'number', required: true, defaultValue: '4' },
      { column: 'table_state', label: 'State', type: 'select', defaultValue: 'VACANT', options: ['VACANT', 'OCCUPIED', 'RESERVED', 'DIRTY'] },
    ],
  },
  pos_menu_plu_item: {
    key: 'pos_menu_plu_item',
    tableName: 'pos_menu_plu_item',
    pkColumn: 'plu_id',
    orderByColumn: 'plu_code',
    fkPreset: 'POS_PROFIT_CENTER',
    readPermission: 'FNB_DOMAIN_READ',
    writePermission: 'FNB_DOMAIN_WRITE',
    fields: [
      { column: 'plu_code', label: 'PLU Code', type: 'text', required: true },
      { column: 'item_name_tr', label: 'Menu Item Name', type: 'text', required: true },
      { column: 'kds_station_code', label: 'KDS Station', type: 'select', defaultValue: 'HOT_LINE', options: ['HOT_LINE', 'COLD_BAR', 'GRILL', 'PASTRY', 'BAR_DRINKS'] },
      { column: 'target_prep_minutes', label: 'Prep Min', type: 'number', defaultValue: '15' },
      { column: 'sale_price_try', label: 'Price (TRY)', type: 'number', required: true, defaultValue: '250' },
      { column: 'tax_type_code', label: 'Tax Code', type: 'select', defaultValue: 'KDV_10', options: ['KDV_10', 'KDV_20', 'KDV_1'] },
      { column: 'is_minibar_sku', label: 'Minibar SKU', type: 'boolean', defaultValue: 'false' },
    ],
  },
  hoa_assembly_agenda_item: {
    key: 'hoa_assembly_agenda_item',
    tableName: 'hoa_assembly_agenda_item',
    pkColumn: 'agenda_item_id',
    orderByColumn: 'agenda_code',
    readPermission: 'TS_INVENTORY_READ',
    writePermission: 'TS_DOMAIN_WRITE',
    fields: [
      { column: 'agenda_code', label: 'Agenda Code', type: 'text', required: true },
      { column: 'fiscal_year', label: 'Fiscal Year', type: 'number', required: true, defaultValue: '2026' },
      { column: 'resolution_title', label: 'Resolution Title', type: 'text', required: true },
      { column: 'quorum_requirement', label: 'Quorum Rule', type: 'text', defaultValue: 'KMK Art. 31 Double Majority' },
      { column: 'resolution_status', label: 'Status', type: 'select', defaultValue: 'OPEN_FOR_VOTE', options: ['OPEN_FOR_VOTE', 'RATIFIED', 'REJECTED', 'DEFERRED'] },
    ],
  },
  finance_department_budget_target: {
    key: 'finance_department_budget_target',
    tableName: 'finance_department_budget_target',
    pkColumn: 'budget_target_id',
    orderByColumn: 'department_code',
    hardDeleteForbidden: true,
    readPermission: 'FIN_AUDIT_VERIFY',
    writePermission: 'FIN_DOMAIN_WRITE',
    fields: [
      { column: 'department_code', label: 'Dept Code', type: 'text', required: true },
      { column: 'department_name', label: 'Department Name', type: 'text', required: true },
      { column: 'budget_daily_try', label: 'Daily Budget (TRY)', type: 'number', required: true, defaultValue: '0' },
      { column: 'prior_year_try', label: 'Prior Year (TRY)', type: 'number', defaultValue: '0' },
    ],
  },
  cmms_statutory_inspection_certificate: {
    key: 'cmms_statutory_inspection_certificate',
    tableName: 'cmms_statutory_inspection_certificate',
    pkColumn: 'certificate_id',
    orderByColumn: 'valid_until_date',
    hardDeleteForbidden: true,
    readPermission: 'ENG_DOMAIN_READ',
    writePermission: 'ENG_DOMAIN_WRITE',
    fields: [
      { column: 'asset_code', label: 'Asset Code', type: 'text', required: true },
      { column: 'asset_name', label: 'Equipment / Asset', type: 'text', required: true },
      { column: 'inspection_body', label: 'Inspection Body', type: 'text', defaultValue: 'MMO / Accredited Body' },
      { column: 'certificate_no', label: 'Certificate No', type: 'text', required: true },
      { column: 'label_status', label: 'Label Status', type: 'select', defaultValue: 'GREEN_LABEL_VALID', options: ['GREEN_LABEL_VALID', 'BLUE_MINOR_FIX', 'YELLOW_RETEST', 'RED_LOCKED'] },
      { column: 'valid_until_date', label: 'Valid Until', type: 'date', required: true },
    ],
  },
  cmms_contractor_hakedis_claim: {
    key: 'cmms_contractor_hakedis_claim',
    tableName: 'cmms_contractor_hakedis_claim',
    pkColumn: 'hakedis_id',
    orderByColumn: 'submitted_date',
    readPermission: 'ENG_DOMAIN_READ',
    writePermission: 'ENG_DOMAIN_WRITE',
    fields: [
      { column: 'claim_code', label: 'Claim Code', type: 'text', required: true },
      { column: 'contractor_name', label: 'Contractor', type: 'text', required: true },
      { column: 'work_scope', label: 'Work Scope', type: 'text', required: true },
      { column: 'claimed_amount_try', label: 'Claimed (TRY)', type: 'number', required: true, defaultValue: '0' },
      { column: 'claim_status', label: 'Status', type: 'select', defaultValue: 'PENDING_APPROVAL', options: ['PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'PAID'] },
    ],
  },
  master_reason_code: {
    key: 'master_reason_code',
    tableName: 'master_reason_code',
    pkColumn: 'reason_code',
    pkType: 'text',
    orderByColumn: 'reason_code',
    readPermission: 'IT_CONFIG_READ',
    writePermission: 'IT_CONFIG_WRITE',
    fields: [
      { column: 'reason_code', label: 'Reason Code', type: 'text', required: true },
      { column: 'reason_category', label: 'Category', type: 'select', required: true, defaultValue: 'VOID_REBATE', options: ['VOID_REBATE', 'OOO_HOLD', 'RATE_OVERRIDE', 'COMPLIMENTARY', 'CANCEL_WAIVER'] },
      { column: 'description_tr', label: 'Description', type: 'text', required: true },
      { column: 'requires_photo_evidence', label: 'Photo Req', type: 'boolean', defaultValue: 'false' },
    ],
  },
  spa_service_menu_item: {
    key: 'spa_service_menu_item',
    tableName: 'spa_service_menu_item',
    pkColumn: 'service_id',
    orderByColumn: 'service_code',
    fkPreset: 'POS_PROFIT_CENTER',
    readPermission: 'SPA_SLOT_READ',
    writePermission: 'SPA_DOMAIN_WRITE',
    fields: [
      { column: 'service_code', label: 'Service Code', type: 'text', required: true },
      { column: 'service_name_tr', label: 'Treatment Name', type: 'text', required: true },
      { column: 'duration_minutes', label: 'Minutes', type: 'number', required: true, defaultValue: '50' },
      { column: 'required_modality_tag', label: 'Modality', type: 'text', required: true, defaultValue: 'MASSAGE' },
      { column: 'sale_price_try', label: 'Price (TRY)', type: 'number', required: true, defaultValue: '0' },
    ],
  },
  cashier_shift_session: {
    key: 'cashier_shift_session',
    tableName: 'cashier_shift_session',
    pkColumn: 'shift_session_id',
    orderByColumn: 'business_date',
    fkPreset: 'CASHIER_SHIFT',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'FIN_AUDIT_VERIFY',
    writePermission: 'FIN_DOMAIN_WRITE',
    fields: [
      { column: 'business_date', label: 'Business Date', type: 'date', required: true },
      { column: 'opening_float_try', label: 'Opening Float (TRY)', type: 'number', defaultValue: '0' },
      { column: 'system_expected_cash', label: 'Expected Cash (TRY)', type: 'number', defaultValue: '0' },
      { column: 'blind_declared_cash', label: 'Declared Cash (TRY)', type: 'number', defaultValue: '0' },
      { column: 'shift_status', label: 'Status', type: 'select', defaultValue: 'OPEN', options: ['OPEN', 'BLIND_DROPPED', 'VERIFIED_MATCH', 'VARIANCE_FLAGGED'] },
    ],
  },
  ts_period_calendar_master: {
    key: 'ts_period_calendar_master',
    tableName: 'ts_period_calendar_master',
    pkColumn: 'calendar_period_id',
    orderByColumn: 'annual_period_no',
    fkPreset: 'TS_PERIOD',
    readPermission: 'TS_INVENTORY_READ',
    writePermission: 'TS_DOMAIN_WRITE',
    fields: [
      { column: 'calendar_year', label: 'Year', type: 'number', required: true, defaultValue: '2026' },
      { column: 'annual_period_no', label: 'Period No', type: 'number', required: true, defaultValue: '1' },
      { column: 'period_start_date', label: 'Start Date', type: 'date', required: true },
      { column: 'period_end_date', label: 'End Date', type: 'date', required: true },
      { column: 'period_nights', label: 'Nights', type: 'number', required: true, defaultValue: '15' },
      { column: 'season_band', label: 'Season Band', type: 'select', required: true, defaultValue: 'GOLD', options: ['PLATINUM', 'GOLD', 'SILVER', 'MAINTENANCE_LOCK'] },
    ],
  },
  ts_opc_lead_tour: {
    key: 'ts_opc_lead_tour',
    tableName: 'ts_opc_lead_tour',
    pkColumn: 'tour_id',
    orderByColumn: 'created_at',
    fkPreset: 'OPC_TOUR',
    readPermission: 'TS_INVENTORY_READ',
    writePermission: 'TS_DOMAIN_WRITE',
    fields: [
      { column: 'tour_table_no', label: 'Table No', type: 'number', required: true, defaultValue: '1' },
      { column: 'tour_status', label: 'Status', type: 'select', defaultValue: 'BOOKED', options: ['BOOKED', 'IN_PRESENTATION', 'CLOSING', 'DEAL_SIGNED', 'NO_SALE'] },
      { column: 'gift_ikram_cost_try', label: 'Gift Cost (TRY)', type: 'number', defaultValue: '0' },
      { column: 'business_date', label: 'Date', type: 'date', required: true },
    ],
  },
  promissory_senet_note: {
    key: 'promissory_senet_note',
    tableName: 'promissory_senet_note',
    pkColumn: 'senet_id',
    orderByColumn: 'due_date',
    fkPreset: 'TS_CONTRACT',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'TS_INVENTORY_READ',
    writePermission: 'TS_DOMAIN_WRITE',
    fields: [
      { column: 'installment_seq_no', label: 'Installment #', type: 'number', required: true, defaultValue: '1' },
      { column: 'total_installments', label: 'Total #', type: 'number', required: true, defaultValue: '12' },
      { column: 'due_date', label: 'Due Date', type: 'date', required: true },
      { column: 'amount_try', label: 'Amount (TRY)', type: 'number', required: true, defaultValue: '0' },
      { column: 'collection_bank_branch', label: 'Bank / Safe', type: 'text', defaultValue: 'Central Safe' },
      { column: 'custody_status', label: 'Custody Status', type: 'select', defaultValue: 'IN_PHYSICAL_SAFE', options: ['AWAITING_SIGNATURE', 'IN_PHYSICAL_SAFE', 'BANK_COLLECTION', 'PAID', 'RECALLED'] },
    ],
  },
  hoa_annual_budget_project: {
    key: 'hoa_annual_budget_project',
    tableName: 'hoa_annual_budget_project',
    pkColumn: 'budget_project_id',
    orderByColumn: 'fiscal_year',
    fkPreset: 'HOA_BUDGET',
    readPermission: 'TS_INVENTORY_READ',
    writePermission: 'TS_DOMAIN_WRITE',
    fields: [
      { column: 'fiscal_year', label: 'Fiscal Year', type: 'number', required: true, defaultValue: '2026' },
      { column: 'equal_share_pool_try', label: 'Equal Share Pool (TRY)', type: 'number', required: true, defaultValue: '0' },
      { column: 'arsa_payi_pool_try', label: 'Arsa Payı Pool (TRY)', type: 'number', required: true, defaultValue: '0' },
      { column: 'notified_owners_at', label: 'Notified Date', type: 'date', required: true },
      { column: 'objection_window_ends', label: 'Objection Ends', type: 'date', required: true },
      { column: 'project_status', label: 'Status', type: 'select', defaultValue: 'NOTIFIED_7D_WAIT', options: ['DRAFT', 'NOTIFIED_7D_WAIT', 'RATIFIED', 'EXECUTING'] },
    ],
  },
  hoa_aidat_installment_accrual: {
    key: 'hoa_aidat_installment_accrual',
    tableName: 'hoa_aidat_installment_accrual',
    pkColumn: 'aidat_id',
    orderByColumn: 'due_date',
    fkPreset: 'HOA_AIDAT',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'TS_INVENTORY_READ',
    writePermission: 'TS_DOMAIN_WRITE',
    fields: [
      { column: 'due_date', label: 'Due Date', type: 'date', required: true },
      { column: 'principal_amount_try', label: 'Principal Due (TRY)', type: 'number', required: true, defaultValue: '0' },
      { column: 'paid_principal_try', label: 'Paid (TRY)', type: 'number', defaultValue: '0' },
      { column: 'simple_delay_comp_try', label: 'Delay Comp (TRY)', type: 'number', defaultValue: '0' },
      { column: 'settlement_source', label: 'Settlement', type: 'select', defaultValue: 'PENDING', options: ['PENDING', 'BANK_EFT', 'RENTAL_POOL_MAHSUP', 'POS_CARD'] },
    ],
  },
  retail_tenant_lease_contract: {
    key: 'retail_tenant_lease_contract',
    tableName: 'retail_tenant_lease_contract',
    pkColumn: 'lease_id',
    orderByColumn: 'monthly_base_rent_try',
    fkPreset: 'RETAIL_LEASE',
    readPermission: 'RMS_DOMAIN_READ',
    writePermission: 'RMS_DOMAIN_WRITE',
    fields: [
      { column: 'commercial_model', label: 'Lease Model', type: 'select', required: true, defaultValue: 'BASE_PLUS_CIRO', options: ['FIXED_RENT', 'TURNOVER_ONLY', 'BASE_PLUS_CIRO'] },
      { column: 'monthly_base_rent_try', label: 'Base Rent (TRY)', type: 'number', required: true, defaultValue: '0' },
      { column: 'turnover_rent_pct', label: 'Turnover %', type: 'number', defaultValue: '0' },
      { column: 'clearing_fee_pct', label: 'Clearing Fee %', type: 'number', defaultValue: '2.5' },
    ],
  },
  // === Batch 1: Core Front Office & Executive Governance ===
  valet_vehicle_custody: {
    key: 'valet_vehicle_custody',
    tableName: 'valet_vehicle_custody',
    pkColumn: 'valet_ticket_id',
    orderByColumn: 'valet_ticket_id',
    readPermission: 'SEC_DOMAIN_READ',
    writePermission: 'SEC_DOMAIN_WRITE',
    fields: [
      { column: 'license_plate', label: 'License Plate', type: 'text', required: true },
      { column: 'parking_bay_code', label: 'Parking Bay', type: 'text', required: true },
      { column: 'key_safe_hook_no', label: 'Key Hook #', type: 'number', required: true, defaultValue: '1' },
      { column: 'ev_kwh_delivered', label: 'EV kWh', type: 'number', defaultValue: '0' },
      { column: 'valet_status', label: 'Status', type: 'select', defaultValue: 'PARKED', options: ['PARKED', 'RETRIEVAL_REQUESTED', 'DELIVERED'] },
    ],
  },
  credential_media_pass: {
    key: 'credential_media_pass',
    tableName: 'credential_media_pass',
    pkColumn: 'credential_id',
    orderByColumn: 'issued_at',
    fkPreset: 'CREDENTIAL_PASS',
    readPermission: 'SEC_DOMAIN_READ',
    writePermission: 'SEC_DOMAIN_WRITE',
    fields: [
      { column: 'media_type', label: 'Media Type', type: 'select', required: true, defaultValue: 'MIFARE_WRISTBAND', options: ['MIFARE_WRISTBAND', 'RFID_KEYCARD', 'BLE_MOBILE_KEY'] },
      { column: 'mifare_uid_hex', label: 'UID Hex', type: 'text', required: true },
      { column: 'scope_1_door_status', label: 'Door Status', type: 'select', defaultValue: 'ACTIVE', options: ['ACTIVE', 'SUSPENDED', 'REVOKED'] },
      { column: 'scope_2_wallet_mode', label: 'Wallet Mode', type: 'select', defaultValue: 'POST_TO_FOLIO', options: ['POST_TO_FOLIO', 'PREPAID_ONLY', 'BLOCKED'] },
      { column: 'daily_spend_cap_try', label: 'Daily Cap (TRY)', type: 'number', defaultValue: '0' },
      { column: 'scope_4_board_code', label: 'Board Code', type: 'select', defaultValue: 'BB', options: ['RO', 'BB', 'HB', 'FB', 'AI'] },
    ],
  },
  golden_profile: {
    key: 'golden_profile',
    tableName: 'golden_profile',
    pkColumn: 'profile_id',
    orderByColumn: 'created_at',
    hardDeleteForbidden: true,
    readPermission: 'FO_RESERVATION_READ',
    writePermission: 'CRM_DOMAIN_WRITE',
    fields: [
      { column: 'first_name', label: 'First Name', type: 'text', required: true },
      { column: 'last_name', label: 'Last Name', type: 'text', required: true },
      { column: 'citizenship_country', label: 'Country (2-char)', type: 'text', required: true, defaultValue: 'TR' },
      { column: 'mobile_phone_e164', label: 'Mobile Phone', type: 'text' },
      { column: 'email_address', label: 'Email', type: 'text' },
      { column: 'vip_loyalty_tier', label: 'VIP Tier', type: 'select', defaultValue: 'STANDARD', options: ['STANDARD', 'SILVER', 'GOLD', 'PLATINUM', 'VIP_OWNER'] },
      { column: 'blacklist_status', label: 'Blacklist', type: 'select', defaultValue: 'CLEAR', options: ['CLEAR', 'WATCHLIST', 'BLACKLISTED'] },
    ],
  },
  income_audit_exception_task: {
    key: 'income_audit_exception_task',
    tableName: 'income_audit_exception_task',
    pkColumn: 'exception_id',
    orderByColumn: 'business_date',
    hardDeleteForbidden: true,
    readPermission: 'FIN_AUDIT_VERIFY',
    writePermission: 'FIN_DOMAIN_WRITE',
    fields: [
      { column: 'business_date', label: 'Business Date', type: 'date', required: true },
      { column: 'exception_type', label: 'Exception Type', type: 'select', required: true, defaultValue: 'RATE_DISCREPANCY', options: ['RATE_DISCREPANCY', 'VOID_WITHOUT_REASON', 'TAX_MISMATCH', 'FOLIO_VARIANCE'] },
      { column: 'financial_delta_try', label: 'Delta (TRY)', type: 'number', required: true, defaultValue: '0' },
      { column: 'resolution_status', label: 'Status', type: 'select', defaultValue: 'OPEN', options: ['OPEN', 'INVESTIGATING', 'RESOLVED', 'ESCALATED'] },
    ],
  },
  fo_wakeup_call_and_trace: {
    key: 'fo_wakeup_call_and_trace',
    tableName: 'fo_wakeup_call_and_trace',
    pkColumn: 'trace_id',
    orderByColumn: 'scheduled_for_ts',
    readPermission: 'FO_RESERVATION_READ',
    writePermission: 'CRM_DOMAIN_WRITE',
    fields: [
      { column: 'room_number', label: 'Room No', type: 'text', required: true },
      { column: 'record_type', label: 'Type', type: 'select', required: true, defaultValue: 'WAKEUP_CALL', options: ['WAKEUP_CALL', 'GUEST_MESSAGE', 'DEPT_TRACE', 'LOCATOR'] },
      { column: 'message_or_note', label: 'Message / Note', type: 'text', required: true },
      { column: 'delivery_status', label: 'Status', type: 'select', defaultValue: 'PENDING', options: ['PENDING', 'DELIVERED', 'COMPLETED', 'CANCELLED'] },
    ],
  },
  maker_checker_approval_request: {
    key: 'maker_checker_approval_request',
    tableName: 'maker_checker_approval_request',
    pkColumn: 'approval_id',
    orderByColumn: 'created_at',
    fkPreset: 'MAKER_CHECKER',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'FIN_AUDIT_VERIFY',
    writePermission: 'EXEC_TOGGLE_MUTATE',
    fields: [
      { column: 'screen_code', label: 'Screen Code', type: 'text', required: true },
      { column: 'action_code', label: 'Action Code', type: 'text', required: true },
      { column: 'target_aggregate_type', label: 'Target Type', type: 'text', required: true, defaultValue: 'FOLIO_POSTING' },
      { column: 'maker_reason_code', label: 'Reason Code', type: 'text', required: true },
      { column: 'financial_impact_try', label: 'Impact (TRY)', type: 'number', required: true, defaultValue: '0' },
      { column: 'before_state_jsonb', label: 'Before State (JSON)', type: 'text', defaultValue: '{"status":"CURRENT"}' },
      { column: 'proposed_after_jsonb', label: 'Proposed After (JSON)', type: 'text', defaultValue: '{"status":"PROPOSED"}' },
      { column: 'approval_status', label: 'Status', type: 'select', defaultValue: 'PENDING', options: ['PENDING', 'APPROVED', 'REJECTED'] },
    ],
  },
  registered_shift_terminal: {
    key: 'registered_shift_terminal',
    tableName: 'registered_shift_terminal',
    pkColumn: 'terminal_id',
    orderByColumn: 'terminal_code',
    fkPreset: 'SHIFT_TERMINAL',
    readPermission: 'FIN_AUDIT_VERIFY',
    writePermission: 'FIN_DOMAIN_WRITE',
    fields: [
      { column: 'terminal_code', label: 'Terminal Code', type: 'text', required: true },
      { column: 'paired_gmp3_okc_ip', label: 'ÖKC IP', type: 'text' },
      { column: 'paired_gmp3_serial_no', label: 'ÖKC Serial', type: 'text' },
      { column: 'has_local_usb_kale_enc', label: 'Kale USB Enc', type: 'boolean', defaultValue: 'false' },
      { column: 'has_local_usb_ocr_scan', label: 'OCR Scanner', type: 'boolean', defaultValue: 'false' },
    ],
  },
  profit_center_facility: {
    key: 'profit_center_facility',
    tableName: 'profit_center_facility',
    pkColumn: 'profit_center_id',
    orderByColumn: 'facility_code',
    fkPreset: 'VOUCHER',
    readPermission: 'FNB_DOMAIN_READ',
    writePermission: 'FNB_DOMAIN_WRITE',
    fields: [
      { column: 'facility_code', label: 'Facility Code', type: 'text', required: true },
      { column: 'facility_name_tr', label: 'Facility Name', type: 'text', required: true },
      { column: 'department_no', label: 'Dept No', type: 'number', required: true, defaultValue: '1' },
      { column: 'usali_schedule_code', label: 'USALI Code', type: 'text', required: true, defaultValue: 'SCH-1' },
      { column: 'logo_cost_center_code', label: 'Logo CC Code', type: 'text', required: true, defaultValue: 'CC-01' },
      { column: 'e_adisyon_obligated', label: 'e-Adisyon', type: 'boolean', defaultValue: 'false' },
    ],
  },
  admin_policy_toggles: {
    key: 'admin_policy_toggles',
    tableName: 'admin_policy_toggles',
    pkColumn: 'policy_code',
    pkType: 'text',
    orderByColumn: 'policy_code',
    fkPreset: 'ADMIN_POLICY',
    hardDeleteForbidden: true,
    readPermission: 'IT_CONFIG_READ',
    writePermission: 'IT_CONFIG_WRITE',
    fields: [
      { column: 'policy_code', label: 'Policy Code', type: 'text', required: true },
      { column: 'policy_tier', label: 'Tier', type: 'select', required: true, defaultValue: 'OPERATIONAL', options: ['STATUTORY_LOCKED', 'CORPORATE', 'OPERATIONAL'] },
      { column: 'enforcement_mode', label: 'Enforcement', type: 'select', required: true, defaultValue: 'HARD_BLOCK', options: ['HARD_BLOCK', 'MAKER_CHECKER', 'WARN_AND_LOG', 'ADVISORY'] },
      { column: 'threshold_numeric', label: 'Threshold', type: 'number', defaultValue: '0' },
    ],
  },
  audit_trail_events: {
    key: 'audit_trail_events',
    tableName: 'audit_trail_events',
    pkColumn: 'event_uuid',
    readOnly: true,
    appendOnly: true,
    orderByColumn: 'occurred_at',
    hardDeleteForbidden: true,
    readPermission: 'FIN_AUDIT_VERIFY',
    writePermission: 'FIN_AUDIT_VERIFY',
    fields: [
      { column: 'department_code', label: 'Dept Code', type: 'text', required: true, defaultValue: 'EXEC' },
      { column: 'screen_code', label: 'Screen Code', type: 'text', required: true },
      { column: 'action_type', label: 'Action Type', type: 'text', required: true },
      { column: 'aggregate_type', label: 'Aggregate', type: 'text', required: true, defaultValue: 'SYSTEM' },
      { column: 'reason_code', label: 'Reason Code', type: 'text' },
    ],
  },
  exec_sla_escalation_and_report_schedule: {
    key: 'exec_sla_escalation_and_report_schedule',
    tableName: 'exec_sla_escalation_and_report_schedule',
    pkColumn: 'rule_id',
    orderByColumn: 'rule_code',
    readPermission: 'IT_CONFIG_READ',
    writePermission: 'IT_CONFIG_WRITE',
    fields: [
      { column: 'rule_category', label: 'Category', type: 'select', required: true, defaultValue: 'SLA_ESCALATION', options: ['SLA_ESCALATION', 'REPORT_SCHEDULE', 'RBAC_MASKING'] },
      { column: 'rule_code', label: 'Rule Code', type: 'text', required: true },
      { column: 'title', label: 'Title', type: 'text', required: true },
      { column: 'target_role_code', label: 'Target Role', type: 'text', required: true, defaultValue: 'GM' },
      { column: 'threshold_or_cron', label: 'Threshold / Cron', type: 'text', required: true, defaultValue: '15m' },
    ],
  },
  shift_handover_logbook: {
    key: 'shift_handover_logbook',
    tableName: 'shift_handover_logbook',
    pkColumn: 'handover_id',
    orderByColumn: 'created_at',
    fkPreset: 'SHIFT_HANDOVER',
    readPermission: 'FO_RESERVATION_READ',
    writePermission: 'CRM_DOMAIN_WRITE',
    fields: [
      { column: 'department_no', label: 'Dept No', type: 'number', required: true, defaultValue: '5' },
      { column: 'business_date', label: 'Business Date', type: 'date', required: true },
      { column: 'shift_code', label: 'Shift', type: 'select', required: true, defaultValue: 'MORNING', options: ['MORNING', 'EVENING', 'NIGHT'] },
      { column: 'pinned_vip_notes', label: 'Shift Handover Notes', type: 'text', required: true },
    ],
  },
  // === Batch 2: RMS, CRO, B2B Tour Operators, Groups/MICE & Finance ===
  rms_demand_calendar_day: {
    key: 'rms_demand_calendar_day',
    tableName: 'rms_demand_calendar_day',
    pkColumn: 'calendar_date',
    pkType: 'date',
    orderByColumn: 'calendar_date',
    readPermission: 'RMS_DOMAIN_READ',
    writePermission: 'RMS_DOMAIN_WRITE',
    fields: [
      { column: 'calendar_date', label: 'Date', type: 'date', required: true },
      { column: 'season_band', label: 'Season Band', type: 'select', required: true, defaultValue: 'MID', options: ['LOW', 'MID', 'HIGH', 'PEAK'] },
      { column: 'holiday_event_code', label: 'Event / Holiday', type: 'text' },
      { column: 'demand_weight_index', label: 'Demand Index', type: 'number', required: true, defaultValue: '1.0' },
      { column: 'is_changeover_wave_day', label: 'Wave Day', type: 'boolean', defaultValue: 'false' },
    ],
  },
  rms_pace_forecast_snapshot: {
    key: 'rms_pace_forecast_snapshot',
    tableName: 'rms_pace_forecast_snapshot',
    pkColumn: 'segment_code',
    pkType: 'text',
    compositePk: [
      { column: 'snapshot_date', type: 'date' },
      { column: 'target_stay_date', type: 'date' },
      { column: 'segment_code', type: 'text' },
    ],
    orderByColumn: 'target_stay_date',
    readPermission: 'RMS_DOMAIN_READ',
    writePermission: 'RMS_DOMAIN_WRITE',
    fields: [
      { column: 'snapshot_date', label: 'Snapshot Date', type: 'date', required: true },
      { column: 'target_stay_date', label: 'Stay Date', type: 'date', required: true },
      { column: 'segment_code', label: 'Segment', type: 'text', required: true },
      { column: 'otb_rooms', label: 'OTB Rooms', type: 'number', required: true, defaultValue: '0' },
      { column: 'otb_room_revenue_try', label: 'OTB Rev (TRY)', type: 'number', required: true, defaultValue: '0' },
      { column: 'forecast_final_rooms', label: 'Forecast Rooms', type: 'number', required: true, defaultValue: '0' },
    ],
  },
  group_block_master: {
    key: 'group_block_master',
    tableName: 'group_block_master',
    pkColumn: 'group_id',
    orderByColumn: 'arrival_date',
    fkPreset: 'GROUP_BLOCK',
    readPermission: 'RMS_DOMAIN_READ',
    writePermission: 'RMS_DOMAIN_WRITE',
    fields: [
      { column: 'group_code', label: 'Group Code', type: 'text', required: true },
      { column: 'group_name', label: 'Group Name', type: 'text', required: true },
      { column: 'arrival_date', label: 'Arrival', type: 'date', required: true },
      { column: 'departure_date', label: 'Departure', type: 'date', required: true },
      { column: 'block_status', label: 'Status', type: 'select', defaultValue: 'TENTATIVE', options: ['PROSPECT', 'TENTATIVE', 'DEFINITE', 'CANCELLED'] },
      { column: 'routing_template_code', label: 'Routing', type: 'select', defaultValue: 'ROOM_TAX_MASTER', options: ['ROOM_TAX_MASTER', 'ALL_MASTER', 'GUEST_PAYS_ALL'] },
    ],
  },
  package_wrapper: {
    key: 'package_wrapper',
    tableName: 'package_wrapper',
    pkColumn: 'package_id',
    orderByColumn: 'package_code',
    readPermission: 'RMS_DOMAIN_READ',
    writePermission: 'RMS_DOMAIN_WRITE',
    fields: [
      { column: 'package_code', label: 'Package Code', type: 'text', required: true },
      { column: 'package_name_tr', label: 'Package Name', type: 'text', required: true },
      { column: 'allowance_rollover_mode', label: 'Rollover Mode', type: 'select', defaultValue: 'FORFEIT_DAILY', options: ['FORFEIT_DAILY', 'ROLLOVER_STAY', 'CONVERT_CREDIT'] },
      { column: 'is_bundled_konaklama_base', label: 'Bundled KV', type: 'boolean', defaultValue: 'true' },
    ],
  },
  pay_by_link_intent: {
    key: 'pay_by_link_intent',
    tableName: 'pay_by_link_intent',
    pkColumn: 'payment_intent_id',
    orderByColumn: 'expires_at',
    fkPreset: 'PAY_BY_LINK',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'FIN_AUDIT_VERIFY',
    writePermission: 'FIN_DOMAIN_WRITE',
    fields: [
      { column: 'amount_requested', label: 'Amount', type: 'number', required: true, defaultValue: '0' },
      { column: 'currency_code', label: 'Currency', type: 'select', required: true, defaultValue: 'TRY', options: ['TRY', 'EUR', 'USD', 'GBP'] },
      { column: 'installment_count', label: 'Installments', type: 'number', defaultValue: '1' },
      { column: 'vpos_gateway_code', label: 'VPOS Gateway', type: 'text', required: true, defaultValue: 'GARANTI_VPOS' },
      { column: 'webhook_status', label: 'Status', type: 'select', defaultValue: 'PENDING_PAYMENT', options: ['PENDING_PAYMENT', 'PAID_3DS', 'EXPIRED', 'FAILED'] },
    ],
  },
  to_voucher_price_check_queue: {
    key: 'to_voucher_price_check_queue',
    tableName: 'to_voucher_price_check_queue',
    pkColumn: 'voucher_check_id',
    orderByColumn: 'agency_voucher_no',
    fkPreset: 'B2B_CONTRACT_CHILD',
    readPermission: 'RMS_DOMAIN_READ',
    writePermission: 'RMS_DOMAIN_WRITE',
    fields: [
      { column: 'agency_voucher_no', label: 'Voucher No', type: 'text', required: true },
      { column: 'voucher_claimed_net', label: 'Claimed Net', type: 'number', required: true, defaultValue: '0' },
      { column: 'panoptesh_computed_net', label: 'Computed Net', type: 'number', required: true, defaultValue: '0' },
      { column: 'discrepancy_diff', label: 'Diff', type: 'number', defaultValue: '0' },
      { column: 'audit_status', label: 'Audit Status', type: 'select', defaultValue: 'PENDING_REVIEW', options: ['PENDING_REVIEW', 'MATCHED', 'DISPUTED', 'APPROVED_OVERRIDE'] },
    ],
  },
  sales_b2b_crm_opportunity: {
    key: 'sales_b2b_crm_opportunity',
    tableName: 'sales_b2b_crm_opportunity',
    pkColumn: 'opportunity_id',
    orderByColumn: 'expected_close_date',
    readPermission: 'RMS_DOMAIN_READ',
    writePermission: 'RMS_DOMAIN_WRITE',
    fields: [
      { column: 'account_name', label: 'Account Name', type: 'text', required: true },
      { column: 'segment_code', label: 'Segment', type: 'select', required: true, defaultValue: 'MICE_CORP', options: ['MICE_CORP', 'TOUR_OPERATOR', 'HEALTH_TOURISM', 'SPORTS_GROUP'] },
      { column: 'pipeline_stage', label: 'Stage', type: 'select', defaultValue: 'PROSPECT', options: ['PROSPECT', 'PROPOSAL_SENT', 'NEGOTIATION', 'WON', 'LOST'] },
      { column: 'estimated_value_try', label: 'Est. Value (TRY)', type: 'number', required: true, defaultValue: '0' },
      { column: 'expected_close_date', label: 'Close Date', type: 'date', required: true },
      { column: 'owner_sales_rep', label: 'Sales Rep', type: 'text', defaultValue: 'UNASSIGNED' },
    ],
  },
  b2b_tour_operator_contract: {
    key: 'b2b_tour_operator_contract',
    tableName: 'b2b_tour_operator_contract',
    pkColumn: 'to_contract_id',
    orderByColumn: 'season_year',
    fkPreset: 'B2B_CONTRACT',
    readPermission: 'RMS_DOMAIN_READ',
    writePermission: 'RMS_DOMAIN_WRITE',
    fields: [
      { column: 'contract_code', label: 'Contract Code', type: 'text', required: true },
      { column: 'season_year', label: 'Season Year', type: 'number', required: true, defaultValue: '2026' },
      { column: 'contract_currency', label: 'Currency', type: 'select', required: true, defaultValue: 'EUR', options: ['EUR', 'USD', 'TRY', 'GBP'] },
      { column: 'free_pax_group_ratio', label: 'Free Pax Ratio', type: 'number', defaultValue: '20' },
      { column: 'free_driver_guide_rooms', label: 'Free Guide Rms', type: 'number', defaultValue: '1' },
      { column: 'contract_status', label: 'Status', type: 'select', defaultValue: 'ACTIVE', options: ['DRAFT', 'ACTIVE', 'SUSPENDED', 'EXPIRED'] },
    ],
  },
  b2b_allotment_daily_block: {
    key: 'b2b_allotment_daily_block',
    tableName: 'b2b_allotment_daily_block',
    pkColumn: 'stay_date',
    pkType: 'date',
    compositePk: [
      { column: 'to_contract_id', type: 'uuid' },
      { column: 'category_id', type: 'uuid' },
      { column: 'stay_date', type: 'date' },
    ],
    orderByColumn: 'stay_date',
    fkPreset: 'B2B_ALLOTMENT',
    readPermission: 'RMS_DOMAIN_READ',
    writePermission: 'RMS_DOMAIN_WRITE',
    fields: [
      { column: 'stay_date', label: 'Stay Date', type: 'date', required: true },
      { column: 'allotment_type', label: 'Allotment Type', type: 'select', required: true, defaultValue: 'SOFT_ALLOTMENT', options: ['GUARANTEED', 'SOFT_ALLOTMENT', 'FREE_SALE'] },
      { column: 'allocated_rooms', label: 'Allocated Rms', type: 'number', required: true, defaultValue: '0' },
      { column: 'sold_rooms', label: 'Sold Rms', type: 'number', defaultValue: '0' },
      { column: 'release_days_before', label: 'Release Days', type: 'number', defaultValue: '7' },
    ],
  },
  b2b_eb_advance_cash_pool: {
    key: 'b2b_eb_advance_cash_pool',
    tableName: 'b2b_eb_advance_cash_pool',
    pkColumn: 'eb_pool_id',
    orderByColumn: 'remaining_pool_amt',
    fkPreset: 'B2B_CONTRACT_CHILD',
    hardDeleteForbidden: true,
    readPermission: 'RMS_DOMAIN_READ',
    writePermission: 'RMS_DOMAIN_WRITE',
    fields: [
      { column: 'advance_received_amt', label: 'Advance Received', type: 'number', required: true, defaultValue: '0' },
      { column: 'currency_code', label: 'Currency', type: 'select', required: true, defaultValue: 'EUR', options: ['EUR', 'USD', 'TRY'] },
      { column: 'per_invoice_deduct_pct', label: 'Deduct %', type: 'number', required: true, defaultValue: '25' },
      { column: 'utilized_burn_down_amt', label: 'Utilized', type: 'number', defaultValue: '0' },
      { column: 'remaining_pool_amt', label: 'Remaining', type: 'number', required: true, defaultValue: '0' },
    ],
  },
  b2b_contract_spo_offer: {
    key: 'b2b_contract_spo_offer',
    tableName: 'b2b_contract_spo_offer',
    pkColumn: 'spo_id',
    orderByColumn: 'spo_code',
    fkPreset: 'B2B_CONTRACT_CHILD',
    readPermission: 'RMS_DOMAIN_READ',
    writePermission: 'RMS_DOMAIN_WRITE',
    fields: [
      { column: 'spo_code', label: 'SPO Code', type: 'text', required: true },
      { column: 'sale_date_from', label: 'Sale From', type: 'date', required: true },
      { column: 'sale_date_to', label: 'Sale To', type: 'date', required: true },
      { column: 'stay_date_from', label: 'Stay From', type: 'date', required: true },
      { column: 'stay_date_to', label: 'Stay To', type: 'date', required: true },
      { column: 'spo_type', label: 'SPO Type', type: 'select', required: true, defaultValue: 'PERCENT_DISCOUNT', options: ['PERCENT_DISCOUNT', 'STAY_PAY', 'FLAT_RATE'] },
      { column: 'spo_value', label: 'Value', type: 'number', required: true, defaultValue: '0' },
    ],
  },
  corporate_rate_agreement: {
    key: 'corporate_rate_agreement',
    tableName: 'corporate_rate_agreement',
    pkColumn: 'corp_agreement_id',
    orderByColumn: 'annual_rn_target',
    fkPreset: 'CORP_RATE',
    readPermission: 'RMS_DOMAIN_READ',
    writePermission: 'RMS_DOMAIN_WRITE',
    fields: [
      { column: 'availability_type', label: 'Type', type: 'select', required: true, defaultValue: 'LRA', options: ['LRA', 'NLRA'] },
      { column: 'discount_off_bar_pct', label: 'BAR Discount %', type: 'number', required: true, defaultValue: '10' },
      { column: 'annual_rn_target', label: 'Annual RN Target', type: 'number', required: true, defaultValue: '100' },
    ],
  },
  mice_function_space: {
    key: 'mice_function_space',
    tableName: 'mice_function_space',
    pkColumn: 'space_id',
    orderByColumn: 'space_code',
    readPermission: 'RMS_DOMAIN_READ',
    writePermission: 'RMS_DOMAIN_WRITE',
    fields: [
      { column: 'space_code', label: 'Space Code', type: 'text', required: true },
      { column: 'space_name_tr', label: 'Hall / Space Name', type: 'text', required: true },
      { column: 'area_sqm', label: 'Area (m²)', type: 'number', required: true, defaultValue: '100' },
      { column: 'max_banquet_pax', label: 'Max Banquet', type: 'number', required: true, defaultValue: '100' },
      { column: 'max_theater_pax', label: 'Max Theater', type: 'number', required: true, defaultValue: '150' },
      { column: 'is_composite_ballroom', label: 'Composite', type: 'boolean', defaultValue: 'false' },
    ],
  },
  banquet_event_order_beo: {
    key: 'banquet_event_order_beo',
    tableName: 'banquet_event_order_beo',
    pkColumn: 'beo_id',
    orderByColumn: 'beo_number',
    fkPreset: 'BEO_EVENT',
    readPermission: 'RMS_DOMAIN_READ',
    writePermission: 'RMS_DOMAIN_WRITE',
    fields: [
      { column: 'beo_number', label: 'BEO Number', type: 'text', required: true },
      { column: 'expected_pax', label: 'Expected Pax', type: 'number', required: true, defaultValue: '50' },
      { column: 'guaranteed_pax', label: 'Guaranteed Pax', type: 'number', required: true, defaultValue: '50' },
      { column: 'ddr_per_person_rate', label: 'DDR Rate (TRY)', type: 'number', required: true, defaultValue: '0' },
      { column: 'version_no', label: 'Version', type: 'number', defaultValue: '1' },
    ],
  },
  e_document_invoice: {
    key: 'e_document_invoice',
    tableName: 'e_document_invoice',
    pkColumn: 'invoice_id',
    orderByColumn: 'business_date',
    fkPreset: 'E_DOC_INVOICE',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'FIN_AUDIT_VERIFY',
    writePermission: 'FIN_DOMAIN_WRITE',
    fields: [
      { column: 'document_type', label: 'Doc Type', type: 'select', required: true, defaultValue: 'E_ARSIV', options: ['E_FATURA', 'E_ARSIV', 'E_IRSALIYE', 'E_ADISYON', 'KUR_FARKI_EFATURA', 'PROFORMA'] },
      { column: 'gib_invoice_number', label: 'GİB Invoice No', type: 'text', required: false },
      { column: 'business_date', label: 'Business Date', type: 'date', required: true },
      { column: 'logo_sync_status', label: 'Logo Sync', type: 'select', defaultValue: 'QUEUED', options: ['NOT_APPLICABLE', 'QUEUED', 'SENT_TO_LOGO', 'ISSUED', 'REJECTED'] },
    ],
  },
  bank_pos_valor_settlement: {
    key: 'bank_pos_valor_settlement',
    tableName: 'bank_pos_valor_settlement',
    pkColumn: 'pos_trx_id',
    orderByColumn: 'expected_valor_date',
    hardDeleteForbidden: true,
    readPermission: 'FIN_AUDIT_VERIFY',
    writePermission: 'FIN_DOMAIN_WRITE',
    fields: [
      { column: 'bank_terminal_id', label: 'Bank Terminal', type: 'text', required: true },
      { column: 'gross_swipe_amt_try', label: 'Gross Swipe (TRY)', type: 'number', required: true, defaultValue: '0' },
      { column: 'mdr_commission_pct', label: 'MDR %', type: 'number', required: true, defaultValue: '1.8' },
      { column: 'expected_valor_date', label: 'Valör Date', type: 'date', required: true },
      { column: 'chargeback_case_status', label: 'Status', type: 'select', defaultValue: 'CLEAN', options: ['CLEAN', 'DISPUTE_OPEN', 'EVIDENCE_SENT', 'WON', 'LOST'] },
    ],
  },
  city_ledger_ar_settlement: {
    key: 'city_ledger_ar_settlement',
    tableName: 'city_ledger_ar_settlement',
    pkColumn: 'settlement_id',
    orderByColumn: 'invoice_date',
    fkPreset: 'AR_SETTLEMENT',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'FIN_AUDIT_VERIFY',
    writePermission: 'FIN_DOMAIN_WRITE',
    fields: [
      { column: 'invoice_date', label: 'Invoice Date', type: 'date', required: true },
      { column: 'invoice_fx_rate', label: 'Inv FX Rate', type: 'number', required: true, defaultValue: '1' },
      { column: 'payment_fx_rate', label: 'Pay FX Rate', type: 'number', required: true, defaultValue: '1' },
      { column: 'settled_fx_amount', label: 'Settled FX', type: 'number', required: true, defaultValue: '0' },
      { column: 'realized_kur_farki_try', label: 'Kur Farkı (TRY)', type: 'number', defaultValue: '0' },
      { column: 'settlement_status', label: 'Status', type: 'select', defaultValue: 'OPEN', options: ['OPEN', 'PARTIAL', 'SETTLED'] },
    ],
  },
  finance_petty_cash_voucher: {
    key: 'finance_petty_cash_voucher',
    tableName: 'finance_petty_cash_voucher',
    pkColumn: 'voucher_id',
    orderByColumn: 'voucher_date',
    hardDeleteForbidden: true,
    readPermission: 'FIN_AUDIT_VERIFY',
    writePermission: 'FIN_DOMAIN_WRITE',
    workflowOwnedColumns: [
      { column: 'approval_status', onInsert: { kind: 'FIELD_DEFAULT' }, onUpdate: 'MAKER_CHECKER_TRANSITION' },
    ],
    fields: [
      { column: 'voucher_no', label: 'Voucher No', type: 'text', required: true },
      { column: 'custodian_name', label: 'Custodian', type: 'text', required: true },
      { column: 'expense_category', label: 'Category', type: 'select', defaultValue: 'OPERATIONAL_MISC', options: ['OPERATIONAL_MISC', 'EMERGENCY_REPAIR', 'GUEST_TRANSPORT', 'STAFF_ADVANCE'] },
      { column: 'amount_try', label: 'Amount (TRY)', type: 'number', required: true, defaultValue: '0' },
      { column: 'voucher_date', label: 'Date', type: 'date', required: true },
      { column: 'approval_status', label: 'Status', type: 'select', defaultValue: 'PENDING', options: ['PENDING', 'APPROVED', 'POSTED_LOGO', 'REJECTED'] },
    ],
  },
  finance_management_fee_accrual: {
    key: 'finance_management_fee_accrual',
    tableName: 'finance_management_fee_accrual',
    pkColumn: 'accrual_id',
    orderByColumn: 'period_yyyymm',
    hardDeleteForbidden: true,
    readPermission: 'FIN_AUDIT_VERIFY',
    writePermission: 'FIN_DOMAIN_WRITE',
    fields: [
      { column: 'period_yyyymm', label: 'Period (YYYY-MM)', type: 'text', required: true },
      { column: 'gross_revenue_try', label: 'Gross Rev (TRY)', type: 'number', required: true, defaultValue: '0' },
      { column: 'gop_amount_try', label: 'GOP (TRY)', type: 'number', required: true, defaultValue: '0' },
      { column: 'base_fee_pct', label: 'Base Fee %', type: 'number', defaultValue: '3.0' },
      { column: 'incentive_fee_pct', label: 'Incentive %', type: 'number', defaultValue: '10.0' },
      { column: 'total_fee_try', label: 'Total Fee (TRY)', type: 'number', required: true, defaultValue: '0' },
    ],
  },
  // === Batch 3: WMS, F&B Outlets, Laundry/Demirbas & CMMS ===
  wms_sku_master: {
    key: 'wms_sku_master',
    tableName: 'wms_sku_master',
    pkColumn: 'sku_id',
    orderByColumn: 'sku_code',
    readPermission: 'WMS_FEFO_READ',
    writePermission: 'WMS_PO_RECEIVE',
    fields: [
      { column: 'sku_code', label: 'SKU Code', type: 'text', required: true },
      { column: 'sku_name_tr', label: 'SKU Name', type: 'text', required: true },
      { column: 'purchasing_uom', label: 'Purchase UoM', type: 'text', required: true, defaultValue: 'KG' },
      { column: 'stocking_uom', label: 'Stock UoM', type: 'text', required: true, defaultValue: 'KG' },
      { column: 'recipe_uom', label: 'Recipe UoM', type: 'text', required: true, defaultValue: 'GR' },
      { column: 'purchase_to_stock_factor', label: 'P->S Factor', type: 'number', defaultValue: '1' },
      { column: 'stock_to_recipe_factor', label: 'S->R Factor', type: 'number', defaultValue: '1000' },
      { column: 'moving_weighted_avg_try', label: 'W.Avg Cost (TRY)', type: 'number', defaultValue: '0' },
      { column: 'logo_inventory_gl_code', label: 'Inv GL', type: 'text', defaultValue: '150.01' },
      { column: 'logo_cogs_gl_code', label: 'COGS GL', type: 'text', defaultValue: '740.01' },
    ],
  },
  wms_requisition_header: {
    key: 'wms_requisition_header',
    tableName: 'wms_requisition_header',
    pkColumn: 'requisition_id',
    orderByColumn: 'requisition_id',
    fkPreset: 'WMS_REQUISITION',
    readPermission: 'WMS_FEFO_READ',
    writePermission: 'WMS_PO_RECEIVE',
    fields: [
      { column: 'requesting_dept_no', label: 'Dept No', type: 'number', required: true, defaultValue: '11' },
      { column: 'request_type', label: 'Request Type', type: 'select', required: true, defaultValue: 'STORE_PULL', options: ['STORE_PULL', 'PURCHASE_REQ', 'DIRECT_MARKET'] },
      { column: 'req_status', label: 'Status', type: 'select', defaultValue: 'SUBMITTED', options: ['DRAFT', 'SUBMITTED', 'APPROVED', 'FULFILLED'] },
    ],
  },
  wms_rfq_bid_comparison: {
    key: 'wms_rfq_bid_comparison',
    tableName: 'wms_rfq_bid_comparison',
    pkColumn: 'rfq_id',
    orderByColumn: 'rfq_id',
    fkPreset: 'WMS_RFQ',
    readPermission: 'WMS_FEFO_READ',
    writePermission: 'WMS_PO_RECEIVE',
    fields: [
      { column: 'vendor_1_npv_unit_cost', label: 'Vendor 1 Cost (TRY)', type: 'number', required: true, defaultValue: '0' },
      { column: 'vendor_2_npv_unit_cost', label: 'Vendor 2 Cost (TRY)', type: 'number', defaultValue: '0' },
      { column: 'vendor_3_npv_unit_cost', label: 'Vendor 3 Cost (TRY)', type: 'number', defaultValue: '0' },
      { column: 'sole_source_reason_code', label: 'Sole Source Reason', type: 'text' },
    ],
  },
  wms_blind_receiving_slip: {
    key: 'wms_blind_receiving_slip',
    tableName: 'wms_blind_receiving_slip',
    pkColumn: 'receiving_id',
    orderByColumn: 'received_at',
    fkPreset: 'WMS_RECEIVING',
    hardDeleteForbidden: true,
    readPermission: 'WMS_FEFO_READ',
    writePermission: 'WMS_PO_RECEIVE',
    fields: [
      { column: 'truck_temp_celsius', label: 'Truck Temp (°C)', type: 'number', defaultValue: '4.0' },
    ],
  },
  wms_three_way_match_voucher: {
    key: 'wms_three_way_match_voucher',
    tableName: 'wms_three_way_match_voucher',
    pkColumn: 'match_id',
    orderByColumn: 'match_id',
    fkPreset: 'WMS_THREE_WAY',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'WMS_FEFO_READ',
    writePermission: 'WMS_PO_RECEIVE',
    fields: [
      { column: 'qty_variance_pct', label: 'Qty Var %', type: 'number', defaultValue: '0' },
      { column: 'price_variance_try', label: 'Price Var (TRY)', type: 'number', defaultValue: '0' },
      { column: 'match_status', label: 'Match Status', type: 'select', defaultValue: 'MATCHED', options: ['MATCHED', 'VARIANCE_HOLD', 'APPROVED_OVERRIDE'] },
    ],
  },
  wms_depot_physical_lot: {
    key: 'wms_depot_physical_lot',
    tableName: 'wms_depot_physical_lot',
    pkColumn: 'lot_id',
    orderByColumn: 'expiry_date_skt',
    fkPreset: 'WMS_LOT',
    readPermission: 'WMS_FEFO_READ',
    writePermission: 'WMS_PO_RECEIVE',
    fields: [
      { column: 'vendor_brand_name', label: 'Vendor / Brand', type: 'text', required: true },
      { column: 'received_date', label: 'Received Date', type: 'date', required: true },
      { column: 'expiry_date_skt', label: 'Expiry (SKT)', type: 'date', required: true },
      { column: 'qty_on_hand_stock_uom', label: 'Qty On Hand', type: 'number', required: true, defaultValue: '0' },
      { column: 'lot_purchase_unit_cost', label: 'Unit Cost (TRY)', type: 'number', required: true, defaultValue: '0' },
    ],
  },
  wms_stock_movement_ledger: {
    key: 'wms_stock_movement_ledger',
    tableName: 'wms_stock_movement_ledger',
    pkColumn: 'movement_id',
    orderByColumn: 'occurred_at',
    fkPreset: 'WMS_MOVEMENT',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'WMS_FEFO_READ',
    writePermission: 'WMS_PO_RECEIVE',
    fields: [
      { column: 'movement_type', label: 'Movement Type', type: 'select', required: true, defaultValue: 'SPOILAGE_WRITEOFF', options: ['SPOILAGE_WRITEOFF', 'RTV_VENDOR_RETURN', 'INTER_DEPOT_TRANSFER', 'KITCHEN_ISSUE'] },
      { column: 'qty_delta_stock_uom', label: 'Qty Delta', type: 'number', required: true, defaultValue: '0' },
      { column: 'weighted_avg_unit_cost', label: 'Unit Cost (TRY)', type: 'number', required: true, defaultValue: '0' },
      { column: 'business_date', label: 'Business Date', type: 'date', required: true },
    ],
  },
  wms_cycle_count_and_market_list: {
    key: 'wms_cycle_count_and_market_list',
    tableName: 'wms_cycle_count_and_market_list',
    pkColumn: 'entry_id',
    orderByColumn: 'entry_date',
    readPermission: 'WMS_FEFO_READ',
    writePermission: 'WMS_PO_RECEIVE',
    fields: [
      { column: 'entry_type', label: 'Type', type: 'select', required: true, defaultValue: 'MARKET_LIST', options: ['MARKET_LIST', 'CYCLE_COUNT'] },
      { column: 'item_or_sku_name', label: 'Item / SKU', type: 'text', required: true },
      { column: 'depot_or_kitchen', label: 'Depot / Kitchen', type: 'text', required: true, defaultValue: 'MAIN_KITCHEN' },
      { column: 'expected_or_req_qty', label: 'Requested / Exp Qty', type: 'number', required: true, defaultValue: '0' },
      { column: 'counted_qty', label: 'Counted Qty', type: 'number', defaultValue: '0' },
      { column: 'uom_code', label: 'UoM', type: 'text', defaultValue: 'KG' },
      { column: 'entry_date', label: 'Date', type: 'date', required: true },
      { column: 'entry_status', label: 'Status', type: 'select', defaultValue: 'OPEN', options: ['OPEN', 'COUNTED', 'ORDERED', 'CLOSED'] },
    ],
  },
  restaurant_table_reservation: {
    key: 'restaurant_table_reservation',
    tableName: 'restaurant_table_reservation',
    pkColumn: 'table_res_id',
    orderByColumn: 'seating_start_ts',
    fkPreset: 'REST_RESERVATION',
    readPermission: 'FNB_DOMAIN_READ',
    writePermission: 'FNB_DOMAIN_WRITE',
    fields: [
      { column: 'party_size_pax', label: 'Party Pax', type: 'number', required: true, defaultValue: '2' },
      { column: 'consumes_ai_free_quota', label: 'AI Free Quota', type: 'boolean', defaultValue: 'false' },
      { column: 'cover_charge_try', label: 'Cover (TRY)', type: 'number', defaultValue: '0' },
      { column: 'booking_status', label: 'Status', type: 'select', defaultValue: 'CONFIRMED', options: ['CONFIRMED', 'SEATED', 'COMPLETED', 'NO_SHOW', 'CANCELLED'] },
    ],
  },
  buffet_pan_replenishment_log: {
    key: 'buffet_pan_replenishment_log',
    tableName: 'buffet_pan_replenishment_log',
    pkColumn: 'pan_log_id',
    orderByColumn: 'business_date',
    fkPreset: 'BUFFET_PAN',
    readPermission: 'FNB_DOMAIN_READ',
    writePermission: 'FNB_DOMAIN_WRITE',
    fields: [
      { column: 'business_date', label: 'Business Date', type: 'date', required: true },
      { column: 'meal_period', label: 'Meal Period', type: 'select', required: true, defaultValue: 'DINNER', options: ['BREAKFAST', 'LUNCH', 'DINNER', 'NIGHT_BUFFET'] },
      { column: 'gn_pans_issued_qty', label: 'GN Pans', type: 'number', required: true, defaultValue: '1' },
      { column: 'issued_weight_kg', label: 'Issued (kg)', type: 'number', required: true, defaultValue: '0' },
      { column: 'usable_chiller_return_kg', label: 'Returned (kg)', type: 'number', defaultValue: '0' },
      { column: 'discarded_waste_kg', label: 'Waste (kg)', type: 'number', defaultValue: '0' },
    ],
  },
  stewarding_oe_breakage_log: {
    key: 'stewarding_oe_breakage_log',
    tableName: 'stewarding_oe_breakage_log',
    pkColumn: 'oe_log_id',
    orderByColumn: 'recorded_at',
    fkPreset: 'STEWARDING_OE',
    readPermission: 'FNB_DOMAIN_READ',
    writePermission: 'FNB_DOMAIN_WRITE',
    fields: [
      { column: 'issued_count', label: 'Issued Qty', type: 'number', required: true, defaultValue: '0' },
      { column: 'returned_count', label: 'Returned Qty', type: 'number', required: true, defaultValue: '0' },
      { column: 'broken_missing_count', label: 'Broken / Missing', type: 'number', required: true, defaultValue: '0' },
    ],
  },
  laundry_batch_and_valet_order: {
    key: 'laundry_batch_and_valet_order',
    tableName: 'laundry_batch_and_valet_order',
    pkColumn: 'laundry_id',
    orderByColumn: 'laundry_id',
    readPermission: 'HK_TURNOVER_READ',
    writePermission: 'HK_DOMAIN_WRITE',
    fields: [
      { column: 'batch_type', label: 'Batch Type', type: 'select', required: true, defaultValue: 'HOUSE_LINEN', options: ['HOUSE_LINEN', 'GUEST_VALET', 'SPA_TOWEL', 'STAFF_UNIFORM'] },
      { column: 'soiled_weight_kg', label: 'Soiled (kg)', type: 'number', defaultValue: '0' },
      { column: 'clean_returned_kg', label: 'Clean Returned (kg)', type: 'number', defaultValue: '0' },
      { column: 'express_surcharge_apply', label: 'Express Surcharge', type: 'boolean', defaultValue: 'false' },
    ],
  },
  hk_demirbas_and_loan_custody: {
    key: 'hk_demirbas_and_loan_custody',
    tableName: 'hk_demirbas_and_loan_custody',
    pkColumn: 'audit_custody_id',
    orderByColumn: 'audit_custody_id',
    fkPreset: 'HK_DEMIRBAS',
    readPermission: 'HK_TURNOVER_READ',
    writePermission: 'HK_DOMAIN_WRITE',
    fields: [
      { column: 'record_type', label: 'Record Type', type: 'select', required: true, defaultValue: 'GUEST_LOAN_ITEM', options: ['GUEST_LOAN_ITEM', 'BABY_CRIB', 'DEMIRBAS_AUDIT', 'DAMAGE_CLAIM'] },
      { column: 'loan_item_barcode', label: 'Item Barcode', type: 'text', required: true },
    ],
  },
  hk_room_cleaning_task: {
    key: 'hk_room_cleaning_task',
    tableName: 'hk_room_cleaning_task',
    pkColumn: 'hk_task_id',
    orderByColumn: 'queued_at',
    fkPreset: 'HK_DEMIRBAS',
    readOnly: true,
    readPermission: 'HK_TURNOVER_READ',
    writePermission: 'HK_STATUS_SET',
    fields: [
      { column: 'business_date', label: 'Business Date', type: 'date', required: true },
      { column: 'task_type', label: 'Task Type', type: 'select', required: true, defaultValue: 'DEPARTURE_CLEAN', options: ['DEPARTURE_CLEAN', 'STAYOVER_REFRESH', 'DEEP_CLEAN', 'TURNDOWN', 'VIP_PREP'] },
      { column: 'effort_credits', label: 'Effort Credits', type: 'number', required: true, defaultValue: '1.0' },
      { column: 'queue_position_order', label: 'Priority Order', type: 'number', required: true, defaultValue: '1' },
      { column: 'task_status', label: 'Status', type: 'select', required: true, defaultValue: 'QUEUED', options: ['QUEUED', 'CLEAN_STARTED', 'CLEAN_DONE', 'INSPECTED', 'FAILED_RECLEAN'] },
      { column: 'notes', label: 'Notes', type: 'text' },
    ],
  },
  cmms_ptw_fleet_and_grounds_log: {
    key: 'cmms_ptw_fleet_and_grounds_log',
    tableName: 'cmms_ptw_fleet_and_grounds_log',
    pkColumn: 'log_id',
    orderByColumn: 'scheduled_date',
    readPermission: 'ENG_DOMAIN_READ',
    writePermission: 'ENG_DOMAIN_WRITE',
    fields: [
      { column: 'log_category', label: 'Category', type: 'select', required: true, defaultValue: 'PTW_PERMIT', options: ['PTW_PERMIT', 'FLEET_MAINT', 'GROUNDS_PEST'] },
      { column: 'subject_code', label: 'Asset / Zone Code', type: 'text', required: true },
      { column: 'description', label: 'Description', type: 'text', required: true },
      { column: 'contractor_or_tech', label: 'Contractor / Tech', type: 'text', defaultValue: 'INTERNAL' },
      { column: 'scheduled_date', label: 'Date', type: 'date', required: true },
      { column: 'safety_status', label: 'Safety Status', type: 'select', defaultValue: 'APPROVED', options: ['PENDING', 'APPROVED', 'ACTIVE', 'COMPLETED'] },
    ],
  },
  timeshare_deed_contract: {
    key: 'timeshare_deed_contract',
    tableName: 'timeshare_deed_contract',
    pkColumn: 'ts_contract_id',
    orderByColumn: 'signed_at',
    fkPreset: 'TS_DEED_CONTRACT',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'TS_INVENTORY_READ',
    writePermission: 'TS_CONTRACT_EXECUTE',
    fields: [
      { column: 'contract_no', label: 'Contract No', type: 'text', required: true },
      { column: 'legal_regime', label: 'Legal Regime', type: 'select', required: true, defaultValue: 'KMK_634_DEED_MIN_15D', options: ['KMK_634_DEED_MIN_15D', 'TKHK_6502_RIGHT_TO_USE', 'DEVREMULK_DEEDED_KMK', 'DEVRE_TATIL_CONTRACTUAL_TKHK'] },
      { column: 'annual_period_no', label: 'Period No (1-24)', type: 'number', required: true, defaultValue: '1' },
      { column: 'period_nights', label: 'Period Nights (>=15 KMK)', type: 'number', required: true, defaultValue: '15' },
      { column: 'total_contract_price', label: 'Contract Price', type: 'number', required: true },
      { column: 'contract_currency', label: 'Currency', type: 'select', defaultValue: 'TRY', options: ['TRY', 'EUR', 'USD'] },
      { column: 'contract_status', label: 'Status', type: 'select', defaultValue: 'COOLING_OFF_LOCKED', options: ['COOLING_OFF_LOCKED', 'ACTIVE_DEEDED', 'RESCINDED_CAYMA', 'TRANSFERRED'] },
      { column: 'notary_yevmiye_no', label: 'Notary Yevmiye No', type: 'text' },
      { column: 'tapu_tescil_no', label: 'Tapu Tescil No', type: 'text' },
      { column: 'handwritten_ack_verified', label: '14-Day Ack Verified', type: 'boolean', defaultValue: 'false' },
    ],
  },
  ts_annual_usage_election: {
    key: 'ts_annual_usage_election',
    tableName: 'ts_annual_usage_election',
    pkColumn: 'election_id',
    orderByColumn: 'usage_year',
    fkPreset: 'TS_CONTRACT',
    readPermission: 'TS_INVENTORY_READ',
    writePermission: 'TS_DOMAIN_WRITE',
    fields: [
      { column: 'usage_year', label: 'Usage Year', type: 'number', required: true },
      { column: 'election_path', label: 'Election Path', type: 'select', required: true, defaultValue: 'SELF_STAY', options: ['SELF_STAY', 'GUEST_CERTIFICATE', 'RENTAL_POOL', 'CLUB_POINTS_DEPOSIT', 'RCI_EXCHANGE'] },
      { column: 'authorized_guest_name', label: 'Authorized Guest', type: 'text' },
      { column: 'authorized_guest_tckn', label: 'Guest TCKN / Passport', type: 'text' },
      { column: 'tri_party_mahsup_signed', label: 'Tri-Party Mahsup Signed', type: 'boolean', defaultValue: 'false' },
    ],
  },
  ts_club_points_ledger: {
    key: 'ts_club_points_ledger',
    tableName: 'ts_club_points_ledger',
    pkColumn: 'points_entry_id',
    orderByColumn: 'expires_on_date',
    fkPreset: 'OWNER_PROFILE',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'TS_INVENTORY_READ',
    writePermission: 'TS_DOMAIN_WRITE',
    fields: [
      { column: 'points_delta', label: 'Points Delta (+/-)', type: 'number', required: true, defaultValue: '1500' },
      { column: 'transaction_type', label: 'Transaction Type', type: 'select', required: true, defaultValue: 'DEPOSIT_EARN', options: ['DEPOSIT_EARN', 'STAY_REDEEM', 'EXPIRY_FORFEIT', 'TRANSFER_IN', 'BONUS_GRANT'] },
      { column: 'expires_on_date', label: 'Expires On', type: 'date', required: true },
    ],
  },
  rental_pool_consignment_payout: {
    key: 'rental_pool_consignment_payout',
    tableName: 'rental_pool_consignment_payout',
    pkColumn: 'payout_id',
    orderByColumn: 'fiscal_year',
    fkPreset: 'TS_CONTRACT_OWNER',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'TS_INVENTORY_READ',
    writePermission: 'TS_DOMAIN_WRITE',
    fields: [
      { column: 'fiscal_year', label: 'Fiscal Year', type: 'number', required: true, defaultValue: '2026' },
      { column: 'payout_tax_regime', label: 'Tax Regime', type: 'select', defaultValue: 'KDVK_17_4D_EXEMPT_STOPAJ_ONLY', options: ['KDVK_17_4D_EXEMPT_STOPAJ_ONLY', 'COMMERCIAL_VAT_INVOICED'] },
      { column: 'gross_room_revenue_try', label: 'Gross Revenue (TRY)', type: 'number', required: true, defaultValue: '60000' },
      { column: 'ota_agency_comm_try', label: 'OTA Comm (TRY)', type: 'number', required: true, defaultValue: '9000' },
      { column: 'hk_turnover_fee_try', label: 'HK Turnover (TRY)', type: 'number', required: true, defaultValue: '3000' },
      { column: 'operator_mgmt_share_try', label: 'Operator Share (TRY)', type: 'number', required: true, defaultValue: '12000' },
      { column: 'net_distributable_try', label: 'Net Distributable (TRY)', type: 'number', required: true, defaultValue: '36000' },
      { column: 'aidat_mahsup_offset_try', label: 'Aidat Mahsup (TRY)', type: 'number', defaultValue: '4000' },
      { column: 'gvk_stopaj_amount_try', label: 'GVK Stopaj (TRY)', type: 'number', defaultValue: '7200' },
      { column: 'net_bank_payout_try', label: 'Net Bank Payout (TRY)', type: 'number', required: true, defaultValue: '24800' },
    ],
  },
  ts_tapu_transfer_dossier: {
    key: 'ts_tapu_transfer_dossier',
    tableName: 'ts_tapu_transfer_dossier',
    pkColumn: 'transfer_id',
    orderByColumn: 'transfer_id',
    fkPreset: 'TS_TAPU_TRANSFER',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'TS_INVENTORY_READ',
    writePermission: 'TS_DOMAIN_WRITE',
    fields: [
      { column: 'ts_contract_id', label: 'Timeshare Contract', type: 'select', fkLookup: { tableKey: 'timeshare_deed_contract', valueColumn: 'ts_contract_id', labelColumn: 'contract_no' } },
      { column: 'seller_profile_id', label: 'Seller Profile', type: 'select', fkLookup: { tableKey: 'golden_profile', valueColumn: 'profile_id', labelColumn: 'last_name' } },
      { column: 'buyer_profile_id', label: 'Buyer Profile', type: 'select', fkLookup: { tableKey: 'golden_profile', valueColumn: 'profile_id', labelColumn: 'last_name' } },
      { column: 'webtapu_application_no', label: 'WebTapu App No', type: 'text', required: true },
      { column: 'gate1_cooling_matured', label: 'Gate 1: Cooling Matured', type: 'boolean', defaultValue: 'true' },
      { column: 'gate2_senet_zero_bal', label: 'Gate 2: Senet Zero Bal', type: 'boolean', defaultValue: 'true' },
      { column: 'gate3_aidat_borcu_yoktur', label: 'Gate 3: Aidat Borcu Yoktur', type: 'boolean', defaultValue: 'true' },
      { column: 'gate4_future_stays_moved', label: 'Gate 4: Future Stays Moved', type: 'boolean', defaultValue: 'false' },
    ],
  },
  hoa_general_assembly_proxy_vote: {
    key: 'hoa_general_assembly_proxy_vote',
    tableName: 'hoa_general_assembly_proxy_vote',
    pkColumn: 'assembly_vote_id',
    orderByColumn: 'assembly_date',
    fkPreset: 'OWNER_PROFILE',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'TS_INVENTORY_READ',
    writePermission: 'TS_DOMAIN_WRITE',
    fields: [
      { column: 'assembly_date', label: 'Assembly Date', type: 'date', required: true },
      { column: 'raw_share_votes', label: 'Raw Share Votes', type: 'number', required: true, defaultValue: '1' },
      { column: 'capped_effective_votes', label: 'Capped Effective Votes (KMK 31)', type: 'number', required: true, defaultValue: '1' },
      { column: 'ibra_conflict_excluded', label: 'İbra Conflict Excluded', type: 'boolean', defaultValue: 'false' },
    ],
  },
  ts_qa_and_commission_ledger: {
    key: 'ts_qa_and_commission_ledger',
    tableName: 'ts_qa_and_commission_ledger',
    pkColumn: 'comm_ledger_id',
    orderByColumn: 'comm_ledger_id',
    fkPreset: 'TS_CONTRACT_STAFF',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'TS_INVENTORY_READ',
    writePermission: 'TS_DOMAIN_WRITE',
    fields: [
      { column: 'recipient_role', label: 'Recipient Role', type: 'select', required: true, defaultValue: 'CLOSER', options: ['OPC_AGENT', 'LINER', 'CLOSER', 'SALES_MANAGER', 'QA_OFFICER'] },
      { column: 'commission_amount_try', label: 'Commission (TRY)', type: 'number', required: true, defaultValue: '12500' },
      { column: 'commission_state', label: 'State', type: 'select', defaultValue: 'LOCKED_IN_COOLING_OFF', options: ['LOCKED_IN_COOLING_OFF', 'MATURED_PAYABLE', 'PAID', 'CLAWBACK_CAYMA'] },
      { column: 'qa_10pt_script_passed', label: '10-Pt QA Script Passed', type: 'boolean', defaultValue: 'true' },
      { column: 'qa_recording_ref', label: 'QA Recording Ref', type: 'text' },
    ],
  },
  guest_concierge_request: {
    key: 'guest_concierge_request',
    tableName: 'guest_concierge_request',
    pkColumn: 'request_id',
    orderByColumn: 'sla_due_at',
    fkPreset: 'CONCIERGE_SLA',
    readPermission: 'FO_RESERVATION_READ',
    writePermission: 'CRM_DOMAIN_WRITE',
    fields: [
      { column: 'source_channel', label: 'Source Channel', type: 'select', required: true, defaultValue: 'SUPERAPP', options: ['SUPERAPP', 'WHATSAPP', 'FRONT_DESK', 'VIP_PRE_ARRIVAL', 'COMFORT_PULSE'] },
      { column: 'request_category', label: 'Category', type: 'select', required: true, defaultValue: 'CONCIERGE', options: ['CONCIERGE', 'VIP_AMENITY', 'SERVICE_RECOVERY', 'HOUSEKEEPING', 'ENGINEERING'] },
      { column: 'description_text', label: 'Request / Note', type: 'text', required: true },
      { column: 'request_status', label: 'Status', type: 'select', defaultValue: 'OPEN', options: ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'ESCALATED'] },
      { column: 'pulse_score_1to5', label: 'Pulse Score (1-5)', type: 'number' },
      { column: 'business_date', label: 'Business Date', type: 'date' },
    ],
  },
  lost_and_found_item: {
    key: 'lost_and_found_item',
    tableName: 'lost_and_found_item',
    pkColumn: 'found_item_id',
    orderByColumn: 'found_item_id',
    fkPreset: 'LOST_FOUND_STAFF',
    readPermission: 'CRM_DOMAIN_READ',
    writePermission: 'CRM_DOMAIN_WRITE',
    fields: [
      { column: 'found_zone_description', label: 'Found Zone / Item Description', type: 'text', required: true },
      { column: 'storage_bin_barcode', label: 'Storage Bin Barcode', type: 'text', required: true },
      { column: 'item_photo_uri', label: 'Photo Reference URI', type: 'text', required: true },
      { column: 'custody_status', label: 'Custody Status', type: 'select', defaultValue: 'IN_STORAGE', options: ['IN_STORAGE', 'MATCHED_OWNER', 'SHIPPED_COURIER', 'CLAIMED_IN_PERSON', 'DONATED_DISPOSED'] },
    ],
  },
  bell_luggage_custody_tag: {
    key: 'bell_luggage_custody_tag',
    tableName: 'bell_luggage_custody_tag',
    pkColumn: 'luggage_tag_id',
    orderByColumn: 'tagged_at',
    fkPreset: 'BELL_RESERVATION',
    readPermission: 'FO_RESERVATION_READ',
    writePermission: 'CRM_DOMAIN_WRITE',
    fields: [
      { column: 'bag_count', label: 'Bag Count', type: 'number', required: true, defaultValue: '2' },
      { column: 'holding_rack_slot', label: 'Holding Rack Slot', type: 'text', defaultValue: 'RACK-A01' },
      { column: 'luggage_stage', label: 'Stage', type: 'select', defaultValue: 'CURB_TAGGED_HOLDING', options: ['CURB_TAGGED_HOLDING', 'DISPATCHED_TO_BELLBOY', 'IN_TRANSIT', 'DELIVERED_TO_ROOM', 'STORED_LATE_DEPARTURE'] },
      { column: 'business_date', label: 'Business Date', type: 'date' },
    ],
  },
  kids_club_custody_session: {
    key: 'kids_club_custody_session',
    tableName: 'kids_club_custody_session',
    pkColumn: 'custody_session_id',
    orderByColumn: 'checked_in_at',
    fkPreset: 'KIDS_CUSTODY',
    readPermission: 'CRM_DOMAIN_READ',
    writePermission: 'CRM_DOMAIN_WRITE',
    fields: [
      { column: 'child_profile_id', label: 'Child Profile', type: 'select', fkLookup: { tableKey: 'golden_profile', valueColumn: 'profile_id', labelColumn: 'last_name' } },
      { column: 'drop_off_guardian_id', label: 'Guardian Profile', type: 'select', fkLookup: { tableKey: 'golden_profile', valueColumn: 'profile_id', labelColumn: 'last_name' } },
      { column: 'age_zone_code', label: 'Age Zone', type: 'select', required: true, defaultValue: 'MINI_4_7', options: ['BABY_0_3', 'MINI_4_7', 'MAXI_8_12', 'TEEN_13_16'] },
      { column: 'custody_state', label: 'Custody State', type: 'select', defaultValue: 'IN_CLUB_CUSTODY', options: ['IN_CLUB_CUSTODY', 'CHECKED_OUT_VERIFIED', 'EMERGENCY_CALLED'] },
    ],
  },
  activity_risk_waiver_log: {
    key: 'activity_risk_waiver_log',
    tableName: 'activity_risk_waiver_log',
    pkColumn: 'waiver_id',
    orderByColumn: 'signed_at',
    fkPreset: 'PARTICIPANT_PROFILE',
    hardDeleteForbidden: true,
    readPermission: 'CRM_DOMAIN_READ',
    writePermission: 'CRM_DOMAIN_WRITE',
    fields: [
      { column: 'participant_profile_id', label: 'Participant Profile', type: 'select', fkLookup: { tableKey: 'golden_profile', valueColumn: 'profile_id', labelColumn: 'last_name' } },
      { column: 'activity_code', label: 'Activity Code', type: 'select', required: true, defaultValue: 'ZIPLINE', options: ['ZIPLINE', 'ATV_SAFARI', 'HORSE_RIDING', 'CLIMBING_WALL', 'ARCHERY', 'FOREST_TREK'] },
      { column: 'completed_months_age', label: 'Age (Completed Months)', type: 'number', required: true, defaultValue: '300' },
      { column: 'participant_weight_kg', label: 'Weight (kg)', type: 'number', required: true, defaultValue: '72' },
      { column: 'signed_waiver_uri', label: 'Signed Waiver URI', type: 'text', required: true },
    ],
  },
  recreation_activity_and_babysitting_schedule: {
    key: 'recreation_activity_and_babysitting_schedule',
    tableName: 'recreation_activity_and_babysitting_schedule',
    pkColumn: 'schedule_id',
    orderByColumn: 'event_date',
    readPermission: 'SPA_SLOT_READ',
    writePermission: 'SPA_DOMAIN_WRITE',
    fields: [
      { column: 'schedule_type', label: 'Schedule Type', type: 'select', required: true, defaultValue: 'ENTERTAINMENT', options: ['ENTERTAINMENT', 'BABYSITTING', 'FITNESS_CLASS', 'KIDS_WORKSHOP'] },
      { column: 'activity_title', label: 'Activity / Session Title', type: 'text', required: true },
      { column: 'venue_or_room', label: 'Venue / Room', type: 'text', required: true },
      { column: 'assigned_staff_name', label: 'Assigned Staff', type: 'text', defaultValue: 'UNASSIGNED' },
      { column: 'event_date', label: 'Event Date', type: 'date', required: true },
      { column: 'time_slot_label', label: 'Time Slot', type: 'text', defaultValue: '10:00 - 11:00' },
      { column: 'capacity_or_pax', label: 'Capacity / Pax', type: 'number', defaultValue: '10' },
      { column: 'booking_status', label: 'Status', type: 'select', defaultValue: 'SCHEDULED', options: ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] },
    ],
  },
  recreation_rental_and_cabana_booking: {
    key: 'recreation_rental_and_cabana_booking',
    tableName: 'recreation_rental_and_cabana_booking',
    pkColumn: 'rental_booking_id',
    orderByColumn: 'rented_at',
    fkPreset: 'CREDENTIAL_PASS',
    readPermission: 'SPA_SLOT_READ',
    writePermission: 'SPA_DOMAIN_WRITE',
    fields: [
      { column: 'resource_type', label: 'Resource Type', type: 'select', required: true, defaultValue: 'CABANA_THERMAL', options: ['CABANA_THERMAL', 'E_BIKE_RENTAL', 'TENNIS_COURT', 'PADEL_COURT', 'BOWLING_LANE'] },
      { column: 'serialized_asset_barcode', label: 'Asset / Cabana Code', type: 'text' },
      { column: 'checkout_hold_active', label: 'Checkout Hold Active', type: 'boolean', defaultValue: 'true' },
    ],
  },
  spa_appointment_booking: {
    key: 'spa_appointment_booking',
    tableName: 'spa_appointment_booking',
    pkColumn: 'spa_booking_id',
    orderByColumn: 'appointment_start_ts',
    fkPreset: 'SPA_BOOKING',
    readPermission: 'SPA_SLOT_READ',
    writePermission: 'SPA_DOMAIN_WRITE',
    fields: [
      { column: 'cabin_id', label: 'Spa Cabin', type: 'select', fkLookup: { tableKey: 'spa_cabin_resource', valueColumn: 'cabin_id', labelColumn: 'cabin_code' } },
      { column: 'guest_profile_id', label: 'Guest Profile', type: 'select', fkLookup: { tableKey: 'golden_profile', valueColumn: 'profile_id', labelColumn: 'last_name' } },
      { column: 'appointment_date', label: 'Appointment Date', type: 'date', required: true },
      { column: 'service_duration_minutes', label: 'Duration (min)', type: 'number', defaultValue: '60' },
      { column: 'requires_thermal_refill', label: 'Thermal Refill Required', type: 'boolean', defaultValue: 'false' },
      { column: 'fatigue_points_score', label: 'Therapist Fatigue Pts', type: 'number', defaultValue: '2' },
      { column: 'health_intake_signed', label: 'Health Intake Signed', type: 'boolean', defaultValue: 'true' },
      { column: 'booking_status', label: 'Status', type: 'select', defaultValue: 'BOOKED', options: ['BOOKED', 'CHECKED_IN', 'IN_TREATMENT', 'COMPLETED', 'NO_SHOW', 'CANCELLED'] },
    ],
  },
  ftr_clinical_cure_session: {
    key: 'ftr_clinical_cure_session',
    tableName: 'ftr_clinical_cure_session',
    pkColumn: 'ftr_session_id',
    orderByColumn: 'ftr_session_id',
    fkPreset: 'FTR_CLINICAL',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'CLINIC_DOMAIN_READ',
    writePermission: 'SPA_DOMAIN_WRITE',
    fields: [
      { column: 'patient_profile_id', label: 'Patient Profile', type: 'select', fkLookup: { tableKey: 'golden_profile', valueColumn: 'profile_id', labelColumn: 'last_name' } },
      { column: 'routed_folio_window_id', label: 'Folio Window', type: 'select', fkLookup: { tableKey: 'folio_window', valueColumn: 'folio_window_id', labelColumn: 'window_purpose' } },
      { column: 'icd10_diagnosis_code', label: 'ICD-10 Diagnosis Code', type: 'text', required: true },
      { column: 'hbys_external_sync_ref', label: 'HBYS External Ref', type: 'text' },
      { column: 'pre_bp_systolic_mmhg', label: 'Pre-BP Systolic (mmHg)', type: 'number' },
      { column: 'post_bp_systolic_mmhg', label: 'Post-BP Systolic (mmHg)', type: 'number' },
      { column: 'patient_signature_uri', label: 'Consent Signature URI', type: 'text' },
    ],
  },
  folio_window: {
    key: 'folio_window',
    tableName: 'folio_window',
    pkColumn: 'folio_window_id',
    orderByColumn: 'window_number',
    fkPreset: 'SELLER_VKN',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'FIN_AUDIT_VERIFY',
    writePermission: 'FIN_DOMAIN_WRITE',
    fields: [
      { column: 'window_number', label: 'Window # (1-8)', type: 'number', required: true, defaultValue: '2' },
      { column: 'window_purpose', label: 'Window Purpose', type: 'select', required: true, defaultValue: 'ACCOMMODATION', options: ['ACCOMMODATION', 'INCIDENTALS', 'SPA_CLINIC', 'CORPORATE', 'AGENCY', 'HOA'] },
      { column: 'window_status', label: 'Status', type: 'select', defaultValue: 'OPEN', options: ['OPEN', 'SETTLED', 'LOCKED', 'VOID'] },
    ],
  },
  folio_ledger_entry: {
    key: 'folio_ledger_entry',
    tableName: 'folio_ledger_entry',
    pkColumn: 'entry_id',
    appendOnly: true,
    orderByColumn: 'occurred_at',
    fkPreset: 'FOLIO_LEDGER',
    readOnly: true,
    hardDeleteForbidden: true,
    readPermission: 'FIN_AUDIT_VERIFY',
    writePermission: 'FIN_REBATE_POST',
    fields: [
      { column: 'folio_window_id', label: 'Folio Window', type: 'select', fkLookup: { tableKey: 'folio_window', valueColumn: 'folio_window_id', labelColumn: 'window_purpose' } },
      { column: 'business_date', label: 'Business Date', type: 'date', required: true },
      { column: 'entry_direction', label: 'Direction (D/C)', type: 'select', required: true, defaultValue: 'D', options: ['D', 'C'] },
      { column: 'trx_code', label: 'Trx Code', type: 'text', required: true },
      { column: 'usali_schedule_code', label: 'USALI Code', type: 'text', required: true, defaultValue: 'SCH-1' },
      { column: 'logo_gl_account_code', label: 'Logo GL Code', type: 'text', required: true, defaultValue: '600.01' },
      { column: 'net_amount_try', label: 'Net (TRY)', type: 'number', required: true, defaultValue: '1000' },
      { column: 'kdv_rate_pct', label: 'KDV %', type: 'select', required: true, defaultValue: '10', options: ['0', '1', '10', '20'] },
      { column: 'kdv_amount_try', label: 'KDV (TRY)', type: 'number', required: true, defaultValue: '100' },
      { column: 'konaklama_tax_rate_pct', label: 'Konaklama %', type: 'select', defaultValue: '2', options: ['0', '1', '2'] },
      { column: 'konaklama_tax_amt_try', label: 'Konaklama (TRY)', type: 'number', defaultValue: '20' },
      { column: 'gross_amount_try', label: 'Gross (TRY)', type: 'number', required: true, defaultValue: '1120' },
      { column: 'fx_currency_code', label: 'Currency', type: 'select', defaultValue: 'TRY', options: ['TRY', 'EUR', 'USD'] },
      { column: 'fx_amount', label: 'FX Amount', type: 'number', required: true, defaultValue: '1120' },
      { column: 'description', label: 'Description', type: 'text' },
      { column: 'reference_no', label: 'Reference No', type: 'text' },
    ],
  },
  utility_sub_meter_reading: {
    key: 'utility_sub_meter_reading',
    tableName: 'utility_sub_meter_reading',
    pkColumn: 'reading_id',
    orderByColumn: 'business_date',
    fkPreset: 'HK_DEMIRBAS',
    hardDeleteForbidden: true,
    readPermission: 'ENG_DOMAIN_READ',
    writePermission: 'ENG_DOMAIN_WRITE',
    fields: [
      { column: 'meter_type', label: 'Meter Type', type: 'select', required: true, defaultValue: 'ELECTRICITY_KWH', options: ['ELECTRICITY_KWH', 'THERMAL_WATER_M3', 'DOMESTIC_WATER_M3', 'NATURAL_GAS_M3'] },
      { column: 'index_check_in', label: 'Index Start', type: 'number', required: true, defaultValue: '0' },
      { column: 'index_check_out', label: 'Index End', type: 'number' },
      { column: 'delta_kwh_consumed', label: 'Consumed Delta', type: 'number', defaultValue: '0' },
      { column: 'distributor_unit_cost', label: 'Unit Cost (TRY)', type: 'number', required: true, defaultValue: '4.5' },
      { column: 'business_date', label: 'Reading Date', type: 'date', required: true },
    ],
  },
  gift_card_stored_value_voucher: {
    key: 'gift_card_stored_value_voucher',
    tableName: 'gift_card_stored_value_voucher',
    pkColumn: 'voucher_id',
    orderByColumn: 'expires_on_date',
    fkPreset: 'VOUCHER',
    hardDeleteForbidden: true,
    readPermission: 'FIN_AUDIT_VERIFY',
    writePermission: 'FIN_DOMAIN_WRITE',
    workflowOwnedColumns: [
      { column: 'remaining_balance_try', onInsert: { kind: 'COPY_FROM', fromColumn: 'initial_amount_try' }, onUpdate: 'IMMUTABLE' },
      { column: 'initial_amount_try', onInsert: { kind: 'COPY_FROM', fromColumn: 'initial_amount_try' }, onUpdate: 'IMMUTABLE' },
    ],
    fields: [
      { column: 'voucher_code_qr', label: 'Voucher Code', type: 'text', required: true },
      { column: 'initial_amount_try', label: 'Initial Amount (TRY)', type: 'number', required: true },
      { column: 'remaining_balance_try', label: 'Balance (TRY)', type: 'number' },
      { column: 'expires_on_date', label: 'Expires On', type: 'date', required: true },
    ],
  },
  quality_dof_capa_case: {
    key: 'quality_dof_capa_case',
    tableName: 'quality_dof_capa_case',
    pkColumn: 'dof_id',
    orderByColumn: 'created_at',
    fkPreset: 'QUALITY',
    readPermission: 'ENG_DOMAIN_READ',
    writePermission: 'ENG_DOMAIN_WRITE',
    fields: [
      { column: 'dof_code', label: 'DOF Code', type: 'text', required: true },
      { column: 'department_no', label: 'Dept No', type: 'number', defaultValue: '1' },
      { column: 'target_entity_type', label: 'Entity Type', type: 'text', defaultValue: 'ROOM_UNIT' },
      { column: 'root_cause_hypothesis', label: 'Root Cause', type: 'text', required: true },
      { column: 'dof_status', label: 'Status', type: 'select', defaultValue: 'OPEN', options: ['OPEN', 'IN_PROGRESS', 'VERIFIED', 'CLOSED'] },
      { column: 'due_date', label: 'Due Date', type: 'date' },
    ],
  },
  transport_shuttle_manifest: {
    key: 'transport_shuttle_manifest',
    tableName: 'transport_shuttle_manifest',
    pkColumn: 'manifest_id',
    orderByColumn: 'scheduled_departure_ts',
    fkPreset: 'TRANSPORT',
    readPermission: 'CRM_DOMAIN_READ',
    writePermission: 'CRM_DOMAIN_WRITE',
    fields: [
      { column: 'transport_type', label: 'Type', type: 'select', required: true, defaultValue: 'AIRPORT_TRANSFER', options: ['AIRPORT_TRANSFER', 'STAFF_SHUTTLE', 'VIP_EXCURSION'] },
      { column: 'vehicle_plate', label: 'Vehicle Plate', type: 'text', required: true },
      { column: 'flight_number', label: 'Flight No', type: 'text' },
      { column: 'kumanya_lunchbox_count', label: 'Lunchboxes', type: 'number', defaultValue: '0' },
    ],
  },
  rms_rate_plan: {
    key: 'rms_rate_plan',
    tableName: 'rms_rate_plan',
    pkColumn: 'rate_plan_id',
    orderByColumn: 'rate_plan_code',
    fkPreset: 'RATE_PLAN',
    readPermission: 'RMS_DOMAIN_READ',
    writePermission: 'RMS_DOMAIN_WRITE',
    fields: [
      { column: 'rate_plan_code', label: 'Rate Plan Code', type: 'text', required: true },
      { column: 'rate_plan_name_tr', label: 'Rate Plan Name', type: 'text', required: true },
      { column: 'currency_code', label: 'Currency', type: 'select', defaultValue: 'TRY', options: ['TRY', 'EUR', 'USD'] },
      { column: 'derived_offset_pct', label: 'Offset %', type: 'number', defaultValue: '0' },
    ],
  },
  engineering_legionella_and_energy_log: {
    key: 'engineering_legionella_and_energy_log',
    tableName: 'engineering_legionella_and_energy_log',
    pkColumn: 'eng_log_id',
    orderByColumn: 'recorded_at',
    hardDeleteForbidden: true,
    readPermission: 'ENG_DOMAIN_READ',
    writePermission: 'ENG_DOMAIN_WRITE',
    fields: [
      { column: 'business_date', label: 'Date', type: 'date', required: true },
      { column: 'loop_type', label: 'Loop Type', type: 'select', required: true, defaultValue: 'THERMAL_HOT', options: ['THERMAL_HOT', 'DOMESTIC_HOT', 'COLD_POTABLE'] },
      { column: 'boiler_or_source_temp_c', label: 'Source Temp (C)', type: 'number', defaultValue: '62.0' },
      { column: 'return_loop_temp_c', label: 'Return Temp (C)', type: 'number', defaultValue: '55.0' },
      { column: 'electricity_kwh', label: 'Electricity (kWh)', type: 'number', defaultValue: '0' },
    ],
  },
};

function normalizeTenantUuid(tenantId: string): string {
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (uuidRe.test(tenantId)) return tenantId.toLowerCase();
  return toDeterministicUuid('tenant', tenantId);
}

async function ensureTenantCampus(
  client: DatabaseQueryClient,
  tenantUuid: string,
  rawTenantId: string,
): Promise<void> {
  const campusCode = `CMP-${tenantUuid.replace(/-/g, '').slice(0, 16).toUpperCase()}`;
  const todayIso = new Date().toISOString().slice(0, 10);
  await client.query(
    `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
     VALUES ($1::uuid, $2, $3, $4::date)
     ON CONFLICT (tenant_id) DO NOTHING`,
    [tenantUuid, campusCode, `Panoptes Campus (${rawTenantId})`, todayIso],
  );
}

const DOMAIN_UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function requireTenantVkn(
  client: DatabaseQueryClient,
  tenantUuid: string,
  explicitVknId?: unknown,
): Promise<string> {
  const raw = typeof explicitVknId === 'string' ? explicitVknId.trim() : '';
  if (raw) {
    if (!DOMAIN_UUID_REGEX.test(raw)) {
      throw new DomainCrudError('INVALID_SELLER_VKN_ID', 422, `Invalid seller_vkn_id UUID: ${raw}`);
    }
    const check = await client.query<{ vkn_id: string }>(
      `SELECT vkn_id::text FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid AND vkn_id = $2::uuid LIMIT 1`,
      [tenantUuid, raw.toLowerCase()],
    );
    if (!check.rows[0]?.vkn_id) {
      throw new DomainCrudError('TENANT_LEGAL_ENTITY_VKN_NOT_FOUND', 422, `Configured legal_entity_vkn ${raw} not found for tenant.`);
    }
    return check.rows[0].vkn_id;
  }
  const existing = await client.query<{ vkn_id: string }>(
    `SELECT vkn_id::text FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid ORDER BY created_at ASC LIMIT 1`,
    [tenantUuid],
  );
  if (existing.rows[0]?.vkn_id) return existing.rows[0].vkn_id;
  throw new DomainCrudError(
    'TENANT_LEGAL_ENTITY_VKN_NOT_CONFIGURED',
    422,
    'No legal_entity_vkn is configured for this tenant. Configure a real statutory legal entity VKN before creating records (D6).',
  );
}

async function requireStaffUser(
  client: DatabaseQueryClient,
  tenantUuid: string,
  auditCtx?: DomainCrudMutationContext,
  explicitUserId?: unknown,
  fieldName = 'staff_user_id',
): Promise<string> {
  const raw = typeof explicitUserId === 'string' ? explicitUserId.trim() : '';
  if (raw) {
    if (!DOMAIN_UUID_REGEX.test(raw)) {
      throw new DomainCrudError('INVALID_STAFF_USER_ID', 422, `Invalid ${fieldName} UUID: ${raw}`);
    }
    const uRes = await client.query<{ user_id: string }>(
      `SELECT user_id::text FROM public.iam_staff_user WHERE tenant_id = $1::uuid AND user_id = $2::uuid LIMIT 1`,
      [tenantUuid, raw.toLowerCase()],
    );
    if (uRes.rows[0]?.user_id) return uRes.rows[0].user_id;
    throw new DomainCrudError('STAFF_USER_NOT_FOUND', 422, `Staff user ${raw} (${fieldName}) not found for tenant.`);
  }
  if (auditCtx?.actorUserUuid && DOMAIN_UUID_REGEX.test(auditCtx.actorUserUuid)) {
    const uRes = await client.query<{ user_id: string }>(
      `SELECT user_id::text FROM public.iam_staff_user WHERE tenant_id = $1::uuid AND user_id = $2::uuid LIMIT 1`,
      [tenantUuid, auditCtx.actorUserUuid],
    );
    if (uRes.rows[0]?.user_id) return uRes.rows[0].user_id;
  }
  if (auditCtx?.actorId && auditCtx.actorId.trim()) {
    const uRes = await client.query<{ user_id: string }>(
      `SELECT user_id::text FROM public.iam_staff_user WHERE tenant_id = $1::uuid AND LOWER(username) = LOWER($2) LIMIT 1`,
      [tenantUuid, auditCtx.actorId.trim()],
    );
    if (uRes.rows[0]?.user_id) return uRes.rows[0].user_id;
  }
  throw new DomainCrudError(
    'STAFF_USER_REQUIRED',
    422,
    `Explicit authenticated ${fieldName} is required; synthetic system-admin user fabrication is forbidden (D6).`,
  );
}

async function requireExplicitProfileId(
  client: DatabaseQueryClient,
  tenantUuid: string,
  rawProfileId: unknown,
  fieldName: string,
): Promise<string> {
  const raw = typeof rawProfileId === 'string' ? rawProfileId.trim() : '';
  if (!raw || !DOMAIN_UUID_REGEX.test(raw)) {
    throw new DomainCrudError(
      'EXPLICIT_PROFILE_ID_REQUIRED',
      422,
      `Explicit valid UUID for '${fieldName}' is required; arbitrary LIMIT 1 guest/owner attachment is forbidden (D6).`,
    );
  }
  const existing = await client.query<{ profile_id: string }>(
    `SELECT profile_id::text FROM public.golden_profile WHERE tenant_id = $1::uuid AND profile_id = $2::uuid LIMIT 1`,
    [tenantUuid, raw.toLowerCase()],
  );
  if (!existing.rows[0]?.profile_id) {
    throw new DomainCrudError(
      'PROFILE_NOT_FOUND',
      422,
      `Profile '${raw}' (${fieldName}) does not exist for tenant.`,
    );
  }
  return existing.rows[0].profile_id;
}

async function requireExplicitCariId(
  client: DatabaseQueryClient,
  tenantUuid: string,
  rawCariId: unknown,
  fieldName: string,
): Promise<string> {
  const raw = typeof rawCariId === 'string' ? rawCariId.trim() : '';
  if (!raw || !DOMAIN_UUID_REGEX.test(raw)) {
    throw new DomainCrudError(
      'EXPLICIT_CARI_ID_REQUIRED',
      422,
      `Explicit valid UUID for '${fieldName}' is required; synthetic B2B cari fabrication is forbidden (D6).`,
    );
  }
  const existing = await client.query<{ cari_id: string }>(
    `SELECT cari_id::text FROM public.b2b_cari_account WHERE tenant_id = $1::uuid AND cari_id = $2::uuid LIMIT 1`,
    [tenantUuid, raw.toLowerCase()],
  );
  if (!existing.rows[0]?.cari_id) {
    throw new DomainCrudError(
      'CARI_ACCOUNT_NOT_FOUND',
      422,
      `B2B cari account '${raw}' (${fieldName}) does not exist for tenant.`,
    );
  }
  return existing.rows[0].cari_id;
}

async function requireExplicitEmployeeId(
  client: DatabaseQueryClient,
  tenantUuid: string,
  rawEmployeeId: unknown,
  fieldName = 'employee_id',
): Promise<string> {
  const raw = typeof rawEmployeeId === 'string' ? rawEmployeeId.trim() : '';
  if (!raw || !DOMAIN_UUID_REGEX.test(raw)) {
    throw new DomainCrudError(
      'EXPLICIT_EMPLOYEE_ID_REQUIRED',
      422,
      `Explicit valid UUID for '${fieldName}' is required; synthetic employee fabrication is forbidden (D6).`,
    );
  }
  const existing = await client.query<{ employee_id: string }>(
    `SELECT employee_id::text FROM public.hr_employee_operational_card WHERE tenant_id = $1::uuid AND employee_id = $2::uuid LIMIT 1`,
    [tenantUuid, raw.toLowerCase()],
  );
  if (!existing.rows[0]?.employee_id) {
    throw new DomainCrudError(
      'EMPLOYEE_NOT_FOUND',
      422,
      `Employee '${raw}' (${fieldName}) does not exist for tenant.`,
    );
  }
  return existing.rows[0].employee_id;
}

async function requireExplicitReservationId(
  client: DatabaseQueryClient,
  tenantUuid: string,
  rawReservationId: unknown,
  fieldName = 'reservation_id',
): Promise<string> {
  const raw = typeof rawReservationId === 'string' ? rawReservationId.trim() : '';
  if (!raw || !DOMAIN_UUID_REGEX.test(raw)) {
    throw new DomainCrudError(
      'EXPLICIT_RESERVATION_ID_REQUIRED',
      422,
      `Explicit valid UUID for '${fieldName}' is required; arbitrary LIMIT 1 reservation attachment is forbidden (D6).`,
    );
  }
  const existing = await client.query<{ reservation_id: string }>(
    `SELECT reservation_id::text FROM public.reservation_master WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid LIMIT 1`,
    [tenantUuid, raw.toLowerCase()],
  );
  if (!existing.rows[0]?.reservation_id) {
    throw new DomainCrudError(
      'RESERVATION_NOT_FOUND',
      422,
      `Reservation '${raw}' (${fieldName}) does not exist for tenant.`,
    );
  }
  return existing.rows[0].reservation_id;
}

async function requireConfiguredPackageAndPolicy(
  client: DatabaseQueryClient,
  tenantUuid: string,
  payload: Record<string, unknown>,
): Promise<{ packageId: string; cancelPolicyId: string }> {
  const rawPkg = typeof payload['package_id'] === 'string' ? payload['package_id'].trim() : '';
  let packageId = '';
  if (rawPkg && DOMAIN_UUID_REGEX.test(rawPkg)) {
    const pkgRes = await client.query<{ package_id: string }>(
      `SELECT package_id::text FROM public.package_wrapper WHERE tenant_id = $1::uuid AND package_id = $2::uuid LIMIT 1`,
      [tenantUuid, rawPkg.toLowerCase()],
    );
    packageId = pkgRes.rows[0]?.package_id ?? '';
  } else {
    const pkgRes = await client.query<{ package_id: string }>(
      `SELECT package_id::text FROM public.package_wrapper WHERE tenant_id = $1::uuid LIMIT 1`,
      [tenantUuid],
    );
    packageId = pkgRes.rows[0]?.package_id ?? '';
  }
  if (!packageId) {
    throw new DomainCrudError(
      'PACKAGE_WRAPPER_NOT_CONFIGURED',
      422,
      'No package_wrapper is configured for this tenant. Configure a package_wrapper before creating rate plans (D6).',
    );
  }
  const rawPol = typeof payload['cancel_policy_id'] === 'string' ? payload['cancel_policy_id'].trim() : '';
  let cancelPolicyId = '';
  if (rawPol && DOMAIN_UUID_REGEX.test(rawPol)) {
    const polRes = await client.query<{ policy_id: string }>(
      `SELECT policy_id::text FROM public.cancellation_deposit_policy WHERE tenant_id = $1::uuid AND policy_id = $2::uuid LIMIT 1`,
      [tenantUuid, rawPol.toLowerCase()],
    );
    cancelPolicyId = polRes.rows[0]?.policy_id ?? '';
  } else {
    const polRes = await client.query<{ policy_id: string }>(
      `SELECT policy_id::text FROM public.cancellation_deposit_policy WHERE tenant_id = $1::uuid LIMIT 1`,
      [tenantUuid],
    );
    cancelPolicyId = polRes.rows[0]?.policy_id ?? '';
  }
  if (!cancelPolicyId) {
    throw new DomainCrudError(
      'CANCELLATION_POLICY_NOT_CONFIGURED',
      422,
      'No cancellation_deposit_policy is configured for this tenant. Configure a cancellation policy before creating rate plans (D6).',
    );
  }
  return { packageId, cancelPolicyId };
}

function resolveRowPkString(def: DomainTableDefinition, row: Record<string, unknown>, fallbackId?: string): string {
  if (def.compositePk && def.compositePk.length > 0) {
    return def.compositePk.map((p) => String(row[p.column] ?? '')).join('::');
  }
  const v = row[def.pkColumn];
  if (v !== undefined && v !== null) return String(v);
  return fallbackId ?? 'UNKNOWN';
}

async function resolveAuditActorUuidTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  auditCtx?: DomainCrudMutationContext,
): Promise<string> {
  return requireStaffUser(client, tenantUuid, auditCtx, undefined, 'audit_actor_user_id');
}

async function appendDomainCrudAuditEventTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  input: {
    readonly actionType: 'DOMAIN_CRUD_INSERT' | 'DOMAIN_CRUD_UPDATE' | 'DOMAIN_CRUD_SOFT_CANCEL';
    readonly def: DomainTableDefinition;
    readonly recordPk: string;
    readonly diffPayload: Record<string, unknown>;
    readonly auditCtx?: DomainCrudMutationContext | undefined;
  },
): Promise<void> {
  await ensureTenantCampus(client, tenantUuid, tenantUuid);
  const [vknId, actorUserId] = await Promise.all([
    requireTenantVkn(client, tenantUuid),
    resolveAuditActorUuidTx(client, tenantUuid, input.auditCtx),
  ]);
  const campusRes = await client.query<{ current_business_date: string }>(
    `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS current_business_date
       FROM public.resort_tenant_campus
      WHERE tenant_id = $1::uuid
      LIMIT 1`,
    [tenantUuid],
  );
  const businessDate = campusRes.rows[0]?.current_business_date ?? new Date().toISOString().slice(0, 10);

  await client.query(
    `SELECT pg_advisory_xact_lock(hashtext('audit:' || $1::text || ':DOMAIN_CRUD:3'))`,
    [tenantUuid],
  );
  const prevRes = await client.query<{ event_sha256: string; max_seq: string }>(
    `SELECT event_sha256, COALESCE(shard_seq_no, 0)::text AS max_seq
       FROM public.audit_trail_events
      WHERE tenant_id = $1::uuid
        AND origin_node = 'DOMAIN_CRUD'
        AND shard_id = 3
      ORDER BY shard_seq_no DESC
      LIMIT 1`,
    [tenantUuid],
  );
  const prevHash = (prevRes.rows[0]?.event_sha256 ?? '0'.repeat(64)).trim().padEnd(64, '0').slice(0, 64);
  const nextSeq = Number(prevRes.rows[0]?.max_seq ?? '0') + 1;
  const eventUuid = crypto.randomUUID();
  const aggregateUuid = DOMAIN_UUID_REGEX.test(input.recordPk)
    ? input.recordPk.toLowerCase()
    : toDeterministicUuid(`domain_row:${input.def.tableName}`, input.recordPk);
  const fullDiffPayload = {
    tableKey: input.def.key,
    tableName: input.def.tableName,
    recordPk: input.recordPk,
    actorId: input.auditCtx?.actorId ?? null,
    ...input.diffPayload,
  };
  const diffJson = JSON.stringify(fullDiffPayload);
  const eventSha256 = crypto
    .createHash('sha256')
    .update(`${prevHash}|${eventUuid}|${input.actionType}|${aggregateUuid}|${diffJson}`)
    .digest('hex');

  const deptCode = input.def.readPermission.split('_')[0]?.slice(0, 8) || 'DOM';
  const screenCode = (input.auditCtx?.screenCode ?? 'DOMAIN_CRUD').slice(0, 16);
  const aggregateType = input.def.tableName.slice(0, 32);
  const reasonCode = (input.auditCtx?.reasonCode ?? input.actionType).slice(0, 32);

  await client.query(
    `INSERT INTO public.audit_trail_events (
       event_uuid, tenant_id, seller_vkn_id, origin_node, shard_id, shard_seq_no,
       occurred_at, business_date, actor_user_id, department_code, screen_code,
       action_type, aggregate_type, aggregate_id, public_diff_jsonb, reason_code,
       prev_event_sha256, event_sha256
     ) VALUES (
       $1::uuid, $2::uuid, $3::uuid, 'DOMAIN_CRUD', 3, $4,
       NOW(), $5::date, $6::uuid, $7, $8,
       $9, $10, $11::uuid, $12::jsonb, $13,
       $14, $15
     )`,
    [
      eventUuid,
      tenantUuid,
      vknId,
      nextSeq,
      businessDate,
      actorUserId,
      deptCode,
      screenCode,
      input.actionType,
      aggregateType,
      aggregateUuid,
      diffJson,
      reasonCode,
      prevHash,
      eventSha256,
    ],
  );
}

export class DynamicDomainTableRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async listRows(
    tenantId: string,
    tableKey: string,
    limit = 100,
  ): Promise<Record<string, unknown>[]> {
    const def = DYNAMIC_DOMAIN_TABLE_REGISTRY[tableKey];
    if (!def) {
      throw new DomainCrudError('UNKNOWN_DOMAIN_TABLE_KEY', 404, `Unknown domain table key: ${tableKey}`);
    }
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<Record<string, unknown>>(
        `SELECT * FROM public.${def.tableName}
         WHERE tenant_id = $1::uuid
         ORDER BY ${def.orderByColumn} DESC
         LIMIT $2`,
        [tenantUuid, Math.min(Math.max(1, limit), 500)],
      );
      return res.rows;
    });
  }

  public async insertRow(
    tenantId: string,
    tableKey: string,
    payload: Record<string, unknown>,
    auditCtx?: DomainCrudMutationContext,
  ): Promise<Record<string, unknown>> {
    const def = DYNAMIC_DOMAIN_TABLE_REGISTRY[tableKey];
    if (!def) {
      throw new DomainCrudError('UNKNOWN_DOMAIN_TABLE_KEY', 404, `Unknown domain table key: ${tableKey}`);
    }
    if (def.readOnly) {
      throw new DomainCrudError(
        'USE_DOMAIN_WORKFLOW_ENDPOINT',
        403,
        def.tableName === 'timeshare_deed_contract'
          ? `Table '${def.tableName}' is read-only through generic CRUD; use the canonical Maker-Checker origination endpoint POST /api/timeshare/contracts.`
          : `Table '${def.tableName}' is read-only through generic CRUD; use its dedicated domain workflow endpoint.`,
      );
    }
    const tenantUuid = normalizeTenantUuid(tenantId);
    const todayIso = new Date().toISOString().slice(0, 10);

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      await ensureTenantCampus(client, tenantUuid, tenantId);

      const pkIsField = def.fields.some((f) => f.column === def.pkColumn);
      const cols: string[] = pkIsField ? ['tenant_id'] : [def.pkColumn, 'tenant_id'];
      const vals: unknown[] = pkIsField ? [tenantUuid] : [crypto.randomUUID(), tenantUuid];

      for (const field of def.fields) {
        const raw = payload[field.column];
        if (raw === undefined || raw === null || raw === '') {
          if (field.type === 'date' && field.required) {
            cols.push(field.column);
            vals.push(todayIso);
          } else if (field.defaultValue !== undefined) {
            cols.push(field.column);
            vals.push(field.type === 'number' ? Number(field.defaultValue) : field.defaultValue);
          } else if (field.required) {
            throw new DomainCrudError('MISSING_REQUIRED_FIELD', 422, `MISSING_REQUIRED_FIELD: ${field.column}`);
          }
          continue;
        }
        cols.push(field.column);
        if (field.type === 'number') {
          vals.push(Number(raw));
        } else if (field.type === 'boolean') {
          vals.push(raw === true || raw === 'true' || raw === '1');
        } else {
          vals.push(String(raw).trim());
        }
      }

      const pushIfMissing = (col: string, val: unknown): void => {
        if (!cols.includes(col)) {
          cols.push(col);
          vals.push(val);
        }
      };

      // W7-05.4: Enforce workflow-owned columns on INSERT (overwrite client input)
      if (def.workflowOwnedColumns && def.workflowOwnedColumns.length > 0) {
        const setOrPushCol = (col: string, val: unknown): void => {
          const existingIdx = cols.indexOf(col);
          if (existingIdx >= 0) {
            vals[existingIdx] = val;
          } else {
            cols.push(col);
            vals.push(val);
          }
        };
        for (const rule of def.workflowOwnedColumns) {
          if (rule.onInsert.kind === 'ZERO') {
            setOrPushCol(rule.column, 0);
          } else if (rule.onInsert.kind === 'FIELD_DEFAULT') {
            const fieldSpec = def.fields.find((f) => f.column === rule.column);
            if (!fieldSpec || fieldSpec.defaultValue === undefined) {
              throw new DomainCrudError(
                'WORKFLOW_OWNED_DEFAULT_MISSING',
                500,
                `Workflow-owned column '${rule.column}' on '${def.tableName}' has no defaultValue configured.`,
              );
            }
            const defaultVal =
              fieldSpec.type === 'number'
                ? Number(fieldSpec.defaultValue)
                : fieldSpec.type === 'boolean'
                  ? fieldSpec.defaultValue === 'true' || fieldSpec.defaultValue === '1'
                  : fieldSpec.defaultValue;
            setOrPushCol(rule.column, defaultVal);
          } else if (rule.onInsert.kind === 'COPY_FROM') {
            const fromIdx = cols.indexOf(rule.onInsert.fromColumn);
            if (fromIdx < 0) {
              throw new DomainCrudError(
                'MISSING_REQUIRED_FIELD',
                400,
                `Missing required source column '${rule.onInsert.fromColumn}' for '${rule.column}'.`,
              );
            }
            setOrPushCol(rule.column, vals[fromIdx]);
          }
        }
      }

      // Satisfy required non-UI canonical FK / audit columns cleanly (never fabricating synthetic entities or LIMIT 1 people)
      if (def.tableName === 'hr_employee_operational_card') {
        const rawBirthDate = typeof payload['birth_date'] === 'string' ? payload['birth_date'].trim() : '';
        if (!rawBirthDate || !/^\d{4}-\d{2}-\d{2}$/.test(rawBirthDate)) {
          throw new DomainCrudError(
            'MISSING_REQUIRED_FIELD',
            422,
            'Explicit birth_date (YYYY-MM-DD) is required for hr_employee_operational_card (D6).',
          );
        }
        const rawSgk = typeof payload['sgk_ise_giris_bildirge'] === 'string' ? payload['sgk_ise_giris_bildirge'].trim() : '';
        if (!rawSgk) {
          throw new DomainCrudError(
            'MISSING_REQUIRED_FIELD',
            422,
            'Explicit sgk_ise_giris_bildirge reference is required for hr_employee_operational_card (D6).',
          );
        }
        pushIfMissing('sgk_ise_giris_bildirge', rawSgk);
        pushIfMissing('birth_date', rawBirthDate);
        pushIfMissing('mifare_pdks_badge_uid', typeof payload['mifare_pdks_badge_uid'] === 'string' && payload['mifare_pdks_badge_uid'].trim()
          ? payload['mifare_pdks_badge_uid'].trim()
          : `MIFARE-${crypto.randomUUID().slice(0, 8)}`);
      } else if (def.fkPreset === 'EMPLOYEE') {
        const empId = await requireExplicitEmployeeId(client, tenantUuid, payload['employee_id']);
        pushIfMissing('employee_id', empId);
        if (def.tableName === 'hr_shift_roster_assignment') {
          const shiftDate = String(payload['shift_date'] || todayIso);
          pushIfMissing('shift_start_ts', `${shiftDate}T08:00:00Z`);
          pushIfMissing('shift_end_ts', `${shiftDate}T16:00:00Z`);
        }
      } else if (def.fkPreset === 'GOP') {
        const [cariId, profileId] = await Promise.all([
          requireExplicitCariId(client, tenantUuid, payload['insurer_cari_id'], 'insurer_cari_id'),
          requireExplicitProfileId(client, tenantUuid, payload['patient_profile_id'], 'patient_profile_id'),
        ]);
        pushIfMissing('insurer_cari_id', cariId);
        pushIfMissing('patient_profile_id', profileId);
      } else if (def.fkPreset === 'GATE') {
        const purgeDate = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);
        cols.push('kvkk_purge_after_date');
        vals.push(purgeDate);
      } else if (def.fkPreset === 'WATER') {
        const userId = await requireStaffUser(client, tenantUuid, auditCtx, payload['tested_by_user_id'], 'tested_by_user_id');
        pushIfMissing('tested_by_user_id', userId);
      } else if (def.fkPreset === 'VOUCHER') {
        const vknId = await requireTenantVkn(client, tenantUuid, payload['seller_vkn_id']);
        pushIfMissing('seller_vkn_id', vknId);
      } else if (def.fkPreset === 'QUALITY') {
        const userId = await requireStaffUser(client, tenantUuid, auditCtx, payload['owner_user_id'], 'owner_user_id');
        pushIfMissing('owner_user_id', userId);
        if (!cols.includes('due_date')) {
          cols.push('due_date');
          vals.push(new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
        }
      } else if (def.fkPreset === 'TRANSPORT') {
        cols.push('scheduled_departure_ts');
        vals.push(new Date(Date.now() + 3600000).toISOString());
      } else if (def.fkPreset === 'RATE_PLAN') {
        const { packageId, cancelPolicyId } = await requireConfiguredPackageAndPolicy(client, tenantUuid, payload);
        pushIfMissing('package_id', packageId);
        pushIfMissing('cancel_policy_id', cancelPolicyId);
      } else if (def.fkPreset === 'POS_PROFIT_CENTER' || def.fkPreset === 'CASHIER_SHIFT') {
        const explicitPc = typeof payload['profit_center_id'] === 'string' ? payload['profit_center_id'].trim() : '';
        let pcId = '';
        if (explicitPc && DOMAIN_UUID_REGEX.test(explicitPc)) {
          const pcRes = await client.query<{ profit_center_id: string }>(
            `SELECT profit_center_id::text FROM public.profit_center_facility WHERE tenant_id = $1::uuid AND profit_center_id = $2::uuid LIMIT 1`,
            [tenantUuid, explicitPc.toLowerCase()],
          );
          pcId = pcRes.rows[0]?.profit_center_id ?? '';
        } else {
          const pcRes = await client.query<{ profit_center_id: string }>(
            `SELECT profit_center_id::text FROM public.profit_center_facility WHERE tenant_id = $1::uuid LIMIT 1`,
            [tenantUuid],
          );
          pcId = pcRes.rows[0]?.profit_center_id ?? '';
        }
        if (!pcId) {
          throw new DomainCrudError(
            'PROFIT_CENTER_NOT_CONFIGURED',
            422,
            'No profit_center_facility is configured for this tenant. Configure a real profit center first (D6).',
          );
        }
        pushIfMissing('profit_center_id', pcId);
        if (def.fkPreset === 'CASHIER_SHIFT') {
          const staffId = await requireStaffUser(client, tenantUuid, auditCtx, payload['cashier_user_id'], 'cashier_user_id');
          pushIfMissing('cashier_user_id', staffId);
        }
        if (def.tableName === 'pos_menu_plu_item') {
          pushIfMissing('alcohol_regulatory_class', 'NON_ALCOHOLIC');
          pushIfMissing('is_alcoholic_beverage', false);
          pushIfMissing('ai_package_included', false);
        }
      } else if (def.fkPreset === 'TS_PERIOD') {
        const blkRes = await client.query<{ block_id: string }>(
          `SELECT block_id::text FROM public.campus_building_block WHERE tenant_id = $1::uuid LIMIT 1`,
          [tenantUuid],
        );
        const blockId = blkRes.rows[0]?.block_id;
        if (!blockId) {
          throw new DomainCrudError(
            'BUILDING_BLOCK_NOT_CONFIGURED',
            422,
            'No campus_building_block is configured for this tenant (D6).',
          );
        }
        pushIfMissing('block_id', blockId);
      } else if (def.fkPreset === 'OPC_TOUR') {
        const profileId = await requireExplicitProfileId(client, tenantUuid, payload['prospect_profile_id'], 'prospect_profile_id');
        const staffId = await requireStaffUser(client, tenantUuid, auditCtx, payload['opc_agent_user_id'], 'opc_agent_user_id');
        pushIfMissing('prospect_profile_id', profileId);
        pushIfMissing('opc_agent_user_id', staffId);
      } else if (def.fkPreset === 'HOA_BUDGET') {
        const vknId = await requireTenantVkn(client, tenantUuid, payload['hoa_vkn_id']);
        pushIfMissing('hoa_vkn_id', vknId);
      } else if (def.fkPreset === 'TS_CONTRACT' || def.fkPreset === 'HOA_AIDAT') {
        if (!cols.includes('ts_contract_id')) {
          throw new DomainCrudError(
            'EXPLICIT_TIMESHARE_CONTRACT_REQUIRED',
            422,
            'Explicit ts_contract_id UUID is required (LIMIT 1 fallback forbidden).',
          );
        }
        if (def.fkPreset === 'HOA_AIDAT' && !cols.includes('budget_project_id')) {
          throw new DomainCrudError(
            'EXPLICIT_HOA_BUDGET_PROJECT_REQUIRED',
            422,
            'Explicit budget_project_id UUID is required (LIMIT 1 fallback forbidden).',
          );
        }
      } else if (def.fkPreset === 'RETAIL_LEASE') {
        const cariId = await requireExplicitCariId(client, tenantUuid, payload['tenant_cari_id'], 'tenant_cari_id');
        const rawUnitId = typeof payload['shop_unit_id'] === 'string' ? payload['shop_unit_id'].trim() : '';
        if (!rawUnitId || !DOMAIN_UUID_REGEX.test(rawUnitId)) {
          throw new DomainCrudError(
            'EXPLICIT_UNIT_ID_REQUIRED',
            422,
            'Explicit shop_unit_id UUID is required for retail lease (LIMIT 1 fallback forbidden).',
          );
        }
        pushIfMissing('tenant_cari_id', cariId);
        pushIfMissing('shop_unit_id', rawUnitId.toLowerCase());
      } else if (def.fkPreset === 'CREDENTIAL_PASS') {
        const profileId = await requireExplicitProfileId(client, tenantUuid, payload['holder_profile_id'], 'holder_profile_id');
        pushIfMissing('holder_profile_id', profileId);
      } else if (def.fkPreset === 'MAKER_CHECKER') {
        const staffId = await requireStaffUser(client, tenantUuid, auditCtx, payload['maker_user_id'], 'maker_user_id');
        pushIfMissing('target_aggregate_id', crypto.randomUUID());
        pushIfMissing('maker_user_id', staffId);
        pushIfMissing('before_state_jsonb', '{}');
        pushIfMissing('proposed_after_jsonb', '{}');
      } else if (def.fkPreset === 'SHIFT_TERMINAL') {
        const thumbprint = crypto.createHash('sha256').update(`${tenantUuid}:${Date.now()}:${crypto.randomBytes(16).toString('hex')}`).digest('hex');
        pushIfMissing('mtls_cert_thumbprint', thumbprint);
      } else if (def.fkPreset === 'ADMIN_POLICY') {
        const staffId = await requireStaffUser(client, tenantUuid, auditCtx, payload['updated_by_user_id'], 'updated_by_user_id');
        pushIfMissing('updated_by_user_id', staffId);
        pushIfMissing('action_payload_jsonb', '{}');
      } else if (def.fkPreset === 'SHIFT_HANDOVER') {
        const staffId = await requireStaffUser(client, tenantUuid, auditCtx, payload['outgoing_user_id'], 'outgoing_user_id');
        pushIfMissing('outgoing_user_id', staffId);
      } else if (def.fkPreset === 'GROUP_BLOCK') {
        const cariId = await requireExplicitCariId(client, tenantUuid, payload['organizer_cari_id'], 'organizer_cari_id');
        pushIfMissing('organizer_cari_id', cariId);
      } else if (def.fkPreset === 'PAY_BY_LINK') {
        const resId = await requireExplicitReservationId(client, tenantUuid, payload['reservation_id']);
        pushIfMissing('reservation_id', resId);
        pushIfMissing('hold_generation_token', crypto.randomUUID());
        pushIfMissing('expires_at', new Date(Date.now() + 86400000).toISOString());
      } else if (def.fkPreset === 'B2B_CONTRACT' || def.fkPreset === 'CORP_RATE') {
        const cariId = await requireExplicitCariId(client, tenantUuid, payload['cari_id'], 'cari_id');
        const rawRpId = typeof payload['rate_plan_id'] === 'string' ? payload['rate_plan_id'].trim() : '';
        if (!rawRpId || !DOMAIN_UUID_REGEX.test(rawRpId)) {
          throw new DomainCrudError(
            'EXPLICIT_RATE_PLAN_ID_REQUIRED',
            422,
            'Explicit rate_plan_id UUID is required for B2B/corporate contract (LIMIT 1 fallback forbidden).',
          );
        }
        pushIfMissing('cari_id', cariId);
        pushIfMissing('rate_plan_id', rawRpId.toLowerCase());
        if (def.fkPreset === 'B2B_CONTRACT') {
          pushIfMissing('market_nationality_codes', ['TR']);
        }
      } else if (def.fkPreset === 'B2B_CONTRACT_CHILD' || def.fkPreset === 'B2B_ALLOTMENT') {
        if (!cols.includes('to_contract_id')) {
          throw new DomainCrudError(
            'EXPLICIT_TOUR_OPERATOR_CONTRACT_REQUIRED',
            422,
            'Explicit to_contract_id UUID is required (LIMIT 1 fallback forbidden).',
          );
        }
        if (def.fkPreset === 'B2B_ALLOTMENT' && !cols.includes('category_id')) {
          throw new DomainCrudError(
            'EXPLICIT_UNIT_CATEGORY_REQUIRED',
            422,
            'Explicit category_id UUID is required for allotment (LIMIT 1 fallback forbidden).',
          );
        }
      } else if (def.fkPreset === 'BEO_EVENT') {
        const rawSpaceId = typeof payload['space_id'] === 'string' ? payload['space_id'].trim() : '';
        if (!rawSpaceId || !DOMAIN_UUID_REGEX.test(rawSpaceId)) {
          throw new DomainCrudError(
            'EXPLICIT_FUNCTION_SPACE_REQUIRED',
            422,
            'Explicit space_id UUID is required for BEO event (LIMIT 1 fallback forbidden).',
          );
        }
        const evDate = String(payload['event_date'] || todayIso).slice(0, 10);
        const evStart = Date.parse(`${evDate}T09:00:00.000Z`);
        const baseEvMs = Number.isFinite(evStart) ? evStart : Date.now();
        pushIfMissing('space_id', rawSpaceId.toLowerCase());
        pushIfMissing('event_start_ts', new Date(baseEvMs).toISOString());
        pushIfMissing('event_end_ts', new Date(baseEvMs + 4 * 3600000).toISOString());
        pushIfMissing('setup_buffer_range', '30m/30m');
      } else if (def.fkPreset === 'E_DOC_INVOICE') {
        throw new DomainCrudError(
          'E_DOCUMENT_INVOICE_READ_ONLY',
          403,
          'E_DOCUMENT_INVOICE_READ_ONLY: Legal e-document invoices and GİB ETTN UUIDs are issued exclusively via Logo ERP (Decision D7).',
        );
      } else if (def.fkPreset === 'AR_SETTLEMENT') {
        const cariId = await requireExplicitCariId(client, tenantUuid, payload['cari_id'], 'cari_id');
        const rawInvId = typeof payload['invoice_id'] === 'string' ? payload['invoice_id'].trim() : '';
        if (!rawInvId || !DOMAIN_UUID_REGEX.test(rawInvId)) {
          throw new DomainCrudError(
            'EXPLICIT_INVOICE_ID_REQUIRED',
            422,
            'Explicit invoice_id UUID is required for AR settlement (LIMIT 1 fallback forbidden).',
          );
        }
        pushIfMissing('cari_id', cariId);
        pushIfMissing('invoice_id', rawInvId.toLowerCase());
        cols.push('logo_bank_voucher_ref', 'pro_rata_kdv_01_try', 'pro_rata_kdv_10_try', 'pro_rata_kdv_20_try', 'exempt_00_try', 'konaklama_vergisi_excluded_try', 'kur_farki_settlement_mode');
        vals.push(1, 0, 0, 0, 0, 0, 'STANDARD');
      } else if (def.fkPreset === 'WMS_REQUISITION' || def.fkPreset === 'WMS_LOT') {
        const dRes = await client.query<{ depot_id: string }>(`SELECT depot_id::text FROM public.wms_depot_location WHERE tenant_id = $1::uuid LIMIT 1`, [tenantUuid]);
        const depotId = dRes.rows[0]?.depot_id;
        if (!depotId) throw new DomainCrudError('NO_WMS_DEPOT_CONFIGURED', 422, 'No WMS depot location is configured for tenant.');
        if (def.fkPreset === 'WMS_REQUISITION') {
          pushIfMissing('target_depot_id', depotId);
        } else {
          const sRes = await client.query<{ sku_id: string }>(`SELECT sku_id::text FROM public.wms_sku_master WHERE tenant_id = $1::uuid LIMIT 1`, [tenantUuid]);
          const skuId = sRes.rows[0]?.sku_id;
          if (!skuId) throw new DomainCrudError('NO_WMS_SKU_CONFIGURED_FOR_LOT', 422, 'No WMS SKU master is configured for tenant.');
          pushIfMissing('depot_id', depotId);
          pushIfMissing('sku_id', skuId);
          pushIfMissing('lot_allergen_mask', '00000000000000');
        }
      } else if (def.fkPreset === 'WMS_RFQ') {
        const cariId = await requireExplicitCariId(client, tenantUuid, payload['vendor_1_cari_id'] ?? payload['selected_vendor_cari_id'], 'vendor_1_cari_id');
        const rawSkuId = typeof payload['sku_id'] === 'string' ? payload['sku_id'].trim() : '';
        if (!rawSkuId || !DOMAIN_UUID_REGEX.test(rawSkuId)) {
          throw new DomainCrudError('EXPLICIT_SKU_ID_REQUIRED', 422, 'Explicit sku_id UUID is required for WMS RFQ.');
        }
        pushIfMissing('sku_id', rawSkuId.toLowerCase());
        pushIfMissing('vendor_1_cari_id', cariId);
        pushIfMissing('selected_vendor_cari_id', cariId);
      } else if (def.fkPreset === 'WMS_RECEIVING' || def.fkPreset === 'WMS_THREE_WAY') {
        const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        const explicitPoId = typeof payload['po_id'] === 'string' ? payload['po_id'].trim() : '';
        if (!explicitPoId || !uuidPattern.test(explicitPoId)) {
          throw new DomainCrudError(
            'INVALID_INPUT',
            400,
            'EXPLICIT_PO_ID_REQUIRED: Purchase Order UUID (po_id) must be explicitly provided for receiving/3-way match inserts (LIMIT 1 fallback forbidden).',
          );
        }
        const poCheckRes = await client.query<{ po_id: string }>(
          `SELECT po_id::text FROM public.wms_purchase_order WHERE tenant_id = $1::uuid AND po_id = $2::uuid LIMIT 1`,
          [tenantUuid, explicitPoId.toLowerCase()],
        );
        const poId = poCheckRes.rows[0]?.po_id;
        if (!poId) {
          throw new DomainCrudError(
            'NOT_FOUND',
            404,
            `PURCHASE_ORDER_NOT_FOUND: PO ${explicitPoId} not found for tenant.`,
          );
        }
        const staffId = await requireStaffUser(client, tenantUuid, auditCtx, payload['received_by_user_id'], 'received_by_user_id');
        if (def.fkPreset === 'WMS_RECEIVING') {
          const rawLines = payload['received_lines_jsonb'];
          const serializedLines =
            typeof rawLines === 'string'
              ? rawLines
              : Array.isArray(rawLines) || (rawLines && typeof rawLines === 'object')
                ? JSON.stringify(rawLines)
                : '[]';
          pushIfMissing('po_id', poId);
          pushIfMissing('received_lines_jsonb', serializedLines);
          pushIfMissing('received_by_user_id', staffId);
        } else {
          const explicitReceivingId =
            typeof payload['receiving_id'] === 'string' ? payload['receiving_id'].trim() : '';
          if (!explicitReceivingId || !uuidPattern.test(explicitReceivingId)) {
            throw new DomainCrudError(
              'INVALID_INPUT',
              400,
              'EXPLICIT_RECEIVING_ID_REQUIRED: Goods Receipt UUID (receiving_id) must be explicitly provided for 3-way match inserts (LIMIT 1 fallback forbidden).',
            );
          }
          const recRes = await client.query<{ receiving_id: string }>(
            `SELECT receiving_id::text FROM public.wms_blind_receiving_slip
              WHERE tenant_id = $1::uuid AND receiving_id = $2::uuid AND po_id = $3::uuid
              LIMIT 1`,
            [tenantUuid, explicitReceivingId.toLowerCase(), poId],
          );
          const recId = recRes.rows[0]?.receiving_id;
          if (!recId) {
            throw new DomainCrudError(
              'NOT_FOUND',
              404,
              `BLIND_RECEIVING_SLIP_NOT_FOUND: Receiving slip ${explicitReceivingId} was not found for PO ${poId}.`,
            );
          }
          const explicitEttn =
            typeof payload['supplier_e_fatura_ettn'] === 'string'
              ? payload['supplier_e_fatura_ettn'].trim()
              : typeof payload['e_fatura_ettn'] === 'string'
                ? payload['e_fatura_ettn'].trim()
                : '';
          if (!explicitEttn || !uuidPattern.test(explicitEttn)) {
            throw new DomainCrudError(
              'INVALID_INPUT',
              400,
              'SUPPLIER_EFATURA_ETTN_REQUIRED: Valid supplier_e_fatura_ettn UUID is required (random UUID fallback forbidden).',
            );
          }
          pushIfMissing('po_id', poId);
          pushIfMissing('receiving_id', recId);
          pushIfMissing('supplier_e_fatura_ettn', explicitEttn.toLowerCase());
          pushIfMissing('logo_ext_ref_uid', crypto.randomUUID());
        }
      } else if (def.fkPreset === 'WMS_MOVEMENT') {
        const lRes = await client.query<{ lot_id: string; sku_id: string }>(`SELECT lot_id::text, sku_id::text FROM public.wms_depot_physical_lot WHERE tenant_id = $1::uuid LIMIT 1`, [tenantUuid]);
        const lotId = lRes.rows[0]?.lot_id;
        const skuId = lRes.rows[0]?.sku_id;
        if (!lotId || !skuId) {
          throw new DomainCrudError('NO_PHYSICAL_LOT_CONFIGURED_FOR_STOCK_MOVEMENT', 422, 'No physical lot configured for stock movement.');
        }
        pushIfMissing('lot_id', lotId);
        pushIfMissing('sku_id', skuId);
      } else if (def.fkPreset === 'REST_RESERVATION' || def.fkPreset === 'BUFFET_PAN' || def.fkPreset === 'STEWARDING_OE') {
        const pcRes = await client.query<{ profit_center_id: string }>(`SELECT profit_center_id::text FROM public.profit_center_facility WHERE tenant_id = $1::uuid LIMIT 1`, [tenantUuid]);
        const pcId = pcRes.rows[0]?.profit_center_id;
        if (!pcId) throw new DomainCrudError('NO_PROFIT_CENTER_CONFIGURED', 422, 'No profit center configured.');
        pushIfMissing('profit_center_id', pcId);
        if (def.fkPreset === 'REST_RESERVATION') {
          const profileId = await requireExplicitProfileId(client, tenantUuid, payload['guest_profile_id'], 'guest_profile_id');
          const seatDate = String(payload['business_date'] || todayIso).slice(0, 10);
          const seatStart = Date.parse(`${seatDate}T19:00:00.000Z`);
          const baseSeatMs = Number.isFinite(seatStart) ? seatStart : Date.now();
          pushIfMissing('guest_profile_id', profileId);
          pushIfMissing('seating_start_ts', new Date(baseSeatMs).toISOString());
          pushIfMissing('seating_end_ts', new Date(baseSeatMs + 2 * 3600000).toISOString());
        } else if (def.fkPreset === 'BUFFET_PAN') {
          const rRes = await client.query<{ recipe_id: string }>(`SELECT recipe_id::text FROM public.culinary_recipe_bom_header WHERE tenant_id = $1::uuid LIMIT 1`, [tenantUuid]);
          const recId = rRes.rows[0]?.recipe_id;
          if (!recId) throw new DomainCrudError('NO_CULINARY_RECIPE_CONFIGURED_FOR_BUFFET_PAN', 422, 'No culinary recipe configured.');
          pushIfMissing('recipe_id', recId);
        } else if (def.fkPreset === 'STEWARDING_OE') {
          const sRes = await client.query<{ sku_id: string }>(`SELECT sku_id::text FROM public.wms_sku_master WHERE tenant_id = $1::uuid LIMIT 1`, [tenantUuid]);
          const skuId = sRes.rows[0]?.sku_id;
          if (!skuId) throw new DomainCrudError('NO_WMS_SKU_CONFIGURED_FOR_STEWARDING_OE', 422, 'No WMS SKU configured.');
          const staffId = await requireStaffUser(client, tenantUuid, auditCtx, payload['recorded_by_user_id'], 'recorded_by_user_id');
          pushIfMissing('sku_id', skuId);
          pushIfMissing('recorded_by_user_id', staffId);
        }
      } else if (def.fkPreset === 'HK_DEMIRBAS') {
        const rawUnitId = typeof payload['unit_id'] === 'string' ? payload['unit_id'].trim() : '';
        if (!rawUnitId || !DOMAIN_UUID_REGEX.test(rawUnitId)) {
          throw new DomainCrudError('EXPLICIT_UNIT_ID_REQUIRED', 422, 'Explicit unit_id UUID is required for HK demirbas.');
        }
        pushIfMissing('unit_id', rawUnitId.toLowerCase());
      } else if (def.fkPreset === 'TS_DEED_CONTRACT') {
        throw new DomainCrudError(
          'USE_DOMAIN_WORKFLOW_ENDPOINT',
          403,
          'timeshare_deed_contract must be created via the canonical Maker-Checker origination endpoint POST /api/timeshare/contracts.',
        );
      } else if (def.fkPreset === 'OWNER_PROFILE') {
        const profileId = await requireExplicitProfileId(client, tenantUuid, payload['owner_profile_id'], 'owner_profile_id');
        pushIfMissing('owner_profile_id', profileId);
      } else if (def.fkPreset === 'TS_CONTRACT_OWNER' || def.fkPreset === 'TS_TAPU_TRANSFER' || def.fkPreset === 'TS_CONTRACT_STAFF') {
        if (!cols.includes('ts_contract_id')) {
          throw new DomainCrudError(
            'EXPLICIT_TIMESHARE_CONTRACT_REQUIRED',
            422,
            'Explicit ts_contract_id UUID is required (LIMIT 1 fallback forbidden).',
          );
        }
        if (def.fkPreset === 'TS_CONTRACT_OWNER') {
          const profileId = await requireExplicitProfileId(client, tenantUuid, payload['owner_profile_id'], 'owner_profile_id');
          pushIfMissing('owner_profile_id', profileId);
        } else if (def.fkPreset === 'TS_TAPU_TRANSFER') {
          const sellerId = await requireExplicitProfileId(client, tenantUuid, payload['seller_profile_id'], 'seller_profile_id');
          const buyerId = await requireExplicitProfileId(client, tenantUuid, payload['buyer_profile_id'], 'buyer_profile_id');
          if (sellerId === buyerId) {
            throw new DomainCrudError('SELLER_AND_BUYER_MUST_BE_TWO_DISTINCT_PROFILES', 422, 'Seller and buyer must be two distinct profiles.');
          }
          pushIfMissing('seller_profile_id', sellerId);
          pushIfMissing('buyer_profile_id', buyerId);
        } else if (def.fkPreset === 'TS_CONTRACT_STAFF') {
          const staffId = await requireStaffUser(client, tenantUuid, auditCtx, payload['recipient_user_id'], 'recipient_user_id');
          pushIfMissing('recipient_user_id', staffId);
        }
      } else if (def.fkPreset === 'CONCIERGE_SLA') {
        pushIfMissing('sla_due_at', new Date(Date.now() + 2 * 3600_000).toISOString());
      } else if (def.fkPreset === 'LOST_FOUND_STAFF') {
        const staffId = await requireStaffUser(client, tenantUuid, auditCtx, payload['found_by_user_id'], 'found_by_user_id');
        pushIfMissing('found_by_user_id', staffId);
      } else if (def.fkPreset === 'BELL_RESERVATION') {
        const resId = await requireExplicitReservationId(client, tenantUuid, payload['reservation_id']);
        pushIfMissing('reservation_id', resId);
      } else if (def.fkPreset === 'KIDS_CUSTODY') {
        const childId = await requireExplicitProfileId(client, tenantUuid, payload['child_profile_id'], 'child_profile_id');
        const guardianId = await requireExplicitProfileId(client, tenantUuid, payload['drop_off_guardian_id'], 'drop_off_guardian_id');
        if (childId === guardianId) {
          throw new DomainCrudError(
            'CHILD_AND_GUARDIAN_MUST_BE_TWO_DISTINCT_PROFILES',
            422,
            'child_profile_id and drop_off_guardian_id must be two distinct existing profiles.',
          );
        }
        pushIfMissing('child_profile_id', childId);
        pushIfMissing('drop_off_guardian_id', guardianId);
      } else if (def.fkPreset === 'PARTICIPANT_PROFILE') {
        const profileId = await requireExplicitProfileId(client, tenantUuid, payload['participant_profile_id'], 'participant_profile_id');
        pushIfMissing('participant_profile_id', profileId);
      } else if (def.fkPreset === 'SPA_BOOKING') {
        throw new DomainCrudError(
          'SPA_BOOKING_CANONICAL_REQUIRED',
          422,
          'Direct dynamic table insert into spa_appointment_booking is disabled; bookings must execute through CanonicalFnbSpaRepository.bookSpaAppointmentAtomic (25m buffer, gender/fatigue, medical clearance & Folio W2).',
        );
      } else if (def.fkPreset === 'FTR_CLINICAL') {
        const profileId = await requireExplicitProfileId(client, tenantUuid, payload['patient_profile_id'], 'patient_profile_id');
        pushIfMissing('patient_profile_id', profileId);
        const staffId = await requireStaffUser(client, tenantUuid, auditCtx, payload['physician_user_id'], 'physician_user_id');
        pushIfMissing('physician_user_id', staffId);
        const rawFwId = typeof payload['routed_folio_window_id'] === 'string' ? payload['routed_folio_window_id'].trim() : '';
        if (!rawFwId || !DOMAIN_UUID_REGEX.test(rawFwId)) {
          throw new DomainCrudError(
            'EXPLICIT_FOLIO_WINDOW_REQUIRED',
            422,
            'Explicit routed_folio_window_id UUID is required for FTR clinical session (LIMIT 1 fallback forbidden).',
          );
        }
        pushIfMissing('routed_folio_window_id', rawFwId.toLowerCase());
      } else if (def.fkPreset === 'SELLER_VKN') {
        const vknId = await requireTenantVkn(client, tenantUuid, payload['seller_vkn_id']);
        pushIfMissing('seller_vkn_id', vknId);
      } else if (def.fkPreset === 'FOLIO_LEDGER') {
        throw new DomainCrudError(
          'USE_DOMAIN_WORKFLOW_ENDPOINT',
          403,
          'folio_ledger_entry is read-only through generic CRUD; post charges/payments via canonical folio repository.',
        );
      }

      const placeholders = vals.map((_, i) => `$${i + 1}`).join(', ');
      const res = await client.query<Record<string, unknown>>(
        `INSERT INTO public.${def.tableName} (${cols.join(', ')})
         VALUES (${placeholders})
         RETURNING *`,
        vals,
      );
      const inserted = res.rows[0]!;

      // folio_ledger_entry enforces strict double-entry balance (SUM(D) == SUM(C) per journal_batch_id)
      // via trg_folio_ledger_double_entry_balance; post the balanced offsetting contra-leg atomically.
      if (def.tableName === 'folio_ledger_entry') {
        const dir = String(inserted['entry_direction'] ?? 'D').trim().toUpperCase();
        const offsetDir = dir === 'D' ? 'C' : 'D';
        const batchId = String(inserted['journal_batch_id']);
        const offsetTrx = `${String(inserted['trx_code'] ?? 'TRX')}_OFFSET`.slice(0, 24);
        const bizDateStr = String(payload['business_date'] || todayIso).slice(0, 10);
        const offsetGross = Number(inserted['gross_amount_try'] ?? 0);
        const offsetNet = Number(inserted['net_amount_try'] ?? 0);
        const offsetDebit = offsetDir === 'D' ? offsetGross : 0;
        const offsetCredit = offsetDir === 'C' ? offsetGross : 0;
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, business_date,
             entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount,
             debit_amount_try, credit_amount_try, amount_net_try,
             journal_batch_id, description, reference_no
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date,
             $6, $7, $8, '120.01.001',
             $9, $10, $11, $12, $13,
             $14, $15, $16,
             $17, $18, $19,
             $20::uuid, $21, $22
           )`,
          [
            crypto.randomUUID(),
            tenantUuid,
            inserted['folio_window_id'],
            inserted['seller_vkn_id'],
            bizDateStr,
            offsetDir,
            offsetTrx,
            inserted['usali_schedule_code'],
            inserted['net_amount_try'],
            inserted['kdv_rate_pct'],
            inserted['kdv_amount_try'],
            inserted['konaklama_tax_rate_pct'],
            inserted['konaklama_tax_amt_try'],
            inserted['gross_amount_try'],
            inserted['fx_currency_code'],
            inserted['fx_amount'],
            offsetDebit,
            offsetCredit,
            offsetNet,
            batchId,
            `Double-entry contra leg for ${String(inserted['description'] ?? inserted['trx_code'] ?? '')}`,
            inserted['reference_no'] ?? null,
          ],
        );
      }

      await appendDomainCrudAuditEventTx(client, tenantUuid, {
        actionType: 'DOMAIN_CRUD_INSERT',
        def,
        recordPk: resolveRowPkString(def, inserted),
        diffPayload: { after: inserted },
        auditCtx,
      });

      return inserted;
    });
  }

  public async updateRow(
    tenantId: string,
    tableKey: string,
    id: string,
    patch: Record<string, unknown>,
    auditCtx?: DomainCrudMutationContext,
  ): Promise<Record<string, unknown> | null> {
    const def = DYNAMIC_DOMAIN_TABLE_REGISTRY[tableKey];
    if (!def) {
      throw new DomainCrudError('UNKNOWN_DOMAIN_TABLE_KEY', 404, `Unknown domain table key: ${tableKey}`);
    }
    if (def.readOnly) {
      throw new DomainCrudError(
        'USE_DOMAIN_WORKFLOW_ENDPOINT',
        403,
        def.tableName === 'timeshare_deed_contract'
          ? `Table '${def.tableName}' is read-only through generic CRUD; use the canonical Maker-Checker origination endpoint POST /api/timeshare/contracts.`
          : `Table '${def.tableName}' is read-only through generic CRUD; use its dedicated domain workflow endpoint.`,
      );
    }
    if (def.appendOnly) {
      throw new DomainCrudError(
        'APPEND_ONLY_TABLE_UPDATE_FORBIDDEN',
        403,
        `Table '${def.tableName}' is append-only.`,
      );
    }
    const tenantUuid = normalizeTenantUuid(tenantId);
    const pkCols = new Set<string>([
      'tenant_id',
      def.pkColumn,
      ...(def.compositePk?.map((p) => p.column) ?? []),
    ]);

    const rawExpectedUpdatedAt =
      auditCtx?.expectedUpdatedAt ??
      patch['expectedUpdatedAt'] ??
      patch['expected_updated_at'];
    const hasVersionFieldInDef = def.fields.some((f) => f.column === 'version');
    const rawExpectedVersion =
      auditCtx?.expectedVersion ??
      patch['expectedVersion'] ??
      patch['expected_version'] ??
      (!pkCols.has('version') && !hasVersionFieldInDef ? patch['version'] : undefined);

    const setClauses: string[] = [];
    const params: unknown[] = [];

    for (const field of def.fields) {
      if (pkCols.has(field.column)) continue;
      if (!Object.prototype.hasOwnProperty.call(patch, field.column)) continue;
      const raw = patch[field.column];
      if (raw === undefined) continue;

      let coerced: unknown;
      if (raw === null || raw === '') {
        if (field.required) {
          throw new DomainCrudError('MISSING_REQUIRED_FIELD', 400, `Missing required field: ${field.column}`);
        }
        coerced = null;
      } else if (field.type === 'number') {
        const num = Number(raw);
        if (!Number.isFinite(num)) {
          throw new DomainCrudError('INVALID_NUMERIC_FIELD', 400, `Invalid numeric field: ${field.column}`);
        }
        coerced = num;
      } else if (field.type === 'boolean') {
        coerced = raw === true || raw === 'true' || raw === '1';
      } else if (field.type === 'date') {
        coerced = String(raw).trim().slice(0, 10);
      } else {
        coerced = String(raw).trim();
      }

      params.push(coerced);
      const cast = field.type === 'date' ? '::date' : '';
      setClauses.push(`${field.column} = $${params.length}${cast}`);
    }

    if (setClauses.length === 0) {
      throw new DomainCrudError('NO_UPDATABLE_FIELDS_PROVIDED', 400, `No updatable fields provided for ${tableKey}`);
    }

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const lookupParams: unknown[] = [tenantUuid];
      let whereSql: string;
      if (def.compositePk && def.compositePk.length > 0) {
        const parts = id.split('::');
        if (parts.length !== def.compositePk.length) {
          throw new DomainCrudError(
            'INVALID_COMPOSITE_PK_FORMAT',
            400,
            `Expected ${def.compositePk.map((c) => c.column).join('::')}`,
          );
        }
        const whereClauses = ['tenant_id = $1::uuid'];
        def.compositePk.forEach((pkPart, idx) => {
          lookupParams.push(parts[idx]);
          const cast = pkPart.type === 'uuid' ? '::uuid' : pkPart.type === 'date' ? '::date' : '::text';
          whereClauses.push(`${pkPart.column} = $${lookupParams.length}${cast}`);
        });
        whereSql = whereClauses.join(' AND ');
      } else {
        lookupParams.push(id);
        const pkCast = def.pkType === 'text' ? '::text' : def.pkType === 'date' ? '::date' : '::uuid';
        whereSql = `tenant_id = $1::uuid AND ${def.pkColumn} = $2${pkCast}`;
      }

      const existingRes = await client.query<Record<string, unknown>>(
        `SELECT * FROM public.${def.tableName} WHERE ${whereSql} FOR UPDATE`,
        lookupParams,
      );
      const existingRow = existingRes.rows[0];
      if (!existingRow) {
        return null;
      }

      // W7-05.4: Enforce workflow-owned columns on UPDATE (IMMUTABLE / MAKER_CHECKER_TRANSITION)
      if (def.workflowOwnedColumns && def.workflowOwnedColumns.length > 0) {
        for (const rule of def.workflowOwnedColumns) {
          if (!Object.prototype.hasOwnProperty.call(patch, rule.column)) continue;
          const rawIncoming = patch[rule.column];
          if (rawIncoming === undefined) continue;
          const fieldSpec = def.fields.find((f) => f.column === rule.column);
          let incomingVal: unknown;
          if (rawIncoming === null || rawIncoming === '') {
            incomingVal = null;
          } else if (fieldSpec?.type === 'number') {
            incomingVal = Number(rawIncoming);
          } else if (fieldSpec?.type === 'boolean') {
            incomingVal = rawIncoming === true || rawIncoming === 'true' || rawIncoming === '1';
          } else if (fieldSpec?.type === 'date') {
            incomingVal = String(rawIncoming).trim().slice(0, 10);
          } else {
            incomingVal = String(rawIncoming).trim();
          }

          const storedVal = existingRow[rule.column];
          const isUnchanged =
            fieldSpec?.type === 'number'
              ? storedVal !== null &&
                storedVal !== undefined &&
                incomingVal !== null &&
                Number(storedVal) === Number(incomingVal)
              : String(storedVal ?? '') === String(incomingVal ?? '');

          if (isUnchanged) continue;

          if (rule.onUpdate === 'IMMUTABLE') {
            throw new DomainCrudError(
              'WORKFLOW_OWNED_COLUMN',
              403,
              `Column '${rule.column}' on '${def.tableName}' is workflow-owned and immutable via generic CRUD.`,
              { tableKey: def.key, column: rule.column },
            );
          }

          if (rule.onUpdate === 'MAKER_CHECKER_TRANSITION') {
            const defaultVal = fieldSpec?.defaultValue;
            if (defaultVal === undefined || String(storedVal ?? '') !== String(defaultVal)) {
              throw new DomainCrudError(
                'RECORD_FINALIZED',
                409,
                `Record on '${def.tableName}' has already transitioned from '${String(defaultVal ?? '')}' to '${String(storedVal ?? '')}'.`,
                { tableKey: def.key, column: rule.column, currentValue: storedVal },
              );
            }
            const allowedOptions = fieldSpec?.options ?? [];
            const incomingStr = String(incomingVal ?? '');
            if (!allowedOptions.includes(incomingStr) || incomingStr === String(defaultVal)) {
              throw new DomainCrudError(
                'INVALID_WORKFLOW_TRANSITION',
                422,
                `Invalid transition value '${incomingStr}' for '${rule.column}' on '${def.tableName}'.`,
                { tableKey: def.key, column: rule.column, allowedOptions },
              );
            }

            const recordPk = resolveRowPkString(def, existingRow, id);
            const aggregateUuid = DOMAIN_UUID_REGEX.test(recordPk)
              ? recordPk.toLowerCase()
              : toDeterministicUuid(`domain_row:${def.tableName}`, recordPk);
            const aggregateType = def.tableName.slice(0, 32);

            const makerRes = await client.query<{ actor_user_id: string | null }>(
              `SELECT actor_user_id::text
                 FROM public.audit_trail_events
                WHERE tenant_id = $1::uuid
                  AND aggregate_type = $2
                  AND aggregate_id = $3::uuid
                  AND action_type = 'DOMAIN_CRUD_INSERT'
                ORDER BY occurred_at ASC, shard_seq_no ASC
                LIMIT 1`,
              [tenantUuid, aggregateType, aggregateUuid],
            );
            const makerUserUuid = makerRes.rows[0]?.actor_user_id;
            if (!makerUserUuid) {
              throw new DomainCrudError(
                'MAKER_UNKNOWN',
                409,
                `No creation audit event found for '${def.tableName}' record '${recordPk}'; maker-checker approval cannot be verified.`,
                { tableKey: def.key, recordPk },
              );
            }
            const actingUserUuid = auditCtx?.actorUserUuid
              ? auditCtx.actorUserUuid.toLowerCase()
              : (await resolveAuditActorUuidTx(client, tenantUuid, auditCtx)).toLowerCase();
            if (!actingUserUuid || actingUserUuid === makerUserUuid.toLowerCase()) {
              throw new DomainCrudError(
                'MAKER_CHECKER_SAME_ACTOR',
                403,
                `Maker-checker violation on '${def.tableName}': creator cannot approve or transition their own record.`,
                { tableKey: def.key, recordPk },
              );
            }
          }
        }
      }

      // Optimistic concurrency checks (expectedUpdatedAt / expectedVersion)
      const versionCol = Object.prototype.hasOwnProperty.call(existingRow, 'version_no')
        ? 'version_no'
        : Object.prototype.hasOwnProperty.call(existingRow, 'version')
          ? 'version'
          : null;
      if (rawExpectedVersion !== undefined && rawExpectedVersion !== null && String(rawExpectedVersion).trim() !== '') {
        const expectedVerNum = Number(rawExpectedVersion);
        if (!Number.isFinite(expectedVerNum)) {
          throw new DomainCrudError('INVALID_EXPECTED_VERSION', 400, 'expectedVersion must be a finite number.');
        }
        const currentVerNum = versionCol ? Number(existingRow[versionCol] ?? 1) : 1;
        if (currentVerNum !== expectedVerNum) {
          throw new DomainCrudError(
            'CONCURRENT_MODIFICATION_CONFLICT',
            409,
            `Optimistic version mismatch on '${def.tableName}': expected ${expectedVerNum}, found ${currentVerNum}.`,
            { expectedVersion: expectedVerNum, actualVersion: currentVerNum },
          );
        }
      }

      const tsCol = Object.prototype.hasOwnProperty.call(existingRow, 'updated_at')
        ? 'updated_at'
        : Object.prototype.hasOwnProperty.call(existingRow, 'created_at')
          ? 'created_at'
          : null;
      if (rawExpectedUpdatedAt !== undefined && rawExpectedUpdatedAt !== null && String(rawExpectedUpdatedAt).trim() !== '') {
        const expectedMs =
          rawExpectedUpdatedAt instanceof Date
            ? rawExpectedUpdatedAt.getTime()
            : Date.parse(String(rawExpectedUpdatedAt));
        if (Number.isNaN(expectedMs)) {
          throw new DomainCrudError('INVALID_EXPECTED_UPDATED_AT', 400, 'expectedUpdatedAt must be a valid ISO timestamp.');
        }
        if (tsCol && existingRow[tsCol] != null) {
          const actualVal = existingRow[tsCol];
          const actualMs =
            actualVal instanceof Date
              ? actualVal.getTime()
              : Date.parse(String(actualVal));
          if (actualMs !== expectedMs) {
            throw new DomainCrudError(
              'CONCURRENT_MODIFICATION_CONFLICT',
              409,
              `Optimistic timestamp mismatch on '${def.tableName}': expected ${String(rawExpectedUpdatedAt)}, found ${new Date(actualMs).toISOString()}.`,
              { expectedUpdatedAt: String(rawExpectedUpdatedAt), actualUpdatedAt: new Date(actualMs).toISOString() },
            );
          }
        }
      }

      if (
        Object.prototype.hasOwnProperty.call(existingRow, 'updated_at') &&
        !setClauses.some((c) => c.startsWith('updated_at ='))
      ) {
        setClauses.push('updated_at = NOW()');
      }
      if (
        versionCol === 'version_no' &&
        !setClauses.some((c) => c.startsWith('version_no ='))
      ) {
        setClauses.push('version_no = COALESCE(version_no, 0) + 1');
      }

      const updateParams = [...params];
      const updateWhereParts: string[] = [];
      const tenantParamIdx = updateParams.length + 1;
      updateParams.push(tenantUuid);
      updateWhereParts.push(`tenant_id = $${tenantParamIdx}::uuid`);

      if (def.compositePk && def.compositePk.length > 0) {
        const parts = id.split('::');
        def.compositePk.forEach((pkPart, idx) => {
          updateParams.push(parts[idx]);
          const cast = pkPart.type === 'uuid' ? '::uuid' : pkPart.type === 'date' ? '::date' : '::text';
          updateWhereParts.push(`${pkPart.column} = $${updateParams.length}${cast}`);
        });
      } else {
        updateParams.push(id);
        const pkCast = def.pkType === 'text' ? '::text' : def.pkType === 'date' ? '::date' : '::uuid';
        updateWhereParts.push(`${def.pkColumn} = $${updateParams.length}${pkCast}`);
      }

      const res = await client.query<Record<string, unknown>>(
        `UPDATE public.${def.tableName}
            SET ${setClauses.join(', ')}
          WHERE ${updateWhereParts.join(' AND ')}
          RETURNING *`,
        updateParams,
      );
      const updatedRow = res.rows[0] ?? null;
      if (!updatedRow) {
        return null;
      }

      await appendDomainCrudAuditEventTx(client, tenantUuid, {
        actionType: 'DOMAIN_CRUD_UPDATE',
        def,
        recordPk: resolveRowPkString(def, updatedRow, id),
        diffPayload: { before: existingRow, after: updatedRow },
        auditCtx,
      });

      return updatedRow;
    });
  }

  public async softCancelRow(
    tenantId: string,
    tableKey: string,
    id: string,
    auditCtx?: DomainCrudMutationContext,
  ): Promise<{ readonly cancelled: boolean; readonly row: Record<string, unknown> | null }> {
    const def = DYNAMIC_DOMAIN_TABLE_REGISTRY[tableKey];
    if (!def) {
      throw new DomainCrudError('UNKNOWN_DOMAIN_TABLE_KEY', 404, `Unknown domain table key: ${tableKey}`);
    }
    if (def.readOnly) {
      throw new DomainCrudError(
        'USE_DOMAIN_WORKFLOW_ENDPOINT',
        403,
        def.tableName === 'timeshare_deed_contract'
          ? `Table '${def.tableName}' is read-only through generic CRUD; use the canonical Maker-Checker origination endpoint POST /api/timeshare/contracts.`
          : `Table '${def.tableName}' is read-only through generic CRUD; use its dedicated domain workflow endpoint.`,
      );
    }
    if (def.appendOnly || def.hardDeleteForbidden) {
      throw new DomainCrudError(
        'HARD_DELETE_FORBIDDEN',
        403,
        `Financial/statutory table '${def.tableName}' cannot be deleted via generic CRUD.`,
      );
    }
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const lookupParams: unknown[] = [tenantUuid];
      let whereSql: string;
      if (def.compositePk && def.compositePk.length > 0) {
        const parts = id.split('::');
        if (parts.length !== def.compositePk.length) {
          throw new DomainCrudError(
            'INVALID_COMPOSITE_PK_FORMAT',
            400,
            `Expected ${def.compositePk.map((c) => c.column).join('::')}`,
          );
        }
        const whereClauses = ['tenant_id = $1::uuid'];
        def.compositePk.forEach((pkPart, idx) => {
          lookupParams.push(parts[idx]);
          const cast = pkPart.type === 'uuid' ? '::uuid' : pkPart.type === 'date' ? '::date' : '::text';
          whereClauses.push(`${pkPart.column} = $${lookupParams.length}${cast}`);
        });
        whereSql = whereClauses.join(' AND ');
      } else {
        lookupParams.push(id);
        const pkCast = def.pkType === 'text' ? '::text' : def.pkType === 'date' ? '::date' : '::uuid';
        whereSql = `tenant_id = $1::uuid AND ${def.pkColumn} = $2${pkCast}`;
      }

      const existingRes = await client.query<Record<string, unknown>>(
        `SELECT * FROM public.${def.tableName} WHERE ${whereSql} FOR UPDATE`,
        lookupParams,
      );
      const existingRow = existingRes.rows[0];
      if (!existingRow) {
        return { cancelled: false, row: null };
      }

      const setClauses: string[] = [];
      if (Object.prototype.hasOwnProperty.call(existingRow, 'is_cancelled')) {
        setClauses.push('is_cancelled = TRUE');
      }
      if (Object.prototype.hasOwnProperty.call(existingRow, 'deleted_at')) {
        setClauses.push('deleted_at = NOW()');
      }
      if (Object.prototype.hasOwnProperty.call(existingRow, 'is_active')) {
        setClauses.push('is_active = FALSE');
      }
      const statusCol = [
        'claim_status',
        'block_status',
        'tour_status',
        'booking_status',
        'req_status',
        'project_status',
        'resolution_status',
        'approval_status',
        'request_status',
        'label_status',
        'safety_status',
        'publish_status',
        'online_status',
        'webhook_status',
        'delivery_status',
        'custody_status',
        'dof_status',
        'status',
      ].find((col) => Object.prototype.hasOwnProperty.call(existingRow, col));
      if (statusCol) {
        setClauses.push(`${statusCol} = 'CANCELLED'`);
      }
      if (setClauses.length === 0) {
        throw new DomainCrudError(
          'HARD_DELETE_FORBIDDEN',
          403,
          `Table '${def.tableName}' has no soft-cancel lifecycle column; generic DELETE is forbidden.`,
        );
      }
      if (Object.prototype.hasOwnProperty.call(existingRow, 'cancelled_at')) {
        setClauses.push('cancelled_at = NOW()');
      }
      if (Object.prototype.hasOwnProperty.call(existingRow, 'updated_at')) {
        setClauses.push('updated_at = NOW()');
      }

      const updRes = await client.query<Record<string, unknown>>(
        `UPDATE public.${def.tableName}
            SET ${setClauses.join(', ')}
          WHERE ${whereSql}
          RETURNING *`,
        lookupParams,
      );
      const cancelledRow = updRes.rows[0] ?? null;
      if (!cancelledRow) {
        return { cancelled: false, row: null };
      }

      await appendDomainCrudAuditEventTx(client, tenantUuid, {
        actionType: 'DOMAIN_CRUD_SOFT_CANCEL',
        def,
        recordPk: resolveRowPkString(def, cancelledRow, id),
        diffPayload: { before: existingRow, after: cancelledRow },
        auditCtx,
      });

      return { cancelled: true, row: cancelledRow };
    });
  }

  public async deleteRow(
    tenantId: string,
    tableKey: string,
    id: string,
    auditCtx?: DomainCrudMutationContext,
  ): Promise<boolean> {
    const res = await this.softCancelRow(tenantId, tableKey, id, auditCtx);
    return res.cancelled;
  }

  public static readonly SCHEMA_INVALID_TABLE_TTL_MS = 60_000;
  private static readonly schemaInvalidTableKeys = new Map<string, number>();
  private existingPublicTablesCache: Set<string> | null = null;
  private lastSnapshotMetrics: {
    readonly requestedKeyCount: number;
    readonly activeKeyCount: number;
    readonly skippedInvalidKeyCount: number;
    readonly chunksExecuted: number;
    readonly chunksFallbacked: number;
    readonly perTableQueriesExecuted: number;
  } | null = null;

  private static pruneExpiredSchemaInvalidTableKeys(nowMs = Date.now()): void {
    for (const [key, markedAtMs] of DynamicDomainTableRepository.schemaInvalidTableKeys.entries()) {
      if (nowMs - markedAtMs >= DynamicDomainTableRepository.SCHEMA_INVALID_TABLE_TTL_MS) {
        DynamicDomainTableRepository.schemaInvalidTableKeys.delete(key);
      }
    }
  }

  public static getSchemaInvalidTableKeys(nowMs = Date.now()): ReadonlySet<string> {
    DynamicDomainTableRepository.pruneExpiredSchemaInvalidTableKeys(nowMs);
    return new Set(DynamicDomainTableRepository.schemaInvalidTableKeys.keys());
  }

  public static getSchemaInvalidTableEntries(nowMs = Date.now()): ReadonlyMap<string, number> {
    DynamicDomainTableRepository.pruneExpiredSchemaInvalidTableKeys(nowMs);
    return new Map(DynamicDomainTableRepository.schemaInvalidTableKeys);
  }

  public static clearSchemaInvalidTableKeys(): void {
    DynamicDomainTableRepository.schemaInvalidTableKeys.clear();
  }

  public getLastSnapshotMetrics(): {
    readonly requestedKeyCount: number;
    readonly activeKeyCount: number;
    readonly skippedInvalidKeyCount: number;
    readonly chunksExecuted: number;
    readonly chunksFallbacked: number;
    readonly perTableQueriesExecuted: number;
  } | null {
    return this.lastSnapshotMetrics;
  }

  /**
   * O(1) statement-trigger-appended tenant revision token from `public.tenant_revision_event`.
   * Covers all core AND secondary mutable tables via `trg_tenant_rev_ins/upd/del` without
   * contending on a single hot row or performing any O(rows) scans.
   */
  public async queryTenantRevisionToken(tenantId: string): Promise<string> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{ tenant_revision: string }>(
        `SELECT COALESCE(MAX(rev_id), 0)::text AS tenant_revision
           FROM public.tenant_revision_event
          WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );
      return res.rows[0]?.tenant_revision ?? '0';
    });
  }

  public async queryAllDomainTablesSnapshot(
    tenantId: string,
    limitPerTable = 50,
    tableKeys?: readonly string[],
  ): Promise<Record<string, Record<string, unknown>[]>> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const result: Record<string, Record<string, unknown>[]> = {};
    const allEntries = Object.entries(DYNAMIC_DOMAIN_TABLE_REGISTRY);
    const entries =
      tableKeys !== undefined
        ? (() => {
            const requestedSet = new Set(tableKeys);
            return allEntries.filter(([key]) => requestedSet.has(key));
          })()
        : allEntries;

    if (entries.length === 0) {
      this.lastSnapshotMetrics = {
        requestedKeyCount: 0,
        activeKeyCount: 0,
        skippedInvalidKeyCount: 0,
        chunksExecuted: 0,
        chunksFallbacked: 0,
        perTableQueriesExecuted: 0,
      };
      return result;
    }

    let skippedInvalidKeyCount = 0;
    let chunksExecuted = 0;
    let chunksFallbacked = 0;
    let perTableQueriesExecuted = 0;
    let activeKeyCount = 0;

    await this.driver.withTenantTransaction(tenantUuid, async (client) => {
      if (!this.existingPublicTablesCache) {
        const tblRes = await client.query<{ table_name: string }>(
          `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`,
        );
        this.existingPublicTablesCache = new Set(tblRes.rows.map((r) => r.table_name));
      }

      DynamicDomainTableRepository.pruneExpiredSchemaInvalidTableKeys();
      const activeEntries: [string, (typeof entries)[number][1]][] = [];
      for (const [key, def] of entries) {
        if (DynamicDomainTableRepository.schemaInvalidTableKeys.has(key)) {
          skippedInvalidKeyCount += 1;
          result[key] = [];
          continue;
        }
        if (this.existingPublicTablesCache.has(def.tableName)) {
          activeEntries.push([key, def]);
        } else {
          result[key] = [];
        }
      }

      activeKeyCount = activeEntries.length;
      if (activeEntries.length === 0) {
        return;
      }

      // Per-chunk JSONB aggregation (40 pairs = 80 args, below PG's 100-arg limit).
      // Each chunk runs under its own SAVEPOINT so a single broken table only degrades its own chunk.
      const CHUNK_SIZE = 40;
      for (let i = 0, chunkIdx = 0; i < activeEntries.length; i += CHUNK_SIZE, chunkIdx += 1) {
        const chunk = activeEntries.slice(i, i + CHUNK_SIZE);
        const args = chunk
          .map(
            ([key, def]) =>
              `'${key.replace(/'/g, "''")}', COALESCE((SELECT jsonb_agg(t) FROM (SELECT * FROM public.${def.tableName} WHERE tenant_id = $1::uuid ORDER BY ${def.orderByColumn} DESC LIMIT $2) t), '[]'::jsonb)`,
          )
          .join(', ');
        const savepointName = `dynamic_snapshot_chunk_${chunkIdx}`;
        chunksExecuted += 1;

        try {
          await client.query(`SAVEPOINT ${savepointName}`);
          const chunkRes = await client.query<{ snapshot: Record<string, Record<string, unknown>[]> }>(
            `SELECT jsonb_build_object(${args}) AS snapshot`,
            [tenantUuid, limitPerTable],
          );
          await client.query(`RELEASE SAVEPOINT ${savepointName}`);
          const payload = chunkRes.rows[0]?.snapshot ?? {};
          for (const [key] of chunk) {
            result[key] = Array.isArray(payload[key]) ? payload[key] : [];
          }
        } catch {
          // Isolate fallback strictly to this failing chunk and cache schema-invalid keys process-wide.
          chunksFallbacked += 1;
          await client.query(`ROLLBACK TO SAVEPOINT ${savepointName}`).catch(() => {});
          for (const [key, def] of chunk) {
            perTableQueriesExecuted += 1;
            try {
              await client.query('SAVEPOINT dynamic_snapshot_row');
              const res = await client.query<Record<string, unknown>>(
                `SELECT * FROM public.${def.tableName}
                 WHERE tenant_id = $1::uuid
                 ORDER BY ${def.orderByColumn} DESC
                 LIMIT $2`,
                [tenantUuid, limitPerTable],
              );
              await client.query('RELEASE SAVEPOINT dynamic_snapshot_row');
              result[key] = res.rows;
            } catch {
              await client.query('ROLLBACK TO SAVEPOINT dynamic_snapshot_row').catch(() => {});
              DynamicDomainTableRepository.schemaInvalidTableKeys.set(key, Date.now());
              result[key] = [];
            }
          }
        }
      }
    });

    this.lastSnapshotMetrics = {
      requestedKeyCount: entries.length,
      activeKeyCount,
      skippedInvalidKeyCount,
      chunksExecuted,
      chunksFallbacked,
      perTableQueriesExecuted,
    };
    return result;
  }
}
