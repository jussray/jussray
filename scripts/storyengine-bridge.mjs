// Anonymous Juss & Co → StoryEngine bridge. This is runtime/source evidence,
// never account availability, provider identity, checkout, or release approval.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const STORYENGINE_ORIGIN = 'https://storyengine.jussco.company';
const DESTINATION = STORYENGINE_ORIGIN + '/';
const SHA = /^[0-9a-f]{40}$/;
const PERSISTENCE_WITNESS = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function blocked(reason = 'proof_boundary') {
  // Bounded diagnostic category only. Never include provider bodies, URLs, tokens or state witnesses.
  const error = new Error('PUBLIC_STORYENGINE_PROOF_BLOCKED');
  error.reason = reason;
  throw error;
}

export function loadStoryEngineReleasePin(raw = readFileSync(
  new URL('../config/storyengine-release.json', import.meta.url),
  'utf8'
)) {
  let pin;
  try { pin = JSON.parse(raw); } catch { blocked(); }
  if (!pin || pin.schema_version !== 1 ||
      pin.source_repository !== 'jussray/StoryEngine' ||
      pin.origin !== STORYENGINE_ORIGIN ||
      typeof pin.expected_release_sha !== 'string' ||
      !SHA.test(pin.expected_release_sha)) blocked();
  return pin;
}

export function resolveExpectedStoryEngineSha({ override, pin } = {}) {
  const configured = pin || loadStoryEngineReleasePin();
  const requested = String(override ?? '').trim();
  if (!requested) return configured.expected_release_sha;
  if (!SHA.test(requested)) blocked();
  return requested;
}

function selectedCard(document, marker, elementEnd) {
  if (typeof document !== 'string') blocked();
  const index = document.indexOf(marker);
  if (index < 0 || document.indexOf(marker, index + marker.length) >= 0) blocked();
  const start = document.lastIndexOf('<article', index);
  const end = document.indexOf(elementEnd, index);
  if (start < 0 || end < index) blocked();
  return document.slice(start, end + elementEnd.length);
}

export function verifyCompanyStoryEngineSource({ worlds, portfolio, products, sites, portfolioHtml } = {}) {
  const worldItems = worlds?.worlds?.filter(item => item?.name === 'StoryEngine') || [];
  const portfolioItems = portfolio?.projects?.filter(item => item?.slug === 'storyengine') || [];
  if (worldItems.length !== 1 || portfolioItems.length !== 1) blocked();
  const world = worldItems[0], project = portfolioItems[0];
  if (world.repo !== 'jussray/StoryEngine' || world.st !== 'building' ||
      world.label !== 'Public welcome · billing in development' || world.link?.url !== DESTINATION ||
      !/limited access/i.test(world.link?.text || '') ||
      project.name !== 'StoryEngine' || project.link !== DESTINATION ||
      project.publicLabel !== 'Public welcome · billing in development') blocked();

  const product = selectedCard(products, '<h2>StoryEngine</h2>', '</article>');
  const listing = selectedCard(portfolioHtml, 'data-slug="storyengine"', '</article>');
  if (!product.includes('href="' + DESTINATION + '"') ||
      !/Creator software[^<]*Limited access/i.test(product) ||
      !listing.includes('href="' + DESTINATION + '"') ||
      !listing.includes('<span class="state">Public welcome · billing in development</span>')) blocked();
  if (typeof sites !== 'string') blocked();
  const directoryIndex = sites.indexOf('<strong>StoryEngine</strong>');
  if (directoryIndex < 0 || sites.indexOf('<strong>StoryEngine</strong>', directoryIndex + 1) >= 0) blocked();
  const directoryStart = sites.lastIndexOf('<a class="directory-card"', directoryIndex);
  const directoryEnd = sites.indexOf('</a>', directoryIndex);
  const directory = sites.slice(directoryStart, directoryEnd + 4);
  if (directoryStart < 0 || directoryEnd < 0 ||
      !directory.includes('href="' + DESTINATION + '"') ||
      !directory.includes('<span>Limited access</span>')) blocked();

  return { state: 'SOURCE_LINK_PRESENT_LIMITED_ACCESS', origin: STORYENGINE_ORIGIN, releaseVerified: false };
}

export function inspectPublicStoryEngine(health, runtime, { expectedReleaseSha } = {}) {
  if (expectedReleaseSha !== undefined && (typeof expectedReleaseSha !== 'string' || !SHA.test(expectedReleaseSha) || health?.release_sha !== expectedReleaseSha)) blocked('release_mismatch');
  if (!health || !runtime || health.status !== 'ok' ||
      health.service !== 'l99-story-engine' || runtime.service !== 'l99-story-engine' ||
      typeof health.release_sha !== 'string' || !SHA.test(health.release_sha) ||
      health.release_sha !== runtime.release_sha || runtime.runtime_mode !== 'production' ||
      runtime.release_sha_source !== 'railway-git' || runtime.configured_release_sha_matches === false ||
      runtime.state_backend !== 'sqlite' ||
      runtime.persistence_contract !== 'explicit-mounted-path' ||
      typeof runtime.persistence_witness !== 'string' ||
      !PERSISTENCE_WITNESS.test(runtime.persistence_witness)) blocked('runtime_identity');
  // Do not return the persistence witness, provider configuration, or identity details.
  return {
    state: 'PUBLIC_RUNTIME_READBACK',
    origin: STORYENGINE_ORIGIN,
    release_sha: health.release_sha,
    service: 'l99-story-engine',
    state_backend: 'sqlite',
    account_auth_verified: false,
    deployment_sha_attested: false,
    ...(expectedReleaseSha === undefined ? {} : { expected_release_sha_match: true })
  };
}

async function publicJson(path, fetchImpl, timeoutMs) {
  const url = STORYENGINE_ORIGIN + path;
  let response;
  try {
    response = await fetchImpl(url, {
      method: 'GET', redirect: 'error', credentials: 'omit',
      cache: 'no-store', headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch { blocked('network'); }
  if (!response || response.status !== 200) blocked('http_status');
  if (response.redirected === true || (response.url && response.url !== url)) blocked('redirect');
  if (!/^application\/json(?:\s*;|$)/i.test(response.headers?.get?.('content-type') || '')) blocked('content_type');
  try { return await response.json(); } catch { blocked('invalid_json'); }
}

export async function probePublicStoryEngine({ fetchImpl = globalThis.fetch, timeoutMs = 12000, expectedReleaseSha } = {}) {
  if (typeof fetchImpl !== 'function' || !Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 30000) blocked('invalid_probe_options');
  const [health, runtime] = await Promise.all([
    publicJson('/healthz', fetchImpl, timeoutMs),
    publicJson('/runtime-identity', fetchImpl, timeoutMs)
  ]);
  return inspectPublicStoryEngine(health, runtime, { expectedReleaseSha });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length !== 3 || process.argv[2] !== '--live') blocked();
  const expectedReleaseSha = resolveExpectedStoryEngineSha({
    override: process.env.EXPECTED_STORYENGINE_SHA
  });
  probePublicStoryEngine({ expectedReleaseSha })
    .then(result => console.log(JSON.stringify(result)))
    .catch(error => {
      const reason = typeof error?.reason === 'string' && /^[a-z_]+$/.test(error.reason)
        ? error.reason : 'proof_boundary';
      console.error(`PUBLIC_STORYENGINE_PROOF_BLOCKED reason=${reason}`);
      process.exitCode = 1;
    });
}
