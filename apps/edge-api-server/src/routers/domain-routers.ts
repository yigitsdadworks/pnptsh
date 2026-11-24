import {
  can,
  ActorContext,
  PolicyEvaluationContext,
  CanDenyReason,
  computeAuditChainHash,
  canonicalizeJson,
} from '@panoptesh/kernel';
import {
  attachDomainRouterHandlers,
  resolveCanonicalProcedureName,
  PROCEDURE_ALIASES,
  NON_SHADOWED_ALIASES,
  DOMAIN_ROUTER_HANDLERS,
} from './domain-router-handlers.js';
import { PROCEDURE_CANONICAL_MAP } from './canonical-procedure-map.js';

export {
  resolveCanonicalProcedureName,
  PROCEDURE_ALIASES,
  NON_SHADOWED_ALIASES,
  PROCEDURE_CANONICAL_MAP,
};

// =============================================================================
// Canonical 31 Domain Router Keys & Types
// =============================================================================

export type CanonicalDomainRouterKey =
  | 'pmsTapeChart'
  | 'reservationCrs'
  | 'frontDeskCheckIn'
  | 'queueRoom'
  | 'folioBilling'
  | 'nightAudit'
  | 'rmsRateGrid'
  | 'b2bTourOperator'
  | 'cityLedgerAr'
  | 'kurFarkiSettlement'
  | 'logoAndGibOutbox'
  | 'timeshareTourCark'
  | 'devremulkContractCayma'
  | 'senetVault'
  | 'hoaAidatAndAssembly'
  | 'rentalPoolMahsup'
  | 'posTouchTerminal'
  | 'kitchenCourseKds'
  | 'wristbandWallet'
  | 'wmsFefoAndButchery'
  | 'blindReceivingThreeWayMatch'
  | 'spaFiveDGrid'
  | 'aileBanyosuTurnaround'
  | 'ftrClinic13l'
  | 'turnstileAndKidsClub'
  | 'hkEffortCredit'
  | 'cmmsAndLegionella'
  | 'securityGateAnprMuster'
  | 'hrDenklestirmeAndSgk'
  | 'execGovernanceMakerChecker'
  | 'step7IntelligenceAndGodView';

export type RpcCallType = 'QUERY' | 'MUTATION';

export interface ProcedureDefinition {
  readonly procedureName: string;
  readonly callType: RpcCallType;
  readonly defaultPermissionKey: string;
  readonly permissionKey?: string;
  readonly description: string;
  readonly handler?: (input: Record<string, unknown>, ctx: RpcExecutionContext) => Promise<unknown> | unknown;
}

export interface DomainRouterMetadata {
  readonly routerName: CanonicalDomainRouterKey;
  readonly departmentNo: number;
  readonly departmentName: string;
  readonly screenCode: string;
  readonly description: string;
  readonly defaultPermissionKey: string;
  readonly queryActions: readonly string[];
  readonly mutationActions: readonly string[];
  readonly procedures: Record<string, ProcedureDefinition>;
}

export interface EdgeRpcRequest<TInput = Record<string, unknown>> {
  readonly rpcId?: string;
  readonly router: CanonicalDomainRouterKey;
  readonly procedure: string;
  readonly callType: RpcCallType;
  readonly idempotencyKey?: string;
  readonly actor: ActorContext;
  readonly permissionKey?: string;
  readonly scopeContext?: PolicyEvaluationContext;
  readonly tenantId?: string;
  readonly input?: TInput;
}

export interface EdgeRpcResponse<TData = unknown> {
  readonly success: boolean;
  readonly rpcId: string;
  readonly router: CanonicalDomainRouterKey;
  readonly procedure: string;
  readonly callType: RpcCallType;
  readonly data?: TData;
  readonly error?: string;
  readonly message?: string;
  readonly fromCache?: boolean;
  readonly auditHash?: string;
  readonly partitionId?: number;
  readonly requiresMakerChecker?: boolean;
}

export interface RpcExecutionContext {
  readonly rpcId: string;
  readonly router: CanonicalDomainRouterKey;
  readonly procedure: string;
  readonly callType: RpcCallType;
  readonly actor: ActorContext;
  readonly scopeContext?: PolicyEvaluationContext | undefined;
  readonly tenantId?: string | undefined;
}

export interface AuditTrailEventRecord {
  readonly eventId: string;
  readonly rpcId: string;
  readonly partitionId: number;
  readonly prevHash: string;
  readonly hash: string;
  readonly timestamp: string;
  readonly router: CanonicalDomainRouterKey;
  readonly procedure: string;
  readonly callType: RpcCallType;
  readonly actorId: string;
  readonly roleCode: string;
  readonly idempotencyKey: string | null;
  readonly payloadCanonicalJson: string;
}

// =============================================================================
// In-Memory Idempotency Deduplication Store & 16-Partition Audit Ledger
// =============================================================================

export interface IdempotencyScope {
  tenantId?: string;
  actorId?: string;
  router?: string;
  procedure?: string;
}

export class IdempotencyStore {
  private cache = new Map<string, EdgeRpcResponse>();

  resolveCompositeKey(
    key: string,
    scope?: { tenantId?: string; actorId?: string; router?: string; procedure?: string },
  ): string {
    if (!scope || (!scope.tenantId && !scope.actorId && !scope.router && !scope.procedure)) {
      return key;
    }
    const tenant = scope.tenantId ?? 'default';
    const actor = scope.actorId ?? '*';
    const router = scope.router ?? '*';
    const proc = scope.procedure ?? '*';
    return `${tenant}::${actor}::${router}::${proc}::${key}`;
  }

  get(key: string, scope?: IdempotencyScope): EdgeRpcResponse | undefined {
    const compositeKey = this.resolveCompositeKey(key, scope);
    return this.cache.get(compositeKey);
  }

  set(key: string, response: EdgeRpcResponse, scope?: IdempotencyScope): void {
    const compositeKey = this.resolveCompositeKey(key, scope);
    this.cache.set(compositeKey, response);
  }

  has(key: string, scope?: IdempotencyScope): boolean {
    const compositeKey = this.resolveCompositeKey(key, scope);
    return this.cache.has(compositeKey);
  }

  size(): number {
    return this.cache.size;
  }

  clear(): void {
    this.cache.clear();
  }
}

export class PartitionedAuditTrailLedger {
  private readonly partitions: AuditTrailEventRecord[][] = Array.from({ length: 16 }, () => []);
  private readonly latestHashes: string[] = Array.from({ length: 16 }, () => '0'.repeat(64));

  appendEvent(event: Omit<AuditTrailEventRecord, 'prevHash' | 'hash'>): { hash: string; partitionId: number } {
    const partitionId = event.partitionId % 16;
    const prevHash = this.latestHashes[partitionId] ?? '0'.repeat(64);

    const eventPayload = {
      eventId: event.eventId,
      rpcId: event.rpcId,
      partitionId,
      timestamp: event.timestamp,
      router: event.router,
      procedure: event.procedure,
      callType: event.callType,
      actorId: event.actorId,
      roleCode: event.roleCode,
      idempotencyKey: event.idempotencyKey,
      payloadCanonicalJson: event.payloadCanonicalJson,
    };

    const hash = computeAuditChainHash(prevHash, eventPayload);
    const record: AuditTrailEventRecord = {
      ...event,
      prevHash,
      hash,
    };

    const targetPartition = this.partitions[partitionId];
    if (targetPartition) {
      targetPartition.push(record);
    }
    this.latestHashes[partitionId] = hash;

    return { hash, partitionId };
  }

  getPartition(partitionId: number): readonly AuditTrailEventRecord[] {
    return this.partitions[partitionId % 16] ?? [];
  }

  getLatestHash(partitionId: number): string {
    return this.latestHashes[partitionId % 16] ?? '0'.repeat(64);
  }

