import { test } from 'node:test';
import assert from 'node:assert/strict';
import { captureReady, confirmationPending } from '../site/assets/editorial-signup.mjs';

test('capture requires explicit same-service readiness for capture and confirmation', () => {
  assert.equal(captureReady({service:'jussco-audience', capture:'ready', confirmation:'ready',turnstileSiteKey:'0x4AAAAAA_exampleKey'}), true);
  for (const value of [null, {}, {service:'other', capture:'ready', confirmation:'ready'}, {service:'jussco-audience', capture:'ready'}, {service:'jussco-audience', capture:'ready', confirmation:'disabled'}]) assert.equal(captureReady(value), false);
});

test('only explicit pending confirmation response is accepted', () => {
  assert.equal(confirmationPending(202, {status:'confirmation_pending'}), true);
  assert.equal(confirmationPending(200, {status:'confirmation_pending'}), false);
  assert.equal(confirmationPending(202, {status:'subscribed'}), false);
  assert.equal(confirmationPending(202, null), false);
});

test('ready response without Turnstile site key never opens capture', () => {
  assert.equal(captureReady({service:'jussco-audience',capture:'ready',confirmation:'ready'}),false);
});
