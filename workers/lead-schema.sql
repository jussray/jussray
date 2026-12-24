CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL, name TEXT NOT NULL, contact TEXT NOT NULL,
  intent TEXT NOT NULL, message TEXT NOT NULL DEFAULT '', source TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK (status IN ('pending_review','approved_to_contact','contacted','closed')),
  outreach_mode TEXT NOT NULL DEFAULT 'draft_only' CHECK (outreach_mode='draft_only'),
  outreach_draft TEXT NOT NULL,
  idempotency_key TEXT, notified_at TEXT,
  notify_attempts INTEGER NOT NULL DEFAULT 0,
  notify_state TEXT NOT NULL DEFAULT 'pending' CHECK (notify_state IN ('pending','sending','sent','uncertain')),
  notify_lease_token TEXT, notify_lease_expires_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS leads_idempotency_idx ON leads(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS leads_unnotified_idx ON leads(status, notified_at, created_at);
CREATE INDEX IF NOT EXISTS leads_status_idx ON leads(status, created_at);
CREATE INDEX IF NOT EXISTS leads_notify_state_idx ON leads(notify_state, created_at);
