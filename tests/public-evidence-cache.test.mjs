import test from 'node:test';
import assert from 'node:assert/strict';
import {servePublicEvidence} from '../workers/public-evidence.mjs';
const url='https://www.jussco.company/api/public-evidence';
function adapter(){
 const values=new Map(); const writes=[]; let calls=0;
 return {cache:{async match(key){return values.get(key.url)?.clone()},async put(key,value){values.set(key.url,value.clone())}},ctx:{waitUntil(p){writes.push(p)}}, async flush(){await Promise.all(writes)},fetcher:async()=>{calls++;return Response.json([{sha:'a'.repeat(40),commit:{committer:{date:'2026-12-29T00:00:00Z'}}}])},calls:()=>calls}
}
test('HEAD never poisons cached GET representation',async()=>{
 const a=adapter();
 const h=await servePublicEvidence(new Request(url,{method:'HEAD'}),a);assert.equal(h.status,200);assert.equal(await h.text(),'');await a.flush();const prior=a.calls();
 const g=await servePublicEvidence(new Request(url),a);assert.equal(g.status,200);assert.equal((await g.json()).sources.length,9);assert.equal(a.calls(),prior);await a.flush();
 const h2=await servePublicEvidence(new Request(url,{method:'HEAD'}),a);assert.equal(await h2.text(),'');
});
test('cached GET remains bodyful and HEAD never returns cached body',async()=>{
 const a=adapter();const g=await servePublicEvidence(new Request(url),a);assert.equal((await g.json()).sources.length,9);await a.flush();const prior=a.calls();const h=await servePublicEvidence(new Request(url,{method:'HEAD'}),a);assert.equal(await h.text(),'');assert.equal(a.calls(),prior);const again=await servePublicEvidence(new Request(url),a);assert.equal((await again.json()).sources.length,9)
});
