import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const sourceWorkflow = readFileSync('.github/workflows/site-proof.yml', 'utf8');
const providerWorkflow = readFileSync('.github/workflows/provider-site-proof.yml', 'utf8');
const sourceProof = readFileSync('scripts/verify-site.mjs', 'utf8');
const providerProof = readFileSync('scripts/verify-provider-site.mjs', 'utf8');

test('generic site proof stays deterministic and exact-source only', () => {
  assert.doesNotMatch(sourceWorkflow, /Verify public custom domains in Chromium/);
  assert.doesNotMatch(sourceWorkflow, /Verify deployed portfolio in real browsers/);
  assert.doesNotMatch(sourceWorkflow, /Enforce all browser proof outcomes/);
  // Source proof may inspect an external destination URL as inert link text,
  // but must never navigate/fetch that production origin during local checks.
  assert.match(sourceProof, /page\.goto\(url \+ 'games\/index\.html'/);
  assert.doesNotMatch(sourceProof, /(?:\.goto|\.get|\.post|fetch)\(\s*['`"]https:\/\/games\.jussco\.company\//);
  assert.doesNotMatch(sourceProof, /games production:/i);
});

test('dedicated provider proof remains fail-closed production authority', () => {
  assert.match(providerWorkflow, /CLOUDFLARE_BROWSER_RENDERING_TOKEN/);
  assert.match(providerWorkflow, /Verify public production via Cloudflare Browser Rendering/);
  assert.match(providerWorkflow, /node scripts\/verify-provider-site\.mjs/);
  assert.match(providerProof, /const HOSTS = \['jussco\.company', 'www\.jussco\.company'\]/);
  assert.match(providerProof, /https:\/\/games\.jussco\.company\//);
  assert.match(providerProof, /Missing scoped Cloudflare Browser Rendering token or account ID/);
});

test('required site proof runs on every PR and keeps publication lock enabled', () => {
  const pr = sourceWorkflow.slice(sourceWorkflow.indexOf('  pull_request:'), sourceWorkflow.indexOf('  workflow_dispatch:'));
  assert.doesNotMatch(pr, /paths:/, 'A required status check must not be path-filtered');
  assert.match(sourceWorkflow, /run: node scripts\/verify-approved-stories\.mjs/);
  assert.match(sourceWorkflow, /name: Juss & Co Site Browser Proof/);
});

test('GitHub webhook receiver test runs in site-proof CI', () => {
  assert.match(sourceWorkflow, /run: node --test tests\/jussco-github-webhook\.test\.mjs/);
});

test('webhook security tests run on every PR and on relevant main pushes', () => {
  const push = sourceWorkflow.slice(sourceWorkflow.indexOf('  push:'), sourceWorkflow.indexOf('  pull_request:'));
  const pr = sourceWorkflow.slice(sourceWorkflow.indexOf('  pull_request:'), sourceWorkflow.indexOf('  workflow_dispatch:'));
  assert.match(push, /tests\/jussco-github-webhook\.test\.mjs/);
  assert.doesNotMatch(pr, /paths:/);
  assert.match(sourceWorkflow, /run: node --test tests\/jussco-github-webhook\.test\.mjs/);
});

test('trusted-checker bootstrap runs its unit tests on every PR', () => {
  const push = sourceWorkflow.slice(sourceWorkflow.indexOf('  push:'),sourceWorkflow.indexOf('  pull_request:'));
  const pr = sourceWorkflow.slice(sourceWorkflow.indexOf('  pull_request:'),sourceWorkflow.indexOf('  workflow_dispatch:'));
  assert.match(push,/scripts\/verify-independent-review\.mjs/);
  assert.match(push,/scripts\/verify-independent-review\.test\.mjs/);
  assert.doesNotMatch(pr,/paths:/);
  assert.match(sourceWorkflow,/node --test scripts\/verify-independent-review\.test\.mjs/);
});

test('browser proof source parses and contains no unresolved merge markers', () => {
  assert.doesNotMatch(sourceProof, /^(?:<{7}(?: .*)?|={7}|>{7}(?: .*)?)$/m,
    'site browser verification must not contain unresolved merge conflict delimiters');
  const syntax = spawnSync(process.execPath, ['--check', 'scripts/verify-site.mjs'], { encoding: 'utf8' });
  assert.equal(syntax.status, 0, syntax.stderr || syntax.stdout);
});

test('mobile games decoration does not extend beyond viewport', () => {
  // The homepage hero assertions were dropped on 2026-11-09: main's world-stage homepage (PR #68/#69)
  // replaced the .hero-bg/.hero-notes layers they checked.
  const games = readFileSync('site/games/index.html', 'utf8');
  assert.doesNotMatch(games, /right:-20px;top:6%;opacity:\.20/,
    'mobile decorative element must not extend past viewport');
  assert.match(games, /right:0;top:6%;opacity:\.20/,
    'mobile decorative element stays within the screen');
});

test('portfolio recovery branch gets source-only CI while production remains main-only', () => {
  const push = sourceWorkflow.slice(sourceWorkflow.indexOf('  push:'),sourceWorkflow.indexOf('  pull_request:'));
  assert.match(push, /'fix\/portfolio-fcr-identity-reconciliation-20261205'/);
  assert.doesNotMatch(sourceWorkflow, /\$\{\{\s*secrets\.|^\s+environment:|(?:npx|pnpm exec)\s+wrangler(?:@\S+)?\s+deploy/m);
  const promotion = readFileSync('.github/workflows/public-evidence-release.yml','utf8');
  assert.match(promotion, /workflow_run\.head_branch == 'main'/);
  assert.match(promotion, /workflow_run\.head_repository\.full_name == github\.repository/);
  assert.match(promotion, /workflow_run\.event == 'push'/);
});


test('homepage and Games browser proof runs once per PR head without production promotion', () => {
  const push = sourceWorkflow.slice(sourceWorkflow.indexOf('  push:'), sourceWorkflow.indexOf('  pull_request:'));
  const pr = sourceWorkflow.slice(sourceWorkflow.indexOf('  pull_request:'), sourceWorkflow.indexOf('  workflow_dispatch:'));
  assert.doesNotMatch(push, /'fix\/home-hub-navigation-ambience-20261208'/, 'open PR already runs the required browser proof');
  assert.doesNotMatch(pr, /paths:/, 'every PR still runs the required browser proof');
  for (const file of ['tests/home-ambience.test.mjs', 'scripts/verify-games-hub-cinematic.mjs']) {
    assert.ok(push.includes(`'${file}'`), `${file} still triggers a relevant main push`);

  }
  assert.match(sourceWorkflow, /run: node --test (?:tests\/motion-system\.test\.mjs tests\/mermaid-lake\.test\.mjs )?tests\/atmosphere\.test\.mjs tests\/home-ambience\.test\.mjs/);
  assert.match(sourceWorkflow, /run: node scripts\/verify-games-hub-cinematic\.mjs/);
  const release = readFileSync('.github/workflows/public-evidence-release.yml','utf8');
  assert.match(release, /workflow_run\.head_branch == 'main'/);
});


test('anonymous product page exposes summaries but no security-suite install instructions or direct repository links', () => {
  const products = readFileSync('site/products.html', 'utf8');
  assert.doesNotMatch(products, /<pre class="install-cmd"|git clone|npm link|npm install|href="https:\/\/github\.com\/jussray\/(?:juss-protect-me(?:-2)?|aegis|sarissa|medusa)(?:[/"#?])/i);
  assert.equal((products.match(/class="install-card"/g) || []).length, 5);
  assert.match(products, /Paid download access is not yet verified/);
  const receipt = readFileSync('docs/receipts/2026-12-09-installable-suite-products.md', 'utf8');
  assert.doesNotMatch(receipt, /npm install|npm link|git clone/i);
});