  verifyPartitionIntegrity(partitionId: number): boolean {
    const partition = this.partitions[partitionId % 16];
    if (!partition || partition.length === 0) return true;

    let expectedPrev = '0'.repeat(64);
    for (const record of partition) {
      if (record.prevHash !== expectedPrev) {
        return false;
      }
      const eventPayload = {
        eventId: record.eventId,
        rpcId: record.rpcId,
        partitionId: record.partitionId,
        timestamp: record.timestamp,
        router: record.router,
        procedure: record.procedure,
        callType: record.callType,
        actorId: record.actorId,
        roleCode: record.roleCode,
        idempotencyKey: record.idempotencyKey,
        payloadCanonicalJson: record.payloadCanonicalJson,
      };
      const computed = computeAuditChainHash(record.prevHash, eventPayload);
      if (computed !== record.hash) {
        return false;
      }
      expectedPrev = record.hash;
    }
    return true;
  }

  getAllEvents(): readonly AuditTrailEventRecord[] {
    return this.partitions.flat();
  }

  clear(): void {
    for (let i = 0; i < 16; i++) {
      const p = this.partitions[i];
      if (p) p.length = 0;
      this.latestHashes[i] = '0'.repeat(64);
    }
  }
}

export const globalIdempotencyStore = new IdempotencyStore();
export const globalAuditTrailLedger = new PartitionedAuditTrailLedger();

// =============================================================================
// The 31 Canonical Domain Routers Definition
// =============================================================================

