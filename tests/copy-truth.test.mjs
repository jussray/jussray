import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Founder direction 2026-12-28: use JussPay as the intended exclusive
// services payment route. Keep checkout and collection unavailable until proved;
// inquiry, written scope and actual payment are distinct states.
const read = (name) => readFileSync(new URL(`../site/${name}`, import.meta.url), 'utf8')
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const contact = read('contact.html');
const privacy = read('privacy.html');
const services = read('services.html');
const pricing = read('pricing.html');

test('no page claims JussPay collects services payments today', () => {
  for (const [name, text] of [['contact', contact], ['privacy', privacy], ['services', services]]) {
    assert.doesNotMatch(text, /runs through JussPay/i, name);
    assert.doesNotMatch(text, /handled through JussPay/i, name);
    assert.doesNotMatch(text, /JussPay checkout (is )?(live|open|available)\b(?! only after)/i, name);
  }
});

test('all inquiry pages identify JussPay as the intended exclusive payment route, not an active checkout', () => {
  for (const [name, text] of [['contact', contact], ['privacy', privacy], ['services', services]]) {
    assert.match(text, /JussPay is the intended exclusive payment route for services/i, name);
    assert.match(text, /JussPay checkout for services is not yet live/i, name);
    assert.doesNotMatch(text, /Stripe invoice or payment link|checkout\.stripe\.com|buy\.stripe\.com/i, name);
    assert.match(text, /scope and price are confirmed in writing/i, name);
  }
  assert.match(services, /no in-app checkout for services today/i);
  assert.doesNotMatch(services, /manual through Stripe/i);
  assert.doesNotMatch(contact, /manual through Stripe/i);
  assert.doesNotMatch(pricing, /manual through Stripe/i);
  assert.doesNotMatch(contact, /Launch Diagnosis\s+\$149 starting price/i);
  assert.match(contact, /Pricing is confirmed in writing after scope review/i);
});


test('public pricing truthfully distinguishes JussPay, Stripe, PayPal and parked Shopify', () => {
  for (const [name, text] of [['pricing', pricing], ['contact', contact], ['services', services]]) {
    assert.match(text, /JussPay is the intended exclusive payment route for services/i, name);
    assert.match(text, /Stripe integration exists in JussPay/i, name);
    assert.match(text, /PayPal Orders is sandbox-only/i, name);
    assert.match(text, /Shopify is coming soon and remains parked/i, name);
    assert.match(text, /No payment is collected until the JussPay checkout/i, name);
  }
  assert.doesNotMatch(pricing, /manual through Stripe/i);
});

test('privacy carries banked inquiry terms', () => {
  assert.match(privacy, /retain inquiry records only as long as reasonably needed/i);
  assert.doesNotMatch(privacy, /deleted within 90 days/i);
  assert.match(privacy, /marketing[^.]*opt in/i);
  assert.match(privacy, /do(es)? not sell inquiry/i);
  assert.match(privacy, /purposes described above/i);
  assert.match(privacy, /request deletion/i);
});

test('existing Health Check pricing and Build Sprint refund terms are unchanged', () => {
  assert.match(services, /Introductory option · \$25/i);
  assert.doesNotMatch(services, /Proposed service only/i);
  assert.match(services, /50% deposit/i);
  assert.match(services, /refundable in full until work starts/i);
});

test('profile separates founder-approved first-month terms from live checkout', () => {
  const profile = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.doesNotMatch(profile, /\$1 first-month trial and introductory offer is authorized and coming soon/i);
  assert.match(profile, /A one-time \$1 first-month offer is founder-approved for eligible first-time accounts on approved products; availability remains pending product-specific founder-approved launch and verified billing\./i);
  assert.match(profile, /This profile does not collect payments or establish live checkout\./i);
  assert.doesNotMatch(profile, /\$1 first-month trial is not currently offered|checkout is open/i);
});
