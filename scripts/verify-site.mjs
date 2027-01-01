// Exact-source Playwright proof for the Juss & Co site. Production reachability belongs to verify-provider-site.mjs.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync, appendFileSync } from 'node:fs';
import { extname, join } from 'node:path';
const ROOT = new URL('../site/', import.meta.url).pathname; const MIME = { '.html': 'text/html', '.jpg': 'image/jpeg', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4', '.svg': 'image/svg+xml', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.txt': 'text/plain', '.xml': 'application/xml', '.pdf': 'application/pdf' };
const WORLD_REGISTRY = JSON.parse(readFileSync(join(ROOT, 'data/worlds.json'), 'utf8')); const EXPECTED_WORLDS = WORLD_REGISTRY.worlds.map((w) => w.name); const IDEA_WORLDS = WORLD_REGISTRY.worlds.filter((w) => w.display?.group === 'Ideas & systems').map((w) => w.name);
const portfolio = JSON.parse(readFileSync(join(ROOT, 'data/portfolio.json'), 'utf8'));
const systems = JSON.parse(readFileSync(join(ROOT, 'data/systems.json'), 'utf8'));
const worlds = WORLD_REGISTRY;
const CONNECTOR_REGISTRY = JSON.parse(readFileSync(join(ROOT, 'data/connectors.json'), 'utf8')); const EXPECTED_CONNECTORS = CONNECTOR_REGISTRY.lanes.map((x) => x.name);
const srv = createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; if (p === '/portfolio') p = '/portfolio.html'; let f = join(ROOT, p); if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html'); if (!existsSync(f) || !statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f)); });
await new Promise((res) => srv.listen(0, '127.0.0.1', res)); const url = `http://127.0.0.1:${srv.address().port}/`; const universeUrl = url + 'universe.html';
mkdirSync('proof/site', { recursive: true });
const browser = await chromium.launch(); let failed = 0; let passed = 0;
// PR checks never call production. Every context gets an empty SYNC leaderboard
// fixture; the leaderboard checks override it per page (page routes win).
const SYNC_BOARD_URL = 'https://sync.jussco.company/api/leaderboard';
const rawNewContext = browser.newContext.bind(browser);
browser.newContext = async (...args) => {
  const c = await rawNewContext(...args);
  // Source proof exercises the checked-in layout and app assets. Keep an
  // unavailable third-party font CDN from masking actual browser errors.
  await c.route(/^https:\/\/fonts\.googleapis\.com\/css2?(?:\?|$)/, (r) => r.fulfill({
    status: 200, contentType: 'text/css', body: '/* Offline font fixture; use the declared fallback family. */',
  }));
  // The evidence API is a separate Cloudflare Worker, not part of the local static server.
  // Explicitly fulfill it so source-only Playwright cannot hit production or report 404.
  await c.route('**/api/public-evidence', (r) => r.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({
      schema: 'jussco/public-evidence@v1', observedAt: '2026-11-26T00:00:00Z',
      limitation: 'Offline synthetic public_source_commit_only test fixture; not a release.',
      sources: [{ name: "Se'kret Bip", repo: 'jussray/Sekret-Bip',
        sha: 'a'.repeat(40), committedAt: '2026-11-26T00:00:00Z',
        kind: 'public_source_commit_only' }]
    })
  }));
  await c.route(SYNC_BOARD_URL, (r) => r.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({version:'sync-leaderboard-v2', brackets:['2','3','4+'], size:25,
      boards:{'2':[],'3':[],'4+':[]}, entries:[]})
  }));
  return c;
}; const say = (ok, m) => { console.log(`${ok ? 'ok ' : 'FAIL'} ${m}`); if (ok) passed++; else failed++; };

