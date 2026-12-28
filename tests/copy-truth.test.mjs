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

test('only approved manual service tiers are advertised and pilot terms are by inquiry', () => {
  assert.doesNotMatch(services, /Introductory option|\$25\b|Website Health Check/i);
  assert.doesNotMatch(contact, /\$25\b|Website Health Check/i);
  for (const price of ['$49', '$149', '$399']) {
    assert.ok(services.includes(price));
    assert.ok(contact.includes(price));
  }
  assert.match(services, /Scoped pilots and product inquiries/i);
  assert.match(services, /Availability and inventory are confirmed separately/i);
  assert.match(services, /No vendor fee is quoted until terms are agreed/i);
  assert.match(services, /50% deposit/i);
  assert.match(services, /refundable in full until work starts/i);
});

test('founder profile points directly to the service intake and avoids speculative prices', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.match(readme, /https:\/\/www\.jussco\.company\/services\.html/);
  assert.match(readme, /Quick Audit — \$49/);
  assert.match(readme, /Fix Sprint — \$149/);
  assert.match(readme, /Build Sprint — \$399/);
  assert.doesNotMatch(readme, /\$1\b|\$25\b|merchant of record/i);
  assert.match(readme, /checkout.*not verified/i);
});

test('all service CTA intents match the available reviewed inquiry options', () => {
  const rawServices = readFileSync(new URL('../site/services.html', import.meta.url), 'utf8');
  const rawContact = readFileSync(new URL('../site/contact.html', import.meta.url), 'utf8');
  const ctas = [...rawServices.matchAll(/href="\/contact\.html\?intent=([^"]+)"/g)].map(m => m[1]);
  const options = [...rawContact.matchAll(/<option value="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(ctas, ['quick-audit-49','fix-sprint-149','build-sprint-399','launch-diagnosis-149','chief','other']);
  assert.ok(ctas.every(intent => options.includes(intent)));
  assert.ok(!options.includes('health-check-25'));
  assert.match(rawContact, /method="post" action="\/api\/leads"/);
  assert.match(rawContact, /name="adult"[^>]*required/);
  assert.match(rawContact, /name="privacy"[^>]*required/);
  assert.doesNotMatch(rawServices, /(?:href|action)="[^"]*(?:checkout\.stripe\.com|buy\.stripe\.com|\/checkout)/i);
});
