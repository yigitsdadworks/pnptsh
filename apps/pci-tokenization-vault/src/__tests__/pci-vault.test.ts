import { describe, it, expect, beforeEach } from 'vitest';
import {
  PciTokenizationVault,
  VccRulesEngine,
  validateLuhn,
  detectCardBrand,
  InvalidPanError,
  VccChargingBlockedError,
  VccLimitExceededError,
} from '../index.js';
import { Money } from '@panoptesh/kernel';

describe('apps/pci-tokenization-vault (Isolated Zero-Middleman PCI-DSS Vault)', () => {
  // ==========================================================================
  // 1. Luhn Validator & Card Brand Detection
  // ==========================================================================
  describe('Luhn Validator & Card Brand Detection', () => {
    it('validates genuine card numbers and detects brands', () => {
      // Standard Visa test card: 4532 0150 0000 0007
      expect(validateLuhn('4532015000000007')).toBe(true);
      expect(detectCardBrand('4532015000000007')).toBe('VISA');

      // Standard Mastercard test card: 5421 1900 0000 8820
      expect(validateLuhn('5421190000008820')).toBe(true);
      expect(detectCardBrand('5421190000008820')).toBe('MASTERCARD');

      // Invalid PAN (corrupted last digit)
      expect(validateLuhn('4532015000000004')).toBe(false);
    });
  });

  // ==========================================================================
  // 2. Isolated Envelope-Encryption Tokenizer
  // ==========================================================================
  describe('PciTokenizationVault Tokenizer', () => {
    let vault: PciTokenizationVault;

    beforeEach(() => {
      vault = new PciTokenizationVault();
    });

    it('rejects cards failing Luhn validation', () => {
      expect(() =>
        vault.tokenizeCard({
          pan: '4532015000000004', // Invalid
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
        cvv: '123', // Ephemeral CVV
        isVirtualCreditCard: false,
      });

      expect(record.token.startsWith('tok_pan_')).toBe(true);
      expect(record.maskedPan).toBe('453201******0007');
      expect(record.cardBrand).toBe('VISA');
      expect(record.cvvStripped).toBe(true);
      // Ensure CVV is not present in record
      expect((record as any).cvv).toBeUndefined();

      // Verify envelope encryption and internal decryption
      const decrypted = vault.decryptPan(record.token);
      expect(decrypted).toBe('4532015000000007');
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
      vault = new PciTokenizationVault();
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
      // Attempt charge on 2026-11-12 (Activation is 2026-11-14)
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
      expect(res.remainingAmount.amount.toString()).toBe('700'); // 1200 - 500 = 700
    });

    it('blocks charge exceeding maxAuthorizedAmount', () => {
      expect(() =>
        engine.processVccCharge({
          token: vccToken,
          amount: Money.from('1500.00', 'EUR'), // Max is 1200.00 EUR
          currentDateIso: '2026-11-15',
          merchantTransactionRef: 'TX_OVERCHARGE_01',
        }),
      ).toThrow(VccLimitExceededError);
    });

    it('blocks charge after vccExpirationDate', () => {
      // Expiration is 2026-11-20, attempt on 2026-11-21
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
      // Reference date: 2026-11-16 (4 days prior to expiration on 2026-11-20)
      const alerts = engine.auditExpiringVccs('2026-11-16', 7);

      expect(alerts.length).toBe(1);
      expect(alerts[0]?.alertType).toBe('EXPIRING_UNCHARGED_VCC_ALERT');
      expect(alerts[0]?.daysUntilExpiry).toBe(4);
      expect(alerts[0]?.remainingChargeableAmount.amount.toString()).toBe('1200');
      expect(alerts[0]?.message).toContain('URGENT FINANCE ALERT');
    });

    it('does not alert Finance once VCC is fully settled', () => {
      // Settle full 1200 EUR
      engine.processVccCharge({
        token: vccToken,
        amount: Money.from('1200.00', 'EUR'),
        currentDateIso: '2026-11-15',
        merchantTransactionRef: 'TX_FULL_01',
      });

      const alerts = engine.auditExpiringVccs('2026-11-16', 7);
      expect(alerts.length).toBe(0);
    });
  });
});
