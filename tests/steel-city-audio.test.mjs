import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../site/games/steel-city/index.html',import.meta.url),'utf8');
const start=html.indexOf('let soundRequest=0;'),end=html.indexOf('function begin(sound)',start);
assert.ok(start>=0&&end>start,'audio state code missing');
const source=html.slice(start,end);
function fixture(startMusic,audioCtx){const state={sound:false};const button={textContent:'',classList:{toggle(){}}};const toggle=new Function('state','el','startMusic','audioCtx',source+'\nreturn soundToggle;')(state,()=>button,startMusic,audioCtx);return {state,button,toggle};}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
test('unavailable audio never breaks gameplay controls',()=>{const f=fixture(()=>{throw Error('unavailable')});f.toggle(true);assert.equal(f.state.sound,false);assert.match(f.button.textContent,/OFF/);});
test('mute suspends context and updates label',()=>{let calls=0;const f=fixture(()=>Promise.resolve(),{suspend:()=>{calls++;return Promise.resolve();}});f.toggle(true);f.toggle(false);assert.equal(calls,1);assert.equal(f.state.sound,false);assert.match(f.button.textContent,/OFF/);});
test('rejected resume restores muted state',async()=>{const f=fixture(()=>Promise.reject(Error('blocked')));f.toggle(true);await settle();assert.equal(f.state.sound,false);});
test('stale rejection cannot override newer sound request',async()=>{let reject,count=0;const f=fixture(()=>++count===1?new Promise((_,r)=>reject=r):Promise.resolve(),{suspend:()=>Promise.resolve()});f.toggle(true);f.toggle(false);f.toggle(true);reject(Error('stale'));await settle();assert.equal(f.state.sound,true);});
test('actual startup returns the audio resume promise',()=>{const line=html.split('\n').find(l=>l.startsWith('function startMusic(){'));assert.match(line,/return audioCtx\.resume\(\)/);assert.doesNotThrow(()=>new Function(line));});
