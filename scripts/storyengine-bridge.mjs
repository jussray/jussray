// Anonymous Juss & Co → StoryEngine bridge. This is runtime/source evidence,
// never account availability, provider identity, checkout, or release approval.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const STORYENGINE_ORIGIN = 'https://storyengine.jussco.company';
const DESTINATION = STORYENGINE_ORIGIN + '/';
const SHA = /^[0-9a-f]{40}$/;
const PERSISTENCE_WITNESS = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function blocked() {
  throw new Error('PUBLIC_STORYENGINE_PROOF_BLOCKED');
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
  const v = pin.verification, claims = pin.claims;
  const observed = v?.observed_at;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(observed || '') ||
      !Number.isFinite(Date.parse(observed)) || new Date(observed).toISOString().slice(0,10) !== observed ||
      claims?.public_runtime_exact_release_verified !== true || claims.account_auth_verified !== false ||
      claims.provider_deployment_attested_by_jussco !== false) blocked();
  const h = v.railway_health;
  if (h?.state !== 'online' || ![h.running,h.total,h.recent_failures,h.lookback_hours,h.warnings,h.criticals].every(n => Number.isSafeInteger(n) && n >= 0) ||
      h.running < 1 || h.running > h.total || h.lookback_hours < 1 ||
      v.exact_main_workflows_passed !== 9 ||
      ![v.production_domain_proof_run,v.guardrails_playwright_run,v.control_room_test_ledger_run].every(n=>Number.isSafeInteger(n)&&n>0)) blocked();
  // HTML/media byte parity is not visual approval. The source receipt binds
  // both observations to the same native object identifier; it does not itself probe a provider.
  if (claims.cloudflare_homepage_html_parity_verified !== true ||
      claims.owner_visual_acceptance_verified !== false || claims.client_review_copy_delivery_verified !== false) blocked();
  for (const item of [v.homepage_html,v.entrance_video,v.poster]) {
    if (typeof item?.native_git_blob_sha !== 'string' || !SHA.test(item.native_git_blob_sha) ||
        item.public_git_blob_sha !== item.native_git_blob_sha) blocked();
  }
  for (const item of [v.entrance_video,v.poster]) {
    if (typeof item.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(item.sha256) || !Number.isSafeInteger(item.bytes) || item.bytes<=0) blocked();
  }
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

function railwayHealthCopy(pin) {
  const h = pin.verification.railway_health;
  const count = n => n === 0 ? 'zero' : String(n);
  const window = h.lookback_hours === 8 ? 'eight-hour' : h.lookback_hours + '-hour';
  return 'Railway production is online with ' + h.running + '/' + h.total + ' replica' +
    (h.total === 1 ? '' : 's') + ', ' + count(h.recent_failures) +
    ' failures in the observed ' + window + ' window, ' + count(h.warnings) +
    ' warnings and ' + count(h.criticals) + ' criticals.';
}
const ENTRANCE_PARITY_COPY = 'The live homepage HTML, original entrance video and poster match their native source bytes; the original entrance browser checks passed.';
export function storyEngineProductEvidence(pin = loadStoryEngineReleasePin()) {
  return 'StoryEngine main ' + pin.expected_release_sha + ' is the exact latest observed Railway production deployment (SUCCESS), and both public health and runtime identity endpoints report the same SHA on ' +
    pin.verification.observed_at + '. ' + railwayHealthCopy(pin) +
    ' Nine exact-SHA GitHub workflow runs completed successfully, including Guardrails Playwright and Cloudflare Production Domain Proof. ' +
    ENTRANCE_PARITY_COPY +
    ' Private workspace sign-in, paid entitlements and production JussPay delivery remain unverified.';
}

