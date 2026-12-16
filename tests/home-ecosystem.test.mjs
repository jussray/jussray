import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ecosystemEntries,ecosystemDestination,GAME_CARDS} from '../site/assets/home-ecosystem.mjs';
const read = name => JSON.parse(readFileSync(new URL('../site/data/'+name+'.json', import.meta.url),'utf8'));

test('all approved public projects appear once, with JussPay then the strongest public states', () => {
  const {worlds}=read('worlds');
  const {projects,featuredWorldOverlays}=read('portfolio');
  const out=ecosystemEntries(worlds,projects);
  assert.equal(out.length,projects.length+featuredWorldOverlays.length);
  assert.equal(new Set(out.map(x=>x.name)).size,out.length);
  assert.deepEqual(out.slice(0,5).map(x=>x.name),
    ['JussPay','Sync Party','Truth Weaver Counsel','Truth Compass','Exact Match Engine']);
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
  assert.equal(found[0].label,'Backend deployed · payments disabled');
  assert.equal(ecosystemDestination(found[0]).url,'https://jusspay.jussco.company/');
  assert.equal(ecosystemDestination({...found[0],link:{url:'https://checkout.jussco.company/'}}).url,'/portfolio.html#map-title');
  assert.ok(featuredWorldOverlays.some(item=>item.slug==='jusspay'&&item.canonicalIdentity===false));
});