export const DOMAIN_ROUTER_REGISTRY: Record<CanonicalDomainRouterKey, DomainRouterMetadata> = {
  pmsTapeChart: {
    routerName: 'pmsTapeChart',
    departmentNo: 2,
    departmentName: 'Rooms Division & Front Office',
    screenCode: 'PMS-01',
    description: 'Physical Unit Tape Chart Grid, Lock-Off Parent/Child Coupling, and Room Status Assignment',
    defaultPermissionKey: 'FO_ARRIVAL_READ',
    queryActions: ['FO_ARRIVAL_READ', 'FO_UNIT_MATCH'],
    mutationActions: ['FO_PROPOSE_SWAP', 'FO_KEYCARD_ISSUE'],
    procedures: {
      getTapeChartGrid: {
        procedureName: 'getTapeChartGrid',
        callType: 'QUERY',
        defaultPermissionKey: 'FO_ARRIVAL_READ',
        description: 'Fetches date-bounded tape chart blocks, allocations, and room states',
      },
      assignRoomAllocation: {
        procedureName: 'assignRoomAllocation',
        callType: 'MUTATION',
        defaultPermissionKey: 'FO_CHECKIN_EXECUTE',
        description: 'Assigns reservation to a clean physical room unit respecting lock-off constraints',
      },
    },
  },

  reservationCrs: {
    routerName: 'reservationCrs',
    departmentNo: 3,
    departmentName: 'Central Reservations & Channel Distribution',
    screenCode: 'CRS-01',
    description: 'Central Reservation System, Channel Inventory Sync, and Completed-Month Child Tier Pricing',
    defaultPermissionKey: 'FO_RESERVATION_READ',
    queryActions: ['FO_RESERVATION_READ'],
    mutationActions: ['FO_CHECKIN_EXECUTE'],
    procedures: {
      fetchReservation: {
        procedureName: 'fetchReservation',
        callType: 'QUERY',
        defaultPermissionKey: 'FO_RESERVATION_READ',
        description: 'Queries reservation record with guarantee and voucher details',
      },
      createReservationBooking: {
        procedureName: 'createReservationBooking',
        callType: 'MUTATION',
        defaultPermissionKey: 'FO_CHECKIN_EXECUTE',
        description: 'Creates or updates guaranteed CRS reservation',
      },
    },
  },

  frontDeskCheckIn: {
    routerName: 'frontDeskCheckIn',
    departmentNo: 4,
    departmentName: 'Front Desk Operations',
    screenCode: 'FO-01',
    description: 'Guest Arrival Check-In, Registration Card Signature, and Dual KBS Statutory Notification',
    defaultPermissionKey: 'FO_ARRIVAL_READ',
    queryActions: ['FO_ARRIVAL_READ', 'FO_KBS_AUDIT'],
    mutationActions: ['FO_CHECKIN_EXECUTE', 'FO_KEYCARD_ISSUE'],
    procedures: {
      getArrivingGuests: {
        procedureName: 'getArrivingGuests',
        callType: 'QUERY',
        defaultPermissionKey: 'FO_ARRIVAL_READ',
        description: 'Queries intraday arrivals with VIP tier and room readiness status',
      },
      executeFrontDeskCheckIn: {
        procedureName: 'executeFrontDeskCheckIn',
        callType: 'MUTATION',
        defaultPermissionKey: 'FO_CHECKIN_EXECUTE',
        permissionKey: 'FO_CHECKIN_EXECUTE',
        description: 'Performs formal check-in, keycard encoding, and dual KBS dispatch',
      },
    },
  },

  queueRoom: {
    routerName: 'queueRoom',
    departmentNo: 4,
    departmentName: 'Front Desk Operations',
    screenCode: 'PMS-07',
    description: 'Queue-Room Auto-Activate, Priority Housekeeping Escalation, and Guest SMS Notification',
    defaultPermissionKey: 'FO_ARRIVAL_READ',
    queryActions: ['FO_ARRIVAL_READ', 'HK_TURNOVER_READ'],
    mutationActions: ['FO_PROPOSE_SWAP', 'HK_STATUS_SET'],
    procedures: {
      getQueuedArrivals: {
        procedureName: 'getQueuedArrivals',
        callType: 'QUERY',
        defaultPermissionKey: 'FO_ARRIVAL_READ',
        description: 'Fetches guests waiting for room inspection or cleaning turnaround',
      },
      escalateQueuePriority: {
        procedureName: 'escalateQueuePriority',
        callType: 'MUTATION',
        defaultPermissionKey: 'HK_STATUS_SET',
        description: 'Escalates housekeeping priority order for an arriving queued guest',
      },
    },
  },

  folioBilling: {
    routerName: 'folioBilling',
    departmentNo: 16,
    departmentName: 'Finance & Accounting',
    screenCode: 'FIN-01',
    description: 'Multi-Window Folio Split, Extra Departmental Charges, and 8-Step Hospitality Tax Waterfall',
    defaultPermissionKey: 'FO_FOLIO_ANOMALY',
    queryActions: ['FO_FOLIO_ANOMALY', 'FIN_CASHFLOW_READ'],
    mutationActions: ['FO_FOLIO_POST', 'FIN_REBATE_POST'],
    procedures: {
      getGuestFolioBalance: {
        procedureName: 'getGuestFolioBalance',
        callType: 'QUERY',
        defaultPermissionKey: 'FO_FOLIO_ANOMALY',
        description: 'Returns sub-window balances, posted adisyons, and payment lines',
      },
      postFolioCharge: {
        procedureName: 'postFolioCharge',
        callType: 'MUTATION',
        defaultPermissionKey: 'FO_FOLIO_POST',
        permissionKey: 'FO_FOLIO_POST',
        description: 'Posts departmental charge to guest folio window with exact kuruş waterfall',
      },
    },
  },

  nightAudit: {
    routerName: 'nightAudit',
    departmentNo: 18,
    departmentName: 'Night Audit & Period Closure',
    screenCode: 'PMS-10',
    description: 'Zero-Downtime Night Audit Rollover, Room Revenue Postings, and GMP-3 YN ÖKC Z-Batch Sync',
    defaultPermissionKey: 'FIN_AUDIT_VERIFY',
    queryActions: ['FIN_AUDIT_VERIFY', 'FO_FOLIO_ANOMALY'],
    mutationActions: ['EXEC_TOGGLE_MUTATE'],
    procedures: {
      getNightAuditReadiness: {
        procedureName: 'getNightAuditReadiness',
        callType: 'QUERY',
        defaultPermissionKey: 'FIN_AUDIT_VERIFY',
        description: 'Evaluates pre-flight checks, open folios, and unbatched EFT-POS terminals',
      },
      executeNightAuditRollover: {
        procedureName: 'executeNightAuditRollover',
        callType: 'MUTATION',
        defaultPermissionKey: 'EXEC_TOGGLE_MUTATE',
        description: 'Executes midnight business date advance, trial balance lock, and hash chain link',
      },
    },
  },

  rmsRateGrid: {
    routerName: 'rmsRateGrid',
    departmentNo: 5,
    departmentName: 'Revenue Management & Strategy',
    screenCode: 'RMS-01',
    description: 'Dynamic Rate Grid, Minimum Stay Controls, and EMSr-b Yield Hurdles',
    defaultPermissionKey: 'FO_RESERVATION_READ',
    queryActions: ['FO_RESERVATION_READ'],
    mutationActions: ['EXEC_TOGGLE_MUTATE'],
    procedures: {
      getDynamicRateGrid: {
        procedureName: 'getDynamicRateGrid',
        callType: 'QUERY',
        defaultPermissionKey: 'FO_RESERVATION_READ',
        description: 'Returns current rate hurdle matrix and room-type parity',
      },
      updateRateHurdle: {
        procedureName: 'updateRateHurdle',
        callType: 'MUTATION',
        defaultPermissionKey: 'EXEC_TOGGLE_MUTATE',
        description: 'Updates daily rate hurdle and hurdle multipliers',
      },
    },
  },

  b2bTourOperator: {
    routerName: 'b2bTourOperator',
    departmentNo: 6,
    departmentName: 'Sales & Marketing',
    screenCode: 'B2B-01',
    description: 'Tour Operator Allotments, Stop-Sale Releases, and Child Age Contract Matrices',
    defaultPermissionKey: 'FO_RESERVATION_READ',
    queryActions: ['FO_RESERVATION_READ'],
    mutationActions: ['FO_CHECKIN_EXECUTE'],
    procedures: {
      getAgencyAllotmentStatus: {
        procedureName: 'getAgencyAllotmentStatus',
        callType: 'QUERY',
        defaultPermissionKey: 'FO_RESERVATION_READ',
        description: 'Returns contracted allotment commitments vs. utilized bookings',
      },
      updateStopSaleRelease: {
        procedureName: 'updateStopSaleRelease',
        callType: 'MUTATION',
        defaultPermissionKey: 'FO_CHECKIN_EXECUTE',
        description: 'Sets or releases stop-sale flags for specific agency contract codes',
      },
    },
  },

  cityLedgerAr: {
    routerName: 'cityLedgerAr',
    departmentNo: 16,
    departmentName: 'Finance & Accounting',
    screenCode: 'FIN-05',
    description: 'City Ledger AR Aging, VUK 231/5 7-Day Batch Invoicing, and Agency Statement Reconciliation',
    defaultPermissionKey: 'FIN_CASHFLOW_READ',
    queryActions: ['FIN_CASHFLOW_READ', 'FIN_POS_RECON_READ'],
    mutationActions: ['FIN_REBATE_POST', 'FIN_PROPOSE_KUR'],
    procedures: {
      getCityLedgerAging: {
        procedureName: 'getCityLedgerAging',
        callType: 'QUERY',
        defaultPermissionKey: 'FIN_CASHFLOW_READ',
        description: 'Calculates 30/60/90+ day aging balances and VUK 231/5 countdown',
      },
      generateBatchAgencyInvoice: {
        procedureName: 'generateBatchAgencyInvoice',
        callType: 'MUTATION',
        defaultPermissionKey: 'FIN_REBATE_POST',
        description: 'Generates consolidated e-invoice for checked-out agency stays within 7 days',
      },
    },
  },

  kurFarkiSettlement: {
    routerName: 'kurFarkiSettlement',
    departmentNo: 16,
    departmentName: 'Finance & Accounting',
    screenCode: 'FIN-07',
    description: '3-Date Kur Farkı Settlement, KDVK 24/c Internal Extraction, and TCMB 15:30 FX Drift',
    defaultPermissionKey: 'FIN_PROPOSE_KUR',
    queryActions: ['FIN_CASHFLOW_READ'],
    mutationActions: ['FIN_PROPOSE_KUR'],
    procedures: {
      calculateKurFarkiDrift: {
        procedureName: 'calculateKurFarkiDrift',
        callType: 'QUERY',
        defaultPermissionKey: 'FIN_CASHFLOW_READ',
        description: 'Computes commercial drift vs. statutory foreign exchange gain/loss',
      },
      postKurFarkiInvoice: {
        procedureName: 'postKurFarkiInvoice',
        callType: 'MUTATION',
        defaultPermissionKey: 'FIN_PROPOSE_KUR',
        description: 'Stages or posts Kur Farkı adjustment voucher with GL 601/646/656 routing',
      },
    },
  },

  logoAndGibOutbox: {
    routerName: 'logoAndGibOutbox',
    departmentNo: 17,
    departmentName: 'Accounting & Statutory Integrations',
    screenCode: 'EXEC-06A',
    description: 'Logo REST API Bridge, GİB UBL-TR 1.2 XML Serialization, and Locked ETTN Transmission',
    defaultPermissionKey: 'FIN_OUTBOX_READ',
    queryActions: ['FIN_OUTBOX_READ'],
    mutationActions: ['FIN_REBATE_POST'],
    procedures: {
      getOutboxQueueStatus: {
        procedureName: 'getOutboxQueueStatus',
        callType: 'QUERY',
        defaultPermissionKey: 'FIN_OUTBOX_READ',
        description: 'Monitors pending, synchronized, and failed e-invoice transmissions',
      },
      retryFailedOutboxVoucher: {
        procedureName: 'retryFailedOutboxVoucher',
        callType: 'MUTATION',
        defaultPermissionKey: 'FIN_REBATE_POST',
        description: 'Retries Logo REST API voucher creation using immutable logical reference',
      },
    },
  },

  timeshareTourCark: {
    routerName: 'timeshareTourCark',
    departmentNo: 15,
    departmentName: 'Timeshare, Devremülk & HOA Operations',
    screenCode: 'TS-02',
    description: 'OPC Sales Tour Scheduling, Sequential Çark Sales Rep Rotation, and Table-to-Closer Funnel',
    defaultPermissionKey: 'TS_STATS_READ',
    queryActions: ['TS_STATS_READ', 'TS_INVENTORY_READ'],
    mutationActions: ['TS_CONTRACT_EXECUTE'],
    procedures: {
      getCarkRotationStatus: {
        procedureName: 'getCarkRotationStatus',
        callType: 'QUERY',
        defaultPermissionKey: 'TS_STATS_READ',
        description: 'Fetches active tour reps in sequence and current closer standings',
      },
      assignTourToCarkRep: {
        procedureName: 'assignTourToCarkRep',
        callType: 'MUTATION',
        defaultPermissionKey: 'TS_CONTRACT_EXECUTE',
        description: 'Advances sequential Çark wheel and assigns arriving OPC tour to rep',
      },
    },
  },

  devremulkContractCayma: {
    routerName: 'devremulkContractCayma',
    departmentNo: 15,
    departmentName: 'Timeshare, Devremülk & HOA Operations',
    screenCode: 'TS-04',
    description: '14-Day Statutory Cooling-Off (Cayma Hakkı) Tracking, Rescission Dossiers & Tapu Safeguards',
    defaultPermissionKey: 'TS_CAYMA_READ',
    queryActions: ['TS_CAYMA_READ'],
    mutationActions: ['TS_CONTRACT_EXECUTE'],
    procedures: {
      getCaymaDossierStatus: {
        procedureName: 'getCaymaDossierStatus',
        callType: 'QUERY',
        defaultPermissionKey: 'TS_CAYMA_READ',
        description: 'Monitors Days 1..14 statutory rescission windows and lock statuses',
      },
      processContractCaymaNotice: {
        procedureName: 'processContractCaymaNotice',
        callType: 'MUTATION',
        defaultPermissionKey: 'TS_CONTRACT_EXECUTE',
        description: 'Registers statutory cooling-off notice and triggers Gider Pusulası refund',
      },
    },
  },

  senetVault: {
    routerName: 'senetVault',
    departmentNo: 15,
    departmentName: 'Timeshare, Devremülk & HOA Operations',
    screenCode: 'TS-11',
    description: 'TKHK Art. 4(5) Nama Yazılı Senet Vault, Monthly Maturities, and Bank Collection Schedules',
    defaultPermissionKey: 'TS_AIDAT_READ',
    queryActions: ['TS_AIDAT_READ'],
    mutationActions: ['TS_CONTRACT_EXECUTE'],
    procedures: {
      getSenetPortfolioOverview: {
        procedureName: 'getSenetPortfolioOverview',
        callType: 'QUERY',
        defaultPermissionKey: 'TS_AIDAT_READ',
        description: 'Queries promissory note maturity buckets, protest statuses, and collections',
      },
      registerSenetCollection: {
        procedureName: 'registerSenetCollection',
        callType: 'MUTATION',
        defaultPermissionKey: 'TS_CONTRACT_EXECUTE',
        description: 'Marks senet redeemed upon bank collection and issues collection receipt',
      },
    },
  },

  hoaAidatAndAssembly: {
    routerName: 'hoaAidatAndAssembly',
    departmentNo: 15,
    departmentName: 'Timeshare, Devremülk & HOA Operations',
    screenCode: 'TS-08',
    description: '634 KMK Art. 20 Aidat Billing, 5% Monthly Delay Compensation, and General Assembly Quorums',
    defaultPermissionKey: 'TS_AIDAT_READ',
    queryActions: ['TS_AIDAT_READ'],
    mutationActions: ['TS_CONTRACT_EXECUTE'],
    procedures: {
      getHoaBudgetTally: {
        procedureName: 'getHoaBudgetTally',
        callType: 'QUERY',
        defaultPermissionKey: 'TS_AIDAT_READ',
        description: 'Returns annual HOA budget realization, aidat balances, and KMK Art. 31 quorums',
      },
      postMonthlyAidatAssessment: {
        procedureName: 'postMonthlyAidatAssessment',
        callType: 'MUTATION',
        defaultPermissionKey: 'TS_CONTRACT_EXECUTE',
        description: 'Runs monthly aidat billing assessment across deeded timeshare fractions',
      },
    },
  },

  rentalPoolMahsup: {
    routerName: 'rentalPoolMahsup',
    departmentNo: 15,
    departmentName: 'Timeshare, Devremülk & HOA Operations',
    screenCode: 'TS-10',
    description: 'Rental Pool Tri-Party Netting, Transient Revenue Split, and Aidat Offset (Mahsup)',
    defaultPermissionKey: 'TS_INVENTORY_READ',
    queryActions: ['TS_INVENTORY_READ', 'TS_AIDAT_READ'],
    mutationActions: ['TS_CONTRACT_EXECUTE'],
    procedures: {
      getRentalPoolPerformance: {
        procedureName: 'getRentalPoolPerformance',
        callType: 'QUERY',
        defaultPermissionKey: 'TS_INVENTORY_READ',
        description: 'Computes transient rental revenue pooled across unutilized owner weeks',
      },
      executeAidatMahsupOffset: {
        procedureName: 'executeAidatMahsupOffset',
        callType: 'MUTATION',
        defaultPermissionKey: 'TS_CONTRACT_EXECUTE',
        description: 'Off-sets owner timeshare aidat dues against earned rental pool net payout',
      },
    },
  },

  posTouchTerminal: {
    routerName: 'posTouchTerminal',
    departmentNo: 10,
    departmentName: 'Food & Beverage Service',
    screenCode: 'FNB-01',
    description: 'POS Touch Terminal, Adisyon Item Ordering, Recipe BOM Depletion, and Room Folio Billing',
    defaultPermissionKey: 'FNB_ORDER_BILL',
    queryActions: ['FB_BUFFET_READ', 'FNB_ORDER_BILL'],
    mutationActions: ['FNB_ORDER_BILL'],
    procedures: {
      getOutletActiveChecks: {
        procedureName: 'getOutletActiveChecks',
        callType: 'QUERY',
        defaultPermissionKey: 'FB_BUFFET_READ',
        description: 'Lists open tables and active adisyon tickets for the F&B outlet',
      },
      closeAdisyonCheckToFolio: {
        procedureName: 'closeAdisyonCheckToFolio',
        callType: 'MUTATION',
        defaultPermissionKey: 'FNB_ORDER_BILL',
        description: 'Closes restaurant bill and posts room-charge transaction with e-Adisyon record',
      },
    },
  },

  kitchenCourseKds: {
    routerName: 'kitchenCourseKds',
    departmentNo: 11,
    departmentName: 'Kitchen Production',
    screenCode: 'FNB-02',
    description: 'Course-Paced Kitchen Display System, Firing Timers, and Allergen Isolation Safety',
    defaultPermissionKey: 'FB_KDS_READ',
    queryActions: ['FB_KDS_READ'],
    mutationActions: ['FB_PROPOSE_FIRE'],
    procedures: {
      getKdsActiveOrders: {
        procedureName: 'getKdsActiveOrders',
        callType: 'QUERY',
        defaultPermissionKey: 'FB_KDS_READ',
        description: 'Returns pending kitchen orders sequenced by course and elapsed cooking time',
      },
      advanceCourseFiring: {
        procedureName: 'advanceCourseFiring',
        callType: 'MUTATION',
        defaultPermissionKey: 'FB_PROPOSE_FIRE',
        description: 'Marks appetizer/main course fired or completed on kitchen display',
      },
    },
  },

  wristbandWallet: {
    routerName: 'wristbandWallet',
    departmentNo: 7,
    departmentName: 'Guest Experience & Recreation',
    screenCode: 'APP-02',
    description: 'MIFARE RFID Cashless Wristband Top-Up, Intraday Tap Debiting, and Auto-Locking',
    defaultPermissionKey: 'FO_FOLIO_POST',
    queryActions: ['FO_ARRIVAL_READ', 'FO_FOLIO_ANOMALY'],
    mutationActions: ['FO_FOLIO_POST'],
    procedures: {
      getWristbandBalance: {
        procedureName: 'getWristbandBalance',
        callType: 'QUERY',
        defaultPermissionKey: 'FO_FOLIO_ANOMALY',
        description: 'Checks stored value and authorized credit limit on guest wristband',
      },
      topUpWristbandBalance: {
        procedureName: 'topUpWristbandBalance',
        callType: 'MUTATION',
        defaultPermissionKey: 'FO_FOLIO_POST',
        description: 'Credits cashless wristband via credit card payment or folio charge',
      },
    },
  },

  wmsFefoAndButchery: {
    routerName: 'wmsFefoAndButchery',
    departmentNo: 14,
    departmentName: 'Purchasing, Butchery & Warehouse',
    screenCode: 'WMS-04',
    description: 'Cold-Chain FEFO Inventory, Carcass Butchery Breakdown, and Actual vs. Theoretical Yield',
    defaultPermissionKey: 'WMS_FEFO_READ',
    queryActions: ['WMS_FEFO_READ', 'WMS_AVT_READ'],
    mutationActions: ['WMS_PROPOSE_REQ'],
    procedures: {
      getExpiringLotsReport: {
        procedureName: 'getExpiringLotsReport',
        callType: 'QUERY',
        defaultPermissionKey: 'WMS_FEFO_READ',
        description: 'Scans warehouse stock for lots nearing expiry (< 72h SKT)',
      },
      recordButcheryYieldBreakdown: {
        procedureName: 'recordButcheryYieldBreakdown',
        callType: 'MUTATION',
        defaultPermissionKey: 'WMS_PROPOSE_REQ',
        description: 'Deconstructs whole carcass into sub-primal cuts with AvT variance tracking',
      },
    },
  },

  blindReceivingThreeWayMatch: {
    routerName: 'blindReceivingThreeWayMatch',
    departmentNo: 14,
    departmentName: 'Purchasing, Butchery & Warehouse',
    screenCode: 'WMS-02',
    description: 'Blind Receiving at Loading Dock, Weigh-Scale Integration, and 3-Way Purchase Order Matching',
    defaultPermissionKey: 'WMS_MATCH_READ',
    queryActions: ['WMS_MATCH_READ'],
    mutationActions: ['WMS_PO_RECEIVE'],
    procedures: {
      getPendingPurchaseOrders: {
        procedureName: 'getPendingPurchaseOrders',
        callType: 'QUERY',
        defaultPermissionKey: 'WMS_MATCH_READ',
        description: 'Lists expected deliveries without disclosing PO quantity to dock receiver',
      },
      confirmBlindReceivingGoods: {
        procedureName: 'confirmBlindReceivingGoods',
        callType: 'MUTATION',
        defaultPermissionKey: 'WMS_PO_RECEIVE',
        description: 'Records actual dock weights/counts and triggers 3-way match against supplier invoice',
      },
    },
  },

  spaFiveDGrid: {
    routerName: 'spaFiveDGrid',
    departmentNo: 8,
    departmentName: 'Thermal Spa & Wellness',
    screenCode: 'SPA-01',
    description: '5D GiST Space-Time-Therapist Booking Grid, Treatment Scheduling, and Therapist Fatigue Limits',
    defaultPermissionKey: 'SPA_SLOT_READ',
    queryActions: ['SPA_SLOT_READ', 'SPA_CHEM_READ'],
    mutationActions: ['SPA_BOOKING_CREATE', 'SPA_PROPOSE_SWAP'],
    procedures: {
      getSpaAvailableSlots: {
        procedureName: 'getSpaAvailableSlots',
        callType: 'QUERY',
        defaultPermissionKey: 'SPA_SLOT_READ',
        description: 'Finds conflict-free treatment slots matching therapist skill and room type',
      },
      bookSpaTreatment: {
        procedureName: 'bookSpaTreatment',
        callType: 'MUTATION',
        defaultPermissionKey: 'SPA_BOOKING_CREATE',
        description: 'Reserves 5D GiST thermal spa treatment and links to guest folio',
      },
    },
  },

  aileBanyosuTurnaround: {
    routerName: 'aileBanyosuTurnaround',
    departmentNo: 8,
    departmentName: 'Thermal Spa & Wellness',
    screenCode: 'SPA-05',
    description: '24-Slot Private Thermal Family Bath (Aile Banyosu) Drain-Clean-Refill Turnaround Timeline',
    defaultPermissionKey: 'SPA_SLOT_READ',
    queryActions: ['SPA_SLOT_READ', 'SPA_CHEM_READ'],
    mutationActions: ['SPA_BOOKING_CREATE'],
    procedures: {
      getTurnaroundSchedule: {
        procedureName: 'getTurnaroundSchedule',
        callType: 'QUERY',
        defaultPermissionKey: 'SPA_SLOT_READ',
        description: 'Tracks water evacuation, chemical shock disinfection, and fresh thermal refill status',
      },
      completeBathCleaningTurnaround: {
        procedureName: 'completeBathCleaningTurnaround',
        callType: 'MUTATION',
        defaultPermissionKey: 'SPA_BOOKING_CREATE',
        description: 'Confirms turnaround hygiene compliance and opens private suite for next reservation',
      },
    },
  },

  ftrClinic13l: {
    routerName: 'ftrClinic13l',
    departmentNo: 9,
    departmentName: 'Physical Therapy & Rehabilitation (FTR) Clinic',
    screenCode: 'SPA-04',
    description: 'FTR Clinical Protocols, KDVK Art. 13/l Health Tourism 0% KDV Exemption, and 8-Doc Dossiers',
    defaultPermissionKey: 'CLINIC_13L_READ',
    queryActions: ['CLINIC_13L_READ'],
    mutationActions: ['FIN_REBATE_POST'],
    procedures: {
      getHealthTourismDossier: {
        procedureName: 'getHealthTourismDossier',
        callType: 'QUERY',
        defaultPermissionKey: 'CLINIC_13L_READ',
        description: 'Verifies presence of mandatory 8 statutory foreign patient documents for Code 325',
      },
      approveKdvk13lExemption: {
        procedureName: 'approveKdvk13lExemption',
        callType: 'MUTATION',
        defaultPermissionKey: 'FIN_REBATE_POST',
        description: 'Applies statutory 0% KDV Code 325 exemption to clinic invoice upon full dossier audit',
      },
    },
  },

  turnstileAndKidsClub: {
    routerName: 'turnstileAndKidsClub',
    departmentNo: 7,
    departmentName: 'Guest Experience & Recreation',
    screenCode: 'GX-04',
    description: 'Online Turnstile Access Control, Bather Load Safety, and Kids Club Guardian Check-In',
    defaultPermissionKey: 'GX_SLA_READ',
    queryActions: ['GX_SLA_READ'],
    mutationActions: ['SEC_GATE_OVERRIDE'],
    procedures: {
      getFacilityOccupancyRate: {
        procedureName: 'getFacilityOccupancyRate',
        callType: 'QUERY',
        defaultPermissionKey: 'GX_SLA_READ',
        description: 'Returns real-time bather count and max safe pool capacity',
      },
      registerKidsClubCheckIn: {
        procedureName: 'registerKidsClubCheckIn',
        callType: 'MUTATION',
        defaultPermissionKey: 'SEC_GATE_OVERRIDE',
        description: 'Checks child into Kids Club with verified parent wristband NFC binding',
      },
    },
  },

  hkEffortCredit: {
    routerName: 'hkEffortCredit',
    departmentNo: 12,
    departmentName: 'Housekeeping Operations',
    screenCode: 'OPS-01',
    description: 'Housekeeping Turnover Effort Credits, Room Attendant Boards, and 16:00 SLA Protection',
    defaultPermissionKey: 'HK_TURNOVER_READ',
    queryActions: ['HK_TURNOVER_READ', 'HK_LINEN_READ', 'HK_INSPECT_READ'],
    mutationActions: ['HK_STATUS_SET', 'HK_PROPOSE_REBAL'],
    procedures: {
      getHousekeeperWorkBoard: {
        procedureName: 'getHousekeeperWorkBoard',
        callType: 'QUERY',
        defaultPermissionKey: 'HK_TURNOVER_READ',
        description: 'Retrieves room sequence and effort credit totals for a housekeeping maid team',
      },
      updateRoomHousekeepingStatus: {
        procedureName: 'updateRoomHousekeepingStatus',
        callType: 'MUTATION',
        defaultPermissionKey: 'HK_STATUS_SET',
        description: 'Transitions room from DIRTY to CLEAN, INSPECTED, or TOUCH_UP',
      },
    },
  },

  cmmsAndLegionella: {
    routerName: 'cmmsAndLegionella',
    departmentNo: 13,
    departmentName: 'Engineering & Facilities (CMMS)',
    screenCode: 'OPS-05',
    description: 'Geothermal Loop Monitoring, Legionella Loop >= 50°C Safety Compliance, and Work Orders',
    defaultPermissionKey: 'ENG_LOOP_READ',
    queryActions: ['ENG_LOOP_READ', 'ENG_FAULT_READ', 'ENG_OOO_READ'],
    mutationActions: ['ENG_WO_CLOSE', 'ENG_PROPOSE_WO'],
    procedures: {
      getLegionellaTelemetry: {
        procedureName: 'getLegionellaTelemetry',
        callType: 'QUERY',
        defaultPermissionKey: 'ENG_LOOP_READ',
        description: 'Monitors hot water supply/return temperatures to ensure continuous >= 50°C',
      },
      createMaintenanceWorkOrder: {
        procedureName: 'createMaintenanceWorkOrder',
        callType: 'MUTATION',
        defaultPermissionKey: 'ENG_WO_CLOSE',
        description: 'Dispatches emergency or preventive maintenance work order for building assets',
      },
    },
  },

  securityGateAnprMuster: {
    routerName: 'securityGateAnprMuster',
    departmentNo: 19,
    departmentName: 'Security & Campus Safety',
    screenCode: 'SEC-01',
    description: 'Main Gate Automatic Number Plate Recognition (ANPR), Truck Logs, and Emergency Muster Roll',
    defaultPermissionKey: 'SEC_GATE_OVERRIDE',
    queryActions: ['GX_SLA_READ'],
    mutationActions: ['SEC_GATE_OVERRIDE'],
    procedures: {
      getEmergencyMusterRoll: {
        procedureName: 'getEmergencyMusterRoll',
        callType: 'QUERY',
        defaultPermissionKey: 'GX_SLA_READ',
        description: 'Generates real-time head-count muster roll ordered by building block and mobility',
      },
      logGateVehiclePassage: {
        procedureName: 'logGateVehiclePassage',
        callType: 'MUTATION',
        defaultPermissionKey: 'SEC_GATE_OVERRIDE',
        description: 'Registers vehicle license plate entry or manual barrier override',
      },
    },
  },

  hrDenklestirmeAndSgk: {
    routerName: 'hrDenklestirmeAndSgk',
    departmentNo: 20,
    departmentName: 'Human Resources & Payroll',
    screenCode: 'HR-01',
    description: 'Tourism Law 4857 4–6 Month Denkleştirme, PDKS Shift Clock-Ins, and SGK Pre-Shift Employment Gate',
    defaultPermissionKey: 'EXEC_TOGGLE_MUTATE',
    queryActions: ['GX_SLA_READ'],
    mutationActions: ['EXEC_TOGGLE_MUTATE'],
    procedures: {
      getStaffDenklestirmeBalance: {
        procedureName: 'getStaffDenklestirmeBalance',
        callType: 'QUERY',
        defaultPermissionKey: 'GX_SLA_READ',
        description: 'Computes accrued overtime hour bank vs. contracted 45-hour weekly threshold',
      },
      verifySgkShiftClockIn: {
        procedureName: 'verifySgkShiftClockIn',
        callType: 'MUTATION',
        defaultPermissionKey: 'EXEC_TOGGLE_MUTATE',
        description: 'Validates active SGK İşe Giriş before allowing PDKS biometric shift clock-in',
      },
    },
  },

  execGovernanceMakerChecker: {
    routerName: 'execGovernanceMakerChecker',
    departmentNo: 1,
    departmentName: 'Executive Management & Governance',
    screenCode: 'EXEC-03',
    description: 'Maker-Checker Approval Workflows, Dual-Authorization Thresholds, and Policy Toggles',
    defaultPermissionKey: 'EXEC_TOGGLE_MUTATE',
    queryActions: ['FIN_CASHFLOW_READ', 'FIN_OUTBOX_READ'],
    mutationActions: ['EXEC_TOGGLE_MUTATE'],
    procedures: {
      getPendingMakerCheckerQueues: {
        procedureName: 'getPendingMakerCheckerQueues',
        callType: 'QUERY',
        defaultPermissionKey: 'FIN_CASHFLOW_READ',
        description: 'Fetches high-impact actions pending second-authorized checker approval',
      },
      approveMakerCheckerProposal: {
        procedureName: 'approveMakerCheckerProposal',
        callType: 'MUTATION',
        defaultPermissionKey: 'EXEC_TOGGLE_MUTATE',
        description: 'Executes second-tier approval releasing high-value rebate, refund, or policy change',
      },
    },
  },

  step7IntelligenceAndGodView: {
    routerName: 'step7IntelligenceAndGodView',
    departmentNo: 1,
    departmentName: 'Executive Management & Governance',
    screenCode: 'EXEC-01B',
    description: 'Step 7 Dual-Plane Hospitality AI Models, 18 God View Widgets, and 1-Minute Flight Data Recorder',
    defaultPermissionKey: 'FIN_AUDIT_VERIFY',
    queryActions: ['FIN_AUDIT_VERIFY', 'GX_SLA_READ'],
    mutationActions: ['EXEC_TOGGLE_MUTATE'],
    procedures: {
      getOmniscientGodViewFrame: {
        procedureName: 'getOmniscientGodViewFrame',
        callType: 'QUERY',
        defaultPermissionKey: 'FIN_AUDIT_VERIFY',
        description: 'Returns synchronized operational state for all 18 widgets at specified minute',
      },
      triggerLayer2NightlySweep: {
        procedureName: 'triggerLayer2NightlySweep',
        callType: 'MUTATION',
        defaultPermissionKey: 'EXEC_TOGGLE_MUTATE',
        description: 'Dispatches scheduled or ad-hoc AI Layer 2 optimization run on Edge Node C',
      },
    },
  },
};

