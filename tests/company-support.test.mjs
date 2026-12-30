import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSupport, speakSupport, mountSupport } from '../site/assets/company-support.mjs';
const cases = [
  ['Bip & Seek game help', 'https://games.jussco.company/'],
  ['How do I play Bip and Seek?', 'https://games.jussco.company/'],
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
test('changing topics stops a previously spoken reply', t => {
  let playing = null;
  class Utterance { constructor(text) { this.text = text; } }
  const voice = { speak(u) { playing = u.text; }, cancel() { playing = null; } };
  const priorVoice = Object.getOwnPropertyDescriptor(globalThis, 'speechSynthesis');
  const priorUtterance = Object.getOwnPropertyDescriptor(globalThis, 'SpeechSynthesisUtterance');
  Object.defineProperty(globalThis, 'speechSynthesis', { configurable: true, value: voice });
  Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', { configurable: true, value: Utterance });
  t.after(() => {
    for (const [name, descriptor] of [['speechSynthesis', priorVoice], ['SpeechSynthesisUtterance', priorUtterance]]) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  });
  const node = () => ({ value: '', textContent: '', hidden: true, handlers: {}, addEventListener(type, fn) { this.handlers[type] = fn; } });
  const items = Object.fromEntries(['input','answer','link','voice-status','ask','speak'].map(key => [`[data-support-${key}]`, node()]));
  const topic = { ...node(), dataset: { supportTopic: 'games' } };
  mountSupport({ querySelector: key => items[key], querySelectorAll: () => [topic] });
  items['[data-support-input]'].value = 'founder';
  items['[data-support-ask]'].handlers.click();
  items['[data-support-speak]'].handlers.click();
  assert.equal(playing, resolveSupport('founder').message);
  topic.handlers.click();
  assert.equal(playing, null);
  assert.equal(items['[data-support-answer]'].textContent, resolveSupport('games').message);
});
