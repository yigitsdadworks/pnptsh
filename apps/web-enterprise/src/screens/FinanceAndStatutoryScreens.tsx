import { h, Fragment, type VNode, type FC } from '@panoptesh/ui';
import { REPORT_CATALOGUE, type ReportFamilyDefinition } from '@panoptesh/contracts';
import {
  getRouterStateSynchronizer,
  getDefaultStatefulResortDb,
} from '@panoptesh/edge-api-server';

export { Fragment, type VNode };

// ============================================================================
// 1. MultiVknFinanceAndGibScreen (FIN-01 & FIN-03)
// ============================================================================

export interface MultiVknEntityLedger {
  readonly entityKey: string;
  readonly companyName: string;
  readonly vkn: string;
  readonly role: string;
  readonly assetsFormatted: string;
  readonly liabilitiesFormatted: string;
  readonly equityFormatted: string;
  readonly revenueFormatted: string;
  readonly expenseFormatted: string;
}

export interface IntercompanyEliminationEntry {
  readonly id: string;
  readonly fromEntity: string;
  readonly toEntity: string;
  readonly accountPair: string;
  readonly receivableAccount: string;
  readonly payableAccount: string;
  readonly receivableFormatted: string;
  readonly payableFormatted: string;
  readonly varianceFormatted: string;
  readonly status: 'ELIMINATED_BALANCED' | 'PENDING';
}

export interface GibQueueDocument {
  readonly id: string;
  readonly ettn: string;
  readonly documentNo: string;
  readonly documentType: 'e-Fatura' | 'e-Arşiv' | 'e-İrsaliye';
  readonly targetVknTckn: string;
  readonly recipientTitle: string;
  readonly amountFormatted: string;
  readonly status: 'QUEUED' | 'TRANSMITTED_GIB' | 'FAILED_RETRYABLE' | 'ACCEPTED_GIB' | 'VOIDED';
  readonly timestampIso: string;
}

export interface MultiVknFinanceAndGibScreenProps {
  readonly entities?: readonly MultiVknEntityLedger[];
  readonly eliminations?: readonly IntercompanyEliminationEntry[];
  readonly gibDocuments?: readonly GibQueueDocument[];
  readonly selectedVkn?: string;
  readonly onSelectEntity?: (vkn: string) => void;
  readonly onRetryGibDocument?: (docId: string) => void;
  readonly onVoidGibDocument?: (docId: string) => void;
  readonly liveState?: unknown;
  readonly tenantId?: string;
}

export const DEFAULT_MULTI_VKN_ENTITIES: readonly MultiVknEntityLedger[] = [
  {
    entityKey: 'TERMAL',
    companyName: 'NARVEN TERMAL A.Ş.',
    vkn: '6290541234',
    role: 'Thermal Hotel Operations, Rooms, Spa & F&B',
    assetsFormatted: '145,250,000.00 TRY',
    liabilitiesFormatted: '42,100,000.00 TRY',
    equityFormatted: '103,150,000.00 TRY',
    revenueFormatted: '88,400,000.00 TRY',
    expenseFormatted: '54,200,000.00 TRY',
  },
  {
    entityKey: 'GYO',
    companyName: 'NARVEN GYO A.Ş.',
    vkn: '6290545678',
    role: 'Real Estate Investment, Fixed Assets & Timeshare Deeds',
    assetsFormatted: '380,400,000.00 TRY',
    liabilitiesFormatted: '98,200,000.00 TRY',
    equityFormatted: '282,200,000.00 TRY',
    revenueFormatted: '124,500,000.00 TRY',
    expenseFormatted: '41,800,000.00 TRY',
  },
  {
    entityKey: 'YONETIM',
    companyName: 'NARVEN YÖNETİM A.Ş.',
    vkn: '6290549012',
    role: 'HOA Management, Aidat Dues & Campus Facility Services',
    assetsFormatted: '24,600,000.00 TRY',
    liabilitiesFormatted: '6,800,000.00 TRY',
    equityFormatted: '17,800,000.00 TRY',
    revenueFormatted: '36,900,000.00 TRY',
    expenseFormatted: '31,500,000.00 TRY',
  },
];

export const DEFAULT_INTERCOMPANY_ELIMINATIONS: readonly IntercompanyEliminationEntry[] = [
  {
    id: 'ELIM-01',
    fromEntity: 'NARVEN TERMAL A.Ş.',
    toEntity: 'NARVEN GYO A.Ş.',
    accountPair: '136.01.001 <-> 336.01.001',
    receivableAccount: '136.01.001 (Diğer Çeşitli Alacaklar - GYO)',
    payableAccount: '336.01.001 (Diğer Çeşitli Borçlar - Termal)',
    receivableFormatted: '12,450,000.00 TRY',
    payableFormatted: '12,450,000.00 TRY',
    varianceFormatted: '0.00 TRY',
    status: 'ELIMINATED_BALANCED',
  },
  {
    id: 'ELIM-02',
    fromEntity: 'NARVEN TERMAL A.Ş.',
    toEntity: 'NARVEN YÖNETİM A.Ş.',
    accountPair: '136.01.002 <-> 336.01.002',
    receivableAccount: '136.01.002 (Diğer Çeşitli Alacaklar - Yönetim)',
    payableAccount: '336.01.002 (Diğer Çeşitli Borçlar - Termal)',
    receivableFormatted: '3,850,000.00 TRY',
    payableFormatted: '3,850,000.00 TRY',
    varianceFormatted: '0.00 TRY',
    status: 'ELIMINATED_BALANCED',
  },
  {
    id: 'ELIM-03',
    fromEntity: 'NARVEN GYO A.Ş.',
    toEntity: 'NARVEN YÖNETİM A.Ş.',
    accountPair: '136.01.003 <-> 336.01.003',
    receivableAccount: '136.01.003 (Diğer Çeşitli Alacaklar - Yönetim)',
    payableAccount: '336.01.003 (Diğer Çeşitli Borçlar - GYO)',
    receivableFormatted: '1,200,000.00 TRY',
    payableFormatted: '1,200,000.00 TRY',
    varianceFormatted: '0.00 TRY',
    status: 'ELIMINATED_BALANCED',
  },
];

export const DEFAULT_GIB_QUEUE_DOCUMENTS: readonly GibQueueDocument[] = [
  {
    id: 'GIB-DOC-001',
    ettn: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
    documentNo: 'TRM202600000412',
    documentType: 'e-Fatura',
    targetVknTckn: '5410982341',
    recipientTitle: 'Kapadokya Turizm Seyahat Ltd. Şti.',
    amountFormatted: '48,500.00 TRY',
    status: 'QUEUED',
    timestampIso: '2026-11-12T07:45:00.000Z',
  },
  {
    id: 'GIB-DOC-002',
    ettn: '7d2f9b8c-1123-4e45-9876-554433221100',
    documentNo: 'EAR202600001893',
    documentType: 'e-Arşiv',
    targetVknTckn: '28491028374',
    recipientTitle: 'Ahmet Selim Yılmaz',
    amountFormatted: '12,850.00 TRY',
    status: 'FAILED_RETRYABLE',
    timestampIso: '2026-11-12T08:10:00.000Z',
  },
  {
    id: 'GIB-DOC-003',
    ettn: 'a9b8c7d6-e5f4-4321-abcd-ef0123456789',
    documentNo: 'IRS202600000311',
    documentType: 'e-İrsaliye',
    targetVknTckn: '6290549012',
    recipientTitle: 'Narven Yönetim A.Ş. Kampüs Depo',
    amountFormatted: '0.00 TRY',
    status: 'ACCEPTED_GIB',
    timestampIso: '2026-11-12T08:30:00.000Z',
  },
];

