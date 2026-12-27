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
  assert.equal(storyEngine.evidence.status, 'production-runtime-observed');
  assert.match(storyEngine.evidence.basis, /matched both public health and runtime identity endpoints/);
  assert.match(storyEngine.evidence.basis, /Private workspace sign-in, paid entitlements and production JussPay delivery remain unverified/);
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
  assert.equal(pin.expected_release_sha, '1e9fb4f4dba2e761e1025c7e98d8e15684d70183');
  assert.equal(pin.source_repository, 'jussray/StoryEngine');
  assert.equal(pin.claims.public_runtime_exact_release_verified, true);
  assert.equal(pin.claims.cloudflare_homepage_html_parity_verified, true);
  assert.equal(pin.verification.workflow, 'Railway production deployment and anonymous health/runtime identity readback matched the exact GitHub main SHA');
  assert.equal(pin.verification.observed_at, '2026-12-27');
  // Exact HTML/media bytes and current runtime are verified; neither owner pixel acceptance nor customer auth or client delivery is inferred.
  assert.equal(pin.verification.homepage_html.native_git_blob_sha, '787a69e33812d60b964dedcbb12e57d665b4e735');
  assert.equal(pin.verification.entrance_video.sha256, '2b49c39e2df2ca8cac36e4bd2985198d13b746c7d33d72e5df27dd317e5abc4d');
  assert.equal(pin.verification.poster.native_git_blob_sha, '39286810ab7586836fca5262a03a0db990107bf5');
  assert.equal(pin.verification.production_domain_proof_run, 52057867502);
  assert.equal(pin.verification.exact_main_workflows_passed, 9);
  assert.equal(pin.claims.owner_visual_acceptance_verified, false);
  assert.equal(pin.claims.client_review_copy_delivery_verified, false);
  assert.equal(pin.claims.account_auth_verified, false);
  assert.equal(pin.claims.provider_deployment_attested_by_jussco, false);
});


test('superseded production identities cannot satisfy the refreshed observed release pin', () => {
  const expectedReleaseSha = loadStoryEngineReleasePin().expected_release_sha;
  const previous = 'c080d5ab34b290db902ed1bb39715de24cabb72f';
  assert.throws(() => inspectPublicStoryEngine(
    { ...health, release_sha: previous }, { ...runtime, release_sha: previous }, { expectedReleaseSha }
  ), /PUBLIC_STORYENGINE_PROOF_BLOCKED/);
  assert.equal(inspectPublicStoryEngine(
    { ...health, release_sha: expectedReleaseSha }, { ...runtime, release_sha: expectedReleaseSha }, { expectedReleaseSha }
  ).expected_release_sha_match, true);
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

test('public labels stay stable and the source bridge rejects stale card identity', () => {
  const worlds = JSON.parse(source('site/data/worlds.json'));
  const portfolio = JSON.parse(source('site/data/portfolio.json'));
  const story = worlds.worlds.find(item => item.name === 'StoryEngine');
  const project = portfolio.projects.find(item => item.slug === 'storyengine');
  const input = { worlds, portfolio, products: source('site/products.html'),
    sites: source('site/sites.html'), portfolioHtml: source('site/portfolio.html') };
  assert.equal(story.label, 'Production deployed · online');
  assert.equal(project.publicLabel, story.label);
  assert.doesNotThrow(() => verifyCompanyStoryEngineSource(input));
  story.evidence.mainSha = '9079ad18c7e0df6320cbdae3c6cf37822204143c';
  assert.throws(() => verifyCompanyStoryEngineSource(input), /PUBLIC_STORYENGINE_PROOF_BLOCKED/);
});

test('fresh receipt rejects mismatched live/native bytes, stale visual acceptance and fabricated account authority', () => {
  const current=loadStoryEngineReleasePin();
  for (const edit of [
    {...current, verification:{...current.verification,observed_at:'2026-02-31'}},
    {...current, verification:{...current.verification,entrance_video:{...current.verification.entrance_video,public_git_blob_sha:'a'.repeat(40)}}},
    {...current, verification:{...current.verification,poster:{...current.verification.poster,sha256:'missing'}}},
    {...current, verification:{...current.verification,exact_main_workflows_passed:8}},
    {...current, claims:{...current.claims,account_auth_verified:true}},
    {...current, claims:{...current.claims,owner_visual_acceptance_verified:true}},
    {...current, claims:{...current.claims,client_review_copy_delivery_verified:true}}
  ]) assert.throws(()=>loadStoryEngineReleasePin(JSON.stringify(edit)),/PUBLIC_STORYENGINE_PROOF_BLOCKED/);
});
