import { describe, it, expect } from 'vitest';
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
});
