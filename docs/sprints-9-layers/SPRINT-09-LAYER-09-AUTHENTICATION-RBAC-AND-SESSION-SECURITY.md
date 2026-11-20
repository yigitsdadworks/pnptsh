# SPRINT 09 — LAYER 09: AUTHENTICATION, 134-ROLE BITMASK RBAC, SESSION SECURITY & 4-APP PLAYWRIGHT CLUSTER VERIFICATION
**Execution Mode**: **SINGLE SEQUENTIAL HYDROGEN (`medium`) SUBAGENT — ZERO CONCURRENCY**  
**Order in Sequence**: **Sprint 9 of 9 (FINAL SPRINT)** (Starts ONLY after `SPRINT-08` passes all gates)  
**Companion Remediation Blueprint**: [`docs/remediation-plans-9-layers/LAYER-09-AUTHENTICATION-RBAC-AND-SESSION-SECURITY.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/remediation-plans-9-layers/LAYER-09-AUTHENTICATION-RBAC-AND-SESSION-SECURITY.md)  
**Target Integrity**: `58%` → `100%` (Bringing Overall 9-Layer System Integrity from `54.8%` to `100.0%`)

---

## 1. Mission Brief for the Single Hydrogen Executor Subagent

You are the sole executor subagent running on `/Users/yigithurulas/Desktop/panoptes-hotel` for **Sprint 09 (Layer 09 — Final Sprint)**. No other subagents are running concurrently.

Your mission is to bring **Layer 09 (Authentication, 134-Role Bitmask RBAC, Signed Session Cookies, Maker-Checker Segregation of Duties, and Full 4-App Playwright Cluster Verification)** from `58%` to `100%` zero-backdoor security and run the complete workspace verification suite across all 9 remediated layers.

### Mandatory Pre-Read Before Making Any Edit
Before editing any file, read:
1. [`docs/remediation-plans-9-layers/LAYER-09-AUTHENTICATION-RBAC-AND-SESSION-SECURITY.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/remediation-plans-9-layers/LAYER-09-AUTHENTICATION-RBAC-AND-SESSION-SECURITY.md) (all 182 lines)
2. Every target file range listed in Tasks `9.1` through `9.5`.

### Strict Architectural Laws for Sprint 09
- **ZERO Multi-PIN Backdoor Loops**: You MUST delete the `for (const wsPin of STANDARD_WORKSTATION_PINS)` fallback loop in `packages/kernel/src/policy/staff-auth-verifier.ts:680–688` so every staff member authenticates strictly against their own salted PBKDF2-SHA256 `pinHashHex`.
- **ZERO VKN Scope Escalation**: `verifyStaffBadgeSwitch` must verify that any caller-requested `input.allowedVknIds` is a strict subset of `verifiedMember.allowedVknIds` (returning `authenticated: false, reason: 'VKN_SCOPE_ESCALATION_FORBIDDEN'` on unauthorized VKNs).
- **ZERO Hardcoded `singleActorLimitTry: 1000000` Overrides**: Both `http-rpc-gateway.ts` and `portal-server.tsx` must set `singleActorLimitTry` from the staff member's `maxApprovalLimitTry` (`parseFloat(directoryMember.maxApprovalLimitTry)`), preserving Gate 10 Maker-Checker thresholds.
- **ZERO Tampered/Unsigned `panoptesh_session` Acceptance**: Reject any `panoptesh_session` cookie that fails `verifySignedSessionToken` (or `this.sessionStore.get`), and propagate `401/403` status codes from `/api/screen-action`.

---

## 2. Exclusive File Ownership List for Sprint 09

You have exclusive read/write ownership of these 7 files:

