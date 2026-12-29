import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSupport, speakSupport, mountSupport } from '../site/assets/company-support.mjs';
const cases = [
  ['parent journal help', 'https://sekretbip.net/'],
  ['payment refund', 'https://jusspay.jussco.company/support'],
  ['hair order', 'https://jussbeautifulhair.com/'],
  ['game help', 'https://games.jussco.company/'],
  ['founder', '/founder.html'],
  ['business quote', '/contact.html'],
  ['StoryEngine product', '/products.html'],
];
for (const [question, href] of cases) test(`routes ${question}`, () => assert.equal(resolveSupport(question).href, href));
test('unknown input is not reflected or transmitted by the reply', () => {
  const value = '<img src=x onerror=alert(1)> private-marker';
  const result = resolveSupport(value);
  assert.match(result.href, /^mailto:founder@jussco\.company/);
  assert.ok(!JSON.stringify(result).includes('private-marker'));
  assert.deepEqual(resolveSupport(null), resolveSupport(''));
});
test('voice requires a supported implementation and speaks only the supplied reply', () => {
  const spoken = [];
  class Utterance { constructor(text) { this.text = text; } }
  assert.equal(speakSupport('Reply', null, Utterance), false);
  assert.equal(speakSupport('Reply', { speak: u => spoken.push(u.text) }, Utterance), true);
  assert.deepEqual(spoken, ['Reply']);
  assert.equal(speakSupport('Reply', { speak() { throw Error('unavailable'); } }, Utterance), false);
});
test('mounted guide clears input, updates the safe link, and responds to Enter and topics', () => {
  const node = () => ({ value: '', textContent: '', hidden: true, handlers: {}, addEventListener(type, fn) { this.handlers[type] = fn; } });
  const items = Object.fromEntries(['input','answer','link','voice-status','ask','speak'].map(key => [`[data-support-${key}]`, node()]));
  const topic = { ...node(), dataset: { supportTopic: 'games' } };
  mountSupport({ querySelector: key => items[key], querySelectorAll: () => [topic] });
  const input = items['[data-support-input]'];
  input.value = 'founder';
  items['[data-support-ask]'].handlers.click();
  assert.equal(input.value, '');
  assert.equal(items['[data-support-link]'].href, '/founder.html');
  assert.equal(items['[data-support-link]'].hidden, false);
  input.value = 'business';
  input.handlers.keydown({ key: 'Enter', preventDefault() {} });
  assert.equal(items['[data-support-link]'].href, '/contact.html');
  topic.handlers.click();
  assert.equal(items['[data-support-link]'].href, 'https://games.jussco.company/');
});