test('an unverified link or a live-looking preview cannot jump the published projects', () => {
 const worlds=[
  {name:'Sync Party',st:'live',label:'Live',link:{url:'https://wrong.example/'}},
  {name:'Other Preview',st:'live',label:'Live preview',link:{url:'https://other.example/'}},
  {name:'JussPay',st:'progress',label:'Backend deployed · payments disabled'},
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
    assert.equal(matches[0].label,'Opening soon');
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
  assert.equal(entry.label,'In progress');
  for(const [name,url] of [['Chief AI','https://chief.foundercontrolroom.org/'],['Chief AI','https://github.com/jussray/chief-ai-machine'],['Chief AI',chief+'?override=1'],['Chief AI','http://chief.jussco.company/'],['Chief AI',chief+'private'],['Founder Control Room',chief]]) {
    assert.equal(ecosystemDestination({name,link:{url}}).url,'/portfolio.html#map-title');
  }
  const universe=readFileSync(new URL('../site/universe.html',import.meta.url),'utf8');
  assert.ok(universe.includes('<h3>Chief AI</h3><p>Standalone AI workspace</p><a href="'+chief+'"'));
  assert.ok(universe.includes('link:["Open Chief public welcome","'+chief+'"]}'));
});

test('dated audit badges distinguish catalog candidates, frontend deployment and release blockers', () => {
  const source=readFileSync(new URL('../site/assets/home-world.mjs',import.meta.url),'utf8');
  const audit=source.split('const ECOSYSTEM_AUDIT=Object.freeze({')[1]?.split('});')[0];
  assert.ok(audit);
  const badges=JSON.parse('{'+audit+'}');
  assert.equal(badges["JussPay"],"Catalog mapping merged · checkout unverified");
  assert.equal(badges["Se'kret Bip"],"Source checks partial · release blocked");
  assert.equal(badges["Founder Control Room"],"Automation partial · release blocked");
  assert.equal(badges["Juss Beautiful Hair"],"Storefront deployed · checkout unverified");
  assert.equal(badges["Medusa / Athena"],"Catalog mapped · billing unavailable");
  assert.equal(badges["GRIDPROOF"],"Offline demonstration verified · release pending");
  assert.equal(badges["WaterTruth"],"Catalog mapping deployed · release pending");
  assert.equal(badges["StoryEngine"],"Entry and catalog merged · production proof failed");
  assert.equal(badges["PromptOS"],"Provider freeze reported · activation unverified");
  assert.equal(badges["Think Tank"],"Payment service bound · release blocked");
  assert.match(source,/ECOSYSTEM_AUDIT_DEFAULT_DATE='2026-12-13'/);
  assert.match(source,/ECOSYSTEM_AUDIT_DATE=Object\.freeze\(\{JussPay:'2026-12-16','StoryEngine':'2026-12-16','Founder Control Room':'2026-12-15',"Se'kret Bip":'2026-12-15'\}\)/);
  assert.match(source,/status\.dataset\.auditDate=date/);
  const browserProof=readFileSync(new URL('../scripts/verify-site.mjs',import.meta.url),'utf8');
  for (const [name, locator] of [['JussPay','stamp'],['StoryEngine','storyStamp']]) {
    assert.ok(browserProof.includes(locator+".innerText()==='"+badges[name]+"'"), name+' browser proof must agree with the displayed audit label');
  }
});


test('PromptOS carousel links to the canonical public hostname, not legacy or arbitrary destinations', () => {
  const world=read('worlds').worlds.find(w=>w.name==='PromptOS');
  assert.ok(world);
  assert.equal(ecosystemDestination(world).url,'https://promptos.jussco.company/');
  for (const [name,url] of [['PromptOS','https://www.promptos.jussco.company/'],['PromptOS','https://promptos.jussco.company/private'],['StoryEngine','https://promptos.jussco.company/'],['PromptOS','https://promptos.jussco.company/?x=1']]) {
    assert.equal(ecosystemDestination({name,link:{url}}).url,'/portfolio.html#map-title');
  }
});

test('GRIDPROOF and WaterTruth research cards stay distinct and non-authorizing', () => {
  const {worlds}=read('worlds'), {projects,featuredWorlds,featuredWorldOverlays}=read('portfolio');
  const entries=ecosystemEntries(worlds,projects);
  const html=readFileSync(new URL('../site/portfolio.html',import.meta.url),'utf8');
  for(const [name,slug] of [['GRIDPROOF','gridproof'],['WaterTruth','watertruth']]) {
    const matches=entries.filter(e=>e.name===name);
    assert.equal(matches.length,1);
    const entry=matches[0], overlay=featuredWorldOverlays.find(e=>e.slug===slug);
    assert.equal(entry.st,'building');
    assert.equal(entry.label,'Research prototype · release pending');
    assert.equal(overlay.publicLabel,entry.label);
    assert.equal(overlay.canonicalIdentity,false);
    assert.ok(featuredWorlds.includes(slug));
    assert.equal(projects.some(p=>p.slug===slug),false);
    assert.equal(ecosystemDestination(entry).url,'/portfolio.html#map-title');
    for(const field of ['repo','repository','link','carriers','contact']) assert.equal(entry[field],undefined);
    assert.equal(overlay.repository,undefined);
    const card=html.match(new RegExp('data-slug="'+slug+'"[^]*?</article>'))?.[0];
    assert.ok(card);
    assert.doesNotMatch(card,/href=/);
    assert.match(card,/Research prototype · release pending/);
  }
});


test('Medusa and Athena share one held ecosystem card without billing or release claims', () => {
  const {worlds}=read('worlds'), {projects,featuredWorlds,featuredWorldOverlays}=read('portfolio');
  const matches=ecosystemEntries(worlds,projects).filter(e=>e.name==='Medusa / Athena');
  assert.equal(matches.length,1);
  const entry=matches[0],overlay=featuredWorldOverlays.find(e=>e.slug==='medusa');
  assert.equal(entry.st,'building');
  assert.equal(entry.label,'Offline CLI tested · release pending');
  assert.match(entry.display.desc,/standalone CLI passed main-branch checks/);
  assert.equal(overlay.publicLabel,entry.label);
  assert.equal(overlay.canonicalIdentity,false);
  assert.ok(featuredWorlds.includes('medusa'));
  assert.equal(projects.length,20);
  assert.equal(ecosystemDestination(entry).url,'/portfolio.html#map-title');
  assert.equal(entry.link,undefined);
  const html=readFileSync(new URL('../site/portfolio.html',import.meta.url),'utf8');
  const card=html.match(/data-slug="medusa"[^]*?<\/article>/)?.[0];
  assert.ok(card);
  assert.doesNotMatch(card,/href=/);
  assert.match(card,/billing and production release remain unverified/);
});


test('Protect Me models remain separate held cards with no launch links', () => {
  const {worlds}=read('worlds'), {projects,featuredWorlds,featuredWorldOverlays}=read('portfolio');
  const entries=ecosystemEntries(worlds,projects);
  for(const [name,slug,label] of [["Juss Protect Me — Model One","protect-model-one","Checkup preview · enrollment closed"],["Juss Protect Me — Model Two","protect-model-two","Gateway preview · enrollment closed"]]) {
    const matches=entries.filter(e=>e.name===name);
    assert.equal(matches.length,1);
    assert.equal(matches[0].label,label);
    assert.equal(matches[0].st,'building');
    assert.equal(ecosystemDestination(matches[0]).url,'/portfolio.html#map-title');
    assert.ok(featuredWorlds.includes(slug));
    assert.ok(featuredWorldOverlays.some(e=>e.slug===slug&&e.publicLabel===label&&e.canonicalIdentity===false));
    assert.ok(!projects.some(e=>e.slug===slug));
  }
});


test('AI Field Notes remains a held, noncanonical card while Studio deployment is blocked', () => {
  const {worlds} = read('worlds');
  const {projects,featuredWorlds,featuredWorldOverlays} = read('portfolio');
  const matches = ecosystemEntries(worlds, projects).filter((item) => item.name === 'AI Field Notes');
  assert.equal(matches.length, 1);
  const entry = matches[0];
  assert.equal(entry.st, 'building');
  assert.equal(entry.label, 'Code verified · deployment blocked');
  assert.equal(entry.link, undefined);
  assert.equal(entry.repo, undefined);
  assert.deepEqual(ecosystemDestination(entry), {url:'/portfolio.html#map-title', text:'View portfolio listing'});
  const overlay = featuredWorldOverlays.find((item) => item.slug === 'ai-field-notes');
  assert.ok(overlay);
  assert.equal(overlay.canonicalIdentity, false);
  assert.equal(overlay.publicLabel, entry.label);
  assert.ok(featuredWorlds.includes('ai-field-notes'));
  assert.equal(projects.some((item) => item.slug === 'ai-field-notes'), false);
  const html = readFileSync(new URL('../site/portfolio.html',import.meta.url),'utf8');
  const card = html.match(/data-slug="ai-field-notes"[^]*?<\/article>/)?.[0];
  assert.ok(card);
  assert.doesNotMatch(card, /href=/);
  assert.match(card, /Code verified · deployment blocked/);
  assert.match(card, /No production deployment or checkout availability is verified/);
});