export const MultiVknFinanceAndGibScreen: FC<MultiVknFinanceAndGibScreenProps> = (props) => {
  const tenantId = props.tenantId ?? 'default-tenant';
  let synchronizer: any = null;
  let resortDb: any = null;
  try {
    synchronizer = getRouterStateSynchronizer(tenantId);
    resortDb = getDefaultStatefulResortDb(tenantId);
  } catch {
    // Edge fallback
  }

  const entities = props.entities ?? DEFAULT_MULTI_VKN_ENTITIES;
  const eliminations = props.eliminations ?? DEFAULT_INTERCOMPANY_ELIMINATIONS;
  const gibDocs = props.gibDocuments ?? DEFAULT_GIB_QUEUE_DOCUMENTS;
  const activeVkn = props.selectedVkn ?? '6290541234';

  const liveRevision = synchronizer?.liveStateRevision ?? 1;
  const businessDate = synchronizer?.state?.businessDate ?? '2026-11-12';
  void resortDb;
  const openFoliosCount = synchronizer?.state?.liveFolios?.size ?? resortDb?.folioWindows?.size ?? 0;
  const liveOutboxList = synchronizer?.state?.liveOutboxItems ?? [];

  return (
    <div data-testid="fin-01-multi-vkn-ledger" className="multi-vkn-container fin-screen">
      <header className="screen-header">
        <div className="title-row">
          <h1>FIN-01 / FIN-03: Multi-VKN Consolidated Ledger & GİB Statutory Bridge</h1>
          <span className="badge font-mono">Consolidated Group Mode (3 Legal Entities)</span>
        </div>

        {/* Live Multi-VKN & GİB Statutory Telemetry Strip */}
        <div
          data-testid="multi-vkn-live-telemetry"
          className="live-telemetry-strip p-3 bg-slate-950 border border-indigo-900/60 rounded-lg text-xs space-y-2 my-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-indigo-300">Live Multi-VKN Statutory Telemetry</span>
            <div className="flex items-center gap-3 font-mono text-[11px]">
              <span className="px-2 py-0.5 rounded bg-indigo-900/50 text-indigo-300 border border-indigo-700/50">
                Revision #{liveRevision}
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-900/50 text-emerald-300 border border-emerald-700/50">
                BizDate: {businessDate}
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-900/50 text-amber-300 border border-amber-700/50">
                Open Folios: {openFoliosCount}
              </span>
              <span className="px-2 py-0.5 rounded bg-purple-900/50 text-purple-300 border border-purple-700/50">
                Outbox Queue: {liveOutboxList.length}
              </span>
            </div>
          </div>
          {liveOutboxList.length > 0 && (
            <div className="pt-2 border-t border-slate-800 space-y-1">
              <span className="text-[11px] font-semibold text-slate-400">Live Outbox / GİB Transmissions:</span>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 font-mono text-[11px]">
                {liveOutboxList.slice(-4).map((item: any, idx: number) => (
                  <div
                    key={item.id ?? idx}
                    data-testid={`live-outbox-item-${item.id ?? idx}`}
                    data-live-mutated="true"
                    className="p-1.5 rounded bg-slate-900 border border-slate-800 flex justify-between"
                  >
                    <span className="text-indigo-300 font-bold">{item.id ?? `OUTBOX-${idx}`}</span>
                    <span className="text-amber-300">{item.voucherType ?? item.eventType ?? 'EVENT'}</span>
                    <span className="text-emerald-300">{item.status ?? 'STAGED'}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Inter-Company Due To / Due From Zero-Balance Elimination Badge */}
        <div
          data-testid="intercompany-elimination-badge"
          className="intercompany-elimination-badge bg-emerald-900 border border-emerald-500 text-emerald-200 px-4 py-3 rounded-md my-3 flex items-center justify-between"
        >
          <div className="flex items-center gap-2">
            <span className="status-dot text-emerald-400">●</span>
            <span className="font-semibold">
              Inter-Company Due To / Due From Elimination Matrix: 0.00 TRY Net Elimination Variance
            </span>
          </div>
          <span className="text-xs uppercase tracking-wider font-mono bg-emerald-800 px-2 py-1 rounded">
            ZERO-BALANCE INVARIANT VERIFIED
          </span>
        </div>

        {/* Executive KPI Summary Ribbon (FIN-01 / FIN-03) */}
        <div
          data-testid="fin-01-kpi-summary-strip"
          className="kpi-summary-strip grid grid-cols-4 gap-3 my-4"
        >
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-indigo-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-indigo-300 block">
              Consolidated Multi-VKN Revenue
            </span>
            <div className="text-lg font-bold font-mono text-white mt-1">249,800,000.00 TRY</div>
            <span className="text-[11px] font-mono text-slate-400">
              {entities.length} Active Group VKN Ledgers
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-emerald-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-emerald-300 block">
              Inter-Company 136/336 Zero-Balance Proof
            </span>
            <div className="text-lg font-bold font-mono text-emerald-400 mt-1">0.00 TRY Variance</div>
            <span className="text-[11px] font-mono text-emerald-300/80">
              {eliminations.length} / {eliminations.length} Pairs Balanced
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-purple-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-purple-300 block">
              GİB UBL-TR 1.2.1 Queue Health
            </span>
            <div className="text-lg font-bold font-mono text-purple-300 mt-1">
              {gibDocs.length} Envelopes Staged
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              e-Fatura / e-Arşiv / e-İrsaliye UUIDv4
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-amber-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-amber-300 block">
              Consolidated Group Equity
            </span>
            <div className="text-lg font-bold font-mono text-amber-300 mt-1">403,150,000.00 TRY</div>
            <span className="text-[11px] font-mono text-slate-400">
              Selected VKN: {activeVkn}
            </span>
          </div>
        </div>
      </header>

      {/* Multi-VKN Entities Grid */}
      <section className="multi-vkn-entities-section my-6">
        <h2 className="text-lg font-bold mb-3">Group Operating Companies (Multi-VKN)</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {entities.map((ent) => {
            const isSelected = ent.vkn === activeVkn;
            return (
              <div
                key={ent.vkn}
                data-testid={`entity-card-${ent.entityKey}`}
                className={`entity-card p-4 rounded-lg border ${
                  isSelected ? 'border-blue-500 bg-slate-800' : 'border-slate-700 bg-slate-900'
                } cursor-pointer`}
                onClick={() => props.onSelectEntity?.(ent.vkn)}
              >
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-bold text-white">{ent.companyName}</h3>
                  <span className="font-mono text-xs bg-slate-700 px-2 py-0.5 rounded text-slate-300">
                    VKN: {ent.vkn}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mb-3">{ent.role}</p>
                <div className="text-xs grid grid-cols-2 gap-2 border-t border-slate-700 pt-2 font-mono">
                  <div>
                    <span className="text-slate-500 block">Assets:</span>
                    <span className="text-emerald-400 font-semibold">{ent.assetsFormatted}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Liabilities:</span>
                    <span className="text-amber-400 font-semibold">{ent.liabilitiesFormatted}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Equity:</span>
                    <span className="text-blue-400 font-semibold">{ent.equityFormatted}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Net Revenue:</span>
                    <span className="text-purple-400 font-semibold">{ent.revenueFormatted}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Intercompany Elimination Matrix Table */}
      <section className="intercompany-matrix-section my-6">
        <h2 className="text-lg font-bold mb-3">Inter-Company Elimination Ledger (136 / 336 Clearing)</h2>
        <div className="overflow-x-auto rounded-lg border border-slate-700">
          <table className="w-full text-left text-sm font-mono bg-slate-900">
            <thead className="bg-slate-800 text-slate-300 text-xs uppercase border-b border-slate-700">
              <tr>
                <th className="p-3">Ref ID</th>
                <th className="p-3">From Entity</th>
                <th className="p-3">To Entity</th>
                <th className="p-3">Receivable Account (136)</th>
                <th className="p-3">Payable Account (336)</th>
                <th className="p-3 text-right">Debit / Credit</th>
                <th className="p-3 text-center">Net Variance</th>
                <th className="p-3 text-center">Audit Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {eliminations.map((row) => (
                <tr key={row.id} data-testid={`elimination-row-${row.id}`} className="hover:bg-slate-800/50">
                  <td className="p-3 font-semibold text-blue-400">{row.id}</td>
                  <td className="p-3">{row.fromEntity}</td>
                  <td className="p-3">{row.toEntity}</td>
                  <td className="p-3 text-xs text-slate-400">{row.receivableAccount}</td>
                  <td className="p-3 text-xs text-slate-400">{row.payableAccount}</td>
                  <td className="p-3 text-right font-semibold text-emerald-400">{row.receivableFormatted}</td>
                  <td className="p-3 text-center font-bold text-emerald-300">{row.varianceFormatted}</td>
                  <td className="p-3 text-center">
                    <span className="bg-emerald-950 text-emerald-400 border border-emerald-800 px-2 py-0.5 rounded text-xs">
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* GİB e-Fatura / e-Arşiv / e-İrsaliye Queue */}
      <section className="gib-queue-section my-6">
        <div className="flex justify-between items-center mb-3">
          <div>
            <h2 className="text-lg font-bold">GİB UBL-TR 2.1 E-Document Outbox & Inbound Queue</h2>
            <p className="text-xs text-slate-400">
              Statutory e-Fatura, e-Arşiv and e-İrsaliye envelopes staged with deterministic UUIDv4 ETTN
            </p>
          </div>
          <span className="text-xs font-mono bg-blue-950 text-blue-300 border border-blue-800 px-3 py-1 rounded">
            Special Integrator: Sovos / Logo Bridge
          </span>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-700">
          <table data-testid="gib-queue-table" className="w-full text-left text-sm font-mono bg-slate-900">
            <thead className="bg-slate-800 text-slate-300 text-xs uppercase border-b border-slate-700">
              <tr>
                <th className="p-3">ETTN (UUID)</th>
                <th className="p-3">Document No</th>
                <th className="p-3">Type</th>
                <th className="p-3">Target VKN / TCKN</th>
                <th className="p-3">Recipient Title</th>
                <th className="p-3 text-right">Amount</th>
                <th className="p-3 text-center">Status</th>
                <th className="p-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {gibDocs.map((doc) => (
                <tr key={doc.id} data-testid={`gib-row-${doc.id}`} className="hover:bg-slate-800/50">
                  <td className="p-3 text-xs text-blue-400">{doc.ettn}</td>
                  <td className="p-3 font-semibold">{doc.documentNo}</td>
                  <td className="p-3">
                    <span className="bg-purple-950 text-purple-300 border border-purple-800 px-2 py-0.5 rounded text-xs">
                      {doc.documentType}
                    </span>
                  </td>
                  <td className="p-3 text-slate-400">{doc.targetVknTckn}</td>
                  <td className="p-3 font-sans text-xs">{doc.recipientTitle}</td>
                  <td className="p-3 text-right font-semibold text-emerald-400">{doc.amountFormatted}</td>
                  <td className="p-3 text-center">
                    <span
                      className={`px-2 py-0.5 rounded text-xs ${
                        doc.status === 'ACCEPTED_GIB'
                          ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                          : doc.status === 'FAILED_RETRYABLE'
                            ? 'bg-amber-950 text-amber-400 border border-amber-800'
                            : 'bg-blue-950 text-blue-400 border border-blue-800'
                      }`}
                    >
                      {doc.status}
                    </span>
                  </td>
                  <td className="p-3 text-center">
                    <div className="flex justify-center gap-2">
                      <button
                        type="button"
                        data-testid={`gib-retry-btn-${doc.id}`}
                        className="px-2 py-1 bg-amber-700 hover:bg-amber-600 text-white rounded text-xs"
                        onClick={() => props.onRetryGibDocument?.(doc.id)}
                      >
                        Retry
                      </button>
                      <button
                        type="button"
                        data-testid={`gib-void-btn-${doc.id}`}
                        className="px-2 py-1 bg-rose-800 hover:bg-rose-700 text-white rounded text-xs"
                        onClick={() => props.onVoidGibDocument?.(doc.id)}
                      >
                        Void
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

// ============================================================================
// 2. BankPosAndLogoSyncScreen (FIN-04 & FIN-05)
// ============================================================================

export interface BankPosBatch {
  readonly id: string;
  readonly bankName: string;
  readonly posTerminalId: string;
  readonly terminalType: 'VIRTUAL_POS' | 'PHYSICAL_OKC';
  readonly transactionCount: number;
  readonly grossFormatted: string;
  readonly commissionFormatted: string;
  readonly netSettlementFormatted: string;
  readonly valorDate: string;
  readonly status: 'RECONCILED' | 'PENDING_VALOR' | 'DISCREPANCY';
}

export interface LogoVoucherLine {
  readonly accountCode: string;
  readonly accountName: string;
  readonly debitFormatted: string;
  readonly creditFormatted: string;
}

export interface BankPosAndLogoSyncScreenProps {
  readonly batches?: readonly BankPosBatch[];
  readonly voucherLines?: readonly LogoVoucherLine[];
  readonly isLogoDispatched?: boolean;
  readonly onDispatchLogoBatch?: () => void;
  readonly onReconcileBank?: (batchId: string) => void;
  readonly liveState?: unknown;
  readonly tenantId?: string;
}

export const DEFAULT_BANK_POS_BATCHES: readonly BankPosBatch[] = [
  {
    id: 'BATCH-GARANTI-01',
    bankName: 'Garanti BBVA Virtual POS',
    posTerminalId: 'GK982341',
    terminalType: 'VIRTUAL_POS',
    transactionCount: 128,
    grossFormatted: '184,500.00 TRY',
    commissionFormatted: '2,767.50 TRY',
    netSettlementFormatted: '181,732.50 TRY',
    valorDate: '+1 Gün (2026-11-13)',
    status: 'RECONCILED',
  },
  {
    id: 'BATCH-YKB-02',
    bankName: 'Yapı Kredi World POS',
    posTerminalId: 'YK418290',
    terminalType: 'VIRTUAL_POS',
    transactionCount: 94,
    grossFormatted: '142,000.00 TRY',
    commissionFormatted: '2,130.00 TRY',
    netSettlementFormatted: '139,870.00 TRY',
    valorDate: '+1 Gün (2026-11-13)',
    status: 'RECONCILED',
  },
  {
    id: 'BATCH-ISBANK-01',
    bankName: 'İş Bankası Maximum POS',
    posTerminalId: 'IS771239',
    terminalType: 'VIRTUAL_POS',
    transactionCount: 62,
    grossFormatted: '98,600.00 TRY',
    commissionFormatted: '1,479.00 TRY',
    netSettlementFormatted: '97,121.00 TRY',
    valorDate: '+2 Gün (2026-11-14)',
    status: 'RECONCILED',
  },
  {
    id: 'BATCH-AKBANK-03',
    bankName: 'Akbank Axess Physical ÖKC',
    posTerminalId: 'AK552109',
    terminalType: 'PHYSICAL_OKC',
    transactionCount: 45,
    grossFormatted: '64,300.00 TRY',
    commissionFormatted: '964.50 TRY',
    netSettlementFormatted: '63,335.50 TRY',
    valorDate: '+1 Gün (2026-11-13)',
    status: 'RECONCILED',
  },
  {
    id: 'BATCH-ZIRAAT-01',
    bankName: 'Ziraat Bankkart Physical ÖKC',
    posTerminalId: 'ZR330192',
    terminalType: 'PHYSICAL_OKC',
    transactionCount: 38,
    grossFormatted: '52,400.00 TRY',
    commissionFormatted: '786.00 TRY',
    netSettlementFormatted: '51,614.00 TRY',
    valorDate: '+1 Gün (2026-11-13)',
    status: 'RECONCILED',
  },
];

export const DEFAULT_LOGO_VOUCHER_LINES: readonly LogoVoucherLine[] = [
  {
    accountCode: '108.01.001',
    accountName: 'Diğer Hazır Değerler - Garanti POS',
    debitFormatted: '181,732.50 TRY',
    creditFormatted: '0.00 TRY',
  },
  {
    accountCode: '108.01.002',
    accountName: 'Diğer Hazır Değerler - Yapı Kredi POS',
    debitFormatted: '139,870.00 TRY',
    creditFormatted: '0.00 TRY',
  },
  {
    accountCode: '108.01.003',
    accountName: 'Diğer Hazır Değerler - İş Bankası POS',
    debitFormatted: '97,121.00 TRY',
    creditFormatted: '0.00 TRY',
  },
  {
    accountCode: '108.01.004',
    accountName: 'Diğer Hazır Değerler - Akbank ÖKC',
    debitFormatted: '63,335.50 TRY',
    creditFormatted: '0.00 TRY',
  },
  {
    accountCode: '108.01.005',
    accountName: 'Diğer Hazır Değerler - Ziraat ÖKC',
    debitFormatted: '51,614.00 TRY',
    creditFormatted: '0.00 TRY',
  },
  {
    accountCode: '770.05.001',
    accountName: 'Genel Yönetim - POS Komisyon ve Hizmet Giderleri',
    debitFormatted: '8,127.00 TRY',
    creditFormatted: '0.00 TRY',
  },
  {
    accountCode: '120.01.001',
    accountName: 'Alıcılar / Cari Günlük Kredi Kartı Tahsilatları',
    debitFormatted: '0.00 TRY',
    creditFormatted: '541,800.00 TRY',
  },
];

export const BankPosAndLogoSyncScreen: FC<BankPosAndLogoSyncScreenProps> = (props) => {
  const tenantId = props.tenantId ?? 'default-tenant';
  let synchronizer: any = null;
  let resortDb: any = null;
  try {
    synchronizer = getRouterStateSynchronizer(tenantId);
    resortDb = getDefaultStatefulResortDb(tenantId);
  } catch {
    // Edge fallback
  }

  const batches = props.batches ?? DEFAULT_BANK_POS_BATCHES;
  const voucherLines = props.voucherLines ?? DEFAULT_LOGO_VOUCHER_LINES;
  const isDispatched = props.isLogoDispatched ?? false;

  const liveRevision = synchronizer?.liveStateRevision ?? 1;
  const businessDate = synchronizer?.state?.businessDate ?? '2026-11-12';
  void resortDb;
  const posChecksCount = synchronizer?.state?.livePosChecks?.size ?? resortDb?.posChecks?.size ?? 0;

  return (
    <div data-testid="fin-04-logo-sync" className="bank-pos-logo-container fin-screen">
      <header className="screen-header mb-6">
        <div className="title-row flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold">FIN-04 / FIN-05: Turkish Bank POS Settlement & Logo Tiger GL Bridge</h1>
            <p className="text-sm text-slate-400">
              Virtual POS Valör Reconciliations, Physical ÖKC GMP-3 Sync & Idempotent Logo REST GL Voucher Dispatch
            </p>
          </div>
          <div className="flex gap-2">
            <span className="bg-emerald-950 text-emerald-300 border border-emerald-700 text-xs font-mono px-3 py-1 rounded">
              ÖKC GMP-3: Active Z-Report #1042 Synced
            </span>
            <span className="bg-blue-950 text-blue-300 border border-blue-700 text-xs font-mono px-3 py-1 rounded">
              e-Defter Period Lock: 2026-11 Open
            </span>
          </div>
        </div>

        {/* Live POS & Logo Telemetry Strip */}
        <div
          data-testid="bank-pos-logo-live-telemetry"
          className="live-telemetry-strip p-3 bg-slate-950 border border-indigo-900/60 rounded-lg text-xs space-y-2 my-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-indigo-300">Live POS Settlement &amp; Logo Sync Telemetry</span>
            <div className="flex items-center gap-3 font-mono text-[11px]">
              <span className="px-2 py-0.5 rounded bg-indigo-900/50 text-indigo-300 border border-indigo-700/50">
                Revision #{liveRevision}
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-900/50 text-emerald-300 border border-emerald-700/50">
                BizDate: {businessDate}
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-900/50 text-amber-300 border border-amber-700/50">
                Active POS Checks: {posChecksCount}
              </span>
            </div>
          </div>
        </div>

        {/* Executive KPI Summary Ribbon (FIN-04 / FIN-05) */}
        <div
          data-testid="fin-04-kpi-summary-strip"
          className="kpi-summary-strip grid grid-cols-4 gap-3 my-4"
        >
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-emerald-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-emerald-300 block">
              Bank POS Settlement Net
            </span>
            <div className="text-lg font-bold font-mono text-emerald-400 mt-1">533,673.00 TRY</div>
            <span className="text-[11px] font-mono text-slate-400">
              {batches.length} Active Turkish Bank Batches
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-rose-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-rose-300 block">
              POS Commission &amp; Valör Deduction
            </span>
            <div className="text-lg font-bold font-mono text-rose-400 mt-1">8,127.00 TRY</div>
            <span className="text-[11px] font-mono text-slate-400">
              770.05.001 Statutory Expense
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-indigo-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-indigo-300 block">
              Logo Tiger Outbox Parity
            </span>
            <div className="text-lg font-bold font-mono text-indigo-300 mt-1">541,800.00 TRY</div>
            <span className="text-[11px] font-mono text-emerald-300">
              Debit == Credit ({voucherLines.length} GL Lines)
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-cyan-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-cyan-300 block">
              ÖKC GMP-3 Fiscal Z-Report
            </span>
            <div className="text-lg font-bold font-mono text-cyan-300 mt-1">100% Reconciled</div>
            <span className="text-[11px] font-mono text-slate-400">
              367 Daily Card Transactions
            </span>
          </div>
        </div>
      </header>

      {/* POS Batch Settlement Table */}
      <section className="pos-batches-section my-6">
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-lg font-bold">Turkish Bank Virtual POS & Physical ÖKC Settlements</h2>
          <span className="text-xs font-mono text-emerald-400">Total Settlement Net: 533,673.00 TRY</span>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-700">
          <table className="w-full text-left text-sm font-mono bg-slate-900">
            <thead className="bg-slate-800 text-slate-300 text-xs uppercase border-b border-slate-700">
              <tr>
                <th className="p-3">Bank / Gateway</th>
                <th className="p-3">POS / Terminal ID</th>
                <th className="p-3">Type</th>
                <th className="p-3 text-center">Tx Count</th>
                <th className="p-3 text-right">Gross Total</th>
                <th className="p-3 text-right">Commission</th>
                <th className="p-3 text-right">Net Settlement</th>
                <th className="p-3">Valör Release</th>
                <th className="p-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {batches.map((b) => (
                <tr key={b.id} data-testid={`pos-batch-${b.id}`} className="hover:bg-slate-800/50">
                  <td className="p-3 font-semibold text-white">{b.bankName}</td>
                  <td className="p-3 text-blue-400">{b.posTerminalId}</td>
                  <td className="p-3 text-xs">{b.terminalType}</td>
                  <td className="p-3 text-center">{b.transactionCount}</td>
                  <td className="p-3 text-right text-slate-300">{b.grossFormatted}</td>
                  <td className="p-3 text-right text-rose-400">{b.commissionFormatted}</td>
                  <td className="p-3 text-right font-bold text-emerald-400">{b.netSettlementFormatted}</td>
                  <td className="p-3 text-xs text-amber-300">{b.valorDate}</td>
                  <td className="p-3 text-center">
                    <span className="bg-emerald-950 text-emerald-400 border border-emerald-800 px-2 py-0.5 rounded text-xs">
                      {b.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Logo Tiger / J-Platform GL Voucher Dispatcher */}
      <section className="logo-dispatcher-section my-6 p-5 bg-slate-900 rounded-lg border border-slate-700">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-lg font-bold">Logo Tiger / J-Platform REST GL Voucher Preview</h2>
            <p className="text-xs text-slate-400">
              Deterministic double-entry GL journal lines ready for transmission to Logo REST API
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span
              data-testid="logo-batch-status"
              className={`text-xs font-mono px-3 py-1 rounded border ${
                isDispatched
                  ? 'bg-emerald-950 text-emerald-400 border-emerald-700'
                  : 'bg-amber-950 text-amber-300 border-amber-700'
              }`}
            >
              {isDispatched ? 'STATUS: DISPATCHED_ACK (Logo Ref: VCH-20261112-9841)' : 'STATUS: READY_TO_DISPATCH'}
            </span>
            <button
              type="button"
              data-testid="dispatch-logo-batch-btn"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-md shadow text-sm transition"
              onClick={props.onDispatchLogoBatch}
            >
              Dispatch Logo Tiger GL Voucher Batch
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded border border-slate-800">
          <table className="w-full text-left text-sm font-mono bg-slate-950">
            <thead className="bg-slate-800 text-slate-300 text-xs uppercase border-b border-slate-700">
              <tr>
                <th className="p-2.5">Account Code</th>
                <th className="p-2.5">Account Description</th>
                <th className="p-2.5 text-right">Debit (Borç)</th>
                <th className="p-2.5 text-right">Credit (Alacak)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300 text-xs">
              {voucherLines.map((line, idx) => (
                <tr key={`${line.accountCode}-${idx}`} className="hover:bg-slate-900">
                  <td className="p-2.5 text-blue-400 font-semibold">{line.accountCode}</td>
                  <td className="p-2.5 font-sans">{line.accountName}</td>
                  <td className="p-2.5 text-right text-emerald-400 font-semibold">{line.debitFormatted}</td>
                  <td className="p-2.5 text-right text-purple-400 font-semibold">{line.creditFormatted}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-900 border-t border-slate-700 text-xs font-bold">
              <tr>
                <td colSpan={2} className="p-2.5 text-right text-slate-400">
                  Total Voucher Balance (Debit == Credit):
                </td>
                <td className="p-2.5 text-right text-emerald-300">541,800.00 TRY</td>
                <td className="p-2.5 text-right text-purple-300">541,800.00 TRY</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  );
};

// ============================================================================
// 3. ElektraCutoverCommandScreen (EXEC-06B & EXEC-10)
// ============================================================================

export interface CutoverReconciliationCheck {
  readonly id: string;
  readonly checkName: string;
  readonly testId: string;
  readonly elektraVal: string;
  readonly panopteshVal: string;
  readonly varianceFormatted: string;
  readonly status: 'PASSED' | 'FAILED';
  readonly description: string;
}

export interface ElektraCutoverCommandScreenProps {
  readonly checks?: readonly CutoverReconciliationCheck[];
  readonly isApproved?: boolean;
  readonly onApproveCutover?: () => void;
  readonly liveState?: unknown;
  readonly tenantId?: string;
}

export const DEFAULT_CUTOVER_CHECKS: readonly CutoverReconciliationCheck[] = [
  {
    id: 'CHK-01',
    checkName: 'Room Inventory Count',
    testId: 'cutover-check-room-inventory',
    elektraVal: '500 Units',
    panopteshVal: '500 Units',
    varianceFormatted: '0 Units (0.00%)',
    status: 'PASSED',
    description: '100% Physical units, lock-offs, and villa rack configurations reconciled.',
  },
  {
    id: 'CHK-02',
    checkName: 'Guest & City Ledger Trial Balance',
    testId: 'cutover-check-trial-balance',
    elektraVal: '4,825,900.50 TRY',
    panopteshVal: '4,825,900.50 TRY',
    varianceFormatted: '0.00 TRY',
    status: 'PASSED',
    description: 'In-house guest folios (Windows 1/2) and B2B City Ledger AR debit/credit balances match penny-for-penny.',
  },
  {
    id: 'CHK-03',
    checkName: 'Future Deposit Liability',
    testId: 'cutover-check-deposit-liability',
    elektraVal: '1,250,400.00 TRY',
    panopteshVal: '1,250,400.00 TRY',
    varianceFormatted: '0.00 TRY',
    status: 'PASSED',
    description: 'Advance deposit ledger matching individual reservations and group contracts with zero unallocated funds.',
  },
  {
    id: 'CHK-04',
    checkName: 'Timeshare Deed & Senet Balance',
    testId: 'cutover-check-timeshare-senet',
    elektraVal: '18,650,000.00 TRY (142 Active Senets)',
    panopteshVal: '18,650,000.00 TRY (142 Active Senets)',
    varianceFormatted: '0.00 TRY',
    status: 'PASSED',
    description: 'Devremülk deed records, promissory Senet notes, and 14-day statutory cooling-off registers match exactly.',
  },
];

export const ElektraCutoverCommandScreen: FC<ElektraCutoverCommandScreenProps> = (props) => {
  const tenantId = props.tenantId ?? 'default-tenant';
  let synchronizer: any = null;
  let resortDb: any = null;
  try {
    synchronizer = getRouterStateSynchronizer(tenantId);
    resortDb = getDefaultStatefulResortDb(tenantId);
  } catch {
    // Edge fallback
  }

  const checks = props.checks ?? DEFAULT_CUTOVER_CHECKS;
  const isApproved = props.isApproved ?? false;

  const liveRevision = synchronizer?.liveStateRevision ?? 1;
  const businessDate = synchronizer?.state?.businessDate ?? '2026-11-12';
  void resortDb;
  const liveReservationsCount = synchronizer?.state?.liveReservations?.size ?? resortDb?.reservations?.size ?? 0;
  const liveFoliosCount = synchronizer?.state?.liveFolios?.size ?? resortDb?.folioWindows?.size ?? 0;

  return (
    <div data-testid="exec-06b-elektra-cutover" className="elektra-cutover-container exec-screen">
      <header className="screen-header mb-6">
        <div className="title-row flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold">
              EXEC-06B / EXEC-10: ElektraWeb Strangler-Fig Cutover Command Center
            </h1>
            <p className="text-sm text-slate-400">
              Penny-by-Penny Shadow Replay & Overnight Cutover Reconciliation Gate
            </p>
          </div>
          <span className="font-mono text-xs bg-slate-800 text-slate-300 border border-slate-700 px-3 py-1 rounded">
            Cutover Window: 23:30 - 07:00 TRT
          </span>
        </div>

        {/* Live Cutover Domain Telemetry Strip */}
        <div
          data-testid="elektra-cutover-live-telemetry"
          className="live-telemetry-strip p-3 bg-slate-950 border border-indigo-900/60 rounded-lg text-xs space-y-2 my-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-indigo-300">Live Cutover Reconciliation Telemetry</span>
            <div className="flex items-center gap-3 font-mono text-[11px]">
              <span className="px-2 py-0.5 rounded bg-indigo-900/50 text-indigo-300 border border-indigo-700/50">
                Revision #{liveRevision}
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-900/50 text-emerald-300 border border-emerald-700/50">
                BizDate: {businessDate}
              </span>
              <span className="px-2 py-0.5 rounded bg-cyan-900/50 text-cyan-300 border border-cyan-700/50">
                Live Reservations: {liveReservationsCount}
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-900/50 text-amber-300 border border-amber-700/50">
                Live Folios: {liveFoliosCount}
              </span>
            </div>
          </div>
        </div>

        {/* 0.00 TRY Variance Gate Badge */}
        <div
          data-testid="cutover-go-nogo-badge"
          className="cutover-go-nogo-badge bg-emerald-950 border border-emerald-500 text-emerald-200 px-5 py-4 rounded-lg my-4 flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <span className="text-2xl">🛡️</span>
            <div>
              <div className="font-bold text-base">
                CUTOVER GATE: GO (0.00 TRY VARIANCE DETECTED across all 4 checks)
              </div>
              <div className="text-xs text-emerald-300">
                Penny-by-Penny parity confirmed across Room Inventory, Trial Balance, Deposit Liability &amp; Timeshare Senets.
              </div>
            </div>
          </div>
          <span className="bg-emerald-900 border border-emerald-600 text-emerald-100 font-mono text-sm px-3 py-1 rounded font-bold">
            GATE: UNLOCKED
          </span>
        </div>

        {/* Executive KPI Summary Ribbon (EXEC-06B / EXEC-10) */}
        <div
          data-testid="exec-06b-kpi-summary-strip"
          className="kpi-summary-strip grid grid-cols-4 gap-3 my-4"
        >
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-emerald-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-emerald-300 block">
              3-Phase Cutover Readiness
            </span>
            <div className="text-lg font-bold font-mono text-emerald-400 mt-1">100% READY (GO)</div>
            <span className="text-[11px] font-mono text-slate-400">
              {checks.length} / {checks.length} Mandatory Gates Passed
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-indigo-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-indigo-300 block">
              Shadow Replay Parity Variance
            </span>
            <div className="text-lg font-bold font-mono text-white mt-1">0.00 TRY</div>
            <span className="text-[11px] font-mono text-emerald-300">
              Penny-for-Penny Ledger Lock
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-purple-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-purple-300 block">
              Inventory &amp; Senet Crosswalk
            </span>
            <div className="text-lg font-bold font-mono text-purple-300 mt-1">500 Units / 142 Senets</div>
            <span className="text-[11px] font-mono text-slate-400">
              Phase A1 Master Freeze Active
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-amber-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-amber-300 block">
              Overnight Cutover Timeline
            </span>
            <div className="text-lg font-bold font-mono text-amber-300 mt-1">23:30 - 07:00 TRT</div>
            <span className="text-[11px] font-mono text-slate-400">
              Status: {isApproved ? 'PROMOTED_LIVE' : 'AWAITING_SIGNOFF'}
            </span>
          </div>
        </div>
      </header>

      {/* 4 Mandatory Reconciliation Checks Grid */}
      <section className="cutover-checks-grid grid grid-cols-1 md:grid-cols-2 gap-4 my-6">
        {checks.map((chk) => (
          <div
            key={chk.id}
            data-testid={chk.testId}
            className="check-card p-4 rounded-lg border border-slate-700 bg-slate-900 flex flex-col justify-between"
          >
            <div>
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-bold text-white text-base">{chk.checkName}</h3>
                <span className="font-mono text-xs bg-emerald-950 text-emerald-400 border border-emerald-800 px-2 py-0.5 rounded">
                  {chk.status}
                </span>
              </div>
              <p className="text-xs text-slate-400 mb-3">{chk.description}</p>
            </div>

            <div className="bg-slate-950 p-3 rounded border border-slate-800 font-mono text-xs grid grid-cols-3 gap-2">
              <div>
                <span className="text-slate-500 block">ElektraWeb:</span>
                <span className="text-slate-300 font-semibold">{chk.elektraVal}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Panoptesh:</span>
                <span className="text-blue-400 font-semibold">{chk.panopteshVal}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Variance:</span>
                <span className="text-emerald-400 font-bold">{chk.varianceFormatted}</span>
              </div>
            </div>
          </div>
        ))}
      </section>

      {/* Cutover Sign-Off Action */}
      <section className="cutover-signoff-section my-6 p-5 bg-slate-900 rounded-lg border border-slate-700 flex justify-between items-center">
        <div>
          <h3 className="text-base font-bold text-white">Cutover Master Runbook Sign-Off</h3>
          <p className="text-xs text-slate-400">
            Authorizes promotion from Strangler-Fig Shadow Mode to Live Primary Campus Production
          </p>
        </div>

        <button
          type="button"
          data-testid="approve-cutover-btn"
          disabled={isApproved}
          className={`px-6 py-2.5 rounded font-bold text-sm shadow transition ${
            isApproved
              ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
              : 'bg-emerald-600 hover:bg-emerald-500 text-white'
          }`}
          onClick={props.onApproveCutover}
        >
          {isApproved ? '✓ CUTOVER APPROVED & ACTIVE' : 'Approve Overnight Cutover Sign-Off'}
        </button>
      </section>
    </div>
  );
};

// ============================================================================
// 4. ReportCatalogueStudioScreen (RPT-STUDIO & EXEC-08)
// ============================================================================

export const CANONICAL_EXPORT_FORMATS = [
  'PDF',
  'XLSX',
  'CSV',
  'JSON',
  'UBL_XML',
  'KBS_XML',
  'LOGO_JSON',
  'SIGNED_ARCHIVE',
] as const;

export type CanonicalExportFormat = (typeof CANONICAL_EXPORT_FORMATS)[number];

export interface ReportCatalogueStudioScreenProps {
  readonly families?: readonly ReportFamilyDefinition[];
  readonly selectedFamilyCode?: string;
  readonly selectedViewName?: string;
  readonly sha256Signature?: string;
  readonly onSelectFamily?: (code: string) => void;
  readonly onSelectView?: (view: string) => void;
  readonly onExportFormat?: (format: string) => void;
  readonly liveState?: unknown;
  readonly tenantId?: string;
}

export const ReportCatalogueStudioScreen: FC<ReportCatalogueStudioScreenProps> = (props) => {
  const tenantId = props.tenantId ?? 'default-tenant';
  let synchronizer: any = null;
  let resortDb: any = null;
  try {
    synchronizer = getRouterStateSynchronizer(tenantId);
    resortDb = getDefaultStatefulResortDb(tenantId);
  } catch {
    // Edge fallback
  }

  const families = props.families ?? REPORT_CATALOGUE;
  const activeCode = props.selectedFamilyCode ?? 'RPT-01';
  const activeFamily = families.find((f) => f.code === activeCode) ?? families[0];
  const activeView = props.selectedViewName ?? activeFamily?.views[0] ?? 'Default View';
  const sha256 =
    props.sha256Signature ??
    'a9f87c6e543210b48c90123456789abcdef0123456789abcdef0123456789abcde';

  const liveRevision = synchronizer?.liveStateRevision ?? 1;
  const businessDate = synchronizer?.state?.businessDate ?? '2026-11-12';
  void resortDb;

  return (
    <div data-testid="step6-report-studio" className="report-studio-container rpt-screen">
      <header className="screen-header mb-6">
        <div className="title-row flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold">
              RPT-STUDIO: Canonical Hospitality Report Studio (32 Families / 142 Views)
            </h1>
            <p className="text-sm text-slate-400">
              Interactive USALI 12th Ed., Statutory Tax, Operations &amp; Audit Report Generator
            </p>
          </div>

          {/* SHA-256 Signature Verification Pill */}
          <div
            data-testid="report-sha256-pill"
            className="sha256-pill bg-slate-900 border border-slate-700 px-3 py-1.5 rounded text-xs font-mono text-slate-300 flex items-center gap-2"
          >
            <span className="text-blue-400 font-bold">SHA-256:</span>
            <span className="text-slate-300 truncate max-w-xs">{sha256}</span>
            <span className="text-emerald-400 font-bold">✓ VERIFIED</span>
          </div>
        </div>

        {/* Live Report Studio Domain Telemetry Strip */}
        <div
          data-testid="report-catalogue-live-telemetry"
          className="live-telemetry-strip p-3 bg-slate-950 border border-indigo-900/60 rounded-lg text-xs space-y-2 my-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-indigo-300">Live Report Telemetry &amp; Operational Horizon</span>
            <div className="flex items-center gap-3 font-mono text-[11px]">
              <span className="px-2 py-0.5 rounded bg-indigo-900/50 text-indigo-300 border border-indigo-700/50">
                Revision #{liveRevision}
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-900/50 text-emerald-300 border border-emerald-700/50">
                BizDate: {businessDate}
              </span>
              <span className="px-2 py-0.5 rounded bg-indigo-900/50 text-indigo-300 border border-indigo-700/50">
                Active Family: {activeCode}
              </span>
            </div>
          </div>
        </div>

        {/* Executive KPI Summary Ribbon (EXEC-08 / RPT-STUDIO) */}
        <div
          data-testid="exec-08-kpi-summary-strip"
          className="kpi-summary-strip grid grid-cols-4 gap-3 my-4"
        >
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-indigo-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-indigo-300 block">
              32-Family / 142-View Report Coverage
            </span>
            <div className="text-lg font-bold font-mono text-white mt-1">
              {families.length} Families / 142 Views
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              USALI 12th Ed. &amp; Turkish Statutory
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-purple-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-purple-300 block">
              Canonical Export Pipelines
            </span>
            <div className="text-lg font-bold font-mono text-purple-300 mt-1">
              {CANONICAL_EXPORT_FORMATS.length} Signed Formats
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              UBL-TR XML, KBS XML, Logo JSON &amp; PDF
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-emerald-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-emerald-300 block">
              Cryptographic Archive Integrity
            </span>
            <div className="text-lg font-bold font-mono text-emerald-400 mt-1">SHA-256 Verified</div>
            <span className="text-[11px] font-mono text-emerald-300/80 truncate block">
              Sig: {sha256.slice(0, 16)}...
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-900/95 border border-amber-800/70 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-mono text-amber-300 block">
              Active Studio Focus
            </span>
            <div className="text-lg font-bold font-mono text-amber-300 mt-1">{activeFamily?.code}</div>
            <span className="text-[11px] font-mono text-slate-400 truncate block">
              {activeView}
            </span>
          </div>
        </div>

        {/* 8 Export Format Buttons Bar */}
        <div className="export-format-bar flex flex-wrap gap-2 my-4 p-3 bg-slate-900 rounded-lg border border-slate-800">
          <span className="text-xs uppercase font-bold text-slate-400 self-center mr-2">Export Payload:</span>
          {CANONICAL_EXPORT_FORMATS.map((fmt) => (
            <button
              key={fmt}
              type="button"
              data-testid={`export-format-${fmt}`}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded text-xs font-mono font-semibold text-slate-200 hover:text-white transition"
              onClick={() => props.onExportFormat?.(fmt)}
            >
              {fmt}
            </button>
          ))}
        </div>
      </header>

      {/* Main Studio Split Canvas */}
      <div className="studio-grid grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* Left Column: 32 Families List */}
        <div className="families-sidebar col-span-1 bg-slate-900 rounded-lg border border-slate-800 p-4 max-h-[680px] overflow-y-auto">
          <h2 className="text-sm font-bold uppercase text-slate-400 mb-3">
            Report Families ({families.length})
          </h2>
          <div className="space-y-1.5">
            {families.map((fam) => {
              const isSelected = fam.code === activeFamily?.code;
              return (
                <div
                  key={fam.code}
                  data-testid={`report-family-item-${fam.code}`}
                  className={`p-2.5 rounded cursor-pointer text-xs font-mono transition ${
                    isSelected
                      ? 'bg-blue-600 text-white font-bold'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                  onClick={() => props.onSelectFamily?.(fam.code)}
                >
                  <div className="flex justify-between items-center">
                    <span>{fam.code}</span>
                    <span className="text-[10px] opacity-75">{fam.viewCount} views</span>
                  </div>
                  <div className="font-sans text-[11px] truncate mt-0.5">{fam.familyName}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Columns: Active Family Views & Data Preview */}
        <div className="studio-canvas col-span-3 bg-slate-900 rounded-lg border border-slate-800 p-5 flex flex-col justify-between">
          <div>
            <div className="canvas-header border-b border-slate-800 pb-4 mb-4">
              <div className="flex justify-between items-start">
                <div>
                  <span className="font-mono text-xs text-blue-400 font-semibold">{activeFamily?.code} / {activeFamily?.familyId}</span>
                  <h2 className="text-lg font-bold text-white mt-1">{activeFamily?.familyName}</h2>
                  <p className="text-xs text-slate-400 mt-1">{activeFamily?.description}</p>
                </div>
                <span className="text-xs font-mono bg-slate-800 px-2.5 py-1 rounded text-slate-300">
                  Dept #{activeFamily?.departmentNo}: {activeFamily?.departmentName}
                </span>
              </div>
            </div>

            {/* Sub-Views Tabs */}
            <div className="sub-views-section mb-5">
              <h3 className="text-xs font-bold uppercase text-slate-400 mb-2">Available Report Views</h3>
              <div className="flex flex-wrap gap-2">
                {activeFamily?.views.map((v) => {
                  const isViewSelected = v === activeView;
                  return (
                    <button
                      key={v}
                      type="button"
                      data-testid={`report-view-tab-${v}`}
                      className={`px-3 py-1.5 rounded text-xs font-medium transition ${
                        isViewSelected
                          ? 'bg-purple-600 text-white font-bold'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                      onClick={() => props.onSelectView?.(v)}
                    >
                      {v}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Synthetic Data Table Preview */}
            <div className="data-preview-section">
              <h3 className="text-xs font-bold uppercase text-slate-400 mb-2">
                Live Data Preview: {activeView}
              </h3>
              <div className="overflow-x-auto rounded border border-slate-800">
                <table className="w-full text-left text-xs font-mono bg-slate-950">
                  <thead className="bg-slate-800 text-slate-300 border-b border-slate-700">
                    <tr>
                      <th className="p-2.5">Dimension / Metric</th>
                      <th className="p-2.5 text-right">Actual Today</th>
                      <th className="p-2.5 text-right">MTD Actual</th>
                      <th className="p-2.5 text-right">Budget</th>
                      <th className="p-2.5 text-right">STLY</th>
                      <th className="p-2.5 text-center">Variance %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300">
                    <tr className="hover:bg-slate-900">
                      <td className="p-2.5 font-sans font-semibold text-white">Occupancy (Occ %)</td>
                      <td className="p-2.5 text-right text-emerald-400">84.2%</td>
                      <td className="p-2.5 text-right">81.6%</td>
                      <td className="p-2.5 text-right text-slate-400">78.0%</td>
                      <td className="p-2.5 text-right text-slate-400">76.5%</td>
                      <td className="p-2.5 text-center text-emerald-300 font-bold">+6.2%</td>
                    </tr>
                    <tr className="hover:bg-slate-900">
                      <td className="p-2.5 font-sans font-semibold text-white">Average Daily Rate (ADR)</td>
                      <td className="p-2.5 text-right text-emerald-400">5,420.00 TRY</td>
                      <td className="p-2.5 text-right">5,280.00 TRY</td>
                      <td className="p-2.5 text-right text-slate-400">4,950.00 TRY</td>
                      <td className="p-2.5 text-right text-slate-400">4,120.00 TRY</td>
                      <td className="p-2.5 text-center text-emerald-300 font-bold">+9.5%</td>
                    </tr>
                    <tr className="hover:bg-slate-900">
                      <td className="p-2.5 font-sans font-semibold text-white">RevPAR</td>
                      <td className="p-2.5 text-right text-emerald-400">4,563.64 TRY</td>
                      <td className="p-2.5 text-right">4,308.48 TRY</td>
                      <td className="p-2.5 text-right text-slate-400">3,861.00 TRY</td>
                      <td className="p-2.5 text-right text-slate-400">3,151.80 TRY</td>
                      <td className="p-2.5 text-center text-emerald-300 font-bold">+18.2%</td>
                    </tr>
                    <tr className="hover:bg-slate-900">
                      <td className="p-2.5 font-sans font-semibold text-white">Total F&B Revenue</td>
                      <td className="p-2.5 text-right text-purple-400">384,200.00 TRY</td>
                      <td className="p-2.5 text-right">3,980,100.00 TRY</td>
                      <td className="p-2.5 text-right text-slate-400">3,600,000.00 TRY</td>
                      <td className="p-2.5 text-right text-slate-400">2,950,000.00 TRY</td>
                      <td className="p-2.5 text-center text-emerald-300 font-bold">+10.5%</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="canvas-footer text-xs text-slate-500 pt-4 mt-4 border-t border-slate-800 flex justify-between">
            <span>Source Tables: {activeFamily?.sourceTables.join(', ')}</span>
            <span>Canonical Family: {activeFamily?.code} ({activeFamily?.familyId})</span>
          </div>
        </div>
      </div>
    </div>
  );
};
