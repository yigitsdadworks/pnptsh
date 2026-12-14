-- Wave-7 Sprint 08 (D3): Drop all payment-card vault storage (no card data stored in the system).
-- Forward-only: sql/030 created public.pci_vault_token_store; sql/036 drops it and removes
-- public.reservation_master.vcc_vault_token.

DROP TABLE IF EXISTS public.pci_vault_token_store;
ALTER TABLE public.reservation_master DROP COLUMN IF EXISTS vcc_vault_token;
