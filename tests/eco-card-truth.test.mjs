// Recurrence guard (2026-12-15): eco/product cards must carry honest app
// state. A card may only upgrade its claim when the underlying proof exists;
// JussPay stays fail-closed (preview only, no checkout) until entitlement
// and checkout proof pass.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const worlds = JSON.parse(read('site/data/worlds.json')).worlds;
const byName = n => worlds.find(w => w.name === n);
const products = read('site/products.html');

test('all public eco labels match verified app state, never ahead of proof', () => {
  assert.equal(byName('JussPay').label, 'Backend deployed · checkout gated');
  assert.equal(byName('Juss Beautiful Hair').label, 'Storefront deployed · JussPay gated');
  assert.equal(byName("Se'kret Bip").label, 'Opening soon');
  assert.equal(byName('Chief AI').label, 'In progress');
  assert.equal(byName('Founder Control Room').label, 'Production behind source · release blocked');
  assert.equal(byName('Think Tank').label, 'Building');
  assert.equal(byName('StoryEngine').label, 'Production verified · limited access');
  assert.equal(byName('StoryEngine').st, 'progress');
  assert.equal(byName('Sync Party').label, 'Live');
  assert.equal(byName('Bip Jr').label, 'Private build');
  assert.equal(byName('PromptOS').label, 'Building');
  assert.equal(byName('SolContinuity').label, 'Building');
  assert.equal(byName('Untold Stories').label, 'Private build');
  assert.equal(byName('SWEATS').label, 'Private build');
  assert.equal(byName('SleepWealth Agent').label, 'Building');
  assert.equal(byName('Solwealth').label, 'Building');
  assert.equal(byName('Alexa Commerce Engine').label, 'Private build');
  assert.equal(byName('Ayure').label, 'Private build');
  assert.equal(byName('Mood Board').label, 'Opening soon');
  assert.equal(byName('Visual Makeover').label, 'Opening soon');
});

test('product cards state gated/verified truth in copy', () => {
  assert.match(products, /Ordering is not yet open — checkout stays gated until verified/);
  assert.match(products, /Animated storybook front door and private EPUB export are live in production; access remains limited/);
  assert.match(products, /In development — production verification pending/);
});

test('JussPay integration is fail-closed on this site', () => {
  assert.match(products, /No live charges are enabled through this site/);
  assert.match(products, /payments unverified until entitlement and checkout proof pass/);
  assert.doesNotMatch(products, /href="[^"]*\/checkout|data-payment-token|<form[^>]*payment/i);
  // Preview link only: the sole JussPay destination is the design preview,
  // and no card/world entry carries a checkout or charge endpoint.
  assert.equal(byName('JussPay').link.text, 'Open the JussPay preview');
  assert.equal(byName('JussPay').link.url, 'https://jusspay.jussco.company/');
  assert.doesNotMatch(JSON.stringify(worlds), /https?:[^\" ]*\/checkout|stripe\.com|api\/charge/i);
});

test('seven approved records carry dated verified evidence, never readiness', () => {
  for (const n of ['JussPay','Juss Beautiful Hair',"Se'kret Bip",'Chief AI','Founder Control Room','StoryEngine','Sync Party']) {
    assert.equal(byName(n).evidence.verifiedAt, '2026-12-18', n);
    assert.ok(byName(n).evidence.status && byName(n).evidence.basis, n);
    assert.doesNotMatch(byName(n).evidence.status, /ready|live-charges|open-orders/);
  }
  assert.match(byName('JussPay').evidence.basis,/approved plan catalog is empty/i);
  assert.match(byName('Juss Beautiful Hair').evidence.basis,/live and sandbox storefront switches are off/i);
  assert.equal(byName('Sync Party').evidence.status,'production-main-match');
});

import {emblemFor, emblemSvg} from '../site/assets/emblems.mjs';
test('every eco app card carries its canon emblem, never initials-only', () => {
  const portfolio = JSON.parse(read('site/data/portfolio.json')).projects;
  const systems = JSON.parse(read('site/data/systems.json')).systems.filter(s=>s.public);
  for (const w of worlds) assert.ok(emblemFor(w.name), w.name);
  for (const p of portfolio) assert.ok(emblemFor(p.name) || emblemFor(p.name.replace(' Machine','')) || p.name==='SYNC Party', p.name);
  for (const s of systems) assert.ok(emblemFor(s.name), s.name);
  assert.match(emblemSvg('Chief AI'), /lion mane/);
  assert.match(emblemSvg('StoryEngine'), /neon book crown/);
  assert.match(emblemSvg('PromptOS'), /emerald cube/);
  assert.match(emblemSvg('Think Tank'), /purple portal/);
  assert.match(read('site/assets/home-world.mjs'), /emblemSvg\(w\.name\)/);
  assert.match(read('site/universe.html'), /data-emblem/);
});
