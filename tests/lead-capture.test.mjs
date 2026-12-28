import test from 'node:test'; import assert from 'node:assert/strict';
import worker,{validateLead,outreachDraft,CONTACT_CONFIG} from '../workers/lead-receiver.mjs';
import {hasLeadReceipt,mailtoFallback,WHATSAPP_NUMBER,resolveInquiryIntent} from '../site/assets/lead-capture.mjs';
import {readFileSync} from 'node:fs';
const good={name:'Ada Lovelace',contact:'ada@example.com',intent:'quick-audit-49',message:'site down',adultAttestation:true,privacyAcknowledged:true};
const headers={'Content-Type':'application/json','Origin':'https://www.jussco.company','CF-Connecting-IP':'203.0.113.9'};
const request=()=>new Request('https://www.jussco.company/api/leads',{method:'POST',headers,body:JSON.stringify(good)});
const limiter={limit:async({key})=>({success:true,key})};
test('valid lead requires adult attestation and privacy acknowledgement',()=>{
  assert.ok(validateLead(good));
  assert.equal(validateLead({...good,adultAttestation:false}),null);
  assert.equal(validateLead({...good,privacyAcknowledged:false}),null);
  assert.equal(validateLead({...good,company_website:'x'}),null);
  assert.equal(validateLead({...good,intent:'free-money'}),null);
});
test('fail-closed without rate limiter: 503, no fake success',async()=>{
  const r=await worker.fetch(request(),{});
  assert.equal(r.status,503);
});
test('rate-limited lead returns 429 before touching D1',async()=>{
  let writes=0;
  const env={LEAD_RATE_LIMITER:{limit:async()=>({success:false})},DB:{prepare:()=>({bind:()=>({run:async()=>{writes++;}})})}};
  const r=await worker.fetch(request(),env);
  assert.equal(r.status,429); assert.equal(writes,0);
});
test('lead lands pending_review draft_only, raw IP is not persisted',async()=>{
  let bound,rateKey;
  const env={
    LEAD_RATE_LIMITER:{limit:async({key})=>{rateKey=key;return{success:true};}},
    DB:{prepare:()=>({bind:(...a)=>{bound=a;return{run:async()=>({success:true,meta:{changes:1}})};}})}
  };
  const r=await worker.fetch(request(),env);
  assert.equal(r.status,202);
  assert.match(bound.at(-2),/confirm scope/);
  assert.ok(!bound.includes('203.0.113.9'));
  assert.match(rateKey,/^jussco-lead:[a-f0-9]{64}$/);
  assert.match(outreachDraft(validateLead(good)),/nothing is booked|Before anything/);
});
test('missing trusted client address and missing database fail closed',async()=>{
  const noIp=new Request('https://www.jussco.company/api/leads',{method:'POST',headers:{'Content-Type':'application/json','Origin':'https://www.jussco.company'},body:JSON.stringify(good)});
  assert.equal((await worker.fetch(noIp,{LEAD_RATE_LIMITER:limiter,DB:{prepare:()=>({})}})).status,503);
  assert.equal((await worker.fetch(request(),{LEAD_RATE_LIMITER:limiter})).status,503);
});
test('origin is exact and non-matching origins are rejected',async()=>{
  const bad=new Request('https://www.jussco.company/api/leads',{method:'POST',headers:{...headers,Origin:'https://evil.example'},body:JSON.stringify(good)});
  assert.equal((await worker.fetch(bad,{LEAD_RATE_LIMITER:limiter,DB:{prepare:()=>({})}})).status,403);
});
test('privacy notice is linked and explains collection, retention and telemetry',()=>{
  const html=readFileSync(new URL('../site/contact.html',import.meta.url),'utf8');
  const policy=readFileSync(new URL('../site/privacy.html',import.meta.url),'utf8');
  assert.match(html,/privacy\.html/);
  assert.match(html,/name="privacy"/);
  assert.match(policy,/(kept|retain inquiry records) only as long as reasonably needed/i);
  assert.match(policy,/does not set cookies/i);
  assert.match(policy,/Global Privacy Control|Do Not Track/i);
});
test('whatsapp number remains unfilled; business doors only',()=>{
  assert.equal(WHATSAPP_NUMBER,null); assert.equal(CONTACT_CONFIG.whatsappNumber,null);
  const html=readFileSync(new URL('../site/contact.html',import.meta.url),'utf8');
  assert.doesNotMatch(html,/juss_fn_ray|juss_ray(?!y)/);
  assert.match(html,/instagram\.com\/jussnco/);
  assert.doesNotMatch(html,/wa\.me\//);
});
test('mailto fallback carries the inquiry',()=>{
  assert.match(mailtoFallback(validateLead(good)),/^mailto:founder@jussco\.company/);
});

test('a rejected or unconfirmed D1 insert never returns a pending-review receipt', async () => {
  for (const result of [undefined, {}, {success:false,meta:{changes:1}}, {success:true,meta:{changes:0}}, {success:true,meta:{changes:2}}]) {
    const env={LEAD_RATE_LIMITER:limiter,DB:{prepare:()=>({bind:()=>({run:async()=>result})})}};
    const receipt=await worker.fetch(request(),env);
    assert.equal(receipt.status,503);
    assert.equal((await receipt.json()).error,'lead_queue_unavailable');
  }
});

test('confirmation accepts only the queue receipt, not a generic or malformed 202', async () => {
  const ok = Response.json({status:'pending_review'},{status:202});
  assert.equal(await hasLeadReceipt(ok),true);
  const redirected = Response.json({status:'pending_review'},{status:202});
  Object.defineProperty(redirected,'redirected',{value:true});
  for(const r of [
    new Response('<html>Accepted</html>',{status:202,headers:{'Content-Type':'text/html'}}),
    new Response('not JSON',{status:202,headers:{'Content-Type':'application/json'}}),
    Response.json({status:'booked'},{status:202}),
    Response.json({status:'pending_review'},{status:200}),
    redirected,
  ]) assert.equal(await hasLeadReceipt(r),false);
});

test('contact must be an email or realistically formatted phone, not merely contain @ or digits',()=>{
  for(const contact of ['bad-contact@','abc1234567','@bad.example','not-an-email@@example.com','123456','1234567890123456','( ) -','person@example']){
    assert.equal(validateLead({...good,contact}),null,contact);
  }
  for(const contact of ['ada+audit@example.com','1234567','+1 (814) 555-0100','814-555-0100']){
    assert.ok(validateLead({...good,contact}),contact);
  }
});

test('stale or unknown offer links fall back to unpriced inquiry, not a different priced service',()=>{
  const options=['quick-audit-49','fix-sprint-149','build-sprint-399','other'];
  assert.equal(resolveInquiryIntent('quick-audit-49',options),'quick-audit-49');
  assert.equal(resolveInquiryIntent('health-check-25',options),'other');
  assert.equal(resolveInquiryIntent('unrecognized',options),'other');
});
