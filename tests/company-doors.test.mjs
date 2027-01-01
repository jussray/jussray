import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// Lane C 2026-12-30: /ecosystem /pricing /terms were live 404-empty doors.
// Guard: the three company doors exist, carry truth markers, claim no checkout.
const read = (n) => readFileSync(new URL(`../site/${n}`, import.meta.url), 'utf8');
const text = (n) => read(n).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
test('ecosystem door lists product and Sync three-games doors', () => {
  const t = text('ecosystem.html');
  for (const s of ['PromptOS','Chief','StoryEngine','Founder Control Room','SYNC Party','Chat SYNC','Lovable SYNC']) assert.match(t, new RegExp(s), s);
  assert.doesNotMatch(t, /Sync (editions|edition)/i);
});
test('pricing door carries published prices and $1 truth, no live checkout claim', () => {
  const t = text('pricing.html');
  for (const s of [/\$49/,/\$149/,/\$399/,/\$79/,/\$1 first-month/]) assert.match(t, s);
  assert.match(t, /pending product-specific founder-approved launch and verified billing/i);
  assert.match(t, /JussPay checkout for services is not yet live/i);
  assert.doesNotMatch(t, /checkout (is )?(live|open)|buy now|pay now/i);
});
test('terms door carries $1 terms and anti-grooming support rule', () => {
  const t = text('terms.html');
  assert.match(t, /\$1 first-month offer is founder-approved for eligible first-time accounts/i);
  assert.match(t, /No private DMs with minors, ever/i);
  assert.doesNotMatch(t, /checkout (is )?(live|open)|buy now|pay now/i);
});
test('company doors use standard nav tabs to real pages', () => {
  for (const n of ['ecosystem.html','pricing.html','terms.html']) {
    const h = read(n);
    for (const href of ['/products.html','/services.html','/founder.html','/contact.html','/support.html']) assert.ok(h.includes(`href="${href}"`), `${n} ${href}`);
    assert.ok(h.includes('motion-system.css'), `${n} motion`);
  }
});
