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
const storyPinDate = storyPin.verification.observed_at;

test('all public eco labels match verified app state, never ahead of proof', () => {
  assert.equal(byName('JussPay').label, 'Backend deployed · approved offers empty');
  assert.equal(byName('Juss Beautiful Hair').label, 'Storefront deployed · JussPay gated');
  assert.equal(byName("Se'kret Bip").label, 'Pages + Workers deployed · guardian policy blocked');
  assert.equal(byName('Chief AI').label, 'Worker deployed · production ProofMode Playwright skipped');
  assert.equal(byName('Founder Control Room').label, 'Production runtime stale · release blocked');
  assert.equal(byName('Think Tank').label, 'Front door stale · provider pilot disabled');
  assert.equal(byName('StoryEngine').label, 'Production deployed · online');
  assert.equal(byName('StoryEngine').st, 'progress');
  assert.equal(byName('Sync Party').label, 'Main CI green · runtime recheck pending');
  assert.equal(byName('Bip Jr').label, 'Private build · runtime unverified');
  assert.equal(byName('PromptOS').label, 'Main CI green · Pages release blocked');
  assert.equal(byName('SolContinuity').label, 'Building · JussPay adapter source-only');
  assert.equal(byName('Untold Stories').label, 'Private build · runtime unverified');
  assert.equal(byName('SWEATS').label, 'Private build · runtime unverified');
  assert.equal(byName('SleepWealth Agent').label, 'Private source · provenance and CI failing');
  assert.equal(byName('Solwealth').label, 'Private build · runtime unverified');
  assert.equal(byName('Alexa Commerce Engine').label, 'Private build · runtime unverified');
  assert.equal(byName('Ayure').label, 'In development · runtime unverified');
  assert.equal(byName('Mood Board').label, 'Lovable published · analytics and runtime unverified');
  assert.equal(byName('Visual Makeover').label, 'Main CI green · deployment unverified');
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
    + ' is the exact latest observed Railway production deployment (SUCCESS), and both public health and runtime identity endpoints report the same SHA on ' + storyPinDate + '. Railway production is online with 1/1 replica, zero failures in the observed eight-hour window, zero warnings and zero criticals. Nine exact-SHA GitHub workflow runs completed successfully, including Guardrails Playwright and Cloudflare Production Domain Proof. The live homepage HTML, original entrance video and poster match their native source bytes; the original entrance browser checks passed. Private workspace sign-in, paid entitlements and production JussPay delivery remain unverified.'));
  assert.match(storyCard, /private workspace sign-in, paid entitlements and production JussPay delivery remain unverified/i);
  assert.doesNotMatch(storyCard, /service is live|checkout is open|paid access verified/i);
  assert.match(products, /No introductory offer is advertised through this site\./);
  assert.doesNotMatch(products, /\$1\s+(?:trial|first month)/i);
  assert.match(products, /Worker deployed; production ProofMode Playwright skipped\. Paid access remains gated\./);
});

test('JussPay integration is fail-closed on this site', () => {
  const basis = byName('JussPay').evidence.basis;
  assert.match(products, /No live charges are authorized through this site/);
  assert.match(products, /approved product and price catalog is empty/i);
  assert.match(basis, /PAYMENTS_ENABLED=true and STRIPE_LIVE=true, but APPROVED_PLANS is empty/i);
  assert.match(basis, /Production JUSSPAY service bindings exist on the JBH storefront\/private payment controller and Think Tank public front door/i);
  assert.match(basis, /PromptOS Apple sandbox front door binds only to the JussPay candidate Worker/i);
  assert.match(basis, /JBH_LIVE_CHARGES_APPROVED=false/i);
  assert.match(basis, /No live checkout, charge, payout, fulfillment or paid entitlement is proven/i);
  assert.doesNotMatch(products, /RELEASE_SHA|Worker version 173|PAYMENTS_ENABLED=|STRIPE_LIVE=|APPROVED_PLANS=|JBH_FOUNDER_LIVE_APPROVAL|JBH_LIVE_EMERGENCY_STATE|secret binding/i);
  assert.doesNotMatch(products, /href="[^"]*\/checkout|data-payment-token|<form[^>]*payment/i);
  assert.equal(byName('JussPay').link.text, 'Open the JussPay preview');
  assert.equal(byName('JussPay').link.url, 'https://jusspay.jussco.company/');
  assert.doesNotMatch(JSON.stringify(worlds), /\/checkout|stripe\.com|api\/charge/i);
});

