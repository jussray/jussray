import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../'+path, import.meta.url), 'utf8');
const binding = JSON.parse(read('juss-and-co.runtime.json'));
const config = JSON.parse(read('wrangler.jsonc'));
test('Juss & Co binding matches canonical source and configured public domains', () => {
  assert.equal(binding.canonicalRepository, 'jussray/jussray');
  assert.equal(binding.canonicalBranch, 'main');
  assert.equal(config.name, 'jussray');
  assert.equal(config.assets.directory, './'+binding.runtime.sourceDirectory);
  const hosts = [binding.runtime.url, ...binding.runtime.aliases].map(u=>new URL(u).hostname).sort();
  assert.deepEqual(config.routes.filter(r=>r.custom_domain).map(r=>r.pattern).sort(),hosts);
  assert.ok(read('site/index.html').includes('<link rel="canonical" href="'+binding.runtime.url+'">'));
});
test('historic runtime is not promoted and operational authority stays separate', () => {
  assert.equal(binding.runtime.provider,'Cloudflare Workers static assets');
  assert.notEqual(binding.runtime.verification,'VERIFIED');
  assert.equal(binding.operationalAuthority.repository,'jussray/founder-control-room');
  assert.equal(binding.operationalAuthority.isIdentitySource,false);
  const active = [binding.runtime.url,...binding.runtime.aliases];
  for(const old of binding.historicalRuntimes) assert.ok(!active.includes(old.url));
  assert.ok(read('README.md').includes('(JUSS_AND_CO.md)'));
});
