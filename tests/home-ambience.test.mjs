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

test('saved sound choices expire, are minimal and are revocable before playback', async () => {
  const globals = ['document','window','localStorage','MutationObserver','addEventListener','setInterval'];
  const descriptors = Object.fromEntries(globals.map(k => [k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  const put = (k,value) => Object.defineProperty(globalThis,k,{value,writable:true,configurable:true});
  let saved;
  put('document',{documentElement:{dataset:{tod:'day'}},body:{dataset:{}},addEventListener(){}});
  put('window',{});
  put('localStorage',{getItem:()=>saved??null,setItem:(_,value)=>{saved=value;},removeItem:()=>{saved=undefined;}});
  put('MutationObserver',class{observe(){}});
  put('addEventListener',()=>{});
  put('setInterval',()=>0);
  try {
    saved = JSON.stringify({on:true,vol:0.8});
    const legacy = await import('../site/assets/ambience.mjs?legacy');
    assert.equal(legacy.storedVolume(),0.4);
    assert.equal(saved,undefined);

    const now = Date.now();
    saved = JSON.stringify({on:true,vol:0.9,expiresAt:now-1});
    const expired = await import('../site/assets/ambience.mjs?expired');
    assert.equal(expired.storedVolume(),0.4);
    assert.equal(saved,undefined);

    saved = JSON.stringify({on:true,vol:0.7,expiresAt:now+10_000,unrelated:'discard'});
    const current = await import('../site/assets/ambience.mjs?current');
    assert.equal(current.storedVolume(),0.7);
    assert.equal(current.isOn(),false);
    current.setVolume(0.6);
    const fresh = JSON.parse(saved);
    assert.deepEqual(Object.keys(fresh).sort(),['expiresAt','on','vol']);
    assert.equal(fresh.vol,0.6);
    assert.ok(fresh.expiresAt > now && fresh.expiresAt <= Date.now()+7*24*60*60*1000);
    assert.equal(await current.setAmbience(false),true);
    assert.equal(saved,undefined);
    assert.equal(current.storedVolume(),0.6);
  } finally {
    for(const [k,d] of Object.entries(descriptors)) if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];
  }
});
