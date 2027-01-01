import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { CATALOG, processManualPayment, memoryStore, verifyAuditChain, sha256Hex } from '../workers/manual-payment-automation.mjs';

const now = new Date('2026-12-30T12:00:00Z');
const base = { productId: 'fix-sprint-149', provider: 'stripe_manual', status: 'paid',
  amountCents: 14900, scopeConfirmedInWriting: true, paymentRef: 'pi_manual_001',
  customerRef: 'lead-42', paidAt: '2026-12-30T11:00:00Z' };

test('catalog: services/workshops/diagnosis/$1 intro exact, scope-first', () => {
  assert.equal(CATALOG['quick-audit-49'].amountCents, 4900);
  assert.equal(CATALOG['launch-diagnosis-149'].amountCents, 14900);
  assert.equal(CATALOG['build-sprint-399'].amountCents, 39900);
  assert.equal(CATALOG['workshop-a-399'].amountCents, 39900);
  assert.equal(CATALOG['workshop-b-79'].amountCents, 7900);
  for (const id of Object.keys(CATALOG).filter((i) => i !== 'intro-1'))
    assert.equal(CATALOG[id].scopeFirst, true, id);
  assert.equal(CATALOG['intro-1'].tier, 'intro_1');
});

test('paid+scoped -> receipt, entitlement, next gate, hash-bound draft, alert, audit', async () => {
  const r = await processManualPayment(base, { store: memoryStore(), now });
  assert.equal(r.ok, true); assert.equal(r.duplicate, false);
  assert.match(r.receipt.receiptId, /^rcpt_/);
  assert.equal(r.entitlement.tier, 'paid'); assert.equal(r.entitlement.status, 'active');
  assert.equal(r.nextGate, 'delivery_kickoff:confirm_fix_window');
  assert.equal(r.customerDraft.sendAllowed, false);
  assert.equal(r.customerDraft.status, 'draft_only_awaiting_founder_tap');
  assert.equal(r.customerDraft.hash, await sha256Hex(r.customerDraft.text));
  assert.deepEqual(r.founderAlert.secretKeyNames,
    ['MANUAL_PAYMENT_AUTOMATION_ENABLED', 'MANUAL_PAYMENT_FOUNDER_KEY']);
  assert.equal(JSON.stringify(r.founderAlert).includes('lead-42'), false); // ids/counts, no PII
});

test('fail-closed: unpaid / wrong amount / no scope / unknown / PII ref = no entitlement', async () => {
  const store = memoryStore();
  for (const bad of [
    { ...base, status: 'pending' }, { ...base, amountCents: 100 },
    { ...base, scopeConfirmedInWriting: false }, { ...base, productId: 'nope' },
    { ...base, provider: 'cash' }, { ...base, customerRef: 'a@b.com' },
    { ...base, paidAt: '2999-01-01T00:00:00Z' }, null,
  ]) {
    const r = await processManualPayment(bad, { store, now });
    assert.equal(r.ok, false); assert.equal(r.entitlement, null);
  }
  assert.equal(store.size(), 0);
  assert.equal((await processManualPayment(base, { now })).ok, false); // no store
});

test('idempotent: same payment twice = one grant, duplicate receipt', async () => {
  const store = memoryStore();
  const a = await processManualPayment(base, { store, now });
  const b = await processManualPayment(base, { store, now });
  assert.equal(b.duplicate, true);
  assert.equal(b.receipt.receiptId, a.receipt.receiptId);
  assert.equal(store.size(), 1);
});

test('$1 intro grants intro_1 tied to free tier, never upgraded; jusspay later same shape', async () => {
  const r = await processManualPayment({ ...base, productId: 'intro-1', amountCents: 100,
    scopeConfirmedInWriting: false, provider: 'jusspay', paymentRef: 'jp_intro_001' },
    { store: memoryStore(), now });
  assert.equal(r.ok, true); assert.equal(r.entitlement.tier, 'intro_1');
  assert.equal(r.entitlement.freeTierTied, true);
});

