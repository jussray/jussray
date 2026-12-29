import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const read=(name)=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
test('public feedback is a real referral page and never pretends to submit',()=>{
  const s=read('support.html');
  assert.match(s,/<h1>Feedback &amp; support<\/h1>/);
  assert.match(s,/https:\/\/jusspay\.jussco\.company\/support/);
  assert.match(s,/mailto:founder@jussco\.company/);
  assert.match(s,/Nothing is sent from this page/);
  assert.match(s,/not this inbox/);
  assert.doesNotMatch(s,/<form|fetch\(|type="submit"/);
});
test('company and Games Hub lead to support without crossing individual game or product boundaries',()=>{
  for (const name of ['index','contact','founder','ideas','products','services','work']) {
    assert.match(read(name+'.html'),/href="\/support\.html"/);
  }
  assert.match(read('games/index.html'),/href="https:\/\/www\.jussco\.company\/support\.html"/);
});

test('company support provides a local talking guide and direct home nav without sending',()=>{
 const s=read('support.html'), home=read('index.html');
 assert.match(s,/id="support-guide-input"/);
 assert.match(s,/id="support-ask" type="button"/);
 assert.match(s,/id="support-speak" type="button" disabled/);
 assert.match(s,/not a human or general-purpose AI/);
 assert.match(home,/href="\/support.html">Support<\/a><\/nav>/);
 assert.match(home,/href="https:\/\/foundercontrolroom.org\/welcome" aria-label="My Juss — sign in to Founder Control Room"/);
 assert.doesNotMatch(home,/My Juss accounts are coming soon/);
 assert.match(read('sitemap.xml'),/https:\/\/www\.jussco\.company\/support/);
 assert.match(read('llms.txt'),/local support guide/);
});

test('actual company guide sends nothing and routes to consented existing destinations',async()=>{
 const {answerSupport,localVoice}=await import('../site/assets/company-support-guide.mjs');
 assert.equal(answerSupport('game help').href,'https://games.jussco.company/');
 assert.match(read('support.html'),/data-support-topic="Products"/);
 assert.equal(answerSupport('hotel listings').href,'https://ayure.us/');
 assert.equal(answerSupport('payment help').href,'https://jusspay.jussco.company/support');
 assert.equal(answerSupport('teen journal').href,'https://sekretbip.net/');
 assert.equal(answerSupport('password 123').href,'/support.html#safe-feedback');
 assert.equal(answerSupport('unmatched').href,'/support.html#support-routes');
 assert.equal(localVoice([{localService:false,lang:'en-US'}]),null);
 const v={localService:true,lang:'en-US'};assert.equal(localVoice([v]),v);
 const src=read('assets/company-support-guide.mjs');
 assert.doesNotMatch(src,/\b(fetch|localStorage|sessionStorage|XMLHttpRequest|sendBeacon)\s*\(/);
 assert.doesNotMatch(src,/innerHTML\s*=/);
});
