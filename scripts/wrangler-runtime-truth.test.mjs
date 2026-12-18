// Runtime-truth gate for the scoped public support Worker and static assets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const ROOT=process.env.ROOT||join(dirname(fileURLToPath(import.meta.url)),'..');
const cfg=JSON.parse(readFileSync(process.env.WRANGLER_JSONC||join(ROOT,'wrangler.jsonc'),'utf8'));
test('only the reviewed public support Worker and bindings are added',()=>{
  const expected=['$schema','name','compatibility_date','preview_urls','previews','assets','routes','main','ai','ratelimits'];
  assert.deepEqual(Object.keys(cfg).sort(),expected.sort());
  assert.equal(cfg.name,'jussray');
  assert.equal(cfg.main,'./workers/support-chat.mjs');
  assert.equal(existsSync(join(ROOT,'workers/support-chat.mjs')),true);
  assert.equal(existsSync(join(ROOT,'src/index.ts')),false);
});
test('static assets remain authoritative except the exact support endpoint',()=>{
  assert.equal(cfg.assets.directory,'./site');
  assert.equal(cfg.assets.binding,'ASSETS');
  assert.deepEqual(cfg.assets.run_worker_first,['/api/support-chat']);
});
test('the existing two public custom domains remain unchanged',()=>{
  assert.deepEqual(cfg.routes.map(r=>r.pattern).sort(),['jussco.company','www.jussco.company']);
  assert.ok(cfg.routes.every(r=>r.custom_domain===true));
});
test('Workers AI and bounded public rate limit are explicitly scoped',()=>{
  assert.deepEqual(cfg.ai,{binding:'AI'});
  assert.deepEqual(cfg.ratelimits,[{name:'SUPPORT_RATE_LIMITER',namespace_id:'91426',simple:{limit:8,period:60}}]);
  for(const k of ['kv_namespaces','analytics_engine_dataset','triggers','d1_databases','services','vars']){
    assert.equal(k in cfg,false,'unexpected runtime binding: '+k);
  }
});
test('support source does not import founder, payment account, or private control-room runtimes',()=>{
  const worker=readFileSync(join(ROOT,'workers/support-chat.mjs'),'utf8');
  assert.doesNotMatch(worker,/founder-control-room|SUPABASE|STRIPE_SECRET|SHOPIFY_ACCESS_TOKEN|GITHUB_TOKEN/);
  assert.match(worker,/PUBLIC_FACTS/);
  assert.match(worker,/PRIVATE_REQUEST/);
});
