/* Homepage world stage: atmosphere by local time, opt-in ambient sound, and the
   "Our Ecosystem" band uses the approved worlds and public portfolio catalogs. */
import {ecosystemEntries,ecosystemDestination,GAME_CARDS,ecosystemEmblemName} from "./home-ecosystem.mjs";
import {emblemSvg} from "./emblems.mjs";
import {cinematicEmblemUrl} from "./cinematic-emblems.mjs";
const $ = (s) => document.querySelector(s);
const root = document.documentElement;

// Time-of-day and the temporary preview are owned by atmosphere.mjs.
// The date window under the atmosphere is the live meteorological season (Dec–Feb, Mar–May, Jun–Aug, Sep–Nov).
{ const d = new Date(), m = d.getMonth();
  const sm = m === 11 ? 11 : m < 2 ? 11 : m - (m + 1) % 3;
  const start = new Date(d.getFullYear() - (m < 2 ? 1 : 0), sm, 1);
  const end = new Date(start.getFullYear(), start.getMonth() + 3, 0);
  const fmt = (x) => x.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const el = $('#seasonWindow'); if (el) el.textContent = `${fmt(start)} – ${fmt(end)}`; }
// Features that are drawn but not built yet say so instead of pretending.
{ const toast = $('#home-toast'); let t = 0;
  document.addEventListener('click', (e) => { const b = e.target.closest('.soon'); if (!b || !toast) return;
    toast.textContent = b.dataset.soon || 'Coming soon.'; toast.hidden = false; clearTimeout(t); t = setTimeout(() => { toast.hidden = true; }, 2600); }); }


