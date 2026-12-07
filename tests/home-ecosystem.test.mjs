import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ecosystemEntries} from '../site/assets/home-ecosystem.mjs';
const read = name => JSON.parse(readFileSync(new URL('../site/data/'+name+'.json', import.meta.url),'utf8'));

test('all approved public projects appear once, with JussPay then the strongest public states', () => {
  const {worlds}=read('worlds');
  const {projects,featuredWorldOverlays}=read('portfolio');
  const out=ecosystemEntries(worlds,projects,featuredWorldOverlays);
  assert.equal(out.length,projects.length+featuredWorldOverlays.length);
  assert.equal(new Set(out.map(x=>x.name)).size,out.length);
  assert.deepEqual(out.slice(0,5).map(x=>x.name),
    ['JussPay','Sync Party','Truth Weaver Counsel','Truth Compass','Exact Match Engine']);
  for(const name of ['Truth Compass','Exact Match Engine','Living Truth','Proof Core']) {
    const entry = out.find(x=>x.name===name);
    assert.equal(entry?.link?.url, '/portfolio.html#project-'+projects.find(x=>x.name===name).slug, name);
    assert.equal(entry.label,projects.find(x=>x.name===name).publicLabel, name);
  }
  assert.equal(out.find(x=>x.name==="Se'kret Bip").link.url, 'https://sekretbip.net');
});

test('catalog-only tiles never expose repository or provider URLs', () => {
  const p=[{slug:'example',name:'Example',publicLabel:'Private build',repo:'owner/secret',link:'https://internal.invalid'},
    {slug:'example',name:'Duplicate candidate',publicLabel:'Pending'},
    {slug:'../hidden',name:'No',publicLabel:'Hidden'}];
  assert.deepEqual(ecosystemEntries([],p),[{name:'Example',label:'Private build',st:'portfolio',portfolioSlug:'example',link:{url:'/portfolio.html#project-example',text:'View portfolio listing'}}]);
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
  assert.equal(found[0].label,'Design preview · payments unverified');
  assert.equal(ecosystemDestination(found[0]).url,'https://jusspay.jussco.company/');
  assert.equal(ecosystemDestination({...found[0],link:{url:'https://checkout.jussco.company/'}}).url,'/portfolio.html#map-title');
  assert.ok(featuredWorldOverlays.some(item=>item.slug==='jusspay'&&item.canonicalIdentity===false));
});

test('an unverified link or a live-looking preview cannot jump the published projects', () => {
 const worlds=[
  {name:'Sync Party',st:'live',label:'Live',link:{url:'https://wrong.example/'}},
  {name:'Other Preview',st:'live',label:'Live preview',link:{url:'https://other.example/'}},
  {name:'JussPay',st:'progress',label:'Design preview · payments unverified'},
 ];
 const projects=[{slug:'published',name:'Published project',publicLabel:'Published build'}];
 assert.deepEqual(ecosystemEntries(worlds,projects).map(x=>x.name),
   ['JussPay','Published project','Sync Party','Other Preview']);
});


test('all approved catalog identities have unique stable directory anchors', async () => {
  const { ecosystemDestination } = await import('../site/assets/home-ecosystem.mjs');
  const {worlds}=read('worlds'), {projects,featuredWorldOverlays}=read('portfolio');
  const entries=ecosystemEntries(worlds,projects,featuredWorldOverlays);
  const html=readFileSync(new URL('../site/portfolio.html',import.meta.url),'utf8');
  const slugs=[...projects,...featuredWorldOverlays].map(item=>item.slug).sort();
  assert.deepEqual(entries.map(world=>world.portfolioSlug).sort(),slugs);
  const ids=[...html.matchAll(/id="project-([a-z0-9-]+)"/g)].map(([_,slug])=>slug).sort();
  assert.deepEqual(ids,slugs);
  const chief=entries.find(world=>world.name==='Chief AI');
  assert.equal(ecosystemDestination(chief).url,'/portfolio.html#project-chief-ai-machine');
  const solwealth=entries.find(world=>world.name==='Solwealth');
  assert.equal(ecosystemDestination(solwealth).url,'/portfolio.html#project-solwealth');
  const [unmapped]=ecosystemEntries([{name:'Unknown',portfolioSlug:'spoofed-id'}]);
  assert.equal(ecosystemDestination(unmapped).url,'/portfolio.html#map-title');
});