| # | File Path | Current Lines | Defect ID |
| :--- | :--- | :--- | :--- |
| 1 | [`packages/kernel/src/policy/staff-auth-verifier.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/kernel/src/policy/staff-auth-verifier.ts) | `785` | Task 9.1 |
| 2 | [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts) | `3,025` (`L678–775`) | Task 9.1 |
| 3 | [`packages/kernel/src/policy/action-registry.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/kernel/src/policy/action-registry.ts) | `2,290` (`L255–275`) | Task 9.2 |
| 4 | [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts) | `8,063` (`L1180–1355, 7580–7640, 7984–8005`) | Task 9.3 |
| 5 | [`apps/web-enterprise/src/portal-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx) | `5,840` (`L2610–2645, 3742–3790, 4150–4360`) | Task 9.4 |
| 6 | [`apps/edge-api-server/src/routers/domain-routers.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/routers/domain-routers.ts) | `1,353` (`L1105–1139`) | Task 9.3 |
| 7 | [`tests/e2e_4_app_cluster_playwright.test.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/tests/e2e_4_app_cluster_playwright.test.ts) | `1,000+` (`L125–225`) | Task 9.5 |

---

## 3. Step-by-Step Sequential Execution Tasks

Execute Tasks `9.1` through `9.5` in exact sequential order.

### Task 9.1 — Delete `STANDARD_WORKSTATION_PINS` Backdoor Loop, Register All 6 F12 UI Preset Actors & Enforce VKN Subset Validation in `staff-auth-verifier.ts`
**Target Files**:
- [`packages/kernel/src/policy/staff-auth-verifier.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/kernel/src/policy/staff-auth-verifier.ts) (`Lines 90–100, 183–412, 550–590, 668–737`)
- [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts) (`Lines 678–775`)  
**Blueprint Reference**: `LAYER-09` Section `2.1` (`lines 96–124`)