const projectSlugs = portfolio.projects.map((project) => project.slug);
const featuredSlugs = portfolio.projects.filter((project) => project.featured).map((project) => project.slug).sort();
const worldOverlays = portfolio.featuredWorldOverlays || [];
const overlaySlugs = worldOverlays.map((overlay) => overlay.slug);
const declaredFeatured = [...portfolio.featuredWorlds].sort();
const projectBySlug = new Map(portfolio.projects.map((project) => [project.slug, project]));
const overlayBySlug = new Map(worldOverlays.map((overlay) => [overlay.slug, overlay]));
const worldSlugByName = new Map([
  ["Se'kret Bip", 'sekret-bip'],
  ['Founder Control Room', 'founder-control-room'],
  ['Chief AI', 'chief-ai-machine'],
  ['Juss Beautiful Hair', 'juss-beautiful-hair'],
  ['JussPay', 'jusspay'],
  ['StoryEngine', 'storyengine'],
  ['Sync Party', 'sync-party'],
  ['Bip Jr', 'bip-jr'],
  ['PromptOS', 'promptos'],
  ['SolContinuity', 'solcontinuity'],
  ['Untold Stories', 'untold-stories'],
  ['SWEATS', 'sweats'],
  ['SleepWealth Agent', 'sleepwealth-agent'],
  ['Think Tank', 'think-tank'],
  ['Alexa Commerce Engine', 'alexa-commerce-engine'],
  ['Ayure', 'ayure'],
  ['Solwealth', 'solwealth'],
  ['Mood Board', 'moodboard'],
  ['Visual Makeover', 'visual-makeover'],
]);
const forbiddenProjectionTokens = ['jussray/jbh-private', 'jussray/exact-match-engine-', 'jussray/juss-protect-me', '6a9213ad92e06cfad8756b2b', '6a93e49bb1804a2648534bdf'];
const projectionText = JSON.stringify(portfolio);
const publicStandaloneSystems = systems.systems.filter((system) => system.public && system.kind === 'standalone_os').map((system) => system.name);
const robots = readFileSync(join(ROOT, 'robots.txt'), 'utf8');
const sitemap = readFileSync(join(ROOT, 'sitemap.xml'), 'utf8');
say(/User-agent:\s*\*/i.test(robots) && /Allow:\s*\//i.test(robots) && robots.includes('https://www.jussco.company/sitemap.xml'), 'seo: robots allows crawl and declares canonical sitemap');
say(['https://www.jussco.company/','https://www.jussco.company/services.html','https://www.jussco.company/work.html','https://www.jussco.company/creative-history.html','https://www.jussco.company/games/'].every((x) => sitemap.includes(`<loc>${x}</loc>`)), 'seo: sitemap lists canonical public pages');
const expectedOS = ['Truth Weaver', 'Truth Compass', 'Exact Match Engine', 'Living Truth', 'Proof Core'];

// Short homepage and new page routes remain independent from the deep universe.
for (const vp of [{n:'desktop',w:1440,h:900},{n:'mobile',w:390,h:844}]) {
  const ctx=await browser.newContext({viewport:{width:vp.w,height:vp.h}});
  const page=await ctx.newPage();const errors=[];
  await page.clock.install();
  page.on('pageerror',e=>errors.push(String(e)));
  const response=await page.goto(url,{waitUntil:'load'});
  say(response?.status()===200, `${vp.n}: homepage status 200`);
  say((await page.locator('main > section.world-stage').count())===1 && (await page.locator('main > section.scene-ecosystem[aria-labelledby=eco-title]').count())===1,`${vp.n}: home has a single scenic stage and visible ecosystem foundation`);
  say((await page.locator('.site-header a[href="/products.html"]').count())===1,`${vp.n}: products has a proper page route`);
  say((await page.locator('.stage-center a[href="/products.html"], .stage-center a[href="/work.html"]').count())===0,`${vp.n}: redundant hero destination buttons are absent`);
  say((await page.locator('.site-header a[href="/work.html"]').count())===1,`${vp.n}: Our Work remains in primary navigation`);
  for (const [href,label] of [['/products.html','Our Products'],['/work.html','Our Work']]) {
    const link=page.locator(`main a[href="${href}"]`).filter({has:page.locator('strong',{hasText:new RegExp('^'+label+'$')})});
    say((await link.count())===0,`${vp.n}: redundant ${label} side-panel link is removed`);
    const menu=page.locator('#site-navigation');
    const button=page.locator('.menu-toggle');

    if (vp.n==='mobile') {
      say(!(await menu.isVisible()),'mobile: primary navigation starts collapsed');
      await button.click();
      say(await button.getAttribute('aria-expanded')==='true','mobile: navigation opens');
    }
    const navLink=menu.locator(`a[href="${href}"]`);
    say(await navLink.isVisible(),`${vp.n}: ${label} remains visible in primary navigation`);
    const destination=new URL(href,url).href;
    await Promise.all([page.waitForURL(destination),navLink.click()]);
    say(page.url()===destination,`${vp.n}: ${label} navigates to its exact destination`);
    await page.goto(url,{waitUntil:'load'});
  }
  say((await page.locator('.home-bottom-nav').count())===0,`${vp.n}: bottom navigation stays removed`);
  say((await page.locator('#ecoTrack + button').count())===1 && (await page.locator('.eco-foot a[href="/portfolio.html"]').count())===1,
    `${vp.n}: carousel retains its navigation and a proper portfolio route`);
  say((await page.locator('a[href="https://games.jussco.company/"]').count())>=2,`${vp.n}: game hub remains independent`);
  {
    const links=page.locator('.scene-links'); const cta=links.locator('.work-cta');
    say(!(await cta.isVisible()), `${vp.n}: secondary links do not cover the scenery`);
    say(await links.locator('summary').evaluate(el=>{
      const rect=el.getBoundingClientRect();
      const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
      const controls=[...document.querySelectorAll('.header-tools .scene-tools > summary, #ecoTrack, .scene-ecosystem .eco-nav')];
      return rect.left>=0&&rect.left<=Math.max(32,innerWidth*.03)&&
        rect.bottom<=innerHeight&&innerHeight-rect.bottom<=40&&rect.height>=44&&
        controls.every(control=>!overlap(rect,control.getBoundingClientRect()));
    }), `${vp.n}: Links occupies the bottom-left without covering the audio or carousel controls`);
    await links.locator('summary').click();
    say(await links.locator('.scene-link-content').evaluate(panel=>{
      const rect=panel.getBoundingClientRect();
      const trigger=panel.parentElement.querySelector('summary').getBoundingClientRect();
      return Math.abs(rect.left-trigger.left)<=1&&rect.left>=0&&rect.right<=innerWidth+1&&
        rect.top>=0&&rect.bottom<=trigger.top;
    }), `${vp.n}: Links glass opens upward from the left and stays in the viewport`);
    say(await cta.isVisible() && (await cta.boundingBox()).height>=44 &&
      await cta.getAttribute('href')==='/services.html',`${vp.n}: Work with Juss remains reachable in Links`);
    await links.locator('summary').click();
  }
  say(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${vp.n}: homepage has no horizontal overflow`);
  say(await page.evaluate(()=>document.documentElement.scrollHeight<innerHeight*3.8),`${vp.n}: homepage scroll is bounded`);
  await page.waitForFunction(()=>!!document.documentElement.dataset.renderedTod);
  say(await page.evaluate(()=>{const phase=document.documentElement.dataset.renderedTod;const layer=document.querySelector('.studio-sky-layer.sky-'+phase);return !!layer&&getComputedStyle(layer).backgroundImage.includes('.webp')&&getComputedStyle(layer).visibility!=='hidden';}),`${vp.n}: cinematic background retained with the decoded local phase`);
  say(await page.evaluate(async () => {
    const sky = document.querySelector('.studio-sky');
    const frame = sky.getBoundingClientRect();
    const near = (a, b) => Math.abs(a - b) <= 1;
    if (getComputedStyle(document.body, '::before').backgroundSize !== 'contain') return false;
    const plates = await Promise.all([...sky.querySelectorAll('.studio-sky-layer')].map(async (layer) => {
      const styles = getComputedStyle(layer);
      const source = /^url\("(.*)"\)$/.exec(styles.backgroundImage);
      if (!source || styles.backgroundSize !== 'contain') return false;
      const asset = new Image();
      asset.src = source[1];
      await asset.decode();
      const plate = layer.getBoundingClientRect();
      const phone = frame.width <= 700;
      const fittedWidth = frame.height * asset.naturalWidth / asset.naturalHeight;
      const hasForegroundRim=document.body.hasAttribute('data-foreground-fountain');
      const expectedWidth = hasForegroundRim
        ? (phone ? frame.width : Math.max(frame.width, fittedWidth))
        : (phone ? Math.max(frame.width, fittedWidth) : Math.min(frame.width, fittedWidth));
      return source[1].endsWith(phone ? '/assets/juss-fountain-foreground-portrait.webp' : '/assets/juss-fountain-foreground.webp') &&
        near(plate.width, expectedWidth) &&
        near(plate.height, plate.width * asset.naturalHeight / asset.naturalWidth) &&
        getComputedStyle(layer,'::after').content === 'none';
    }));
    return plates.length === 4 && plates.every(Boolean);
  }), vp.n + ': all four lighting phases use the real fountain artwork without stretching');
  // The fixed full viewport and scene controls must not move even after a scroll attempt.
  const scrollGeometry = () => page.evaluate(() => {
    const sky = document.querySelector('.studio-sky');
    const glass = document.querySelector('.eco-band');
    return { skyTop: sky.getBoundingClientRect().top, skyHeight: sky.getBoundingClientRect().height,
      glassTop: glass.getBoundingClientRect().top, scroll: window.scrollY,
      position: getComputedStyle(sky).position, pointerEvents: getComputedStyle(sky).pointerEvents };
  });
  const beforeScroll = await scrollGeometry();
  await page.evaluate(() => window.scrollTo({top: document.documentElement.scrollHeight, behavior: 'instant'}));
  const afterScroll = await scrollGeometry();
  say(beforeScroll.position === 'fixed' && beforeScroll.pointerEvents === 'none' &&
    beforeScroll.skyHeight >= vp.h - 1 && afterScroll.scroll <= 1 &&
    Math.abs(afterScroll.skyTop - beforeScroll.skyTop) <= 1 &&
    Math.abs(beforeScroll.glassTop - afterScroll.glassTop) <= 1,
    `${vp.n}: closed controls preserve one stationary scenic screen`);
  await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
  const quoteWindow = page.locator('[data-home-quote-window]');
  const quoteToggle = page.locator('#scene-quote > summary');
  if (vp.n === 'mobile') {
    say(!await quoteWindow.isVisible(), 'mobile: quote remains closed until requested');
    await quoteToggle.click();
  } else say(await quoteWindow.isVisible(), 'desktop: quote panel sits open by default');
  const currentQuote = quoteWindow.locator('blockquote');
  const initialQuote = await currentQuote.innerText();
  const originalQuoteBounds = await quoteWindow.boundingBox();
  await page.clock.runFor(9000);
  const settledQuoteBounds = await quoteWindow.boundingBox();
  say(await quoteWindow.count()===1 && await currentQuote.count()===1 &&
    originalQuoteBounds && settledQuoteBounds &&
    initialQuote==='Build what you wish existed. Then hold the door open.' &&
    (await currentQuote.innerText())===initialQuote &&
    (await quoteWindow.locator('button').count())===0 &&
    originalQuoteBounds.height===settledQuoteBounds.height &&
    settledQuoteBounds.x>=0 && settledQuoteBounds.x+settledQuoteBounds.width<=vp.w+1,
    `${vp.n}: one readable quote stays fixed, with no rotation controls`);
  if (vp.n === 'mobile') await quoteToggle.click();
  await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
  // The art supplies the rim; no authored panel may cover it at either motion preference.
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await page.emulateMedia({reducedMotion});
    say(await page.locator('.scene-ecosystem').evaluate(el => {
      const band = getComputedStyle(el.querySelector('.eco-band'));
      const shell = getComputedStyle(el);
      return shell.backdropFilter==='none' && parseFloat(shell.borderTopWidth)===0 &&
        shell.backgroundImage==='none' && band.backgroundImage==='none' &&
        shell.backgroundColor==='rgba(0, 0, 0, 0)' && band.backgroundColor==='rgba(0, 0, 0, 0)';
    }), `${vp.n}: carousel adds no panel in ${reducedMotion} motion mode`);
  }
  await page.emulateMedia({reducedMotion:'no-preference'});
  if (vp.n === 'mobile') {
    const links = page.locator('.scene-links');
    await links.locator('summary').click();
    say(await links.locator('a[href="/portfolio.html"]').evaluate(el => el.getBoundingClientRect().height >= 44), 'mobile: portfolio touch target');
    await links.locator('summary').click();
  }

  await page.waitForFunction(()=>document.querySelectorAll('#ecoTrack .eco-tile').length>0,null,{timeout:5000});
  const worldsData=JSON.parse(readFileSync(join(ROOT,'data/worlds.json'),'utf8')).worlds;
  const projectDisplayNames = {'chief-ai-machine':'Chief AI','sekret-bip':"Se'kret Bip",'sync-party':'Sync Party','ayure':'Ayure'};
  const expectedWorlds = [...worldsData];
  for (const project of portfolio.projects) {
    const name = projectDisplayNames[project.slug] || project.name;
    if (!expectedWorlds.some(w=>w.name===name)) expectedWorlds.push({
      name, label:project.publicLabel, st:'portfolio', link:{url:'/portfolio.html#map-title'},
    });
  }
  const gameCards = [{"name":"LUMORA","label":"Playable preview","link":{"url":"https://games.jussco.company/lumora/"}},{"name":"ChatQuest","label":"Playable prototype","link":{"url":"https://games.jussco.company/chatquest/"}},{"name":"Bip & Seek","label":"In development","link":{"url":"https://games.jussco.company/#bipseek-world"}},{"name":"Jungle Jinx","label":"In development","link":{"url":"https://games.jussco.company/#junglejinx-world"}},{"name":"Last Laugh","label":"Private prototype","link":{"url":"https://games.jussco.company/#lastlaugh-world"}}];
  expectedWorlds.push(...gameCards);
  const editions=[['Chief AI (FCR edition)','https://chief.foundercontrolroom.org/'],['PromptOS (FCR edition)','https://promptos.foundercontrolroom.org/'],['SOL (FCR edition)','https://sol.foundercontrolroom.org/']];
  expectedWorlds.push(...editions.map(([name,url])=>({name,label:'FCR edition · public welcome',st:'progress',link:{url}})));
  say(await page.locator('header .site-logo, #site-navigation a[href="/portfolio.html"], #site-navigation a[href="/founder.html"]').count()===0,
    `${vp.n}: homepage header omits the repeated brand, Portfolio and Founder`);
  const names=await page.locator('#ecoTrack .eco-tile').evaluateAll(tiles=>tiles.map(e=>e.dataset.name));
  const declaredSync=expectedWorlds.find(w=>w.name==='Sync Party');
  const referenceOrder=declaredSync?.st==='live' && declaredSync.label==='Live'
    ? ['JussPay','Sync Party','Founder Control Room','Chief AI','Chief AI (FCR edition)','PromptOS','PromptOS (FCR edition)']
    : ['JussPay','Founder Control Room','Chief AI','Chief AI (FCR edition)','PromptOS','PromptOS (FCR edition)'];
  say(JSON.stringify(names.slice(0,referenceOrder.length))===JSON.stringify(referenceOrder),`${vp.n}: JussPay leads, followed by live and priority projects (honest labels, no published rank)`);
  say(names.length===expectedWorlds.length&&new Set(names).size===names.length&&expectedWorlds.every(w=>names.includes(w.name)),`${vp.n}: every approved public identity and featured world appears exactly once`);
  const labels=await page.locator('#ecoTrack .eco-tile small').allTextContents();
  say(names.every((n,i)=>labels[i]===expectedWorlds.find(w=>w.name===n)?.label),`${vp.n}: band statuses equal founder-declared labels`);
  const links=await page.locator('#ecoTrack .eco-tile a').evaluateAll(a=>a.map(x=>[x.closest('.eco-tile').dataset.name,x.getAttribute('href')]));
  say(links.length === names.length && links.every(([n,h])=>{
    const edition=editions.find(([name])=>name===n);if(edition)return h===edition[1];
    if (h==='/portfolio.html#map-title') return true;
    const source = expectedWorlds.find(w=>w.name===n)?.link?.url;
    return source && h===new URL(source).href && !h.includes('github.com');
  }),`${vp.n}: each card uses its public app route or a public listing, never a raw GitHub carrier`);
  say((await page.locator('#ecoTrack a[href="https://storyengine.jussco.company/"]').count())===1 && (await page.locator('#ecoTrack a[href="https://sekretbip.net/"]').count())===1,`${vp.n}: StoryEngine limited-access door and Se'kret Bip have declared links`);
  say((await page.locator('#landing-title').innerText())==='Juss & Co' && await page.locator('.fountain-intro .fountain-tagline').isVisible() && (await page.locator('.fountain-actions a[href="/founder.html"]').count())===1,
    `${vp.n}: visible brand title and the real founder destination are present`);
  await page.locator('#explore-ecosystem').click();
  say(await page.locator('#ecoTrack').evaluate(el=>el===document.activeElement),
    `${vp.n}: Explore the Ecosystem focuses the working carousel`);
  await page.locator('.studio-sky').first().waitFor({state:'attached'});
  say(await page.locator('.eco-band').evaluate(el => {
    const panel = getComputedStyle(el);
    const scenery = document.querySelector('.studio-sky');
    return panel.backgroundImage==='none' && scenery &&
      getComputedStyle(scenery).position === 'fixed' &&
      getComputedStyle(scenery).pointerEvents === 'none';
  }), `${vp.n}: carousel remains unobtrusive over fixed, non-interactive scenery`);
  const bandBox=await page.locator('.eco-band').boundingBox();
  if (vp.n === 'desktop') {
    say(bandBox&&bandBox.y+bandBox.height<=vp.h+1,`${vp.n}: Our Ecosystem band is fully visible on the first screen`);
  } else {
    await page.locator('.eco-band').scrollIntoViewIfNeeded();
    const mobileBand = await page.locator('.eco-band').boundingBox();
    say(mobileBand && mobileBand.y >= -1 && mobileBand.y + mobileBand.height <= vp.h + 1,
      'mobile: the compact ecosystem foundation is visible without scrolling');
    await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
  }
  const perView=await page.evaluate(()=>{const t=document.querySelector('#ecoTrack');const r=t.getBoundingClientRect();return [...t.querySelectorAll('.eco-tile')].filter(e=>{const b=e.getBoundingClientRect();return b.left>=r.left-1&&b.right<=r.right+1}).length});
  // Founder requested larger, spread-out engraved emblems on the photographed
  // front rim. Exact visible count is intentional; the later masonry proof
  // independently checks emblem size, per-face spacing, touch targets and motion.
  const expectedFullFaces=vp.w<=360?1:vp.w<=700?2:4;
  say(perView===expectedFullFaces,`${vp.n}: icon-first carousel shows ${perView} roomy full tiles and retains the rest`);
  const leadingTile=page.locator('#ecoTrack .eco-tile a').first();
  const statusText=await leadingTile.locator('small').textContent();
  say((await leadingTile.getAttribute('aria-label')).includes(statusText) &&
    await leadingTile.locator('small').evaluate(el=>el.getBoundingClientRect().height<=1),
    `${vp.n}: honest status stays accessible without adding default text clutter`);
  say((await leadingTile.getAttribute('title'))?.includes(statusText),
    `${vp.n}: status also appears in the native card tooltip`);
  await page.mouse.move(0,0);
  await page.emulateMedia({reducedMotion:'reduce'});
  const keyboardTrack = page.locator('#ecoTrack');
  await page.waitForFunction(() => document.querySelector('#ecoTrack [data-leading]')?.dataset.name === 'JussPay');
  const startBackDisabled = await page.locator('#ecoPrev').getAttribute('aria-disabled') === 'true';
  const firstEngraving = keyboardTrack.locator('.eco-tile').first();
  const secondEngraving = keyboardTrack.locator('.eco-tile').nth(1);
  const secondName = await secondEngraving.getAttribute('data-name');
  await page.locator('#ecoNext').click();
  const nextMovesOne = await page.waitForFunction(name => document.querySelector('#ecoTrack [data-leading]')?.dataset.name === name, secondName, {timeout:2000}).then(()=>true,()=>false);
  await page.locator('#ecoPrev').click();
  await page.waitForFunction(() => document.querySelector('#ecoTrack').scrollLeft === 0);
  await firstEngraving.locator('a').focus();
  await page.keyboard.press('ArrowRight');
  say(nextMovesOne && await secondEngraving.locator('a').evaluate(el=>document.activeElement===el),
      `${vp.n}: arrow advances a single engraving and keyboard follows the next link`);
  await keyboardTrack.focus();

  await keyboardTrack.press('End');
  await page.waitForFunction(() => {
    const t = document.querySelector('#ecoTrack');
    return t.scrollWidth - t.clientWidth - t.scrollLeft <= 1 &&
      document.querySelector('#ecoNext').getAttribute('aria-disabled') === 'true';
  });
  const endHasChangedHighlight = await keyboardTrack.locator('[data-leading]').getAttribute('data-name') !== 'JussPay';
  await keyboardTrack.press('Home');
  await page.waitForFunction(() => document.querySelector('#ecoTrack').scrollLeft === 0 &&
    document.querySelector('#ecoTrack [data-leading]')?.dataset.name === 'JussPay');
  say(startBackDisabled && endHasChangedHighlight, `${vp.n}: carousel keyboard, endpoints, and highlight follow the visible cards`);
  await keyboardTrack.blur();
  await page.emulateMedia({reducedMotion:'no-preference'});
  say(await page.locator('.header-tools > :is(button,details,a.hdr-btn.account)').count()===4 &&
    await page.locator('.header-tools .scene-tools > summary').count()===1 &&
    await page.locator('.header-tools > a.hdr-btn.account[href="https://foundercontrolroom.org/welcome"]').count()===1 &&
    await page.locator('.header-tools > a.hdr-btn.account').getAttribute('aria-label')==='My Juss — sign in to Founder Control Room',
    `${vp.n}: upper-right group retains search, audio, notifications and real FCR account entrance`);
  if(vp.n==='desktop') {
    const quoteTrigger = page.locator('#scene-quote > summary');
    const quote=await page.locator('.founder-quote').boundingBox();
    await quoteTrigger.click();
    const canClose = !(await page.locator('.founder-quote').isVisible());
    await quoteTrigger.click();
    const nav=await page.locator('#site-navigation').boundingBox();
    const mark=await page.locator('.scene-home-mark').boundingBox();
    say(canClose && quote && quote.x >= 0 && quote.x+quote.width<=vp.w+1 && quote.y >= 0,
      'desktop: real quote stays low in the vista and can be collapsed');
    say(nav && Math.abs(nav.x+nav.width/2-vp.w/2)<=2 && mark && mark.x<vp.w*.1,
      'desktop: center navigation and left home marker stay in their assigned positions');
    say(await page.evaluate(()=>{
      const layer=document.querySelector('.sky-'+document.documentElement.dataset.renderedTod).getBoundingClientRect();
      const rim=document.querySelector('.scene-ecosystem').getBoundingClientRect();
      return Math.abs((rim.x+rim.width/2-layer.x)/layer.width-.384)<.025;
    }),'desktop: ecosystem follows the fountain center');
    say(await page.evaluate(()=>{
      const layer=document.querySelector('.sky-'+document.documentElement.dataset.renderedTod).getBoundingClientRect();
      const carousel=document.querySelector('.scene-ecosystem[data-fountain-rim]');
      const base=carousel.getBoundingClientRect();
      const ratio=base.width/layer.width, y=(base.top+base.height/2-layer.top)/layer.height;
      const band=getComputedStyle(carousel);
      return ratio>.57 && ratio<.605 && y>.67 && y<.73 && base.height<=112 &&
        band.backgroundImage==='none' && Math.abs((base.x+base.width/2-layer.x)/layer.width-.384)<.025 &&
        carousel.querySelector('a')?.getBoundingClientRect().height>=44;
    }),'desktop: operable carousel fills the centered fountain tier without a detached tray');
    const home=page.locator('#site-navigation a[aria-current="page"]');
    say(await home.count()===1 && await home.evaluate(el=>getComputedStyle(el).backgroundImage.includes('linear-gradient')),
      'desktop: cool floating navigation preserves a distinct active Home');
  }
  const ambience = page.locator('.scene-tools');
  say(!await page.locator('#sound').isVisible() && !await page.locator('.local-environment').isVisible(),
    `${vp.n}: audio and location controls are discreet until requested`);
  await ambience.locator('summary').click();
  say((await page.locator('#vol').boundingBox())?.width>=44 && await page.locator('.local-environment button').isVisible(),
    `${vp.n}: ambience disclosure retains a usable slider and location control`);
  await page.click('#sound');
  say((await page.getAttribute('#sound','aria-checked'))==='true',`${vp.n}: ambient sound toggles on a user gesture`);
  say((await page.textContent('#atmoName'))===await page.evaluate(() => { const h=new Date().getHours(); return h>=5&&h<8?'Dawn':h>=8&&h<17?'Daylight':h>=17&&h<20?'Sunset':'Night'; })&&/\w{3} \d+ – \w{3} \d+/.test(await page.textContent('#seasonWindow')),`${vp.n}: opens on visitor local time with the live season window`);
  await page.click('#home-search-toggle');await page.fill('#home-search-input','PromptOS');
  await page.waitForFunction(()=>document.querySelectorAll('#home-search-results a').length>0,null,{timeout:5000});
  const promptTiles=await page.locator('#ecoTrack .eco-tile:not([hidden])').evaluateAll(nodes=>nodes.map(n=>[n.dataset.name,n.querySelector('a')?.getAttribute('href')]));
  say(JSON.stringify(promptTiles)===JSON.stringify([['PromptOS','https://www.promptos.jussco.company/'],['PromptOS (FCR edition)','https://promptos.foundercontrolroom.org/']])&&/2 in Our Ecosystem/.test(await page.textContent('#home-search-status')),`${vp.n}: header search filters both exact PromptOS editions in Our Ecosystem`);
  const promptOSLink = worldsData.find(w => w.name === 'PromptOS')?.link?.url;
  say(promptOSLink === 'https://www.promptos.jussco.company', `${vp.n}: world registry keeps the verified public PromptOS destination`);
  say((await page.locator('#home-search-results a',{hasText:'PromptOS'}).getAttribute('href'))===new URL(promptOSLink).href,`${vp.n}: PromptOS search result uses the worlds.json link`);
  const hrefFor=async(q,name)=>{await page.fill('#home-search-input',q);await page.waitForFunction(n=>[...document.querySelectorAll('#home-search-results a strong')].some(s=>s.textContent===n),name,{timeout:5000});return page.locator('#home-search-results a',{has:page.locator('strong',{hasText:new RegExp('^'+name+'$')})}).first().getAttribute('href');};
  say((await hrefFor('truth compass','Truth Compass'))==='/portfolio.html',`${vp.n}: portfolio-only projects open the portfolio, never a guessed link`);
  say((await hrefFor('lumora','LUMORA'))==='https://games.jussco.company/lumora/',`${vp.n}: search opens LUMORA preview`);
  const lumoraTile=page.locator('#ecoTrack .eco-tile:not([hidden])');
  const lumoraFallback=lumoraTile.locator('img:not(.eco-emblem-cinema)');
  const lumoraEmblem=lumoraTile.locator('img.eco-emblem-cinema');
  say((await lumoraTile.count())===1 && (await lumoraFallback.count())===1 && (await lumoraFallback.getAttribute('src'))==='/assets/game-lumora.svg' && /LUMORA emblem: glow moon/.test(await lumoraTile.locator('.eco-badge.eco-emblem svg').getAttribute('aria-label')||''),`${vp.n}: Lumora retains its dedicated game illustration and original canon emblem fallback`);
  await lumoraEmblem.evaluate(img=>{img.loading='eager'});
  await page.waitForFunction(()=>{const img=document.querySelector('#ecoTrack .eco-tile:not([hidden]) img.eco-emblem-cinema');return img?.complete&&img.naturalWidth===256&&img.naturalHeight===256},null,{timeout:5000});
  say((await lumoraEmblem.count())===1 && (await lumoraEmblem.getAttribute('src'))==='/assets/cinematic-emblems/lumora.webp' && await lumoraEmblem.evaluate(img=>getComputedStyle(img).objectFit==='contain'&&getComputedStyle(img).opacity==='1'),`${vp.n}: Lumora uses the decoded undistorted cinematic logo while preserving its game fallback`);
  say((await hrefFor('chatquest','ChatQuest'))==='https://games.jussco.company/chatquest/',`${vp.n}: search opens ChatQuest prototype`);
  say((await hrefFor('storyengine','StoryEngine'))==='https://storyengine.jussco.company/',`${vp.n}: StoryEngine search opens its declared limited-access front door`);
  say((await hrefFor('contact','Contact'))==='/contact.html',`${vp.n}: search reaches site pages`);
  await page.fill('#home-search-input','zzqx-nothing');await page.waitForFunction(()=>/Nothing matches/.test(document.querySelector('#home-search-status').textContent),null,{timeout:5000});
  say((await page.locator('#home-search-results li').count())===0,`${vp.n}: no false search results`);
  await page.keyboard.press('Escape');
  say((await page.locator('#ecoTrack .eco-tile[hidden]').count())===0,`${vp.n}: Escape clears the ecosystem search`);
  await page.locator('.header-tools .hdr-btn.soon').first().click();
  say(/coming soon/i.test(await page.textContent('#home-toast')),`${vp.n}: unbuilt top-right features say coming soon`);
  say(!!(await page.locator('html').getAttribute('data-tod')),`${vp.n}: automatic atmosphere is set`);
  const atmoBefore=await page.textContent('#atmoName');await page.click('#atmo');
  say((await page.textContent('#atmoName'))!==atmoBefore,`${vp.n}: atmosphere card is visible and cycles (founder, 2026-11-13: keep the card)`);
  say((await page.locator('.site-header a[href="/ideas.html"]').count())===1,`${vp.n}: Ideas is in the main navigation`);
  if(vp.n==='mobile') {
    const button=page.locator('.menu-toggle');const menu=page.locator('#site-navigation');
    say(!(await menu.isVisible()),'mobile: main navigation starts collapsed');
    await button.click();
    say(await menu.isVisible()&&await button.getAttribute('aria-expanded')==='true','mobile: nav opens');
    await page.keyboard.press('Escape');
    say(!(await menu.isVisible())&&await button.getAttribute('aria-expanded')==='false','mobile: nav closes on Escape');
  }
  for(const route of ['products.html','sites.html','founder.html','contact.html','portfolio.html','services.html','work.html','games/index.html','opportunity-engine.html','universe.html']){
    const res=await page.request.get(url+route);say(res.status()===200,`${vp.n}: ${route} returns 200`);
  }
  await page.goto(url+'support.html',{waitUntil:'load'});
  const supportInput=page.locator('#support-guide-input'), supportAsk=page.locator('#support-ask');
  say(await supportInput.isVisible() && await supportAsk.isEnabled(), `${vp.n}: company support guide is accessible`);
  const supportRequests=[];
  const observeSupportRequest=request=>supportRequests.push(request.url());
  page.on('request',observeSupportRequest);
  await supportInput.fill('Games feedback');
  await supportAsk.click();
  say(/game hub/i.test(await page.locator('#support-guide-reply').innerText()) && await page.locator('#support-guide-link').getAttribute('href')==='https://games.jussco.company/' && await supportInput.inputValue()==='', `${vp.n}: company guide answers and links without sending the entered text`);
  say(supportRequests.length===0 && await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1), `${vp.n}: local support has no network requests or horizontal overflow`);
  page.off('request',observeSupportRequest);
  await page.goto(url+'founder.html',{waitUntil:'load'});
  say((await page.locator('main h1').innerText())==='I build what I wish existed.' &&
    (await page.locator('main .text-panel > p').first().innerText()).includes('Just Use Self Sufficiency. It is a reminder I gave myself: keep going.'),
    `${vp.n}: founder page keeps the approved personal identity and meaning`);
  say(JSON.stringify(await page.locator('main h2').allTextContents())===JSON.stringify(['Why Juss & Co exists','What I actually do','What we are building','The work is still becoming']),
    `${vp.n}: founder page preserves all four approved narrative sections`);
  say((await page.locator('link[rel="canonical"]').getAttribute('href'))==='https://www.jussco.company/founder.html' &&
    (await page.locator('main a[href="/work.html"], main a[href="/portfolio.html"], main a[href="/services.html"], main a[href="https://github.com/jussray"]').count())===4 &&
    await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),
    `${vp.n}: founder route, existing destinations and responsive layout remain intact`);
  await page.goto(url+'products.html',{waitUntil:'load'});
  const publicProducts = await page.content();
  say(!/<pre class="install-cmd"|git clone|npm link|npm install|href="https:\/\/github\.com\/jussray\/(?:juss-protect-me(?:-2)?|aegis|sarissa|medusa)(?:[/"#?])/i.test(publicProducts), `${vp.n}: public products omit security-suite installation instructions and direct source links`);
  say((await page.locator('.install-card').count())===5, `${vp.n}: five security product summaries remain discoverable`);
  say((await page.locator('section[aria-label="Featured products"] > .feature-grid > .feature-card').count())===7,`${vp.n}: all seven featured products on product page`);
  say((await page.locator('.feature-card').filter({has: page.getByRole('heading', {name:'StoryEngine'})}).locator('a.action').getAttribute('href'))==='https://storyengine.jussco.company/',`${vp.n}: StoryEngine product card opens the declared limited-access front door`);
   say((await page.locator('.feature-card a[href="/opportunity-engine.html"]').count())===1,`${vp.n}: Opportunity Engine is a discoverable product route`);
  await page.goto(url+'sites.html',{waitUntil:'load'});
  const expectedDestinations=["https://github.com/jussray","https://www.jussco.company/","https://chief.jussco.company/","https://sync.jussco.company/","https://compass.jussco.company/","https://exactmatch.jussco.company/","https://jussbeautifulhair.com/","https://games.jussco.company/","https://protect.jussco.company/","https://protect2.jussco.company/","https://makevideo.jussco.company/","https://junglejinx.jussco.company/","https://lumora.jussco.company/","https://sarissa.jussco.company/","https://foundercontrolroom.org","https://www.promptos.jussco.company","https://sol.jussco.company","https://truthweaver.jussco.company","https://thinktank.jussco.company/","https://storyengine.jussco.company/","https://sekretbip.net","https://jusspay.jussco.company/"];
  const actualDestinations=await page.locator('a.directory-card').evaluateAll(cards=>cards.map(a=>a.getAttribute('href')));
  say(JSON.stringify(actualDestinations.sort())===JSON.stringify(expectedDestinations.sort()),`${vp.n}: all twenty-two exact public destinations, including GitHub and the canonical company site`);
  const domainNotes=page.locator("#domain-notes");
  say(await domainNotes.count()===1,`${vp.n}: domain status notes are present`);
  say(await domainNotes.locator('a[href="https://chief.foundercontrolroom.org"]').count()===1,`${vp.n}: separate FCR Chief destination is listed`);
  say(JSON.stringify(await domainNotes.locator("code").allTextContents())===JSON.stringify(["parent.sekretbip.net","notes.jussco.company","aegis.foundercontrolroom.org"]),`${vp.n}: intended domains are listed as text, not verified product links`);
  say(await domainNotes.locator("a").count()===1,`${vp.n}: planned domains do not become active links`);
  say(errors.length===0,`${vp.n}: no JS exceptions on new routed pages${errors.length?' — '+errors.join(' | '):''}`);
  await ctx.close();
}
// Public site showcase: the long-form universe retains its original domain proof.

{
  const home = readFileSync(join(ROOT, 'universe.html'), 'utf8');
  const required = [
    'https://chief.jussco.company/',
    'https://sync.jussco.company/',
    'https://compass.jussco.company/',
    'https://exactmatch.jussco.company/',
    'https://jussbeautifulhair.com/',
    'https://protect.jussco.company/',
    'https://protect2.jussco.company/',
    'https://makevideo.jussco.company/',
    'https://junglejinx.jussco.company/',
    'https://lumora.jussco.company/'
  ];
  say(home.includes('id="live-sites"') && home.indexOf('id="live-sites"') < home.indexOf('id="worlds"'), 'site showcase: public destinations appear before project worlds');
  say(required.every((destination) => home.includes('href="' + destination + '"')), 'site showcase: ten external product destinations have direct links');
  say((home.match(/class="live-site-card"/g) || []).length === 11, 'site showcase: eleven public destination cards');
  say(home.includes('individual site availability and functionality may vary'), 'site showcase: deployment evidence is not mislabeled as runtime proof');
  say(home.includes('id="products"') && home.includes('checkout readiness are verified') && (home.match(/class="jc-feature jc-feature--/g) || []).length === 3, 'product marketing: distinct public pathways without unverified purchase claims');
}


say(portfolio.schemaVersion === 1, 'portfolio: schema v1');
say(portfolio.source?.mergeSha === '4a249af8e96da5838e2066bd8cedfa39377f7dd0', 'portfolio: bound to merged FCR identity map');
say(portfolio.source?.technicalInventory === 'site/data/systems.json', 'portfolio: technical independence reconciles through systems inventory');
say(/non-authorizing/i.test(portfolio.authority || ''), 'portfolio: remains non-authorizing');
say(portfolio.projects.length === 20, 'portfolio: 20 public-safe canonical project identities');
say(new Set(projectSlugs).size === projectSlugs.length, 'portfolio: canonical slugs unique');
say(JSON.stringify([...featuredSlugs, ...overlaySlugs].sort()) === JSON.stringify(declaredFeatured), 'portfolio: featured-world declaration matches canonical flags plus noncanonical overlays');
say(worldOverlays.every((overlay) =>
  overlay.canonicalIdentity === false &&
  overlay.source === 'site/data/worlds.json' &&
  !projectBySlug.has(overlay.slug) &&
  worlds.worlds.some((world) => worldSlugByName.get(world.name) === overlay.slug &&
    world.name === overlay.name && world.repo === overlay.repository && world.label === overlay.publicLabel)
), 'portfolio: featured world overlays preserve canonical company boundary and match world registry');
say(portfolio.featuredWorlds.length === worlds.worlds.length, 'portfolio: featured count matches worlds.json');
say(worlds.worlds.every((world) => {
  const slug = worldSlugByName.get(world.name);
  return slug && portfolio.featuredWorlds.includes(slug) &&
    (projectBySlug.get(slug) || overlayBySlug.get(slug))?.publicLabel === world.label;
}), 'portfolio: featured public labels agree with worlds.json');
say(projectBySlug.get('storyengine')?.link === 'https://storyengine.jussco.company/' && projectBySlug.get('sekret-bip')?.link === 'https://sekretbip.net' && projectBySlug.get('sync-party')?.link === 'https://sync.jussco.company/', 'portfolio: public front doors match founder declarations, StoryEngine remains limited-access');
say(forbiddenProjectionTokens.every((token) => !projectionText.includes(token)), 'portfolio: internal/private/legacy carriers stay out of public projection');
say(expectedOS.every((name) => publicStandaloneSystems.includes(name)), 'systems: public standalone technical identities remain represented');
say(projectBySlug.get('proof-core')?.technicalForm === 'standalone_os_prototype', 'portfolio: Proof Core stays a prototype rather than being promoted to a company');
say(['truth-compass', 'truth-weaver', 'exact-match-engine'].every((slug) => projectBySlug.get(slug)?.technicalForm === 'standalone_os'), 'portfolio: standalone system form is preserved without changing commercial role');

// Browser receipt: verify the actual HTML script attaches and emits fixed, non-personal fields.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => {
    window.__jcConversionEvents = [];
    window.zaraz = { track(name, properties) { window.__jcConversionEvents.push({ name, properties }); } };
  });
  const page = await ctx.newPage();
  // Deterministic first-party receiver fixture: PR checks must not call production.
  await page.route('**/_telemetry/v1', (route) => route.fulfill({ status: 204, body: '' }));
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto(universeUrl, { waitUntil: 'load' });
  await page.locator('#copyBtn').click();
  await page.locator('.card').nth(3).click();
  const receipt = await page.evaluate(() => window.__jcConversionEvents);
  say(JSON.stringify(receipt.map((x) => x.name)) === JSON.stringify(['contact_click', 'world_detail_open']),
    'conversion browser: copy contact and world card emit exact intended events');
  say(receipt.length === 2 && receipt.every((x) => x.properties.project === 'juss-and-co' &&
    Object.keys(x.properties).sort().join(',') === 'action,project,schema,surface'),
    'conversion browser: fixed anonymized event properties');
  say(errors.length === 0, 'conversion browser: tracking causes no page errors');
  await ctx.close();
}
// RFC 9116: verify the real static disclosure path in Chromium, not only file existence.
{
  const page = await browser.newPage();
  const response = await page.goto(new URL('.well-known/security.txt', url).href, { waitUntil: 'domcontentloaded' });
  const body = response ? await response.text() : '';
  const mime = response?.headers()['content-type'] || '';
  say(response?.status() === 200, 'security.txt: HTTP 200');
  say(mime.toLowerCase().startsWith('text/plain'), 'security.txt: text/plain response');
  say(/^Contact: mailto:security@jussco\.company$/m.test(body), 'security.txt: founder-approved reporting contact (mailto:security@jussco.company)');
  const expiration = body.match(/^Expires: ([^\r\n]+)$/m);
  say(Boolean(expiration && Date.parse(expiration[1]) > Date.now()), 'security.txt: future expiration');
  say((body.match(/^Canonical: https:\/\/(www\.)?jussco\.company\/\.well-known\/security\.txt$/gm) || []).length === 2, 'security.txt: canonical apex + www');
  await page.close();
}

for (const mode of ['abort', 'malformed']) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const page = await ctx.newPage();
  // Deterministic first-party receiver fixture: PR checks must not call production.
  await page.route('**/_telemetry/v1', (route) => route.fulfill({ status: 204, body: '' }));
  await page.route('**/data/connectors.json', (r) => mode === 'abort'
    ? r.abort()
    : r.fulfill({ status: 200, contentType: 'application/json', body: '{not json' }));
  await page.goto(universeUrl, { waitUntil: 'load' });
  await page.waitForFunction(() => document.querySelectorAll('.os-card').length === 5, null, { timeout: 5000 });
  const osCardCount = await page.locator('.os-card').count();
  const connectorClaimCount = await page.locator('.os-connectors').count();
  say(osCardCount === 5, `isolation: connectors.json ${mode} still renders 5 OS cards`);
  say(connectorClaimCount === 0, `isolation: connectors.json ${mode} renders no connector claims`);
  await ctx.close();
}
// Outcome Edit: no unapproved, wrong-destination, or unproven stories may render.
for (const mode of ['empty', 'mixed', 'unavailable']) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  // Deterministic first-party receiver fixture: PR checks must not call production.
  await page.route('**/_telemetry/v1', (route) => route.fulfill({ status: 204, body: '' }));
  await page.route('**/data/approved-stories.json', (route) => {
    if (mode === 'unavailable') return route.abort();
    const stories = mode === 'empty' ? [] : [
      { title: 'Unapproved', summary: 'Hidden', project: 'Test', proofUrl: 'https://example.org/proof', destination: 'jussco.company', approved: false, publicationApproved: true },
      { title: 'Wrong destination', summary: 'Hidden', project: 'Test', proofUrl: 'https://example.org/proof', destination: 'other.example', approved: true, publicationApproved: true },
      { title: 'No public proof', summary: 'Hidden', project: 'Test', destination: 'jussco.company', approved: true, publicationApproved: true },
      { title: 'Approved test fixture', summary: 'Public test only', project: 'Test', proofUrl: 'https://example.org/proof', destination: 'jussco.company', approved: true, publicationApproved: true }
    ];
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ schema: 'jussco/approved-stories@v1', stories }) });
  });
  await page.goto(universeUrl, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  const titles = await page.locator('#outcome-stories h3').allTextContents();
  say(JSON.stringify(titles) === JSON.stringify(mode === 'mixed' ? ['Approved test fixture'] : []), `outcomes: ${mode} publication filter`);
  say(await page.locator('#outcome-empty').isVisible() === (mode !== 'mixed'), `outcomes: ${mode} empty state`);
  await ctx.close();
}
for (const vp of [{ n: 'desktop', w: 1440, h: 900 }, { n: 'tablet', w: 834, h: 1112, m: true }, { n: 'mobile', w: 390, h: 844, m: true }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: !!vp.m, hasTouch: !!vp.m }); const page = await ctx.newPage();
  // Deterministic first-party receiver fixture: PR checks must not call production.
  await page.route('**/_telemetry/v1', (route) => route.fulfill({ status: 204, body: '' }));
  const errors = []; page.on('pageerror', (e) => errors.push(String(e))); // Chromium may abort a non-blocking keepalive POST when this test closes the page; only that exact abort is excluded.
  page.on('requestfailed', (r) => { const abortedTelemetry = new URL(r.url()).pathname === '/_telemetry/v1' && r.failure()?.errorText === 'net::ERR_ABORTED'; if (!abortedTelemetry && !/fonts\.(googleapis|gstatic)\.com/.test(r.url())) errors.push(`${r.failure()?.errorText} ${r.url()}`); }); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(universeUrl, { waitUntil: 'load' }); await page.waitForFunction(() => document.querySelectorAll('.os-card').length === 5); await page.waitForTimeout(300);
  say((await page.locator('link[rel="canonical"]').count()) === 1 && (await page.locator('link[rel="canonical"]').getAttribute('href')) === 'https://www.jussco.company/universe.html', `${vp.n}: legacy universe canonical`);
  say((await page.title()) === 'Juss & Co | Juss Rayy, Product & AI Systems Builder', `${vp.n}: search title binds Juss & Co to Juss Rayy`);
  say((await page.locator('meta[name="description"]').getAttribute('content'))?.includes("Juss Rayy's founder studio"), `${vp.n}: meta description names founder and studio`);
  say((await page.locator('meta[property="og:url"]').getAttribute('content')) === 'https://www.jussco.company/' && (await page.locator('meta[property="og:image"]').getAttribute('content')) === 'https://www.jussco.company/assets/hero.jpg', `${vp.n}: absolute canonical social metadata`);
  say((await page.locator('meta[name="twitter:card"]').getAttribute('content')) === 'summary_large_image', `${vp.n}: twitter card metadata`);
  const schema = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  const schemaTypes = (schema['@graph'] || []).map((x) => x['@type']);
  say(['Person','Organization','WebSite'].every((x) => schemaTypes.includes(x)), `${vp.n}: Person Organization WebSite structured data`);
  say(/Juss Rayy/.test(await page.locator('.founder-line').innerText()) && /Full-Stack AI Systems Builder/.test(await page.locator('.founder-line').innerText()), `${vp.n}: visible founder identity`);
  say((await page.locator('a[href="/services.html"]').count()) >= 3, `${vp.n}: Work with Juss path linked from homepage`);
  say((await page.locator('a[href="/work.html"]').count()) >= 2, `${vp.n}: Selected Work path linked from homepage`);
  const portfolioDownload = page.locator('#portfolioDownload');
  say(await portfolioDownload.count() === 1, `${vp.n}: The Why has exactly one portfolio download button`);
  say(await portfolioDownload.getAttribute('href') === 'https://github.com/jussray/jussray/raw/refs/heads/main/AI_EVALUATION_PORTFOLIO_PACKET.md' &&
    await portfolioDownload.getAttribute('target') === '_blank' &&
    (await portfolioDownload.getAttribute('rel'))?.split(/\s+/).includes('noopener') &&
    (await portfolioDownload.getAttribute('rel'))?.split(/\s+/).includes('noreferrer'),
    `${vp.n}: portfolio packet link opens in a safe new tab`);
  say((await portfolioDownload.innerText()).includes('Download my portfolio packet') && await portfolioDownload.isVisible(),
    `${vp.n}: portfolio download button is visible and accurately labeled`);
  const resources=page.locator('#resources');
  say(await resources.count() === 1 && await resources.isVisible(), `${vp.n}: public resources visible`);
  for (const name of ['juss-co-company-overview.pdf','juss-co-selected-work-evidence.pdf']) {
    const link=resources.locator('a[href="/downloads/'+name+'"]');
    say(await link.count() === 1 && await link.getAttribute('target') === '_blank' &&
      (await link.getAttribute('rel'))?.includes('noopener') && (await link.getAttribute('rel'))?.includes('noreferrer'),
      `${vp.n}: ${name} safe new-tab link`);
    const pdf=await page.request.get(url+'downloads/'+name);
    say(pdf.status() === 200 && (await pdf.body()).subarray(0,8).toString() === '%PDF-1.4',
      `${vp.n}: ${name} actual PDF`);
  }
  const companyEmail=await page.locator('#mail').textContent();
  say(companyEmail==='founder@jussco.company' && (await page.locator('#mail').getAttribute('href'))==='mailto:'+companyEmail, `${vp.n}: company email text and mailto match business address`);
  const directory=page.locator('#projectContactDirectory');
  await directory.waitFor({state:'visible',timeout:5000});
  say(await directory.isVisible(), `${vp.n}: per-project contact directory available`);
  await directory.locator('summary').click();
  const routes=await page.locator('#projectContactList li').evaluateAll(nodes=>nodes.map(li=>({name:li.querySelector('strong')?.textContent,href:li.querySelector('a')?.getAttribute('href'),text:li.querySelector('a')?.textContent,shared:li.querySelector('small')?.textContent||''})));
  const byName=Object.fromEntries(routes.map(r=>[r.name,r]));
  say(routes.length===EXPECTED_WORLDS.length, `${vp.n}: every world has a discoverable project contact`);
  say(byName['Founder Control Room']?.href==='mailto:support@foundercontrolroom.org' && byName['Juss Beautiful Hair']?.href==='mailto:hello@jussbeautifulhair.com' && byName["Se'kret Bip"]?.href==='mailto:founder@sekretbip.net' && byName['Bip Jr']?.href==='mailto:support@sekretbip.net', `${vp.n}: domain-specific FCR, hair and Bip routing preserved`);
  say(routes.every(r=>r.href==='mailto:'+r.text && !r.href.includes('[')) && !routes.some(r=>r.name!=='Juss Beautiful Hair' && r.href.endsWith('@jussbeautifulhair.com')), `${vp.n}: project emails have matching mailto and no hair-store leakage`);
  say(byName['StoryEngine']?.href==='mailto:support@jussco.company' && byName['StoryEngine']?.shared.includes('Shared'), `${vp.n}: projects without proven mailboxes show shared company support`);

  say((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) === 0, `${vp.n}: no horizontal overflow`);
  say(await page.evaluate(() => document.querySelector('.top .brand').getBoundingClientRect().height <= 44), `${vp.n}: header wordmark stays on one line`);
  say(await page.evaluate(() => document.querySelector('.top .btn').getBoundingClientRect().right <= window.innerWidth - 16), `${vp.n}: header CTA stays inside the side gutter`);
  say(await page.locator('.hero .h-brand').isVisible() && (await page.locator('.hero .h-line').innerText()).includes('Turn thoughts into'), `${vp.n}: cinematic living-world artwork and real-text headline render`);
  say(await page.evaluate(() => new Promise((resolve) => {
    const img = new Image(); img.onload = () => resolve(img.naturalWidth > 0);
    img.onerror = () => resolve(false); img.src = '/assets/ideas-night.webp';
  })), `${vp.n}: hero artwork asset resolves`);
  say((await page.locator('#products .jc-feature').count()) === 3, `${vp.n}: three product pathways render`);
  say((await page.locator('.jc-feature--shop a').getAttribute('href')) === 'https://jussbeautifulhair.com/' &&
      (await page.locator('.jc-feature--play a').getAttribute('href')) === 'https://sync.jussco.company/' &&
      (await page.locator('.jc-feature--coming a').getAttribute('href')) === '/portfolio.html',
      `${vp.n}: shop, public experience, and coming-soon destinations remain distinct`);
  if (vp.n === 'mobile') say(await page.evaluate(() => {
    const scene = document.querySelector('.jc-scene')?.getBoundingClientRect();
    const eyebrow = document.querySelector('.hero .eyebrow')?.getBoundingClientRect();
    const title = document.querySelector('.hero .h-brand')?.getBoundingClientRect();
    return !!eyebrow && !!title && title.left >= 12 && title.right <= window.innerWidth - 12;
  }), 'mobile: artwork clears headline and wordmark stays in viewport');
  if (vp.n === 'mobile') say(await page.evaluate(() => { const top = (el) => el.getBoundingClientRect().top + window.scrollY; return top(document.querySelector('.hero .eyebrow')) >= top(document.querySelector('#ecosystem')) + document.querySelector('#ecosystem').getBoundingClientRect().height; }), 'mobile: hero eyebrow sits below the ecosystem band (page coordinates)');
  say((await page.$$('.card')).length === EXPECTED_WORLDS.length, `${vp.n}: ${EXPECTED_WORLDS.length} portfolio worlds`);
  say((await page.locator('.os-card').count()) === 5, `${vp.n}: five public standalone OS builds`);
  say(JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.os-card h3')].map((e) => e.textContent))) === JSON.stringify(expectedOS), `${vp.n}: standalone OS identities preserved`);
  const worldNames = await page.evaluate(() => [...document.querySelectorAll('.card h3')].map((e) => e.textContent));
  say(['Bip Jr','PromptOS','SolContinuity','Untold Stories','SWEATS','SleepWealth Agent','Think Tank','Alexa Commerce Engine','Ayure'].every((n) => worldNames.includes(n)), `${vp.n}: remaining portfolio worlds render`);
  say((await page.innerText('#filters .chip[data-group=""] .n')) === String(EXPECTED_WORLDS.length).padStart(2,'0'), `${vp.n}: world count follows registry`);
  say((await page.locator('#worldSummaryCount').innerText()) === `${EXPECTED_WORLDS.length} worlds. One shared belief.`, `${vp.n}: public world summary follows registry`);
  say((await page.locator('.os-card').count()) === 5, `${vp.n}: five public standalone OS builds`);
  say(/legal-navigation and notice-research product/i.test(await page.locator('.os-card').first().innerText()), `${vp.n}: Truth Weaver public identity matches legal product`);
  say(JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.os-card h3')].map((e) => e.textContent))) === JSON.stringify(expectedOS), `${vp.n}: standalone OS identities preserved`);
  say((await page.locator('.os-card').first().locator('a.os-link').getAttribute('href')) === 'https://truthweaver.jussco.company', `${vp.n}: Truth Weaver card links to verified custom domain`);
  say((await page.evaluate(() => [...document.querySelectorAll('.os-kind')].every((e) => e.textContent === 'Standalone OS'))), `${vp.n}: every public system is labeled standalone OS`);
  say((await page.evaluate((names) => [...document.querySelectorAll('.os-card')].every((c) => { const text=c.innerText.toLowerCase(); return names.every((n) => text.includes(n.toLowerCase())); }), EXPECTED_CONNECTORS)), `${vp.n}: every standalone OS exposes Exa Notion Linear Slack fabric`);
  say((await page.evaluate(() => document.querySelector('.os-card:nth-child(3)')?.innerText.toLowerCase().includes('blocked'))), `${vp.n}: Exact Match connector fabric remains visibly blocked`);
  say((await page.evaluate(() => ![...document.querySelectorAll('.os-connectors span')].some((e) => e.dataset.state === 'connected'))), `${vp.n}: no connector claims connected without runtime proof`);
  say((await page.evaluate(() => [...document.querySelectorAll('.os-card')].every((c) => c.querySelector('.os-embed') && /already embedded in/i.test(c.querySelector('.os-embed').innerText)))), `${vp.n}: embedded relationships render without demoting identity`);
  say(!(await page.evaluate(() => document.getElementById('surfaceStrip').hidden)) && /Sync Playtest Signups/.test(await page.innerText('#surfaceStrip')) && /Sync Party/.test(await page.innerText('#surfaceStrip')), `${vp.n}: Sync supporting surface rolls up under Sync Party`);
  say(!/ULTRATHINK/.test(await page.innerText('#systems')), `${vp.n}: internal ULTRATHINK carriers stay off public systems surface`);
  say((await page.locator('a[href="portfolio.html"]').count()) === 1, `${vp.n}: complete portfolio is discoverable from primary nav`);
  say((await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0).length)) === 0, `${vp.n}: no broken images`);
  say((await page.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href')).filter((h) => h.length > 1 && !document.querySelector(h)).length)) === 0, `${vp.n}: no dead anchors`);
  const undersizedTargets = await page.evaluate(() => [...document.querySelectorAll('a,button')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height < 40; }).map((e) => ({ tag: e.tagName.toLowerCase(), className: String(e.className).slice(0, 100), text: (e.textContent || '').trim().slice(0, 48), height: Math.round(e.getBoundingClientRect().height * 10) / 10 })).slice(0, 16));
  say(undersizedTargets.length === 0, `${vp.n}: tap targets >= 40px${undersizedTargets.length ? ' — ' + JSON.stringify(undersizedTargets) : ''}`);
  await page.click('.card:nth-child(4)'); await page.waitForTimeout(200);
  say((await page.innerText('#dName')) === 'Juss Beautiful Hair', `${vp.n}: drawer opens JBH`);
  say(/jussbeautifulhair\.com/.test((await page.getAttribute('#dCta a', 'href')) || ''), `${vp.n}: JBH link present`);
  say(!(await page.evaluate(() => document.getElementById('dContacts').hidden)), `${vp.n}: founder contacts render from data/worlds.json`);
  say((await page.locator('#dContactList a[href="mailto:hello@jussbeautifulhair.com"]').count()) >= 1, `${vp.n}: hair world displays clickable hair-store email (hello@)`);
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  say(await page.evaluate(() => document.getElementById('drawer').hidden), `${vp.n}: Escape closes drawer`);
  await page.click('.chip[data-group="Ideas & systems"]'); await page.waitForTimeout(150);
  say(JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.card')].filter((c) => !c.hidden).map((c) => c.querySelector('h3').textContent))) === JSON.stringify(IDEA_WORLDS), `${vp.n}: filter chips follow world registry`);
  await page.locator('#proof').scrollIntoViewIfNeeded(); await page.click('.step:nth-child(5)'); await page.waitForTimeout(150);
  say(/^05 · PROVE$/i.test(await page.innerText('#sdName')), `${vp.n}: proof step detail`);
  say((await page.evaluate(() => window.JC && window.JC.quoteCount())) >= 5, `${vp.n}: quotes loaded from data`);
  const q0 = await page.innerText('#qText'); await page.click('#qNext'); await page.waitForTimeout(600); say((await page.innerText('#qText')) !== q0, `${vp.n}: quote rotates`);
  say(/@/.test(await page.innerText('#mail')) && !/\[/.test(await page.innerText('#mail')), `${vp.n}: real company email rendered`);
  say(errors.length === 0, `${vp.n}: no console errors${errors.length ? ' — ' + errors.join(' | ') : ''}`);
  await page.screenshot({ path: `proof/site/${vp.n}.png`, fullPage: true });

  const servicePage = await ctx.newPage();
  const serviceErrors = [];
  servicePage.on('pageerror', (e) => serviceErrors.push(String(e)));
  servicePage.on('requestfailed', (r) => { if (!/fonts\.(googleapis|gstatic)\.com/.test(r.url())) serviceErrors.push(`${r.failure()?.errorText} ${r.url()}`); });
  servicePage.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) serviceErrors.push(m.text()); });
  await servicePage.goto(`${url}services.html`, { waitUntil: 'load' });
  say((await servicePage.title()) === 'Work with Juss | Product & AI Systems Builder', `${vp.n}: services search title`);
  say((await servicePage.locator('link[rel="canonical"]').getAttribute('href')) === 'https://www.jussco.company/services.html', `${vp.n}: services canonical URL`);
  const serviceText = await servicePage.locator('body').innerText();
  say(/Work with Juss Rayy/i.test(serviceText) && !/Sajay|Juss Digital/i.test(serviceText), `${vp.n}: current Juss identity only`);
  say(['$49','$149','$399'].every((x) => serviceText.includes(x)), `${vp.n}: three fixed-price service offers`);
  const inquiryIntents = await servicePage.locator('a[href^="/contact.html?intent="]').evaluateAll(nodes => nodes.map(node => new URL(node.getAttribute('href'), 'https://www.jussco.company').searchParams.get('intent')));
  say(JSON.stringify(inquiryIntents) === JSON.stringify(['quick-audit-49','fix-sprint-149','build-sprint-399','launch-diagnosis-149','health-check-25']), `${vp.n}: five exact booking-form inquiry paths`);
  say((await servicePage.locator('a[href^="mailto:founder@jussco.company"]').count()) >= 1, `${vp.n}: company email inquiry path remains`);
  const repairStages = await servicePage.locator('#repair-flow [data-repair-stage]').evaluateAll(nodes => nodes.map(node => node.getAttribute('data-repair-stage')));
  say(JSON.stringify(repairStages) === JSON.stringify(['scope','reproduce','local-proof','live-fix','live-proof','receipt']), `${vp.n}: local proof precedes authorized live fix and live readback`);
  say((await servicePage.locator('#health-check .tag').isVisible()) && /^Introductory option · \$25$/i.test((await servicePage.locator('#health-check .tag').innerText()).trim()), `${vp.n}: health check is a separate live manual-rail offer`);
  say((await servicePage.locator('#repair-flow a[href="#start"]').count()) === 1, `${vp.n}: repair request uses existing inquiry route`);
  const repairWorkspace = servicePage.locator('#repair-flow a[href="https://foundercontrolroom.org/control-room/github-workspace.html"]');
  say(await repairWorkspace.count() === 1 && await repairWorkspace.getAttribute('referrerpolicy') === 'no-referrer' && await repairWorkspace.isVisible(), `${vp.n}: authorized operator workspace has a fixed destination and no customer payload`);
  say(/does not automatically edit an external website/i.test(serviceText), `${vp.n}: repair authority boundary remains visible`);
  say((await servicePage.locator('a[href*="linkedin.com/in/juss-rayy"]').count()) === 1, `${vp.n}: founder LinkedIn inquiry path`);
  say((await servicePage.locator('a[href*="PORTFOLIO_CASE_STUDIES.md"]').count()) === 1, `${vp.n}: case-study proof path`);
  say((await servicePage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) === 0, `${vp.n}: services no horizontal overflow`);
  say(/not proof that payment was collected/i.test(serviceText), `${vp.n}: payment truth boundary visible`);
  say(/Do not send passwords, API keys, payment credentials/i.test(serviceText), `${vp.n}: secret-sharing warning visible`);
  say(serviceErrors.length === 0, `${vp.n}: services no console errors${serviceErrors.length ? ' — ' + serviceErrors.join(' | ') : ''}`);
  await servicePage.screenshot({ path: `proof/site/services-${vp.n}.png`, fullPage: true });
  await ctx.close();
}