test('seven approved records carry dated verified evidence, never readiness', () => {
  const dates = new Map([
    ['JussPay','2026-12-22'],
    ['Juss Beautiful Hair','2026-12-22'],
    ["Se'kret Bip",'2026-12-22'],
    ['Chief AI','2026-12-22'],
    ['Founder Control Room','2026-12-22'],
    ['StoryEngine',storyPin.verification.observed_at],
    ['Sync Party','2026-12-22'],
  ]);
  for (const [name,date] of dates) {
    assert.equal(byName(name).evidence.verifiedAt, date, name);
    assert.ok(byName(name).evidence.status && byName(name).evidence.basis, name);
    assert.doesNotMatch(byName(name).evidence.status, /ready|live-charges|open-orders/);
  }
  const jpayEvidence = byName('JussPay').evidence;
  assert.match(jpayEvidence.basis,/PAYMENTS_ENABLED=true and STRIPE_LIVE=true, but APPROVED_PLANS is empty/i);
  assert.match(jpayEvidence.basis,/INTRODUCTORY_OFFERS_ENABLED=false and LIVE_INTRODUCTORY_OFFERS_ENABLED=false/i);
  assert.match(jpayEvidence.basis,/no-\$1-trial policy remains in force/i);
  assert.match(jpayEvidence.basis,/RELEASE_SHA e8aaf731f1cc2251bfe752f867bc35d402467c3e exactly matching current main/i);
  assert.match(jpayEvidence.basis,/Worker version 173 serves 100% traffic/i);
  assert.match(jpayEvidence.basis,/Production JUSSPAY service bindings exist on the JBH storefront\/private payment controller and Think Tank public front door/i);
  assert.match(jpayEvidence.basis,/FCR, Se'kret Bip, Chief, SolContinuity and StoryEngine have no production JUSSPAY service binding/i);
  assert.match(jpayEvidence.basis,/JBH_LIVE_CHARGES_APPROVED=false/i);
  assert.match(jpayEvidence.basis,/Source-level live authorization fails closed under these gates/i);
  assert.equal(jpayEvidence.status,'checkout-gated-live-approval-missing');
  assert.match(byName('Juss Beautiful Hair').evidence.basis,/JBH_JUSSPAY_LIVE_ENABLED=false, JBH_JUSSPAY_SANDBOX_ENABLED=false and ENABLE_LEGACY_STRIPE_CHECKOUT=false/i);
  const fcrEvidence = byName('Founder Control Room').evidence;
  assert.equal(fcrEvidence.mainSha, '772e674f41371bc803fc17c42a2cbe6e25128fb3');
  assert.match(fcrEvidence.basis, /FCR main is 772e674f41371bc803fc17c42a2cbe6e25128fb3/);
  assert.match(fcrEvidence.basis, /Main Release Provenance failed on exact main/);
  assert.match(fcrEvidence.basis, /production readiness is unverified/);
  assert.match(fcrEvidence.basis, /December 17 API version/);
    assert.equal(byName('StoryEngine').evidence.status,'production-runtime-observed');
  assert.equal(byName('StoryEngine').evidence.mainSha, storyPin.expected_release_sha);
  assert.ok(byName('StoryEngine').evidence.basis.includes(
    'matched both public health and runtime identity endpoints on ' + storyPinDate));
  assert.equal(byName('Sync Party').evidence.status,'runtime-reverification-pending');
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
  assert.ok(story.evidence.basis.includes('matched both public health and runtime identity endpoints on ' + storyPinDate));
  assert.match(story.evidence.basis, /Private workspace sign-in, paid entitlements and production JussPay delivery remain unverified/);
});

test('latest JussPay rollout is reported without promoting checkout', () => {
  const article = products.split('<section').find(item => item.includes('id="product-account-policy"'));
  const basis = byName('JussPay').evidence.basis;
  assert.ok(article);
  assert.match(basis, /RELEASE_SHA e8aaf731f1cc2251bfe752f867bc35d402467c3e/);
  assert.match(basis, /Worker version 173 serves 100% traffic/);
  assert.match(basis, /PAYMENTS_ENABLED=true and STRIPE_LIVE=true, but APPROVED_PLANS is empty/);
  assert.match(basis, /INTRODUCTORY_OFFERS_ENABLED=false and LIVE_INTRODUCTORY_OFFERS_ENABLED=false/);
  assert.match(article, /approved product and price catalog is empty/i);
  assert.match(article, /No live charges are authorized through this site/);
  assert.doesNotMatch(article, /RELEASE_SHA|Worker version 173|PAYMENTS_ENABLED=|STRIPE_LIVE=|APPROVED_PLANS=/);
  assert.equal(byName('JussPay').evidence.status, 'checkout-gated-live-approval-missing');
});

test('Portfolio Universe keeps the same checkout gate without publishing the deployment receipt', () => {
  const evidence = byName('JussPay').evidence;
  const portfolio = JSON.parse(read('site/data/portfolio.json'));
  const projected = portfolio.featuredWorldOverlays.find(item => item.slug === 'jusspay');
  const receipt = 'e8aaf731f1cc2251bfe752f867bc35d402467c3e';
  assert.equal(evidence.mainSha, receipt);
  assert.equal(evidence.latestMergedPr.number, 112);
  assert.ok(evidence.basis.includes('RELEASE_SHA ' + receipt));
  assert.ok(evidence.basis.includes('Worker version 173 serves 100% traffic'));
  assert.doesNotMatch(products, new RegExp(receipt));
  assert.doesNotMatch(products, /Worker version 173|RELEASE_SHA/);
  const map=read('site/portfolio.html');
  for(const copy of [projected.description,map]){
    assert.ok(!copy.includes(receipt));
    assert.ok(!copy.includes('Worker version 173'));
  }
  assert.match(projected.description,/live checkout and paid fulfillment have not been verified/i);
  assert.equal(projected.publicLabel,byName('JussPay').label);
  assert.match(evidence.basis, /receipt.*entitlement|entitlement.*receipt/i);
  assert.equal(evidence.label, 'Backend deployed · checkout gated');
});

test('no public overclaim strings remain (2026-12-20 lane 2)', () => {
  assert.doesNotMatch(read('site/data/worlds.json'), /Shop the store/);
  assert.doesNotMatch(read('site/data/portfolio.json'), /Published build/);
});

// Founder-approved first-month terms do not establish an active checkout.
// Preserve account eligibility, dated provider evidence and checkout gates.
function assertApprovedOfferPending(readme, publicSite, paymentEvidence) {
  assert.match(readme, /^Each Juss & Co product is independently governed; availability is confirmed product by product\. A one-time \$1 first-month offer is founder-approved for eligible first-time accounts on approved products; availability remains pending product-specific founder-approved launch and verified billing\. This profile does not collect payments or establish live checkout\.$/m);
  assert.doesNotMatch(readme, /(?:require a \$1 first month|\$1 (?:first[- ]month )?(?:trial|offer) (?:is )?(?:live|active|available now)|checkout (?:is )?open|\$1 first[- ]month trial and introductory offer is authorized and coming soon)/i);
  assert.match(publicSite, /No introductory offer is advertised through this site\./);
  assert.match(publicSite, /No live charges are authorized through this site/);
  assert.match(publicSite, /approved product and price catalog is empty/i);
  assert.doesNotMatch(publicSite, /href="[^"]*\/checkout|data-payment-token|<form[^>]*payment/i);
  assert.equal(paymentEvidence.status, 'checkout-gated-live-approval-missing');
  assert.match(paymentEvidence.basis, /APPROVED_PLANS is empty/i);
  assert.match(paymentEvidence.basis, /INTRODUCTORY_OFFERS_ENABLED=false and LIVE_INTRODUCTORY_OFFERS_ENABLED=false/);
}

