/**
 * @panoptesh/web-enterprise — Canonical Screen Code -> Live PostgreSQL Table Mapper
 *
 * Maps every operational screen code across Departments 01–20 to its
 * normalized PostgreSQL table in DYNAMIC_DOMAIN_TABLE_REGISTRY so every
 * screen renders live PostgreSQL rows and inline Create/Delete forms.
 */

import { h, type VNode } from '@panoptesh/ui';
import type { LiveScreenStateSnapshot } from '../live-workbench-hydrator.js';
import { LivePgDomainTable, type ExternalAppLauncher } from './LivePgDomainTable.js';
import { LiveServiceTicketWorkbench } from './LiveServiceTicketWorkbench.js';
import { LiveOtaChannelManagerPanel } from './LiveOtaChannelManagerPanel.js';
import { LiveRmsPacePanel } from './LiveRmsPacePanel.js';
import {
  LiveFoCashierShiftWorkbench,
  LiveAdvanceDepositWorkbench,
} from './LiveCashieringWorkbenches.js';
import {
  LiveFin02EDocumentWorkbench,
  LiveWms02BlindReceivingWorkbench,
  LiveTs05CaymaSenetWorkbench,
  LiveSpaOperationalWorkbench,
  LiveFin04BankPosValorWorkbench,
  LiveFin13CityLedgerWorkbench,
  LivePms08GroupMasterWorkbench,
  LivePms14BAllotmentWorkbench,
  LiveTsAidatBatchWorkbench,
  LiveTsOwnerStatementLauncher,
} from './LiveOperationalWorkbenches.js';
import {
  LiveRmsRateCalendarPanel,
  LiveReservationLifecyclePanel,
  LiveHousekeepingBoardPanel,
  LiveCmmsWorkOrderPanel,
  LiveStaffAdminPanel,
  LiveManagementFlashPanel,
} from './LiveCorePmsSpinePanels.js';

export interface ScreenPgBinding {
  readonly tableKey: string;
  readonly title: string;
  readonly submitLabel: string;
  readonly filterColumn?: string;
  readonly filterValue?: string;
  readonly externalLauncher?: ExternalAppLauncher;
}

