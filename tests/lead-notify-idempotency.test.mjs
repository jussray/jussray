// Real local SQLite fixture for D1 statement semantics; no Cloudflare, customer lead or outbound request.
import test from 'node:test'; import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import worker from '../workers/lead-receiver.mjs';
import { readFileSync } from 'node:fs';
const KEY='123e4567-e89b-42d3-a456-426614174000';
const good={name:'Ada Lovelace',contact:'ada@example.com',intent:'health-check-25',message:'site down',
  adultAttestation:true,privacyAcknowledged:true,idempotencyKey:KEY};
const headers={'Content-Type':'application/json',Origin:'https://www.jussco.company','CF-Connecting-IP':'203.0.113.9'};
const request=(body=good)=>new Request('https://www.jussco.company/api/leads',{method:'POST',headers,body:JSON.stringify(body)});
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const old=new Date(Date.now()-600_000).toISOString();
function fixture(t,{schema=read('workers/lead-schema.sql')}={}){
  const sql=new DatabaseSync(':memory:');sql.exec(schema);t.after(()=>sql.close());
  const DB={prepare(query){const bind=(...args)=>({
    async run(){const r=sql.prepare(query).run(...args);return {success:true,meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}};},
    async first(){return sql.prepare(query).get(...args)??null;},
    async all(){return {results:sql.prepare(query).all(...args)};}
  });return {bind,...bind()};}};
  return {sql,DB,rows:()=>sql.prepare('SELECT * FROM leads').all(),
    env:{DB,LEAD_RATE_LIMITER:{limit:async()=>({success:true})}}};
}
function configured(env,send){return {...env,LEAD_NOTIFY_ENABLED:'true',LEAD_NOTIFY_WEBHOOK:'https://notify.example/hook',LEAD_NOTIFY_TOKEN:'fixture-only',fetch:send};}
test('same key replay vs conflicting normalized payload, one durable row, no PII response',async t=>{
  const f=fixture(t);let sends=0;
  const env=configured(f.env,async()=>{sends++;return new Response('ok')});
  const [a,b]=await Promise.all([worker.fetch(request(),env),worker.fetch(request(),env)]);
  assert.equal(a.status,202);assert.equal(b.status,202);
  const bodies=await Promise.all([a.json(),b.json()]);assert.equal(bodies.filter(x=>x.duplicate).length,1);
  const conflict=await worker.fetch(request({...good,message:'changed'}),env);
  assert.equal(conflict.status,409);assert.deepEqual(await conflict.json(),{error:'conflicting_replay'});
  assert.equal(f.rows().length,1);assert.equal(sends,1);assert.equal(f.rows()[0].notify_state,'sent');
});
test('two overlapping scheduled sweeps claim only one internal notification; no PII',async t=>{
  const f=fixture(t);assert.equal((await worker.fetch(request(),f.env)).status,202);
  f.sql.prepare('UPDATE leads SET created_at=?').run(old);
  let n=0,payload,key,release,started;
  const blocked=new Promise(resolve=>release=resolve), ready=new Promise(resolve=>started=resolve);
  const env=configured(f.env,async(_u,init)=>{n++;payload=JSON.parse(init.body);key=init.headers['Idempotency-Key'];started();await blocked;return new Response('ok');});
  const first=worker.scheduled({},env,{});await ready;
  const second=worker.scheduled({},env,{});await second;assert.equal(n,1);release();await first;
  assert.equal(f.rows()[0].notify_attempts,1);assert.equal(f.rows()[0].notify_state,'sent');
  assert.equal(key,'jussco-lead-notify-v1-1');assert.equal(payload.intent,'health-check-25');
  for(const term of [good.name,good.contact,good.message]) assert.ok(!JSON.stringify(payload).includes(term));
});
test('non-2xx and network ambiguity never resend blindly; lead remains accepted',async t=>{
  for(const send of [async()=>new Response('down',{status:500}),async()=>{throw Error('network');}]){
    const f=fixture(t);let sends=0;const env=configured(f.env,async(...a)=>{sends++;return send(...a)});
    assert.equal((await worker.fetch(request(),env)).status,202);
    f.sql.prepare('UPDATE leads SET created_at=?').run(old);
    await worker.scheduled({},env,{});
    assert.equal(sends,1);assert.equal(f.rows()[0].notify_attempts,1);
    assert.equal(f.rows()[0].notify_state,'uncertain');assert.equal(f.rows()[0].notified_at,null);
  }
});
test('expired sending lease is held, never retried, even after credential return',async t=>{
  const f=fixture(t);await worker.fetch(request(),f.env);
  f.sql.prepare("UPDATE leads SET created_at=?,notify_state='sending',notify_lease_token='prior',notify_lease_expires_at=?").run(old,old);
  let n=0;await worker.scheduled({},configured(f.env,async()=>{n++;return new Response('ok')}),{});
  assert.equal(n,0);assert.equal(f.rows()[0].notify_state,'uncertain');
});
test('missing token or unsafe destination does not claim or send',async t=>{
  for(const patch of [{LEAD_NOTIFY_TOKEN:''},{LEAD_NOTIFY_WEBHOOK:'http://notify.example/hook'}]){
    const f=fixture(t);let n=0;
    assert.equal((await worker.fetch(request(),{...configured(f.env,async()=>{n++;return new Response('ok')}),...patch})).status,202);
    assert.equal(n,0);assert.equal(f.rows()[0].notify_state,'pending');assert.equal(f.rows()[0].notify_attempts,0);
  }
});
test('late success cannot overwrite expired claim',async t=>{
  const f=fixture(t);let resolve,started;const wait=new Promise(r=>resolve=r), ready=new Promise(r=>started=r);
  const env=configured(f.env,async()=>{started();await wait;return new Response('ok')});
  const posting=worker.fetch(request(),env);await ready;
  f.sql.prepare('UPDATE leads SET notify_lease_expires_at=?').run(old);
  await worker.scheduled({},env,{});resolve();assert.equal((await posting).status,202);
  assert.equal(f.rows()[0].notify_state,'uncertain');assert.equal(f.rows()[0].notified_at,null);
});
test('additive migration preserves legacy data, holds historical unsent rows, accepts future leads',async t=>{
  const f=fixture(t,{schema:`CREATE TABLE leads(id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL,
    name TEXT NOT NULL,contact TEXT NOT NULL,intent TEXT NOT NULL,message TEXT NOT NULL,source TEXT NOT NULL,
    status TEXT NOT NULL,outreach_mode TEXT NOT NULL,outreach_draft TEXT NOT NULL);`});
  const insert=f.sql.prepare("INSERT INTO leads(created_at,name,contact,intent,message,source,status,outreach_mode,outreach_draft) VALUES(?,?,?,?,?,?,'pending_review','draft_only',?)");
  insert.run(old,'Historical','old@example.test','other','original','fixture','draft');
  f.sql.exec(read('workers/lead-migration-20261223.sql'));
  f.sql.exec(read('workers/lead-migration-20261224.sql'));
  assert.equal(f.rows()[0].message,'original');assert.equal(f.rows()[0].notify_state,'uncertain');
  await worker.fetch(request(),f.env);assert.equal(f.rows().length,2);assert.equal(f.rows()[1].notify_state,'pending');
});
test('static guard: client disables during POST and sends idempotency key', () => {
  const src = readFileSync(new URL('../site/assets/lead-capture.mjs', import.meta.url), 'utf8');
  assert.match(src, /fields\.disabled\s*=\s*true/);
  assert.match(src, /idempotencyKey/);
  assert.ok(src.indexOf('fields.disabled=true') < src.indexOf("fetch('/api/leads'"),
    'disable must precede the POST');
});

