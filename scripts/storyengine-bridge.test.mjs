import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  STORYENGINE_ORIGIN,
  loadStoryEngineReleasePin,
  resolveExpectedStoryEngineSha,
  verifyCompanyStoryEngineSource,
  inspectPublicStoryEngine,
  probePublicStoryEngine
} from './storyengine-bridge.mjs';

const source = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const release = 'a'.repeat(40);
const health = { status: 'ok', service: 'l99-story-engine', release_sha: release };
const runtime = {
  service: 'l99-story-engine', release_sha: release, runtime_mode: 'production',
  release_sha_source: 'railway-git', state_backend: 'sqlite',
  persistence_contract: 'explicit-mounted-path', persistence_witness: '123e4567-e89b-42d3-a456-426614174000'
};

test('Juss & Co cross-links StoryEngine at the single canonical destination without claiming open signup', () => {
  const worlds = JSON.parse(source('site/data/worlds.json'));
  const storyEngine = worlds.worlds.find(item => item.name === 'StoryEngine');
  assert.equal(storyEngine.evidence.status, 'production-runtime-sleeping');
  assert.match(storyEngine.evidence.basis, /state SLEEPING/);
  assert.match(storyEngine.evidence.basis, /sleep-on-idle enabled, no pending work or reported deployment failure/);
  assert.match(storyEngine.evidence.basis, /last exact-main production-domain Playwright proof passed for this deployment on 2026-12-19 \(run 50480947605\)/);
  const result = verifyCompanyStoryEngineSource({
    worlds,
    portfolio: JSON.parse(source('site/data/portfolio.json')),
    products: source('site/products.html'),
    sites: source('site/sites.html'),
    portfolioHtml: source('site/portfolio.html')
  });
  assert.deepEqual(result, {
    state: 'SOURCE_LINK_PRESENT_LIMITED_ACCESS',
    origin: STORYENGINE_ORIGIN,
    releaseVerified: false
  });
});

test('published health and runtime identities agree without claiming account readiness or disclosing persistence witness', () => {
  const result = inspectPublicStoryEngine(health, runtime);
  assert.deepEqual(result, {
    state: 'PUBLIC_RUNTIME_READBACK',
    origin: STORYENGINE_ORIGIN,
    release_sha: release,
    service: 'l99-story-engine',
    state_backend: 'sqlite',
    account_auth_verified: false,
    deployment_sha_attested: false
  });
  assert.equal(JSON.stringify(result).includes('123e4567-e89b-42d3-a456-426614174000'), false);
});

test('different SHAs, absent SHA, wrong service, development mode and nonpersistent state fail closed', () => {
  for (const [h, r] of [
    [{ ...health, release_sha: 'b'.repeat(40) }, runtime],
    [{ ...health, release_sha: 'development' }, runtime],
    [{ ...health, status: 'error' }, runtime],
    [health, { ...runtime, service: 'other-product' }],
    [health, { ...runtime, runtime_mode: 'development' }],
    [health, { ...runtime, state_backend: 'memory' }],
    [health, { ...runtime, persistence_contract: 'repo-local' }],
    [health, { ...runtime, persistence_witness: undefined }],
    [health, { ...runtime, persistence_witness: 'not-a-uuid' }],
    [health, { ...runtime, persistence_witness: '00000000-0000-0000-0000-000000000000' }]
  ]) assert.throws(() => inspectPublicStoryEngine(h, r), /PUBLIC_STORYENGINE_PROOF_BLOCKED/);
});

test('live probe requests exactly two public JSON URLs without credentials or redirect following', async () => {
  const requests = [];
  const response = (url, payload) => {
    const result = new Response(JSON.stringify(payload), {
      status: 200, headers: { 'content-type': 'application/json; charset=utf-8' }
    });
    Object.defineProperty(result, 'url', { value: url });
    return result;
  };
  const result = await probePublicStoryEngine({
    fetchImpl: async (url, init) => {
      requests.push({ url, init });
      return response(url, url.endsWith('/healthz') ? health : runtime);
    }
  });
  assert.equal(result.release_sha, release);
  assert.deepEqual(requests.map(x => x.url), [
    STORYENGINE_ORIGIN + '/healthz', STORYENGINE_ORIGIN + '/runtime-identity'
  ]);
  for (const { init } of requests) {
    assert.equal(init.redirect, 'error');
    assert.equal(init.credentials, 'omit');
    assert.equal(init.cache, 'no-store');
    assert.equal(init.headers.Accept, 'application/json');
    assert.equal('Authorization' in init.headers, false);
  }
});

test('HTTP 200 challenge HTML, redirects and mismatched observed host are not public proof', async () => {
  for (const makeResponse of [
    url => new Response('<html>Just a moment</html>', { status: 200, headers: { 'content-type': 'text/html' } }),
    url => new Response('', { status: 302, headers: { location: 'https://other.example/' } }),
    url => {
      const r = Response.json(health);
      Object.defineProperty(r, 'url', { value: 'https://other.example/healthz' });
      return r;
    }
  ]) {
    await assert.rejects(() => probePublicStoryEngine({ fetchImpl: async url => makeResponse(url) }),
      /PUBLIC_STORYENGINE_PROOF_BLOCKED/);
  }
});


