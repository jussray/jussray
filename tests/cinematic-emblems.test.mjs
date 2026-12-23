import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ecosystemEntries,ecosystemDestination} from '../site/assets/home-ecosystem.mjs';
import {emblemSvg} from '../site/assets/emblems.mjs';
import {CINEMATIC_EMBLEMS,cinematicEmblemUrl} from '../site/assets/cinematic-emblems.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../site/data/'+name+'.json',import.meta.url),'utf8'));
test('every exact carousel edition has unique bounded local 3D art and original vector fallback',()=>{
 const {worlds}=read('worlds'),{projects}=read('portfolio');const entries=ecosystemEntries(worlds,projects,true,true);
 const hashes=new Set(), urls=new Set();let bytes=0;
 assert.equal(entries.length,32);
 assert.deepEqual(Object.keys(CINEMATIC_EMBLEMS).sort(),entries.map(e=>e.name).sort());
 for(const e of entries){
  const url=cinematicEmblemUrl(e.name);assert.match(url,/^\/assets\/cinematic-emblems\/[a-z0-9-]+\.webp$/);assert.ok(emblemSvg(e.name));
  const data=readFileSync(new URL('../site'+url,import.meta.url));assert.equal(data.subarray(0,4).toString(),'RIFF');assert.equal(data.subarray(8,12).toString(),'WEBP');assert.ok(data.length<24_000);
  bytes+=data.length;const digest=createHash('sha256').update(data).digest('hex');assert.ok(!hashes.has(digest));hashes.add(digest);assert.ok(!urls.has(url));urls.add(url);
 }
 assert.ok(bytes<600_000);assert.equal(cinematicEmblemUrl('__proto__'),null);assert.equal(cinematicEmblemUrl('unknown'),null);
 for(const [base,edition] of [['Chief AI','Chief AI (FCR edition)'],['PromptOS','PromptOS (FCR edition)'],['SolContinuity','SOL (FCR edition)']]){
  assert.notEqual(cinematicEmblemUrl(base),cinematicEmblemUrl(edition));assert.notEqual(ecosystemDestination(entries.find(e=>e.name===base)).url,ecosystemDestination(entries.find(e=>e.name===edition)).url);
 }
});
test('actual carousel module uses lazy local art and preserves real SVG and card links on failure',()=>{
 const source=readFileSync(new URL('../site/assets/home-world.mjs',import.meta.url),'utf8'),css=readFileSync(new URL('../site/assets/home-world.css',import.meta.url),'utf8');
 assert.match(source,/cinematicEmblemUrl\(w\.name\)/);assert.match(source,/rendered\.loading = 'lazy'/);assert.match(source,/addEventListener\('error', \(\) => \{ badge\.classList\.remove\('has-cinematic-emblem'\); rendered\.hidden = true/);
 assert.match(css,/has-cinematic-emblem svg\{visibility:hidden\}/);assert.match(css,/@media \(prefers-reduced-motion:reduce\)[\s\S]*?\.eco-emblem-cinema\{transform:none!important;transition:none!important;animation:none!important/);
});
