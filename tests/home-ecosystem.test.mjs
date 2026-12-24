import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ecosystemEntries,ecosystemDestination,GAME_CARDS,ecosystemEmblemName} from '../site/assets/home-ecosystem.mjs';
const read = name => JSON.parse(readFileSync(new URL('../site/data/'+name+'.json', import.meta.url),'utf8'));

test('all approved public projects appear once, with JussPay then the strongest public states', () => {
  const {worlds}=read('worlds');
  const {projects,featuredWorldOverlays}=read('portfolio');
  const out=ecosystemEntries(worlds,projects);
  assert.equal(out.length,projects.length+featuredWorldOverlays.length);
  assert.equal(new Set(out.map(x=>x.name)).size,out.length);
  assert.equal(out[0].name, 'JussPay');
  const sync = out.find(x=>x.name==='Sync Party');
  assert.ok(sync, 'Sync Party is retained');
  if (sync.label === 'Live' && sync.st === 'live' && ecosystemDestination(sync).text === 'Visit public site') {
    assert.equal(out[1].name, 'Sync Party');
    assert.deepEqual(out.slice(2,5).map(x=>x.name), ['Founder Control Room','Chief AI','PromptOS']);
  } else {
    assert.ok(out.indexOf(sync)>out.findIndex(x=>x.name==='PromptOS'),
      'An unverified runtime must not jump the editorially prioritized products');
    assert.deepEqual(out.slice(1,4).map(x=>x.name), ['Founder Control Room','Chief AI','PromptOS']);
  }
  assert.equal(out.find(x=>x.name==='Truth Weaver Counsel').label,'In development · not for sale');
  assert.equal(out.find(x=>x.name==='Truth Compass').label,'Private build');
  assert.equal(out.find(x=>x.name==='Exact Match Engine').label,'Private build');
  for(const name of ['Truth Compass','Exact Match Engine','Living Truth','Proof Core']) {
    const entry = out.find(x=>x.name===name);
    assert.equal(entry?.link?.url, '/portfolio.html#map-title', name);
    assert.equal(entry.label,projects.find(x=>x.name===name).publicLabel, name);
  }
  assert.equal(out.find(x=>x.name==="Se'kret Bip").link.url, 'https://sekretbip.net');
});

test('catalog-only tiles never expose repository or provider URLs', () => {
  const p=[{slug:'example',name:'Example',publicLabel:'Private build',repo:'owner/secret',link:'https://internal.invalid'},
    {slug:'example',name:'Duplicate candidate',publicLabel:'Pending'},
    {slug:'../hidden',name:'No',publicLabel:'Hidden'}];
  assert.deepEqual(ecosystemEntries([],p),[{name:'Example',label:'Private build',st:'portfolio',link:{url:'/portfolio.html#map-title',text:'View portfolio listing'}}]);
});