for (const vp of [{ n: 'portfolio-desktop', w: 1440, h: 900 }, { n: 'portfolio-mobile', w: 390, h: 844, m: true }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: !!vp.m, hasTouch: !!vp.m, reducedMotion: 'reduce' }); const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('requestfailed', (r) => { if (!/fonts\.(googleapis|gstatic)\.com/.test(r.url())) errors.push(`${r.failure()?.errorText} ${r.url()}`); }); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  const response = await page.goto(`${url}portfolio#map-title`, { waitUntil: 'load' });
  say(response?.status() === 200, `${vp.n}: canonical map URL responds`);
  await page.waitForFunction(() => document.querySelectorAll('#filters button').length > 1 && document.querySelectorAll('#projects .project').length === 20);
  say((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) === 0, `${vp.n}: no horizontal overflow`);
  const mapView = await page.evaluate(() => {
    const title = document.getElementById('map-title').getBoundingClientRect();
    const header = document.querySelector('.top').getBoundingClientRect();
    const filters = document.getElementById('filters');
    return { visible: title.top >= header.bottom - 1 && title.bottom < innerHeight,
      scrollableFilters: filters.scrollWidth > filters.clientWidth };
  });
  say(mapView.visible, `${vp.n}: hash target visible below the sticky header`);
  if (vp.m) say(mapView.scrollableFilters, `${vp.n}: filters scroll inside the map, not the page`);
  say((await page.locator('#projects .project').count()) === 20, `${vp.n}: renders all 20 public-safe identities`);
  say((await page.locator('#worldOverlays .project[data-noncanonical="true"]').count()) === worldOverlays.length &&
    (await page.locator('#worldOverlays h3').allTextContents()).every((name) => worldOverlays.some((overlay) => overlay.name === name)) &&
    (await page.locator('#worldOverlays .state').allTextContents()).every((label) => worldOverlays.some((overlay) => overlay.publicLabel === label)),
    `${vp.n}: homepage-only experimental world is visible without becoming a canonical project`);
  const names = await page.locator('#projects .project h3').allTextContents();
  say(['AYURE', 'Truth Weaver Counsel', 'Exact Match Engine', 'Living Truth', 'Proof Core'].every((name) => names.includes(name)), `${vp.n}: reconciled projects are present`);
  say(((await page.textContent('#countLine')) || '').startsWith('20 of 20'), `${vp.n}: portfolio count is data-derived`);
  const story = page.locator('#projects .project', { has: page.locator('h3', { hasText: 'StoryEngine' }) });
  say((await story.locator('a.open').getAttribute('href')) === 'https://storyengine.jussco.company/', `${vp.n}: StoryEngine opens its declared front-door link`);
  const sync = page.locator('#projects .project', { has: page.locator('h3', { hasText: 'SYNC Party' }) });
  say((await sync.locator('.state').textContent()) === worlds.worlds.find(w=>w.name==='Sync Party')?.label, `${vp.n}: Sync Party preserves the currently declared evidence status`);
  await page.click('button[data-category="Founder software"]'); await page.waitForTimeout(100);
  say((await page.locator('#worldOverlays .project').count()) === 0, `${vp.n}: experimental worlds stay separate from canonical project category filters`);
  say((await page.locator('#projects .project').count()) === 10, `${vp.n}: category filter renders ten founder-software identities`);
  say(((await page.textContent('#countLine')) || '').startsWith('10 of 20'), `${vp.n}: filtered count updates`);
  const founderFilter = page.locator('button[data-category="Founder software"]');
  say((await founderFilter.textContent()).includes('(10)') &&
    new URL(page.url()).searchParams.get('category') === 'Founder software',
    `${vp.n}: category count and shareable URL reflect the public projection`);
  await page.reload();
  await page.waitForFunction(() => document.querySelector('button[data-category="Founder software"]')?.getAttribute('aria-pressed') === 'true');
  say((await page.locator('#projects .project').count()) === 10 &&
    (await page.locator('#worldOverlays .project').count()) === 0,
    `${vp.n}: persisted category link restores only the published category`);
  say((await page.evaluate(() => [...document.querySelectorAll('a,button')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height < 40; }).length)) === 0, `${vp.n}: tap targets >= 40px`);
  say(errors.length === 0, `${vp.n}: no console errors${errors.length ? ' — ' + errors.join(' | ') : ''}`);
  await page.screenshot({ path: `proof/site/${vp.n}.png`, fullPage: true }); await ctx.close();
}
// Portfolio without JavaScript: the published snapshot must carry every canonical identity
// exactly as site/data/portfolio.json declares it (names, labels, descriptions, link decisions).
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false }); const page = await ctx.newPage();
  await page.goto(`${url}portfolio.html`, { waitUntil: 'load' });
  const cards = await page.$$eval('#projects .project', (els) => els.map((el) => ({
    slug: el.dataset.slug, name: el.querySelector('h3')?.textContent, label: el.querySelector('.state')?.textContent,
    desc: el.querySelector('.desc')?.textContent, link: el.querySelector('a.open')?.getAttribute('href') || null })));
  say(cards.length === portfolio.projects.length, `portfolio no-JS: all ${portfolio.projects.length} identities in the initial HTML`);
  say(portfolio.projects.every((p, i) => cards[i] && cards[i].slug === p.slug && cards[i].name === p.name && cards[i].label === p.publicLabel &&
    cards[i].desc === p.description && cards[i].link === (p.link || null)), 'portfolio no-JS: names, labels, descriptions and links match portfolio.json exactly');
  say(cards.every((c) => c.link === null || portfolio.projects.some((p) => p.link === c.link)), 'portfolio no-JS: no invented links');
  say((await page.locator('#worldOverlays .project[data-noncanonical="true"]').count()) === worldOverlays.length, 'portfolio no-JS: noncanonical overlay published separately');
  say(((await page.textContent('#countLine')) || '').startsWith(`${portfolio.projects.length} of ${portfolio.projects.length}`), 'portfolio no-JS: count line published');
  say((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) === 0, 'portfolio no-JS: no horizontal overflow');
  await ctx.close();
}
// Portfolio data outage: the truthful published snapshot stays; nothing is removed or invented.
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const page = await ctx.newPage();
  await page.route('**/data/portfolio.json', (r) => r.abort());
  await page.goto(`${url}portfolio.html`, { waitUntil: 'load' });
  await page.waitForFunction(() => /live data unavailable/.test(document.getElementById('countLine').textContent), null, { timeout: 5000 });
  say((await page.locator('#projects .project').count()) === portfolio.projects.length, 'portfolio outage: published snapshot kept when JSON fetch fails');
  await ctx.close();
}
// Sauce Guard must reject unsafe copy from a fulfilled feed, not just an unavailable URL.
{
  const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true }); const page = await ctx.newPage();
  const unsafe = structuredClone(portfolio);
  unsafe.projects[0].description = 'Synthetic fixture: DEMO_CONNECTOR_API_KEY';
  await page.route('**/data/portfolio.json', (r) => r.fulfill({ json: unsafe }));
  await page.goto(`${url}portfolio#map-title`, { waitUntil: 'load' });
  await page.waitForFunction(() => /live data unavailable/.test(document.getElementById('countLine').textContent));
  const cards = page.locator('#projects .project');
  say(await cards.count() === portfolio.projects.length, 'portfolio copy guard: preserves full published snapshot');
  say(await cards.first().locator('.desc').textContent() === portfolio.projects[0].description, 'portfolio copy guard: unsafe replacement not rendered');
  await ctx.close();
}
/* ---------- Games hub: code-level Playwright proof at exact source ---------- */
for (const vp of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'mobile', width: 390, height: 844 }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  const page = await ctx.newPage();
  // Deterministic first-party receiver fixture: PR checks must not call production.
  await page.route('**/_telemetry/v1', (route) => route.fulfill({ status: 204, body: '' })); const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  const response = await page.goto(url + 'games/index.html', { waitUntil: 'load' });
  say(response?.status() === 200, `games hub: ${vp.name} responds 200`);
  const headings = await page.locator('article.card h3').allTextContents();
  say(['SYNC', 'LUMORA', 'ChatQuest', 'Bip & Seek'].every(n => headings.includes(n)), `games hub: ${vp.name} all four worlds shown`);
  const editions = await page.locator('.edition h4').allTextContents();
  say(editions.length === 3 && ['Live Site SYNC', 'Chat SYNC', 'Lovable SYNC'].every(n => editions.some(x => x.includes(n))), `games hub: ${vp.name} distinct SYNC editions`);
  const links = await page.locator('.edition a.action').evaluateAll(nodes => nodes.map(x => x.getAttribute('href')));
  say(links.length === 3 && links.includes('https://sync.jussco.company/') && links.includes('https://sync.jussco.company/chat/') && links.includes('https://sync-playtest.lovable.app/'), `games hub: ${vp.name} canonical destinations`);
  say((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `games hub: ${vp.name} no horizontal overflow`);
  say(await page.locator('.card:has(h3:text("LUMORA")) a[href="https://games.jussco.company/lumora/"]').count() === 1 && await page.locator('.card:has(h3:text("ChatQuest")) a[href="https://games.jussco.company/chatquest/"]').count() === 1, `games hub: ${vp.name} both approved preview entries are present`);
  say(errors.length === 0, `games hub: ${vp.name} no JS errors`);
  await page.screenshot({ path: `proof/site/games-${vp.name}.png`, fullPage: true });
  await ctx.close();
}


