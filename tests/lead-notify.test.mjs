import worker,{notifyPayload} from '../workers/lead-receiver.mjs';
import assert from 'node:assert';
// payload PII-free
const p=notifyPayload(7,'quick-audit-49','2026-12-23T00:00:00Z',3);
assert.deepEqual(Object.keys(p).sort(),['createdAt','event','intent','leadId','pendingCount']);
// mock D1
function mockDB(){ const rows=[]; return {rows,prepare(sql){return{bind(...a){this.a=a;return this;},
  async run(){ if(sql.startsWith('INSERT')){rows.push({id:rows.length+1,notified_at:null,notify_attempts:0});return{success:true,meta:{changes:1,last_row_id:rows.length}};}
    const r=rows.find(x=>x.id===this.a[this.a.length-1]); if(sql.includes('notified_at=?'))r.notified_at=this.a[0]; if(sql.includes('notify_attempts'))r.notify_attempts++; return{success:true,meta:{changes:1}};},
  async first(){ if(sql.includes('COUNT'))return{n:rows.length}; return null;},
  async all(){return{results:[]};}};}};}
class EM{constructor(f,t,r){this.f=f;this.t=t;this.r=r;}}
const sent=[]; const db=mockDB();
const env={DB:db,LEAD_RATE_LIMITER:{limit:async()=>({success:true})},LEAD_NOTIFY_ENABLED:'true',
  LEAD_NOTIFY_EMAIL:{send:async m=>sent.push(m)},EmailMessage:EM};
const mkReq=()=>new Request('https://www.jussco.company/api/leads',{method:'POST',
  headers:{origin:'https://www.jussco.company','CF-Connecting-IP':'1.2.3.4','Content-Type':'application/json'},
  body:JSON.stringify({name:'Test Lead',contact:'test@example.com',intent:'quick-audit-49',message:'hi',source:'jussco-contact',adultAttestation:true,privacyAcknowledged:true,idempotencyKey:'123e4567-e89b-42d3-a456-426614174000'})});
const res=await worker.fetch(mkReq(),env,null);
assert.equal(res.status,202); assert.equal(sent.length,1);
assert.ok(sent[0].r.includes('Lead id: 1')); assert.ok(!sent[0].r.includes('test@example.com')); assert.ok(!sent[0].r.includes('Test Lead'));
assert.ok(db.rows[0].notified_at,'notified_at set');
// flag OFF: no email
sent.length=0; const env2={...env,DB:mockDB(),LEAD_NOTIFY_ENABLED:'false'};
const res2=await worker.fetch(mkReq(),env2,null); assert.equal(res2.status,202); assert.equal(sent.length,0);
// email throws: still 202, attempts++
const db3=mockDB(); const env3={...env,DB:db3,LEAD_NOTIFY_EMAIL:{send:async()=>{throw new Error('x');}}};
const res3=await worker.fetch(mkReq(),env3,null); assert.equal(res3.status,202); assert.equal(db3.rows[0].notify_attempts,1);
console.log('ALL TESTS PASS');
