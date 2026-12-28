import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../docs/profile/index.html',import.meta.url),'utf8');
test('profile exposes working adaptive controls and does not hide mobile navigation links',()=>{
  assert.match(html,/src="\.\/profile-atmosphere\.mjs"/);
  for(const id of ['profile-daypart','profile-season','profile-mood','profile-intensity','profile-reduce','profile-remember','profile-reset']) assert.ok(html.includes('id="'+id+'"'),id);
  assert.doesNotMatch(html,/\.navlinks a:nth-child\([^}]+display:none/);
});
test('adaptive preferences use bounded local clock and explicit expiring consent', async()=>{
  const a=await import('../docs/profile/profile-atmosphere.mjs');
  assert.equal(a.timePhase(new Date(2026,5,1,7)),'dawn');
  assert.equal(a.timePhase(new Date(2026,5,1,14)),'day');
  assert.equal(a.seasonFor(new Date(2026,11,20)),'winter');
  assert.equal(a.resolveAtmosphere({daypart:'night',season:'summer',mood:'amber',intensity:88,reduceMotion:false},new Date(2026,11,20),true).reduceMotion,true);
  assert.deepEqual(a.cleanPrefs({daypart:'bogus',season:'bad',mood:'bad',intensity:500,remember:true,secret:'no'}),{...a.DEFAULT_PREFS,intensity:100});
  let v;const storage={getItem:()=>v,setItem:(k,x)=>{assert.equal(k,a.PREF_KEY);v=x},removeItem:()=>{v=undefined}};
  a.writePreference(storage,{mood:'rose'},false,1000);assert.equal(v,undefined);
  assert.equal(a.writePreference(undefined,{mood:'rose'},true,1000),false);
  assert.equal(a.writePreference(storage,{mood:'rose'},true,1000),true);
  assert.equal(a.readPreference(storage,1001).prefs.mood,'rose');
  assert.equal(a.readPreference(storage,1000+a.TTL_MS).remember,false);
  assert.equal(v,undefined);
});
test('select controls have exact accessible names independent of all option text',()=>{
  for(const [id,label] of [['daypart','Daylight'],['season','Season'],['mood','Colour mood']]){
    assert.ok(html.includes('<span id="profile-'+id+'-label">'+label+'</span>'));
    assert.ok(html.includes('<select id="profile-'+id+'" aria-labelledby="profile-'+id+'-label">'));
  }
});
