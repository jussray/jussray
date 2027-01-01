import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSignal, emitSignal, hasEntitlement, leadQueueSignal } from '../workers/customer-signal-emitter.mjs';

test('emitter builds aggregate-only events, rejects free text', () => {
  const s = buildSignal({ type: 'help_needed', theme: 'lead-pending-review', count: 3, at: '2026-12-30T06:00:00Z' });
  assert.equal(s.product, 'jussco-site');
  assert.deepEqual(Object.keys(s).sort(), ['at', 'basis', 'count', 'product', 'theme', 'type', 'v']);
  assert.equal(buildSignal({ type: 'help_needed', theme: 'Jane said help', count: 1 }), null);
  assert.equal(buildSignal({ type: 'chat', theme: 'x', count: 1 }), null);
});

test('lead queue signal is a count, quiet at zero', () => {
  assert.equal(leadQueueSignal(0), null);
  assert.equal(leadQueueSignal(2, '2026-12-30T06:00:00Z').count, 2);
});

test('emit is fail-closed without a configured endpoint, never retries', async () => {
  const s = leadQueueSignal(1, '2026-12-30T06:00:00Z');
  assert.equal(await emitSignal({}, s, fetch, { paid: true }), 'unconfigured');
  let calls = 0;
  const boom = async () => { calls++; throw new Error('down'); };
  assert.equal(await emitSignal({ CONTROL_ROOM_SIGNAL_URL: 'https://example.invalid/signal' }, s, boom, { paid: true }), 'uncertain');
  assert.equal(calls, 1);
});

test('unpaid use is denied before any send, fail-closed', async () => {
  const s = leadQueueSignal(1, '2026-12-30T06:00:00Z');
  let calls = 0;
  const spy = async () => { calls++; return { ok: true }; };
  for (const unpaid of [undefined, null, { paid: false }, {}]) {
    assert.equal(hasEntitlement(unpaid), false);
    assert.equal(await emitSignal({ CONTROL_ROOM_SIGNAL_URL: 'https://example.invalid/signal' }, s, spy, unpaid), 'unpaid-denied');
  }
  assert.equal(calls, 0);
  assert.equal(hasEntitlement({ paid: true }), true);
  assert.equal(hasEntitlement({ introEntitled: true }), true);
  assert.equal(await emitSignal({}, s, spy, { introEntitled: true }), 'unconfigured');
  assert.equal(calls, 0);
});
