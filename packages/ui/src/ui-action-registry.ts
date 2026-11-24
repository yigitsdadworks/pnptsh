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
  'pos-add-item',
  'pos-fire-course',
  'pos-settle-check',
  'pos-simulate-wristband-tap',
  'post-folio-charge',
  'resize-stay-minus',
  'resize-stay-plus',
  'split-transfer-line',
  'staff-hk-status',
  'staff-minibar-post',
  'staff-pool-telemetry',
  'staff-valet-dispatch',
  'superapp-aidat-mahsup',
  'superapp-assembly-vote',
  'superapp-ble-unlock',
  'superapp-book-bath',
  'superapp-express-checkout',
  'superapp-rci-deposit',
  'tape-pan-next',
  'tape-pan-prev',
  'tape-pan-today',
  'trigger-queue-room-sms',
]);

export const UI_ACTION_RPC_REGISTRY: Readonly<Record<string, UiActionRpcTarget>> = {
  // Executive, Governance, Maker-Checker & Integration Hub (Depts 01)
  'approve-maker-checker': { router: 'makerCheckerGovernance', procedure: 'approveMakerCheckerProposal', actionType: 'MUTATION' },
  'reject-maker-checker': { router: 'makerCheckerGovernance', procedure: 'approveMakerCheckerProposal', actionType: 'MUTATION' },
  'maker-checker-approve': { router: 'makerCheckerGovernance', procedure: 'approveMakerCheckerProposal', actionType: 'MUTATION' },
  'dept-action-2fa-approve': { router: 'makerCheckerGovernance', procedure: 'approveMakerCheckerProposal', actionType: 'MUTATION' },
  'dept-action-reject': { router: 'makerCheckerGovernance', procedure: 'approveMakerCheckerProposal', actionType: 'MUTATION' },
  'dept-action-verify-dual-signatory-proof': { router: 'makerCheckerGovernance', procedure: 'getPendingMakerCheckerQueues', actionType: 'QUERY' },
  'dept-action-verify-cryptographic-proof': { router: 'logoAndGibOutbox', procedure: 'getOutboxQueueStatus', actionType: 'QUERY' },
  'dept-action-trigger-whatsapp-broadcast-gm-board': { router: 'godViewAndFrontierPlane', procedure: 'getOmniscientGodViewFrame', actionType: 'QUERY' },
  'dept-action-replay-failed-payloads': { router: 'logoAndGibOutbox', procedure: 'retryFailedOutboxVoucher', actionType: 'MUTATION' },
  'dept-action-force-immediate-g-b-outbox-flush': { router: 'logoAndGibOutbox', procedure: 'retryFailedOutboxVoucher', actionType: 'MUTATION' },
  'dept-action-ping-all-peripheral-adapters': { router: 'godViewAndFrontierPlane', procedure: 'getOmniscientGodViewFrame', actionType: 'QUERY' },
  'dept-action-execute-crypto-shred': { router: 'execGovernanceMakerChecker', procedure: 'executeKvkkCryptoShred', actionType: 'MUTATION' },
  'dept-action-push-master-templates-to-all-chain-properties': { router: 'revenueAndRates', procedure: 'getDynamicRateGrid', actionType: 'QUERY' },
  'dept-action-acknowledge-shift-handover-digital-signature': { router: 'hrDenklestirmeAndSgk', procedure: 'getStaffDenklestirmeBalance', actionType: 'QUERY' },
  'dept-action-recompute-topology-dag': { router: 'frontOffice', procedure: 'getTapeChartGrid', actionType: 'QUERY' },
  'dept-action-validate-lock-off-dag-topology': { router: 'frontOffice', procedure: 'assignRoomAllocation', actionType: 'MUTATION' },

  // Revenue Management, Pricing, CRS & B2B Sales (Depts 02..04)
  'publish-bar-hurdle': { router: 'revenueAndRates', procedure: 'updateRateHurdle', actionType: 'MUTATION' },
  'toggle-cta-ctd-restriction': { router: 'revenueAndRates', procedure: 'updateStopSaleRelease', actionType: 'MUTATION' },
  'dept-action-apply-matrix-mutation': { router: 'revenueAndRates', procedure: 'updateRateHurdle', actionType: 'MUTATION' },
  'dept-action-approve-group-hurdle-quote': { router: 'agencyAndB2b', procedure: 'getAgencyAllotmentStatus', actionType: 'QUERY' },
  'dept-action-search-live-inventory': { router: 'revenueAndRates', procedure: 'getDynamicRateGrid', actionType: 'QUERY' },
  'dept-action-compute-contiguous-child-rate': { router: 'revenueAndRates', procedure: 'getDynamicRateGrid', actionType: 'QUERY' },
  'dept-action-generate-new-bracket': { router: 'revenueAndRates', procedure: 'updateRateHurdle', actionType: 'MUTATION' },
  'dept-action-answer-and-pop-booking-profile': { router: 'frontOffice', procedure: 'fetchReservation', actionType: 'QUERY' },
  'dept-action-dispatch-3d-secure-payment-link': { router: 'folioAndCashiering', procedure: 'settleFolioPayment', actionType: 'MUTATION' },
  'generate-pay-by-link': { router: 'folioAndCashiering', procedure: 'splitTransferFolioLine', actionType: 'MUTATION' },
  'dept-action-commit': { router: 'frontOffice', procedure: 'createReservationBooking', actionType: 'MUTATION' },
  'dept-action-flag-to': { router: 'agencyAndB2b', procedure: 'verifyAgencyProformaFiyatKontrol', actionType: 'MUTATION' },
  'dept-action-auto-match-available-room': { router: 'frontOffice', procedure: 'escalateQueuePriority', actionType: 'MUTATION' },
  'dept-action-audit-g-b-vkn-and-credit': { router: 'agencyAndB2b', procedure: 'getCityLedgerAging', actionType: 'QUERY' },
  'dept-action-stop-sale': { router: 'revenueAndRates', procedure: 'updateStopSaleRelease', actionType: 'MUTATION' },
  'dept-action-broadcast-redline-kitchen-diffs': { router: 'kdsKitchen', procedure: 'advanceCourseFiring', actionType: 'MUTATION' },
  'sync-b2b-allotment-contract': { router: 'agencyAndB2b', procedure: 'getAgencyAllotmentStatus', actionType: 'MUTATION' },
  'upload-pco-rooming-list': { router: 'agencyAndB2b', procedure: 'verifyAgencyProformaFiyatKontrol', actionType: 'MUTATION' },
  'run-fiyat-kontrol-audit': { router: 'agencyAndB2b', procedure: 'verifyAgencyProformaFiyatKontrol', actionType: 'MUTATION' },

  // Front Office, Guest Experience & Housekeeping (Depts 05..07)
  'complete-express-checkin': { router: 'frontOffice', procedure: 'executeFrontDeskCheckIn', actionType: 'MUTATION' },
  'mark-room-inspected': { router: 'housekeeping', procedure: 'updateRoomHousekeepingStatus', actionType: 'MUTATION' },
  'dept-action-1-click-checkout-and-e-ar-iv': { router: 'folioAndCashiering', procedure: 'settleFolioPayment', actionType: 'MUTATION' },
  'dept-action-assign-walk-in-guest-kbs-check': { router: 'frontOffice', procedure: 'executeFrontDeskCheckIn', actionType: 'MUTATION' },
  'dept-action-encode-and-bind-wrist-tag': { router: 'wristbandWallet', procedure: 'topUpWristbandBalance', actionType: 'MUTATION' },
  'dept-action-encode-day-pass-wristband-open-turnstile': { router: 'wristbandWallet', procedure: 'topUpWristbandBalance', actionType: 'MUTATION' },
  'dept-action-merge-into-golden-record': { router: 'frontOffice', procedure: 'updateGuestProfile', actionType: 'MUTATION' },
  'dept-action-open-optical-scanner-camera': { router: 'frontOffice', procedure: 'executeFrontDeskCheckIn', actionType: 'MUTATION' },
  'dept-action-verify-id': { router: 'frontOffice', procedure: 'executeFrontDeskCheckIn', actionType: 'MUTATION' },
  'dept-action-view-reservation-folio': { router: 'folioAndCashiering', procedure: 'getGuestFolioBalance', actionType: 'QUERY' },
  'dept-action-view-room-inspection': { router: 'housekeeping', procedure: 'getHousekeeperWorkBoard', actionType: 'QUERY' },
  'dept-action-mark-ready-for-inspection': { router: 'housekeeping', procedure: 'updateRoomHousekeepingStatus', actionType: 'MUTATION' },
  'dept-action-mark-ready': { router: 'housekeeping', procedure: 'updateRoomHousekeepingStatus', actionType: 'MUTATION' },
  'dept-action-mark-delivered': { router: 'housekeeping', procedure: 'updateRoomHousekeepingStatus', actionType: 'MUTATION' },
  'dept-action-scan-tray-qr': { router: 'housekeeping', procedure: 'updateRoomHousekeepingStatus', actionType: 'MUTATION' },
  'dept-action-check-in-return': { router: 'housekeeping', procedure: 'updateRoomHousekeepingStatus', actionType: 'MUTATION' },
  'dept-action-dispatch-buggy': { router: 'securityGateAnprMuster', procedure: 'logGateVehiclePassage', actionType: 'MUTATION' },
  'dept-action-track-gps': { router: 'securityGateAnprMuster', procedure: 'getEmergencyMusterRoll', actionType: 'QUERY' },
  'dept-action-manage-trail-checkpoints': { router: 'securityGateAnprMuster', procedure: 'logGateVehiclePassage', actionType: 'MUTATION' },

  // Engineering, F&B, POS, KDS, Spa, Clinic & Recreation (Depts 08..12)
  'dispatch-cmms-engineer': { router: 'cmmsAndLegionella', procedure: 'createMaintenanceWorkOrder', actionType: 'MUTATION' },
  'dept-action-view-cmms-work-order': { router: 'cmmsAndLegionella', procedure: 'getLegionellaTelemetry', actionType: 'QUERY' },
  'dept-action-advance-state-refill-spring': { router: 'cmmsAndLegionella', procedure: 'createMaintenanceWorkOrder', actionType: 'MUTATION' },
  'settle-pos-check': { router: 'posOutlet', procedure: 'closeAdisyonCheckToFolio', actionType: 'MUTATION' },
  'bump-kds-course': { router: 'kdsKitchen', procedure: 'advanceCourseFiring', actionType: 'MUTATION' },
  'dept-action-fire-course-2': { router: 'kdsKitchen', procedure: 'advanceCourseFiring', actionType: 'MUTATION' },
  'dept-action-hold-course-1': { router: 'kdsKitchen', procedure: 'getKdsActiveOrders', actionType: 'QUERY' },
  'dept-action-1-tap-request-kitchen-refill-gn-1-1': { router: 'kdsKitchen', procedure: 'advanceCourseFiring', actionType: 'MUTATION' },
  'dept-action-seat-guest': { router: 'posOutlet', procedure: 'getOutletActiveChecks', actionType: 'QUERY' },
  'dept-action-view-check': { router: 'posOutlet', procedure: 'getOutletActiveChecks', actionType: 'QUERY' },
  'dept-action-sign-bill': { router: 'posOutlet', procedure: 'closeAdisyonCheckToFolio', actionType: 'MUTATION' },
  'dept-action-sign-on-tablet': { router: 'posOutlet', procedure: 'closeAdisyonCheckToFolio', actionType: 'MUTATION' },
  'dept-action-settle-and-release': { router: 'folioAndCashiering', procedure: 'settleFolioPayment', actionType: 'MUTATION' },
  'dept-action-charge-to-room-folio': { router: 'folioAndCashiering', procedure: 'postFolioCharge', actionType: 'MUTATION' },
  'dept-action-add-scanned-item-to-folio-basket': { router: 'folioAndCashiering', procedure: 'postFolioCharge', actionType: 'MUTATION' },
  'dept-action-wristband-nfc-room-charge-room-1204': { router: 'wristbandWallet', procedure: 'getWristbandBalance', actionType: 'QUERY' },
  'dept-action-print-kc-fiscal-slip': { router: 'posOutlet', procedure: 'closeAdisyonCheckToFolio', actionType: 'MUTATION' },
  'book-5d-spa-slot': { router: 'spa5dBooking', procedure: 'bookSpaTreatment', actionType: 'MUTATION' },
  'complete-spa-turnaround': { router: 'familyBathSuite', procedure: 'completeBathCleaningTurnaround', actionType: 'MUTATION' },
  'dept-action-book-now': { router: 'spa5dBooking', procedure: 'bookSpaTreatment', actionType: 'MUTATION' },
  'dept-action-book-remaining-slots': { router: 'spa5dBooking', procedure: 'getSpaAvailableSlots', actionType: 'QUERY' },
  'dept-action-quick-reserve': { router: 'spa5dBooking', procedure: 'bookSpaTreatment', actionType: 'MUTATION' },
  'dept-action-reserve-directly-via-app-03': { router: 'spa5dBooking', procedure: 'getSpaAvailableSlots', actionType: 'QUERY' },
  'dept-action-session-details-extension': { router: 'familyBathSuite', procedure: 'getTurnaroundSchedule', actionType: 'QUERY' },
  'dept-action-record-post-bp': { router: 'ftrClinic13l', procedure: 'getHealthTourismDossier', actionType: 'QUERY' },
  'verify-seal-kdv-325': { router: 'ftrClinic13l', procedure: 'approveKdvk13lExemption', actionType: 'MUTATION' },
  'verify-custodian-pin': { router: 'turnstileAndKidsClub', procedure: 'registerKidsClubCheckIn', actionType: 'MUTATION' },
  'dept-action-print-purple-isolation-pass-ticket': { router: 'turnstileAndKidsClub', procedure: 'getFacilityOccupancyRate', actionType: 'QUERY' },
  'audit-revir-narcotics-safe': { router: 'ftrClinic13l', procedure: 'getHealthTourismDossier', actionType: 'QUERY' },

  // Purchasing, WMS, Timeshare, Accounting & Tax (Depts 13..16)
  'confirm-blind-receiving': { router: 'purchasingBlindReceiving', procedure: 'confirmBlindReceivingGoods', actionType: 'MUTATION' },
  'execute-fefo-pick': { router: 'wmsFefoAndButchery', procedure: 'depleteFefoLot', actionType: 'MUTATION' },
  'dept-action-1-click-issue-po-to-supplier': { router: 'purchasingBlindReceiving', procedure: 'getPendingPurchaseOrders', actionType: 'QUERY' },
  'dept-action-dispatch-batch-to-outlets': { router: 'wmsFefoAndButchery', procedure: 'depleteFefoLot', actionType: 'MUTATION' },
  'dept-action-dispatch-pull-requisitions-to-main-warehouse': { router: 'wmsFefoAndButchery', procedure: 'getExpiringLotsReport', actionType: 'QUERY' },
  'dept-action-sync-handheld-count': { router: 'wmsFefoAndButchery', procedure: 'recordButcheryYieldBreakdown', actionType: 'MUTATION' },
  'dept-action-export-ap-voucher-to-logo-mikro': { router: 'agencyAndB2b', procedure: 'getCityLedgerAging', actionType: 'QUERY' },
  'dept-action-claim-discrepancy-e-ade': { router: 'purchasingBlindReceiving', procedure: 'confirmBlindReceivingGoods', actionType: 'MUTATION' },
  'dept-action-close-and-post-avans-al-m': { router: 'folioAndCashiering', procedure: 'postFolioCharge', actionType: 'MUTATION' },
  'dept-action-approve-code-325-e-fatura-lock-dispatch-to-g-b-p': { router: 'ftrClinic13l', procedure: 'approveKdvk13lExemption', actionType: 'MUTATION' },
  'dept-action-generate-batch-e-fatura': { router: 'agencyAndB2b', procedure: 'generateBatchAgencyInvoice', actionType: 'MUTATION' },
  'dept-action-sign-and-dispatch-to-g-b': { router: 'logoAndGibOutbox', procedure: 'retryFailedOutboxVoucher', actionType: 'MUTATION' },
  'dept-action-sign-and-export-to-logo-mikro-erp-journal': { router: 'kurFarkiAndTax', procedure: 'postKurFarkiInvoice', actionType: 'MUTATION' },
  'dept-action-export-tax-return-to-logo': { router: 'kurFarkiAndTax', procedure: 'exportTaxReturnToLogo', actionType: 'MUTATION' },
  'dept-action-recalculate-flow-through': { router: 'kurFarkiAndTax', procedure: 'calculateKurFarkiDrift', actionType: 'MUTATION' },
  'process-tkhk-cayma': { router: 'devremulkCayma', procedure: 'processContractCaymaNotice', actionType: 'MUTATION' },
  'dept-action-print-gift-voucher': { router: 'opcTourAndCark', procedure: 'issueOpcTourGiftVoucher', actionType: 'MUTATION' },
  'dept-action-call-t-o-closer': { router: 'opcTourAndCark', procedure: 'assignTourToCarkRep', actionType: 'MUTATION' },
  'dept-action-issue-statutory-contract-and-initialize-14-day-l': { router: 'devremulkCayma', procedure: 'processContractCaymaNotice', actionType: 'MUTATION' },
  'dept-action-issue-guest-certificate-and-lock-pms-reservation': { router: 'devremulkCayma', procedure: 'getCaymaDossierStatus', actionType: 'QUERY' },
  'dept-action-deposit-week-into-rci': { router: 'rentalPoolAndMahsup', procedure: 'executeAidatMahsupOffset', actionType: 'MUTATION' },

  // HR, HOA, Security, Marketing, Reports & Generic Submit (Depts 17..20)
  'verify-sgk-clock-in': { router: 'hrDenklestirmeAndSgk', procedure: 'verifySgkShiftClockIn', actionType: 'MUTATION' },
  'cast-kmk-art31-vote': { router: 'hoaAidatAndAssembly', procedure: 'castGeneralAssemblyArsaPayiVote', actionType: 'MUTATION' },
  'trigger-emergency-muster-roll': { router: 'securityGateAnprMuster', procedure: 'getEmergencyMusterRoll', actionType: 'QUERY' },
  'sync-iys-consent-ledger': { router: 'reservationCrs', procedure: 'syncIysConsentLedger', actionType: 'MUTATION' },
  'export-report-snapshot': { router: 'godViewAndFrontierPlane', procedure: 'getOmniscientGodViewFrame', actionType: 'QUERY' },
  'dept-action-export-to-logo-bordro-plus-xml': { router: 'hrDenklestirmeAndSgk', procedure: 'dispatchTroncToPayroll', actionType: 'MUTATION' },
  'dept-action-mikro-v16-json-bridge': { router: 'hrDenklestirmeAndSgk', procedure: 'lockMonthlyPuantaj', actionType: 'MUTATION' },
  'dept-action-lock-november-puantaj': { router: 'hrDenklestirmeAndSgk', procedure: 'lockMonthlyPuantaj', actionType: 'MUTATION' },
  'dept-action-dispatch-sgk-e-giri-batch': { router: 'hrDenklestirmeAndSgk', procedure: 'dispatchSgkEgirisBatch', actionType: 'MUTATION' },
  'dept-action-view-dossier': { router: 'hrDenklestirmeAndSgk', procedure: 'getStaffDenklestirmeBalance', actionType: 'QUERY' },
  'dept-action-dispatch-tronc-to-payroll-bridge-hr-03a': { router: 'hrDenklestirmeAndSgk', procedure: 'dispatchTroncToPayroll', actionType: 'MUTATION' },
  'dept-action-inspect-room': { router: 'housekeepingAndQueue', procedure: 'updateRoomHousekeepingStatus', actionType: 'MUTATION' },
  'dept-action-thermal-flush': { router: 'cmmsEngineeringThermal', procedure: 'triggerThermalLegionellaShock', actionType: 'MUTATION' },
  'dept-action-anpr-gate-open': { router: 'securityGateAnprMuster', procedure: 'logGateVehiclePassage', actionType: 'MUTATION' },
  'dept-action-submit-enabiz-uss': { router: 'medicalAndHealthTourism', procedure: 'logMedicalTreatmentSession', actionType: 'MUTATION' },
  'upsert-cancellation-policy': { router: 'rmsRateGrid', procedure: 'upsertCancellationPolicy', actionType: 'MUTATION' },
  'log-loan-item-custody': { router: 'hkEffortCredit', procedure: 'logLoanItemCustody', actionType: 'MUTATION' },
  'record-legionella-log': { router: 'cmmsAndLegionella', procedure: 'recordLegionellaLog', actionType: 'MUTATION' },
  'assign-safe-deposit-box': { router: 'securityGateAnprMuster', procedure: 'assignSafeDepositBox', actionType: 'MUTATION' },
  'submit-rpc-action': { router: 'godViewAndFrontierPlane', procedure: 'triggerLayer2NightlySweep', actionType: 'MUTATION' },
};

export function isRegisteredUiAction(actionName: string): boolean {
  const norm = (actionName ?? '').trim();
  return (
    DEDICATED_CLIENT_UI_ACTIONS.has(norm) ||
    Object.prototype.hasOwnProperty.call(UI_ACTION_RPC_REGISTRY, norm)
  );
}
