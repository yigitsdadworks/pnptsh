-- Wave-3 Sprint 04 (W3-4.3): Add reconciliation_status to bank_pos_valor_settlement
-- so Night Audit Pre-Check can deterministically block on PENDING / UNBATCHED EFT-POS batches.

ALTER TABLE public.bank_pos_valor_settlement
  ADD COLUMN IF NOT EXISTS reconciliation_status VARCHAR(24) NOT NULL DEFAULT 'SETTLED';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_bank_pos_reconciliation_status'
  ) THEN
    ALTER TABLE public.bank_pos_valor_settlement
      ADD CONSTRAINT chk_bank_pos_reconciliation_status
      CHECK (reconciliation_status IN ('PENDING', 'UNBATCHED', 'BATCHED', 'SETTLED', 'RECONCILED', 'DISPUTED'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_bank_pos_valor_unbatched
  ON public.bank_pos_valor_settlement (tenant_id, reconciliation_status)
  WHERE reconciliation_status IN ('PENDING', 'UNBATCHED');