export const SCREEN_PG_TABLE_MAP: Readonly<Record<string, ScreenPgBinding>> = {
  // Dept 01–04
  'EXEC-10': { tableKey: 'quality_dof_capa_case', title: 'Elektra Cutover Verification Cases', submitLabel: 'Create Cutover Case' },
  'EXEC-11': { tableKey: 'quality_dof_capa_case', title: 'KVKK & GDPR Compliance Actions', submitLabel: 'Create Compliance Case' },
  'EXEC-12': { tableKey: 'quality_dof_capa_case', title: 'Governance & Chain Standard Actions', submitLabel: 'Log Action' },
  'EXEC-03': { tableKey: 'maker_checker_approval_request', title: 'Maker-Checker Governance & Approval Inbox', submitLabel: 'Create Proposal' },
  'EXEC-04A': { tableKey: 'registered_shift_terminal', title: 'Registered Shift Terminals & mTLS Hardware', submitLabel: 'Register Terminal' },
  'EXEC-04B': { tableKey: 'profit_center_facility', title: 'Composable Sub-Facilities & Profit Centers', submitLabel: 'Add Profit Center' },
  'EXEC-04C': { tableKey: 'admin_policy_toggles', title: 'Admin Policy Toggles & Statutory Parameters', submitLabel: 'Save Policy Toggle' },
  'EXEC-05': { tableKey: 'audit_trail_events', title: 'Immutable Audit Trail & Override Explorer', submitLabel: 'Log Audit Event' },
  'EXEC-06A': { tableKey: 'system_integration_credential', title: 'Integration Hub Credentials Vault', submitLabel: 'Save Credential' },
  'EXEC-06B': { tableKey: 'kiosk_terminal_fleet', title: 'Peripheral, Kiosk & Hardware Adapter Fleet', submitLabel: 'Register Device' },
  'EXEC-07': { tableKey: 'exec_sla_escalation_and_report_schedule', title: 'RBAC Field-Masking & Access Governance Rules', submitLabel: 'Add Rule', filterColumn: 'rule_category', filterValue: 'RBAC_MASKING' },
  'EXEC-08': { tableKey: 'exec_sla_escalation_and_report_schedule', title: 'Operational Report Scheduler & Downtime Packs', submitLabel: 'Schedule Report', filterColumn: 'rule_category', filterValue: 'REPORT_SCHEDULE' },
  'EXEC-09': { tableKey: 'guest_message_template', title: 'Multi-Language Document & Messaging Templates', submitLabel: 'Save Template' },
  'EXEC-13': { tableKey: 'exec_sla_escalation_and_report_schedule', title: 'Alert Routing, SLA Escalation & Night Delegation', submitLabel: 'Add Escalation Rule', filterColumn: 'rule_category', filterValue: 'SLA_ESCALATION' },
  'OPS-00': { tableKey: 'shift_handover_logbook', title: 'Cross-Department Digital Shift Logbook / Nöbet Defteri', submitLabel: 'Log Shift Handover' },
  'OPS-03B': { tableKey: 'valet_vehicle_custody', title: 'Valet Parking Custody & Key-Safe Registry', submitLabel: 'Check-In Vehicle' },
  'PMS-04': { tableKey: 'credential_media_pass', title: 'Multi-Scope Wristbands, Cashless Wallets & Keys', submitLabel: 'Issue Media Pass' },
  'PMS-05-HIST': { tableKey: 'folio_ledger_entry', title: 'Immutable Folio Ledger & Historical Postings', submitLabel: 'Post Ledger Entry' },
  'PMS-05A': { tableKey: 'folio_window', title: 'Configurable N-Window Split Folio & Routing Studio', submitLabel: 'Open Folio Window' },
  'PMS-06': { tableKey: 'cashier_shift_session', title: 'Fiscal Cashiering & Shift Drawer Sessions', submitLabel: 'Open Cashier Shift' },
  'PMS-07': { tableKey: 'hk_room_cleaning_task', title: 'Queue Room Priority & Housekeeping Readiness', submitLabel: 'Queue Room Task' },
  'PMS-09': { tableKey: 'golden_profile', title: 'Guest & Owner 360° Golden Profile Registry', submitLabel: 'Create Profile' },
  'PMS-10-IA': { tableKey: 'income_audit_exception_task', title: 'Morning Income Audit & Exception Workbench', submitLabel: 'Log Audit Exception' },
  'PMS-16': { tableKey: 'guest_document_attachment', title: 'Digital Registration Cards & Signed Guest Docs', submitLabel: 'Attach Document' },
  'PMS-17': { tableKey: 'fo_wakeup_call_and_trace', title: 'Wake-Up Calls, Guest Messages, Traces & Locator', submitLabel: 'Schedule Trace' },
  'APP-01': { tableKey: 'cms_iptv_content_item', title: 'Guest SuperApp (:4103) Home & Campus Content', submitLabel: 'Publish Content', filterColumn: 'channel_code', filterValue: 'SUPERAPP', externalLauncher: { badge: 'LIVE SUPERAPP :4103', label: 'Guest & Co-Owner SuperApp Home', url: process.env['VERCEL'] ? '/guest' : 'http://127.0.0.1:4103/' } },
  'APP-02': { tableKey: 'cms_iptv_content_item', title: 'Guest SuperApp (:4103) Pre-Check-In Flow Config', submitLabel: 'Publish Content', filterColumn: 'channel_code', filterValue: 'SUPERAPP', externalLauncher: { badge: 'LIVE SUPERAPP :4103', label: 'Guest Mobile Check-In & Digital Key', url: process.env['VERCEL'] ? '/guest' : 'http://127.0.0.1:4103/guest' } },
  'APP-03': { tableKey: 'cms_iptv_content_item', title: 'Guest SuperApp (:4103) Digital Key & Folio Content', submitLabel: 'Publish Content', filterColumn: 'channel_code', filterValue: 'SUPERAPP', externalLauncher: { badge: 'LIVE SUPERAPP :4103', label: 'Live Digital Key & Guest Folio', url: process.env['VERCEL'] ? '/guest' : 'http://127.0.0.1:4103/guest' } },
  'APP-04': { tableKey: 'cms_iptv_content_item', title: 'Co-Owner SuperApp (:4103) Devremülk Portal Content', submitLabel: 'Publish Content', filterColumn: 'channel_code', filterValue: 'SUPERAPP', externalLauncher: { badge: 'LIVE SUPERAPP :4103', label: 'Devremülk Co-Owner Aidat & Usage Portal', url: process.env['VERCEL'] ? '/owner-portal' : 'http://127.0.0.1:4103/owner-portal' } },
  'APP-05': { tableKey: 'cms_iptv_content_item', title: 'Sub-Facility Slot Booking (Spa, Private Baths, Kids Club, Cabanas)', submitLabel: 'Publish Content', filterColumn: 'channel_code', filterValue: 'SUPERAPP', externalLauncher: { badge: 'LIVE SUPERAPP :4103', label: 'Sub-Facility Slot Booking (Spa, Private Baths & Cabanas)', url: process.env['VERCEL'] ? '/guest' : 'http://127.0.0.1:4103/guest' } },
  'APP-06': { tableKey: 'cms_iptv_content_item', title: 'In-Room Dining, Cabana QR Ordering & Minimarket Delivery', submitLabel: 'Publish Content', filterColumn: 'channel_code', filterValue: 'SUPERAPP', externalLauncher: { badge: 'LIVE SUPERAPP :4103', label: 'In-Room Dining, Cabana QR & Minimarket Delivery', url: process.env['VERCEL'] ? '/guest' : 'http://127.0.0.1:4103/guest' } },
  'EXEC-02': { tableKey: 'finance_department_budget_target', title: 'Departmental Daily Budget & Prior-Year Targets', submitLabel: 'Save Budget Target' },
  'EXEC-14': { tableKey: 'master_reason_code', title: 'Mandatory Override & Void Reason Codes', submitLabel: 'Add Reason Code' },
  'OPS-05-PM': { tableKey: 'cmms_statutory_inspection_certificate', title: 'Statutory Equipment Inspection Certificates', submitLabel: 'Add Certificate' },
  'OPS-05-HAK': { tableKey: 'cmms_contractor_hakedis_claim', title: 'Contractor Hakediş Progress Billing Claims', submitLabel: 'Submit Hakediş Claim' },
  'FIN-12': { tableKey: 'cashier_shift_session', title: 'General Cashier Shift Blind-Drop Sessions', submitLabel: 'Open / Log Shift' },
  'FIN-12A': { tableKey: 'fx_daily_exchange_rate', title: 'Kur Farkı & Multi-Currency FX Revaluation Rates', submitLabel: 'Save FX Rate' },
  'FIN-17': { tableKey: 'retail_tenant_lease_contract', title: 'Commercial Retail Shop Leases & Ciro Rent', submitLabel: 'Add Retail Lease' },
  'TS-01': { tableKey: 'ts_period_calendar_master', title: 'Devremülk Period Calendar Master', submitLabel: 'Add Period' },
  'TS-02': { tableKey: 'ts_opc_lead_tour', title: 'OPC Sales Lounge & Tour Sessions', submitLabel: 'Register OPC Tour' },
  'TS-05': { tableKey: 'promissory_senet_note', title: 'Promissory Senet Vault Portfolio', submitLabel: 'Record Senet Note' },
  'TS-08A': { tableKey: 'hoa_annual_budget_project', title: 'HOA Operating Budget Projects', submitLabel: 'Create HOA Budget' },
  'TS-08B': { tableKey: 'hoa_aidat_installment_accrual', title: 'HOA Aidat Accruals & Delinquency Ledger', submitLabel: 'Post Aidat Accrual' },
  'PMS-11': { tableKey: 'channel_manager_connection', title: 'OTA Channel Manager Connections', submitLabel: 'Add OTA Channel' },
  'PMS-12': { tableKey: 'rms_rate_plan', title: 'RMS Rate Plans & Pricing Rules', submitLabel: 'Add Rate Plan' },
  'PMS-12-RTE': { tableKey: 'rms_rate_plan', title: 'Rate Plan Configuration', submitLabel: 'Save Rate Plan' },
  'RMS-01': { tableKey: 'rms_rate_plan', title: 'RMS Rate Plans', submitLabel: 'Add Rate Plan' },
  'RMS-01A': { tableKey: 'rms_rate_plan', title: 'RMS Rate Plans', submitLabel: 'Add Rate Plan' },
  'RMS-02': { tableKey: 'rms_rate_plan', title: 'RMS Rate Plans', submitLabel: 'Add Rate Plan' },
  'RMS-03': { tableKey: 'rms_rate_plan', title: 'RMS Rate Plans', submitLabel: 'Add Rate Plan' },
  'PMS-12-CHL': { tableKey: 'rms_child_age_bracket', title: 'Child Age Pricing Brackets', submitLabel: 'Add Child Bracket' },
  'PMS-12-AGE': { tableKey: 'rms_child_age_bracket', title: 'Child Age Pricing Brackets', submitLabel: 'Add Child Bracket' },
  'PMS-12-POL': { tableKey: 'cancellation_deposit_policy', title: 'Cancellation, Deposit & No-Show Policy Studio', submitLabel: 'Add Policy' },
  'PMS-12-CAL': { tableKey: 'rms_demand_calendar_day', title: 'Season, Holiday & Demand Event Calendar', submitLabel: 'Add Demand Day' },
  'PMS-12-FC': { tableKey: 'rms_pace_forecast_snapshot', title: 'Demand Forecast, Pickup & STLY Pace Analyzer', submitLabel: 'Log Forecast' },
  'PMS-12-GRP': { tableKey: 'group_block_master', title: 'Group & Allotment Displacement Blocks', submitLabel: 'Create Group Block' },
  'PMS-12-PKG': { tableKey: 'package_wrapper', title: 'Cross-Facility Package Wrappers & Allowances', submitLabel: 'Add Package' },
  'PMS-15': { tableKey: 'pay_by_link_intent', title: 'Call Center (CRO) Pay-by-Link Intents', submitLabel: 'Create Pay-by-Link' },
  'PMS-14-INB': { tableKey: 'to_voucher_price_check_queue', title: 'Tour Operator Voucher Price-Check Queue', submitLabel: 'Add Voucher Check' },
  'PMS-02-DEP': { tableKey: 'payment_card_preauth', title: 'Card Pre-Authorizations (read-only)', submitLabel: 'Record Deposit' },
  'SLS-01': { tableKey: 'sales_b2b_crm_opportunity', title: 'B2B, Corporate & MICE Sales CRM Pipeline', submitLabel: 'Add Opportunity' },
  'PMS-14A': { tableKey: 'b2b_tour_operator_contract', title: 'B2B Tour Operator Contracts & Tariffs', submitLabel: 'Add TO Contract' },
  'PMS-14B': { tableKey: 'b2b_allotment_daily_block', title: 'Tour Operator Daily Allotments & Release', submitLabel: 'Add Allotment Block' },
  'PMS-14C': { tableKey: 'b2b_eb_advance_cash_pool', title: 'Early Booking (EB) Advance Cash Burn-Down', submitLabel: 'Add EB Pool' },
  'PMS-14-SPO': { tableKey: 'b2b_contract_spo_offer', title: 'Special Promotion Offers (SPO) & Discounts', submitLabel: 'Publish SPO' },
  'PMS-14-CORP': { tableKey: 'corporate_rate_agreement', title: 'Corporate Negotiated Rates (LRA/NLRA)', submitLabel: 'Add Corp Agreement' },
  'PMS-08': { tableKey: 'group_block_master', title: 'Group Block, Rooming List & Master Folio Routing', submitLabel: 'Create Group Block' },
  'PMS-13A': { tableKey: 'mice_function_space', title: 'MICE Function Spaces & Capacity Matrix', submitLabel: 'Add Function Space' },
  'PMS-13B': { tableKey: 'banquet_event_order_beo', title: 'Banquet Event Order (BEO) Studio', submitLabel: 'Create BEO' },
  'SLS-02': { tableKey: 'banquet_event_order_beo', title: 'Banquet Floor Operations & Active BEOs', submitLabel: 'Create BEO' },
  'FIN-01': { tableKey: 'finance_department_budget_target', title: 'USALI 12th Ed. Departmental Budget & P&L Targets', submitLabel: 'Save Target' },
  'FIN-02': { tableKey: 'e_document_invoice', title: 'E-Document (e-Fatura / e-Arşiv / e-İrsaliye) Hub', submitLabel: 'Issue E-Document' },
  'FIN-03': { tableKey: 'statutory_tax_rate_schedule', title: 'Operational Tax & Konaklama Vergisi Schedule', submitLabel: 'Save Tax Rate' },
  'FIN-04': { tableKey: 'bank_pos_valor_settlement', title: 'Bank POS Valör Settlement & Chargeback Defense', submitLabel: 'Log POS Batch' },
  'FIN-09': { tableKey: 'finance_department_budget_target', title: 'USALI Departmental Budget & Forecast Studio', submitLabel: 'Save Budget' },
  'FIN-13': { tableKey: 'city_ledger_ar_settlement', title: 'City Ledger AR / AP Settlements & Kur Farkı', submitLabel: 'Record Settlement' },
  'FIN-15': { tableKey: 'finance_petty_cash_voucher', title: 'Property Petty Cash (İş Avansı) & Expense Claims', submitLabel: 'Add Voucher' },
  'FIN-16': { tableKey: 'finance_management_fee_accrual', title: 'Management Contract Fee & Owner Reporting Accruals', submitLabel: 'Record Fee Accrual' },
  'PMS-11-LOG': { tableKey: 'ota_sync_audit_log', title: 'OTA Channel Sync Audit Log', submitLabel: 'Log OTA Sync' },
  'PMS-06-CLS': { tableKey: 'cashier_shift_session', title: 'Cashier Shift Close & Blind Drop', submitLabel: 'Close Shift' },
  'FIN-05': { tableKey: 'payment_card_preauth', title: 'Payment Card Pre-Authorizations', submitLabel: 'Record Pre-Auth' },
  'FNB-01': { tableKey: 'pos_dining_table', title: 'POS Dining Tables & Floor Plan', submitLabel: 'Add Dining Table' },
  'FNB-02': { tableKey: 'pos_menu_plu_item', title: 'Multi-Station Kitchen Display (KDS) & Pass Expo Menu Routing', submitLabel: 'Add PLU Item', externalLauncher: { badge: 'LIVE KDS :4101', label: 'Multi-Station Kitchen Display (KDS) & Pass Expo', url: process.env['VERCEL'] ? '/kds' : 'http://127.0.0.1:4101/kds' } },
  'TS-09': { tableKey: 'utility_sub_meter_reading', title: 'Apartment & Retail Utility Sub-Meter Billing Console', submitLabel: 'Log Meter Reading' },
  'SYS-01': { tableKey: 'system_integration_credential', title: 'External Integration Credentials Vault', submitLabel: 'Save Credential' },
  'CRM-05': { tableKey: 'guest_message_template', title: 'Guest Message Templates', submitLabel: 'Save Template' },

  // Dept 05–08
  'GX-04': { tableKey: 'credential_media_pass', title: 'Gender-Segregated / Mixed Facility Schedule & Turnstile Controller', submitLabel: 'Issue Access Pass' },
  'OPS-02': { tableKey: 'hk_room_cleaning_task', title: 'Housekeeping Attendant Room Inspection Tasks', submitLabel: 'Log Inspection Task' },
  'OPS-07': { tableKey: 'hk_room_cleaning_task', title: 'Deep-Clean & Seasonal Room Rotation Schedule', submitLabel: 'Schedule Deep Clean' },
  'TECH-01': { tableKey: 'engineering_legionella_and_energy_log', title: 'Engineering Thermal Loop & Legionella Logs', submitLabel: 'Log Loop Reading' },
  'TECH-02': { tableKey: 'engineering_legionella_and_energy_log', title: 'Energy & Boiler Telemetry', submitLabel: 'Log Energy Reading' },
  'TECH-03': { tableKey: 'engineering_legionella_and_energy_log', title: 'Legionella & Potable Water Safety', submitLabel: 'Log Safety Test' },
  'TECH-04': { tableKey: 'engineering_legionella_and_energy_log', title: 'Utility & Geothermal Telemetry', submitLabel: 'Log Telemetry' },
  'ENG-01': { tableKey: 'engineering_legionella_and_energy_log', title: 'Engineering & Energy Logs', submitLabel: 'Log Reading' },

  // Dept 09–12
  'FNB-05': { tableKey: 'culinary_recipe_bom_header', title: 'Culinary Recipes & Menu Costing BOM', submitLabel: 'Add Recipe BOM' },
  'FNB-06': { tableKey: 'wms_cycle_count_and_market_list', title: 'Bar Stock, Open-Bottle & Pour Variance Console', submitLabel: 'Log Bar Stock Count', filterColumn: 'entry_type', filterValue: 'CYCLE_COUNT' },
  'WMS-05': { tableKey: 'culinary_recipe_bom_header', title: 'Kitchen Recipe & Portion Costing', submitLabel: 'Add Recipe BOM' },
  'WMS-01A': { tableKey: 'wms_requisition_header', title: 'Departmental Purchase Requisitions & Store Pulls', submitLabel: 'Create Requisition' },
  'WMS-01B': { tableKey: 'wms_rfq_bid_comparison', title: 'Purchasing RFQ & 3-Quote Bid Matrix', submitLabel: 'Record RFQ Bids' },
  'WMS-02': { tableKey: 'wms_blind_receiving_slip', title: 'Blind Receiving Dock & Cold-Chain Slips', submitLabel: 'Log Receiving Slip' },
  'WMS-03': { tableKey: 'wms_three_way_match_voucher', title: 'Automated 3-Way Match Vouchers (PO / Receiving / Invoice)', submitLabel: 'Record 3-Way Match' },
  'WMS-04': { tableKey: 'wms_depot_physical_lot', title: 'Multi-Depot FEFO Physical Stock Lots', submitLabel: 'Add Stock Lot' },
  'WMS-09A': { tableKey: 'wms_stock_movement_ledger', title: 'Spoilage, Expiration & Breakage Write-Off Ledger', submitLabel: 'Log Write-Off', filterColumn: 'movement_type', filterValue: 'SPOILAGE_WRITEOFF' },
  'WMS-09B': { tableKey: 'wms_stock_movement_ledger', title: 'Return-to-Vendor (RTV) Stock Movements', submitLabel: 'Log RTV Movement', filterColumn: 'movement_type', filterValue: 'RTV_VENDOR_RETURN' },
  'WMS-11': { tableKey: 'wms_sku_master', title: 'SKU Item Master, UoM & GL Costing Registry', submitLabel: 'Add SKU' },
  'WMS-12': { tableKey: 'wms_cycle_count_and_market_list', title: 'Mobile Stock-Take & Cycle-Count Entries', submitLabel: 'Log Cycle Count', filterColumn: 'entry_type', filterValue: 'CYCLE_COUNT' },
  'WMS-13': { tableKey: 'wms_cycle_count_and_market_list', title: 'Daily Fresh Perishables Market List', submitLabel: 'Add Market Item', filterColumn: 'entry_type', filterValue: 'MARKET_LIST' },
  'FNB-03': { tableKey: 'pos_menu_plu_item', title: 'Minimarket, Deli & Retail POS PLU Catalog', submitLabel: 'Add Retail PLU' },
  'FNB-07': { tableKey: 'pos_menu_plu_item', title: 'In-Room Dining & Villa Delivery Menu PLUs', submitLabel: 'Add IRD PLU' },
  'FNB-09': { tableKey: 'retail_tenant_lease_contract', title: 'Commercial Arcade & Concessionaire Leases', submitLabel: 'Add Lease' },
  'FNB-10': { tableKey: 'restaurant_table_reservation', title: 'Restaurant Host Reservations & AI Quota', submitLabel: 'Book Table' },
  'FNB-11': { tableKey: 'pos_menu_plu_item', title: 'POS Menu, PLU & KDS Routing Configurator', submitLabel: 'Add PLU Item' },
  'FNB-12': { tableKey: 'cashier_shift_session', title: 'Outlet End-of-Day (Z-Report) & Shift Closure', submitLabel: 'Log Outlet Shift' },
  'FNB-13': { tableKey: 'buffet_pan_replenishment_log', title: 'All-Inclusive Buffet Pan Replenishment & Waste Log', submitLabel: 'Log Buffet Pan' },
  'FNB-14': { tableKey: 'stewarding_oe_breakage_log', title: 'Stewarding Operating-Equipment (OE) Breakage Log', submitLabel: 'Log OE Breakage' },
  'OPS-04': { tableKey: 'laundry_batch_and_valet_order', title: 'Industrial Laundry & Linen Par Batches', submitLabel: 'Log Laundry Batch', filterColumn: 'batch_type', filterValue: 'HOUSE_LINEN' },
  'OPS-06': { tableKey: 'laundry_batch_and_valet_order', title: 'Guest Laundry, Pressing & Dry-Cleaning Orders', submitLabel: 'Log Guest Laundry', filterColumn: 'batch_type', filterValue: 'GUEST_VALET' },
  'OPS-08': { tableKey: 'hk_demirbas_and_loan_custody', title: 'Guest Loan-Item, Baby Equipment & Demirbaş Custody', submitLabel: 'Log Custody Item' },
  'OPS-05-LEG': { tableKey: 'engineering_legionella_and_energy_log', title: 'Legionella, Geothermal & Potable Water Safety Logs', submitLabel: 'Log Legionella Test' },
  'OPS-05-NRG': { tableKey: 'utility_sub_meter_reading', title: 'Energy, Water, Waste & Sub-Meter Telemetry', submitLabel: 'Log Meter Reading' },
  'OPS-05-PTW': { tableKey: 'cmms_ptw_fleet_and_grounds_log', title: 'Permit-to-Work (PTW) & Subcontractor Safety Gate', submitLabel: 'Issue PTW Permit', filterColumn: 'log_category', filterValue: 'PTW_PERMIT' },
  'OPS-05-FLT': { tableKey: 'cmms_ptw_fleet_and_grounds_log', title: 'Resort Vehicle, Shuttle & Electric Buggy Fleet Maintenance', submitLabel: 'Log Fleet Service', filterColumn: 'log_category', filterValue: 'FLEET_MAINT' },
  'OPS-05-GRD': { tableKey: 'cmms_ptw_fleet_and_grounds_log', title: 'Grounds, Forest, Irrigation & Pest-Control Planner', submitLabel: 'Log Grounds Task', filterColumn: 'log_category', filterValue: 'GROUNDS_PEST' },
  'WMS-06': { tableKey: 'culinary_recipe_bom_header', title: 'Butchery Carcass Yield & Sub-Cut Cost Allocation Console', submitLabel: 'Add Sub-Cut BOM' },
  'WMS-07': { tableKey: 'wms_blind_receiving_slip', title: 'Daily Food Safety (HACCP), Cold-Room & Cold-Chain Suite', submitLabel: 'Log Cold-Chain / HACCP' },
  'WMS-08': { tableKey: 'wms_stock_movement_ledger', title: 'Monthly Actual vs. Theoretical (AvT) Cost Variance Ledger', submitLabel: 'Log Stock Movement' },
  'WMS-09': { tableKey: 'wms_stock_movement_ledger', title: 'Spoilage, Write-Off & RTV Stock Movement Ledger', submitLabel: 'Log Stock Movement' },
  'WMS-10': { tableKey: 'wms_requisition_header', title: 'Forecast-Driven Kitchen Production & Daily Prep-List Requisitions', submitLabel: 'Create Prep Requisition' },
  'SPA-03': { tableKey: 'ftr_clinical_cure_session', title: 'Physiotherapy & Hydrotherapy Session Execution', submitLabel: 'Log FTR Session' },
  'SPA-04': { tableKey: 'medical_insurance_gop_guarantee', title: 'International Health Tourism KDV Exemption & Unbundling Gate', submitLabel: 'Add KDV / GOP Dossier' },
  'SPA-04B': { tableKey: 'medical_insurance_gop_guarantee', title: 'Foreign Patient Insurance & Guarantee-of-Payment (GOP) Tracker', submitLabel: 'Add GOP Dossier' },
  'SPA-05': { tableKey: 'spa_cabin_resource', title: 'Private Family Bath Suites (Aile Banyoları) Turnaround Board', submitLabel: 'Add Family Bath Suite' },
  'SPA-06': { tableKey: 'spa_service_menu_item', title: 'Spa Retail Upsell, Home-Care & Therapist Commission Console', submitLabel: 'Add Spa Item' },
  'SPA-07': { tableKey: 'hk_demirbas_and_loan_custody', title: 'Locker, Towel & Bathrobe Custody Console', submitLabel: 'Log Custody Item' },
  'SPA-08': { tableKey: 'pool_thermal_water_quality_log', title: 'Pool & Thermal Basin Water Quality (pH / Cl) & Lifeguard Log', submitLabel: 'Log Water Sample' },
  'SPA-09': { tableKey: 'spa_bath_slot_schedule', title: 'Multi-Day Wellness & Cure Package Progress Tracker', submitLabel: 'Add Wellness Slot' },
  'SPA-10': { tableKey: 'hr_shift_roster_assignment', title: 'Therapist Skill Matrix, Gender-Rule & Fatigue-Point Roster', submitLabel: 'Assign Therapist Shift' },
  'SPA-11': { tableKey: 'crm_loyalty_member_tier', title: 'Local Health-Club & Thermal Membership Console', submitLabel: 'Enroll Member' },
  'SPA-12': { tableKey: 'spa_health_intake_form', title: 'Digital Spa Health Intake & Contraindication Consent Pad', submitLabel: 'Save Health Intake' },
  'SPA-13': { tableKey: 'spa_service_menu_item', title: 'Spa Service Menu, Resource Requirement & Buffer Configurator', submitLabel: 'Add Spa Service' },

  // Dept 17–20
  'WEB-01': { tableKey: 'web_booking_engine_config', title: 'Direct Web Booking Engine (IBE) Configuration', submitLabel: 'Save IBE Channel' },
  'WEB-02': { tableKey: 'mkt_promo_code_campaign', title: 'Promo Codes, Corporate Codes & Flash Sales', submitLabel: 'Create Promo Code' },
  'WEB-03': { tableKey: 'web_booking_engine_config', title: 'IBE Funnel & Cart Recovery Configuration', submitLabel: 'Save IBE Rule' },
  'MKT-01': { tableKey: 'crm_cdp_rfm_segment', title: 'CDP Guest 360 & RFM Cohort Segments', submitLabel: 'Create RFM Segment' },
  'MKT-02': { tableKey: 'crm_loyalty_member_tier', title: 'Loyalty Program Members & Tiers', submitLabel: 'Enroll Member' },
  'MKT-03': { tableKey: 'gift_card_stored_value_voucher', title: 'Gift Cards & Stored Value Vouchers', submitLabel: 'Issue Gift Card' },
  'MKT-04': { tableKey: 'crm_cdp_rfm_segment', title: 'Campaign & Audience Segments', submitLabel: 'Create Segment' },
  'CMS-01': { tableKey: 'cms_iptv_content_item', title: 'Guest Portal CMS & IPTV Compendium Items', submitLabel: 'Publish Content' },
  'APP-08': { tableKey: 'cms_iptv_content_item', title: 'SuperApp & Digital Guest Content', submitLabel: 'Publish Item' },
  'KSK-01': { tableKey: 'kiosk_terminal_fleet', title: 'Self Check-In Kiosk Fleet Registry', submitLabel: 'Register Kiosk' },
  'SEC-01': { tableKey: 'security_incident_and_patrol_log', title: 'Security Patrols & Incident Logs', submitLabel: 'Log Patrol / Incident' },
  'SEC-02': { tableKey: 'security_incident_and_patrol_log', title: 'Guard Patrol Checkpoints & Incidents', submitLabel: 'Log Patrol' },
  'SEC-03': { tableKey: 'main_gate_access_log', title: 'Main Gate ANPR & Contractor Access Log', submitLabel: 'Log Gate Entry' },
  'SEC-04': { tableKey: 'security_incident_and_patrol_log', title: 'Electronic Lock Audit & Security Log', submitLabel: 'Log Lock Audit' },
  'SEC-05': { tableKey: 'security_incident_and_patrol_log', title: 'Incident Tutanak & CCTV Bookmarks', submitLabel: 'Log Incident' },
  'SEC-06': { tableKey: 'security_incident_and_patrol_log', title: 'Campus Security Command Log', submitLabel: 'Log Security Event' },
  'MED-01': { tableKey: 'infirmary_and_muster_log', title: 'Resort Infirmary, First-Aid & Muster Log', submitLabel: 'Log Infirmary Case' },
  'HR-01': { tableKey: 'hr_shift_roster_assignment', title: 'Demand-Driven Shift Roster & Tourism Denkleştirme Guard', submitLabel: 'Assign Shift' },
  'HR-02': { tableKey: 'hr_shift_roster_assignment', title: 'Time & Attendance (PDKS Puantaj) & Overtime Approval', submitLabel: 'Log Shift / Puantaj' },
  'HR-03': { tableKey: 'hr_payroll_advance_garnishment', title: 'Monthly Payroll Input & Salary Advances', submitLabel: 'Record Deduction' },
  'HR-03A': { tableKey: 'hr_payroll_advance_garnishment', title: 'Monthly Payroll Input, Salary Advance (Avans) & Bordro Export', submitLabel: 'Record Payroll Advance' },
  'HR-03B': { tableKey: 'hr_variable_earning_export_line', title: 'USALI Schedule 15 Departmental FTE & Labor Cost Analyzer', submitLabel: 'Add Labor Cost Line' },
  'HR-04': { tableKey: 'hr_lojman_bed_assignment', title: 'Staff Dormitory (Lojman) Bed Matrix & Shift Shuttle Counter', submitLabel: 'Assign Lojman Bed' },
  'HR-05': { tableKey: 'hr_isg_safety_certificate', title: 'Occupational Health & Safety (İSG Law 6331) & Certificates', submitLabel: 'Add İSG Certificate' },
  'HR-06': { tableKey: 'hr_leave_accrual_and_request', title: 'Leave Accruals & SGK Rapor Requests', submitLabel: 'Submit Leave' },
  'HR-07': { tableKey: 'hr_variable_earning_export_line', title: 'Tip-Pool, Room-Upsell Incentive & Spa Commission Distribution', submitLabel: 'Add Earning Line' },
  'HR-08': { tableKey: 'hr_exit_clearance_record', title: 'Employee Exit, Access Revocation & Asset Clearance Console', submitLabel: 'Create Exit Clearance' },
  'HR-09': { tableKey: 'hr_recruitment_candidate', title: 'Seasonal Recruitment, Re-Hire Pool & Pre-Day-1 Onboarding', submitLabel: 'Add Candidate' },
  'HR-10': { tableKey: 'hr_employee_operational_card', title: 'Digital Personnel File (Özlük Dosyası), Uniform Zimmet & Permits', submitLabel: 'Add Personnel Card' },
  'HR-11': { tableKey: 'hr_leave_accrual_and_request', title: 'Annual Leave, Shift-Off & Sick Leave (e-Rapor) Tracker', submitLabel: 'Submit Leave Request' },
  'HR-12': { tableKey: 'hr_shift_roster_assignment', title: 'Employee Self-Service (ESS) & Micro-Training (LMS) Roster', submitLabel: 'Assign Shift' },

  // Batch 4 — Timeshare/HOA, Guest Experience, Recreation & Medical Spa (25 screens)
  'TS-03': { tableKey: 'timeshare_deed_contract', title: 'Statutory Contract & Pre-Information Generator (KMK vs. TKHK)', submitLabel: 'Create TS Contract' },
  'TS-04': { tableKey: 'timeshare_deed_contract', title: '14-Day Statutory Cooling-Off (Cayma) & Cancellation Tracker', submitLabel: 'Record Contract / Cayma' },
  'TS-06': { tableKey: 'ts_annual_usage_election', title: 'Owner Annual Usage Election, Split-Week & Guest Authorization', submitLabel: 'Record Usage Election' },
  'TS-07': { tableKey: 'ts_club_points_ledger', title: 'Vacation Club Points (ClubPoints), Season Multipliers & Exchange', submitLabel: 'Post Points Entry' },
  'TS-10': { tableKey: 'rental_pool_consignment_payout', title: 'Owner Rental Pool (Kiralama Havuzu), Aidat Mahsup & Payouts', submitLabel: 'Record Pool Payout' },
  'TS-11': { tableKey: 'ts_tapu_transfer_dossier', title: 'Title Deed Transfer (Tapu Devri), Resale & 4-Gate WebTapu Desk', submitLabel: 'Open Transfer Dossier' },
  'TS-12': { tableKey: 'hoa_general_assembly_proxy_vote', title: '634 KMK Art. 31 General Assembly Quorum, Proxy & Voting Tally', submitLabel: 'Record Proxy Vote' },
  'TS-13': { tableKey: 'ts_opc_lead_tour', title: 'OPC Lead Qualification, Tour Invitation & Gift Voucher Desk', submitLabel: 'Log OPC Lead Tour' },
  'TS-14': { tableKey: 'ts_qa_and_commission_ledger', title: 'Post-Sale QA Verification, Rep Commission & Clawback Console', submitLabel: 'Record Commission' },
  'GX-01': { tableKey: 'guest_concierge_request', title: 'Concierge & Multi-Channel Guest Requests', submitLabel: 'Log Concierge Request', filterColumn: 'request_category', filterValue: 'CONCIERGE' },
  'GX-02': { tableKey: 'kids_club_custody_session', title: 'Kids Club Biometric Custody & Check-In/Out', submitLabel: 'Check In Child' },
  'GX-03': { tableKey: 'activity_risk_waiver_log', title: 'Adventure Park & Activity Risk Waiver Registry', submitLabel: 'Record Signed Waiver' },
  'GX-05': { tableKey: 'recreation_activity_and_babysitting_schedule', title: 'Daily Animation & Entertainment Schedule', submitLabel: 'Schedule Activity', filterColumn: 'schedule_type', filterValue: 'ENTERTAINMENT' },
  'GX-06': { tableKey: 'recreation_rental_and_cabana_booking', title: 'Thermal Pool Cabanas & VIP Gazebo Bookings', submitLabel: 'Book Cabana', filterColumn: 'resource_type', filterValue: 'CABANA_THERMAL' },
  'GX-07': { tableKey: 'transport_shuttle_manifest', title: 'Excursion Bus Seat-Map, Kumanya & Tour Concession Console', submitLabel: 'Schedule Excursion' },
  'GX-09': { tableKey: 'recreation_rental_and_cabana_booking', title: 'E-Bike, Equipment & Recreation Rentals', submitLabel: 'Log Equipment Rental', filterColumn: 'resource_type', filterValue: 'E_BIKE_RENTAL' },
  'GX-10': { tableKey: 'guest_concierge_request', title: 'In-Stay Comfort Pulse & Service Recovery', submitLabel: 'Log Recovery Ticket', filterColumn: 'request_category', filterValue: 'SERVICE_RECOVERY' },
  'GX-11': { tableKey: 'transport_shuttle_manifest', title: 'VIP Airport & Private Transfer Manifests', submitLabel: 'Schedule Transfer' },
  'GX-12': { tableKey: 'lost_and_found_item', title: 'Lost & Found Custody Vault & Bin Tracking', submitLabel: 'Log Found Item' },
  'GX-13': { tableKey: 'guest_concierge_request', title: 'VIP Pre-Arrival Preferences & Amenities', submitLabel: 'Add VIP Amenity', filterColumn: 'request_category', filterValue: 'VIP_AMENITY' },
  'GX-15': { tableKey: 'recreation_rental_and_cabana_booking', title: 'Sports Court, Tee-Time & Group Class Booking Grid', submitLabel: 'Book Court / Asset', filterColumn: 'resource_type', filterValue: 'TENNIS_COURT' },
  'GX-16': { tableKey: 'recreation_activity_and_babysitting_schedule', title: 'Babysitting & Private Nanny Roster', submitLabel: 'Book Babysitting', filterColumn: 'schedule_type', filterValue: 'BABYSITTING' },
  'OPS-03A': { tableKey: 'bell_luggage_custody_tag', title: 'Bell Desk Luggage Custody & Room Delivery Tags', submitLabel: 'Tag Luggage' },
  'SPA-01': { tableKey: 'spa_appointment_booking', title: '4D Thermal Spa & Therapist Appointment Grid', submitLabel: 'Book Spa Session' },
  'SPA-02': { tableKey: 'ftr_clinical_cure_session', title: 'FTR Clinical Rehab, ICD-10 & HBYS Cure Sessions', submitLabel: 'Log FTR Session' },
};

