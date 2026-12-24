// Real local SQLite D1 statement fixture; email and webhook transports are local fakes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker,{notifyPayload} from '../workers/lead-receiver.mjs';
const schema=readFileSync(new URL('../workers/lead-schema.sql',import.meta.url),'utf8');
const old=new Date(Date.now()-600_000).toISOString();
function fixture(t){
  const sql=new DatabaseSync(':memory:');sql.exec(schema);t.after(()=>sql.close());
  const DB={prepare(query){const bind=(...args)=>({
    async run(){const r=sql.prepare(query).run(...args);return {success:true,meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}};},
    async first(){return sql.prepare(query).get(...args)??null;},
    async all(){return {results:sql.prepare(query).all(...args)};}
  });return {bind,...bind()};}};
  const env={DB,LEAD_RATE_LIMITER:{limit:async()=>({success:true})},LEAD_NOTIFY_ENABLED:'true',EmailMessage:EM};
  return {sql,env,rows:()=>sql.prepare('SELECT * FROM leads').all()};
}
class EM{constructor(f,t,r){this.f=f;this.t=t;this.r=r;}}
const mkReq=()=>new Request('https://www.jussco.company/api/leads',{method:'POST',
  headers:{origin:'https://www.jussco.company','CF-Connecting-IP':'203.0.113.8','Content-Type':'application/json'},
  body:JSON.stringify({name:'Test Lead',contact:'test@example.invalid',intent:'quick-audit-49',message:'private fixture message',source:'jussco-contact',adultAttestation:true,privacyAcknowledged:true,idempotencyKey:'123e4567-e89b-42d3-a456-426614174000'})});
const webhook=(env,send)=>({...env,LEAD_NOTIFY_WEBHOOK:'https://notify.example/hook',LEAD_NOTIFY_TOKEN:'fixture-only',fetch:send});
test('notify payload contains only permitted fields',()=>{
  const p=notifyPayload(7,'quick-audit-49','2026-12-23T00:00:00Z',3);
  assert.deepEqual(Object.keys(p).sort(),['createdAt','event','intent','leadId','pendingCount']);
});
test('email wins over configured webhook, uses stable Message-ID and no lead PII',async t=>{
  const f=fixture(t),sent=[];let calls=0;
  const env={...webhook(f.env,async()=>{calls++;return new Response('ok')}),LEAD_NOTIFY_EMAIL:{send:async m=>sent.push(m)}};
  assert.equal((await worker.fetch(mkReq(),env)).status,202);assert.equal(sent.length,1);assert.equal(calls,0);
  assert.ok(sent[0].r.includes('Lead id: 1'));assert.ok(sent[0].r.includes('Pending review count: 1'));
  assert.ok(sent[0].r.includes('Message-ID: <jussco-lead-notify-v1-1@jussco.company>'));
  for(const secret of ['test@example.invalid','Test Lead','private fixture message']) assert.ok(!sent[0].r.includes(secret));
  assert.ok(f.rows()[0].notified_at);assert.equal(f.rows()[0].notify_state,'sent');
});
test('email transport ambiguity holds uncertain without webhook fallback or scheduled retry',async t=>{
  const f=fixture(t);let emails=0,calls=0;
  const env={...webhook(f.env,async()=>{calls++;return new Response('ok')}),LEAD_NOTIFY_EMAIL:{send:async()=>{emails++;throw Error('ambiguous');}}};
  assert.equal((await worker.fetch(mkReq(),env)).status,202);f.sql.prepare('UPDATE leads SET created_at=?').run(old);
  await worker.scheduled({},env,{});assert.equal(emails,1);assert.equal(calls,0);
  assert.equal(f.rows()[0].notify_attempts,1);assert.equal(f.rows()[0].notify_state,'uncertain');
  assert.equal(f.rows()[0].notified_at,null);
});
test('disabled or absent flag does not claim or send',async t=>{
  for(const flag of ['false',undefined]){
    const f=fixture(t);let emails=0,calls=0;
    const env={...webhook(f.env,async()=>{calls++;return new Response('ok')}),LEAD_NOTIFY_ENABLED:flag,LEAD_NOTIFY_EMAIL:{send:async()=>{emails++;}}};
    assert.equal((await worker.fetch(mkReq(),env)).status,202);f.sql.prepare('UPDATE leads SET created_at=?').run(old);await worker.scheduled({},env,{});
    assert.equal(emails,0);assert.equal(calls,0);assert.equal(f.rows()[0].notify_attempts,0);assert.equal(f.rows()[0].notify_state,'pending');
  }
});
test('overlapping email scheduled sweeps claim exactly one notification',async t=>{
  const f=fixture(t);await worker.fetch(mkReq(),{...f.env,LEAD_NOTIFY_ENABLED:'false'});f.sql.prepare('UPDATE leads SET created_at=?').run(old);
  let resolve,started,n=0;const wait=new Promise(r=>resolve=r),ready=new Promise(r=>started=r);
  const env={...f.env,LEAD_NOTIFY_EMAIL:{send:async()=>{n++;started();await wait;}}};
  const one=worker.scheduled({},env,{});await ready;await worker.scheduled({},env,{});assert.equal(n,1);resolve();await one;
  assert.equal(f.rows()[0].notify_state,'sent');assert.equal(f.rows()[0].notify_attempts,1);
});
test('late email completion after lease expiry cannot acknowledge uncertain send',async t=>{
  const f=fixture(t);let resolve,started,n=0;const wait=new Promise(r=>resolve=r),ready=new Promise(r=>started=r);
  const env={...f.env,LEAD_NOTIFY_EMAIL:{send:async()=>{n++;started();await wait;}}};
  const one=worker.fetch(mkReq(),env);await ready;f.sql.prepare('UPDATE leads SET notify_lease_expires_at=?').run(old);
  await worker.scheduled({},env,{});resolve();assert.equal((await one).status,202);assert.equal(n,1);
  assert.equal(f.rows()[0].notify_state,'uncertain');assert.equal(f.rows()[0].notified_at,null);
});
test('email timeout holds uncertainty; late resolution does not retry or acknowledge',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const f=fixture(t);let resolve,started,calls=0,emails=0;const wait=new Promise(r=>resolve=r),ready=new Promise(r=>started=r);
  const env={...webhook(f.env,async()=>{calls++;return new Response('ok')}),LEAD_NOTIFY_EMAIL:{send:async()=>{emails++;started();await wait;}}};
  const one=worker.fetch(mkReq(),env);await ready;t.mock.timers.tick(10_000);
  assert.equal((await one).status,202);assert.equal(f.rows()[0].notify_state,'uncertain');resolve();await Promise.resolve();
  f.sql.prepare('UPDATE leads SET created_at=?').run(old);await worker.scheduled({},env,{});
  assert.equal(emails,1);assert.equal(calls,0);assert.equal(f.rows()[0].notified_at,null);
});
test('malformed email recipient config cannot claim, send or fall through',async t=>{
  const f=fixture(t);let calls=0,emails=0;
  const env={...webhook(f.env,async()=>{calls++;return new Response('ok')}),LEAD_NOTIFY_TO:'test@example.invalid\r\nBcc: other@example.invalid',LEAD_NOTIFY_EMAIL:{send:async()=>{emails++;}}};
  assert.equal((await worker.fetch(mkReq(),env)).status,202);
  assert.equal(calls,0);assert.equal(emails,0);assert.equal(f.rows()[0].notify_attempts,0);assert.equal(f.rows()[0].notify_state,'pending');
});
