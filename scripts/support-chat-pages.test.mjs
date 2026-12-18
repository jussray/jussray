import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const root=new URL('../site/',import.meta.url).pathname;
const pages=["contact.html","founder.html","creative-history.html","sites.html","index.html","work.html","products.html","services.html","ideas.html","opportunity-engine.html","portfolio.html","universe.html"];
test('public Juss & Co pages load support chat without mutating shared Games assets',()=>{
  for(const page of pages){
    const html=readFileSync(join(root,page),'utf8');
    assert.ok(html.includes('/assets/support-chat.mjs'),page+' must load the public support chat');
  }
  const atmosphere=readFileSync(join(root,'assets/atmosphere.mjs'),'utf8');
  assert.equal(atmosphere.includes('support-chat.mjs'),false,'canonical shared atmosphere remains unchanged');
});
