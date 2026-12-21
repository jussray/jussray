// Recurrence guard (2026-12-15): eco/product cards must carry honest app
// state. A card may only upgrade its claim when the underlying proof exists;
// JussPay stays checkout-gated (preview only, no approved plans) until entitlement
// and checkout proof pass.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const worlds = JSON.parse(read('site/data/worlds.json')).worlds;
const byName = n => worlds.find(w => w.name === n);
const products = read('site/products.html');
const storyPin = JSON.parse(read('config/storyengine-release.json'));
const storyPinDate = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' })
  .format(new Date(storyPin.verification.observed_at + 'T00:00:00Z'));

test('all public eco labels match verified app state, never ahead of proof', () => {
  assert.equal(byName('JussPay').label, 'Backend deployed · checkout gated');
  assert.equal(byName('Juss Beautiful Hair').label, 'Storefront deployed · JussPay gated');
  assert.equal(byName("Se'kret Bip").label, 'Safety gate blocked · guardian verification');
  assert.equal(byName('Chief AI').label, 'Worker deployed · production ProofMode Playwright skipped');
  assert.equal(byName('Founder Control Room').label, 'Production runtime stale · release blocked');
  assert.equal(byName('Think Tank').label, 'Production service sleeping · paid access gated');
  assert.equal(byName('StoryEngine').label, 'Production deployed · sleep-on-idle');
  assert.equal(byName('StoryEngine').st, 'progress');
  assert.equal(byName('Sync Party').label, 'Live');
  assert.equal(byName('Bip Jr').label, 'Private build · runtime unverified');
  assert.equal(byName('PromptOS').label, 'Building · access gate blocked');
  assert.equal(byName('SolContinuity').label, 'Building · JussPay adapter source-only');
  assert.equal(byName('Untold Stories').label, 'Private build · runtime unverified');
  assert.equal(byName('SWEATS').label, 'Private build · runtime unverified');
  assert.equal(byName('SleepWealth Agent').label, 'Private build · runtime unverified');
  assert.equal(byName('Solwealth').label, 'Private build · runtime unverified');
  assert.equal(byName('Alexa Commerce Engine').label, 'Private build · runtime unverified');
  assert.equal(byName('Ayure').label, 'In development · runtime unverified');
  assert.equal(byName('Mood Board').label, 'Opening soon');
  assert.equal(byName('Visual Makeover').label, 'Opening soon');
});

test('FCR directory projects the founder-declared label without changing its release status', () => {
  const project = JSON.parse(read('site/data/portfolio.json')).projects.find(p => p.slug === 'founder-control-room');
  const label = byName('Founder Control Room').label;
  assert.equal(project.publicLabel, label);
  assert.match(label, /Production runtime stale/);
  assert.match(project.description, /production release is not yet verified/i);
  assert.doesNotMatch(project.description, /active version|[a-f0-9]{40}/i);
  const directory = read('site/portfolio.html');
  const start = directory.indexOf('data-slug="founder-control-room"');
  assert.ok(start >= 0);
  const card = directory.slice(start, directory.indexOf('</article>', start));
  assert.ok(card.includes('<span class="state">' + label + '</span>'));
});

test('product cards state gated/verified truth in copy', () => {
  assert.match(products, /Ordering is not yet open — checkout stays gated until verified/);
  const storyCard = products.match(/<article\b[^>]*>(?:(?!<\/article>)[\s\S])*?<h2>StoryEngine<\/h2>[\s\S]*?<\/article>/)?.[0] ?? '';
  assert.equal(byName('StoryEngine').evidence.status, 'production-runtime-observed');
  assert.match(storyPin.expected_release_sha, /^[0-9a-f]{40}$/);
  assert.ok(storyCard.includes('StoryEngine main ' + storyPin.expected_release_sha
    + ' matched both public health and runtime identity endpoints on ' + storyPinDate));
  assert.match(storyCard, /private workspace sign-in, paid entitlements and production JussPay delivery remain unverified/i);
  assert.doesNotMatch(storyCard, /service is live|checkout is open|paid access verified/i);
  assert.match(products, /No introductory offer is advertised through this site\./);
  assert.doesNotMatch(products, /\$1\s+(?:trial|first month)/i);
  assert.match(products, /Worker deployed; production ProofMode Playwright skipped\. Paid access remains gated\./);
});