const BADGE = { 'Mood Board': 'MB', 'Visual Makeover': 'VM', "Se'kret Bip": 'SK', "SolContinuity": 'SOL', "Juss Beautiful Hair": 'JBH' }; // reference presentation labels
const TILE_LABELS={'Sync Party':'SYNC','SolContinuity':'SOL','Truth Weaver Counsel':'Truth Weaver','SleepWealth Agent':'SleepWealth','Juss Beautiful Hair':'JBH'};
const BADGE_ART = { "Se'kret Bip": "bip", "Founder Control Room": "fcr", "Chief AI": "chief", "Juss Beautiful Hair": "jbh", "StoryEngine": "story", "Sync Party": "sync" };
// Hidden tab: the shared ambience engine (ambience.mjs) fades and suspends itself.
const initials = (name) => BADGE[name] || name.replace(/[’']/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
function tile(w) {
  const li = document.createElement('li'); li.className = 'eco-tile'; li.dataset.st = w.st || ''; li.dataset.name=w.name;
  const destination = ecosystemDestination(w);
  const inner = document.createElement('a');
  inner.href = destination.url;
  if (/^https:/.test(destination.url)) inner.rel = 'noopener noreferrer';
  inner.setAttribute('aria-label', `${w.name}: ${w.label || 'Status pending'}. ${destination.text}`);
  if (document.body.classList.contains('fountain-home')) inner.title = `${w.name}: ${w.label || 'Status pending'}`;
  const badge = document.createElement('span'); badge.className = 'eco-badge'; badge.setAttribute('aria-hidden', 'true'); badge.textContent = initials(w.name);
  const game = GAME_CARDS.find(g => g.name === w.name);
  const gameArt = game?.art ? `/assets/game-${game.art}.svg` : null;
  const emblem = emblemSvg(w.name) || emblemSvg(ecosystemEmblemName(w.name));
  badge.textContent = '';
  if (gameArt) {
    const img = document.createElement("img"); img.src = gameArt; img.alt = ""; img.loading = "lazy"; badge.append(img);
  }
  if (emblem) {
    badge.classList.add('eco-emblem');
    badge.insertAdjacentHTML('beforeend', emblem);
    const cinematicArt = cinematicEmblemUrl(w.name);
    if (cinematicArt) {
      const rendered = document.createElement('img');
      rendered.className = 'eco-emblem-cinema';
      rendered.alt = ''; rendered.loading = 'lazy'; rendered.decoding = 'async';
      rendered.width = 256; rendered.height = 256;
      rendered.addEventListener('load', () => badge.classList.add('has-cinematic-emblem'), {once:true});
      rendered.addEventListener('error', () => { badge.classList.remove('has-cinematic-emblem'); rendered.hidden = true; }, {once:true});
      badge.append(rendered); rendered.src = cinematicArt;
    }
  }
  if (!gameArt && !emblem) {
    const art = BADGE_ART[w.name] ? `/assets/w-${BADGE_ART[w.name]}.jpg` : null;
    if (art) { const img = document.createElement("img"); img.src = art; img.alt = ""; img.loading = "lazy"; badge.append(img); }
    else badge.textContent = initials(w.name);
  }
  const name = document.createElement('strong'); name.textContent = TILE_LABELS[w.name] || w.name;
  if (w.name === 'Founder Control Room') {
    const full=document.createElement('span');full.className='eco-full-label';full.textContent=name.textContent;
    name.replaceChildren(full);name.classList.add('eco-compact-label');name.dataset.compact='FCR';
  }
  const status = document.createElement('small'); status.textContent = w.label || 'Status pending';
  inner.append(badge, name, status); li.append(inner); return li;
}
async function annotatePublicSourceActivity(track, worlds) {
  const stamp=$('#publicSourceStatus');
  try {
    const response=await fetch('/api/public-evidence');
    if(!response.ok)return;
    const payload=await response.json();
    if(payload?.schema!=='jussco/public-evidence@v1'||!Array.isArray(payload.sources))return;
    const byName=new Map(worlds.filter(w=>w&&typeof w.repo==='string').map(w=>[w.name,w.repo]));
    let shown=0;
    for(const item of payload.sources) {
      if(!item||item.kind!=='public_source_commit_only'||!(/^[0-9a-f]{40}$/i).test(item.sha||'')||
        typeof item.committedAt!=='string'||!Number.isFinite(Date.parse(item.committedAt)))continue;
      if(byName.get(item.name)!==item.repo)continue;
      const node=[...track.children].find(li=>li.dataset.name===item.name);
      if(!node)continue;
      const status=node.querySelector('small');
      if(!status)continue;
      status.title='Public source commit '+item.sha.slice(0,7)+' on '+item.committedAt.slice(0,10)+'; not a release or launch verification';
      node.dataset.publicSourceSha=item.sha;
      shown++;
    }
    if(stamp)stamp.textContent=shown
      ? 'Public code records observed: '+shown+' · not a release'
      : 'No public source updates available · product status unchanged';
  }catch {if(stamp)stamp.textContent='Public code check unavailable · product status unchanged';}
}
const catalogCache = new Map();
const catalogReads = new Map();
function readCatalog(path, key) {
  if (catalogCache.has(path)) return Promise.resolve(catalogCache.get(path));
  if (catalogReads.has(path)) return catalogReads.get(path);
  const read = fetch(path, {cache:'no-cache'}).then(async response => {
    if (!response.ok) throw Error('Catalog unavailable');
    const data = await response.json();
    if (!Array.isArray(data?.[key])) throw Error('Invalid catalog');
    catalogCache.set(path, data);
    return data;
  }).catch(() => null).finally(() => catalogReads.delete(path));
  catalogReads.set(path, read);
  return read;
}
let catalogLoad, lastCatalog;
function loadCatalog() {
  if (catalogLoad) return catalogLoad;
  catalogLoad = Promise.all([
    readCatalog('/data/worlds.json', 'worlds'),
    readCatalog('/data/portfolio.json', 'projects'),
  ]).then(([data, portfolio]) => {
    const track = $('#ecoTrack');
    if (track && (!lastCatalog || lastCatalog[0] !== data || lastCatalog[1] !== portfolio)) {
      lastCatalog = [data, portfolio];
      const stamp = $('#publicSourceStatus');
      // Keep the build-generated HTML visible until both approved catalogs are valid.
      // A partial or failed request must never replace a complete static fallback.
      if (!data || !portfolio) {
        if (stamp) stamp.textContent = 'Live catalog refresh unavailable · showing the published portfolio.';
      } else {
        const worlds = data.worlds;
        const entries = ecosystemEntries(worlds, portfolio.projects, true, true);
        if (entries.length) track.replaceChildren(...entries.map(tile));
        else track.innerHTML = '<li class="eco-loading">The ecosystem is unavailable right now. <a href="/portfolio.html">Open the portfolio</a>.</li>';
        void annotatePublicSourceActivity(track, worlds);
      }
      track.dispatchEvent(new Event('catalogfilter'));
    }
    return [data, portfolio];
  }).finally(() => { catalogLoad = null; });
  return catalogLoad;
}
function ecosystem() {
  const track = $('#ecoTrack'); if (!track) return;
  const prev = $('#ecoPrev'), next = $('#ecoNext'), dots = $('#ecoDots');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const fountain = track.closest('[data-fountain-rim]');
  const rtl = () => getComputedStyle(track).direction === 'rtl';
  const maxScroll = () => Math.max(0, track.scrollWidth - track.clientWidth);
  const logicalOffset = () => Math.max(0, Math.min(maxScroll(), track.scrollLeft * (rtl() ? -1 : 1)));
  const tiles = () => [...track.querySelectorAll('.eco-tile:not([hidden])')];
  const targetOf = (tile, offset = logicalOffset(), max = maxScroll()) => {
    const frame = track.getBoundingClientRect(), rect = tile.getBoundingClientRect();
    return Math.max(0, Math.min(max, offset + (rtl() ? frame.right - rect.right : rect.left - frame.left)));
  };
  let pending, pendingTimer;
  const resetPending = () => { pending = undefined; clearTimeout(pendingTimer); };
  const scrollTo = (left) => {
    const value = Math.max(0, Math.min(maxScroll(), left));
    if (Math.abs(value - logicalOffset()) < .5 && pending === undefined) return;
    pending = value;
    clearTimeout(pendingTimer);
    pendingTimer = setTimeout(resetPending, 650);
    track.scrollTo({left:value * (rtl() ? -1 : 1), behavior:motion.matches ? 'instant' : 'smooth'});
  };
  const page = (dir) => {
    const max = maxScroll(), offset = logicalOffset(), from = pending ?? offset;
    if (!fountain) { scrollTo(from + dir * track.clientWidth); return; }
    // Snap one engraving at a time. Viewport-width jumps used to skip items
    // and rapid presses targeted the same unfinished animation.
    const stops = [0, ...tiles().map(tile => targetOf(tile, offset, max)), max];
    const stop = dir > 0 ? stops.find(n => n > from + 1) : stops.findLast(n => n < from - 1);
    if (stop !== undefined) scrollTo(stop);
  };
  // A mouse wheel over the rim advances the carvings. Native horizontal
  // trackpad gestures, touch, zoom, and scrolling other glass panels stay native.
  if (fountain) {
    let wheelTravel = 0, lastWheel = -Infinity, lastStep = -Infinity;
    track.addEventListener('wheel', event => {
      if (!event.cancelable || event.ctrlKey || event.metaKey || event.shiftKey ||
          Math.abs(event.deltaX) >= Math.abs(event.deltaY) || !event.deltaY) return;
      const dir = Math.sign(event.deltaY), from = pending ?? logicalOffset();
      if ((dir < 0 && from <= 1) || (dir > 0 && from >= maxScroll() - 1)) return;
      event.preventDefault();
      const time = performance.now();
      if (time - lastWheel > 160 || Math.sign(wheelTravel) !== dir) wheelTravel = 0;
      lastWheel = time;
      wheelTravel += event.deltaY * (event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? 100 : 1);
      if (Math.abs(wheelTravel) >= 32 && time - lastStep >= 145) {
        wheelTravel = 0;
        lastStep = time;
        page(dir);
      }
    }, {passive:false});
  }
  prev?.addEventListener('click', () => page(-1));
  next?.addEventListener('click', () => page(1));
  for (const event of ['pointerdown','touchstart','catalogfilter']) {
    track.addEventListener(event, resetPending, {passive:true});
  }
  track.addEventListener('keydown', (event) => {
    const active = event.target.closest?.('.eco-tile > a');
    if (event.target !== track && !(fountain && active) || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const key = event.key;
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(key)) return;
    const dir = (key === 'ArrowLeft' ? -1 : 1) * (rtl() ? -1 : 1);
    if (active) {
      const entries = tiles();
      const index = entries.indexOf(active.closest('.eco-tile'));
      const nextIndex = key === 'Home' ? 0 : key === 'End' ? entries.length - 1 : index + dir;
      const nextTile = entries[nextIndex];
      if (nextTile) {
        nextTile.querySelector('a')?.focus({preventScroll:true});
        const b = nextTile.getBoundingClientRect(), frame = track.getBoundingClientRect();
        if (b.left < frame.left - 1 || b.right > frame.right + 1) scrollTo(targetOf(nextTile));
      }
    } else if (key === 'Home' || key === 'End') scrollTo(key === 'Home' ? 0 : maxScroll());
    else page(dir);
    event.preventDefault();
  });
  track.addEventListener('wheel', e => { if (!e.defaultPrevented) resetPending(); }, {passive:true});
  let leading, frame;
  const update = () => {
    frame = undefined;
    const max = maxScroll();
    const offset = logicalOffset();
    if (pending !== undefined && Math.abs(offset - pending) <= 1) resetPending();
    prev?.setAttribute('aria-disabled', String(offset <= 1));
    next?.setAttribute('aria-disabled', String(offset >= max - 1));
    const edges = track.getBoundingClientRect();
    const tile = track.clientWidth && [...track.querySelectorAll('.eco-tile:not([hidden])')].find(el => {
      const rect = el.getBoundingClientRect();
      return rect.left >= edges.left - 3 && rect.right <= edges.right + 3;
    });
    if (leading !== tile) {
      leading?.removeAttribute('data-leading');
      if (tile) tile.dataset.leading = '';
      leading = tile || undefined;
    }
    if (!dots) return;
    const pages = track.clientWidth > 0 ? 1 + Math.ceil(max / track.clientWidth) : 1;
    if (dots.children.length !== pages) dots.replaceChildren(...Array.from({length:pages}, () => document.createElement('i')));
    const k = max ? Math.round(offset / max * (pages - 1)) : 0;
    [...dots.children].forEach((dot, j) => dot.classList.toggle('on', j === k));
  };
  const queueUpdate = () => { if (frame === undefined) frame = requestAnimationFrame(update); };
  track.addEventListener('scroll', queueUpdate, {passive:true});
  track.addEventListener('catalogfilter', queueUpdate);
  if (typeof ResizeObserver === 'function') new ResizeObserver(queueUpdate).observe(track);
  update();
}
// Header search: the whole public company map, not just the band.
// Sources are the site's own truth only: its pages, the Game Hub worlds, worlds.json and
// the public portfolio projection. Projects without a founder-declared live link open the portfolio.
const PAGES = [
  ['Our Products', '/products.html', 'Page'], ['Portfolio', '/portfolio.html', 'Page'], ['Solutions', '/services.html', 'Page'],
  ['Our Work', '/work.html', 'Page'], ['Ideas', '/ideas.html', 'Page'], ['Founder', '/founder.html', 'Page'],
  ['Contact', '/contact.html', 'Page'], ['Game Hub', 'https://games.jussco.company/', 'Page'],
  ['Public destinations', '/sites.html', 'Page'], ['Licensing', '/licensing.html', 'Page'],
];
const GAMES = GAME_CARDS.map(g => [g.searchName || g.name, g.url, 'Game · '+g.label]);
const norm = (t) => t.toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ').trim();
function buildIndex(data, portfolio) {
  const items = [...PAGES.map(([n, u, k]) => ({ name: n, url: u, kind: k })), ...GAMES.map(([n, u, k]) => ({ name: n, url: u, kind: k, text:n==='SYNC'?'Sync Party':'' }))];
  const identity = name => norm(name)==='sync party' ? 'sync' : norm(name);
  const seen = new Set(items.map((i) => identity(i.name)));
  {
    const worlds = data?.worlds || [];
    for (const w of worlds) { if (seen.has(identity(w.name))) continue; seen.add(identity(w.name));
      items.push({ name: w.name, url: ecosystemDestination(w).url, kind: (w.display?.group || 'Project') + ' · ' + (w.label || 'Status pending') }); }
  }
  {
    const projects = portfolio?.projects || [];
    for (const p of projects) { if (seen.has(identity(p.name))) continue; seen.add(identity(p.name));
      items.push({ name: p.name, url: '/portfolio.html', kind: (p.category || 'Project') + ' · ' + (p.publicLabel || 'Status pending'), text: p.description || '' }); }
  }
  return items;
}
{ const toggle = $('#home-search-toggle'), panel = $('#home-search'), field = $('#home-search-input'), status = $('#home-search-status'), list = $('#home-search-results');
  const close = () => { panel.hidden = true; toggle.setAttribute('aria-expanded', 'false'); field.value = ''; filter(); };
  let pass = 0;
  async function filter(catalog = catalogLoad ?? Promise.resolve(lastCatalog ?? [])) {
    const current = ++pass;
    const raw = field.value.trim(), q = norm(raw);
    const [data, portfolio] = q ? await catalog : [];
    if (current !== pass) return;
    const tiles = [...document.querySelectorAll('#ecoTrack .eco-tile')];
    const hits = q ? tiles.filter((li) => norm((li.dataset.name||'')+' '+li.textContent).includes(q)) : tiles;
    const n = q ? hits.length : 0;
    // Narrow the band only when something in it matches; never leave it empty.
    tiles.forEach((li) => { li.hidden = q && hits.length > 0 && !hits.includes(li); });
    $('#ecoTrack')?.dispatchEvent(new Event('catalogfilter'));
    if (!q) { status.textContent = ''; list.replaceChildren(); return; }
    const items = buildIndex(data, portfolio).filter((i) => norm(`${i.name} ${i.kind} ${i.text || ''}`).includes(q));
    list.replaceChildren(...items.slice(0, 8).map((i) => { const li = document.createElement('li'), a = document.createElement('a');
      a.href = i.url; if (/^https?:/.test(i.url)) a.rel = 'noopener noreferrer';
      const b = document.createElement('strong'); b.textContent = i.name; const s = document.createElement('small'); s.textContent = i.kind;
      a.append(b, s); li.append(a); return li; }));
    const partial = !data || !portfolio;
    status.textContent = items.length ? `${items.length} result${items.length === 1 ? '' : 's'}${n ? `, ${n} in Our Ecosystem` : ''}.`
      : partial ? `No available matches for "${raw}".` : `Nothing matches "${raw}".`;
    if (partial) status.textContent += ' Some product listings are unavailable.';
  }
  if (toggle && panel && field) {
    toggle.addEventListener('click', () => { if (panel.hidden) { panel.hidden = false; toggle.setAttribute('aria-expanded', 'true'); field.focus(); void filter(loadCatalog()); } else close(); });
    field.addEventListener('input', () => void filter());
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { close(); toggle.focus(); } });
  } }
ecosystem();
void loadCatalog();
