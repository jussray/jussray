/* Homepage world stage: atmosphere by local time, opt-in ambient sound, and the
   "Our Ecosystem" band uses the approved worlds and public portfolio catalogs. */
import {ecosystemEntries,ecosystemDestination,GAME_CARDS} from "./home-ecosystem.mjs";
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


// Dated public-safe observations; never a live release or activation signal.
const ECOSYSTEM_AUDIT=Object.freeze({
  "JussPay": "Catalog mapping merged · checkout unverified",
  "AI Field Notes": "Code verified · deployment blocked",
  "Sync Party": "Authority and core proof passed",
  "Truth Weaver Counsel": "Source checks passed · runtime unverified",
  "Exact Match Engine": "Source checks passed · runtime unverified",
  "Living Truth": "Review outstanding",
  "Se'kret Bip": "Source checks partial · release blocked",
  "Founder Control Room": "Automation partial · release blocked",
  "Chief AI": "Production proof not complete",
  "Juss Beautiful Hair": "Storefront deployed · checkout unverified",
  "StoryEngine": "Entry and catalog merged · production proof failed",
  "PromptOS": "Provider freeze reported · activation unverified",
  "SolContinuity": "Source checks passed · runtime unverified",
  "Think Tank": "Payment service bound · release blocked",
  "SleepWealth Agent": "Source checks passed · runtime unverified",
  "Solwealth": "Source checks passed · runtime unverified",
  "Alexa Commerce Engine": "Private build · release unverified",
  "Ayure": "Private build · release unverified",
  "Medusa / Athena": "Catalog mapped · billing unavailable",
  "GRIDPROOF": "Offline demonstration verified · release pending",
  "WaterTruth": "Catalog mapping deployed · release pending"
});
const ECOSYSTEM_AUDIT_DEFAULT_DATE='2026-12-13';
// Only JussPay and FCR have December 14 observations; preserve other tile dates.
const ECOSYSTEM_AUDIT_DATE=Object.freeze({JussPay:'2026-12-16','StoryEngine':'2026-12-16','Founder Control Room':'2026-12-15',"Se'kret Bip":'2026-12-15'});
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
  const badge = document.createElement('span'); badge.className = 'eco-badge'; badge.setAttribute('aria-hidden', 'true'); badge.textContent = initials(w.name);
  const game = GAME_CARDS.find(g => g.name === w.name);
  const art = game?.art ? `/assets/game-${game.art}.svg` : BADGE_ART[w.name] ? `/assets/w-${BADGE_ART[w.name]}.jpg` : null;
  if (art) { const img = document.createElement("img"); img.src = art; img.alt = ""; img.loading = "lazy"; badge.replaceChildren(img); }
  const name = document.createElement('strong'); name.textContent = TILE_LABELS[w.name] || w.name;
  const status = document.createElement('small'); status.textContent = w.label || 'Status pending';
  status.dataset.declaredStatus=status.textContent;
  const audit = ECOSYSTEM_AUDIT[w.name];
  if(audit){const date=ECOSYSTEM_AUDIT_DATE[w.name]||ECOSYSTEM_AUDIT_DEFAULT_DATE;status.textContent=audit;status.dataset.auditDate=date;status.title='Observed '+date+' · '+audit+' · declared: '+status.dataset.declaredStatus;inner.setAttribute('aria-label',inner.getAttribute('aria-label')+'. Observed '+date+': '+audit);}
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
      status.title=[status.title,'Public source commit '+item.sha.slice(0,7)+' on '+item.committedAt.slice(0,10)+'; not a release or launch verification'].filter(Boolean).join(' · ');
      node.dataset.publicSourceSha=item.sha;
      shown++;
    }
    if(stamp)stamp.textContent=shown
      ? 'Public code records observed: '+shown+' · not a release'
      : 'No public source updates available · product status unchanged';
  }catch {if(stamp)stamp.textContent='Public code check unavailable · product status unchanged';}
}
async function ecosystem() {
  const track = $('#ecoTrack'); if (!track) return;
  try {
    const read = path => fetch(path, {cache:'no-cache'}).then(r => {
      if (!r.ok) throw Error('Catalog unavailable');
      return r.json();
    }).catch(() => null);
    const [data, portfolio] = await Promise.all([read('/data/worlds.json'), read('/data/portfolio.json')]);
    const worlds = Array.isArray(data?.worlds) ? data.worlds : [];
    const projects = Array.isArray(portfolio?.projects) ? portfolio.projects : [];
    const entries = ecosystemEntries(worlds, projects, true);
    if (!entries.length) throw Error('No public products available');
    track.replaceChildren(...entries.map(tile));
    if (!data || !portfolio) $('#publicSourceStatus').textContent = 'Some product listings are unavailable right now.';
    else void annotatePublicSourceActivity(track,worlds);
  } catch {
    track.innerHTML = '<li class="eco-loading">The ecosystem is unavailable right now. <a href="/portfolio.html">Open the portfolio</a>.</li>';
  }
  const page = (dir) => track.scrollBy({ left: dir * track.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  $('#ecoPrev')?.addEventListener('click', () => page(-1));
  $('#ecoNext')?.addEventListener('click', () => page(1));
  const dots = $('#ecoDots');
  if (dots) {
    const update = () => {
      const max = Math.max(0, track.scrollWidth - track.clientWidth);
      const pages = track.clientWidth > 0 ? 1 + Math.ceil(max / track.clientWidth) : 1;
      if (dots.children.length !== pages) dots.replaceChildren(...Array.from({length:pages}, () => document.createElement('i')));
      const k = max ? Math.round(track.scrollLeft / max * (pages - 1)) : 0;
      [...dots.children].forEach((dot, j) => dot.classList.toggle('on', j === k));
    };
    track.addEventListener('scroll', update, {passive:true});
    track.addEventListener('catalogfilter', update);
    if (typeof ResizeObserver === 'function') new ResizeObserver(update).observe(track);
    update();
  }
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
let index = null;
async function buildIndex() {
  if (index) return index;
  const items = [...PAGES.map(([n, u, k]) => ({ name: n, url: u, kind: k })), ...GAMES.map(([n, u, k]) => ({ name: n, url: u, kind: k, text:n==='SYNC'?'Sync Party':'' }))];
  const identity = name => norm(name)==='sync party' ? 'sync' : norm(name);
  const seen = new Set(items.map((i) => identity(i.name)));
  try {
    const worlds = (await (await fetch('/data/worlds.json', { cache: 'no-cache' })).json()).worlds || [];
    for (const w of worlds) { if (seen.has(identity(w.name))) continue; seen.add(identity(w.name));
      items.push({ name: w.name, url: ecosystemDestination(w).url, kind: (w.display?.group || 'Project') + ' · ' + (w.label || 'Status pending') }); }
  } catch {}
  try {
    const projects = (await (await fetch('/data/portfolio.json', { cache: 'no-cache' })).json()).projects || [];
    for (const p of projects) { if (seen.has(identity(p.name))) continue; seen.add(identity(p.name));
      items.push({ name: p.name, url: '/portfolio.html', kind: (p.category || 'Project') + ' · ' + (p.publicLabel || 'Status pending'), text: p.description || '' }); }
  } catch {}
  return (index = items);
}
{ const toggle = $('#home-search-toggle'), panel = $('#home-search'), field = $('#home-search-input'), status = $('#home-search-status'), list = $('#home-search-results');
  const close = () => { panel.hidden = true; toggle.setAttribute('aria-expanded', 'false'); field.value = ''; filter(); };
  async function filter() {
    const raw = field.value.trim(), q = norm(raw); let n = 0;
    const tiles = [...document.querySelectorAll('#ecoTrack .eco-tile')];
    const hits = q ? tiles.filter((li) => norm((li.dataset.name||'')+' '+li.textContent).includes(q)) : tiles;
    n = q ? hits.length : 0;
    // Narrow the band only when something in it matches; never leave it empty.
    tiles.forEach((li) => { li.hidden = q && hits.length > 0 && !hits.includes(li); });
    $('#ecoTrack')?.dispatchEvent(new Event('catalogfilter'));
    if (!q) { status.textContent = ''; list.replaceChildren(); return; }
    const items = (await buildIndex()).filter((i) => norm(`${i.name} ${i.kind} ${i.text || ''}`).includes(q));
    if (norm(field.value.trim()) !== q) return; // a newer keystroke owns the list
    list.replaceChildren(...items.slice(0, 8).map((i) => { const li = document.createElement('li'), a = document.createElement('a');
      a.href = i.url; if (/^https?:/.test(i.url)) a.rel = 'noopener noreferrer';
      const b = document.createElement('strong'); b.textContent = i.name; const s = document.createElement('small'); s.textContent = i.kind;
      a.append(b, s); li.append(a); return li; }));
    status.textContent = items.length ? `${items.length} result${items.length === 1 ? '' : 's'}${n ? `, ${n} in Our Ecosystem` : ''}.` : `Nothing matches "${raw}".`;
  }
  if (toggle && panel && field) {
    toggle.addEventListener('click', () => { if (panel.hidden) { panel.hidden = false; toggle.setAttribute('aria-expanded', 'true'); field.focus(); buildIndex(); } else close(); });
    field.addEventListener('input', filter);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { close(); toggle.focus(); } });
  } }
ecosystem();