export function verifyCompanyStoryEngineSource({ worlds, portfolio, products, sites, portfolioHtml } = {}) {
  const worldItems = worlds?.worlds?.filter(item => item?.name === 'StoryEngine') || [];
  const portfolioItems = portfolio?.projects?.filter(item => item?.slug === 'storyengine') || [];
  if (worldItems.length !== 1 || portfolioItems.length !== 1) blocked();
  const world = worldItems[0], project = portfolioItems[0];
  const runtime = {
    label: 'Production deployed · online',
    word: 'online',
    basis: 'matched both public health and runtime identity endpoints',
  };
  if (world.evidence?.status !== 'production-runtime-observed') blocked();
  const currentStatus = runtime.label;
  const pin = loadStoryEngineReleasePin(), pinnedSha = pin.expected_release_sha;
  if (world.repo !== 'jussray/StoryEngine' || world.st !== 'progress' ||
      world.label !== currentStatus || !world.evidence?.basis?.includes(runtime.basis) ||
      world.evidence?.verifiedAt !== pin.verification.observed_at ||
      !world.evidence?.basis?.includes(runtime.basis + ' on ' + pin.verification.observed_at) ||
      !world.evidence?.basis?.includes(railwayHealthCopy(pin)) ||
      !world.evidence?.basis?.includes(ENTRANCE_PARITY_COPY) ||
      !world.evidence?.basis?.includes('Private workspace sign-in, paid entitlements and production JussPay delivery remain unverified') ||
      world.evidence?.mainSha !== pinnedSha ||
      !world.evidence?.basis?.includes('StoryEngine main commit ' + pinnedSha) ||
      world.link?.url !== DESTINATION || !/limited access/i.test(world.link?.text || '') ||
      project.name !== 'StoryEngine' || project.link !== DESTINATION ||
      project.publicLabel !== currentStatus) blocked();

  const productHeading = products.indexOf('<h2>StoryEngine</h2>');
  const productStart = productHeading < 0 ? -1 : products.lastIndexOf('<article', productHeading);
  const productEnd = productHeading < 0 ? -1 : products.indexOf('</article>', productHeading);
  const product = productStart >= 0 && productEnd >= 0
    ? products.slice(productStart, productEnd + '</article>'.length)
    : '';
  const listing = selectedCard(portfolioHtml, 'data-slug="storyengine"', '</article>');
  if (!product.includes('href="' + DESTINATION + '"') ||
      !product.includes(storyEngineProductEvidence(pin)) ||
      !new RegExp('Creator software[^<]*Access limited[^<]*' + runtime.word, 'i').test(product) ||
      !/Private workspace sign-in, paid entitlements and production JussPay delivery remain unverified/i.test(product) ||
      !listing.includes('href="' + DESTINATION + '"') ||
      !listing.includes('<span class="state">' + currentStatus + '</span>')) blocked();
  if (typeof sites !== 'string') blocked();
  const directoryIndex = sites.indexOf('<strong>StoryEngine</strong>');
  if (directoryIndex < 0 || sites.indexOf('<strong>StoryEngine</strong>', directoryIndex + 1) >= 0) blocked();
  const directoryStart = sites.lastIndexOf('<a class="directory-card"', directoryIndex);
  const directoryEnd = sites.indexOf('</a>', directoryIndex);
  const directory = sites.slice(directoryStart, directoryEnd + 4);
  if (directoryStart < 0 || directoryEnd < 0 ||
      !directory.includes('href="' + DESTINATION + '"') ||
      !directory.includes('<span>' + currentStatus + '</span>')) blocked();

  return { state: 'SOURCE_LINK_PRESENT_LIMITED_ACCESS', origin: STORYENGINE_ORIGIN, releaseVerified: false };
}
export function inspectPublicStoryEngine(health, runtime, { expectedReleaseSha } = {}) {
  if (expectedReleaseSha !== undefined && (typeof expectedReleaseSha !== 'string' || !SHA.test(expectedReleaseSha) || health?.release_sha !== expectedReleaseSha)) blocked();
  if (!health || !runtime || health.status !== 'ok' ||
      health.service !== 'l99-story-engine' || runtime.service !== 'l99-story-engine' ||
      typeof health.release_sha !== 'string' || !SHA.test(health.release_sha) ||
      health.release_sha !== runtime.release_sha || runtime.runtime_mode !== 'production' ||
      runtime.release_sha_source !== 'railway-git' || runtime.configured_release_sha_matches === false ||
      runtime.state_backend !== 'sqlite' ||
      runtime.persistence_contract !== 'explicit-mounted-path' ||
      typeof runtime.persistence_witness !== 'string' ||
      !PERSISTENCE_WITNESS.test(runtime.persistence_witness)) blocked();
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
  } catch { blocked(); }
  if (!response || response.status !== 200 || response.redirected === true ||
      (response.url && response.url !== url) ||
      !/^application\/json(?:\s*;|$)/i.test(response.headers?.get?.('content-type') || '')) blocked();
  try { return await response.json(); } catch { blocked(); }
}

export async function probePublicStoryEngine({ fetchImpl = globalThis.fetch, timeoutMs = 12000, expectedReleaseSha } = {}) {
  if (typeof fetchImpl !== 'function' || !Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 30000) blocked();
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
    .catch(() => { console.error('PUBLIC_STORYENGINE_PROOF_BLOCKED'); process.exitCode = 1; });
}
