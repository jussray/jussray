import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Both-rails copy truth (Ray ruling 2026-12-23): Stripe manual invoice/link
// collects services payments today; JussPay is not yet live for checkout.
// JussPay collection copy may return only in the PR that proves catalog
// non-empty + entitlement + a witnessed live collection.
const read = (name) => readFileSync(new URL(`../site/${name}`, import.meta.url), 'utf8')
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const contact = read('contact.html');
const privacy = read('privacy.html');
const services = read('services.html');

test('no page claims JussPay collects services payments today', () => {
  for (const [name, text] of [['contact', contact], ['privacy', privacy], ['services', services]]) {
    assert.doesNotMatch(text, /runs through JussPay/i, name);
    assert.doesNotMatch(text, /handled through JussPay/i, name);
    assert.doesNotMatch(text, /JussPay checkout (is )?(live|open|available)\b(?! only after)/i, name);
  }
});

test('contact and privacy name the Stripe manual rail and JussPay truth', () => {
  assert.match(contact, /Stripe invoice or payment link/i);
  assert.match(contact, /JussPay[^.]*not yet live for checkout/i);
  assert.match(privacy, /Stripe invoice or payment link/i);
  assert.match(privacy, /JussPay[^.]*not yet live for checkout/i);
  assert.match(services, /Stripe invoice or payment link/i);
  assert.match(services, /no in-app checkout for services today/i);
  assert.doesNotMatch(contact, /Launch Diagnosis\s+\$149 starting price/i);
  assert.match(contact, /Pricing is confirmed in writing after scope review/i);
});

test('privacy carries banked inquiry terms', () => {
  assert.match(privacy, /retain inquiry records only as long as reasonably needed/i);
  assert.doesNotMatch(privacy, /deleted within 90 days/i);
  assert.match(privacy, /marketing[^.]*opt in/i);
  assert.match(privacy, /do(es)? not sell inquiry/i);
  assert.match(privacy, /purposes described above/i);
  assert.match(privacy, /request deletion/i);
});

test('$25 Health Check is live on the manual rail (Ray ruling 2026-12-23)', () => {
  assert.match(services, /Introductory option · \$25/i);
  assert.doesNotMatch(services, /Proposed service only/i);
  assert.match(services, /50% deposit/i);
  assert.match(services, /refundable in full until work starts/i);
});