// Wire and attach domain handlers to all procedures across all 31 canonical routers
attachDomainRouterHandlers(DOMAIN_ROUTER_REGISTRY);

// Define non-enumerable frontDeskGrid alias on DOMAIN_ROUTER_REGISTRY
Object.defineProperty(DOMAIN_ROUTER_REGISTRY, 'frontDeskGrid', {
  get() {
    return DOMAIN_ROUTER_REGISTRY.frontDeskCheckIn;
  },
  enumerable: false,
  configurable: true,
});

/**
 * Extended canonical mutation procedure definitions for live handlers in `DOMAIN_ROUTER_HANDLERS`
 * that extend beyond the 31×2=62 core manifest in `DOMAIN_ROUTER_REGISTRY`.
 * Every entry carries an explicit `callType: 'MUTATION'` and `mode: 'EXECUTE'` `defaultPermissionKey`
 * so `handleTrpc` and `authorizeProcedure` NEVER downgrade mutations to a router's `READ_ONLY`
 * default permission key (blocking YMM read-only isolation bypasses).
 */
export const EXTENDED_PROCEDURE_DEFINITIONS: Readonly<Record<string, ProcedureDefinition>> = {
  'pmsTapeChart.moveOrResizeTapeChartReservation': {
    procedureName: 'moveOrResizeTapeChartReservation',
    callType: 'MUTATION',
    defaultPermissionKey: 'FO_CHECKIN_EXECUTE',
    description: 'Moves or resizes a reservation on the Tape Chart with GiST overlap & Lock-Off DAG checks',
  },
  'reservationCrs.syncIysConsentLedger': {
    procedureName: 'syncIysConsentLedger',
    callType: 'MUTATION',
    defaultPermissionKey: 'FO_CHECKIN_EXECUTE',
    description: 'Synchronizes guest İYS commercial communication consent ledger',
  },
  'folioBilling.splitTransferFolioLine': {
    procedureName: 'splitTransferFolioLine',
    callType: 'MUTATION',
    defaultPermissionKey: 'FO_FOLIO_POST',
    description: 'Splits and transfers a folio ledger line across windows enforcing 1 Window = 1 VKN',
  },
  'rmsRateGrid.upsertCancellationPolicy': {
    procedureName: 'upsertCancellationPolicy',
    callType: 'MUTATION',
    defaultPermissionKey: 'RMS_CANCELLATION_POLICY_UPSERT',
    description: 'Upserts RMS cancellation policy tier in canonical PostgreSQL',
  },
  'b2bTourOperator.verifyAgencyProformaFiyatKontrol': {
    procedureName: 'verifyAgencyProformaFiyatKontrol',
    callType: 'MUTATION',
    defaultPermissionKey: 'FO_FOLIO_POST',
    description: 'Verifies and reconciles B2B tour operator proforma invoice against contracted rates',
  },
  'kurFarkiSettlement.exportTaxReturnToLogo': {
    procedureName: 'exportTaxReturnToLogo',
    callType: 'MUTATION',
    defaultPermissionKey: 'FIN_REBATE_POST',
    description: 'Exports statutory KDV/Konaklama tax return voucher to Logo REST ERP outbox',
  },
  'timeshareTourCark.issueOpcTourGiftVoucher': {
    procedureName: 'issueOpcTourGiftVoucher',
    callType: 'MUTATION',
    defaultPermissionKey: 'TS_CONTRACT_EXECUTE',
    description: 'Issues OPC tour gift voucher and records Çark sales attribution',
  },
  'hoaAidatAndAssembly.castGeneralAssemblyArsaPayiVote': {
    procedureName: 'castGeneralAssemblyArsaPayiVote',
    callType: 'MUTATION',
    defaultPermissionKey: 'TS_CONTRACT_EXECUTE',
    description: 'Casts KMK Art. 31 arsa-payı weighted general assembly vote enforcing 1/3 cap',
  },
  'wmsFefoAndButchery.depleteFefoLot': {
    procedureName: 'depleteFefoLot',
    callType: 'MUTATION',
    defaultPermissionKey: 'WMS_PO_RECEIVE',
    description: 'Depletes FEFO warehouse physical stock lot and appends movement ledger entry',
  },
  'hkEffortCredit.logLoanItemCustody': {
    procedureName: 'logLoanItemCustody',
    callType: 'MUTATION',
    defaultPermissionKey: 'HK_LOAN_ITEM_CUSTODY_LOG',
    description: 'Logs guest loan-item custody issue or return in housekeeping',
  },
  'cmmsAndLegionella.recordLegionellaLog': {
    procedureName: 'recordLegionellaLog',
    callType: 'MUTATION',
    defaultPermissionKey: 'CMMS_LEGIONELLA_LOG_RECORD',
    description: 'Records Ministry of Health thermal hot-water Legionella temperature & energy log',
  },
  'securityGateAnprMuster.assignSafeDepositBox': {
    procedureName: 'assignSafeDepositBox',
    callType: 'MUTATION',
    defaultPermissionKey: 'SEC_SAFE_DEPOSIT_BOX_ASSIGN',
    description: 'Assigns dual-custody hotel safe deposit box to an active guest stay',
  },
  'hrDenklestirmeAndSgk.dispatchTroncToPayroll': {
    procedureName: 'dispatchTroncToPayroll',
    callType: 'MUTATION',
    defaultPermissionKey: 'EXEC_TOGGLE_MUTATE',
    description: 'Dispatches calculated Tronc tip-pool distribution batch to Logo Bordro Plus payroll',
  },
  'hrDenklestirmeAndSgk.lockMonthlyPuantaj': {
    procedureName: 'lockMonthlyPuantaj',
    callType: 'MUTATION',
    defaultPermissionKey: 'EXEC_TOGGLE_MUTATE',
    description: 'Locks monthly Law 4857 Denkleştirme & PDKS puantaj period for payroll export',
  },
  'hrDenklestirmeAndSgk.dispatchSgkEgirisBatch': {
    procedureName: 'dispatchSgkEgirisBatch',
    callType: 'MUTATION',
    defaultPermissionKey: 'EXEC_TOGGLE_MUTATE',
    description: 'Dispatches pre-shift SGK İşe Giriş compliance batch to SGK portal outbox',
  },
  'execGovernanceMakerChecker.executeKvkkCryptoShred': {
    procedureName: 'executeKvkkCryptoShred',
    callType: 'MUTATION',
    defaultPermissionKey: 'EXEC_TOGGLE_MUTATE',
    description: 'Executes Law 6698 KVKK right-to-be-forgotten DEK crypto-shredding and PII anonymization',
  },
};

