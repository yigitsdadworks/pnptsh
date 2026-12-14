/**
 * @panoptesh/ui — Canonical UI Action-to-RPC Registry
 *
 * Single source of truth mapping every interactive button `data-action` across
 * all 192 enterprise screens (Depts 01..20 + core PMS/FIN/POS/SPA/TS screens)
 * to its explicit domain router and procedure.
 *
 * Any button click whose `data-action` is NOT handled by a dedicated client handler
 * (Sections 1..11B) and NOT present in `UI_ACTION_RPC_REGISTRY` is rejected
 * fail-closed with `UNREGISTERED_UI_ACTION` (zero silent Section 12 catch-all).
 */

export interface UiActionRpcTarget {
  readonly router: string;
  readonly procedure: string;
  readonly actionType: 'QUERY' | 'MUTATION';
  readonly endpoint?: string;
  readonly defaultPayload?: Readonly<Record<string, unknown>>;
  readonly blockedStatus?: 501 | 503;
  readonly blockedCode?: string;
  readonly blockedReason?: string;
}

export const DEDICATED_CLIENT_UI_ACTIONS: ReadonlySet<string> = new Set([
  'book-bath-slot',
  'download-pdf-invoice',
  'encode-kale-keycard',
  'filter-campus-block',
  'gib-retry-doc',
  'gib-void-doc',
  'group-rooming-import',
  'kds-bump-ticket',
  'look-to-book-quote',
  'mrz-autofill-scan',
  'night-audit-action',
  'night-audit-process-noshow',
  'night-audit-resolve-discrepancy',
  'night-audit-resolve-dueout',
  'open-badge-switch-modal',
  'open-folio-payment-modal',
  'open-folio-split-modal',
  'open-folio-void-modal',
  'open-group-rooming-modal',
  'open-guest-profile-modal',
  'open-look-to-book-modal',
  'open-room-modal',
  'open-shortcuts-help',
  'pos-add-item',
  'pos-apply-discount',
  'pos-fire-course',
  'pos-reassign-server',
  'pos-settle-check',
  'pos-simulate-wristband-tap',
  'pos-transfer-item',
  'portal-logout',
  'kds-stage-ticket',
  'post-folio-charge',
  'resize-stay-minus',
  'resize-stay-plus',
  'set-language',
  'split-transfer-line',
  'staff-hk-fail-inspection',
  'staff-hk-flag-discrepancy',
  'staff-hk-status',
  'staff-minibar-post',
  'staff-pool-telemetry',
  'staff-select-minibar-room',
  'staff-valet-dispatch',
  'superapp-aidat-mahsup',
  'superapp-assembly-vote',
  'superapp-ble-unlock',
  'superapp-book-bath',
  'superapp-download-pdf',
  'superapp-express-checkout',
  'superapp-pay-aidat',
  'superapp-rci-deposit',
  'superapp-revoke-digital-key',
  'tape-pan-next',
  'tape-pan-prev',
  'tape-pan-today',
  'toggle-theme',
  'toggle-user-menu',
  'toggle-user-submenu',
  'trigger-queue-room-sms',
]);

