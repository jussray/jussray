import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../site/games/index.html',import.meta.url),'utf8');
test('Game Hub wires the shared audio owner exactly once',()=>{
 assert.equal((html.match(/src="\/assets\/home-ambience-controls\.mjs"/g)||[]).length,1);
 assert.match(html,/id="ambient-toggle"/);
 assert.match(html,/id="ambient-volume"/);
 const controls=readFileSync(new URL('../site/games/assets/home-ambience-controls.mjs',import.meta.url),'utf8');
 assert.match(controls,/await toggleAmbience\(\)/);
});
let sequence=0;
async function setup(t){
 const contexts=[],globals=['document','window','localStorage','MutationObserver','addEventListener','removeEventListener','setInterval','setTimeout','clearTimeout'];
 const previous=Object.fromEntries(globals.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 t.after(()=>{for(const [k,d] of Object.entries(previous))if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];});
 const events=()=>({handlers:new Map(),addEventListener(k,f){this.handlers.set(k,f)},removeEventListener(k,f){if(this.handlers.get(k)===f)this.handlers.delete(k)},fire(k){return this.handlers.get(k)?.({})}});
 const page=events(),doc=Object.assign(events(),{hidden:false,documentElement:{dataset:{tod:'day'}},body:{dataset:{}}});
 const param=()=>({value:0,setValueAtTime(){},setTargetAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
 class AudioContext{
  constructor(){contexts.push(this);this.sampleRate=1;this.destination={};this.state='suspended';this.currentTime=0;this.starts=0;this.resolve=null;}
  createBuffer(){return {getChannelData:()=>new Float32Array(4)}}
  node(){return {connect(){},disconnect(){},start:()=>{this.starts++},stop(){},gain:param(),frequency:param(),detune:param(),Q:param(),pan:param()}}
  createBufferSource(){return this.node()} createGain(){return this.node()} createBiquadFilter(){return this.node()} createOscillator(){return this.node()}
  resume(){return new Promise(r=>{this.resolve=()=>{if(this.state!=='closed')this.state='running';r()}})}
  close(){this.state='closed';return Promise.resolve()} suspend(){this.state='suspended';return Promise.resolve()}
 }
 const put=(k,v)=>Object.defineProperty(globalThis,k,{value:v,writable:true,configurable:true});
 put('document',doc);put('window',{AudioContext});put('localStorage',{getItem:()=>null,setItem(){},removeItem(){}});
 put('MutationObserver',class{observe(){}});put('addEventListener',page.addEventListener.bind(page));put('removeEventListener',page.removeEventListener.bind(page));put('setInterval',()=>0);put('setTimeout',()=>0);put('clearTimeout',()=>{});
 const engine=await import('../site/games/assets/ambience.mjs?race='+ ++sequence);
 return {engine,contexts,doc,page};
}
test('second click cancels pending start without creating another context',async t=>{
 const s=await setup(t),first=s.engine.toggleAmbience(),second=s.engine.toggleAmbience();
 assert.equal(s.contexts.length,1);s.contexts[0].resolve();await Promise.all([first,second]);
 assert.equal(s.contexts[0].state,'closed');assert.equal(s.contexts[0].starts,0);assert.equal(s.engine.isOn(),false);
});
test('hiding document during resume never starts audio',async t=>{
 const s=await setup(t),first=s.engine.toggleAmbience();s.doc.hidden=true;s.doc.fire('visibilitychange');s.contexts[0].resolve();await first;
 assert.equal(s.contexts[0].state,'closed');assert.equal(s.contexts[0].starts,0);assert.equal(s.engine.isOn(),false);
});
test('pagehide closes active audio and leaves no active scene',async t=>{
 const s=await setup(t),first=s.engine.toggleAmbience();s.contexts[0].resolve();await first;
 assert.ok(s.contexts[0].starts>0);assert.equal(s.engine.isOn(),true);await s.page.fire('pagehide');
 assert.equal(s.contexts[0].state,'closed');assert.equal(s.engine.isOn(),false);assert.equal(s.engine.ambienceState().context,'none');
});