export function resolveRegisteredProcedureDef(
  routerKey: CanonicalDomainRouterKey,
  procedure: string,
): ProcedureDefinition | undefined {
  const routerDef = DOMAIN_ROUTER_REGISTRY[routerKey];
  if (!routerDef) return undefined;
  const canonicalProcName = resolveCanonicalProcedureName(routerKey, procedure);
  return (
    routerDef.procedures[procedure] ??
    routerDef.procedures[canonicalProcName] ??
    EXTENDED_PROCEDURE_DEFINITIONS[`${routerKey}.${procedure}`] ??
    EXTENDED_PROCEDURE_DEFINITIONS[`${routerKey}.${canonicalProcName}`]
  );
}

// =============================================================================
// Deterministic RPC Dispatcher: executeEdgeRpcCall
// =============================================================================

let rpcCounter = 0;

export interface AuthorizeProcedureResult {
  readonly allowed: boolean;
  readonly reason:
    | CanDenyReason
    | 'ROUTER_NOT_FOUND'
    | 'UNREGISTERED_PROCEDURE'
    | 'DENIED_PERMISSION_KEY_SPOOFING_ATTEMPT';
  readonly requiresMakerChecker?: boolean | undefined;
  readonly effectivePermissionKey?: string | undefined;
  readonly routerDef?: DomainRouterMetadata | undefined;
  readonly procedureDef?: ProcedureDefinition | undefined;
}

