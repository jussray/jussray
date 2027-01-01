import test from 'node:test'; import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {INTENTS,validateLead} from '../workers/lead-receiver.mjs';
const svc=readFileSync(new URL('../site/services.html',import.meta.url),'utf8');
const cap=readFileSync(new URL('../site/assets/lead-capture.mjs',import.meta.url),'utf8');
test('both doors exact prices, distinct CTA/source/intent',()=>{
 for(const s of ['id="workshop-a"','$399 flat','WORKSHOP-A','data-source="workshop-a"','value="workshop-a-399"',
  'id="workshop-b"','$79 per seat','WORKSHOP-B','data-source="workshop-b"','value="workshop-b-79"',
  '90-minute','up to 8','4 to 8 seats','runs when 4 seats are confirmed']) assert.ok(svc.includes(s),s);
 assert.equal((svc.match(/data-lead-form/g)||[]).length,2);
 assert.equal((svc.match(/action="\/api\/leads"/g)||[]).length,2);
});
test('truthful collection, no checkout claim, gaps named',()=>{
 assert.ok(svc.includes('Scope confirmed in writing before any payment'));
 assert.ok(svc.includes('JussPay checkout is not yet available; no payment is collected through this form.'));
 assert.ok(!svc.includes('manual through Stripe'));
 assert.ok(svc.includes('Date, time, and session link are confirmed in writing first. Payment can proceed only after JussPay settlement and receipt verification are approved.'));
 assert.ok(!/buy now|checkout now|pay now/i.test(svc.split('id="workshops"')[1].split('id="cloudflare')[0].replace(/no buy-now button/g,'')));
 assert.ok(svc.includes('not a guarantee of sales'));
 assert.ok(svc.includes('deleted within 90 days'));
});
test('lead API accepts both workshop intents, rejects others',()=>{
 assert.ok(INTENTS.includes('workshop-a-399')&&INTENTS.includes('workshop-b-79'));
 const good={name:'Ada Lovelace',contact:'ada@example.com',message:'x',adultAttestation:true,privacyAcknowledged:true};
 assert.equal(validateLead({...good,intent:'workshop-a-399',source:'workshop-a'}).intent,'workshop-a-399');
 assert.equal(validateLead({...good,intent:'workshop-b-79',source:'workshop-b'}).source,'workshop-b');
 assert.equal(validateLead({...good,intent:'workshop-c',source:'workshop-c'}),null);
});
test('capture wires every form with its own source',()=>{
 assert.ok(cap.includes("querySelectorAll('[data-lead-form]')"));
 assert.ok(cap.includes('form.dataset.source'));
});

test('contact intake carries every distinct service+workshop intent',()=>{
 const contact=readFileSync(new URL('../site/contact.html',import.meta.url),'utf8');
 for(const v of ['quick-audit-49','fix-sprint-149','launch-diagnosis-149','build-sprint-399','workshop-a-399','workshop-b-79'])
  assert.ok(contact.includes(`value="${v}"`),v);
 assert.ok(contact.includes('Workshop <strong>$399 flat</strong>'));
 assert.ok(contact.includes('JussPay is the intended exclusive payment route for services.'));
 assert.ok(!contact.includes('manual through Stripe'));
});
