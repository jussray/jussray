import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdir, readFile, realpath, stat } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { chromium } from 'playwright';

// A source/asset smoke test, NOT a production deployment or physical GPU test.
// The worker config serves the existing site/games asset directory. Keep hub intact.
const config = JSON.parse(await readFile('wrangler.games.jsonc', 'utf8'));
assert.equal(config.name, 'jussco-games');
assert.equal(config.assets?.directory, './site/games');
const assetRoot = await realpath(resolve('site/games'));
const gameFile = resolve(assetRoot, 'steel-city/index.html');
assert.equal((await stat(gameFile)).isFile(), true);
const game = await readFile(gameFile, 'utf8');
// Exact owner-authored public source from jussray/steel-city main
// 941922b414eaa9a0b1d103c9e0e6fa043ef6c54f. A future mirror update
// must reconcile both bytes and the source commit, not relabel stale art.
const sha256 = data => createHash('sha256').update(data).digest('hex');
const sourceHash = '2040f13e0fe8684ecba1c40ca5eab79fa2e6693f19db9c44d5884d3591a3769e';
const skylineHash = 'dd4c060e82f3ebd2e2a7230dbec4cec87eb58df08ba19d04fc2d4489423e6fba';
const skyline = await readFile(resolve(assetRoot, 'steel-city/assets/pittsburgh-night-skyline.jpg'));
assert.equal(sha256(await readFile(gameFile)), sourceHash, 'Source mirror diverged from reviewed public Steel City main');
assert.equal(sha256(skyline), skylineHash, 'Approved skyline asset bytes diverged');
const embedded = game.match(/data:image\/jpeg;base64,([A-Za-z0-9+/=]+)/);
assert.ok(embedded, 'Approved embedded title art missing');
assert.deepEqual(Buffer.from(embedded[1], 'base64'), skyline, 'Exported skyline must equal original title art');
assert.match(game, /const sagaStages\s*=/);
assert.match(game, /const sagaNeighbors\s*=/);
assert.match(game, /__steelCityDebug/);
assert.match(game, /id="moveJoystick"/, 'Analog joystick missing from current build');
assert.match(game, /cinematic-geometry-v3/, 'Latest playable renderer missing');
assert.ok(game.includes('assets/pittsburgh-night-skyline.jpg'), 'Current source must load the shipped original skyline');
assert.ok(game.length > 100_000, 'unexpected truncated game source');

const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url || '/', 'http://127.0.0.1').pathname;
    const relative = path === '/' ? 'index.html' : path.endsWith('/') ? `${path.slice(1)}index.html` : path.slice(1);
    const full = await realpath(resolve(assetRoot, relative));
    if (!full.startsWith(`${assetRoot}${sep}`) || !(await stat(full)).isFile()) throw Error('not_found');
    const mime = {'.html':'text/html; charset=utf-8','.jpg':'image/jpeg','.jpeg':'image/jpeg','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.xml':'application/xml'};
    const contentType = mime[extname(full)];
    if (!contentType) throw Error('unsupported_asset');
    res.writeHead(200, { 'Content-Type': contentType, 'X-Content-Type-Options': 'nosniff' });
    res.end(await readFile(full));
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
});
await new Promise((done, reject) => server.once('error', reject).listen(0, '127.0.0.1', done));
const port = server.address().port;
let browser;
try {
  browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  for (const [label, width, height] of [['desktop', 1280, 760], ['mobile-emulated', 390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    const hub = await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
    assert.equal(hub?.status(), 200, 'existing Games Hub route regressed');
    assert.match(await page.title(), /Juss.*Co.*Games/i);
    const skylineResponse = await page.request.get(`http://127.0.0.1:${port}/steel-city/assets/pittsburgh-night-skyline.jpg`);
    assert.equal(skylineResponse.status(), 200, 'Original skyline asset route missing');
    assert.equal(skylineResponse.headers()['content-type'], 'image/jpeg');
    assert.equal(sha256(await skylineResponse.body()), skylineHash, 'HTTP skyline differs from authored asset');
    const response = await page.goto(`http://127.0.0.1:${port}/steel-city/`, { waitUntil: 'domcontentloaded' });
    assert.equal(response?.status(), 200, 'Steel City preview route unavailable');
    await page.waitForFunction(() => typeof window.__steelCityDebug === 'function');
    await page.waitForFunction(() => document.querySelector('#skyBackdrop')?.dataset.graphicsAsset === 'loaded', { timeout: 20000 });
    let status = await page.evaluate(() => window.__steelCityDebug());
    assert.equal(status.graphicsRevision, 'cinematic-geometry-v3', 'Wrong graphics revision');
    assert.equal(status.hillsideHomeCount, 11, 'Missing Pittsburgh hillside geometry');
    assert.equal(status.started, false);
    assert.equal(status.campaignStage, 0);
    await page.locator('#playMuted').click();
    await page.waitForFunction(() => document.querySelector('#titlecover')?.classList.contains('hidden') && Number(getComputedStyle(document.querySelector('#titlecover')).opacity) === 0);
    assert.equal(await page.locator('#hud').isVisible(), true, 'Gameplay HUD must appear after title');
    await mkdir('proof/site/steel-city', { recursive: true });
    await page.screenshot({ path: `proof/site/steel-city/${label}-gameplay.png` });
    if (label === 'mobile-emulated') {
      const before = await page.evaluate(() => window.__steelCityDebug());
      const pad = await page.locator('#moveJoystick').boundingBox();
      assert.ok(pad && pad.width >= 100, 'Analog joystick touch target missing');
      await page.mouse.move(pad.x + pad.width * .83, pad.y + pad.height * .5);
      await page.mouse.down();
      await page.waitForTimeout(650);
      const moved = await page.evaluate(() => window.__steelCityDebug());
      await page.mouse.up();
      assert.ok(moved.x - before.x > 1 && Math.abs(moved.cameraYaw - before.cameraYaw) > .4, 'Joystick movement or camera follow failed');
      const released = await page.evaluate(() => window.__steelJoystick);
      assert.equal(released.active, false, 'Analog joystick remained stuck after release');
    }
    await page.locator('#storyOpen').click();
    assert.equal(await page.locator('.storyAct').count(), 7);
    await page.locator('#storyClose').click();
    await page.locator('#storyRoute').click();
    await page.keyboard.press('e');
    await page.waitForTimeout(90);
    status = await page.evaluate(() => window.__steelCityDebug());
    assert.equal(status.campaignStage, 1, 'story route failed');
    await page.keyboard.press('f');
    assert.equal((await page.evaluate(() => window.__steelCityDebug())).skyMode, true);
    await page.locator('#restart').click();
    status = await page.evaluate(() => window.__steelCityDebug());
    assert.equal(status.campaignStage, 0);
    assert.equal(status.skyMode, false);
    assert.deepEqual(errors, [], 'browser JavaScript error');
    console.log(`PASS ${label}: hub + /steel-city/ HTTP, story start, flight, reset, no JS errors; WebGL=${status.webgl}`);
    await page.close();
  }
} finally {
  await browser?.close();
  await new Promise(resolveClose => server.close(resolveClose));
}
console.log('Steel City preview source/asset test passed. No live route or hardware WebGL claims.');