test('an explicit expected release must match both public identities; it is not provider attestation', () => {
  const result = inspectPublicStoryEngine(health, runtime, { expectedReleaseSha: release });
  assert.equal(result.expected_release_sha_match, true);
  assert.equal(result.deployment_sha_attested, false);
  assert.equal(result.account_auth_verified, false);
  assert.throws(() => inspectPublicStoryEngine(health, runtime, { expectedReleaseSha: 'b'.repeat(40) }), /PUBLIC_STORYENGINE_PROOF_BLOCKED/);
  assert.throws(() => inspectPublicStoryEngine(health, runtime, { expectedReleaseSha: 'main' }), /PUBLIC_STORYENGINE_PROOF_BLOCKED/);
});

test('a pinned release mismatch fails the live bridge even when both endpoints agree', async () => {
  await assert.rejects(() => probePublicStoryEngine({
    expectedReleaseSha: 'b'.repeat(40),
    fetchImpl: async url => {
      const result = Response.json(url.endsWith('/healthz') ? health : runtime);
      Object.defineProperty(result, 'url', { value: url });
      return result;
    }
  }), /PUBLIC_STORYENGINE_PROOF_BLOCKED/);
});


test('committed StoryEngine release pin tracks exact production runtime while keeping account access unverified', () => {
  const pin = JSON.parse(source('config/storyengine-release.json'));
  assert.equal(pin.schema_version, 1);
  assert.equal(pin.origin, STORYENGINE_ORIGIN);
  assert.equal(pin.expected_release_sha, '9079ad18c7e0df6320cbdae3c6cf37822204143c');
  assert.equal(pin.source_repository, 'jussray/StoryEngine');
  assert.equal(pin.claims.public_runtime_exact_release_verified, true);
  assert.equal(pin.claims.cloudflare_homepage_html_parity_verified, true);
  assert.equal(pin.verification.workflow, 'Railway deployment metadata plus production-domain Playwright; exact runtime SHA matched');
  assert.equal(pin.verification.observed_at, '2026-12-19');
  // Exact production runtime SHA is verified; account authentication remains unverified.
  assert.equal(pin.claims.cloudflare_homepage_html_parity_verified, true);
  assert.equal(pin.claims.account_auth_verified, false);
  assert.equal(pin.claims.provider_deployment_attested_by_jussco, false);
});


test('release pin loader and resolver fail closed on malformed or drifted pins', () => {
  const current = loadStoryEngineReleasePin(source('config/storyengine-release.json'));
  assert.equal(resolveExpectedStoryEngineSha({ pin: current }), current.expected_release_sha);
  assert.equal(
    resolveExpectedStoryEngineSha({ pin: current, override: 'b'.repeat(40) }),
    'b'.repeat(40)
  );
  assert.throws(
    () => resolveExpectedStoryEngineSha({ pin: current, override: 'main' }),
    /PUBLIC_STORYENGINE_PROOF_BLOCKED/
  );
  assert.throws(
    () => loadStoryEngineReleasePin(JSON.stringify({ ...current, origin: 'https://example.com' })),
    /PUBLIC_STORYENGINE_PROOF_BLOCKED/
  );
  assert.throws(
    () => loadStoryEngineReleasePin('{not-json'),
    /PUBLIC_STORYENGINE_PROOF_BLOCKED/
  );
});

test('public bridge rejects matching hashes without consistent Railway-native release identity', () => {
  const result = inspectPublicStoryEngine(health, runtime, { expectedReleaseSha: release });
  assert.equal(result.expected_release_sha_match, true);
  assert.equal(result.account_auth_verified, false);
  assert.equal(result.deployment_sha_attested, false);
  for (const change of [
    { release_sha_source: 'configured' },
    { release_sha_source: undefined },
    { configured_release_sha_matches: false }
  ]) {
    assert.throws(() => inspectPublicStoryEngine(health, { ...runtime, ...change }, { expectedReleaseSha: release }), /PUBLIC_STORYENGINE_PROOF_BLOCKED/);
  }
});

test('sleep-on-idle keeps the public StoryEngine label stable across wake transitions', () => {
  const worlds = JSON.parse(source('site/data/worlds.json'));
  const portfolio = JSON.parse(source('site/data/portfolio.json'));
  const story = worlds.worlds.find(item => item.name === 'StoryEngine');
  const project = portfolio.projects.find(item => item.slug === 'storyengine');
  const pinnedSha = '9079ad18c7e0df6320cbdae3c6cf37822204143c';
  const onlineEvidence = 'Railway production reports StoryEngine deployed on main release ' + pinnedSha + ' with sleep-on-idle enabled; latest Railway state is ONLINE with one running replica. Exact-main production-domain Playwright passed for this deployment (run 50480947605). Current private workspace sign-in, paid entitlements and production JussPay delivery remain unverified.';
  story.evidence.status = 'production-runtime-online';
  story.evidence.basis = 'Railway production environment readback reports state ONLINE, one running replica; main commit ' + pinnedSha + '; sleep-on-idle enabled.';
  const products = source('site/products.html').replace("Railway production reports StoryEngine deployed on main release 9079ad18c7e0df6320cbdae3c6cf37822204143c with sleep-on-idle enabled; latest Railway state is SLEEPING after idle scaling, not a reported deployment failure. Exact-main production-domain Playwright passed earlier for this deployment (run 50480947605). Current wake/availability, private workspace sign-in, paid entitlements and production JussPay delivery remain unverified.", onlineEvidence);
  assert.equal(story.label, 'Production deployed · sleep-on-idle');
  assert.equal(project.publicLabel, 'Production deployed · sleep-on-idle');
  assert.doesNotThrow(() => verifyCompanyStoryEngineSource({
    worlds, portfolio, products, sites: source('site/sites.html'), portfolioHtml: source('site/portfolio.html')
  }));
});
