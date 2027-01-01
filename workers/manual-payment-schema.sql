-- Manual payment -> OS automation store (D1). Apply before enabling
-- MANUAL_PAYMENT_AUTOMATION_ENABLED. Unique idempotency_key is the
-- no-duplicate-grant guard; audit rows form the provenance hash-chain.
CREATE TABLE IF NOT EXISTS manual_payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  idempotency_key TEXT NOT NULL UNIQUE,
  provider TEXT NOT NULL,
  payment_ref TEXT NOT NULL,
  product_id TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  customer_ref TEXT NOT NULL,
  receipt_id TEXT NOT NULL,
  record_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (provider, payment_ref)
);
CREATE TABLE IF NOT EXISTS manual_payment_entitlements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_ref TEXT NOT NULL,
  product_id TEXT NOT NULL,
  tier TEXT NOT NULL,
  status TEXT NOT NULL,
  receipt_id TEXT NOT NULL UNIQUE,
  granted_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS manual_payment_audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entry_hash TEXT NOT NULL UNIQUE,
  prev_hash TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  event TEXT NOT NULL,
  created_at TEXT NOT NULL
);
