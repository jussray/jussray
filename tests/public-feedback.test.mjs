import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const read=(name)=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
test('public feedback is a real referral page and never pretends to submit',()=>{
  const s=read('support.html');
  assert.match(s,/<h1>Feedback &amp; support<\/h1>/);
  assert.doesNotMatch(s,/jusspay\.jussco\.company\/support/); assert.match(s,/https:\/\/jusspay\.jussco\.company\//);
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
