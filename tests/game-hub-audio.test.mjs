import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html=readFileSync(new URL('../site/games/index.html',import.meta.url),'utf8');
const start=html.indexOf("  const vol=document.getElementById('ambient-volume')");
const end=html.indexOf('\n})();',start);
assert.ok(start>=0&&end>start,'Game Hub audio section must exist');
const code=html.slice(start,end);
function setup(){
 const contexts=[]; const events=()=>({handlers:{},addEventListener(k,f){this.handlers[k]=f;},fire(k){return this.handlers[k]?.();}});
 const sound=Object.assign(events(),{firstChild:{textContent:'Off'},setAttribute(){}}),vol=Object.assign(events(),{value:40}),page=events(),document=Object.assign(events(),{hidden:false,getElementById:id=>id==='ambient-toggle'?sound:vol});
 class AudioContext{constructor(){contexts.push(this);this.sampleRate=1;this.destination={};this.closed=false;this.started=false;this.resolve=null;} createBuffer(){return {getChannelData:()=>new Float32Array(2)}} createBufferSource(){return {connect(){},start:()=>{this.started=true},stop:()=>{this.started=false}}} createBiquadFilter(){return {frequency:{},connect(){}}} createGain(){return {gain:{},connect(){}}} resume(){return new Promise(r=>this.resolve=r)} close(){this.closed=true;return Promise.resolve()}}
 runInNewContext(code,{document,window:{AudioContext,addEventListener:page.addEventListener.bind(page)},addEventListener:page.addEventListener.bind(page)});
 return {contexts,sound,document,page,click:()=>sound.fire('click')};
}
test('second click cancels pending start without creating another context',async()=>{const s=setup(),first=s.click(),second=s.click();assert.equal(s.contexts.length,1);s.contexts[0].resolve();await Promise.all([first,second]);assert.equal(s.contexts[0].closed,true);assert.equal(s.contexts[0].started,false);assert.equal(s.sound.firstChild.textContent,'Off');});
test('hiding document during resume never starts audio',async()=>{const s=setup(),first=s.click();s.document.hidden=true;await s.document.fire('visibilitychange');s.contexts[0].resolve();await first;assert.equal(s.contexts[0].closed,true);assert.equal(s.contexts[0].started,false);assert.equal(s.sound.firstChild.textContent,'Off');});
test('pagehide stops active audio',async()=>{const s=setup(),first=s.click();s.contexts[0].resolve();await first;assert.equal(s.contexts[0].started,true);await s.page.fire('pagehide');assert.equal(s.contexts[0].closed,true);assert.equal(s.contexts[0].started,false);});