/**
 * Validates procedure authorization against DOMAIN_ROUTER_REGISTRY, EXTENDED_PROCEDURE_DEFINITIONS,
 * and kernel can() engine. Fails closed on unregistered procedures and enforces anti-spoofing
 * against the canonical permission key on 100% of registered procedures.
 */
export function authorizeProcedure(request: EdgeRpcRequest<any>): AuthorizeProcedureResult {
  const routerKey = (request.router === ('frontDeskGrid' as any) ? 'frontDeskCheckIn' : request.router) as CanonicalDomainRouterKey;
  const routerDef = DOMAIN_ROUTER_REGISTRY[routerKey];
  if (!routerDef) {
    return {
      allowed: false,
      reason: 'ROUTER_NOT_FOUND',
    };
  }

  const procedureDef = resolveRegisteredProcedureDef(routerKey, request.procedure);
  if (!procedureDef) {
    return {
      allowed: false,
      reason: 'UNREGISTERED_PROCEDURE',
      routerDef,
    };
  }

  const canonicalPermissionKey = procedureDef.permissionKey ?? procedureDef.defaultPermissionKey;

  // Enforce anti-spoofing on 100% of registered procedures (never allow caller permissionKey downgrade)
  if (request.permissionKey && request.permissionKey !== canonicalPermissionKey) {
    return {
      allowed: false,
      reason: 'DENIED_PERMISSION_KEY_SPOOFING_ATTEMPT',
      effectivePermissionKey: canonicalPermissionKey,
      routerDef,
      procedureDef,
    };
  }

  const canResult = can(request.actor, canonicalPermissionKey, request.scopeContext);

  return {
    allowed: canResult.allowed,
    reason: canResult.reason,
    requiresMakerChecker: canResult.requiresMakerChecker ?? false,
    effectivePermissionKey: canonicalPermissionKey,
    routerDef,
    procedureDef,
  };
}

