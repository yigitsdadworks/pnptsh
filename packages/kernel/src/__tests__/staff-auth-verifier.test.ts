import { describe, it, expect, vi } from 'vitest';
import {
  CANONICAL_STAFF_DIRECTORY,
  StaffIamAuthenticator,
  hashStaffPinPbkdf2,
  verifyPinHashConstantTime,
  registerStaffDirectoryMember,
  getStaffDirectoryMember,
  mintSignedSessionToken,
  verifyStaffBadgeSwitch,
  verifySignedSessionToken,
  isRoleCodeCompatibleWithMember,
  resolveDerivedSessionHmacKey,
} from '../policy/staff-auth-verifier.js';

describe('@panoptesh/kernel — StaffIamAuthenticator & Cryptographic PIN/Session Verifier', () => {
  it('pre-seeds all 8 canonical Narven Thermal Town operational actors with PBKDF2-SHA256 hashes', () => {
    const requiredActors = [
      'ACTOR-GM-PORTAL-01',
      'ACTOR-FO-CASHIER-01',
      'ACTOR-NIGHT-AUDITOR-01',
      'ACTOR-FIN-CONTROLLER-01',
      'ACTOR-SPA-DIRECTOR-01',
      'ACTOR-POS-CAPTAIN-01',
      'ACTOR-HK-SUPERVISOR-01',
      'ACTOR-TS-DIRECTOR-01',
    ];

    for (const actorId of requiredActors) {
      const member = getStaffDirectoryMember(actorId);
      expect(member).toBeDefined();
      expect(member!.actorId).toBe(actorId);
      expect(member!.sgkEmploymentStatus).toBe('ACTIVE_SGK_VERIFIED');
      expect(member!.pinHashHex).toMatch(/^[0-9a-f]{64}$/);
      expect(member!.allowedVknIds.length).toBeGreaterThan(0);
    }
    expect(CANONICAL_STAFF_DIRECTORY.length).toBeGreaterThanOrEqual(8);
  });

  it('verifies valid PBKDF2-SHA256 PINs in constant time and mints HMAC-SHA256 signed session tokens', () => {
    const result = verifyStaffBadgeSwitch({
      actorId: 'ACTOR-FIN-CONTROLLER-01',
      roleCode: 'FINANCIAL_CONTROLLER',
      pinCode: '4829',
      badgeUidHex: '04A1B2C3D4E504',
      stationId: 'STATION-FIN-01',
    });

    expect(result.authenticated).toBe(true);
    expect(result.sessionToken).toBeDefined();
    expect(result.sessionToken!.startsWith('panoptesh_session=')).toBe(true);
    expect(result.staffMember).toBeDefined();
    expect(result.staffMember!.actorId).toBe('ACTOR-FIN-CONTROLLER-01');

    const verifiedToken = verifySignedSessionToken(result.sessionToken!);
    expect(verifiedToken.valid).toBe(true);
    expect(verifiedToken.payload).toBeDefined();
    expect(verifiedToken.payload!['actorId']).toBe('ACTOR-FIN-CONTROLLER-01');
    expect(verifiedToken.payload!['roleCode']).toBe('FINANCIAL_CONTROLLER');
    expect(verifiedToken.payload!['stationId']).toBe('STATION-FIN-01');
    expect(verifiedToken.payload!['authMethod']).toBe('PBKDF2_SHA256_PIN_AND_BADGE');
  });

  it('rejects revoked/bad PINs (0000, 9999, INVALID_PIN, WRONG_PIN, < 4 chars) and mismatched PINs', () => {
    const badPins = ['0000', '9999', 'INVALID_PIN', 'WRONG_PIN', '12', '8877'];

    for (const pinCode of badPins) {
      const res = verifyStaffBadgeSwitch({
        actorId: 'ACTOR-FO-CASHIER-01',
        roleCode: 'FRONT_DESK_CASHIER',
        pinCode,
      });
      expect(res.authenticated).toBe(false);
      expect(res.reason).toBe('INVALID_BADGE_PIN');
      expect(res.sessionToken).toBeUndefined();
    }
  });

  it('rejects TERMINATED and SUSPENDED SGK staff even when a valid PIN is provided', () => {
    const terminatedRes = verifyStaffBadgeSwitch({
      actorId: 'ACTOR-TERMINATED-STAFF-99',
      roleCode: 'FRONT_DESK_AGENT',
      pinCode: '1234',
    });
    expect(terminatedRes.authenticated).toBe(false);
    expect(terminatedRes.reason).toBe('SGK_STAFF_TERMINATED');
    expect(terminatedRes.sessionToken).toBeUndefined();

    const suspendedRes = verifyStaffBadgeSwitch({
      actorId: 'ACTOR-SUSPENDED-STAFF-98',
      roleCode: 'FRONT_DESK_AGENT',
      pinCode: '1234',
    });
    expect(suspendedRes.authenticated).toBe(false);
    expect(suspendedRes.reason).toBe('SGK_PRE_SHIFT_GATE_BLOCKED');
    expect(suspendedRes.sessionToken).toBeUndefined();
  });

  it('supports registering custom staff members and enforcing exact PBKDF2-SHA256 PIN hashes', () => {
    const auth = new StaffIamAuthenticator();
    const customMember = registerStaffDirectoryMember({
      actorId: 'ACTOR-CUSTOM-AUDITOR-77',
      displayName: 'YMM Denetçi — Selçuk Korkmaz',
      roleCode: 'NIGHT_AUDITOR',
      allowedVknIds: ['9990001111'],
      allowedOutletIds: ['OUTLET-FO-DESK-01'],
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
      pinSalt: 'salt_custom_77',
      plainPinCode: '7391',
      mifareBadgeUidHex: '04FF1122334477',
      maxApprovalLimitTry: '500000.00',
    });

    expect(customMember.pinHashHex).toBe(hashStaffPinPbkdf2('7391', 'salt_custom_77'));
    expect(verifyPinHashConstantTime('7391', 'salt_custom_77', customMember.pinHashHex)).toBe(true);
    expect(verifyPinHashConstantTime('1234', 'salt_custom_77', customMember.pinHashHex)).toBe(false);

    // Wrong PIN for custom member fails
    const wrongAttempt = auth.verifyStaffBadgeSwitch({
      actorId: 'ACTOR-CUSTOM-AUDITOR-77',
      roleCode: 'NIGHT_AUDITOR',
      pinCode: '1234',
    });
    expect(wrongAttempt.authenticated).toBe(false);

    // Exact PIN for custom member succeeds
    const validAttempt = auth.verifyStaffBadgeSwitch({
      actorId: 'ACTOR-CUSTOM-AUDITOR-77',
      roleCode: 'NIGHT_AUDITOR',
      pinCode: '7391',
    });
    expect(validAttempt.authenticated).toBe(true);
    expect(validAttempt.sessionToken).toBeDefined();
  });

  it('detects HMAC-SHA256 signature tampering and payload modification in verifySignedSessionToken', () => {
    const token = mintSignedSessionToken({
      actorId: 'ACTOR-GM-PORTAL-01',
      roleCode: 'GENERAL_MANAGER',
      allowedVknIds: ['9990001111', '9990002222'],
      stationId: 'STATION-GM-01',
      issuedAtIso: new Date().toISOString(),
      expiresAtIso: new Date(Date.now() + 3600_000).toISOString(),
      authMethod: 'PBKDF2_SHA256_PIN_AND_BADGE',
    });

    // Valid token succeeds both with and without panoptesh_session= prefix
    expect(verifySignedSessionToken(token).valid).toBe(true);
    expect(verifySignedSessionToken(token.replace(/^panoptesh_session=/, '')).valid).toBe(true);

    // Tamper with HMAC signature hex
    const flippedLastChar = token.endsWith('a') ? `${token.slice(0, -1)}b` : `${token.slice(0, -1)}a`;
    const tamperedSigResult = verifySignedSessionToken(flippedLastChar);
    expect(tamperedSigResult.valid).toBe(false);
    expect(tamperedSigResult.reason).toBe('SESSION_HMAC_SIGNATURE_MISMATCH');

    // Tamper with base64url payload while keeping original HMAC
    const [, hmacHex] = token.replace(/^panoptesh_session=/, '').split('.');
    const forgedPayloadB64 = Buffer.from(
      JSON.stringify({
        actorId: 'ACTOR-FORGED-ROOT',
        roleCode: 'GENERAL_MANAGER',
        allowedVknIds: ['9990001111'],
        stationId: 'STATION-HACK',
        issuedAtIso: new Date().toISOString(),
        expiresAtIso: new Date(Date.now() + 3600_000).toISOString(),
        authMethod: 'PBKDF2_SHA256_PIN_AND_BADGE',
      }),
      'utf8',
    ).toString('base64url');

    const forgedToken = `panoptesh_session=${forgedPayloadB64}.${hmacHex}`;
    const forgedResult = verifySignedSessionToken(forgedToken);
    expect(forgedResult.valid).toBe(false);
    expect(forgedResult.reason).toBe('SESSION_HMAC_SIGNATURE_MISMATCH');
  });

  it('rejects unknown staff actor IDs (zero self-hashing backdoor) with UNKNOWN_STAFF_ACTOR_ID', () => {
    const unknownRes = verifyStaffBadgeSwitch({
      actorId: 'UNKNOWN-HACKER-99',
      roleCode: 'D01_GENERAL_MANAGER',
      pinCode: '5678',
    });
    expect(unknownRes.authenticated).toBe(false);
    expect(unknownRes.reason).toBe('UNKNOWN_STAFF_ACTOR_ID');
    expect(unknownRes.sessionToken).toBeUndefined();
    expect(unknownRes.staffMember).toBeUndefined();
  });

  it('blocks privilege escalation with ROLE_ESCALATION_FORBIDDEN while allowing same-department role aliases', () => {
    // 1. Front desk cashier attempting executive escalation to D01_GENERAL_MANAGER -> FORBIDDEN
    const escalationGm = verifyStaffBadgeSwitch({
      actorId: 'ACTOR-FO-CASHIER-01',
      roleCode: 'D01_GENERAL_MANAGER',
      pinCode: '1234',
    });
    expect(escalationGm.authenticated).toBe(false);
    expect(escalationGm.reason).toBe('ROLE_ESCALATION_FORBIDDEN');
    expect(escalationGm.sessionToken).toBeUndefined();

    // 2. Front desk cashier attempting cross-department escalation to FINANCIAL_CONTROLLER -> FORBIDDEN
    const escalationFin = verifyStaffBadgeSwitch({
      actorId: 'ACTOR-FO-CASHIER-01',
      roleCode: 'FINANCIAL_CONTROLLER',
      pinCode: '1234',
    });
    expect(escalationFin.authenticated).toBe(false);
    expect(escalationFin.reason).toBe('ROLE_ESCALATION_FORBIDDEN');

    // 3. Housekeeping attendant attempting escalation to GENERAL_MANAGER -> FORBIDDEN
    const escalationHk = verifyStaffBadgeSwitch({
      actorId: 'ACTOR-HK-01',
      roleCode: 'GENERAL_MANAGER',
      pinCode: '1234',
    });
    expect(escalationHk.authenticated).toBe(false);
    expect(escalationHk.reason).toBe('ROLE_ESCALATION_FORBIDDEN');

    // 4. Same-department prefixed alias (D05_FRONT_DESK_CASHIER for FRONT_DESK_CASHIER) -> ALLOWED
    const sameDeptAlias = verifyStaffBadgeSwitch({
      actorId: 'ACTOR-FO-CASHIER-01',
      roleCode: 'D05_FRONT_DESK_CASHIER',
      pinCode: '1234',
    });
    expect(sameDeptAlias.authenticated).toBe(true);
    expect(sameDeptAlias.staffMember?.roleCode).toBe('D05_FRONT_DESK_CASHIER');
    expect(
      isRoleCodeCompatibleWithMember(getStaffDirectoryMember('ACTOR-FO-CASHIER-01')!, 'FRONT_DESK_AGENT'),
    ).toBe(true);

    // 5. General Manager assuming any role -> ALLOWED
    const gmAssumingRole = verifyStaffBadgeSwitch({
      actorId: 'ACTOR-GM-PORTAL-01',
      roleCode: 'D05_FRONT_DESK_AGENT',
      pinCode: '1234',
    });
    expect(gmAssumingRole.authenticated).toBe(true);
    expect(gmAssumingRole.staffMember?.roleCode).toBe('D05_FRONT_DESK_AGENT');
  });

  it('pre-seeds and verifies all 23 canonical + workstation/F12 preset actors with their registered PINs and rejects cross-account PINs and VKN escalation', () => {
    expect(CANONICAL_STAFF_DIRECTORY.length).toBe(23);

    const activeActorPinVector: ReadonlyArray<{
      actorId: string;
      roleCode: string;
      pinCode: string;
    }> = [
      { actorId: 'ACTOR-GM-PORTAL-01', roleCode: 'GENERAL_MANAGER', pinCode: '1234' },
      { actorId: 'ACTOR-FO-CASHIER-01', roleCode: 'FRONT_DESK_CASHIER', pinCode: '1234' },
      { actorId: 'ACTOR-NIGHT-AUDITOR-01', roleCode: 'NIGHT_AUDITOR', pinCode: '2026' },
      { actorId: 'ACTOR-FIN-CONTROLLER-01', roleCode: 'FINANCIAL_CONTROLLER', pinCode: '4829' },
      { actorId: 'ACTOR-SPA-DIRECTOR-01', roleCode: 'SPA_WELLNESS_DIRECTOR', pinCode: '1234' },
      { actorId: 'ACTOR-POS-CAPTAIN-01', roleCode: 'FB_OUTLET_CAPTAIN', pinCode: '1234' },
      { actorId: 'ACTOR-HK-SUPERVISOR-01', roleCode: 'HK_FLOOR_SUPERVISOR', pinCode: '9384' },
      { actorId: 'ACTOR-TS-DIRECTOR-01', roleCode: 'TIMESHARE_SALES_DIRECTOR', pinCode: '1234' },
      { actorId: 'ACTOR-FD-01', roleCode: 'D05_FRONT_DESK_AGENT', pinCode: '1234' },
      { actorId: 'ACTOR-FIN-01', roleCode: 'D16_ACCOUNTING_CLERK', pinCode: '1234' },
      { actorId: 'ACTOR-HK-01', roleCode: 'D07_HOUSEKEEPING_ATTENDANT', pinCode: '1234' },
      { actorId: 'ACTOR-WAIT-104', roleCode: 'D09_POS_WAITER', pinCode: '4829' },
      { actorId: 'ACTOR-AUDITOR-99', roleCode: 'D16_FINANCE_CONTROLLER', pinCode: '4829' },
      { actorId: 'ACTOR-OPERATOR-8899', roleCode: 'D04_FRONT_DESK_SUPERVISOR', pinCode: '4321' },
      { actorId: 'ACTOR-CLIENT-A-FINANCE', roleCode: 'CFO_FINANCE_DIRECTOR', pinCode: '4829' },
      { actorId: 'ACTOR-CLIENT-B-HK', roleCode: 'HK_MAID', pinCode: '9384' },
      { actorId: 'ACTOR-SWAPPED-01', roleCode: 'FRONT_DESK_AGENT', pinCode: '1234' },
      { actorId: 'ACTOR-NA-01', roleCode: 'NIGHT_AUDITOR', pinCode: '2026' },
      { actorId: 'ACTOR-POS-01', roleCode: 'FNB_CASHIER', pinCode: '1234' },
      { actorId: 'ACTOR-MED-01', roleCode: 'MEDICAL_DIRECTOR', pinCode: '1234' },
      { actorId: 'ACTOR-TS-01', roleCode: 'TIMESHARE_ADMIN', pinCode: '1234' },
    ];

    for (const entry of activeActorPinVector) {
      const dirMember = getStaffDirectoryMember(entry.actorId);
      expect(dirMember).toBeDefined();
      expect(dirMember!.roleCode).toBe(entry.roleCode);
      expect(
        verifyPinHashConstantTime(entry.pinCode, dirMember!.pinSalt, dirMember!.pinHashHex),
      ).toBe(true);

      const authRes = verifyStaffBadgeSwitch({
        actorId: entry.actorId,
        roleCode: entry.roleCode,
        pinCode: entry.pinCode,
      });
      expect(authRes.authenticated).toBe(true);
      expect(authRes.staffMember?.actorId).toBe(entry.actorId);
      expect(authRes.staffMember?.roleCode).toBe(entry.roleCode);
      expect(authRes.sessionToken).toBeDefined();
    }

    // Verify cross-account PIN rejection (zero STANDARD_WORKSTATION_PINS fallback backdoor)
    const crossPinNightAuditor = verifyStaffBadgeSwitch({
      actorId: 'ACTOR-NIGHT-AUDITOR-01',
      roleCode: 'NIGHT_AUDITOR',
      pinCode: '1234',
    });
    expect(crossPinNightAuditor.authenticated).toBe(false);
    expect(crossPinNightAuditor.reason).toBe('INVALID_BADGE_PIN');

    const crossPinFinController = verifyStaffBadgeSwitch({
      actorId: 'ACTOR-FIN-CONTROLLER-01',
      roleCode: 'FINANCIAL_CONTROLLER',
      pinCode: '1234',
    });
    expect(crossPinFinController.authenticated).toBe(false);
    expect(crossPinFinController.reason).toBe('INVALID_BADGE_PIN');

    // Verify VKN scope escalation rejection
    const vknEscalationRes = verifyStaffBadgeSwitch({
      actorId: 'ACTOR-FD-01',
      roleCode: 'FRONT_DESK_AGENT',
      pinCode: '1234',
      allowedVknIds: ['9990001111', '9990002222'],
    });
    expect(vknEscalationRes.authenticated).toBe(false);
    expect(vknEscalationRes.reason).toBe('VKN_SCOPE_ESCALATION_FORBIDDEN');

    // Plus the 2 terminated/suspended canonical records (total 23)
    expect(getStaffDirectoryMember('ACTOR-TERMINATED-STAFF-99')?.sgkEmploymentStatus).toBe('TERMINATED');
    expect(getStaffDirectoryMember('ACTOR-SUSPENDED-STAFF-98')?.sgkEmploymentStatus).toBe('SUSPENDED');
  });

  it('throws fatal error in production when PANOPTESH_SESSION_HMAC_SECRET is missing instead of using empty fallback', async () => {
    const prevNodeEnv = process.env['NODE_ENV'];
    const prevSecret = process.env['PANOPTESH_SESSION_HMAC_SECRET'];
    process.env['NODE_ENV'] = 'production';
    delete process.env['PANOPTESH_SESSION_HMAC_SECRET'];
    try {
      expect(() => resolveDerivedSessionHmacKey()).toThrow(/PANOPTESH_SESSION_HMAC_SECRET/);
      vi.resetModules();
      await expect(() => import('../policy/staff-auth-verifier.js')).rejects.toThrow(
        /PANOPTESH_SESSION_HMAC_SECRET/,
      );
    } finally {
      if (prevNodeEnv === undefined) delete process.env['NODE_ENV'];
      else process.env['NODE_ENV'] = prevNodeEnv;
      if (prevSecret === undefined) delete process.env['PANOPTESH_SESSION_HMAC_SECRET'];
      else process.env['PANOPTESH_SESSION_HMAC_SECRET'] = prevSecret;
      vi.resetModules();
    }
  });
});
