import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  PciTokenizationVault,
  VccRulesEngine,
  validateLuhn,
  detectCardBrand,
  InvalidPanError,
  VccChargingBlockedError,
  VccLimitExceededError,
  startPciTokenizationVaultDaemon,
} from '../index.js';
import { Money } from '@panoptesh/kernel';
import { getSharedPostgresPoolDriver } from '@panoptesh/db';
import { MockVposAcquirerServer } from '../../../../tools/hil-hardware-simulators/src/index.js';

const TEST_VAULT_KEK = 'test-pci-vault-master-kek-32bytes-minimum-2026';
const TEST_PCI_SERVICE_TOKEN = 'test-pci-vault-service-secret-2026';

describe('apps/pci-tokenization-vault (Isolated Zero-Middleman PCI-DSS Vault)', () => {
  // ==========================================================================
  // 1. Luhn Validator & Card Brand Detection & Strict KEK Validation
  // ==========================================================================
  describe('Luhn Validator, Card Brand Detection & KEK Guard', () => {
    it('validates genuine card numbers and detects brands', () => {
      expect(validateLuhn('4532015000000007')).toBe(true);
      expect(detectCardBrand('4532015000000007')).toBe('VISA');
      expect(validateLuhn('5421190000008820')).toBe(true);
      expect(detectCardBrand('5421190000008820')).toBe('MASTERCARD');
      expect(validateLuhn('4532015000000004')).toBe(false);
    });

    it('rejects missing or weak < 32-byte KEK on vault construction', () => {
      const prevKek = process.env['PANOPTES_PCI_VAULT_KEK'];
      delete process.env['PANOPTES_PCI_VAULT_KEK'];
      try {
        expect(() => new PciTokenizationVault()).toThrow(/PCI_VAULT_KEK_NOT_CONFIGURED/);
        expect(() => new PciTokenizationVault('too-short')).toThrow(/PCI_VAULT_KEK_TOO_SHORT/);
      } finally {
        if (prevKek !== undefined) process.env['PANOPTES_PCI_VAULT_KEK'] = prevKek;
      }
    });
  });

  // ==========================================================================
  // 2. Isolated Envelope-Encryption Tokenizer
  // ==========================================================================
  describe('PciTokenizationVault Tokenizer', () => {
    let vault: PciTokenizationVault;

    beforeEach(() => {
      vault = new PciTokenizationVault({ kekSecret: TEST_VAULT_KEK, disableDiskStore: true });
    });

    it('rejects cards failing Luhn validation', () => {
      expect(() =>
        vault.tokenizeCard({
          pan: '4532015000000004',
          expiryMonth: 12,
          expiryYear: 2028,
          isVirtualCreditCard: false,
        }),
      ).toThrow(InvalidPanError);
    });

    it('tokenizes guest personal card with tok_pan_ prefix, masked PAN, and strips CVV post-authorization', () => {
      const record = vault.tokenizeCard({
        pan: '4532 0150 0000 0007',
        expiryMonth: 8,
        expiryYear: 2027,
        cvv: '123',
        isVirtualCreditCard: false,
      });

      expect(record.token.startsWith('tok_pan_')).toBe(true);
      expect(record.maskedPan).toBe('453201******0007');
      expect(record.cardBrand).toBe('VISA');
      expect(record.cvvStripped).toBe(true);
      expect((record as unknown as Record<string, unknown>).cvv).toBeUndefined();

      expect(record.envelope.wrappedDekHex.split(':')).toHaveLength(3);
      expect(vault.decryptPan(record.token)).toBe('4532015000000007');

      const parts = record.envelope.wrappedDekHex.split(':');
      const corruptedTag = (parts[1]!.startsWith('00') ? 'ff' : '00') + parts[1]!.slice(2);
      record.envelope.wrappedDekHex = `${parts[0]}:${corruptedTag}:${parts[2]}`;
      expect(() => vault.decryptPan(record.token)).toThrow();
    });

    it('tokenizes OTA Virtual Credit Card (VCC) with tok_vcc_ prefix', () => {
      const vcc = vault.tokenizeCard({
        pan: '5421 1900 0000 8820',
        expiryMonth: 12,
        expiryYear: 2026,
        cvv: '999',
        isVirtualCreditCard: true,
        channelCode: 'BOOKING_COM_DIRECT',
        channelReservationId: '4918204912',
        vccActivationDate: '2026-11-14',
        vccExpirationDate: '2026-12-14',
        vccMaxChargeableAmount: Money.from('840.00', 'EUR'),
      });

      expect(vcc.token.startsWith('tok_vcc_')).toBe(true);
      expect(vcc.isVirtualCreditCard).toBe(true);
      expect(vcc.channelCode).toBe('BOOKING_COM_DIRECT');
      expect(vcc.vccMaxChargeableAmount?.currency).toBe('EUR');
    });
  });

  // ==========================================================================
  // 3. PMS-11 OTA Virtual Credit Card (VCC) Charging Rules Engine
  // ==========================================================================
  describe('VccRulesEngine (PMS-11 Charging Rules)', () => {
    let vault: PciTokenizationVault;
    let engine: VccRulesEngine;
    let vccToken: string;

    beforeEach(() => {
      vault = new PciTokenizationVault({ kekSecret: TEST_VAULT_KEK, disableDiskStore: true });
      engine = new VccRulesEngine(vault);

      const record = vault.tokenizeCard({
        pan: '5421 1900 0000 8820',
        expiryMonth: 12,
        expiryYear: 2026,
        cvv: '999',
        isVirtualCreditCard: true,
        channelCode: 'EXPEDIA_DIRECT',
        channelReservationId: 'EXP-88912',
        vccActivationDate: '2026-11-14',
        vccExpirationDate: '2026-11-20',
        vccMaxChargeableAmount: Money.from('1200.00', 'EUR'),
      });
      vccToken = record.token;
    });

    it('blocks charging before vccActivationDate', () => {
      expect(() =>
        engine.processVccCharge({
          token: vccToken,
          amount: Money.from('1200.00', 'EUR'),
          currentDateIso: '2026-11-12',
          merchantTransactionRef: 'TX_EARLY_01',
        }),
      ).toThrow(VccChargingBlockedError);
    });

    it('allows charging on or after vccActivationDate', () => {
      const res = engine.processVccCharge({
        token: vccToken,
        amount: Money.from('500.00', 'EUR'),
        currentDateIso: '2026-11-14',
        merchantTransactionRef: 'TX_PARTIAL_01',
      });

      expect(res.success).toBe(true);
      expect(res.chargedAmount.amount.toString()).toBe('500');
      expect(res.remainingAmount.amount.toString()).toBe('700');
    });

    it('blocks charge exceeding maxAuthorizedAmount', () => {
      expect(() =>
        engine.processVccCharge({
          token: vccToken,
          amount: Money.from('1500.00', 'EUR'),
          currentDateIso: '2026-11-15',
          merchantTransactionRef: 'TX_OVERCHARGE_01',
        }),
      ).toThrow(VccLimitExceededError);
    });

    it('blocks charge after vccExpirationDate', () => {
      expect(() =>
        engine.processVccCharge({
          token: vccToken,
          amount: Money.from('1200.00', 'EUR'),
          currentDateIso: '2026-11-21',
          merchantTransactionRef: 'TX_LATE_01',
        }),
      ).toThrow(VccChargingBlockedError);
    });

    it('alerts Finance on uncharged active VCCs prior to expiration date', () => {
      const alerts = engine.auditExpiringVccs('2026-11-16', 7);
      expect(alerts.length).toBe(1);
      expect(alerts[0]?.alertType).toBe('EXPIRING_UNCHARGED_VCC_ALERT');
      expect(alerts[0]?.daysUntilExpiry).toBe(4);
      expect(alerts[0]?.remainingChargeableAmount.amount.toString()).toBe('1200');
    });

    it('does not alert Finance once VCC is fully settled', () => {
      engine.processVccCharge({
        token: vccToken,
        amount: Money.from('1200.00', 'EUR'),
        currentDateIso: '2026-11-15',
        merchantTransactionRef: 'TX_FULL_01',
      });
      expect(engine.auditExpiringVccs('2026-11-16', 7).length).toBe(0);
    });
  });

  // ==========================================================================
  // 4. Live Isolated HTTP PCI Daemon: Auth on ALL Routes, VPOS TLS, Durable Store
  // ==========================================================================
  describe('startPciTokenizationVaultDaemon (Durable PG/Sealed Store, VPOS TLS & Unconditional Auth)', () => {
    it('rejects unauthenticated requests on ALL 5 /api/pci/* routes and executes real VPOS charge + PG persistence', async () => {
      const vposServer = new MockVposAcquirerServer();
      const vposUrl = await vposServer.start('127.0.0.1', 0);
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pci-vault-seal-'));
      const sealedStorePath = path.join(tmpDir, 'vault-sealed.json');
      const pgDriver = getSharedPostgresPoolDriver();

      const daemon = await startPciTokenizationVaultDaemon({
        masterKek: TEST_VAULT_KEK,
        serviceAuthToken: TEST_PCI_SERVICE_TOKEN,
        sealedStorePath,
        pgDriver,
        vposConfig: { gatewayUrl: vposUrl },
      });

      let savedToken = '';
      try {
        const healthRes = await fetch(`${daemon.url}/healthz`);
        expect(healthRes.status).toBe(200);

        // 0. ALL 5 /api/pci/* routes MUST reject unauthenticated requests with 401
        for (const route of [
          '/api/pci/tokenize',
          '/api/pci/authorize-and-charge',
          '/api/pci/detokenize',
          '/api/pci/audit-expiring-vccs',
          '/api/pci/purge-expired',
        ]) {
          const denied = await fetch(`${daemon.url}${route}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({}),
          });
          expect(denied.status).toBe(401);
        }

        // 1. Authenticated /api/pci/tokenize persists to sealed file AND panoptesh_pci.vault_tokens
        const tokRes = await fetch(`${daemon.url}/api/pci/tokenize`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-pci-service-token': TEST_PCI_SERVICE_TOKEN,
          },
          body: JSON.stringify({
            pan: '4532 0150 0000 0007',
            expiryMonth: 8,
            expiryYear: 2027,
            cvv: '789',
            isVirtualCreditCard: false,
          }),
        });
        expect(tokRes.status).toBe(200);
        const tokJson = (await tokRes.json()) as {
          success: boolean;
          token: string;
          maskedPan: string;
        };
        expect(tokJson.success).toBe(true);
        expect(tokJson.token.startsWith('tok_pan_')).toBe(true);
        expect(tokJson.maskedPan).toBe('453201******0007');
        savedToken = tokJson.token;

        // 2. /api/pci/detokenize is permanently disabled (410 Gone) — zero raw PAN egress
        const authDetokRes = await fetch(`${daemon.url}/api/pci/detokenize`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-pci-service-token': TEST_PCI_SERVICE_TOKEN,
          },
          body: JSON.stringify({ token: savedToken }),
        });
        expect(authDetokRes.status).toBe(410);
        const authDetokJson = (await authDetokRes.json()) as { error: string };
        expect(authDetokJson.error).toBe('PCI_DETOKENIZE_NETWORK_ENDPOINT_DISABLED');

        // 3. /api/pci/authorize-and-charge calls external Bank VPOS gateway & never returns PAN
        const chargeRes = await fetch(`${daemon.url}/api/pci/authorize-and-charge`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-pci-service-token': TEST_PCI_SERVICE_TOKEN,
          },
          body: JSON.stringify({
            token: savedToken,
            amount: '1250.00',
            currency: 'TRY',
            merchantTransactionRef: 'VPOS-REF-81',
          }),
        });
        expect(chargeRes.status).toBe(200);
        const chargeJson = (await chargeRes.json()) as {
          success: boolean;
          pan?: string;
          maskedPan: string;
          vposAuthCode: string;
          rrn: string;
        };
        expect(chargeJson.success).toBe(true);
        expect(chargeJson.pan).toBeUndefined();
        expect(chargeJson.maskedPan).toBe('453201******0007');
        expect(chargeJson.vposAuthCode).toMatch(/^AUTH-\d+-[0-9A-F]{4}$/);
        expect(vposServer.authorizedRequests).toHaveLength(1);
        expect(vposServer.authorizedRequests[0]?.panLast4).toBe('0007');

        // 4. Bank decline returns 402 VPOS_DECLINED cleanly
        vposServer.setForceDecline('INSUFFICIENT_FUNDS');
        const declinedRes = await fetch(`${daemon.url}/api/pci/authorize-and-charge`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-pci-service-token': TEST_PCI_SERVICE_TOKEN,
          },
          body: JSON.stringify({
            token: savedToken,
            amount: '500.00',
            currency: 'TRY',
            merchantTransactionRef: 'VPOS-REF-DECLINE',
          }),
        });
        expect(declinedRes.status).toBe(402);
        const declinedJson = (await declinedRes.json()) as { error: string };
        expect(declinedJson.error).toBe('VPOS_DECLINED');
        vposServer.setForceDecline(null);
      } finally {
        await daemon.stop();
      }

      // 5. Restart daemon against same PG / sealed store -> verify token survives restart & purge cleans it up
      const restartedDaemon = await startPciTokenizationVaultDaemon({
        masterKek: TEST_VAULT_KEK,
        serviceAuthToken: TEST_PCI_SERVICE_TOKEN,
        sealedStorePath,
        pgDriver,
        vposConfig: { gatewayUrl: vposUrl },
      });

      try {
        const detokAfterRestart = await fetch(`${restartedDaemon.url}/api/pci/detokenize`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-pci-service-token': TEST_PCI_SERVICE_TOKEN,
          },
          body: JSON.stringify({ token: savedToken }),
        });
        expect(detokAfterRestart.status).toBe(410);
        const detokRestartJson = (await detokAfterRestart.json()) as { error: string };
        expect(detokRestartJson.error).toBe('PCI_DETOKENIZE_NETWORK_ENDPOINT_DISABLED');

        const chargeAfterRestart = await fetch(`${restartedDaemon.url}/api/pci/authorize-and-charge`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-pci-service-token': TEST_PCI_SERVICE_TOKEN,
          },
          body: JSON.stringify({
            token: savedToken,
            amount: '25.00',
            currency: 'TRY',
            merchantTransactionRef: 'VPOS-REF-RESTART-1',
          }),
        });
        expect(chargeAfterRestart.status).toBe(200);
        const chargeRestartJson = (await chargeAfterRestart.json()) as {
          success: boolean;
          maskedPan: string;
        };
        expect(chargeRestartJson.success).toBe(true);
        expect(chargeRestartJson.maskedPan).toBe('453201******0007');

        const purgeRes = await fetch(`${restartedDaemon.url}/api/pci/purge-expired`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-pci-service-token': TEST_PCI_SERVICE_TOKEN,
          },
          body: JSON.stringify({ referenceDateIso: '2029-01-01' }),
        });
        expect(purgeRes.status).toBe(200);
        const purgeJson = (await purgeRes.json()) as { purgedCount: number; purgedTokens: string[] };
        expect(purgeJson.purgedCount).toBeGreaterThanOrEqual(1);
        expect(purgeJson.purgedTokens).toContain(savedToken);
      } finally {
        await restartedDaemon.stop();
        await vposServer.stop();
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });

    it('fails closed with 503 VPOS_ACQUIRER_NOT_CONFIGURED when PANOPTESH_VPOS_GATEWAY_URL is unset', async () => {
      const prevUrl = process.env['PANOPTESH_VPOS_GATEWAY_URL'];
      delete process.env['PANOPTESH_VPOS_GATEWAY_URL'];

      const daemon = await startPciTokenizationVaultDaemon({
        masterKek: TEST_VAULT_KEK,
        serviceAuthToken: TEST_PCI_SERVICE_TOKEN,
        disableDiskStore: true,
      });

      try {
        const tokRes = await fetch(`${daemon.url}/api/pci/tokenize`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-pci-service-token': TEST_PCI_SERVICE_TOKEN,
          },
          body: JSON.stringify({
            pan: '5421 1900 0000 8820',
            expiryMonth: 12,
            expiryYear: 2026,
            isVirtualCreditCard: true,
            channelCode: 'BOOKING_COM_DIRECT',
            channelReservationId: 'BKG-VCC-STRICT-01',
            vccActivationDate: '2026-11-10',
            vccExpirationDate: '2026-12-30',
            vccMaxChargeableAmount: '1000.00',
            vccCurrency: 'EUR',
          }),
        });
        expect(tokRes.status).toBe(200);
        const tokJson = (await tokRes.json()) as { token: string };

        const chargeRes = await fetch(`${daemon.url}/api/pci/authorize-and-charge`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-pci-service-token': TEST_PCI_SERVICE_TOKEN,
          },
          body: JSON.stringify({
            token: tokJson.token,
            amount: '400.00',
            currency: 'EUR',
            currentDateIso: '2026-11-15',
            merchantTransactionRef: 'VPOS-VCC-UNCONF',
          }),
        });
        expect(chargeRes.status).toBe(503);
        const chargeJson = (await chargeRes.json()) as { error: string };
        expect(chargeJson.error).toBe('VPOS_ACQUIRER_NOT_CONFIGURED');
      } finally {
        await daemon.stop();
        if (prevUrl !== undefined) process.env['PANOPTESH_VPOS_GATEWAY_URL'] = prevUrl;
      }
    });
  });
});
