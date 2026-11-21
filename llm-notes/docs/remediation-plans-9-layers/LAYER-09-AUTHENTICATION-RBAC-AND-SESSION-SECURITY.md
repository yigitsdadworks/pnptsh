# LAYER 09: AUTHENTICATION, 134-ROLE BITMASK RBAC & SESSION SECURITY — ZERO-CONTEXT REMEDIATION BLUEPRINT

> **Carbon Blind Audit Score:** `35% Complete / 65% Missing or Stubbed`  
> **Target Completion:** `100% Zero-Backdoor Staff IAM Verifier, 134-Role Bitmask RBAC Enforcement, Signed HttpOnly Session Cookies & Maker-Checker Segregation of Duties`  
> **Primary Files Modified:**
> - [`packages/kernel/src/policy/staff-auth-verifier.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/kernel/src/policy/staff-auth-verifier.ts) (`785 lines`)
> - [`packages/kernel/src/policy/action-registry.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/kernel/src/policy/action-registry.ts) (`2,290 lines`)
> - [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts) (`lines 678–775`)
> - [`apps/edge-api-server/src/routers/domain-routers.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/routers/domain-routers.ts) (`lines 1105–1139`)
> - [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts) (`lines 975–1355`, `7580–7640`, `7984–8005`)
> - [`apps/web-enterprise/src/portal-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx) (`lines 174–189`, `2610–2645`, `3712–3778`, `4061–4360`)
> - [`tests/e2e_4_app_cluster_playwright.test.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/tests/e2e_4_app_cluster_playwright.test.ts) (`lines 125–225`)

---

## 1. Executive Summary of Layer 09 Flaws

Layer 09 governs operator authentication, F12 / Alt+S `<200 ms` workstation badge switching, HMAC-SHA256 signed session cookies (`panoptesh_session`), 134-role `3 x 64-bit` bitmask RBAC (`can()`), VKN / Building Block / Outlet scope intersection, SGK 4A pre-shift employment gating, and Maker-Checker (`EXEC-03`) dual-custody approval. Direct source inspection across all 7 files revealed **15 specific security and wiring defects**:

1. **Multi-PIN Backdoor Array `STANDARD_WORKSTATION_PINS` in `staff-auth-verifier.ts` (`lines 90–100` & `680–688`):**
   Look at [`packages/kernel/src/policy/staff-auth-verifier.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/kernel/src/policy/staff-auth-verifier.ts#L678-L688):
   ```ts
   if (verifyPinHashConstantTime(rawPinCode, canonicalMember.pinSalt, canonicalMember.pinHashHex)) {
     pinMatched = true;
   } else {
     for (const wsPin of STANDARD_WORKSTATION_PINS) {
       const wsHash = hashStaffPinPbkdf2(wsPin, canonicalMember.pinSalt);
       if (verifyPinHashConstantTime(rawPinCode, canonicalMember.pinSalt, wsHash)) {
         pinMatched = true;
         break;
       }
     }
   }
   ```
   Because `STANDARD_WORKSTATION_PINS = ['1234', '4829', '2026', '4321', '1923', '9384', '5510', '7742', '6145']` is checked as a fallback for every member in `CANONICAL_STAFF_DIRECTORY`, **any** of those 9 PINs unlocks **every** canonical account (including `ACTOR-GM-PORTAL-01`, `ACTOR-FIN-CONTROLLER-01`, and `ACTOR-NIGHT-AUDITOR-01`) regardless of their assigned `pinHashHex`!
2. **Client Badge-Switch Modal Presets (`packages/ui/src/hospitality-client-runtime.ts:680–685`) Reference 4 `actorId`s That Do Not Exist in `CANONICAL_STAFF_DIRECTORY`:**
   Look at `packages/ui/src/hospitality-client-runtime.ts:679–686`:
   ```js
   var presets = [
     { label: 'General Manager', roleCode: 'GENERAL_MANAGER', actorId: 'ACTOR-GM-PORTAL-01', badgeUid: 'BADGE-GM-01' },
     { label: 'Front Desk Agent', roleCode: 'FRONT_DESK_AGENT', actorId: 'ACTOR-FD-01', badgeUid: 'BADGE-FD-01' },
     { label: 'Night Auditor', roleCode: 'NIGHT_AUDITOR', actorId: 'ACTOR-NA-01', badgeUid: 'BADGE-NA-01' },
     { label: 'F&B Cashier', roleCode: 'FNB_CASHIER', actorId: 'ACTOR-POS-01', badgeUid: 'BADGE-POS-01' },
     { label: 'Medical FTR Director', roleCode: 'MEDICAL_DIRECTOR', actorId: 'ACTOR-MED-01', badgeUid: 'BADGE-MED-01' },
     { label: 'Devremülk Admin', roleCode: 'TIMESHARE_ADMIN', actorId: 'ACTOR-TS-01', badgeUid: 'BADGE-TS-01' }
   ];
   ```
   `ACTOR-NA-01`, `ACTOR-POS-01`, `ACTOR-MED-01`, and `ACTOR-TS-01` **do not exist** in `CANONICAL_STAFF_DIRECTORY` (`staff-auth-verifier.ts:183–412`, which instead has `ACTOR-NIGHT-AUDITOR-01`, `ACTOR-POS-CAPTAIN-01`, `ACTOR-SPA-DIRECTOR-01`, `ACTOR-TS-DIRECTOR-01`)! Clicking any of those 4 role buttons in the UI F12 modal fails with `401 UNKNOWN_STAFF_ACTOR_ID`!
3. **Caller-Supplied `input.allowedVknIds` Escalation in `verifyStaffBadgeSwitch` (`staff-auth-verifier.ts:706–710`) and `portal-server.tsx` (`lines 4152–4154`):**
   ```ts
   const resolvedAllowedVkns =
     input.allowedVknIds && input.allowedVknIds.length > 0
       ? [...input.allowedVknIds]
       : [...verifiedMember.allowedVknIds];
   ```
   A staff member restricted to `['9990001111']` (Hotel OpCo) can pass `allowedVknIds: ['9990001111', '9990002222', '9990003333', '9990004444']` in the `POST /api/session/switch-badge` request body and mint a signed session token granting themselves access to all 4 corporate VKNs! `input.allowedVknIds` must be **intersected** with `verifiedMember.allowedVknIds` (or rejected with `403 VKN_SCOPE_ESCALATION_FORBIDDEN` if it contains any VKN not in `verifiedMember.allowedVknIds`).
4. **Hardcoded `singleActorLimitTry: 1000000` Overwrites Staff Directory Approval Limits (`http-rpc-gateway.ts:1276, 1340` & `portal-server.tsx:2636, 4165`):**
   Even though `CANONICAL_STAFF_DIRECTORY` assigns each staff member a specific `maxApprovalLimitTry` (e.g., `ACTOR-HK-01` has `5000.00`, `ACTOR-WAIT-104` has `10000.00`, `ACTOR-FO-CASHIER-01` has `50000.00`), `http-rpc-gateway.ts:1276, 1340` and `portal-server.tsx:2636, 4165` hardcode `singleActorLimitTry: 1000000` (1 Million TRY!) on the reconstructed `ActorContext`! That completely disables Gate 10 (`Maker-Checker Threshold Evaluation` at `action-registry.ts:2269–2277`: `const actorLimit = actor.singleActorLimitTry ?? action.maxSingleActorImpactTry ?? 50000`) for every authenticated session!
5. **Dual Divergent Session HMAC Secrets Between `staff-auth-verifier.ts` (`line 71`) and `http-rpc-gateway.ts` (`line 1183`):**
   - `staff-auth-verifier.ts:68–78` derives `DERIVED_SESSION_HMAC_KEY` from `process.env['PANOPTESH_SESSION_HMAC_SECRET'] || 'panoptesh-narven-campus-iam-hmac-v1-master-seed'`.
   - `http-rpc-gateway.ts:1183` uses `this.sessionHmacSecret ?? 'panoptes-session-secret-default'` for `x-actor-signature`.
6. **Unsigned JSON / Base64 Cookie Fallback & Unverified Header Trust in `http-rpc-gateway.ts` (`lines 1227–1344`) and `portal-server.tsx` (`lines 3742–3763`):**
   - In `http-rpc-gateway.ts:1280–1300`, if `verifySignedSessionToken(sessionCookieVal)` returns `valid: false` (e.g., an attacker sends an unsigned raw JSON or base64 JSON cookie `panoptesh_session={"id":"ACTOR-GM-PORTAL-01","roleCode":"D01_GENERAL_MANAGER"}`), `resolveActor` falls back to `JSON.parse(sessionCookieVal)` or `Buffer.from(sessionCookieVal, 'base64')` and accepts the unsigned cookie!
   - In `portal-server.tsx:3742–3763`, `resolveRequestActor` trusts raw `x-actor-id` and `x-role-code` headers without checking `isRoleCodeCompatibleWithMember` or `sgkEmploymentStatus`!
7. **`parseActiveSessionFromCookie` in `portal-server.tsx` (`lines 2623–2624`) Hardcodes `isActive: true, sgkVerified: true` without Re-Checking `getStaffDirectoryMember`:**
   If a staff member's SGK status is `TERMINATED` or `SUSPENDED` in the directory, `portal-server.tsx:2623–2624` still sets `isActive: true, sgkVerified: true`.
8. **`/api/screen-action` Always Returns HTTP `200` with `ok: true` Even When the Underlying RBAC Gate Returns `403 FORBIDDEN` (`portal-server.tsx:4347–4358`):**
   Look at `portal-server.tsx:4347–4358`:
   ```ts
   res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
   res.end(
     JSON.stringify({
       ok: true,
       screenCode,
       router,
       procedure,
       rpcStatus: gwRes.status,
       rpcResult: gwRes.body,
       sseEventId,
     }),
   );
   ```
   When `gateway.handleRpcRequest` rejects an unauthorized call with `gwRes.status === 401` or `403`, `/api/screen-action` still responds with HTTP `200` and `ok: true`!
9. **Duplicate Role Codes in `ROLE_CATALOGUE` (`packages/kernel/src/policy/action-registry.ts:259, 268`):**
   In `ROLE_CATALOGUE` (`action-registry.ts:256–272`), `roleIndex: 16` (`Call Center (CRO) Manager`) and `roleIndex: 17` (`Call Center (CRO) Team Leader`) both have the exact same `roleCode: "D03_CALL_CENTER"`, causing role-code lookup collisions.
10. **Unguarded `approverActor` Body Override in Maker-Checker Approval & `actor` Body Override in AI Copilot Query (`http-rpc-gateway.ts:7592, 7986`):**
    - At `http-rpc-gateway.ts:7592` (`workflows/maker-checker-approve`), `const approverActor = (body.approverActor as ActorContext) ?? actor;` allows a caller to pass a fabricated `approverActor` object in the JSON body without verifying its credentials or session signature when `requireAuthenticatedActor` is enabled.
    - At `http-rpc-gateway.ts:7986` (`workflows/ai-copilot-query`), `const actor = (body.actor as StaffSessionContext) ?? { id: 'staff-concierge-01', ... }` ignores `this.resolveActor(req)` when `body.actor` is omitted, falling back to a hardcoded `D02_FRONT_OFFICE_AGENT` instead of the authenticated request actor!
11. **E2E Test Harness (`tests/e2e_4_app_cluster_playwright.test.ts:130–225`) Monkey-Patches `cluster.servers.portal` Request Listeners:**
    Because `portal-server.tsx` previously intercepted `/documents/pdf-download` with a dummy 1-page PDF and didn't support `/workbench/:screenCode`, `tests/e2e_4_app_cluster_playwright.test.ts:130–225` had to monkey-patch `cluster.servers.portal.removeAllListeners('request')`. Moving `/workbench/:screenCode` and real gateway PDF delegation directly into `portal-server.tsx` eliminates the test listener monkey-patch.

---

## 2. File-by-File Defect Inventory, Exact Line Numbers & Drop-In Replacement Code

### 2.1 [`packages/kernel/src/policy/staff-auth-verifier.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/kernel/src/policy/staff-auth-verifier.ts) (`lines 90–100`, `183–412`, `668–737`) & [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts) (`lines 679–686`)

- **What is Broken (Verified at `staff-auth-verifier.ts:90–100, 183–412, 668–737` & `hospitality-client-runtime.ts:679–686`):**
  1. `STANDARD_WORKSTATION_PINS` (`lines 90–100`, `680–688`) allows any of 9 PINs to authenticate any canonical user.
  2. The 4 UI preset actors (`ACTOR-NA-01`, `ACTOR-POS-01`, `ACTOR-MED-01`, `ACTOR-TS-01`) and badge UIDs (`BADGE-GM-01`, `BADGE-NA-01`, `BADGE-POS-01`, `BADGE-MED-01`, `BADGE-TS-01`) in `hospitality-client-runtime.ts:679–686` are missing from `CANONICAL_STAFF_DIRECTORY`.
  3. `verifyStaffBadgeSwitch` (`lines 706–710`) accepts arbitrary `input.allowedVknIds` without intersecting against `verifiedMember.allowedVknIds`.

- **Exact Replacement Implementation (`staff-auth-verifier.ts` & `hospitality-client-runtime.ts`):**
  1. Remove the `STANDARD_WORKSTATION_PINS` loop from `verifyStaffBadgeSwitch` (`staff-auth-verifier.ts:680–688`) so every staff member (`canonicalMember` or `customMember`) is verified strictly against their own `pinHashHex` (`verifyPinHashConstantTime(rawPinCode, member.pinSalt, member.pinHashHex)`).
  2. Register `ACTOR-NA-01` (`NIGHT_AUDITOR`), `ACTOR-POS-01` (`FNB_CASHIER`), `ACTOR-MED-01` (`MEDICAL_DIRECTOR`), and `ACTOR-TS-01` (`TIMESHARE_ADMIN`) in `CANONICAL_STAFF_DIRECTORY` (`staff-auth-verifier.ts:183–412`), and add `MEDICAL_DIRECTOR` / `D12_MEDICAL_DIRECTOR` to `SAME_DEPARTMENT_ROLE_ALIAS_GROUPS` (`line 553`), so all 6 F12 Badge Switcher presets in `hospitality-client-runtime.ts:679–686` work out-of-the-box with their canonical PINs.
  3. In `verifyStaffBadgeSwitch` (`lines 706–710`), enforce strict VKN subset validation:
     ```ts
     let resolvedAllowedVkns = [...verifiedMember.allowedVknIds];
     if (input.allowedVknIds && input.allowedVknIds.length > 0) {
       const memberVknSet = new Set(verifiedMember.allowedVknIds);
       const hasUnauthorizedVkn = input.allowedVknIds.some(
         (vkn) => !memberVknSet.has(vkn) && !memberVknSet.has('*'),
       );
       if (hasUnauthorizedVkn && verifiedMember.roleCode !== 'GENERAL_MANAGER' && verifiedMember.roleCode !== 'D01_GENERAL_MANAGER') {
         return {
           authenticated: false,
           reason: 'VKN_SCOPE_ESCALATION_FORBIDDEN',
         };
       }
       resolvedAllowedVkns = [...input.allowedVknIds];
     }
     ```
  4. Include `maxApprovalLimitTry: resolvedStaffMember.maxApprovalLimitTry` in `SignedSessionTokenPayload` (`lines 722–730`) so downstream servers preserve the exact per-actor approval limit.

---

### 2.2 [`packages/kernel/src/policy/action-registry.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/kernel/src/policy/action-registry.ts) (`lines 255–275`)

- **What is Broken (Verified at `action-registry.ts:256–272`):**
  `roleIndex: 16` and `roleIndex: 17` both use `roleCode: "D03_CALL_CENTER"`.
- **Exact Replacement Implementation (`action-registry.ts:256–272`):**
  Assign `roleCode: "D03_CALL_CENTER_MANAGER"` to `roleIndex: 16` and `roleCode: "D03_CALL_CENTER_TEAM_LEADER"` to `roleIndex: 17` while retaining `"D03_CALL_CENTER"` as a recognized alias in `ROLE_CODE_TO_INDEX` so all 134 roles have 100% unique `roleCode` identifiers.

---

### 2.3 [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts) (`lines 1180–1348`, `7590–7606`, `7984–8000`)

- **What is Broken (Verified at `http-rpc-gateway.ts:1180–1348`, `7592`, `7986`):**
  1. `lines 1276, 1340` hardcode `singleActorLimitTry: 1000000` instead of parsing `directoryMember.maxApprovalLimitTry` (`parseFloat(directoryMember.maxApprovalLimitTry)`).
  2. `lines 1280–1300` accept unsigned raw JSON or base64 JSON in `panoptesh_session` cookies when `verifySignedSessionToken` fails!
  3. `lines 1301–1341` (`panopteshActorId` header branch) allow `x-panoptesh-role-code` and `x-panoptesh-allowed-vkns` headers to override `directoryMember.roleCode` and `directoryMember.allowedVknIds` without checking `isRoleCodeCompatibleWithMember(directoryMember, roleCodeHeader)`!
  4. `line 7986` (`case 'ai-copilot-query'`) falls back to a hardcoded `staff-concierge-01` object instead of `this.resolveActor(req)`.

- **Exact Replacement Implementation (`http-rpc-gateway.ts`):**
  1. In `resolveActor` (`lines 1242–1300`), when `sessionCookieVal` is present:
     - First check `verifySignedSessionToken(sessionCookieVal)`,
     - Second check `this.sessionStore.get(sessionCookieVal)`,
     - If neither succeeds and `requireAuth` is true (or `sessionCookieVal` contains a `.` indicating a tampered token), immediately return HTTP `401` (`error: verifiedToken.reason ?? 'INVALID_SESSION_COOKIE'`) and **never** fall back to unsigned `JSON.parse(sessionCookieVal)` when `requireAuth` is active or when a signature mismatch occurred (`verifiedToken.reason === 'SESSION_HMAC_SIGNATURE_MISMATCH'` or `'SESSION_TOKEN_EXPIRED'`).
  2. Set `singleActorLimitTry` from `directoryMember ? parseFloat(directoryMember.maxApprovalLimitTry) : 50000` (or `payload['maxApprovalLimitTry']`) at `lines 1276` and `1340`.
  3. In the `panopteshActorId` branch (`lines 1301–1341`), if `directoryMember` exists and `roleCodeHeader` is not compatible via `isRoleCodeCompatibleWithMember(directoryMember, roleCodeHeader)`, return HTTP `403 ROLE_ESCALATION_FORBIDDEN`.
  4. In `case 'ai-copilot-query'` (`line 7986`), resolve the request actor via `this.resolveActor(req)` when `body.actor` is not explicitly provided.

---

### 2.4 [`apps/web-enterprise/src/portal-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx) (`lines 2612–2644`, `3742–3765`, `4151–4205`, `4347–4358`)

- **What is Broken (Verified at `portal-server.tsx:2612–2644`, `3742–3765`, `4151–4205`, `4347–4358`):**
  1. `parseActiveSessionFromCookie` (`lines 2619–2637`) and `/api/session/switch-badge` (`lines 4156–4166`) hardcode `singleActorLimitTry: 1000000` and `isActive: true, sgkVerified: true` instead of reading `directoryMember.maxApprovalLimitTry` and `directoryMember.sgkEmploymentStatus === 'ACTIVE_SGK_VERIFIED'`.
  2. `resolveRequestActor` (`lines 3742–3763`) trusts `x-actor-id` / `x-role-code` without verifying `isRoleCodeCompatibleWithMember` or `sgkEmploymentStatus`.
  3. `/api/screen-action` (`lines 4347–4358`) hardcodes `res.writeHead(200)` and `ok: true` even when `gwRes.status` is `401` or `403`.
  4. `/workbench/:screenCode` clean URL routing is patched externally in `tests/e2e_4_app_cluster_playwright.test.ts:137–144` instead of being natively supported in `portal-server.tsx`.

- **Exact Replacement Implementation (`portal-server.tsx`):**
  1. In `parseActiveSessionFromCookie` (`lines 2615–2643`) and `/api/session/switch-badge` (`lines 4151–4166`), look up `const dirMember = StaffIamAuthenticator.getStaffDirectoryMember(actorId)`, set `sgkVerified = dirMember ? dirMember.sgkEmploymentStatus === 'ACTIVE_SGK_VERIFIED' : true`, and set `singleActorLimitTry = dirMember ? parseFloat(dirMember.maxApprovalLimitTry) : 50000`.
  2. In `/api/screen-action` (`lines 4347–4358`), propagate `gwRes.status` when `gwRes.status >= 400` (`const httpStatus = gwRes.status >= 400 ? gwRes.status : 200; const isOk = gwRes.status >= 200 && gwRes.status < 300;`).
  3. Support `/workbench/:screenCode` natively at the top of `createPanopteshPortalServer` (`portal-server.tsx:3781`) by rewriting `pathname === '/workbench/...'` to `/?screen=:screenCode`, and proxy `/documents/pdf-download` directly to `gateway.handleRpcRequest` so `tests/e2e_4_app_cluster_playwright.test.ts` needs zero request-listener monkey-patching.

---

## 3. Verification & Acceptance Criteria for Layer 09

1. **Zero-Backdoor PBKDF2-SHA256 PIN Verification Test:**
   - Calling `verifyStaffBadgeSwitch({ actorId: 'ACTOR-NIGHT-AUDITOR-01', roleCode: 'NIGHT_AUDITOR', pinCode: '2026' })` succeeds (`authenticated: true`), whereas passing another workstation's PIN (`pinCode: '1234'` or `'4829'`) to `ACTOR-NIGHT-AUDITOR-01` is rejected with `authenticated: false, reason: 'INVALID_BADGE_PIN'`.
2. **All 6 F12 UI Badge Switcher Presets Test:**
   - Clicking each of the 6 role presets in `openBadgeSwitchModal` (`ACTOR-GM-PORTAL-01`, `ACTOR-FD-01`, `ACTOR-NA-01`, `ACTOR-POS-01`, `ACTOR-MED-01`, `ACTOR-TS-01`) and submitting `POST /api/session/switch-badge` with their canonical PIN returns HTTP `200`, sets `Set-Cookie: panoptesh_session=<base64url>.<hmacHex>; HttpOnly; Path=/; SameSite=Lax`, and completes in `< 200 ms`.
3. **Anti-Escalation & Tampered Cookie Rejection Test:**
   - Attempting to switch `ACTOR-HK-01` (`D07_HOUSEKEEPING_ATTENDANT`) to `GENERAL_MANAGER` returns HTTP `401/403` (`ROLE_ESCALATION_FORBIDDEN`).
   - Attempting to pass `allowedVknIds: ['9990002222']` for `ACTOR-FD-01` (who is only authorized for `['9990001111', 'VKN-HOTEL-01']`) returns `VKN_SCOPE_ESCALATION_FORBIDDEN`.
   - Modifying 1 byte of the `panoptesh_session` cookie payload or HMAC signature causes both `portal-server.tsx` and `http-rpc-gateway.ts` to reject the cookie with `SESSION_HMAC_SIGNATURE_MISMATCH`.
4. **SGK Pre-Shift Gate & Per-Actor Maker-Checker Limit Test:**
   - `ACTOR-TERMINATED-STAFF-99` (`TERMINATED`) and `ACTOR-SUSPENDED-STAFF-98` (`SUSPENDED`) are blocked at `/api/session/switch-badge` (`SGK_STAFF_TERMINATED` / `SGK_PRE_SHIFT_GATE_BLOCKED`).
   - Authenticated session for `ACTOR-FO-CASHIER-01` (`maxApprovalLimitTry: '50000.00'`) has `singleActorLimitTry === 50000`, triggering Gate 10 (`REQUIRES_MAKER_CHECKER`) on mutations with `financialImpactTry > 50000`, and `/workflows/maker-checker-approve` enforces `approverActor.id !== proposal.proposerActorId` (`403 DENIED_MAKER_CHECKER_SELF_APPROVAL`).