/**
 * DomainRouterEngine
 * Encapsulates multi-tenant scoped idempotency caching, canonical procedure authorization,
 * handler dispatch, and 16-partition audit trail chaining.
 */
export class DomainRouterEngine {
  constructor(
    public readonly idempotencyStore: IdempotencyStore = globalIdempotencyStore,
    public readonly auditLedger: PartitionedAuditTrailLedger = globalAuditTrailLedger,
  ) {}

  async dispatch<TInput = Record<string, unknown>, TData = unknown>(
    request: EdgeRpcRequest<TInput>,
  ): Promise<EdgeRpcResponse<TData>> {
    const rpcId = request.rpcId ?? `rpc_${Date.now()}_${++rpcCounter}`;
    const routerKey = (request.router === ('frontDeskGrid' as any) ? 'frontDeskCheckIn' : request.router) as CanonicalDomainRouterKey;
    const canonicalProcName = resolveCanonicalProcedureName(routerKey, request.procedure);

    const tenantId =
      request.tenantId ??
      ((request.actor as unknown as Record<string, unknown> | undefined)?.['tenantId'] as string | undefined) ??
      ((request.input as Record<string, unknown> | undefined)?.['tenantId'] as string | undefined) ??
      ((request.scopeContext as Record<string, unknown> | undefined)?.['tenantId'] as string | undefined) ??
      'default-tenant';

    const idempotencyScope: IdempotencyScope = {
      tenantId,
      actorId: request.actor.id,
      router: routerKey,
      procedure: request.procedure,
    };

    // ---------------------------------------------------------------------------
    // 1. Mandatory Idempotency Deduplication for Mutations (Scored by Tenant+Actor+Procedure)
    // ---------------------------------------------------------------------------
    if (request.callType === 'MUTATION') {
      if (!request.idempotencyKey || request.idempotencyKey.trim() === '') {
        return {
          success: false,
          rpcId,
          router: request.router,
          procedure: request.procedure,
          callType: request.callType,
          error: 'MISSING_IDEMPOTENCY_KEY',
          message:
            'idempotencyKey is strictly mandatory for all mutation RPC calls to prevent LAN retry duplication',
        };
      }

      const cached = this.idempotencyStore.get(request.idempotencyKey, idempotencyScope);
      if (cached) {
        return {
          ...cached,
          fromCache: true,
        } as EdgeRpcResponse<TData>;
      }
    }

    // ---------------------------------------------------------------------------
    // 2. Pre-Execution Kernel Policy Engine & ABAC can() Evaluation
    // ---------------------------------------------------------------------------
    const authResult = authorizeProcedure(request);
    if (!authResult.allowed) {
      return {
        success: false,
        rpcId,
        router: request.router,
        procedure: request.procedure,
        callType: request.callType,
        error: authResult.reason,
        requiresMakerChecker: authResult.requiresMakerChecker ?? false,
        message:
          authResult.reason === 'ROUTER_NOT_FOUND'
            ? `Router '${request.router}' is not registered in DOMAIN_ROUTER_REGISTRY`
            : authResult.reason === 'DENIED_PERMISSION_KEY_SPOOFING_ATTEMPT'
              ? `ABAC policy evaluation rejected RPC call: caller-supplied permissionKey does not match canonical procedure permission key`
              : `ABAC policy evaluation rejected RPC call: ${authResult.reason}`,
      };
    }

    const routerDef = authResult.routerDef!;
    const procDef = authResult.procedureDef ?? routerDef.procedures[canonicalProcName];
    const permissionKey = authResult.effectivePermissionKey!;

    // ---------------------------------------------------------------------------
    // 3. Dispatch and Execution of the Requested Procedure
    // ---------------------------------------------------------------------------
    let resultData: unknown;
    const execCtx: RpcExecutionContext = {
      rpcId,
      router: routerKey,
      procedure: request.procedure,
      callType: request.callType,
      actor: request.actor,
      scopeContext: request.scopeContext,
      tenantId,
    };

    const handler =
      procDef?.handler ??
      DOMAIN_ROUTER_HANDLERS[routerKey]?.[request.procedure] ??
      DOMAIN_ROUTER_HANDLERS[routerKey]?.[canonicalProcName];

    if (handler) {
      resultData = await handler(
        (request.input as Record<string, unknown>) ?? {},
        execCtx,
      );
    } else {
      // Standard canonical operational acknowledgment
      resultData = {
        router: request.router,
        procedure: request.procedure,
        status: 'EXECUTED',
        departmentNo: routerDef.departmentNo,
        departmentName: routerDef.departmentName,
        screenCode: routerDef.screenCode,
        echoInput: request.input ?? {},
        timestamp: new Date().toISOString(),
      };
    }

    // ---------------------------------------------------------------------------
    // 4. RFC 6962 SHA-256 Event Emission into 16-Partitioned Audit Trail
    // ---------------------------------------------------------------------------
    const rawPayload = {
      rpcId,
      router: request.router,
      procedure: request.procedure,
      callType: request.callType,
      actorId: request.actor.id,
      roleCode: request.actor.roleCode,
      permissionKey,
      scopeContext: request.scopeContext ?? {},
      input: request.input ?? {},
      idempotencyKey: request.idempotencyKey ?? null,
    };
    const canonicalPayload = canonicalizeJson(rawPayload);

    let partitionSeed = 0;
    for (let i = 0; i < request.actor.id.length; i++) {
      partitionSeed = (partitionSeed + request.actor.id.charCodeAt(i)) % 16;
    }
    const assignedPartitionId = partitionSeed % 16;

    const auditResult = this.auditLedger.appendEvent({
      eventId: `evt_${Date.now()}_${assignedPartitionId}`,
      rpcId,
      partitionId: assignedPartitionId,
      timestamp: new Date().toISOString(),
      router: request.router,
      procedure: request.procedure,
      callType: request.callType,
      actorId: request.actor.id,
      roleCode: request.actor.roleCode,
      idempotencyKey: request.idempotencyKey ?? null,
      payloadCanonicalJson: canonicalPayload,
    });

    const response: EdgeRpcResponse<TData> = {
      success: true,
      rpcId,
      router: request.router,
      procedure: request.procedure,
      callType: request.callType,
      data: resultData as TData,
      auditHash: auditResult.hash,
      partitionId: auditResult.partitionId,
      fromCache: false,
    };

    // ---------------------------------------------------------------------------
    // 5. Cache Mutation Response for Idempotency (Scoped by Tenant+Actor+Procedure)
    // ---------------------------------------------------------------------------
    if (request.callType === 'MUTATION' && request.idempotencyKey) {
      this.idempotencyStore.set(
        request.idempotencyKey,
        response as EdgeRpcResponse,
        idempotencyScope,
      );
    }

    return response;
  }
}

/**
 * Deterministic Edge RPC Dispatcher
 * Convenience wrapper instantiating DomainRouterEngine.
 */
export async function executeEdgeRpcCall<TInput = Record<string, unknown>, TData = unknown>(
  request: EdgeRpcRequest<TInput>,
  customStores?: {
    idempotencyStore?: IdempotencyStore;
    auditLedger?: PartitionedAuditTrailLedger;
  },
): Promise<EdgeRpcResponse<TData>> {
  const engine = new DomainRouterEngine(
    customStores?.idempotencyStore ?? globalIdempotencyStore,
    customStores?.auditLedger ?? globalAuditTrailLedger,
  );
  return engine.dispatch(request);
}

/**
 * Executes a domain router RPC request (alias for executeEdgeRpcCall with canonical alias resolution).
 */
export async function executeDomainRouterRpc<TInput = Record<string, unknown>, TData = unknown>(
  request: EdgeRpcRequest<TInput>,
  customStores?: {
    idempotencyStore?: IdempotencyStore;
    auditLedger?: PartitionedAuditTrailLedger;
  },
): Promise<EdgeRpcResponse<TData>> {
  return executeEdgeRpcCall<TInput, TData>(request, customStores);
}
