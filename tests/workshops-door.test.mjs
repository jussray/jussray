import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const stub = readFileSync(new URL('../site/workshops.html', import.meta.url), 'utf8');
const services = readFileSync(new URL('../site/services.html', import.meta.url), 'utf8');

test('/workshops door lands on the live workshops section', () => {
  assert.match(stub, /<meta http-equiv="refresh" content="0; url=\/services\.html#workshops">/);
  assert.match(stub, /<link rel="canonical" href="https:\/\/www\.jussco\.company\/services\.html">/);
  assert.match(stub, /<a href="\/services\.html#workshops">/);
  assert.match(services, /<section id="workshops"/);
});

test('stub carries no prices, checkout, or script that can drift', () => {
  assert.doesNotMatch(stub, /\$\d/);
  assert.doesNotMatch(stub, /checkout|stripe/i);
  assert.doesNotMatch(stub, /<script/i);
});