test('audit hash-chain verifies and tamper breaks it', async () => {
  const store = memoryStore();
  const a = await processManualPayment(base, { store, now });
  const b = await processManualPayment({ ...base, paymentRef: 'pi_manual_002' }, { store, now });
  assert.equal(b.audit.prevHash, a.audit.entryHash);
  assert.equal(await verifyAuditChain([a, b]), true);
  const tampered = structuredClone(b); tampered.audit.nextGate = 'delivery:free';
  assert.equal(await verifyAuditChain([a, tampered]), false);
});

test('handler ships disabled fail-closed; no key/store = no grant', async () => {
  const req = () => new Request('https://www.jussco.company/api/manual-payments/record',
    { method: 'POST', body: JSON.stringify(base), headers: { 'x-founder-key': 'x' } });
  assert.equal((await worker.fetch(req(), {})).status, 503);
  assert.equal((await worker.fetch(req(),
    { MANUAL_PAYMENT_AUTOMATION_ENABLED: 'true', MANUAL_PAYMENT_FOUNDER_KEY: 'y' })).status, 403);
  assert.equal((await worker.fetch(req(),
    { MANUAL_PAYMENT_AUTOMATION_ENABLED: 'true', MANUAL_PAYMENT_FOUNDER_KEY: 'x' })).status, 503); // no DB
  assert.equal((await worker.fetch(new Request('https://www.jussco.company/api/manual-payments/record'), {})).status, 405);
});

test('intake binding + delivery packet: scope-first needs lead-<id>, delivery queued tapped', async () => {
  const store = memoryStore();
  const orphan = await processManualPayment({ ...base, customerRef: 'walk-in-1' }, { store, now });
  assert.equal(orphan.ok, false); assert.equal(orphan.reason, 'intake_ref_required_lead_id');
  assert.equal(orphan.entitlement, null); assert.equal(store.size(), 0);
  const r = await processManualPayment({ ...base, productId: 'workshop-b-79', amountCents: 7900,
    paymentRef: 'pi_manual_ws1' }, { store, now });
  assert.equal(r.ok, true);
  assert.equal(r.delivery.intakeRef, 'lead-42');
  assert.match(r.delivery.deliverable, /workshop seat/);
  assert.deepEqual(r.delivery.inputsNeeded, ['project', 'seat_count']);
  assert.equal(r.delivery.status, 'queued_awaiting_founder_tap');
  assert.equal(r.delivery.sendAllowed, false);
  assert.equal(r.nextGate, 'workshop:confirm_date_time_session_link');
});

test('counts witness: disabled/key-gated, counts only no PII fields', async () => {
  const req = (k) => new Request('https://www.jussco.company/api/manual-payments/counts',
    { headers: k ? { 'x-founder-key': k } : {} });
  assert.equal((await worker.fetch(req('x'), {})).status, 503);
  assert.equal((await worker.fetch(req('x'),
    { MANUAL_PAYMENT_AUTOMATION_ENABLED: 'true', MANUAL_PAYMENT_FOUNDER_KEY: 'y' })).status, 403);
  const db = { prepare: (sql) => ({ all: async () => ({ results:
    sql.includes('leads') ? [{ intent: 'workshop-b-79', status: 'pending_review', n: 0 }]
    : sql.includes('entitlements') ? [{ tier: 'paid', status: 'active', n: 0 }]
    : [{ product_id: 'workshop-b-79', n: 0 }] }) }) };
  const res = await worker.fetch(req('x'),
    { MANUAL_PAYMENT_AUTOMATION_ENABLED: 'true', MANUAL_PAYMENT_FOUNDER_KEY: 'x', DB: db });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.countsOnly, true);
  assert.equal(/name|contact|message/i.test(JSON.stringify(body)), false);
});
