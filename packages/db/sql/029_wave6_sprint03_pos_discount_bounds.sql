-- Wave-6 Sprint 03: POS Discount Value Bounds
-- Enforces positive percentage bounds (0 < value <= 100) and positive FIXED_TRY bounds (value > 0)
-- on public.pos_check_discount idempotently.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'pos_check_discount'
  ) AND NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'pos_check_discount'
      AND c.conname = 'chk_pos_check_discount_value_bounds'
  ) THEN
    ALTER TABLE public.pos_check_discount
      ADD CONSTRAINT chk_pos_check_discount_value_bounds
      CHECK (
        (discount_type = 'PERCENT' AND discount_value > 0 AND discount_value <= 100)
        OR (discount_type = 'FIXED_TRY' AND discount_value > 0)
      );
  END IF;
END $$;