test('JussPay integration is fail-closed on this site', () => {
  assert.match(products, /No live charges are authorized through this site/);
  assert.match(products, /Core Stripe acceptance, payments, introductory offers and PromptOS production billing switches are off in the serving version/i);
  assert.match(byName('JussPay').evidence.basis, /Production JUSSPAY service bindings exist on the JBH storefront\/private payment controller and Think Tank public front door/i);
  assert.match(products, /APPROVED_PLANS is empty/i);
  assert.match(products, /JussPay's JBH_STRIPE_LIVE flag is on/i);
  assert.match(products, /JBH_LIVE_CHARGES_APPROVED is false/i);
  assert.match(products, /JBH_FOUNDER_LIVE_APPROVAL and JBH_LIVE_EMERGENCY_STATE secret bindings are absent/i);
  assert.match(byName('JussPay').evidence.basis, /PromptOS Apple sandbox front door binds only to the JussPay candidate Worker/i);
  assert.doesNotMatch(products, /JussPay's JBH_STRIPE_LIVE flag is false/i);
  assert.doesNotMatch(products, /href="[^"]*\/checkout|data-payment-token|<form[^>]*payment/i);
  // Preview link only: the sole JussPay destination is the design preview,
  // and no card/world entry carries a checkout or charge endpoint.
  assert.equal(byName('JussPay').link.text, 'Open the JussPay preview');
  assert.equal(byName('JussPay').link.url, 'https://jusspay.jussco.company/');
  assert.doesNotMatch(JSON.stringify(worlds), /https?:[^\" ]*\/checkout|stripe\.com|api\/charge/i);
});

test('seven approved records carry dated verified evidence, never readiness', () => {
  const dates = new Map([
    ['JussPay','2026-12-20'],
    ['Juss Beautiful Hair','2026-12-19'],
    ["Se'kret Bip",'2026-12-19'],
    ['Chief AI','2026-12-19'],
    ['Founder Control Room','2026-12-20'],
    ['StoryEngine',storyPin.verification.observed_at],
    ['Sync Party','2026-12-19'],
  ]);
  for (const [name,date] of dates) {
    assert.equal(byName(name).evidence.verifiedAt, date, name);
    assert.ok(byName(name).evidence.status && byName(name).evidence.basis, name);
    assert.doesNotMatch(byName(name).evidence.status, /ready|live-charges|open-orders/);
  }
  assert.match(byName('JussPay').evidence.basis,/Core Stripe acceptance, payments, introductory offers and PromptOS production billing switches are off in the serving version/i);
  assert.match(byName('JussPay').evidence.basis,/APPROVED_PLANS is empty/i);
  assert.match(byName('JussPay').evidence.basis,/matching checked-in defaults/i);
  assert.match(byName('JussPay').evidence.basis,/JBH_STRIPE_LIVE=true and JBH_ORDERS_ENABLED=true, (?:but|while) JBH_LIVE_CHARGES_APPROVED=false/i);
  assert.match(byName('Juss Beautiful Hair').evidence.basis,/JBH_STRIPE_LIVE=true and JBH_ORDERS_ENABLED=true, but JBH_LIVE_CHARGES_APPROVED=false/i);
  assert.match(byName('JussPay').evidence.basis,/JBH_FOUNDER_LIVE_APPROVAL and JBH_LIVE_EMERGENCY_STATE secret bindings are absent/i);
  assert.match(byName('Juss Beautiful Hair').evidence.basis,/JBH_JUSSPAY_LIVE_ENABLED=false, JBH_JUSSPAY_SANDBOX_ENABLED=false and ENABLE_LEGACY_STRIPE_CHECKOUT=false/i);
  assert.match(byName('Juss Beautiful Hair').evidence.basis,/No customer checkout, order, charge, payout, fulfillment or paid entitlement is proven/i);
  assert.equal(byName('JussPay').evidence.status,'checkout-gated-live-approval-missing');
  assert.match(byName('JussPay').evidence.basis,/no live checkout, charge, payout, fulfillment or paid entitlement is proven/i);
  assert.match(byName('JussPay').evidence.basis,/RELEASE_SHA f30581d8747073e85ab938a894180c765f6816dc exactly matching current main/i);
  assert.match(byName('JussPay').evidence.basis,/Source-level live authorization fails closed under these gates/i);
  
  assert.match(byName('JussPay').evidence.basis,/RELEASE_SHA f30581d8747073e85ab938a894180c765f6816dc exactly matching current main/);
  assert.match(byName('JussPay').evidence.basis,/Worker version 3c8f56ee-1d81-4591-8df6-5f47bd1e4fe3 serves 100% traffic/);
  assert.match(byName('JussPay').evidence.basis,/Production JUSSPAY service bindings exist on the JBH storefront\/private payment controller and Think Tank public front door/i);
  assert.match(byName('JussPay').evidence.basis,/FCR, Se'kret Bip, Chief, SolContinuity and StoryEngine have no production JUSSPAY service binding/i);
  assert.match(byName('PromptOS').evidence.basis,/PromptOS Apple sandbox front door binds to the JussPay Apple candidate Worker only/);
  assert.match(byName('PromptOS').evidence.basis,/no-\$1-trial policy/);
  assert.match(byName('SolContinuity').evidence.basis,/source-only classifier over synthetic fixtures/);
  assert.match(byName('SolContinuity').evidence.basis,/no-\$1-trial policy/);
  const fcrEvidence = byName('Founder Control Room').evidence;
  assert.equal(fcrEvidence.mainSha, '249f27ad87f07ea96ba9295b91579216e7fb1be6');
  assert.match(fcrEvidence.basis, /FCR main is 249f27ad87f07ea96ba9295b91579216e7fb1be6/);
  assert.match(fcrEvidence.basis, /Playwright E2E and Main Release Provenance failed/);
  assert.match(fcrEvidence.basis, /December 17 API version/);
  assert.match(byName('Founder Control Room').evidence.basis,/556 blockers/);
  assert.match(byName('Founder Control Room').evidence.basis,/Fastlane PR #1388/);
  assert.equal(byName('StoryEngine').evidence.status,'production-runtime-observed');
  assert.equal(byName('StoryEngine').evidence.mainSha, storyPin.expected_release_sha);
  assert.ok(byName('StoryEngine').evidence.basis.includes(
    'matched both public health and runtime identity endpoints on ' + storyPinDate));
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


test('portfolio cards report customer-visible limits without internal diagnostics', () => {
  const projects = JSON.parse(read('site/data/portfolio.json')).projects;
  const bySlug = slug => projects.find(project => project.slug === slug);
  assert.match(bySlug('founder-control-room').description, /production release is not yet verified/i);
  assert.match(bySlug('chief-ai-machine').description, /paid access is not yet available/i);
  assert.match(bySlug('storyengine').description, /signed-in creation and saving have not been independently verified/i);
  assert.match(bySlug('sekret-bip').description, /guardian verification remains a release requirement/i);
  assert.match(bySlug('juss-beautiful-hair').description, /No items are currently available to order; checkout has not opened/i);
  for(const p of projects) assert.doesNotMatch(p.description,/api_key|worker version|service binding|[a-f0-9]{40}/i);
  const story = worlds.find(world => world.name === 'StoryEngine');
  assert.ok(story.evidence.basis.includes('StoryEngine main commit ' + storyPin.expected_release_sha));
  assert.match(story.evidence.basis, /Private workspace sign-in, paid entitlements and production JussPay delivery remain unverified/);
});

test('latest JussPay rollout is reported without promoting checkout', () => {
  const article = products.split('<section').find(item => item.includes('id="product-account-policy"'));
  const basis = byName('JussPay').evidence.basis;
  assert.ok(article);
  for (const value of [article, basis]) {
    assert.match(value, /RELEASE_SHA f30581d8747073e85ab938a894180c765f6816dc/);
    assert.match(value, /3c8f56ee-1d81-4591-8df6-5f47bd1e4fe3/);
    for (const flag of ['PAYMENTS_ENABLED','STRIPE_LIVE','INTRODUCTORY_OFFERS_ENABLED','LIVE_INTRODUCTORY_OFFERS_ENABLED','PROMPTOS_SITE_BILLING_ENABLED']) {
      assert.match(value, new RegExp('\\b'+flag+'=false\\b'));
      assert.doesNotMatch(value, new RegExp('\\b'+flag+'=true\\b'));
    }
  }
  assert.equal(byName('JussPay').evidence.status, 'checkout-gated-live-approval-missing');
});

test('Portfolio Universe keeps the same checkout gate without publishing the deployment receipt', () => {
  const evidence = byName('JussPay').evidence;
  const portfolio = JSON.parse(read('site/data/portfolio.json'));
  const projected = portfolio.featuredWorldOverlays.find(item => item.slug === 'jusspay');
  const receipt = 'f30581d8747073e85ab938a894180c765f6816dc';
  const version = '3c8f56ee-1d81-4591-8df6-5f47bd1e4fe3';
  assert.equal(evidence.mainSha, receipt);
  assert.equal(evidence.latestMergedPr.number, 108);
  for (const surface of [evidence.basis, products]) {
    assert.ok(surface?.includes('RELEASE_SHA ' + receipt));
    assert.ok(surface?.includes('Worker version ' + version));
  }
  const map=read('site/portfolio.html');
  for(const copy of [projected.description,map]){
    assert.ok(!copy.includes(receipt));
    assert.ok(!copy.includes(version));
  }
  assert.match(projected.description,/live checkout and paid fulfillment have not been verified/i);
  assert.equal(projected.publicLabel,byName('JussPay').label);
  assert.match(evidence.basis, /receipt.*entitlement|entitlement.*receipt/i);
  assert.equal(byName('JussPay').label, 'Backend deployed · checkout gated');
});

test('no public overclaim strings remain (2026-12-20 lane 2)', () => {
  assert.doesNotMatch(read('site/data/worlds.json'), /Shop the store/);
  assert.doesNotMatch(read('site/data/portfolio.json'), /Published build/);
});

test('JussCo public payment policy does not advertise an unauthorized $1 introductory offer', () => {
  const readme = read('README.md');
  assert.match(readme, /no \$1 first-month trial or introductory offer is authorized/i);
  assert.doesNotMatch(readme, /require a \$1 first month/i);
});
