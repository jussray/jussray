import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';

const root = new URL('../site/', import.meta.url).pathname;
const html = readFileSync(join(root, 'fan-journals.html'), 'utf8');
assert.match(html, /<meta name="robots" content="noindex,nofollow">/);
assert.match(html, /Preview boundary/);
assert.match(html, /authenticated consent, correction and revocation controls/);
assert.equal((html.match(/<article class="edition" data-edition=/g) || []).length, 4);
assert.equal((html.match(/class="doodle"/g) || []).length, 4);
assert.match(html, /not a portrait/i);
assert.match(html, /No AI-generated lookalike presented as an authentic image/);
assert.match(html, /No copying full posts, articles, lyrics/);

const mime = { '.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.svg':'image/svg+xml', '.webp':'image/webp' };
const server = createServer((req, res) => {
  const path = decodeURIComponent((req.url || '/').split('?')[0]);
  const file = join(root, path === '/' ? 'fan-journals.html' : path.replace(/^\/+/, ''));
  if (!file.startsWith(root) || !existsSync(file)) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'content-type': mime[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({ headless:true });
try {
  mkdirSync('proof/site', { recursive:true });
  const page = await browser.newPage({ viewport:{width:1440,height:1000}, reducedMotion:'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:' + server.address().port + '/fan-journals.html', { waitUntil:'load' });
  assert.equal(await page.title(), 'The Fan Journals | Juss & Co. Editorial Preview');
  assert.equal(await page.locator('meta[name=robots]').getAttribute('content'), 'noindex,nofollow');
  assert.equal(await page.locator('article[data-edition]').count(), 4);
  for (const edition of await page.locator('article[data-edition]').all()) {
    assert.equal(await edition.locator('h3').count(), 1);
    assert.equal(await edition.locator('.status').count(), 1);
    assert.equal(await edition.locator('.doodle[role=img]').count(), 1);
    assert.ok((await edition.innerText()).length > 100);
  }
  assert.equal(await page.locator('img, iframe, video').count(), 0, 'no copied/third-party artist media in preview');
  assert.equal(await page.locator('form').count(), 0, 'no premature signup or data capture');
  assert.equal(await page.locator('a[href^="http"]').count(), 0, 'no unverified artist links');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'desktop horizontal overflow');
  assert.equal(errors.length, 0, 'no browser runtime errors');
  await page.screenshot({ path:'proof/site/fan-journals-desktop.png', fullPage:true });
  await page.setViewportSize({ width:390, height:844 });
  await page.reload({ waitUntil:'load' });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'mobile horizontal overflow');
  assert.equal(await page.locator('article[data-edition]').count(), 4);
  await page.screenshot({ path:'proof/site/fan-journals-mobile.png', fullPage:true });
  await page.emulateMedia({ media:'print' });
  assert.equal(await page.locator('.edition').first().evaluate(el => getComputedStyle(el).breakInside), 'avoid');
  console.log('Fan Journals Playwright proof passed: desktop, mobile, four matching editions, noindex, source/likeness guardrails, no external media or data capture, print layout.');
} finally {
  await browser.close();
  server.close();
}