test('approved eligible first-month offer is distinct from live checkout', () => {
  assertApprovedOfferPending(read('README.md'), products, byName('JussPay').evidence);
});

test('approved offer policy rejects unsupported activation, eligibility expansion and live checkout evidence', () => {
  const readme = read('README.md');
  const evidence = byName('JussPay').evidence;
  for (const modified of [
    readme.replace('is founder-approved for eligible first-time accounts on approved products; availability remains pending product-specific founder-approved launch and verified billing', 'and introductory offer is authorized and coming soon'),
    readme.replace('is founder-approved for eligible first-time accounts on approved products; availability remains pending product-specific founder-approved launch and verified billing', 'is live and available now'),
    readme.replace('eligible first-time accounts on approved products', 'all accounts on all products'),
    readme.replace('A one-time $1 first-month offer', 'A recurring $1 offer'),
    readme + '\nA $1 first-month trial and introductory offer is authorized and coming soon.',
    readme + '\nA $1 first-month trial is available now.',
    readme + '\nYou require a $1 first month.',
    readme + '\nCheckout is open.',
  ]) assert.throws(() => assertApprovedOfferPending(modified, products, evidence));
  assert.throws(() => assertApprovedOfferPending(readme, products + '<a href="/checkout">Buy</a>', evidence));
  assert.throws(() => assertApprovedOfferPending(readme, products, {...evidence, status: 'live-checkout'}));
  assert.throws(() => assertApprovedOfferPending(readme, products, {
    ...evidence, basis: evidence.basis.replace('LIVE_INTRODUCTORY_OFFERS_ENABLED=false', 'LIVE_INTRODUCTORY_OFFERS_ENABLED=true'),
  }));
});

// Recurrence guard (2026-12-22 lane1): eco copy must match witnessed doors.
// ayure.us answered 200 while the portfolio claimed no front door; the Aegis
// card linked a hostname with no DNS record. Dead doors are text, not links.
test('eco doors match witnessed live state (Ayure live, Aegis not a dead link)', () => {
  const data = JSON.parse(read('site/data/portfolio.json'));
  const project = data.projects.find(p => p.slug === 'ayure');
  assert.equal(project.link, 'https://www.ayure.us/');
  assert.equal(project.publicLabel, 'In development · runtime unverified');
  const portfolio = read('site/portfolio.html');
  const ayure = portfolio.slice(portfolio.indexOf('data-slug="ayure"'));
  const ayureCard = ayure.slice(0, ayure.indexOf('</article>'));
  assert.match(ayureCard, /href="https:\/\/www\.ayure\.us\//);
  assert.doesNotMatch(ayureCard, /No public front door yet/);
  const sites = read('site/sites.html');
  assert.doesNotMatch(sites, /href="https:\/\/aegis\.foundercontrolroom\.org/);
  assert.match(sites, /<code>aegis\.foundercontrolroom\.org<\/code>/);
  assert.match(sites, /href="https:\/\/junglejinx\.jussco\.company\//);
  assert.match(sites, /href="https:\/\/lumora\.jussco\.company\//);
});
