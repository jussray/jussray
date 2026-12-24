-- Apply once AFTER lead-migration-20261223.sql; deployment is separately approved.
-- Existing rows are not authorized for new automatic notification. Preserve all
-- existing data; hold unnotified predecessors for manual outcome reconciliation.
ALTER TABLE leads ADD COLUMN notify_state TEXT NOT NULL DEFAULT 'pending'
  CHECK (notify_state IN ('pending','sending','sent','uncertain'));
ALTER TABLE leads ADD COLUMN notify_lease_token TEXT;
ALTER TABLE leads ADD COLUMN notify_lease_expires_at TEXT;
UPDATE leads SET notify_state=CASE WHEN notified_at IS NOT NULL THEN 'sent' ELSE 'uncertain' END;
CREATE INDEX IF NOT EXISTS leads_notify_state_idx ON leads(notify_state, created_at);