test('only approved manual offers and preserved deposit/refund copy', () => {
  const svc = readFileSync(new URL('../site/services.html', import.meta.url), 'utf8');
  const contact = readFileSync(new URL('../site/contact.html', import.meta.url), 'utf8');
  assert.doesNotMatch(svc, /Introductory option|\$25\b/);
  assert.doesNotMatch(svc, /Proposed service only/);
  assert.match(svc, /50% deposit/); assert.match(svc, /refundable in full until work starts/);
  assert.doesNotMatch(contact, /value="health-check-25"/);
});

test('post-send acknowledgement write failure holds uncertain and does not resend',async t=>{
 const f=fixture(t);let n=0;const DB={prepare(q){if(q.includes("notify_state='sent'"))return {bind(){return {async run(){throw Error('fixture write failed');}}}};return f.DB.prepare(q);}};
 const env=configured({...f.env,DB},async()=>{n++;return new Response('ok')});
 assert.equal((await worker.fetch(request(),env)).status,202);assert.equal(f.rows()[0].notify_state,'uncertain');
 f.sql.prepare('UPDATE leads SET created_at=?').run(old);await worker.scheduled({},env,{});assert.equal(n,1);
});

test('explicitly disabled notification never claims or sends, including scheduled sweep',async t=>{
  const f=fixture(t);let sends=0;
  const env={...configured(f.env,async()=>{sends++;return new Response('ok')}),LEAD_NOTIFY_ENABLED:'false'};
  assert.equal((await worker.fetch(request(),env)).status,202);
  f.sql.prepare('UPDATE leads SET created_at=?').run(old);
  await worker.scheduled({},env,{});
  assert.equal(sends,0);assert.equal(f.rows()[0].notify_state,'pending');assert.equal(f.rows()[0].notify_attempts,0);
});
