import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../'+p, import.meta.url), 'utf8');
test('homepage above-fold services CTA with written-scope prices', () => {
  const html = read('site/index.html');
  const actions = html.slice(html.indexOf('fountain-actions'), html.indexOf('</div>', html.indexOf('fountain-actions')));
  assert.match(actions, /href="\/services\.html"[^>]*>Work with Juss — \$49\/\$149\/\$399/);
  assert.match(actions, /scope in writing first/);
});
test('homepage services CTA overrides the legacy hide rule only in fountain actions', () => {
  const css = read('site/assets/home-world.css');
  assert.match(css, /\.home-world \.work-cta \{ display: none; \}/);
  assert.match(css, /\.home-world \.fountain-actions > \.work-cta \{ display: inline-flex; max-width: 100%; white-space: normal; \}/);
});
test('glass behind words is near-opaque on company-secondary pages', () => {
  const css = read('site/assets/secondary-brand.css');
  assert.match(css, /\.company-secondary :is\(\.text-panel, \.page-head/);
  assert.match(css, /rgba\(26,16,42,\.94\)/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});
test('no link to dead jusspay/support path', () => {
  assert.doesNotMatch(read('site/support.html'), /jusspay\.jussco\.company\/support/);
  assert.match(read('site/support.html'), /href="https:\/\/jusspay\.jussco\.company\/"/);
});
test('public-evidence worker serves HEAD and names its schema', () => {
  const w = read('workers/public-evidence.mjs');
  assert.match(w, /\["GET","HEAD"\]\.includes\(request\.method\)/);
  assert.match(w, /X-JussCo-Evidence-Schema/);
});
test('contact headline prices match form options incl $149 diagnosis', () => {
  const html = read('site/contact.html');
  for (const v of ['health-check-25','quick-audit-49','fix-sprint-149','launch-diagnosis-149','build-sprint-399'])
    assert.match(html, new RegExp('value="'+v+'"'));
  assert.match(html, /Launch Diagnosis <strong>\$149<\/strong>/);
  assert.match(html, /nothing is booked or charged/);
});
