import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(p,'utf8');
test('both public origins ship byte-identical audio implementation and wiring', () => {
  for (const file of ['ambience.mjs','home-ambience-controls.mjs']) assert.equal(read('site/assets/'+file),read('site/games/assets/'+file));
  for (const file of ['site/index.html','site/games/index.html']) {
    const html=read(file);
    assert.equal((html.match(/src="\/assets\/home-ambience-controls\.mjs"/g)||[]).length,1);
    assert.doesNotMatch(html,/id="(?:hub|home)-bottom-nav"/);
  }
  assert.doesNotMatch(read('site/games/index.html'),/new AudioContext\(/);
});
test('blocked storage preserves per-visit volume and clamps invalid values', async () => {
  const original = Object.fromEntries(['document','window','localStorage','MutationObserver','addEventListener','setInterval'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  const put=(k,value)=>Object.defineProperty(globalThis,k,{value,writable:true,configurable:true});
  put('document',{documentElement:{dataset:{tod:'day'}},body:{dataset:{}},addEventListener(){}});
  put('window',{});
  put('localStorage',{getItem(){throw Error('storage blocked')},setItem(){throw Error('storage blocked')}});
  put('MutationObserver',class{observe(){}});
  put('addEventListener',()=>{});
  put('setInterval',()=>0);
  try {
    const engine=await import('../site/assets/ambience.mjs');
    assert.equal(engine.storedVolume(),0.4);
    engine.setVolume(0.25); assert.equal(engine.storedVolume(),0.25);
    engine.setVolume(2); assert.equal(engine.storedVolume(),1);
    engine.setVolume(-2); assert.equal(engine.storedVolume(),0);
    engine.setVolume(NaN); assert.equal(engine.storedVolume(),0);
    assert.equal(await engine.setAmbience(true),false,'unsupported audio fails closed');
    assert.equal(engine.isOn(),false);
  } finally {
    for(const [k,descriptor] of Object.entries(original)) if(descriptor)Object.defineProperty(globalThis,k,descriptor);else delete globalThis[k];
  }
});
