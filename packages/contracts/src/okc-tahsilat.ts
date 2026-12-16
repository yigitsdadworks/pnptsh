/**
 * Wave-19 Sprint 02 (P0-3 / L-21) — VUK 598 payment-only ÖKC "Tahsilat Belgesi" contract.
 *
 * The ÖKC is a payment-only terminal: the PMS pushes external_ref, amount, currency and the
 * Tahsilat flag. NEVER a mali fiş / Bilgi Fişi and NEVER itemised (revenue documents come from
 * Logo e-Adisyon / e-Arşiv, D7). Both POS producers, the settlement transaction and the outbox
 * wire builder share this single shape. Every field is required; no defaults exist.
 */
import { z } from 'zod';

const MoneyStringSchema = z
  .string()
  .regex(/^\d+\.\d{2}$/, 'amount must be a positive TRY string with exactly 2 decimals');

export const OkcTahsilatTenderSchema = z
  .object({
    tenderType: z.enum(['CASH', 'CARD']),
    amountTry: MoneyStringSchema,
  })
  .strict();

export const OkcTahsilatRequestV1Schema = z
  .object({
    schemaVersion: z.literal(1),
    externalRef: z.string().trim().min(1).max(128),
    eAdisyonRef: z.string().trim().regex(/^LOGO_ADS:.+/, 'eAdisyonRef must be LOGO_ADS:<checkId>'),
    currency: z.literal('TRY'),
    tenders: z.array(OkcTahsilatTenderSchema).min(1),
    totalTry: MoneyStringSchema,
    tahsilatBelgesi: z.literal(true),
    terminalId: z.string().trim().min(1),
    cashierId: z.string().trim().min(1),
  })
  .strict();

export type OkcTahsilatRequestV1 = z.infer<typeof OkcTahsilatRequestV1Schema>;

export class OkcTahsilatPayloadInvalidError extends Error {
  readonly code = 'GMP3_PAYLOAD_INVALID';
  readonly field: string;
  constructor(field: string, detail?: string) {
    super(`GMP3_PAYLOAD_INVALID:${field}${detail ? `:${detail}` : ''}`);
    this.name = 'OkcTahsilatPayloadInvalidError';
    this.field = field;
  }
}

/**
 * Validates an arbitrary outbox payload against OkcTahsilatRequestV1. Fails closed
 * (throws OkcTahsilatPayloadInvalidError naming the first offending field); zero defaults.
 * Also asserts sum(tenders) == totalTry to the kuruş.
 */
export function parseOkcTahsilatRequestV1(raw: unknown): OkcTahsilatRequestV1 {
  const parsed = OkcTahsilatRequestV1Schema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path.length ? issue.path.join('.') : 'payload';
    throw new OkcTahsilatPayloadInvalidError(field, issue?.message);
  }
  const req = parsed.data;
  const sumKurus = req.tenders.reduce((acc, t) => acc + Math.round(Number(t.amountTry) * 100), 0);
  const totalKurus = Math.round(Number(req.totalTry) * 100);
  if (totalKurus <= 0 || sumKurus !== totalKurus) {
    throw new OkcTahsilatPayloadInvalidError('totalTry', 'sum(tenders) must equal totalTry and be > 0');
  }
  return req;
}

/** Wire JSON sent to the ÖKC dispatcher: Tahsilat only, zero items / departmentCode. */
export function buildOkcTahsilatWirePayload(
  req: OkcTahsilatRequestV1,
  idempotencyKey: string,
): Record<string, unknown> {
  return {
    fiscalProtocol: 'GMP-3',
    documentType: 'TAHSILAT_BELGESI',
    idempotencyKey,
    schemaVersion: req.schemaVersion,
    externalRef: req.externalRef,
    eAdisyonRef: req.eAdisyonRef,
    currency: req.currency,
    tenders: req.tenders.map((t) => ({ tenderType: t.tenderType, amountTry: t.amountTry })),
    totalTry: req.totalTry,
    tahsilatBelgesi: true,
    terminalId: req.terminalId,
    cashierId: req.cashierId,
  };
}
