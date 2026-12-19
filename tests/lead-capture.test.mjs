import test from 'node:test'; import assert from 'node:assert/strict';
import worker,{validateLead,outreachDraft,CONTACT_CONFIG} from '../workers/lead-receiver.mjs';
import {mailtoFallback,WHATSAPP_NUMBER} from '../site/assets/lead-capture.mjs';
import {readFileSync} from 'node:fs';
const good={name:'Ada Lovelace',contact:'ada@example.com',intent:'quick-audit-49',message:'site down',adultAttestation:true};
test('valid lead passes, under-18/no-attestation and honeypot rejected',()=>{
  assert.ok(validateLead(good));
  assert.equal(validateLead({...good,adultAttestation:false}),null);
  assert.equal(validateLead({...good,company_website:'x'}),null);
  assert.equal(validateLead({...good,intent:'free-money'}),null);
});
test('fail-closed without DB: 503, no fake success',async()=>{
  const r=await worker.fetch(new Request('https://www.jussco.company/api/leads',{method:'POST',
    headers:{'Content-Type':'application/json'},body:JSON.stringify(good)}),{});
  assert.equal(r.status,503);
});
test('lead lands pending_review draft_only, nothing sent',async()=>{
  let bound; const env={DB:{prepare:()=>({bind:(...a)=>{bound=a;return{run:async()=>({})};}})}};
  const r=await worker.fetch(new Request('https://www.jussco.company/api/leads',{method:'POST',
    headers:{'Content-Type':'application/json'},body:JSON.stringify(good)}),env);
  assert.equal(r.status,202); assert.match(bound.at(-1),/confirm scope/);
  assert.match(outreachDraft(validateLead(good)),/nothing is booked|Before anything/);
});
test('whatsapp number is an unfilled founder placeholder, business doors only',()=>{
  assert.equal(WHATSAPP_NUMBER,null); assert.equal(CONTACT_CONFIG.whatsappNumber,null);
  const html=readFileSync(new URL('../site/contact.html',import.meta.url),'utf8');
  assert.doesNotMatch(html,/juss_fn_ray|juss_ray(?!y)/);
  assert.match(html,/instagram\.com\/jussnco/);
  assert.doesNotMatch(html,/wa\.me\//);
});
test('mailto fallback carries the inquiry',()=>{
  assert.match(mailtoFallback(validateLead(good)),/^mailto:founder@jussco\.company/);
});