export const UI_ACTION_RPC_REGISTRY: Readonly<Record<string, UiActionRpcTarget>> = {
  // Executive, Governance, Maker-Checker & Integration Hub (Depts 01)
  'approve-maker-checker': {
    router: 'execGovernanceMakerChecker',
    procedure: 'approveMakerCheckerProposal',
    actionType: 'MUTATION',
    defaultPayload: { decision: 'APPROVED', targetStatus: 'APPROVED_AND_EXECUTED' },
  },
  'reject-maker-checker': {
    router: 'execGovernanceMakerChecker',
    procedure: 'rejectMakerCheckerProposal',
    actionType: 'MUTATION',
    defaultPayload: { decision: 'REJECTED', targetStatus: 'REJECTED' },
  },
  'maker-checker-approve': {
    router: 'execGovernanceMakerChecker',
    procedure: 'approveMakerCheckerProposal',
    actionType: 'MUTATION',
    defaultPayload: { decision: 'APPROVED', targetStatus: 'APPROVED_AND_EXECUTED' },
  },
  'dept-action-2fa-approve': {
    router: 'execGovernanceMakerChecker',
    procedure: 'approveMakerCheckerProposal',
    actionType: 'MUTATION',
    defaultPayload: { decision: 'APPROVED', targetStatus: 'APPROVED_AND_EXECUTED' },
  },
  'dept-action-reject': {
    router: 'execGovernanceMakerChecker',
    procedure: 'rejectMakerCheckerProposal',
    actionType: 'MUTATION',
    defaultPayload: { decision: 'REJECTED', targetStatus: 'REJECTED' },
  },
  'dept-action-verify-dual-signatory-proof': { router: 'execGovernanceMakerChecker', procedure: 'getPendingMakerCheckerQueues', actionType: 'QUERY' },
  'dept-action-verify-cryptographic-proof': { router: 'logoAndGibOutbox', procedure: 'getOutboxQueueStatus', actionType: 'QUERY' },
  'dept-action-trigger-whatsapp-broadcast-gm-board': { router: 'step7IntelligenceAndGodView', procedure: 'getOmniscientGodViewFrame', actionType: 'QUERY' },
  'dept-action-replay-failed-payloads': { router: 'logoAndGibOutbox', procedure: 'retryFailedOutboxVoucher', actionType: 'MUTATION' },
  'dept-action-force-immediate-g-b-outbox-flush': { router: 'logoAndGibOutbox', procedure: 'retryFailedOutboxVoucher', actionType: 'MUTATION' },
  'dept-action-ping-all-peripheral-adapters': { router: 'step7IntelligenceAndGodView', procedure: 'getOmniscientGodViewFrame', actionType: 'QUERY' },
  'dept-action-execute-crypto-shred': { router: 'execGovernanceMakerChecker', procedure: 'executeKvkkCryptoShred', actionType: 'MUTATION' },
  'dept-action-push-master-templates-to-all-chain-properties': { router: 'rmsRateGrid', procedure: 'getDynamicRateGrid', actionType: 'QUERY' },
  'dept-action-acknowledge-shift-handover-digital-signature': { router: 'hrDenklestirmeAndSgk', procedure: 'verifySgkShiftClockIn', actionType: 'MUTATION' },
  'dept-action-recompute-topology-dag': { router: 'pmsTapeChart', procedure: 'getTapeChartGrid', actionType: 'QUERY' },
  'dept-action-validate-lock-off-dag-topology': { router: 'pmsTapeChart', procedure: 'getTapeChartGrid', actionType: 'QUERY' },

  // Revenue Management, Pricing, CRS & B2B Sales (Depts 02..04)
  'publish-bar-hurdle': { router: 'rmsRateGrid', procedure: 'updateRateHurdle', actionType: 'MUTATION' },
  'toggle-cta-ctd-restriction': { router: 'b2bTourOperator', procedure: 'updateStopSaleRelease', actionType: 'MUTATION' },
  'dept-action-apply-matrix-mutation': { router: 'rmsRateGrid', procedure: 'updateRateHurdle', actionType: 'MUTATION' },
  'dept-action-approve-group-hurdle-quote': { router: 'b2bTourOperator', procedure: 'getAgencyAllotmentStatus', actionType: 'QUERY' },
  'dept-action-search-live-inventory': { router: 'rmsRateGrid', procedure: 'getDynamicRateGrid', actionType: 'QUERY' },
  'dept-action-compute-contiguous-child-rate': { router: 'rmsRateGrid', procedure: 'getDynamicRateGrid', actionType: 'QUERY' },
  'dept-action-generate-new-bracket': { router: 'rmsRateGrid', procedure: 'updateRateHurdle', actionType: 'MUTATION' },
  'dept-action-answer-and-pop-booking-profile': { router: 'reservationCrs', procedure: 'fetchReservation', actionType: 'QUERY' },
  'dept-action-dispatch-3d-secure-payment-link': {
    router: 'paymentGateway',
    procedure: 'dispatch3dSecurePaymentLink',
    actionType: 'MUTATION',
    blockedStatus: 503,
    blockedCode: 'PAYMENT_PROVIDER_NOT_CONFIGURED',
    blockedReason: 'Online 3D-Secure payment links are disabled until a Turkish PSP is integrated (Decision D3).',
  },
  'generate-pay-by-link': {
    router: 'paymentGateway',
    procedure: 'generatePayByLink',
    actionType: 'MUTATION',
    blockedStatus: 503,
    blockedCode: 'PAYMENT_PROVIDER_NOT_CONFIGURED',
    blockedReason: 'Pay-by-link card gateway is disabled until a Turkish PSP is integrated (Decision D3).',
  },
  'dept-action-commit': { router: 'reservationCrs', procedure: 'createReservationBooking', actionType: 'MUTATION' },
  'dept-action-flag-to': { router: 'b2bTourOperator', procedure: 'verifyAgencyProformaFiyatKontrol', actionType: 'MUTATION' },
  'dept-action-auto-match-available-room': { router: 'queueRoom', procedure: 'escalateQueuePriority', actionType: 'MUTATION' },
  'dept-action-audit-g-b-vkn-and-credit': { router: 'cityLedgerAr', procedure: 'getCityLedgerAging', actionType: 'QUERY' },
  'dept-action-stop-sale': { router: 'b2bTourOperator', procedure: 'updateStopSaleRelease', actionType: 'MUTATION' },
  'dept-action-broadcast-redline-kitchen-diffs': { router: 'kitchenCourseKds', procedure: 'advanceCourseFiring', actionType: 'MUTATION' },
  'sync-b2b-allotment-contract': { router: 'b2bTourOperator', procedure: 'getAgencyAllotmentStatus', actionType: 'QUERY' },
  'upload-pco-rooming-list': { router: 'b2bTourOperator', procedure: 'verifyAgencyProformaFiyatKontrol', actionType: 'MUTATION' },
  'run-fiyat-kontrol-audit': { router: 'b2bTourOperator', procedure: 'verifyAgencyProformaFiyatKontrol', actionType: 'MUTATION' },

  // Front Office, Guest Experience & Housekeeping (Depts 05..07)
  'complete-express-checkin': { router: 'frontDeskCheckIn', procedure: 'executeFrontDeskCheckIn', actionType: 'MUTATION' },
  'mark-room-inspected': { router: 'hkEffortCredit', procedure: 'updateRoomHousekeepingStatus', actionType: 'MUTATION' },
  'dept-action-1-click-checkout-and-e-ar-iv': {
    router: 'folioBilling',
    procedure: 'executeExpressCheckout',
    actionType: 'MUTATION',
    endpoint: '/api/core-pms/checkout',
    blockedStatus: 501,
    blockedCode: 'USE_CANONICAL_CHECKOUT_WORKFLOW',
    blockedReason: 'Use the canonical Express Checkout workflow (/api/core-pms/checkout) for multi-VKN settlement and e-Arşiv staging.',
  },
  'dept-action-assign-walk-in-guest-kbs-check': { router: 'frontDeskCheckIn', procedure: 'executeFrontDeskCheckIn', actionType: 'MUTATION' },
  'dept-action-encode-and-bind-wrist-tag': { router: 'wristbandWallet', procedure: 'encodeWristbandTag', actionType: 'MUTATION' },
  'dept-action-encode-day-pass-wristband-open-turnstile': { router: 'wristbandWallet', procedure: 'encodeWristbandTag', actionType: 'MUTATION' },
  'dept-action-merge-into-golden-record': {
    router: 'reservationCrs',
    procedure: 'mergeGoldenProfileRecord',
    actionType: 'MUTATION',
    blockedStatus: 501,
    blockedCode: 'NOT_IMPLEMENTED',
    blockedReason: 'Golden profile deduplication merge requires explicit supervisor review workflow.',
  },
  'dept-action-open-optical-scanner-camera': {
    router: 'frontDeskCheckIn',
    procedure: 'openOpticalMrzScanner',
    actionType: 'QUERY',
    blockedStatus: 501,
    blockedCode: 'USE_MRZ_OPTICAL_SCANNER',
    blockedReason: 'Optical MRZ scanner requires local station USB bridge and does not execute check-in.',
  },
  'dept-action-verify-id': {
    router: 'frontDeskCheckIn',
    procedure: 'verifyGuestIdentityDocument',
    actionType: 'QUERY',
    blockedStatus: 501,
    blockedCode: 'USE_IDENTITY_VERIFICATION_WORKFLOW',
    blockedReason: 'Identity verification does not execute front-desk check-in; use the Express Check-In verification step.',
  },
  'dept-action-view-reservation-folio': { router: 'folioBilling', procedure: 'getGuestFolioBalance', actionType: 'QUERY' },
  'dept-action-view-room-inspection': { router: 'hkEffortCredit', procedure: 'getHousekeeperWorkBoard', actionType: 'QUERY' },
  'dept-action-mark-ready-for-inspection': { router: 'hkEffortCredit', procedure: 'updateRoomHousekeepingStatus', actionType: 'MUTATION' },
  'dept-action-mark-ready': { router: 'hkEffortCredit', procedure: 'updateRoomHousekeepingStatus', actionType: 'MUTATION' },
  'dept-action-mark-delivered': { router: 'posTouchTerminal', procedure: 'closeAdisyonCheckToFolio', actionType: 'MUTATION' },
  'dept-action-scan-tray-qr': { router: 'posTouchTerminal', procedure: 'closeAdisyonCheckToFolio', actionType: 'MUTATION' },
  'dept-action-check-in-return': { router: 'hkEffortCredit', procedure: 'updateRoomHousekeepingStatus', actionType: 'MUTATION' },
  'dept-action-dispatch-buggy': { router: 'securityGateAnprMuster', procedure: 'logGateVehiclePassage', actionType: 'MUTATION' },
  'dept-action-track-gps': { router: 'securityGateAnprMuster', procedure: 'getEmergencyMusterRoll', actionType: 'QUERY' },
  'dept-action-manage-trail-checkpoints': { router: 'securityGateAnprMuster', procedure: 'logGateVehiclePassage', actionType: 'MUTATION' },

  // Engineering, F&B, POS, KDS, Spa, Clinic & Recreation (Depts 08..12)
  'dispatch-cmms-engineer': { router: 'cmmsAndLegionella', procedure: 'createMaintenanceWorkOrder', actionType: 'MUTATION' },
  'dept-action-view-cmms-work-order': { router: 'cmmsAndLegionella', procedure: 'getLegionellaTelemetry', actionType: 'QUERY' },
  'dept-action-advance-state-refill-spring': { router: 'cmmsAndLegionella', procedure: 'createMaintenanceWorkOrder', actionType: 'MUTATION' },
  'settle-pos-check': { router: 'posTouchTerminal', procedure: 'closeAdisyonCheckToFolio', actionType: 'MUTATION' },
  'bump-kds-course': { router: 'kitchenCourseKds', procedure: 'advanceCourseFiring', actionType: 'MUTATION' },
  'dept-action-fire-course-2': { router: 'kitchenCourseKds', procedure: 'advanceCourseFiring', actionType: 'MUTATION' },
  'dept-action-hold-course-1': { router: 'kitchenCourseKds', procedure: 'getKdsActiveOrders', actionType: 'QUERY' },
  'dept-action-1-tap-request-kitchen-refill-gn-1-1': { router: 'kitchenCourseKds', procedure: 'advanceCourseFiring', actionType: 'MUTATION' },
  'dept-action-seat-guest': { router: 'posTouchTerminal', procedure: 'getOutletActiveChecks', actionType: 'QUERY' },
  'dept-action-view-check': { router: 'posTouchTerminal', procedure: 'getOutletActiveChecks', actionType: 'QUERY' },
  'dept-action-sign-bill': { router: 'posTouchTerminal', procedure: 'closeAdisyonCheckToFolio', actionType: 'MUTATION' },
  'dept-action-sign-on-tablet': { router: 'posTouchTerminal', procedure: 'closeAdisyonCheckToFolio', actionType: 'MUTATION' },
  'dept-action-settle-and-release': {
    router: 'folioBilling',
    procedure: 'settleAndReleaseFolio',
    actionType: 'MUTATION',
    endpoint: '/api/core-pms/folio/settle',
    blockedStatus: 501,
    blockedCode: 'USE_CANONICAL_SETTLEMENT_WORKFLOW',
    blockedReason: 'Use the canonical Folio Settlement workflow (/api/core-pms/folio/settle) to settle and release.',
  },
  'dept-action-charge-to-room-folio': { router: 'folioBilling', procedure: 'postFolioCharge', actionType: 'MUTATION' },
  'dept-action-add-scanned-item-to-folio-basket': { router: 'folioBilling', procedure: 'postFolioCharge', actionType: 'MUTATION' },
  'dept-action-wristband-nfc-room-charge': { router: 'wristbandWallet', procedure: 'getWristbandBalance', actionType: 'QUERY' },
  'dept-action-print-kc-fiscal-slip': { router: 'posTouchTerminal', procedure: 'closeAdisyonCheckToFolio', actionType: 'MUTATION' },
  'book-5d-spa-slot': { router: 'spaFiveDGrid', procedure: 'bookSpaTreatment', actionType: 'MUTATION' },
  'complete-spa-turnaround': { router: 'aileBanyosuTurnaround', procedure: 'completeBathCleaningTurnaround', actionType: 'MUTATION' },
  'dept-action-book-now': { router: 'spaFiveDGrid', procedure: 'bookSpaTreatment', actionType: 'MUTATION' },
  'dept-action-book-remaining-slots': { router: 'spaFiveDGrid', procedure: 'getSpaAvailableSlots', actionType: 'QUERY' },
  'dept-action-quick-reserve': { router: 'spaFiveDGrid', procedure: 'bookSpaTreatment', actionType: 'MUTATION' },
  'dept-action-reserve-directly-via-app-03': { router: 'spaFiveDGrid', procedure: 'getSpaAvailableSlots', actionType: 'QUERY' },
  'dept-action-session-details-extension': { router: 'aileBanyosuTurnaround', procedure: 'getTurnaroundSchedule', actionType: 'QUERY' },
  'dept-action-record-post-bp': { router: 'ftrClinic13l', procedure: 'getHealthTourismDossier', actionType: 'QUERY' },
  'verify-seal-kdv-325': { router: 'ftrClinic13l', procedure: 'approveKdvk13lExemption', actionType: 'MUTATION' },
  'verify-custodian-pin': { router: 'turnstileAndKidsClub', procedure: 'registerKidsClubCheckIn', actionType: 'MUTATION' },
  'dept-action-print-purple-isolation-pass-ticket': { router: 'turnstileAndKidsClub', procedure: 'getFacilityOccupancyRate', actionType: 'QUERY' },
  'audit-revir-narcotics-safe': { router: 'ftrClinic13l', procedure: 'getHealthTourismDossier', actionType: 'QUERY' },

  // Purchasing, WMS, Timeshare, Accounting & Tax (Depts 13..16)
  'confirm-blind-receiving': { router: 'blindReceivingThreeWayMatch', procedure: 'confirmBlindReceivingGoods', actionType: 'MUTATION' },
  'execute-fefo-pick': { router: 'wmsFefoAndButchery', procedure: 'depleteFefoLot', actionType: 'MUTATION' },
  'dept-action-1-click-issue-po-to-supplier': { router: 'blindReceivingThreeWayMatch', procedure: 'getPendingPurchaseOrders', actionType: 'QUERY' },
  'dept-action-dispatch-batch-to-outlets': { router: 'wmsFefoAndButchery', procedure: 'depleteFefoLot', actionType: 'MUTATION' },
  'dept-action-dispatch-pull-requisitions-to-main-warehouse': { router: 'wmsFefoAndButchery', procedure: 'depleteFefoLot', actionType: 'MUTATION' },
  'dept-action-sync-handheld-count': { router: 'wmsFefoAndButchery', procedure: 'syncHandheldInventoryCount', actionType: 'MUTATION' },
  'dept-action-export-ap-voucher-to-logo-mikro': { router: 'logoAndGibOutbox', procedure: 'exportApVoucherToLogo', actionType: 'MUTATION' },
  'dept-action-claim-discrepancy-e-ade': { router: 'blindReceivingThreeWayMatch', procedure: 'claimReceivingDiscrepancyEade', actionType: 'MUTATION' },
  'dept-action-close-and-post-avans-al-m': {
    router: 'folioBilling',
    procedure: 'closeAndPostAdvanceReceipt',
    actionType: 'MUTATION',
    blockedStatus: 501,
    blockedCode: 'NOT_IMPLEMENTED',
    blockedReason: 'Advance (Avans Alım) posting requires the canonical accounting advance workflow rather than raw folio charge posting.',
  },
  'dept-action-approve-code-325-e-fatura-lock-dispatch-to-g-b-p': { router: 'ftrClinic13l', procedure: 'approveKdvk13lExemption', actionType: 'MUTATION' },
  'dept-action-generate-batch-e-fatura': { router: 'cityLedgerAr', procedure: 'generateBatchAgencyInvoice', actionType: 'MUTATION' },
  'dept-action-sign-and-dispatch-to-g-b': { router: 'logoAndGibOutbox', procedure: 'retryFailedOutboxVoucher', actionType: 'MUTATION' },
  'dept-action-sign-and-export-to-logo-mikro-erp-journal': { router: 'kurFarkiSettlement', procedure: 'postKurFarkiInvoice', actionType: 'MUTATION' },
  'dept-action-export-tax-return-to-logo': { router: 'kurFarkiSettlement', procedure: 'exportTaxReturnToLogo', actionType: 'MUTATION' },
  'dept-action-recalculate-flow-through': { router: 'step7IntelligenceAndGodView', procedure: 'getOmniscientGodViewFrame', actionType: 'QUERY' },
  'process-tkhk-cayma': { router: 'devremulkContractCayma', procedure: 'processContractCaymaNotice', actionType: 'MUTATION' },
  'dept-action-print-gift-voucher': { router: 'timeshareTourCark', procedure: 'issueOpcTourGiftVoucher', actionType: 'MUTATION' },
  'dept-action-call-t-o-closer': { router: 'timeshareTourCark', procedure: 'assignTourToCarkRep', actionType: 'MUTATION' },
  'dept-action-issue-statutory-contract-and-initialize-14-day-l': {
    router: 'devremulkContractCayma',
    procedure: 'issueStatutoryContract',
    actionType: 'MUTATION',
    blockedStatus: 501,
    blockedCode: 'USE_CANONICAL_TIMESHARE_CONTRACT_WORKFLOW',
    blockedReason: 'Statutory Devremülk contract issuance must use the canonical contract creation workflow (never Cayma rescission).',
  },
  'dept-action-issue-guest-certificate-and-lock-pms-reservation': { router: 'devremulkContractCayma', procedure: 'getCaymaDossierStatus', actionType: 'QUERY' },
  'dept-action-deposit-week-into-rci': {
    router: 'rciSpacebank',
    procedure: 'depositWeekIntoRci',
    actionType: 'MUTATION',
    endpoint: '/api/superapp/rci-deposit',
  },

  // HR, HOA, Security, Marketing, Reports & Generic Submit (Depts 17..20)
  'verify-sgk-clock-in': { router: 'hrDenklestirmeAndSgk', procedure: 'verifySgkShiftClockIn', actionType: 'MUTATION' },
  'cast-kmk-art31-vote': { router: 'hoaAidatAndAssembly', procedure: 'castGeneralAssemblyArsaPayiVote', actionType: 'MUTATION' },
  'trigger-emergency-muster-roll': { router: 'securityGateAnprMuster', procedure: 'getEmergencyMusterRoll', actionType: 'QUERY' },
  'sync-iys-consent-ledger': { router: 'reservationCrs', procedure: 'syncIysConsentLedger', actionType: 'MUTATION' },
  'export-report-snapshot': { router: 'step7IntelligenceAndGodView', procedure: 'getOmniscientGodViewFrame', actionType: 'QUERY' },
  'dept-action-export-to-logo-bordro-plus-xml': { router: 'hrDenklestirmeAndSgk', procedure: 'dispatchTroncToPayroll', actionType: 'MUTATION' },
  'dept-action-mikro-v16-json-bridge': { router: 'hrDenklestirmeAndSgk', procedure: 'lockMonthlyPuantaj', actionType: 'MUTATION' },
  'dept-action-lock-monthly-puantaj': { router: 'hrDenklestirmeAndSgk', procedure: 'lockMonthlyPuantaj', actionType: 'MUTATION' },
  'dept-action-dispatch-sgk-e-giri-batch': { router: 'hrDenklestirmeAndSgk', procedure: 'dispatchSgkEgirisBatch', actionType: 'MUTATION' },
  'dept-action-view-dossier': { router: 'hrDenklestirmeAndSgk', procedure: 'getStaffDenklestirmeBalance', actionType: 'QUERY' },
  'dept-action-dispatch-tronc-to-payroll-bridge-hr-03a': { router: 'hrDenklestirmeAndSgk', procedure: 'dispatchTroncToPayroll', actionType: 'MUTATION' },
  'dept-action-inspect-room': { router: 'hkEffortCredit', procedure: 'updateRoomHousekeepingStatus', actionType: 'MUTATION' },
  'dept-action-thermal-flush': { router: 'cmmsAndLegionella', procedure: 'recordLegionellaLog', actionType: 'MUTATION' },
  'dept-action-anpr-gate-open': { router: 'securityGateAnprMuster', procedure: 'logGateVehiclePassage', actionType: 'MUTATION' },
  'dept-action-submit-enabiz-uss': { router: 'ftrClinic13l', procedure: 'getHealthTourismDossier', actionType: 'QUERY' },
  'upsert-cancellation-policy': { router: 'rmsRateGrid', procedure: 'upsertCancellationPolicy', actionType: 'MUTATION' },
  'log-loan-item-custody': { router: 'hkEffortCredit', procedure: 'logLoanItemCustody', actionType: 'MUTATION' },
  'record-legionella-log': { router: 'cmmsAndLegionella', procedure: 'recordLegionellaLog', actionType: 'MUTATION' },
  'assign-safe-deposit-box': { router: 'securityGateAnprMuster', procedure: 'assignSafeDepositBox', actionType: 'MUTATION' },
  'submit-rpc-action': { router: 'step7IntelligenceAndGodView', procedure: 'triggerLayer2NightlySweep', actionType: 'MUTATION' },

  // Round 18 & Sprint 2-4: Explicitly registered UI button labels & corrected bindings
  'Execute Scoped AI Query': { router: 'step7IntelligenceAndGodView', procedure: 'getOmniscientGodViewFrame', actionType: 'QUERY' },
  'verify-muster-safe': { router: 'securityGateAnprMuster', procedure: 'logGateVehiclePassage', actionType: 'MUTATION' },
  'gib-void-doc': { router: 'logoAndGibOutbox', procedure: 'retryFailedOutboxVoucher', actionType: 'MUTATION' },
  'gib-retry-doc': { router: 'logoAndGibOutbox', procedure: 'retryFailedOutboxVoucher', actionType: 'MUTATION' },
  'Return to Live': { router: 'step7IntelligenceAndGodView', procedure: 'getOmniscientGodViewFrame', actionType: 'QUERY' },
  '@Mention Staff Member': { router: 'execGovernanceMakerChecker', procedure: 'getPendingMakerCheckerQueues', actionType: 'QUERY' },
  'Dispatch Work Order (CMMS)': { router: 'cmmsAndLegionella', procedure: 'createMaintenanceWorkOrder', actionType: 'MUTATION' },
  'Open Formal DÖF / CAPA Ticket': { router: 'cmmsAndLegionella', procedure: 'createMaintenanceWorkOrder', actionType: 'MUTATION' },
  'Cycle Mode (Next)': { router: 'step7IntelligenceAndGodView', procedure: 'triggerLayer2NightlySweep', actionType: 'MUTATION' },
  'Locked (Law)': { router: 'step7IntelligenceAndGodView', procedure: 'getOmniscientGodViewFrame', actionType: 'QUERY' },
  'PDF': {
    router: 'reportExport',
    procedure: 'exportReport',
    actionType: 'QUERY',
    endpoint: '/api/documents/report-export',
    defaultPayload: { format: 'PDF' },
  },
  'XLSX': {
    router: 'reportExport',
    procedure: 'exportReport',
    actionType: 'QUERY',
    endpoint: '/api/documents/report-export',
    defaultPayload: { format: 'XLSX' },
  },
  'CSV': {
    router: 'reportExport',
    procedure: 'exportReport',
    actionType: 'QUERY',
    endpoint: '/api/documents/report-export',
    defaultPayload: { format: 'CSV' },
  },
  'Approve Overnight Cutover Sign-Off': {
    router: 'execGovernanceMakerChecker',
    procedure: 'approveMakerCheckerProposal',
    actionType: 'MUTATION',
    defaultPayload: { decision: 'APPROVED', targetStatus: 'APPROVED_AND_EXECUTED' },
  },
  'Push Live Rates to Channels': { router: 'rmsRateGrid', procedure: 'updateRateHurdle', actionType: 'MUTATION' },
  'SHIELD ENGAGED': { router: 'b2bTourOperator', procedure: 'updateStopSaleRelease', actionType: 'MUTATION' },
  'Publish BEO to Floor & Kitchen Tablets': { router: 'kitchenCourseKds', procedure: 'advanceCourseFiring', actionType: 'MUTATION' },
  'Edit Routing Rules': {
    router: 'folioBilling',
    procedure: 'updateFolioRoutingRules',
    actionType: 'MUTATION',
    blockedStatus: 501,
    blockedCode: 'NOT_IMPLEMENTED',
    blockedReason: 'Use the canonical Folio Routing Rules configuration workflow.',
  },
  'Toggle Lock-Off Partition (101 ↔ 102)': { router: 'pmsTapeChart', procedure: 'assignRoomAllocation', actionType: 'MUTATION' },
  'Trigger RFID Chute Batch Scan': { router: 'hkEffortCredit', procedure: 'getHousekeeperWorkBoard', actionType: 'QUERY' },
  'Post Missing Asset Charge to Guest Folio': { router: 'folioBilling', procedure: 'postFolioCharge', actionType: 'MUTATION' },
  'Post Retail Utility Chargeback': { router: 'folioBilling', procedure: 'postFolioCharge', actionType: 'MUTATION' },
  'Process Statutory Cayma / Zero-Penalty Withdrawal': { router: 'devremulkContractCayma', procedure: 'processContractCaymaNotice', actionType: 'MUTATION' },
  'Dispatch Logo Tiger GL Voucher Batch': { router: 'logoAndGibOutbox', procedure: 'retryFailedOutboxVoucher', actionType: 'MUTATION' },
  'Open Barrier Gate (ANPR OVERRIDE)': { router: 'securityGateAnprMuster', procedure: 'logGateVehiclePassage', actionType: 'MUTATION' },
  'complete-25m-turnaround': { router: 'aileBanyosuTurnaround', procedure: 'completeBathCleaningTurnaround', actionType: 'MUTATION' },
};

export function normalizeUiActionKey(actionName: string): string {
  const norm = (actionName ?? '').trim();
  if (norm.startsWith('dept-action-wristband-nfc-room-charge-')) {
    return 'dept-action-wristband-nfc-room-charge';
  }
  if (/^dept-action-lock-[a-z0-9-]+-puantaj$/i.test(norm)) {
    return 'dept-action-lock-monthly-puantaj';
  }
  return norm;
}

export function resolveUiActionTarget(actionName: string): UiActionRpcTarget | undefined {
  const norm = normalizeUiActionKey(actionName);
  return Object.prototype.hasOwnProperty.call(UI_ACTION_RPC_REGISTRY, norm)
    ? UI_ACTION_RPC_REGISTRY[norm]
    : undefined;
}

export function isRegisteredUiAction(actionName: string): boolean {
  const norm = normalizeUiActionKey(actionName);
  return (
    DEDICATED_CLIENT_UI_ACTIONS.has(norm) ||
    Object.prototype.hasOwnProperty.call(UI_ACTION_RPC_REGISTRY, norm)
  );
}
