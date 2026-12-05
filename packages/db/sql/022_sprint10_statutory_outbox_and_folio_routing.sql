-- =============================================================================
-- Migration 022 — Sprint 10: Statutory Outbox Dispatch Lifecycle,
--                 Queue Room Priority Persistence & W1-W8 Folio Routing Rules
-- =============================================================================
-- Idempotent, forward-only additive DDL.

-- 1. Extend public.integration_transactional_outbox for real statutory/hardware dispatch lifecycle
ALTER TABLE public.integration_transactional_outbox
  ADD COLUMN IF NOT EXISTS generated_payload_text TEXT,
  ADD COLUMN IF NOT EXISTS provider_ack_ref VARCHAR(128),
  ADD COLUMN IF NOT EXISTS transport_mode VARCHAR(32) NOT NULL DEFAULT 'UNCONFIGURED',
  ADD COLUMN IF NOT EXISTS dispatched_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS max_retries SMALLINT NOT NULL DEFAULT 5;

CREATE INDEX IF NOT EXISTS idx_integration_outbox_poll
  ON public.integration_transactional_outbox (tenant_id, delivery_status, next_retry_at);

-- 2. Extend public.reservation_master for Queue Room priority escalation & W1-W8 charge-code routing rules
ALTER TABLE public.reservation_master
  ADD COLUMN IF NOT EXISTS queue_priority_score SMALLINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS queue_escalated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS queue_room_ready_sms_sent BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS folio_routing_rules_jsonb JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_reservation_master_queue_arrivals
  ON public.reservation_master (tenant_id, arrival_date, reservation_status, queue_priority_score DESC);