test('links from the old homepage panel remain reachable via primary search or footer', () => {
  const html=readFileSync(new URL('../site/index.html',import.meta.url),'utf8');
  const nav=html.match(/<nav id="site-navigation"[^>]*>(.*?)<\/nav>/s)[1];
  assert.doesNotMatch(nav,/\/(portfolio|founder)\.html/);
  assert.doesNotMatch(html,/<a class="site-logo|class="eco-panel glass"/);
  assert.match(html,/href="\/portfolio\.html"/);
  assert.match(html,/id="home-search-input"/);
});

test('only an exact observed product front door becomes an external carousel link', async () => {
  const { ecosystemDestination } = await import('../site/assets/home-ecosystem.mjs');
  const world = (name,url) => ({name,link:{url}});
  assert.equal(ecosystemDestination(world("Se'kret Bip",'https://sekretbip.net')).url,'https://sekretbip.net/');
  for(const [name,url] of [
    ['Chief AI','https://github.com/jussray/chief-ai-machine'],
    ['Chief AI','https://chief.foundercontrolroom.org/'],
    ['Founder Control Room','https://sekretbip.net/'],
    ["Se'kret Bip",'https://sekretbip.net/?override=1'],
    ["Se'kret Bip",'http://sekretbip.net/'],
  ]) assert.equal(ecosystemDestination(world(name,url)).url,'/portfolio.html#map-title');
});

test('the JussPay project has one public preview tile, not a live checkout claim', async () => {
  const { ecosystemDestination } = await import('../site/assets/home-ecosystem.mjs');
  const {worlds}=read('worlds'), {projects,featuredWorldOverlays}=read('portfolio');
  const found=ecosystemEntries(worlds,projects).filter(item=>item.name==='JussPay');
  assert.equal(found.length,1);
  assert.equal(found[0].label,'Backend deployed · approved offers empty');
  assert.deepEqual(ecosystemDestination(found[0]), {url:'https://jusspay.jussco.company/',text:'Open the JussPay preview'});
  assert.deepEqual(ecosystemDestination({...found[0],link:{url:'https://jusspay.jussco.company/?checkout=1'}}), {url:'/portfolio.html#map-title',text:'View portfolio listing'});
  assert.equal(ecosystemDestination({...found[0],link:{url:'https://checkout.jussco.company/'}}).url,'/portfolio.html#map-title');
  assert.ok(featuredWorldOverlays.some(item=>item.slug==='jusspay'&&item.canonicalIdentity===false));
});

test('an unverified link or a live-looking preview cannot jump the published projects', () => {
 const worlds=[
  {name:'Sync Party',st:'live',label:'Live',link:{url:'https://wrong.example/'}},
  {name:'Other Preview',st:'live',label:'Live preview',link:{url:'https://other.example/'}},
  {name:'JussPay',st:'progress',label:'Backend deployed · checkout gated'},
 ];
 const projects=[{slug:'published',name:'Published project',publicLabel:'Published build'}];
 assert.deepEqual(ecosystemEntries(worlds,projects).map(x=>x.name),
   ['JussPay','Published project','Sync Party','Other Preview']);
});

test('Mood Board and Visual Makeover have distinct public cards without unverified launch links', async () => {
  const {ecosystemDestination}=await import('../site/assets/home-ecosystem.mjs');
  const {worlds}=read('worlds'), {projects,featuredWorldOverlays}=read('portfolio');
  const entries=ecosystemEntries(worlds,projects);
  for (const [name,slug] of [['Mood Board','moodboard'],['Visual Makeover','visual-makeover']]) {
    const matches=entries.filter(item=>item.name===name);
    assert.equal(matches.length,1,name);
    assert.equal(matches[0].st,'soon');
    assert.match(matches[0].label,/^(Opening soon|Lovable published · analytics and runtime unverified|Main CI green · deployment unverified)$/);
    assert.doesNotMatch(matches[0].label,/^Live$|checkout open/i);
    assert.equal(ecosystemDestination(matches[0]).url,'/portfolio.html#map-title');
    assert.equal(matches[0].link,undefined);
    assert.equal(matches[0].repo,undefined);
    assert.equal(featuredWorldOverlays.filter(item=>item.slug===slug&&item.name===name).length,1);
  }
  assert.notEqual(entries.find(item=>item.name==='Mood Board').display.desc,
    entries.find(item=>item.name==='Visual Makeover').display.desc);
});

test('all six game families have one homepage card with their existing public destination', () => {
  const {worlds}=read('worlds'), {projects}=read('portfolio');
  const entries=ecosystemEntries(worlds,projects,true);
  assert.equal(entries.length,ecosystemEntries(worlds,projects).length+5);
  assert.equal(new Set(entries.map(e=>e.name)).size,entries.length);
  const hub=readFileSync(new URL('../site/games/index.html',import.meta.url),'utf8');
  for(const game of GAME_CARDS) {
    const found=entries.filter(e=>e.name===game.name);
    assert.equal(found.length,1,game.name);
    assert.equal(found[0].label,game.label);
    assert.equal(ecosystemDestination(found[0]).url,game.url);
    assert.equal(ecosystemDestination({...found[0],link:{url:'https://example.invalid/'}}).url,'/portfolio.html#map-title');
    if(game.art) {
      assert.match(readFileSync(new URL('../site/assets/game-'+game.art+'.svg',import.meta.url),'utf8'), /^<svg[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
      assert.ok(hub.includes('tile-'+game.art));
    }
  }
  assert.equal(entries.filter(e=>/^(sync|sync party)$/i.test(e.name)).length,1);
  assert.equal(entries[0].name,'JussPay');
});

test('stale catalog entries cannot override approved game states, names or routes', () => {
  const stale = GAME_CARDS.map(g => ({name:g.searchName || g.name.toLowerCase(),label:'Live',st:'live',link:{url:'https://wrong.example/'}}));
  const entries = ecosystemEntries(stale, [], true);
  assert.equal(entries.length, GAME_CARDS.length);
  for (const game of GAME_CARDS) {
    const found = entries.find(e=>e.name===game.name);
    assert.ok(found, game.name);
    assert.equal(found.label, game.label);
    assert.equal(found.st, game.st);
    assert.equal(ecosystemDestination(found).url,game.url);
  }
});
test('catalog-only game listings cannot displace the approved preview', () => {
  const entries=ecosystemEntries([], [{slug:'lumora',name:'LUMORA',publicLabel:'Published build'}],true);
  assert.equal(entries.filter(e=>e.name==='LUMORA').length,1);
  assert.equal(ecosystemDestination(entries.find(e=>e.name==='LUMORA')).url, GAME_CARDS[1].url);
});
test('game opt-in does not change the original portfolio-only behavior', () => {
  const worlds=[{name:'Sync Party',label:'Legacy',st:'building',link:{url:'https://wrong.example/'}}];
  assert.deepEqual(ecosystemEntries(worlds,[]),worlds);
});


test('Chief welcome opens directly without upgrading readiness or trusting other routes', () => {
  const {worlds}=read('worlds');
  const entry=worlds.find(w=>w.name==='Chief AI');
  const chief='https://chief.jussco.company/';
  assert.deepEqual(ecosystemDestination(entry),{url:chief,text:'Visit public site'});
  assert.equal(entry.st,'progress');
  assert.equal(entry.label,'Worker deployed · production ProofMode Playwright skipped');
  for(const [name,url] of [['Chief AI','https://chief.foundercontrolroom.org/'],['Chief AI','https://github.com/jussray/chief-ai-machine'],['Chief AI',chief+'?override=1'],['Chief AI','http://chief.jussco.company/'],['Chief AI',chief+'private'],['Founder Control Room',chief]]) {
    assert.equal(ecosystemDestination({name,link:{url}}).url,'/portfolio.html#map-title');
  }
  const universe=readFileSync(new URL('../site/universe.html',import.meta.url),'utf8');
  assert.ok(universe.includes('<h3>Chief AI</h3><p>Standalone AI workspace</p><a href="'+chief+'"'));
  assert.ok(universe.includes('link:["Open Chief public welcome","'+chief+'"]}'));
});

// All featured representations are bound to the same founder-declared truth.
test('featured portfolio and games-inclusive carousel never drift from world status', () => {
  const {worlds}=read('worlds');
  const {projects,featuredWorldOverlays}=read('portfolio');
  const aliases={"Se'kret Bip":'sekret-bip','Chief AI':'chief-ai-machine','Sync Party':'sync-party','Ayure':'ayure','Mood Board':'moodboard','Visual Makeover':'visual-makeover'};
  const entries=ecosystemEntries(worlds,projects,true);
  for(const world of worlds) {
    const projection=[...projects,...featuredWorldOverlays].find(p=>p.slug===aliases[world.name]||p.name===world.name);
    assert.equal(projection?.publicLabel,world.label,world.name);
    assert.equal(entries.find(e=>e.name===world.name)?.label,world.label,world.name);
  }
  const sync=entries.find(e=>e.name==='Sync Party');
  if(sync.label!=='Live') assert.ok(entries.indexOf(sync)>entries.findIndex(e=>e.name==='PromptOS'));
});


test('Chief, PromptOS and SOL FCR editions are separate home-only surfaces without changing the standalone catalog', () => {
  const {worlds}=read('worlds'), {projects}=read('portfolio');
  const before=ecosystemEntries(worlds,projects,true), after=ecosystemEntries(worlds,projects,true,true);
  const cases=[
    ['Chief AI (FCR edition)','Chief AI','https://chief.foundercontrolroom.org/','https://chief.jussco.company/'],
    ['PromptOS (FCR edition)','PromptOS','https://promptos.foundercontrolroom.org/','https://www.promptos.jussco.company/'],
    ['SOL (FCR edition)','SolContinuity','https://sol.foundercontrolroom.org/','https://sol.jussco.company/'],
  ];
  assert.equal(after.length,before.length+cases.length);
  for(const [name,source,url,standalone] of cases){
    assert.equal(before.find(e=>e.name===name),undefined);
    const edition=after.find(e=>e.name===name);
    assert.equal(edition.st,'progress');
    assert.equal(edition.label,'FCR edition · public welcome');
    assert.equal(edition.repo,undefined);
    assert.equal(ecosystemEmblemName(name),source);
    assert.equal(ecosystemDestination(edition).url,url);
    assert.equal(ecosystemDestination(after.find(e=>e.name===source)).url,standalone);
    for(const bad of [url+'?override=1',standalone,url+'private'])
      assert.equal(ecosystemDestination({...edition,link:{url:bad}}).url,'/portfolio.html#map-title');
    assert.equal(ecosystemEntries([],[],false,true).some(e=>e.name===name),false);
    assert.equal(ecosystemEntries([{name:source,link:{url:'https://wrong.example/'}}],[],false,true).some(e=>e.name===name),false);
  }
  assert.deepEqual(after.filter(e=>!cases.some(([name])=>e.name===name)),before);
  const main=readFileSync(new URL('../site/assets/home-world.mjs',import.meta.url),'utf8');
  // Both validated catalogs are required before replacing the published fallback.
  assert.match(main,/if \(!data \|\| !portfolio\) \{[\s\S]*?\} else \{\s*const worlds = data\.worlds;\s*const entries = ecosystemEntries\(worlds, portfolio\.projects, true, true\);/);
  const fallbackGenerator=readFileSync(new URL('../scripts/render-home-ecosystem.mjs',import.meta.url),'utf8');
  assert.match(fallbackGenerator,/ecosystemEntries\(worlds\.worlds,portfolio\.projects,true,true\)/);
  const products=readFileSync(new URL('../site/products.html',import.meta.url),'utf8');
  assert.match(products,/href="https:\/\/chief\.jussco\.company\/"[^>]*>Visit Chief standalone/);
  assert.match(products,/href="https:\/\/chief\.foundercontrolroom\.org\/"[^>]*>Visit Chief \(FCR edition\)/);
  const llms=readFileSync(new URL('../site/llms.txt',import.meta.url),'utf8');
  for(const [name,source,url] of cases){
    assert.ok(llms.includes('FCR edition]('+url+')'),name+' distinct crawler link');
  }
  for(const url of ['https://chief.jussco.company/','https://promptos.jussco.company/','https://sol.jussco.company/'])
    assert.ok(llms.includes('standalone edition]('+url+')'),url+' canonical crawler link');
});

test('all carousel emblems retain distinct local SVG identity and reduced-motion interaction', async () => {
  const {emblemSvg,emblemFor}=await import('../site/assets/emblems.mjs');
  const {worlds}=read('worlds'), {projects}=read('portfolio');
  const entries=ecosystemEntries(worlds,projects,true,true);
  const ids=new Set();
  for(const entry of entries){
    const svg=emblemSvg(entry.name);
    assert.ok(svg,entry.name);
    assert.match(svg,/viewBox="0 0 64 64"/);
    assert.match(svg,/<linearGradient/);
    assert.ok(svg.includes(emblemFor(entry.name).body),entry.name+' preserves the original motif');
    assert.doesNotMatch(svg,/<radialGradient|<circle cx="32" cy="32" r="29.5"/);
    assert.doesNotMatch(svg,/<(?:script|image)\b/i);
    for(const [,id] of svg.matchAll(/id="([^"]+)"/g)){
      assert.equal(ids.has(id),false,entry.name+' distinct gradient identifiers');
      ids.add(id);
    }
  }
  for(const [standalone,edition] of [['Chief AI','Chief AI (FCR edition)'],['PromptOS','PromptOS (FCR edition)'],['SolContinuity','SOL (FCR edition)']]){
    assert.notEqual(emblemSvg(standalone),emblemSvg(edition));
  }
  const css=readFileSync(new URL('../site/assets/home-world.css',import.meta.url),'utf8');
  assert.match(css,/@media\s*\(prefers-reduced-motion:reduce\)[\s\S]*?\.eco-tile>a[^}]*transform:none!important/);
});

// Include the asset contract in the existing required home-ecosystem CI invocation.
import './cinematic-emblems.test.mjs';