/* ---------- Builds for others: honest status, no unconsented client names ---------- */
for (const vp of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'mobile', width: 390, height: 844 }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  const page = await ctx.newPage();
  await page.route('**/_telemetry/v1', (route) => route.fulfill({ status: 204, body: '' }));
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  const response = await page.goto(url + 'builds.html', { waitUntil: 'load' });
  say(response?.status() === 200, `builds: ${vp.name} responds 200`);
  const pills = await page.locator('article.build .pill').allTextContents();
  say(pills.length === 2 && pills.includes('Built · not on a domain yet') && pills.includes('Building · not launched'), `builds: ${vp.name} two builds with honest status`);
  say(!/Pappa|Razzy|Bleeding/i.test(await page.locator('body').innerText()), `builds: ${vp.name} no unconsented client names`);
  say((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `builds: ${vp.name} no horizontal overflow`);
  say(errors.length === 0, `builds: ${vp.name} no JS errors`);
  await page.screenshot({ path: `proof/site/builds-${vp.name}.png`, fullPage: true });
  await ctx.close();
}

for (const vp of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'mobile', width: 390, height: 844 }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.name === 'mobile', hasTouch: vp.name === 'mobile' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(`${url}work.html`, { waitUntil: 'load' });
  say((await page.title()) === 'Selected Work | Juss Rayy · Juss & Co', `work page: ${vp.name} title`);
  say((await page.locator('link[rel="canonical"]').getAttribute('href')) === 'https://www.jussco.company/work.html', `work page: ${vp.name} canonical`);
  say((await page.locator('article.card').count()) === 3, `work page: ${vp.name} three selected case studies`);
  say((await page.locator('a[href="https://sekretbip.net/"]').count()) === 1, `work page: ${vp.name} Se’kret Bip public route`);
  say((await page.locator('a[href="https://foundercontrolroom.org/"]').count()) === 1, `work page: ${vp.name} FCR public route`);
  say((await page.locator('a[href="https://sync.jussco.company/"]').count()) === 1, `work page: ${vp.name} SYNC public route`);
  say((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `work page: ${vp.name} no horizontal overflow`);
  say(errors.length === 0, `work page: ${vp.name} no JS errors`);
  await page.screenshot({ path: `proof/site/work-${vp.name}.png`, fullPage: true });
  await ctx.close();
}


