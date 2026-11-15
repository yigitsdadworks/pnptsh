/**
 * @panoptesh/edge-api-server
 *
 * Wave 5 Part A: Canonical Edge API Server:
 * - 31 Canonical Domain Routers with Deterministic RPC Dispatcher, Idempotency Deduplication,
 *   Kernel ABAC can() Evaluation & RFC 6962 16-Partitioned Audit Trail Chaining.
 * - 20 Step 7 Hospitality AI Models (M01..M20) with Cutover Quiesce Gate, Historical Backfill
 *   Isolation (isReconstructed === true), M05 Çark Protection, M09 Law 6563 İYS Gate & M20
 *   On-Premise bge-m3 Embedding Privacy Lock.
 * - 18 Synchronized Omniscient God View Widgets (W01..W18) on EXEC-01B, ClickHouse 24.8 LTS
 *   Zero-PII 1-Minute Flight Data Recorder (ReplacingMergeTree LSN Deduplication), WAN Partition
 *   Badge Detection (> 6,000ms), and Universal 1-Click Action Drawer (@mention, Work Order, DÖF / CAPA).
 *
 * Wave 5 Part B: Edge HTTP/JSON-RPC Gateway & Real-Time Event Stream Hub:
 * - EdgeHttpRpcGateway with /healthz readiness telemetry, /trpc/:router.:procedure RPC dispatcher,
 *   RBAC/ABAC policy engine, and Maker-Checker 202_PROPOSAL_STAGED dual approval interception.
 * - 5 Integrated domain workflows: express-checkin, folio-waterfall-post, pos-wristband-charge,
 *   panoptesh-frontier-export, and ai-copilot-query.
 * - EdgeSseEventStreamHub managing real-time canonical SSE topic streaming and Last-Event-ID reconnection replay.
 */

export * from './routers/domain-routers.js';
export * from './routers/domain-router-handlers.js';
export * from './solvers/hospitality-models-m01-to-m20.js';
export * from './godview/godview-flight-recorder.js';
export * from './http-rpc-gateway.js';
export * from './persistence/persistent-router-bridge.js';
export * from './state/stateful-resort-database.js';
export * from './state/router-state-synchronizer.js';
export * from './offline/offline-downtime-pack.js';
export * from './offline/wan-partition-sync-controller.js';
export * from './hardware-and-cutover-cluster-controller.js';
import { getDefaultStatefulResortDb } from './state/stateful-resort-database.js';
import { registerStatefulResortDbResolver } from './state/router-state-synchronizer.js';
registerStatefulResortDbResolver((tenantId: string) => getDefaultStatefulResortDb(tenantId));
