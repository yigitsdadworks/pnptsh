import { describe, it, expect, beforeEach } from 'vitest';
import {
  StaffIamAuthenticator,
  hashStaffPinPbkdf2,
  hashStaffPinScrypt,
  verifyPinHashConstantTime,
  verifyPinHashConstantTimeAsync,
  registerStaffDirectoryMember,
  getStaffDirectoryMember,
  listRegisteredStaffDirectoryMembers,
  loadStaffDirectoryFromPostgres,
  mintSignedSessionToken,
  verifyStaffBadgeSwitch,
  verifySignedSessionToken,
  isRoleCodeCompatibleWithMember,
  resolveDerivedSessionHmacKey,
  signActorSessionContext,
  verifyActorSessionSignature,
} from '../policy/staff-auth-verifier.js';
import {
  TEST_CANONICAL_STAFF_DIRECTORY,
  TEST_STAFF_PINS,
  ensureTestAuthEnvironment,
  seedTestStaffDirectory,
} from '../testing/test-auth-helpers.js';

describe('@panoptesh/kernel — StaffIamAuthenticator & Cryptographic PIN/Session Verifier', () => {
  beforeEach(() => {
    ensureTestAuthEnvironment();
    seedTestStaffDirectory(true);
  });

  it('seeds all operational actors in test directory with PBKDF2-SHA256 hashes (no static PINs compiled in production auth)', () => {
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
      expect(member!.pinHashHex).toMatch(/^scrypt\$16384\$8\$1\$[0-9a-f]{64}$/);
      expect(member!.allowedVknIds.length).toBeGreaterThan(0);
    }
    expect(TEST_CANONICAL_STAFF_DIRECTORY.length).toBe(23);
    expect(listRegisteredStaffDirectoryMembers().length).toBe(23);
  });

  it('verifies valid PBKDF2-SHA256 PINs + matching badgeUidHex in constant time and mints HMAC-SHA256 signed session tokens', () => {
    const result = verifyStaffBadgeSwitch({
      actorId: 'ACTOR-FIN-CONTROLLER-01',
      roleCode: 'FINANCIAL_CONTROLLER',
      pinCode: TEST_STAFF_PINS['ACTOR-FIN-CONTROLLER-01']!,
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

  it('rejects mismatched physical badgeUidHex with BADGE_UID_MISMATCH (no caller overwrite)', () => {
    const mismatchRes = verifyStaffBadgeSwitch({
      actorId: 'ACTOR-FIN-CONTROLLER-01',
      roleCode: 'FINANCIAL_CONTROLLER',
      pinCode: TEST_STAFF_PINS['ACTOR-FIN-CONTROLLER-01']!,
      badgeUidHex: 'DEAD-FORGED-BADGE-99',
      stationId: 'STATION-FIN-01',
    });

    expect(mismatchRes.authenticated).toBe(false);
    expect(mismatchRes.reason).toBe('BADGE_UID_MISMATCH');
    expect(mismatchRes.sessionToken).toBeUndefined();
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
      pinCode: TEST_STAFF_PINS['ACTOR-TERMINATED-STAFF-99']!,
    });
    expect(terminatedRes.authenticated).toBe(false);
    expect(terminatedRes.reason).toBe('SGK_STAFF_TERMINATED');
    expect(terminatedRes.sessionToken).toBeUndefined();

    const suspendedRes = verifyStaffBadgeSwitch({
      actorId: 'ACTOR-SUSPENDED-STAFF-98',
      roleCode: 'FRONT_DESK_AGENT',
      pinCode: TEST_STAFF_PINS['ACTOR-SUSPENDED-STAFF-98']!,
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

    expect(customMember.pinHashHex).toBe(hashStaffPinScrypt('7391', 'salt_custom_77'));
    expect(verifyPinHashConstantTime('7391', 'salt_custom_77', customMember.pinHashHex)).toBe(true);
    expect(verifyPinHashConstantTime('9182', 'salt_custom_77', customMember.pinHashHex)).toBe(false);

    const wrongAttempt = auth.verifyStaffBadgeSwitch({
      actorId: 'ACTOR-CUSTOM-AUDITOR-77',
      roleCode: 'NIGHT_AUDITOR',
      pinCode: '9182',
    });
    expect(wrongAttempt.authenticated).toBe(false);

    const validAttempt = auth.verifyStaffBadgeSwitch({
      actorId: 'ACTOR-CUSTOM-AUDITOR-77',
      roleCode: 'NIGHT_AUDITOR',
      pinCode: '7391',
    });
    expect(validAttempt.authenticated).toBe(true);
    expect(validAttempt.sessionToken).toBeDefined();
  });

  it('hashes and verifies staff PINs using memory-hard scrypt within the <200ms badge-switch SLA', () => {
    const salt = 'scrypt_salt_operator_99';
    const scryptHash = hashStaffPinScrypt('482917', salt);
    expect(scryptHash).toMatch(/^scrypt\$16384\$8\$1\$[0-9a-f]{64}$/);

    const t0 = performance.now();
    const ok = verifyPinHashConstantTime('482917', salt, scryptHash);
    const elapsedMs = performance.now() - t0;
    expect(ok).toBe(true);
    expect(elapsedMs).toBeLessThan(200);

    expect(verifyPinHashConstantTime('000000', salt, scryptHash)).toBe(false);
    expect(verifyPinHashConstantTime('482917', 'wrong_salt', scryptHash)).toBe(false);
    expect(verifyPinHashConstantTime('482917', salt, scryptHash.replace('16384', '1024'))).toBe(false);
  });

  it('verifyPinHashConstantTimeAsync verifies both scrypt and PBKDF2 digests off the event loop', async () => {
    const salt = 'async_scrypt_salt_01';
    const scryptHash = hashStaffPinScrypt('918273', salt);
    expect(await verifyPinHashConstantTimeAsync('918273', salt, scryptHash)).toBe(true);
    expect(await verifyPinHashConstantTimeAsync('000000', salt, scryptHash)).toBe(false);

    const pbkdf2Hash = hashStaffPinPbkdf2('918273', salt);
    expect(await verifyPinHashConstantTimeAsync('918273', salt, pbkdf2Hash)).toBe(true);
    expect(await verifyPinHashConstantTimeAsync('000000', salt, pbkdf2Hash)).toBe(false);
  });

  it('hydrates staff credentials from PostgreSQL iam_staff_user rows cleanly', async () => {
    const salt = 'pg_salt_cashier_01';
    const hash = hashStaffPinPbkdf2('654321', salt);
    const loaded = await loadStaffDirectoryFromPostgres(
      {
        async query<T>() {
          return {
            rows: [
              {
                user_id: '11111111-1111-4111-8111-111111111111',
                username: 'ACTOR-PG-HYDRATED-01',
                full_name: 'PG Loaded Operator',
                role_code: 'D05_FRONT_OFFICE_CASHIER',
                terminal_quick_pin_hash: `pbkdf2_sha256$${salt}$${hash}`,
                mifare_badge_uid_hex: 'BADGE-PG-01',
                supervisor_override_cap: '25000.00',
                allowed_vkn_ids: ['9990001111'],
                is_active: true,
              } as T,
            ],
          };
        },
      },
      '00000000-0000-4000-8000-000000000001',
    );
    expect(loaded).toBe(1);
    const verifyRes = verifyStaffBadgeSwitch({
      actorId: 'ACTOR-PG-HYDRATED-01',
      roleCode: 'FRONT_DESK_CASHIER',
      pinCode: '654321',
      badgeUidHex: 'BADGE-PG-01',
    });
    expect(verifyRes.authenticated).toBe(true);
  });

  it('detects HMAC-SHA256 signature tampering and payload modification in verifySignedSessionToken and actor signatures', () => {
    const token = mintSignedSessionToken({
      actorId: 'ACTOR-GM-PORTAL-01',
      roleCode: 'GENERAL_MANAGER',
      allowedVknIds: ['9990001111', '9990002222'],
      stationId: 'STATION-GM-01',
      issuedAtIso: new Date().toISOString(),
      expiresAtIso: new Date(Date.now() + 3600_000).toISOString(),
      authMethod: 'PBKDF2_SHA256_PIN_AND_BADGE',
    });

    expect(verifySignedSessionToken(token).valid).toBe(true);
    expect(verifySignedSessionToken(token.replace(/^panoptesh_session=/, '')).valid).toBe(true);

    const flippedLastChar = token.endsWith('a') ? `${token.slice(0, -1)}b` : `${token.slice(0, -1)}a`;
    const tamperedSigResult = verifySignedSessionToken(flippedLastChar);
    expect(tamperedSigResult.valid).toBe(false);
    expect(tamperedSigResult.reason).toBe('SESSION_HMAC_SIGNATURE_MISMATCH');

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

    const rawCtx = JSON.stringify({ id: 'ACTOR-GM-PORTAL-01', roleCode: 'GENERAL_MANAGER' });
    const ctxSig = signActorSessionContext(rawCtx, 'test-gateway-hmac-secret-32-chars');
    expect(verifyActorSessionSignature(rawCtx, ctxSig, 'test-gateway-hmac-secret-32-chars')).toBe(true);
    expect(verifyActorSessionSignature(rawCtx, '0'.repeat(64), 'test-gateway-hmac-secret-32-chars')).toBe(
      false,
    );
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
    const escalationGm = verifyStaffBadgeSwitch({
      actorId: 'ACTOR-FO-CASHIER-01',
      roleCode: 'D01_GENERAL_MANAGER',
      pinCode: TEST_STAFF_PINS['ACTOR-FO-CASHIER-01']!,
    });
    expect(escalationGm.authenticated).toBe(false);
    expect(escalationGm.reason).toBe('ROLE_ESCALATION_FORBIDDEN');
    expect(escalationGm.sessionToken).toBeUndefined();

    const escalationFin = verifyStaffBadgeSwitch({
      actorId: 'ACTOR-FO-CASHIER-01',
      roleCode: 'FINANCIAL_CONTROLLER',
      pinCode: TEST_STAFF_PINS['ACTOR-FO-CASHIER-01']!,
    });
    expect(escalationFin.authenticated).toBe(false);
    expect(escalationFin.reason).toBe('ROLE_ESCALATION_FORBIDDEN');

    const escalationHk = verifyStaffBadgeSwitch({
      actorId: 'ACTOR-HK-01',
      roleCode: 'GENERAL_MANAGER',
      pinCode: TEST_STAFF_PINS['ACTOR-HK-01']!,
    });
    expect(escalationHk.authenticated).toBe(false);
    expect(escalationHk.reason).toBe('ROLE_ESCALATION_FORBIDDEN');

    const sameDeptAlias = verifyStaffBadgeSwitch({
      actorId: 'ACTOR-FO-CASHIER-01',
      roleCode: 'D05_FRONT_DESK_CASHIER',
      pinCode: TEST_STAFF_PINS['ACTOR-FO-CASHIER-01']!,
    });
    expect(sameDeptAlias.authenticated).toBe(true);
    expect(sameDeptAlias.staffMember?.roleCode).toBe('D05_FRONT_DESK_CASHIER');
    expect(
      isRoleCodeCompatibleWithMember(getStaffDirectoryMember('ACTOR-FO-CASHIER-01')!, 'D05_FRONT_OFFICE_CASHIER'),
    ).toBe(true);

    const gmAssumingRole = verifyStaffBadgeSwitch({
      actorId: 'ACTOR-GM-PORTAL-01',
      roleCode: 'D05_FRONT_DESK_AGENT',
      pinCode: TEST_STAFF_PINS['ACTOR-GM-PORTAL-01']!,
    });
    expect(gmAssumingRole.authenticated).toBe(true);
    expect(gmAssumingRole.staffMember?.roleCode).toBe('D05_FRONT_DESK_AGENT');
  });

  it('verifies all 23 test staff actors with their registered PINs and rejects cross-account PINs and VKN escalation', () => {
    for (const profile of TEST_CANONICAL_STAFF_DIRECTORY) {
      if (profile.sgkEmploymentStatus !== 'ACTIVE_SGK_VERIFIED') continue;
      const dirMember = getStaffDirectoryMember(profile.actorId);
      expect(dirMember).toBeDefined();
      expect(dirMember!.roleCode).toBe(profile.roleCode);
      expect(
        verifyPinHashConstantTime(profile.pinCode, dirMember!.pinSalt, dirMember!.pinHashHex),
      ).toBe(true);

      const authRes = verifyStaffBadgeSwitch({
        actorId: profile.actorId,
        roleCode: profile.roleCode,
        pinCode: profile.pinCode,
        badgeUidHex: profile.mifareBadgeUidHex,
      });
      expect(authRes.authenticated).toBe(true);
      expect(authRes.staffMember?.actorId).toBe(profile.actorId);
      expect(authRes.staffMember?.roleCode).toBe(profile.roleCode);
      expect(authRes.sessionToken).toBeDefined();
    }

    const crossPinNightAuditor = verifyStaffBadgeSwitch({
      actorId: 'ACTOR-NIGHT-AUDITOR-01',
      roleCode: 'NIGHT_AUDITOR',
      pinCode: TEST_STAFF_PINS['ACTOR-GM-PORTAL-01']!,
    });
    expect(crossPinNightAuditor.authenticated).toBe(false);
    expect(crossPinNightAuditor.reason).toBe('INVALID_BADGE_PIN');

    const vknEscalationRes = verifyStaffBadgeSwitch({
      actorId: 'ACTOR-FD-01',
      roleCode: 'FRONT_DESK_AGENT',
      pinCode: TEST_STAFF_PINS['ACTOR-FD-01']!,
      allowedVknIds: ['9990001111', '9990002222'],
    });
    expect(vknEscalationRes.authenticated).toBe(false);
    expect(vknEscalationRes.reason).toBe('VKN_SCOPE_ESCALATION_FORBIDDEN');

    expect(getStaffDirectoryMember('ACTOR-TERMINATED-STAFF-99')?.sgkEmploymentStatus).toBe('TERMINATED');
    expect(getStaffDirectoryMember('ACTOR-SUSPENDED-STAFF-98')?.sgkEmploymentStatus).toBe('SUSPENDED');
  });

  it('fails closed in all environments when PANOPTESH_SESSION_HMAC_SECRET is missing (zero static fallback)', () => {
    const prevNodeEnv = process.env['NODE_ENV'];
    const prevSecret = process.env['PANOPTESH_SESSION_HMAC_SECRET'];
    const validToken = mintSignedSessionToken({
      actorId: 'ACTOR-GM-PORTAL-01',
      roleCode: 'GENERAL_MANAGER',
      allowedVknIds: ['9990001111'],
      stationId: 'STATION-01',
      issuedAtIso: new Date().toISOString(),
      expiresAtIso: new Date(Date.now() + 3600_000).toISOString(),
      authMethod: 'PBKDF2_SHA256_PIN_AND_BADGE',
    });

    process.env['NODE_ENV'] = 'development';
    delete process.env['PANOPTESH_SESSION_HMAC_SECRET'];
    try {
      expect(() => resolveDerivedSessionHmacKey()).toThrow(/SESSION_HMAC_SECRET_NOT_CONFIGURED/);
      expect(() =>
        mintSignedSessionToken({
          actorId: 'ACTOR-GM-PORTAL-01',
          roleCode: 'GENERAL_MANAGER',
          allowedVknIds: ['9990001111'],
          stationId: 'STATION-01',
          issuedAtIso: new Date().toISOString(),
          expiresAtIso: new Date(Date.now() + 3600_000).toISOString(),
          authMethod: 'PBKDF2_SHA256_PIN_AND_BADGE',
        }),
      ).toThrow(/SESSION_HMAC_SECRET_NOT_CONFIGURED/);

      const verifyWithoutSecret = verifySignedSessionToken(validToken);
      expect(verifyWithoutSecret.valid).toBe(false);
      expect(verifyWithoutSecret.reason).toBe('SESSION_HMAC_SECRET_NOT_CONFIGURED');
    } finally {
      if (prevNodeEnv === undefined) delete process.env['NODE_ENV'];
      else process.env['NODE_ENV'] = prevNodeEnv;
      if (prevSecret === undefined) delete process.env['PANOPTESH_SESSION_HMAC_SECRET'];
      else process.env['PANOPTESH_SESSION_HMAC_SECRET'] = prevSecret;
    }
  });
});
