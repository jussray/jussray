import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const fromRepo = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');
const hub = 'https://games.jussco.company/';

test('Games sitemap lists only the reviewed public hub on its own hostname', async () => {
  const xml = await fromRepo('site/games/sitemap.xml');
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>\s*<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">\s*<url><loc>[^<]+<\/loc><\/url>\s*<\/urlset>\s*$/);
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(urls, [hub]);
  const html = await fromRepo('site/games/index.html');
  assert.ok(html.includes('<link rel="canonical" href="' + hub + '">'));
  assert.doesNotMatch(html, /<meta\b[^>]*\bcontent=['"][^'"]*\bnoindex\b/i);
});

test('The sitemap lives inside the Games Worker static assets, not the parent site route', async () => {
  const games = JSON.parse(await fromRepo('wrangler.games.jsonc'));
  assert.equal(games.assets.directory, './site/games');
  assert.ok(games.routes.some((x) => x.custom_domain && x.pattern === new URL(hub).hostname));
});
