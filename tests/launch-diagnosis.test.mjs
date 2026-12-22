import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker,{validateLead,outreachDraft,INTENTS} from '../workers/lead-receiver.mjs';
import {mailtoFallback} from '../site/assets/lead-capture.mjs';
const services=readFileSync(new URL('../site/services.html',import.meta.url),'utf8');
const contact=readFileSync(new URL('../site/contact.html',import.meta.url),'utf8');
const intent='launch-diagnosis-149';
const lead={name:'Test Founder',contact:'fixture@example.test',intent,message:'One affected path',adultAttestation:true,privacyAcknowledged:true};
test('explicit diagnosis offer points to the owned business email and exact inquiry option',()=>{
  const section=services.match(/<section id="cloudflare-supabase-launch-diagnosis"[\s\S]*?<\/section>/)?.[0]||'';
  assert.match(section,/\$149 starting price/);
  assert.match(section,/mailto:founder@jussco\.company/);
  assert.match(section,/\/contact\.html\?intent=launch-diagnosis-149/);
  assert.match(section,/repair or production change is not included unless separately scoped and authorized/);
  assert.match(section,/No automatic booking, checkout or charge/);
  assert.match(contact,/<option value="launch-diagnosis-149">/);
  assert.match(services,/\/contact\.html\?intent=fix-sprint-149/);
  for(const page of [services,contact]){
    assert.match(page,/href="https:\/\/www\.upwork\.com\/freelancers\/~011a198b52b5b7e9e9"/);
    assert.match(page,/Upwork inquiries and engagements stay on Upwork/);
    assert.match(page,/mailto:founder@jussco\.company/);
    assert.doesNotMatch(page,/Upwork verified|verified Upwork identity/i);
  }
  assert.doesNotMatch(section,/checkout\.stripe\.com|buy\.stripe\.com/);
});
test('diagnosis intent validates only with existing adult/privacy requirements',()=>{
  assert.ok(INTENTS.includes(intent));
  assert.equal(validateLead(lead)?.intent,intent);
  assert.equal(validateLead({...lead,adultAttestation:false}),null);
  assert.equal(validateLead({...lead,privacyAcknowledged:false}),null);
  assert.match(outreachDraft(validateLead(lead)),/Before anything is booked or charged/);
  assert.match(mailtoFallback(validateLead(lead)),/^mailto:founder@jussco\.company/);
});
test('diagnosis queue remains draft-only and fails closed without bindings',async()=>{
  const mk=()=>new Request('https://www.jussco.company/api/leads',{method:'POST',headers:{Origin:'https://www.jussco.company','CF-Connecting-IP':'192.0.2.1','Content-Type':'application/json'},body:JSON.stringify(lead)});
  assert.equal((await worker.fetch(mk(),{})).status,503);
  let statement='',args=[];
  const env={LEAD_RATE_LIMITER:{limit:async()=>({success:true})},DB:{prepare:s=>{statement=s;return{bind:(...a)=>{args=a;return{run:async()=>({success:true,meta:{changes:1}})}}}}}};
  const r=await worker.fetch(mk(),env);
  assert.equal(r.status,202);
  assert.match(statement,/'pending_review','draft_only'/);
  assert.ok(args.includes(intent));
});
