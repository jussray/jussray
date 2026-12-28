import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createProofAssetHandler } from './site-proof-server.mjs';

test('local proof server resolves directory index and rejects missing directory index without crashing',async t=>{
 const root=mkdtempSync(join(tmpdir(),'site-proof-fixture-'));
 mkdirSync(join(root,'games'));mkdirSync(join(root,'empty'));
 writeFileSync(join(root,'index.html'),'home');writeFileSync(join(root,'portfolio.html'),'portfolio');
 writeFileSync(join(root,'games','index.html'),'games');
 const server=createServer(createProofAssetHandler(root));
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 t.after(()=>new Promise(r=>server.close(r)));
 const origin='http://127.0.0.1:'+server.address().port;
 for(const [path,body] of [['/','home'],['/portfolio','portfolio'],['/games','games'],['/games/','games'],['/games/index.html?x=1','games']]){
   const res=await fetch(origin+path);
   assert.equal(res.status,200);assert.equal(await res.text(),body);
 }
 for(const path of ['/empty/','/missing','/%E0%A4%A','/%2e%2e%2fetc/passwd']){
   assert.equal((await fetch(origin+path)).status,404);
 }
 const head=await fetch(origin+'/games/',{method:'HEAD'});
 assert.equal(head.status,200);assert.equal(await head.text(),'');
 assert.equal((await fetch(origin+'/games/',{method:'POST'})).status,405);
 assert.equal((await fetch(origin+'/games/')).status,200);
});

test('site proof binds candidate SHA and awaits the asynchronous motion cleanup',()=>{
 const workflow=readFileSync(new URL('../.github/workflows/site-proof.yml',import.meta.url),'utf8');
 const script=readFileSync(new URL('./verify-site.mjs',import.meta.url),'utf8');
 assert.match(workflow,/EXPECTED_HEAD_SHA: \$\{\{ github\.event\.pull_request\.head\.sha \|\| github\.sha \}\}/);
 assert.match(workflow,/ref: \$\{\{ env\.EXPECTED_HEAD_SHA \}\}/);
 assert.match(workflow,/site-proof-\$\{\{ env\.EXPECTED_HEAD_SHA \}\}/);
 assert.match(script,/waitForFunction\(\(\) => \[\.\.\.document\.querySelectorAll\('\.fountain-art-motion image'\)\]\.every\(plate => !plate\.hasAttribute\('href'\)\)/);
});