/* ---------- Creation Core idea generator ---------- */
for (const vp of [{ n: 'ideas-desktop', w: 1440, h: 900 }, { n: 'ideas-tablet', w: 834, h: 1112, m: true }, { n: 'ideas-mobile', w: 390, h: 844, m: true }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: !!vp.m, hasTouch: !!vp.m }); const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('requestfailed', (r) => { if (!/fonts\.(googleapis|gstatic)\.com/.test(r.url())) errors.push(`${r.failure()?.errorText} ${r.url()}`); }); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(`${url}ideas.html`, { waitUntil: 'load' });
  await page.waitForFunction(() => document.querySelectorAll('#products input').length > 0);
  say((await page.locator('link[rel="canonical"]').getAttribute('href')) === 'https://www.jussco.company/ideas.html', `${vp.n}: canonical URL`);
  say((await page.locator('#products input').count()) === portfolio.projects.length, `${vp.n}: product chips derive from portfolio.json`);
  say((await page.locator('#cards .card').count()) === 3, `${vp.n}: three starting candidates`);
  say(await page.evaluate(() => Promise.all(['/assets/ideas-day.webp','/assets/ideas-night.webp','/assets/ideas-sunset.webp','/assets/ideas-day-sm.webp','/assets/ideas-night-sm.webp','/assets/ideas-sunset-sm.webp'].map((src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i.naturalWidth > 0); i.onerror = () => ok(false); i.src = src; }))).then((r) => r.every(Boolean))), `${vp.n}: day and night scene art resolves`);
  const text = await page.textContent('body');
  say(!/\d+\s*%\s*YoY|\+\d+%/i.test(text), `${vp.n}: no fabricated demand statistics`);
  say((await page.locator('#cards .status').allTextContents()).every((t) => /unverified/i.test(t)), `${vp.n}: every candidate labelled unverified`);
  await page.fill('#goal', 'Find shopify store and product catalog opportunities');
  await page.click('#generate');
  await page.waitForFunction(() => /ranked by fit|Nothing matched/.test(document.querySelector('#candKicker').textContent));
  say((await page.locator('#cards .card').first().getAttribute('data-lane')) === 'shopping', `${vp.n}: commerce goal ranks shopping lane first`);
  say(/Fit is not demand/.test(await page.textContent('#candKicker')), `${vp.n}: fit/demand boundary visible`);
  await page.click('#sound');
  say((await page.getAttribute('#sound', 'aria-checked')) === 'true', `${vp.n}: ambient sound toggles on a user gesture`);
  const before = await page.textContent('#atmoName'); await page.click('#atmo');
  say((await page.textContent('#atmoName')) !== before, `${vp.n}: atmosphere cycles`);
  say((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) === 0, `${vp.n}: no horizontal overflow`);
  say((await page.evaluate(() => [...document.querySelectorAll('a,button,summary')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height < 40; }).length)) === 0, `${vp.n}: tap targets >= 40px`);
  say((await page.locator('header.ws-top nav a[href="/products.html"]').count()) === 1 && (await page.locator('a[href^="/#"]').count()) === 0, `${vp.n}: shell nav uses the destination pages, no stale homepage anchors`);
  say(!/jussco-signature-world/.test(readFileSync(join(ROOT, 'assets/flagship.css'), 'utf8')) && !existsSync(join(ROOT, 'assets/jussco-signature-world.jpg')), `${vp.n}: founder-rejected living-room artwork stays retired`);
  say(errors.length === 0, `${vp.n}: no console errors${errors.length ? ' — ' + errors.join(' | ') : ''}`);
  await page.screenshot({ path: `proof/site/${vp.n}.png`, fullPage: true }); await ctx.close();
}