1. Read `packages/kernel/src/policy/staff-auth-verifier.ts` (`lines 85–110`, `180–415`, `545–595`, and `665–745`).
2. **Delete the `STANDARD_WORKSTATION_PINS` Universal Backdoor Loop (`lines 680–688`)**:
   - In `verifyStaffBadgeSwitch`, replace lines `678–689` with:
     ```ts
     const pinMatched = verifyPinHashConstantTime(
       rawPinCode,
       canonicalMember.pinSalt,
       canonicalMember.pinHashHex,
     );
     ```
     so every canonical staff member is authenticated strictly against their own salted PBKDF2-SHA256 `pinHashHex` (never against any other staff member's PIN!).
   - Before removing the fallback loop, check which PINs existing tests pass for each `actorId` in `tests/` (via `grep -rn "verifyStaffBadgeSwitch\|switch-badge" tests/`). Ensure every `CANONICAL_STAFF_DIRECTORY` entry's `pinHashHex` matches its canonical assigned PIN (and update any test that intentionally passed a mismatched PIN expecting it to succeed, while confirming negative tests expecting `INVALID_BADGE_PIN` pass!).
3. **Register All 6 F12 UI Preset Actors in `CANONICAL_STAFF_DIRECTORY` (`lines 183–412`)**:
   - Add `ACTOR-NA-01` (`badgeUid: 'BADGE-NA-01'`, `roleCode: 'NIGHT_AUDITOR'`, `departmentRoleCode: 'D04_NIGHT_AUDITOR'`), `ACTOR-POS-01` (`badgeUid: 'BADGE-POS-01'`, `roleCode: 'FNB_CASHIER'`, `departmentRoleCode: 'D08_POS_CASHIER'`), `ACTOR-MED-01` (`badgeUid: 'BADGE-MED-01'`, `roleCode: 'MEDICAL_DIRECTOR'`, `departmentRoleCode: 'D12_FTR_CLINIC_DIRECTOR'`), and `ACTOR-TS-01` (`badgeUid: 'BADGE-TS-01'`, `roleCode: 'TIMESHARE_ADMIN'`, `departmentRoleCode: 'D06_TIMESHARE_DIRECTOR'`) to `CANONICAL_STAFF_DIRECTORY`, and add `'MEDICAL_DIRECTOR'` / `'D12_MEDICAL_DIRECTOR'` to the Dept 12 group in `SAME_DEPARTMENT_ROLE_ALIAS_GROUPS` (`line 553`).
4. **Enforce VKN Scope Subset Validation (`lines 706–710`)**:
   - In `verifyStaffBadgeSwitch`, verify that every VKN in `input.allowedVknIds` is present in `verifiedMember.allowedVknIds` (unless `verifiedMember.allowedVknIds.includes('*')` or the member is `GENERAL_MANAGER` / `D01_GENERAL_MANAGER`). If an unauthorized VKN is requested, return `{ authenticated: false, reason: 'VKN_SCOPE_ESCALATION_FORBIDDEN' }`.
5. **Embed `maxApprovalLimitTry` in `SignedSessionTokenPayload` (`lines 722–730`)**:
   - Include `maxApprovalLimitTry: verifiedMember.maxApprovalLimitTry` in `SignedSessionTokenPayload` so downstream servers reconstruct `singleActorLimitTry` accurately.

---

### Task 9.2 — Disambiguate Duplicate `D03_CALL_CENTER` Role Codes in `ROLE_CATALOGUE` (`action-registry.ts`)
**Target File**: [`packages/kernel/src/policy/action-registry.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/kernel/src/policy/action-registry.ts) (`Lines 255–275`)  
**Blueprint Reference**: `LAYER-09` Section `2.2` (`lines 127–133`)

1. Read `packages/kernel/src/policy/action-registry.ts` (`lines 250–285` and `ROLE_CODE_TO_INDEX`).
2. Assign distinct role codes to `roleIndex: 16` and `roleIndex: 17` (or keep `D03_CALL_CENTER` on `16` and `D03_CALL_CENTER_TEAM_LEADER` on `17` while aliasing both `"D03_CALL_CENTER_MANAGER"` and `"D03_CALL_CENTER"` in `ROLE_CODE_TO_INDEX`) so all 134 entries in `ROLE_CATALOGUE` have 100% unique `roleCode` values without breaking any caller looking up `"D03_CALL_CENTER"`.

---

### Task 9.3 — Lock Down Session Cookie Verification, Per-Actor `singleActorLimitTry` & Role Header Anti-Escalation in `http-rpc-gateway.ts`
**Target File**: [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts) (`Lines 1180–1348, 7590–7606, 7984–8000`)  
**Blueprint Reference**: `LAYER-09` Section `2.3` (`lines 136–152`)

1. Read `apps/edge-api-server/src/http-rpc-gateway.ts` (`lines 1180–1355`, `7585–7615`, and `7980–8005`).
2. **Per-Actor `singleActorLimitTry` (`lines 1276, 1340`)**:
   - Replace hardcoded `singleActorLimitTry: 1000000` with `singleActorLimitTry: directoryMember ? parseFloat(directoryMember.maxApprovalLimitTry) : (typeof payload['maxApprovalLimitTry'] === 'string' ? parseFloat(payload['maxApprovalLimitTry']) : 50000)`.
3. **Reject Tampered/Unsigned `panoptesh_session` Cookies (`lines 1242–1300`)**:
   - When `sessionCookieVal` is present:
     - First verify via `verifySignedSessionToken(sessionCookieVal)`.
     - Second check `this.sessionStore.get(sessionCookieVal)`.
     - If `verifiedToken.valid === false` and `!this.sessionStore.has(sessionCookieVal)`:
       - If `sessionCookieVal.includes('.')` (a tampered or expired HMAC token) or `requireAuth` is true, reject immediately with HTTP `401` (`verifiedToken.reason ?? 'INVALID_SESSION_COOKIE'`). Delete the unsigned `JSON.parse(sessionCookieVal)` / base64 JSON fallback!
4. **Role Header Anti-Escalation (`lines 1301–1341`)**:
   - When `x-panoptesh-actor-id` resolves to a `directoryMember` in `CANONICAL_STAFF_DIRECTORY`, verify `isRoleCodeCompatibleWithMember(directoryMember, roleCodeHeader)` and verify `directoryMember.sgkEmploymentStatus === 'ACTIVE_SGK_VERIFIED'`. If incompatible or terminated/suspended, reject with HTTP `403` (`ROLE_ESCALATION_FORBIDDEN` / `SGK_EMPLOYMENT_GATE_BLOCKED`).
5. **Use Authenticated Request Actor in `ai-copilot-query` (`line 7986`)**:
   - When `body.actor` is omitted in `workflows/ai-copilot-query`, resolve the actor from `this.resolveActor(req)` instead of falling back to hardcoded `'staff-concierge-01'`.

---

### Task 9.4 — Lock Down `parseActiveSessionFromCookie`, Propagate `401/403` in `/api/screen-action` & Add Native `/workbench/:screenCode` Routing in `portal-server.tsx`
**Target File**: [`apps/web-enterprise/src/portal-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx) (`Lines 2612–2644, 3742–3790, 4151–4205, 4347–4358`)  
**Blueprint Reference**: `LAYER-09` Section `2.4` (`lines 155–167`)

1. Read `apps/web-enterprise/src/portal-server.tsx` (`lines 2610–2645`, `3740–3795`, `4150–4210`, and `4340–4365`).
2. In `parseActiveSessionFromCookie` (`lines 2612–2644`) and `/api/session/switch-badge` (`lines 4151–4166`):
   - Look up `const dirMember = StaffIamAuthenticator.getStaffDirectoryMember(actorId)`.
   - Set `sgkVerified = dirMember ? dirMember.sgkEmploymentStatus === 'ACTIVE_SGK_VERIFIED' : true`.
   - Set `singleActorLimitTry = dirMember ? parseFloat(dirMember.maxApprovalLimitTry) : 50000`.
3. In `/api/screen-action` (`lines 4347–4358`):
   - When `gwRes.status >= 400`, respond with `res.writeHead(gwRes.status, ...)` and `ok: false` so `401 Unauthorized` and `403 Forbidden` RBAC rejections are properly surfaced to the client and test assertions!
4. At the top of `createPanopteshPortalServer` (`lines 3780–3800`):
   - Add native support for `/workbench/:screenCode` by rewriting `req.url` from `/workbench/<CODE>` (plus any query string) to `/?screen=<CODE>` before screen resolution.

---

### Task 9.5 — Remove Request-Listener Monkey-Patch from `tests/e2e_4_app_cluster_playwright.test.ts` & Run Full 9-Layer System Verification
**Target File**: [`tests/e2e_4_app_cluster_playwright.test.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/tests/e2e_4_app_cluster_playwright.test.ts) (`Lines 125–225`)  
**Blueprint Reference**: `LAYER-09` Section `1` Item `11` (`lines 89–91`) & Section `3` (`lines 170–182`)

1. Read `tests/e2e_4_app_cluster_playwright.test.ts` (`lines 125–225`).
2. Because `portal-server.tsx` now natively supports `/workbench/:screenCode` (Task 9.4) and proxies `/documents/pdf-download` directly to `gateway.handleRequest` (Sprint 04 Task 4.3), remove the `cluster.servers.portal.removeAllListeners('request')` monkey-patch wrapper in `tests/e2e_4_app_cluster_playwright.test.ts:130–225` so Playwright tests test the real unmodified `portal-server.tsx` listener directly!
3. Run the entire workspace test suite and the 4-App Playwright Chromium E2E test suite using the centralized Chromium binary at `$PLAYWRIGHT_BROWSERS_PATH`.

---

## 4. Mandatory Sprint 09 (Final 9-Layer Gate) Verification Commands

Before concluding Sprint 09, run the following commands via `run_command` and verify **100% green output (0 errors, 0 failures across the entire monorepo)**:

```bash
# 1. Verify STANDARD_WORKSTATION_PINS loop is gone from verifyStaffBadgeSwitch
! grep -n "for (const wsPin of STANDARD_WORKSTATION_PINS)" packages/kernel/src/policy/staff-auth-verifier.ts

# 2. Verify hardcoded singleActorLimitTry: 1000000 is gone from gateway & portal
! grep -n "singleActorLimitTry: 1000000" apps/edge-api-server/src/http-rpc-gateway.ts
! grep -n "singleActorLimitTry: 1000000" apps/web-enterprise/src/portal-server.tsx

# 3. Full Monorepo Build & Typecheck
pnpm typecheck

# 4. Run All Unit, Integration, Database Enforcement, Security & Architectural Suites
pnpm vitest run tests/arch/arch.test.ts tests/domain_invariants.test.ts tests/db_enforcement.test.ts tests/security_and_tenancy.test.ts tests/edge_api_and_Zero_trust.test.ts tests/step6_reports_and_statutory_docs.test.ts tests/ui_ux_hospitality_workflows.test.ts

# 5. Run Full 4-App Cluster Chromium Playwright E2E Suite
pnpm vitest run tests/e2e_4_app_cluster_playwright.test.ts
```

### Sprint 09 & Full 9-Layer Completion Checklist (All 7 Must Be Verified)
- [ ] `verifyStaffBadgeSwitch` rejects cross-account PINs (`INVALID_BADGE_PIN`) with zero `STANDARD_WORKSTATION_PINS` fallback loop.
- [ ] All 6 F12 UI badge-switch presets (`ACTOR-GM-PORTAL-01`, `ACTOR-FD-01`, `ACTOR-NA-01`, `ACTOR-POS-01`, `ACTOR-MED-01`, `ACTOR-TS-01`) authenticate in `< 200 ms` with signed `HttpOnly` cookies.
- [ ] `verifyStaffBadgeSwitch` blocks VKN scope escalation (`VKN_SCOPE_ESCALATION_FORBIDDEN`).
- [ ] `singleActorLimitTry` reflects each staff member's directory `maxApprovalLimitTry` (enforcing Maker-Checker Gate 10).
- [ ] Tampered or unsigned `panoptesh_session` cookies are rejected with HTTP `401`, and `/api/screen-action` propagates `401/403` status codes.
- [ ] `portal-server.tsx` natively serves `/workbench/:screenCode` and real multi-page byte-accurate `/documents/pdf-download` PDFs without test listener monkey-patching.
- [ ] `pnpm typecheck`, all unit/integration/DB/security test suites, and `tests/e2e_4_app_cluster_playwright.test.ts` pass 100% green.