export function renderLivePgPanelForScreen(
  screenCode: string,
  liveState?: LiveScreenStateSnapshot | unknown,
): VNode | null {
  const resolvedLiveState = liveState as LiveScreenStateSnapshot | undefined;
  const norm = screenCode.trim().toUpperCase();
  if (norm === 'PMS-11') {
    return <LiveOtaChannelManagerPanel liveState={resolvedLiveState} />;
  }
  if (norm === 'PMS-12-FC') {
    return <LiveRmsPacePanel liveState={resolvedLiveState} />;
  }
  if (norm === 'PMS-12' || norm === 'PMS-12-RTE' || norm === 'RMS-01' || norm === 'RMS-01A' || norm === 'RMS-02' || norm === 'RMS-03') {
    return <LiveRmsRateCalendarPanel liveState={resolvedLiveState} />;
  }
  if (norm.startsWith('RPT-') || norm === 'EXEC-10' || norm === 'EXEC-11' || norm === 'EXEC-12' || norm === 'OPS-02') {
    return null;
  }
  if (norm === 'PMS-02-RES' || norm === 'PMS-02' || norm === 'PMS-02-WL' || norm === 'PMS-03-OUT' || norm === 'CRS-01' || norm === 'CRS-02' || norm === 'CRS-03') {
    return <LiveReservationLifecyclePanel liveState={resolvedLiveState} />;
  }
  if (norm === 'OPS-01' || norm === 'OPS-09') {
    return <LiveHousekeepingBoardPanel liveState={resolvedLiveState} />;
  }
  if (norm === 'OPS-05') {
    return <LiveCmmsWorkOrderPanel liveState={resolvedLiveState} />;
  }
  if (norm === 'EXEC-04') {
    return <LiveStaffAdminPanel liveState={resolvedLiveState} />;
  }
  if (norm === 'EXEC-01A' || norm === 'EXEC-01') {
    return <LiveManagementFlashPanel liveState={resolvedLiveState} />;
  }
  const binding = SCREEN_PG_TABLE_MAP[norm];
  if (!binding) {
    return null;
  }
  return (
    <div className="my-4 space-y-4">
      {norm === 'PMS-06' || norm === 'PMS-06-CLS' || norm === 'FIN-12' ? (
        <LiveFoCashierShiftWorkbench liveState={resolvedLiveState} />
      ) : norm === 'PMS-02-DEP' ? (
        <LiveAdvanceDepositWorkbench liveState={resolvedLiveState} />
      ) : norm === 'FIN-02' ? (
        <LiveFin02EDocumentWorkbench liveState={resolvedLiveState} />
      ) : norm === 'FIN-04' ? (
        <LiveFin04BankPosValorWorkbench liveState={resolvedLiveState} />
      ) : norm === 'FIN-13' ? (
        <LiveFin13CityLedgerWorkbench liveState={resolvedLiveState} />
      ) : norm === 'PMS-08' ? (
        <LivePms08GroupMasterWorkbench liveState={resolvedLiveState} />
      ) : norm === 'PMS-14B' ? (
        <LivePms14BAllotmentWorkbench liveState={resolvedLiveState} />
      ) : norm === 'SPA-01' ||
        norm === 'SPA-02' ||
        norm === 'SPA-03' ||
        norm === 'SPA-04' ||
        norm === 'SPA-04B' ||
        norm === 'SPA-05' ||
        norm === 'SPA-06' ? (
        <LiveSpaOperationalWorkbench liveState={resolvedLiveState} />
      ) : norm === 'WMS-02' ? (
        <LiveWms02BlindReceivingWorkbench />
      ) : norm === 'TS-05' ? (
        <div className="space-y-4">
          <LiveTs05CaymaSenetWorkbench />
          <LiveTsAidatBatchWorkbench liveState={resolvedLiveState} />
        </div>
      ) : norm === 'TS-10' ? (
        <div className="space-y-4">
          <LiveTsOwnerStatementLauncher />
          <LiveTsAidatBatchWorkbench liveState={resolvedLiveState} />
        </div>
      ) : /^TS-(0[1-9]|1[0-4])$/.test(norm) ? (
        <LiveTsAidatBatchWorkbench liveState={resolvedLiveState} />
      ) : norm === 'PMS-15' ? (
        <LiveServiceTicketWorkbench
          defaultInboundChannel="CALL_CENTER"
          defaultCategoryCode="RESERVATION_INQUIRY"
          defaultTargetDeptNo={3}
          title="Call Center (CRO) Unified Ticket Intake & Cross-Department Dispatch"
        />
      ) : norm === 'OPS-00' ? (
        <LiveServiceTicketWorkbench
          defaultInboundChannel="FRONT_DESK"
          defaultCategoryCode="GENERAL_SUPPORT"
          defaultTargetDeptNo={5}
          title="Cross-Department Communications & Live Service Ticket Inbox"
        />
      ) : norm === 'GX-01' || norm === 'GX-10' ? (
        <LiveServiceTicketWorkbench
          defaultInboundChannel="FRONT_DESK"
          defaultCategoryCode={norm === 'GX-10' ? 'VIP_RECOVERY' : 'GENERAL_SUPPORT'}
          defaultTargetDeptNo={6}
          title={
            norm === 'GX-10'
              ? 'In-Stay Comfort Pulse, NPS & Service Recovery Dispatch'
              : 'Concierge & Multi-Channel Guest Ticket Dispatch'
          }
        />
      ) : null}
      <LivePgDomainTable
        tableKey={binding.tableKey}
        liveState={resolvedLiveState}
        title={binding.title}
        submitLabel={binding.submitLabel}
        filterColumn={binding.filterColumn}
        filterValue={binding.filterValue}
        externalLauncher={binding.externalLauncher}
      />
    </div>
  );
}