// Ambience (2026-11-10): one generated soundscape per atmosphere and a matching motion layer on every world page.
for (const vp of [{ n: 'ambience-desktop', w: 1440, h: 900 }, { n: 'ambience-mobile', w: 390, h: 844 }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } }); const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  for (const route of ['services.html', 'builds.html', 'contact.html']) {
    await page.goto(url + route, { waitUntil: 'load' });
    const ctl = page.locator('.amb-float'); await ctl.waitFor({ timeout: 5000 });
    say((await ctl.count()) === 1 && (await ctl.getAttribute('aria-pressed')) === 'false', `${vp.n}: ${route} has one ambient control, off by default`);
    say((await page.locator('canvas.world-atmosphere').count()) === 1, `${vp.n}: ${route} has the atmosphere motion layer`);
    const box = await ctl.boundingBox();
    say(box && box.y + box.height <= vp.h && box.x >= 0 && (await ctl.evaluate((e) => getComputedStyle(e).position)) === 'fixed', `${vp.n}: ${route} ambient control is styled, fixed and on screen`);
  }
  await page.click('.amb-float');
  await page.waitForFunction(() => document.querySelector('.amb-float').getAttribute('aria-pressed') === 'true', null, { timeout: 5000 }).catch(() => {});
  const engine = () => page.evaluate(() => import('/assets/ambience.mjs').then((m) => m.ambienceState()));
  let st = await engine();
  say((await page.getAttribute('.amb-float', 'aria-pressed')) === 'true' && st.on && st.context === 'running', `${vp.n}: ambient control turns on with a user gesture and the audio context runs (${st.context})`);
  await page.evaluate(() => document.documentElement.setAttribute('data-tod', 'night')); await page.waitForTimeout(300);
  st = await engine(); say(st.scene === 'night', `${vp.n}: soundscape follows the atmosphere to night (${st.scene})`);
  await page.click('.amb-float');
  st = await engine(); say((await page.getAttribute('.amb-float', 'aria-pressed')) === 'false' && !st.on, `${vp.n}: ambient control turns off`);
  // Remembered "on": a returning visitor whose first gesture is the switch itself turns sound off; it must stay off.
  await page.evaluate(() => localStorage.setItem('jc-ambience', JSON.stringify({ on: true, vol: 0.4, expiresAt: Date.now() + 60_000 })));
  await page.goto(url + 'services.html', { waitUntil: 'load' }); await page.locator('.amb-float').waitFor();
  await page.click('.amb-float'); await page.click('.amb-float'); await page.click('h1'); await page.keyboard.press('Tab'); await page.waitForTimeout(200);
  st = await engine(); say(!st.on && (await page.getAttribute('.amb-float', 'aria-pressed')) === 'false', `${vp.n}: sound turned off stays off after later taps`);
  await page.evaluate(() => localStorage.setItem('jc-ambience', JSON.stringify({ on: true, vol: 0.4, expiresAt: Date.now() + 60_000 })));
  await page.goto(url + 'services.html', { waitUntil: 'load' }); await page.locator('.amb-float').waitFor();
  st = await engine(); say(!st.on && (await page.getAttribute('.amb-float', 'aria-pressed')) === 'false', `${vp.n}: remembered sound never autoplays on load`);
  await page.click('h1'); await page.waitForFunction(() => document.querySelector('.amb-float').getAttribute('aria-pressed') === 'true', null, { timeout: 3000 }).catch(() => {});
  st = await engine(); say(st.on && (await page.getAttribute('.amb-float', 'aria-pressed')) === 'true', `${vp.n}: remembered sound resumes on the next tap, not before`);
  await page.goto(url + 'games/index.html', { waitUntil: 'load' }); await page.locator('.hero h1').click(); await page.waitForFunction(() => document.querySelector('#ambient-toggle').getAttribute('aria-pressed') === 'true', null, { timeout: 5000 });
  st = await engine(); say(st.on && st.context === 'running' && (await page.locator('.amb-float').count()) === 0, `${vp.n}: Game Hub resumes the shared soundscape without a duplicate control`);
  await page.click('#ambient-toggle');
  await page.goto(url + 'opportunity-engine.html', { waitUntil: 'load' }); await page.waitForTimeout(300); await page.click('#ambience-toggle'); await page.waitForTimeout(200);
  st = await engine(); say(!st.on && (await page.locator('.amb-float').count()) === 0, `${vp.n}: Opportunity Engine keeps its own ambience; no second soundscape`);
  await page.evaluate(() => localStorage.removeItem('jc-ambience'));
  await page.goto(url + 'ideas.html', { waitUntil: 'load' }); await page.waitForTimeout(300);
  say((await page.locator('.amb-float').count()) === 0, `${vp.n}: Ideas keeps its own ambience panel, no duplicate control`);
  await page.goto(url, { waitUntil: 'load' }); await page.waitForTimeout(300);
  say((await page.locator('.amb-float').count()) === 0, `${vp.n}: homepage keeps its own ambience panel, no duplicate control`);
  await page.locator('.scene-tools > summary').click();
  await page.click('#sound'); await page.click('#atmo'); await page.click('#atmo'); await page.waitForTimeout(300);
  st = await engine(); const tod = await page.evaluate(() => document.documentElement.dataset.tod);
  say((await page.getAttribute('#sound', 'aria-checked')) === 'true' && st.on && st.scene === tod, `${vp.n}: homepage sound stays on and crossfades as the atmosphere cycles (${st.scene}/${tod})`);
  say(errors.length === 0, `${vp.n}: no console errors${errors.length ? ' — ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// Test the actual scrolling surfaces; no scripted carousel movement.
{
  const ctx=await browser.newContext({viewport:{width:1440,height:900}});
  const page=await ctx.newPage();
  await page.goto(url,{waitUntil:'load'});
  const rail=page.locator('#ecoTrack');
  await rail.locator('.eco-tile').first().waitFor();
  const lead=await rail.locator('.eco-tile').nth(1).getAttribute('data-name');
  await rail.hover();
  await page.mouse.wheel(0,112);
  const step=await page.waitForFunction(name=>document.querySelector('#ecoTrack [data-leading]')?.dataset.name===name,lead,{timeout:2000}).then(()=>true,()=>false);
  say(step && await page.evaluate(()=>scrollY===0),'fountain: mouse wheel moves one carving without moving the lake');
  await page.setViewportSize({width:320,height:370});
  const toggle=page.locator('.scene-links > summary');
  say(await toggle.evaluate(el=>{const r=el.getBoundingClientRect(), rail=document.querySelector('#ecoTrack').getBoundingClientRect();
    return r.left<=32&&r.left>=0&&r.bottom<=innerHeight&&innerHeight-r.bottom<=40&&
      (r.bottom<=rail.top||r.top>=rail.bottom||r.right<=rail.left||r.left>=rail.right);
  }),'glass: short phone Links stays bottom-left clear of carousel');
  await toggle.click();
  const glass=page.locator('.scene-link-content');
  say(await glass.evaluate(el=>{const r=el.getBoundingClientRect(), t=el.parentElement.querySelector('summary').getBoundingClientRect();
    return Math.abs(r.left-t.left)<=1&&r.left>=0&&r.right<=innerWidth+1;
  }),'glass: short phone Links opens from the left without horizontal overflow');
  await glass.hover();
  await page.mouse.wheel(0,640);
  // Wheel dispatch returns before Chromium has applied the asynchronous scroll.
  await page.waitForFunction(() => document.querySelector('.scene-link-content').scrollTop > 0);
  const inside=await glass.evaluate(el=>({
    scroll:el.scrollTop,contain:getComputedStyle(el).overscrollBehaviorY,doc:scrollY,
    fits:el.getBoundingClientRect().top>=0&&el.getBoundingClientRect().bottom<=innerHeight
  }));
  say(inside.scroll>0&&inside.contain==='contain'&&inside.doc===0&&inside.fits,
      'glass: short phone scroll stays inside panel and reaches lower links');
  await ctx.close();
}

// The photographed masonry must travel with a carousel item. Merely
// moving text above an unchanged brick surface does not pass.
for (const [width,height] of [[390,844],[1440,900]]) {
  const ctx=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
  const page=await ctx.newPage();
  for (const route of ['', 'scenery/index.html']) {
    await page.goto(url+route,{waitUntil:'load'});
    const first=page.locator('#ecoTrack .eco-tile').first();
    await first.locator('a').waitFor({state:'visible'});
    const read=()=>first.evaluate(tile=>{
      const rim=tile.closest('[data-fountain-rim]');
      const track=tile.closest('.eco-track');
      const art=document.querySelector('.studio-sky');
      const phase=document.documentElement.dataset.renderedTod;
      const layer=art.querySelector('.sky-'+phase);
      const artStyle=getComputedStyle(art,'::before');
      const picture=layer?.getBoundingClientRect() ?? {
        top:art.getBoundingClientRect().top+parseFloat(artStyle.top)-parseFloat(artStyle.height)/2,
        height:parseFloat(artStyle.height)
      };
      const material=getComputedStyle(tile,'::before');
      const anchor=tile.querySelector('a').getBoundingClientRect();
      const badge=tile.querySelector(".eco-emblem");
      const mark=badge?.querySelector("svg");
      const name=tile.querySelector("strong");
      const markRect=mark?.getBoundingClientRect();
      const emblem=mark?.getAttribute("aria-label");
      const readable=emblem?.startsWith(tile.dataset.name+" emblem:") &&
        markRect?.height>=30 && markRect.top>=anchor.top && markRect.bottom<=anchor.bottom &&
        parseFloat(getComputedStyle(name).fontSize)>=12 &&
        parseFloat(getComputedStyle(badge).paddingTop)===0 &&
        getComputedStyle(mark).filter.includes("drop-shadow") &&
        parseFloat(getComputedStyle(mark.querySelector("g")).strokeWidth)>=4.5;
      const firstVisible=[...track.querySelectorAll('.eco-tile:not([hidden])')].filter(el=>{
        const r=el.getBoundingClientRect(),frame=track.getBoundingClientRect();return r.left>=frame.left-1&&r.right<=frame.right+1;
      });
      const spaced=firstVisible.length===(innerWidth<=700?2:4) && firstVisible.every(el=>{
        const r=el.getBoundingClientRect(),a=el.querySelector('a');return r.width>=(innerWidth<=700?72:160)&&a.getBoundingClientRect().height>=44;
      });
      const brickTop=tile.getBoundingClientRect().top+parseFloat(material.top);
      const brickBottom=tile.getBoundingClientRect().bottom-parseFloat(material.bottom);
      return {asset:material.backgroundImage,pos:material.backgroundPosition,
        imageShown:material.content!=='none', readable, spaced, x:tile.getBoundingClientRect().left,
        withinStone:brickTop>=picture.top+picture.height*.665 &&
          brickBottom<=picture.top+picture.height*.735,
        still:picture.top, gate:rim.getBoundingClientRect().top, tap:anchor.height,
        noOverlay:getComputedStyle(rim,'::before').content==='none', scroll:track.scrollLeft};
    });
    const before=await read();
    await page.locator('#ecoNext').click();
    await page.waitForFunction(prior=>document.querySelector('#ecoTrack').scrollLeft>prior,before.scroll);
    const after=await read();
    say(before.readable && after.readable && before.spaced,
      `${width}: ${route||'/'} roomy original emblems and project labels stay legible on the inlaid brick`);
    const asset=width===390?'juss-fountain-foreground-portrait.webp':'juss-fountain-foreground.webp';
    say(before.imageShown && before.asset.includes(asset) && before.noOverlay &&
      before.withinStone && before.tap>=44 && after.x<before.x-10 &&
      after.asset===before.asset && after.pos===before.pos &&
      after.still===before.still && after.gate===before.gate,
      `${width}: ${route||'/'} original brick texture moves with the item; fountain stays fixed`);
  }
  await ctx.close();
}

// Verify motion on the exact foreground artwork and water, never the old film.
for (const width of [390, 1440]) {
 for (const route of ['', 'scenery/']) {
  const ctx=await browser.newContext({viewport:{width,height:width===390?844:900},reducedMotion:'no-preference'});
  const page=await ctx.newPage();
  await page.goto(url+route,{waitUntil:'load'});
  const water=page.locator('.fountain-water');
  await water.waitFor();
  const selector=width===390?'.fountain-water-portrait':'.fountain-water-landscape';
  const active=water.locator(selector+' .water-stream').first();
  const before=await active.evaluate(el=>getComputedStyle(el).strokeDashoffset);
  await page.waitForFunction(({selector,before})=>getComputedStyle(document.querySelector(selector)).strokeDashoffset!==before,
   {selector:selector+' .water-stream',before});
  const layers=await water.locator(selector).evaluate(svg=>{
    const count=name=>svg.querySelectorAll('.'+name).length;
    const animated=name=>Array.from(svg.querySelectorAll('.'+name)).every(el=>getComputedStyle(el).animationName!=='none');
    return count('water-stream')>8 && count('water-ribbon')===count('water-stream') &&
      count('water-splash')>=6 && count('water-reflection')>=6 &&
      animated('water-stream') && animated('water-splash') && animated('water-reflection');
  });
  say(layers, `${width}: ${route||'/'} painted water has layered falling droplets, impact arcs and lake reflections`);
  const art=page.locator('.fountain-art-motion');
  const artSelector=width===390?'.fountain-art-portrait':'.fountain-art-landscape';
  const artPane=art.locator(artSelector);
  await artPane.waitFor();
  const artKinds=['mermaid-tail','mermaid-hair','distant-waterfall','floating-lotus'];
  const original=width===390?'/assets/juss-fountain-foreground-portrait.webp':'/assets/juss-fountain-foreground.webp';
  say(await artPane.locator('image').getAttribute('href')===original,
      `${width}: ${route||'/'} motion uses the exact approved artwork, not a substitute film`);
  for(const kind of artKinds){
    const target=artPane.locator('.'+kind).first();
    const initial=await target.evaluate(el=>getComputedStyle(el).transform);
    await page.waitForFunction(({selector,initial})=>
      getComputedStyle(document.querySelector(selector)).transform!==initial,
      {selector:artSelector+' .'+kind,initial});
  }
  say(await art.evaluate(el=>getComputedStyle(el).pointerEvents==='none'),
      `${width}: ${route||'/'} mermaid, waterfall and lotus move without intercepting controls`);
  say(await water.evaluate(el=>getComputedStyle(el).pointerEvents==='none'),
      `${width}: synchronized waterfall motion does not intercept the carousel`);
  if(!route)await page.locator('.scene-tools > summary').click();
  await page.locator('#fountain-motion').click();
  say(await water.locator(selector).evaluate(svg=>[...svg.querySelectorAll('.water-stream,.water-splash,.water-reflection')].every(el=>getComputedStyle(el).animationPlayState==='paused')),
      `${width}: pause stops every water layer without disabling the existing ambience`);
  say(await artPane.evaluate(svg=>[...svg.querySelectorAll('.scene-art-sample')].every(el=>getComputedStyle(el).animationPlayState==='paused')),
      `${width}: ${route||'/'} pauses source-art motion as well as water`);
  await page.locator('#fountain-motion').click();
  say(await active.evaluate(el=>getComputedStyle(el).animationPlayState==='running'),
      `${width}: resume restarts water motion`);
  say(await artPane.evaluate(svg=>[...svg.querySelectorAll('.scene-art-sample')].every(el=>getComputedStyle(el).animationPlayState==='running')),
      `${width}: ${route||'/'} resumes source-art motion`);
  await page.emulateMedia({reducedMotion:'reduce'});
  await water.waitFor({state:'hidden'});
  await art.waitFor({state:'hidden'});
  // CSS may hide immediately; await the media-query change handler releasing every plate.
  await page.waitForFunction(() => [...document.querySelectorAll('.fountain-art-motion image')].every(plate => !plate.hasAttribute('href')), undefined, {timeout: 5000});
  say(await artPane.locator('image').getAttribute('href')===null,
      `${width}: ${route||'/'} reduced motion releases the motion-only image`);
  const still=width===390?'juss-fountain-foreground-portrait.webp':'juss-fountain-foreground.webp';
  say(route?await page.locator('.studio-sky').evaluate((el,asset)=>getComputedStyle(el,'::before').backgroundImage.includes(asset),still):await page.locator('.studio-sky-layer').first().evaluate((el,asset)=>getComputedStyle(el).backgroundImage.includes(asset),still),
      `${width}: reduced motion retains the matching still`);
  await ctx.close();
 }
}

// Real local time changes while the page stays open, even with reduced motion.
for (const timezoneId of ['America/New_York','Asia/Tokyo']) {
  const ctx = await browser.newContext({timezoneId, reducedMotion:'reduce'});
  const page = await ctx.newPage();
  await page.clock.install({time:new Date(timezoneId==='America/New_York'?'2026-11-25T21:59:00Z':'2026-11-25T22:59:00Z')});
  for (const route of ['', 'ideas.html', 'services.html', 'games/index.html']) {
    await page.clock.setSystemTime(new Date(timezoneId==='America/New_York'?'2026-11-25T21:59:00Z':'2026-11-25T22:59:00Z'));
    await page.goto(url+route, {waitUntil:'load'});
    const expected = timezoneId==='America/New_York'?'day':'dawn';
    await page.waitForFunction(e=>document.documentElement.dataset.tod===e,expected);
    await page.clock.fastForward(61000);
    const next = timezoneId==='America/New_York'?'sunset':'day';
    say(await page.evaluate(e=>document.documentElement.dataset.tod===e && document.body.dataset.atmo===e,next),`local clock: ${timezoneId} ${route||'/'} switches without reload`);
  }
  await ctx.close();
}
// Optional location mode and localized date/phase labels, using browser test fixtures only.
{
  const ctx = await browser.newContext({locale:'ja-JP',timezoneId:'Asia/Tokyo',geolocation:{latitude:35.68,longitude:139.69},permissions:['geolocation'],reducedMotion:'reduce'});
  const page = await ctx.newPage();
  await page.goto(url,{waitUntil:'load'});
  await page.locator('.scene-tools > summary').click();
  await page.locator('.local-environment button').waitFor();
  say(await page.locator('.local-environment time').getAttribute('lang')==='ja-JP' && await page.locator('#atmoName').getAttribute('lang')==='ja','regional clock and phase labels use visitor language');
  await page.locator('.local-environment button').click();
  await page.waitForFunction(()=>document.documentElement.dataset.daylightSource==='solar');
  say(await page.locator('.studio-sky-layer').count()===4,'location mode uses four crossfade scene layers');
  await page.locator('.local-environment button').click();
  say(await page.locator('html').getAttribute('data-daylight-source')==='clock','location mode can be disabled');
  await ctx.close();
}
// Authored localization preserves branded text and heading markup.
for(const locale of ['ja-JP','ar','es-ES']){
  const ctx=await browser.newContext({locale,viewport:{width:390,height:844},reducedMotion:'reduce'});
  const page=await ctx.newPage();
  await page.goto(url,{waitUntil:'load'});
  await page.waitForFunction(()=>!!document.documentElement.dataset.interfaceLocale);
  say(await page.locator('.fountain-tagline .br').count()===1 && (await page.locator('.fountain-tagline').getAttribute('lang'))===locale.split('-')[0],`${locale}: localized tagline retains styled span`);
  say(await page.locator('.studio-sky-layer').count()===4,`${locale}: shared landscape has four plates`);
  const panelTitle = {'ja-JP':'適応型の雰囲気','ar':'أجواء متكيّفة','es-ES':'Atmósfera adaptativa'}[locale];
  await page.locator('.scene-tools > summary').click();
  await page.locator('[data-atmo-settings]').first().click();
  say(await page.locator('#atmoPanelTitle').textContent()===panelTitle, `${locale}: adaptive settings title localized`);
  say(await page.locator('.atmo-panel').getAttribute('dir')===(locale==='ar'?'rtl':'ltr'), `${locale}: adaptive settings direction`);
  await page.keyboard.press('Escape');
  say(await page.locator('.atmo-panel').isHidden(), `${locale}: adaptive settings close on Escape`);
  await page.goto(url+'contact.html',{waitUntil:'load'});
  await page.waitForFunction(()=>!!document.documentElement.dataset.interfaceLocale);
  say(await page.locator('h1').getAttribute('lang')===locale.split('-')[0],`${locale}: contact page heading localized`);
  await ctx.close();
}
// Seasonal scenery must remain separate from the decoded daylight plates.
{
  const ctx=await browser.newContext({locale:'en-US',timezoneId:'America/New_York',reducedMotion:'reduce',viewport:{width:390,height:844}});
  const page=await ctx.newPage();
  await page.clock.install({time:new Date('2026-10-31T16:00:00Z')});
  for(const route of ['', 'games/index.html']){
    await page.goto(url+route,{waitUntil:'load'});
    await page.waitForFunction(()=>!!document.documentElement.dataset.renderedTod);
    const tag='seasonal scenery '+(route||'home');
    if (!route) await page.locator('.scene-tools > summary').click();
    await page.locator('[data-atmo-settings]').first().click();
    for(const season of ['spring','summer','autumn','winter']){
      await page.locator('.atmo-panel [data-k=season]').selectOption(season);
      const rendered=await page.evaluate(()=>({season:document.documentElement.dataset.season,art:getComputedStyle(document.querySelector('.studio-sky'),'::before').backgroundImage,tone:getComputedStyle(document.body).getPropertyValue('--fountain-ambient-tone').trim(),phase:document.documentElement.dataset.renderedTod}));
      const expectedSeasonArt = route ? 'scene-art-'+season+'-portrait.svg' : 'juss-fountain-foreground-portrait.webp';
      const seasonTone = {spring:'saturate(1.14) hue-rotate(-5deg)',summer:'saturate(1.18) sepia(.12)',autumn:'saturate(.96) sepia(.22)',winter:'saturate(.86) hue-rotate(8deg)'};
      const toneKept = !!route || rendered.tone === seasonTone[season];
      const fountainKept = !!route || await page.locator('.sky-day').evaluate(el => getComputedStyle(el).backgroundImage.includes('juss-fountain-foreground-portrait.webp'));
      say(fountainKept && toneKept && rendered.season===season && rendered.art.includes(expectedSeasonArt) && rendered.phase==='day',
        tag+': '+season+' preference preserves daylight and the route’s own composition');
    }
    await page.locator('.atmo-panel [data-k=season]').selectOption('auto');
    await page.locator('.atmo-panel [data-k=holidays]').check();
    for(const [date,holiday] of [['2026-10-31','halloween'],['2026-12-24','winter-lights'],['2027-01-01','new-year']]){
      await page.clock.setSystemTime(new Date(date+'T16:00:00Z'));
      await page.clock.fastForward(2000);
      say(await page.evaluate(({holiday, isGame})=>{
        const art=getComputedStyle(document.querySelector('.studio-sky'),'::after').backgroundImage;
        return document.documentElement.dataset.holiday===holiday &&
          art.includes(isGame?'scene-art-'+holiday+'-portrait.svg':'radial-gradient');
      },{holiday,isGame:!!route}),tag+': '+holiday+' uses route-specific regional treatment');
    }
    await page.locator('.atmo-panel [data-k=holidays]').uncheck();
    say(await page.evaluate(()=>!document.documentElement.dataset.holiday),tag+': holiday opt-out');
    await page.locator('.atmo-panel [data-k=holidays]').check();
    await page.keyboard.press('Escape');
    await page.setViewportSize({width:800,height:1000});
    const retainsScene = (gameArt, mobileArt) => page.evaluate(({need,isGame,mobileArt})=>{
      const sky=document.querySelector('.studio-sky');
      if(isGame)return getComputedStyle(sky,'::before').backgroundImage.includes(need);
      const phase=document.documentElement.dataset.renderedTod;
      const layer=sky.querySelector('.sky-'+phase);
      const art=getComputedStyle(layer).backgroundImage;
      return art.includes(mobileArt?'juss-fountain-foreground-portrait.webp':'juss-fountain-foreground.webp') &&
        getComputedStyle(layer).backgroundSize==='contain';
    },{need:gameArt,isGame:!!route,mobileArt});
    say(await retainsScene('scene-art-winter-portrait.svg',false),tag+': portrait tablet retains route artwork');
    await page.setViewportSize({width:1024,height:1024});
    say(await retainsScene('scene-art-winter-portrait.svg',false),tag+': square viewport retains route artwork');
    await page.setViewportSize({width:1440,height:900});
    say(await retainsScene('scene-art-winter.svg',false),tag+': landscape restores wide artwork');
    await page.setViewportSize({width:390,height:844});
    say(await retainsScene('scene-art-winter-portrait.svg',true),tag+': phone restores narrow artwork');
    await page.clock.setSystemTime(new Date('2026-10-31T16:00:00Z'));
    await page.clock.fastForward(2000);
  }
  for(const name of ["spring","summer","autumn","winter","halloween","winter-lights","new-year"]){
    const response=await ctx.request.get(url+'assets/scene-art-'+name+'.svg');
    say(response.ok(), 'seasonal artwork asset resolves: '+name);
    const portrait=await ctx.request.get(url+'assets/scene-art-'+name+'-portrait.svg');
    say(portrait.ok(), 'portrait artwork asset resolves: '+name);
  }
  await ctx.close();
}
// Delayed night image must not replace a successfully loaded day painting prematurely.
{
  const ctx=await browser.newContext({timezoneId:'America/New_York',reducedMotion:'reduce'});
  const page=await ctx.newPage();
  let release; const blocked=new Promise(resolve=>{release=resolve;});
  await page.route(/\/assets\/ideas-night[^/]*\.webp$/,async route=>{await blocked;await route.continue();});
  await page.clock.install({time:new Date('2026-11-25T20:00:00Z')});
  await page.goto(url+'ideas.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.documentElement.dataset.renderedTod==='day');
  await page.clock.setSystemTime(new Date('2026-11-26T02:00:00Z'));
  await page.clock.fastForward(2000);
  say(await page.evaluate(()=>document.documentElement.dataset.tod==='night'&&document.documentElement.dataset.renderedTod==='day'),'delayed night image retains daylight until available');
  release();
  await page.waitForFunction(()=>document.documentElement.dataset.renderedTod==='night');
  say(true,'night painting switches after successful load');
  await ctx.close();
}
/* ---------- Games hub leaderboards: SYNC board states, no fake boards ---------- */
const LB_URL = SYNC_BOARD_URL;
const lbRows = {
  '2': [{ bracket: '2', rank: 1, sync: 100, players: 2, rounds: 5, day: '2026-11-21' }],
  '3': [],
  '4+': [
    { bracket: '4+', rank: 1, sync: 80, players: 4, rounds: 5, day: '2026-11-21' },
    { bracket: '4+', rank: 2, sync: '<img src=x onerror=alert(1)>', players: 5, rounds: 5, day: '<b>x</b>' }
  ]
};
const lbFixture = { version: 'sync-leaderboard-v2', brackets: ['2', '3', '4+'], size: 25, boards: lbRows, entries: [...lbRows['2'], ...lbRows['4+']] };
for (const [mode, vp] of [['loaded', { width: 1440, height: 900 }], ['loaded', { width: 390, height: 844 }], ['empty', { width: 390, height: 844 }], ['outage', { width: 1440, height: 900 }]]) {
  const ctx = await browser.newContext({ viewport: vp });
  const page = await ctx.newPage();
  await page.route('**/_telemetry/v1', (route) => route.fulfill({ status: 204, body: '' }));
  // PR checks must not call production: the SYNC board is a deterministic fixture.
  await page.route(LB_URL, (route) => mode === 'outage' ? route.abort()
    : route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(mode === 'empty' ? { ...lbFixture, boards: { '2': [], '3': [], '4+': [] }, entries: [] } : lbFixture) }));
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url + 'games/index.html#leaderboards', { waitUntil: 'load' });
  const tag = `games leaderboards (${mode}, ${vp.width})`;
  await page.waitForFunction(() => !/Loading/.test(document.getElementById('sync-lb-status').textContent), null, { timeout: 5000 });
  const rows = page.locator('#sync-lb-list .lb-board ol li:not(.lb-empty)');
  const status = await page.textContent('#sync-lb-status');
  if (mode === 'loaded') {
    const heads = await page.locator('#sync-lb-list .lb-board h4').allTextContents();
    say(heads.join('|') === '2 players|3 players|4+ players', `${tag}: three room-size boards in order (2, 3, 4+)`);
    say(await rows.count() === 3 && /100%/.test(await page.locator('.lb-board[data-bracket="2"] ol li').first().innerText()) && /4 players · 5 rounds/.test(await page.locator('.lb-board[data-bracket="4+"] ol li').first().innerText()), `${tag}: SYNC rows render on their own room-size board`);
    say(/No rooms yet/.test(await page.locator('.lb-board[data-bracket="3"]').innerText()), `${tag}: an empty room-size board says so`);
    say(await page.locator('#sync-lb-list img, #sync-lb-list b b').count() === 0 && /\?%/.test(await page.locator('.lb-board[data-bracket="4+"] ol li').nth(1).innerText()), `${tag}: hostile board values render as text, never markup`);
  } else if (mode === 'empty') {
    say(await rows.count() === 0 && /No rooms on the board yet/.test(status), `${tag}: empty board says so honestly`);
  } else {
    say(await rows.count() === 0 && /unavailable/.test(status), `${tag}: outage shows unavailable, no stale or fake rows`);
  }
  const pendingLinks = await page.locator('#leaderboards .lb-pending a').evaluateAll(a => a.map(x => x.getAttribute('href')));
  say(pendingLinks.length === 5 && pendingLinks.every(h => /^#[a-z]+-world$/.test(h)), `${tag}: unreleased games get no board and no external link`);
  say(!/<img|onerror/.test(await page.locator('#leaderboards').innerHTML()), `${tag}: no injected markup in leaderboards`);
  say(await page.locator('#leaderboards').isVisible() && (await page.evaluate(() => document.documentElement.dataset.hubView)) === 'details', `${tag}: board opens in the details view`);
  say((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${tag}: no horizontal overflow`);
  say(errors.length === 0, `${tag}: no JS errors`);
  if (mode === 'loaded') { await page.goto(url + 'games/index.html', { waitUntil: 'load' }); say(!(await page.locator('#leaderboards').isVisible()), `${tag}: home stage stays as drawn, board hidden until opened`); await page.goto(url + 'games/index.html#leaderboards', { waitUntil: 'load' }); await page.waitForFunction(() => !/Loading/.test(document.getElementById('sync-lb-status').textContent), null, { timeout: 5000 }); }
  if (mode === 'loaded') {
    await page.locator('#leaderboards').screenshot({ path: `proof/site/games-leaderboards-${vp.width}.png` });
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => location.hash === '#home' && document.documentElement.dataset.hubView === 'home' && scrollY < 2);
    say(await page.locator('#home').count() === 1 && !(await page.locator('#leaderboards').isVisible()), `${tag}: Escape resolves to the real home target`);
  }
  await ctx.close();
}

