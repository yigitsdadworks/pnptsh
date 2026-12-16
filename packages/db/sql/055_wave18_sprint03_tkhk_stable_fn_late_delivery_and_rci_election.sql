-- ============================================================================
-- Migration 055: Wave-18 Sprint 03 — TKHK 6502 STABLE Cooling-Off Function
--                with Late-Delivery Recompute, KMK Art. 59 >= 15 Nights Guard
--                & RCI Annual Usage Election Support
-- ============================================================================
-- Closes:
-- - O-P2-9: Change public.effective_tkhk6502_cooling_off_end volatility from
--   IMMUTABLE to STABLE (timestamptz + INTERVAL '1 year' is TZ-dependent).
-- - O-P1-3: Late withdrawal-form delivery recompute:
--   * If cooling_off_ends_at IS NULL -> NULL (still in cooling-off)
--   * Let v_cap := signed_at + INTERVAL '1 year' + INTERVAL '14 days'
--   * If withdrawal_form_delivered_at IS NULL -> GREATEST(cooling_off_ends_at, v_cap)
--   * Else -> LEAST(v_cap, GREATEST(cooling_off_ends_at, withdrawal_form_delivered_at + INTERVAL '14 days'))
-- - O-P0-2: KMK 634 Art. 59 CHECK (period_nights >= 15) on timeshare_deed_contract
--   and withdrawal_form_delivery_ref audit column.
-- - O-P1-7: Add election_type and rci_deposit_ref columns on
--   public.ts_annual_usage_election so RCI deposits are recorded as annual
--   usage elections (DEPOSITED_RCI) without overwriting contract_status.
-- Idempotent forward-only DDL (CUTOVER-09 compliant).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. STABLE TKHK 6502 Effective Cooling-Off End Function with Late-Delivery
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.effective_tkhk6502_cooling_off_end(
  p_cooling_off_ends_at TIMESTAMPTZ,
  p_signed_at TIMESTAMPTZ,
  p_withdrawal_form_delivered_at TIMESTAMPTZ
)
RETURNS TIMESTAMPTZ
LANGUAGE sql
STABLE
AS $$
  SELECT CASE
    WHEN p_cooling_off_ends_at IS NULL THEN NULL
    WHEN p_withdrawal_form_delivered_at IS NULL THEN
      GREATEST(p_cooling_off_ends_at, p_signed_at + INTERVAL '1 year' + INTERVAL '14 days')
    ELSE
      LEAST(
        p_signed_at + INTERVAL '1 year' + INTERVAL '14 days',
        GREATEST(p_cooling_off_ends_at, p_withdrawal_form_delivered_at + INTERVAL '14 days')
      )
  END;
$$;

-- ---------------------------------------------------------------------------
-- 2. KMK Art. 59 Minimum 15-Night Period Guard & Delivery Evidence Column
-- ---------------------------------------------------------------------------
ALTER TABLE public.timeshare_deed_contract
  ADD COLUMN IF NOT EXISTS withdrawal_form_delivery_ref TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conname = 'chk_timeshare_deed_contract_period_nights_min_15'
       AND conrelid = 'public.timeshare_deed_contract'::regclass
  ) THEN
    ALTER TABLE public.timeshare_deed_contract
      ADD CONSTRAINT chk_timeshare_deed_contract_period_nights_min_15
      CHECK (period_nights IS NULL OR period_nights >= 15);
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 3. RCI Election Columns on public.ts_annual_usage_election (O-P1-7)
-- ---------------------------------------------------------------------------
ALTER TABLE public.ts_annual_usage_election
  ADD COLUMN IF NOT EXISTS election_type VARCHAR(48),
  ADD COLUMN IF NOT EXISTS rci_deposit_ref TEXT;

UPDATE public.ts_annual_usage_election
   SET election_type = COALESCE(election_type, election_path),
       rci_deposit_ref = COALESCE(rci_deposit_ref, rci_spacebank_ref)
 WHERE election_type IS NULL
    OR (rci_deposit_ref IS NULL AND rci_spacebank_ref IS NOT NULL);

-- ---------------------------------------------------------------------------
-- 4. Least-Privilege Grants for app_user
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT EXECUTE ON FUNCTION public.effective_tkhk6502_cooling_off_end(TIMESTAMPTZ, TIMESTAMPTZ, TIMESTAMPTZ) TO app_user;
  END IF;
END $$;
