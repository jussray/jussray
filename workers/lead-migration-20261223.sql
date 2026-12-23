-- Additive one-time D1 migration; old code ignores these columns.
ALTER TABLE leads ADD COLUMN idempotency_key TEXT;
ALTER TABLE leads ADD COLUMN notified_at TEXT;
ALTER TABLE leads ADD COLUMN notify_attempts INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS leads_idempotency_idx ON leads(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS leads_unnotified_idx ON leads(status, notified_at, created_at);