// A user may start typing while the initial product requests are still pending.
{
  const context = await browser.newContext({ viewport: {width: 390, height: 844} });
  const page = await context.newPage();
  let releaseWorlds;
  const holdWorlds = new Promise(resolve => { releaseWorlds = resolve; });
  let worldsReads = 0, portfolioReads = 0;
  await page.route('**/data/worlds.json', async route => {
    worldsReads++;
    if (worldsReads === 1) {
      await holdWorlds;
      return route.fulfill({status: 503, json: {error: 'fixture temporarily unavailable'}});
    }
    return route.continue();
  });
  await page.route('**/data/portfolio.json', route => {
    portfolioReads++;
    return route.continue();
  });
  try {
    await page.goto(url);
    await page.click('#home-search-toggle');
    await page.fill('#home-search-input', 'StoryEngine');
    releaseWorlds();
    const first = page.locator('#home-search-status');
    await first.waitFor({state: 'visible'});
    await page.waitForFunction(() => /in Our Ecosystem/.test(document.querySelector('#home-search-status').textContent), null, {timeout:5000});
    say(worldsReads === 1 && portfolioReads === 1 && /listings are unavailable/.test(await first.textContent()), 'search shares pending catalog fetches and reports partial data');
    say(await page.locator('#ecoTrack .eco-tile:not([hidden])').count() === 1, 'early search also filters tiles that arrived after typing');
    await page.keyboard.press('Escape');
    say(await page.locator('#home-search').isHidden() && await page.locator('#ecoTrack .eco-tile:not([hidden])').count() > 1, 'Escape restores the catalog and dismisses search');
    await page.click('#home-search-toggle');
    await page.fill('#home-search-input', 'StoryEngine');
    await page.waitForFunction(() => document.querySelector('#home-search-results a')?.href === 'https://storyengine.jussco.company/', null, {timeout:5000});
    say(worldsReads === 2 && portfolioReads === 1 && !/listings are unavailable/.test(await first.textContent()), 'reopen retries failed world data only and restores the declared StoryEngine URL');
  } catch (error) {
    say(false, 'catalog loading/recovery regression: ' + error.message);
  } finally {
    releaseWorlds();
    await context.close();
  }
}

// The published HTML must remain useful when both approved catalogs are unavailable.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  await page.route('**/data/worlds.json', route => route.fulfill({ status: 503, body: 'unavailable' }));
  await page.route('**/data/portfolio.json', route => route.fulfill({ status: 503, body: 'unavailable' }));
  await page.goto(url, { waitUntil: 'load' });
  const track = page.locator('#ecoTrack');
  await page.waitForFunction(() => document.querySelector('#publicSourceStatus')?.textContent.includes('showing the published portfolio'));
  say(await track.locator('.eco-tile').count() > 0, 'catalog outage retains build-generated ecosystem tiles');
  say(await track.locator('.eco-loading').count() === 0, 'catalog outage never exposes the loading placeholder');
  say(await track.locator('[data-name="Se\'kret Bip"]').count() === 1, 'static fallback retains Se’kret Bip identity');
  say(errors.length === 0, 'catalog outage has no uncaught browser errors');
  await context.close();
}

// The contact form must never fall back to putting inquiry details in a URL.
for (const { width, height, javaScriptEnabled } of [
  { width: 390, height: 844, javaScriptEnabled: false },
  { width: 1440, height: 900, javaScriptEnabled: true },
]) {
  const context = await browser.newContext({ viewport: { width, height }, javaScriptEnabled });
  try {
    await context.route('**/assets/lead-capture.mjs', route => route.abort());
    const page = await context.newPage();
    const requests = [];
    page.on('request', request => {
      if (request.isNavigationRequest() || new URL(request.url()).pathname === '/api/leads') requests.push(request);
    });
    const target = url + 'contact.html?intent=chief';
    await page.goto(target);
    const form = page.locator('[data-lead-form]');
    const controls = await form.locator('input, select, textarea, button').all();
    const immutable = controls.length > 0 && (await Promise.all(controls.map(control => control.isDisabled()))).every(Boolean);
    const fallback = page.locator('[data-lead-unavailable] a');
    const fallbackSafe = (await fallback.count()) === 1 && await fallback.isVisible()
      && (await fallback.getAttribute('href')) === 'mailto:founder@jussco.company';
    say(immutable && fallbackSafe && await form.getAttribute('method') === 'post'
      && page.url() === target && requests.length === 1,
    'contact form is inert with an unfilled email fallback: ' + (javaScriptEnabled ? 'module blocked' : 'JavaScript off'));
  } finally {
    await context.close();
  }
}
{
  const page = await browser.newPage();
  try {
    let receiptRequest;
    await page.route('**/api/leads', async route => {
      receiptRequest = { method: route.request().method(), url: route.request().url(), data: route.request().postDataJSON() };
      await route.fulfill({ status: 202, json: { status: 'pending_review' } });
    });
    for (const intent of ['chief', 'sol']) {
      const target = url + 'contact.html?intent=' + intent;
      await page.goto(target);
      const form = page.locator('[data-lead-form]');
      await form.locator('[name=name]').fill('Synthetic Check');
      await form.locator('[name=contact]').fill('synthetic@example.invalid');
      await form.locator('[name=adult]').check();
      await form.locator('[name=privacy]').check();
      await form.locator('button[type=submit]').click();
      await form.locator('[role=status]').filter({ hasText: 'Received for review' }).waitFor();
      say(receiptRequest?.method === 'POST' && receiptRequest.url === url + 'api/leads'
        && receiptRequest.data.intent === intent && page.url() === target
        && await page.locator('[data-lead-unavailable]').isHidden(),
      'contact ' + intent + ' preset submits JSON only to local test fixture');
      receiptRequest = undefined;
    }
  } finally {
    await page.close();
  }
}

await browser.close(); srv.close();
const total = passed + failed;
const filled = total ? Math.floor(20 * passed / total) : 0;
const proofSummary = `Exact-source browser assertions: [${'█'.repeat(filled)}${'░'.repeat(20 - filled)}] ${passed}/${total} passed; ${failed} failed. Production deployment and runtime are not verified by this suite.`;
console.log(proofSummary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\n### Browser proof results\n\n${proofSummary}\n`);
console.log(failed ? `\n${failed} check(s) FAILED` : '\nall checks passed'); process.exit(failed || !total ? 1 : 0);
