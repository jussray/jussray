import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {founderDecision,getFounderEvidence,reviewDecision,rulesetDecision,getReviewEvidence,getRulesEvidence,runReviewGate,reviewGateDecision,rulesToken,standingDecision,getStandingEvidence,STANDING_CONTEXTS} from './verify-independent-review.mjs';

const H='a'.repeat(40),OLD='b'.repeat(40);
const pr=()=>({state:'open',draft:false,user:{login:'jussray'},head:{sha:H},base:{ref:'main'},auto_merge:{enabled_by:{login:'jussray'}}});
const approval=(login,sha=H,date='2026-10-15T23:00:00Z')=>({
  user:{login,type:'User'},state:'APPROVED',commit_id:sha,submitted_at:date,
});
const decide=(reviews,pull=pr())=>reviewDecision({pull,reviews,expectedHead:H});

test('requires an independent human approval on the exact current head',()=>{
  const result=decide([]);
  assert.equal(result.ok,false);
  assert.equal(result.approvedCount,0);
  assert.match(result.errors.join(';'),/Missing founder auto-merge authorization, independent human approval, or standing-authorization systematic proof on exact head/);
  const reviewed=decide([approval('independent')]);
  assert.equal(reviewed.ok,true);
  assert.equal(reviewed.approvedCount,1);
  assert.equal(reviewed.reviewMode,'independent-human-exact-head');
});
test('self approval is not treated as independent authority',()=>{
  const result=decide([approval('jussray')]);
  assert.equal(result.ok,false);
  assert.equal(result.approvedCount,0);
});
test('bot / app approvals are not independent human reviewers',()=>{
  const bot={...approval('codex[bot]'),user:{login:'codex[bot]',type:'Bot'}};
  assert.equal(decide([bot]).approvedCount,0);
  assert.equal(decide([{...approval('app-account'),user:{login:'app-account',type:'Bot'}}]).approvedCount,0);
});
test('approvals for old commits do not count after a new head',()=>{
  assert.equal(decide([approval('actual-reviewer',OLD)]).ok,false);
  assert.equal(decide([approval('actual-reviewer',OLD)]).approvedCount,0);
  assert.equal(decide([approval('actual-reviewer')],{...pr(),head:{sha:OLD}}).ok,false);
});
test('later requested changes blocks approval, even with another approval',()=>{
  const r=[approval('one'),{...approval('two'),state:'CHANGES_REQUESTED'}];
  assert.equal(decide(r).ok,false);
});
test('review dismissal and later approval are respected',()=>{
  const r=[{...approval('one'),state:'CHANGES_REQUESTED'},
    {...approval('one',H,'2026-10-15T23:05:00Z'),state:'DISMISSED'},
    approval('two')];
  assert.equal(decide(r).ok,true);
});
test('a later withdrawn approval no longer counts',()=>{
  const r=[approval('one'),{...approval('one',H,'2026-10-15T23:05:00Z'),state:'DISMISSED'}];
  assert.equal(decide(r).ok,false);
  assert.equal(decide(r).approvedCount,0);
});
test('commented review does not manufacture an approval',()=>{
  const r=[{...approval('one'),state:'COMMENTED'}];
  assert.equal(decide(r).ok,false);
  assert.equal(decide(r).approvedCount,0);
});
test('draft, closed, wrong base and missing evidence fail closed',()=>{
  for(const p of [{...pr(),draft:true},{...pr(),state:'closed'},{...pr(),base:{ref:'dev'}}])
    assert.equal(decide([approval('one')],p).ok,false);
  assert.equal(reviewDecision({pull:pr(),reviews:null,expectedHead:H}).ok,false);
});
test('pagination collects review evidence and does not omit the 101st reviewer',async()=>{
  const expected=['https://api.github.com/repos/jussray/jussray/pulls/28',
    'https://api.github.com/repos/jussray/jussray/pulls/28/reviews?per_page=100&page=1',
    'https://api.github.com/repos/jussray/jussray/pulls/28/reviews?per_page=100&page=2'];
  const calls=[];
  const fake=async url=>{calls.push(url);return {ok:true,json:async()=>calls.length===1?pr():calls.length===2?Array.from({length:100},(_,i)=>approval('u'+i)): [approval('final')]};};
  const result=await getReviewEvidence({repo:'jussray/jussray',number:28,token:'example',request:fake});
  assert.equal(result.reviews.length,101);assert.deepEqual(calls,expected);
});
test('GitHub API errors and missing token are not treated as empty approvals',async()=>{
  await assert.rejects(()=>getReviewEvidence({repo:'jussray/jussray',number:28,token:'x',request:async()=>({ok:false,status:403})}),/HTTP 403/);
  await assert.rejects(()=>getReviewEvidence({repo:'jussray/jussray',number:28}),/Missing scoped/);
});
const enforcedRule={id:123,target:'branch',enforcement:'active',conditions:{ref_name:{include:['~DEFAULT_BRANCH'],exclude:[]}},
  bypass_actors:[],rules:[
    {type:'pull_request',parameters:{required_approving_review_count:1,dismiss_stale_reviews_on_push:true,require_last_push_approval:true,required_review_thread_resolution:true}},
    {type:'required_status_checks',parameters:{strict_required_status_checks_policy:true,required_status_checks:[{context:'Independent Review Evidence',integration_id:15368},{context:'Juss & Co Site Browser Proof',integration_id:15368},{context:'Repo Reality / exact-head',integration_id:15368},{context:'Review Gate Unit Tests',integration_id:15368}]}},
    {type:'deletion'},{type:'non_fast_forward'}
  ]};

test('a missing or misconfigured native GitHub ruleset blocks release regardless of reviewer',()=>{
  assert.equal(rulesetDecision([]).ok,false);
  assert.equal(rulesetDecision([{...enforcedRule,enforcement:'evaluate'}]).ok,false);
  assert.equal(rulesetDecision([{...enforcedRule,bypass_actors:[{actor_id:1}]}]).ok,false);
  assert.equal(rulesetDecision([{...enforcedRule,rules:enforcedRule.rules.filter(r=>r.type!=='pull_request')}]).ok,false);
  assert.equal(rulesetDecision([{...enforcedRule,conditions:{ref_name:{include:['refs/heads/feature'],exclude:[]}}}]).ok,false);
  assert.equal(rulesetDecision([enforcedRule]).ok,true);
});
test('native ruleset readback rejects unlisted or denied admin evidence',async()=>{
  const fake=async url=>({ok:true,json:async()=>url.includes('includes_parents=true')?[{id:123,enforcement:'active',target:'branch'}]:enforcedRule});
  const data=await getRulesEvidence({repo:'jussray/jussray',token:'fake',request:fake});
  assert.equal(rulesetDecision(data).ok,true);
  await assert.rejects(()=>getRulesEvidence({repo:'jussray/jussray',token:'fake',request:async()=>({ok:false,status:403})}),/HTTP 403/);
  // Extend the existing readback test rather than duplicate it: inherited ownership and pagination.
  const seen=[];
  const inherited={...enforcedRule,id:201,source_type:'Organization',source:'exampleorg'};
  const request=async url=>{
    seen.push(url);
    let payload;
    if(url.includes('rulesets?')){
      const page=Number(new URL(url).searchParams.get('page'));
      payload=page===1?Array.from({length:100},(_,i)=>({
        id:i+1,source_type:'Repository',target:'branch',enforcement:'evaluate'
      })):page===2?[{id:201,source_type:'Organization',source:'exampleorg',target:'branch',enforcement:'active'}]:[];
    } else if(url==='https://api.github.com/orgs/exampleorg/rulesets/201') payload=inherited;
    else throw Error('Unexpected detail URL '+url);
    return {ok:true,json:async()=>payload};
  };
  const details=await getRulesEvidence({repo:'jussray/jussray',token:'fake',request});
  assert.equal(details.length,1);
  assert.equal(details[0].id,201);
  assert.ok(seen.some(u=>u.includes('page=2')));
  assert.ok(seen.includes('https://api.github.com/orgs/exampleorg/rulesets/201'));
  // A parent ruleset disappearing between list and detail must not be silently dropped.
  const disappearing=async url=>url.includes('rulesets?')
    ? {ok:true,json:async()=>[{id:201,source_type:'Organization',source:'exampleorg',target:'branch',enforcement:'active'}]}
    : {ok:false,status:404};
  await assert.rejects(()=>getRulesEvidence({repo:'jussray/jussray',token:'fake',request:disappearing}),/404|incomplete|disappeared/i);
});
test('end-to-end systematic review verifies policy but never founder authorization',async()=>{
  const api=async url=>({ok:true,json:async()=>{
    if(url.includes('/rulesets?'))return [{id:123,enforcement:'active',target:'branch'}];
    if(url.endsWith('/rulesets/123'))return enforcedRule;
    if(url.includes('/reviews?'))return [approval('independent')];
    if(url.includes('/timeline?'))return [];
    if(url.includes('/actions/runs?'))return {workflow_runs:[]};
    return pr();
  }});
  const env={GITHUB_REPOSITORY:'jussray/jussray',PR_NUMBER:'28',PR_HEAD_SHA:H,GITHUB_TOKEN:'fake'};
  const result=await runReviewGate(env,api);
  assert.equal(result.nativeRulesetEnforced,true);
  assert.equal(result.releaseAuthorized,false);
  await assert.rejects(()=>runReviewGate({...env,PR_HEAD_SHA:OLD},api),/changed during evaluation|head changed/);
  const noRules=async url=>({ok:true,json:async()=>url.includes('/rulesets?')?[]:url.includes('/reviews?')?[approval('independent')]:url.includes('/timeline?')?[]:url.includes('/actions/runs?')?{workflow_runs:[]}:pr()});
  await assert.rejects(()=>runReviewGate(env,noRules),/No active ruleset/);
});

test('concurrent PR head movement invalidates a previously approved exact-head readback',async()=>{
  let prReads=0;
  const api=async url=>({ok:true,json:async()=>{
    if(url.includes('/rulesets?')) return [{id:123,enforcement:'active',target:'branch'}];
    if(url.endsWith('/rulesets/123')) return enforcedRule;
    if(url.includes('/reviews?')) return [approval('independent')];
    if(url.includes('/timeline?')) return [];
    if(url.includes('/actions/runs?')) return {workflow_runs:[]};
    prReads++;
    return prReads===1?pr():{...pr(),head:{sha:OLD}};
  }});
  const env={GITHUB_REPOSITORY:'jussray/jussray',PR_NUMBER:'28',PR_HEAD_SHA:H,GITHUB_TOKEN:'fake',RULESET_READ_TOKEN:'admin-read'};
  await assert.rejects(()=>runReviewGate(env,api),/changed during evaluation/);
  assert.equal(prReads,2);
  const wrongBase=async url=>({ok:true,json:async()=>{
    if(url.includes('/rulesets?'))return [{id:123,target:'branch',enforcement:'active'}];
    if(url.endsWith('/rulesets/123'))return enforcedRule;
    if(url.includes('/reviews?'))return [approval('independent')];
    if(url.includes('/timeline?'))return [];
    if(url.includes('/actions/runs?'))return {workflow_runs:[]};
    return {...pr(),base:{ref:'main',repo:{full_name:'other/repo'}}};
  }});
  await assert.rejects(()=>runReviewGate(env,wrongBase),/base repository|target repository/i);
});

test('native approval count 0 is allowed (founder review is enforced by the required check); other counts fail',()=>{
  const withCount=n=>enforcedRule.rules.map(r=>r.type==='pull_request'
    ? {...r,parameters:{...r.parameters,required_approving_review_count:n}}:r);
  assert.equal(rulesetDecision([{...enforcedRule,rules:withCount(0)}]).ok,true);
  assert.equal(rulesetDecision([{...enforcedRule,rules:withCount(2)}]).ok,false);
  assert.equal(rulesetDecision([{...enforcedRule,rules:withCount(undefined)}]).ok,false);
});

test('missing checks and non-strict status configuration block governance',()=>{
  for(const context of ['Independent Review Evidence','Juss & Co Site Browser Proof','Repo Reality / exact-head','Review Gate Unit Tests']){
    const rules=enforcedRule.rules.map(r=>r.type==='required_status_checks'
      ? {...r,parameters:{...r.parameters,required_status_checks:r.parameters.required_status_checks.filter(x=>x.context!==context)}}:r);
    assert.equal(rulesetDecision([{...enforcedRule,rules}]).ok,false,context);
  }
  const lax=enforcedRule.rules.map(r=>r.type==='required_status_checks'
    ? {...r,parameters:{...r.parameters,strict_required_status_checks_policy:false}}:r);
  assert.equal(rulesetDecision([{...enforcedRule,rules:lax}]).ok,false);
});

test('multiple active main rulesets cannot hide an unsupported approval rule',()=>{
  const conflicting={...enforcedRule,id:456,rules:[
    {type:'pull_request',parameters:{required_approving_review_count:3,required_review_thread_resolution:true}}
  ]};
  assert.equal(rulesetDecision([enforcedRule,conflicting]).ok,false);
  // A split protection must preserve BOTH force-push and deletion prohibitions.
  const gov={...enforcedRule,rules:enforcedRule.rules.filter(r=>r.type!=='deletion')};
  const prod={...enforcedRule,id:789,rules:[{type:'deletion'}]};
  assert.equal(rulesetDecision([gov,prod]).ok,true);
  assert.equal(rulesetDecision([gov]).ok,false);
  // A weaker rule in one ruleset does not weaken a stricter approval policy elsewhere.
  assert.equal(rulesetDecision([gov,{...prod,rules:[{type:'pull_request',parameters:{required_approving_review_count:2,required_review_thread_resolution:true}},{type:'deletion'}]}]).ok,false);
});

test('missing resolved-conversation requirement is blocked even with required human approval',()=>{
  const rules=enforcedRule.rules.map(r=>r.type==='pull_request'
    ? {...r,parameters:{required_approving_review_count:1,required_review_thread_resolution:false}}:r);
  assert.equal(rulesetDecision([{...enforcedRule,rules}]).ok,false);
});

// Founder review (Juss, 2026-11-09)
const PUSH='2026-11-09T12:00:00Z';
const sig=(kind,at,extra={})=>({kind,login:'jussray',viaApp:null,at,body:'',...extra});
const founder=(signals)=>({signals,autoMergeEnabled:true});
test('founder /approve comment no longer passes the gate (removed 2026-12-15; auto-merge press is the signal)',()=>{
  const r=reviewDecision({pull:{...pr(),auto_merge:null},reviews:[],expectedHead:H,founder:founder([sig('comment','2026-11-09T12:05:00Z',{body:'/approve '+H.slice(0,7)})])});
  assert.equal(r.ok,false);
  assert.equal(r.founderReview,null);
});
test('founder Auto-merge is durable across later head pushes; disabling withdraws it',()=>{
  assert.equal(founderDecision({signals:[sig('auto_merge_enabled','2026-11-09T11:00:00Z')],expectedHead:H,autoMergeEnabled:true}).via,'founder-auto-merge');
  assert.equal(founderDecision({signals:[sig('auto_merge_enabled','2026-11-09T11:00:00Z'),sig('auto_merge_disabled','2026-11-09T12:06:00Z')],expectedHead:H,autoMergeEnabled:false}).ok,false);
  assert.equal(founderDecision({signals:[sig('auto_merge_enabled','2026-11-09T11:00:00Z'),sig('auto_merge_disabled','2026-11-09T12:06:00Z'),sig('auto_merge_enabled','2026-11-09T12:07:00Z')],expectedHead:H,autoMergeEnabled:true}).ok,true);
});
test('a stale approval comment does not carry to a new head; only Auto-merge is durable',()=>{
  assert.equal(founderDecision({signals:[sig('comment','2026-11-09T11:00:00Z',{body:'/approve '+H.slice(0,7)})],expectedHead:H,autoMergeEnabled:true}).ok,false);
});
test('a later app disable withdraws the founder signal even if an app re-enables auto-merge',()=>{
  const signals=[sig('auto_merge_enabled','2026-11-09T11:00:00Z'),sig('auto_merge_disabled','2026-11-09T11:30:00Z',{viaApp:'github-actions'}),sig('auto_merge_enabled','2026-11-09T11:45:00Z',{viaApp:'github-actions'})];
  assert.equal(founderDecision({signals,expectedHead:H,autoMergeEnabled:true}).ok,false);
});
test('agent or app actions never count as the founder review, even from the founder account',()=>{
  for (const viaApp of ['claude','chatgpt-codex-connector',undefined]) {
    assert.equal(founderDecision({signals:[sig('comment','2026-11-09T12:05:00Z',{viaApp,body:'/approve '+H.slice(0,7)})],expectedHead:H,autoMergeEnabled:true}).ok,false);
    assert.equal(founderDecision({signals:[sig('auto_merge_enabled','2026-11-09T12:05:00Z',{viaApp})],expectedHead:H,autoMergeEnabled:true}).ok,false);
  }
});
test('wrong head, wrong actor, app attribution and disabled auto-merge fail closed',()=>{
  const at='2026-11-09T12:05:00Z';
  assert.equal(founderDecision({signals:[sig('auto_merge_enabled',at)],expectedHead:'short',autoMergeEnabled:true}).ok,false);
  assert.equal(founderDecision({signals:[sig('auto_merge_enabled',at,{login:'someone'})],expectedHead:H,autoMergeEnabled:true}).ok,false);
  assert.equal(founderDecision({signals:[sig('auto_merge_enabled',at,{viaApp:'claude'})],expectedHead:H,autoMergeEnabled:true}).ok,false);
  assert.equal(founderDecision({signals:[sig('auto_merge_enabled',at)],expectedHead:H,autoMergeEnabled:false}).ok,false);
});
test('founder-enabled auto-merge is never evidence of independent review',()=>{
  const r=reviewDecision({pull:pr(),reviews:[],expectedHead:H,founder:{signals:[]}});
  assert.equal(r.ok,false);
  assert.ok(r.errors.includes('Missing founder auto-merge authorization, independent human approval, or standing-authorization systematic proof on exact head'));
  assert.equal(r.founderReview,null);
});
test('auto-merge enabled by another actor or disabled does not count as founder authorization',()=>{
  const other={...pr(),auto_merge:{enabled_by:{login:'automation[bot]'}}};
  const disabled={...pr(),auto_merge:null};
  assert.equal(reviewDecision({pull:other,reviews:[],expectedHead:H,founder:{signals:[]}}).ok,false);
  assert.equal(reviewDecision({pull:disabled,reviews:[],expectedHead:H,founder:{signals:[]}}).ok,false);
});

test('requested changes from another reviewer still block a founder review',()=>{
  const r=reviewDecision({pull:pr(),reviews:[{...approval('two'),state:'CHANGES_REQUESTED'}],expectedHead:H,founder:founder([sig('auto_merge_enabled','2026-11-09T12:05:00Z')])});
  assert.equal(r.ok,false);
});
test('timeline reader preserves UI attribution without an extra Actions API read',async()=>{
  const requests=[];
  const api=async url=>{requests.push(url);return {ok:true,json:async()=>[
    {event:'commented',user:{login:'jussray'},performed_via_github_app:null,created_at:'2026-11-09T12:05:00Z',body:'/approve aaaaaaa'},
    {event:'commented',user:{login:'jussray'},performed_via_github_app:{slug:'claude'},created_at:'2026-11-09T12:06:00Z',body:'/approve aaaaaaa'},
    {event:'auto_merge_enabled',actor:{login:'jussray'},performed_via_github_app:null,created_at:'2026-11-09T12:07:00Z'},
    {event:'labeled',actor:{login:'jussray'},created_at:'2026-11-09T12:08:00Z'},
  ]};};
  const e=await getFounderEvidence({repo:'jussray/jussray',number:9,token:'t',request:api});
  assert.deepEqual(e.signals.map(x=>[x.kind,x.viaApp]),[['comment',null],['comment','claude'],['auto_merge_enabled',null]]);
  assert.ok(e.unknownEvents.includes('labeled'));
  assert.equal(requests.length,1);
  assert.match(requests[0],/\/issues\/9\/timeline\?/);
});

test('squash and rebase auto-merge events count as enabling auto-merge (observed on PR #74)',async()=>{
  const api=async url=>({ok:true,json:async()=>url.includes('/timeline?')?[
    {event:'auto_squash_enabled',actor:{login:'jussray'},performed_via_github_app:null,created_at:'2026-11-09T12:05:00Z'},
    {event:'auto_rebase_enabled',actor:{login:'jussray'},performed_via_github_app:null,created_at:'2026-11-09T12:06:00Z'},
  ]:{workflow_runs:[{created_at:PUSH}]}});
  const e=await getFounderEvidence({repo:'jussray/jussray',number:74,sha:H,token:'t',request:api});
  assert.deepEqual(e.signals.map(x=>x.kind),['auto_merge_enabled','auto_merge_enabled']);
  assert.equal(founderDecision({...e,expectedHead:H,autoMergeEnabled:true}).via,'founder-auto-merge');
  const disabled=async url=>({ok:true,json:async()=>url.includes('/timeline?')?[
    {event:'AUTO_SQUASH_ENABLED',actor:{login:'jussray'},performed_via_github_app:null,created_at:'2026-11-09T12:05:00Z'},
    {event:'AUTO_REBASE_DISABLED',actor:{login:'jussray'},performed_via_github_app:null,created_at:'2026-11-09T12:06:00Z'},
  ]:{workflow_runs:[{created_at:PUSH}]}});
  const withdrawn=await getFounderEvidence({repo:'jussray/jussray',number:74,sha:H,token:'t',request:disabled});
  assert.deepEqual(withdrawn.signals.map(x=>x.kind),['auto_merge_enabled','auto_merge_disabled']);
  assert.equal(founderDecision({...withdrawn,expectedHead:H,autoMergeEnabled:false}).ok,false);
});

// docs/rulesets/main-contract.json is the importable ruleset that matches CLAUDE.md's
// "Native ruleset" contract. It must satisfy the gate's own ruleset check by itself.
test('docs/rulesets/main-contract.json satisfies the gate ruleset contract on its own',async()=>{
  const {readFileSync}=await import('node:fs');
  const contract=JSON.parse(readFileSync(new URL('../docs/rulesets/main-contract.json',import.meta.url),'utf8'));
  assert.deepEqual(rulesetDecision([contract]),{ok:true,errors:[]});
  assert.deepEqual(contract.conditions.ref_name.include,['~DEFAULT_BRANCH']);
  assert.equal(contract.bypass_actors.length,0);
});

test('a draft PR reports its true reason, not a false mid-run change, and still fails closed',async()=>{
  for (const convertedMidRun of [false,true]) {
    let prReads=0;
    const api=async url=>({ok:true,json:async()=>{
      if(url.includes('/rulesets?')) return [{id:123,enforcement:'active',target:'branch'}];
      if(url.endsWith('/rulesets/123')) return enforcedRule;
      if(url.includes('/reviews?')) return [approval('independent')];
      if(url.includes('/timeline?')) return [];
      if(url.includes('/actions/runs?')) return {workflow_runs:[]};
      prReads++;
      return convertedMidRun&&prReads===1?pr():{...pr(),draft:true};
    }});
    const env={GITHUB_REPOSITORY:'jussray/jussray',PR_NUMBER:'88',PR_HEAD_SHA:H,GITHUB_TOKEN:'fake',RULESET_READ_TOKEN:'admin-read'};
    await assert.rejects(()=>runReviewGate(env,api),(error)=>{
      assert.match(error.message,/PR must be open and ready for review/);
      assert.doesNotMatch(error.message,/changed during evaluation/);
      return true;
    });
  }
});

// Two-layer delegation: numeric App ID below is a test fixture, never a production identity.
const delegatedFixtureApp=123456;
const delegatedSecurity=()=>({"id":123,"name":"Main contract","target":"branch","enforcement":"active","conditions":{"ref_name":{"include":["~DEFAULT_BRANCH"],"exclude":[]}},"bypass_actors":[],"rules":[{"type":"deletion"},{"type":"non_fast_forward"},{"type":"pull_request","parameters":{"required_approving_review_count":0,"require_code_owner_review":false,"require_last_push_approval":false,"dismiss_stale_reviews_on_push":true,"required_review_thread_resolution":true,"allowed_merge_methods":["merge","squash","rebase"]}},{"type":"required_status_checks","parameters":{"strict_required_status_checks_policy":true,"required_status_checks":[{"context":"Independent Review Evidence","integration_id":15368},{"context":"Review Gate Unit Tests","integration_id":15368},{"context":"Juss & Co Site Browser Proof","integration_id":15368},{"context":"Repo Reality / exact-head","integration_id":15368}]}}]});
const delegatedAuthority=()=>({"id":456,"name":"Main Authority Contract","target":"branch","enforcement":"active","conditions":{"ref_name":{"include":["~DEFAULT_BRANCH"],"exclude":[]}},"bypass_actors":[{"actor_type":"User","actor_id":286642846,"bypass_mode":"pull_request"},{"actor_type":"Integration","actor_id":123456,"bypass_mode":"pull_request"}],"rules":[{"type":"pull_request","parameters":{"required_approving_review_count":0,"require_code_owner_review":false,"require_last_push_approval":false,"dismiss_stale_reviews_on_push":true,"required_review_thread_resolution":true,"allowed_merge_methods":["squash"]}}]});
test('isolated founder and FCR PR-only authority preserves independent mandatory checks',()=>{
  assert.equal(rulesetDecision([delegatedSecurity(),delegatedAuthority()],{fcrAppId:delegatedFixtureApp}).ok,true);
  assert.equal(rulesetDecision([delegatedSecurity(),delegatedAuthority()]).ok,false);
  assert.equal(rulesetDecision([delegatedAuthority()],{fcrAppId:delegatedFixtureApp}).ok,false);
  assert.equal(rulesetDecision([delegatedSecurity()]).ok,true);
});
test('delegation rejects unknown actors, always bypass and critical rules in the delegated layer',()=>{
  for(const change of [
    a=>{a.bypass_actors[1].actor_id++;},
    a=>{a.bypass_actors[1].bypass_mode='always';},
    a=>{a.bypass_actors.push({actor_type:'RepositoryRole',actor_id:5,bypass_mode:'pull_request'});},
    a=>{a.rules.push({type:'deletion'});},
  ]){const a=delegatedAuthority();change(a);assert.equal(rulesetDecision([delegatedSecurity(),a],{fcrAppId:delegatedFixtureApp}).ok,false);}
});
test('delegated authority cannot count checks from an untrusted producer or skip thread resolution',()=>{
  const s=delegatedSecurity();s.rules[3].parameters.required_status_checks[0].integration_id=1;
  assert.equal(rulesetDecision([s,delegatedAuthority()],{fcrAppId:delegatedFixtureApp}).ok,false);
  const t=delegatedSecurity();t.rules[2].parameters.required_review_thread_resolution=false;
  assert.equal(rulesetDecision([t,delegatedAuthority()],{fcrAppId:delegatedFixtureApp}).ok,false);
});


import {assertReviewGates} from './verify-independent-review.mjs';
const gatePass={ok:true,errors:[]};
const gateFail={ok:false,errors:['missing evidence']};
test('founder approval cannot clear governance',()=>assert.throws(()=>assertReviewGates(gatePass,gateFail),/FOUNDER_REVIEW=PASS; NATIVE_GOVERNANCE=FAIL: missing evidence/));
test('governance cannot clear founder review',()=>assert.throws(()=>assertReviewGates(gateFail,gatePass),/FOUNDER_REVIEW=FAIL: missing evidence; NATIVE_GOVERNANCE=PASS/));
test('both failures are reported',()=>assert.throws(()=>assertReviewGates(gateFail,gateFail),/FOUNDER_REVIEW=FAIL: missing evidence; NATIVE_GOVERNANCE=FAIL: missing evidence/));
test('both pass',()=>assert.doesNotThrow(()=>assertReviewGates(gatePass,gatePass)));


test('redacted bypass actors are unknown, not proof that configured rules are absent',()=>{
  const redacted=structuredClone(enforcedRule);
  delete redacted.bypass_actors;
  const result=rulesetDecision([redacted]);
  assert.equal(result.ok,true);
  assert.match((result.warnings||[]).join('; '),/UNKNOWN:.*bypass actor readback/);
  assert.doesNotMatch(result.errors.join('; '),/Missing protected PR rule|Required checks are not strict|Missing required systematic review check|does not prevent force pushes and deletion/);
});
test('redacted bypass evidence still reports genuinely absent configured checks and force-push rule',()=>{
  const redacted=structuredClone(enforcedRule);
  delete redacted.bypass_actors;
  redacted.rules=redacted.rules.filter(r=>r.type!=='non_fast_forward');
  redacted.rules.find(r=>r.type==='required_status_checks').parameters.required_status_checks=[];
  const result=rulesetDecision([redacted]);
  assert.equal(result.ok,false);
  assert.match(result.errors.join('; '),/FAIL:.*Missing required systematic review check: Independent Review Evidence/);
  assert.match(result.errors.join('; '),/FAIL:.*Missing configured force-push protection/);
  assert.doesNotMatch(result.errors.join('; '),/Missing configured deletion protection/);
});
test('known broad bypass remains a blocking governance violation',()=>{
  const rule=structuredClone(enforcedRule);
  rule.bypass_actors=[{actor_type:'RepositoryRole',actor_id:5,bypass_mode:'always'}];
  const result=rulesetDecision([rule]);
  assert.equal(result.ok,false);
  assert.match(result.errors.join('; '),/overbroad bypass actors/);
});

test('strict required checks must come from GitHub Actions, not another app',()=>{
  const rule=delegatedSecurity();
  rule.rules[3].parameters.required_status_checks[0].integration_id=1;
  assert.equal(rulesetDecision([rule]).ok,false);
});

test('an unrelated strict rule does not make a lax systematic rule strict',()=>{
  const rule=delegatedSecurity();
  rule.rules[3].parameters.strict_required_status_checks_policy=false;
  const unrelated=delegatedSecurity();
  unrelated.id=124;
  unrelated.rules=unrelated.rules.slice(3);
  unrelated.rules[0].parameters.required_status_checks=[{context:'unrelated',integration_id:15368}];
  assert.equal(rulesetDecision([rule,unrelated]).ok,false);
});


test('ruleset readback prefers optional Administration-read PAT and otherwise uses scoped Actions token',()=>{
  assert.equal(rulesToken({RULESET_READ_TOKEN:'pat',GITHUB_TOKEN:'gha'}),'pat');
  assert.equal(rulesToken({GITHUB_TOKEN:'gha'}),'gha');
  assert.equal(rulesToken({RULESET_READ_TOKEN:'',GITHUB_TOKEN:'gha'}),'gha');
  assert.equal(rulesToken({}),null);
});

test('founder auto-merge press is the founder review signal',()=>{
  const pressed=reviewGateDecision({pull:pr(),reviews:[],expectedHead:H});
  assert.equal(pressed.ok,true);
  assert.equal(pressed.founderReview,'founder-auto-merge');
  assert.equal(pressed.reviewMode,'founder-auto-merge');
  const notEnabled=reviewGateDecision({pull:{...pr(),auto_merge:null},reviews:[],expectedHead:H});
  assert.equal(notEnabled.ok,false);
  assert.match(notEnabled.errors.join(';'),/Missing founder auto-merge authorization/);
  const wrongActor=reviewGateDecision({pull:{...pr(),auto_merge:{enabled_by:{login:'automation[bot]'}}},reviews:[],expectedHead:H});
  assert.equal(wrongActor.ok,false);
  const independent=reviewGateDecision({pull:{...pr(),auto_merge:null},reviews:[approval('independent')],expectedHead:H});
  assert.equal(independent.ok,true);
  assert.equal(independent.reviewMode,'independent-human-exact-head');
});
test('founder auto-merge does not override structural blocks or requested changes',()=>{
  const veto=[{...approval('two'),state:'CHANGES_REQUESTED'},approval('one')];
  assert.equal(reviewGateDecision({pull:pr(),reviews:veto,expectedHead:H}).ok,false);
  assert.equal(reviewGateDecision({pull:{...pr(),draft:true},reviews:[],expectedHead:H}).ok,false);
  assert.equal(reviewGateDecision({pull:{...pr(),state:'closed'},reviews:[],expectedHead:H}).ok,false);
  assert.equal(reviewGateDecision({pull:{...pr(),base:{ref:'dev'}},reviews:[],expectedHead:H}).ok,false);
  assert.equal(reviewGateDecision({pull:{...pr(),head:{sha:OLD}},reviews:[],expectedHead:H}).ok,false);
  assert.equal(reviewGateDecision({pull:pr(),reviews:null,expectedHead:H}).ok,false);
});
test('end-to-end gate accepts provider-confirmed founder auto-merge without a second review',async()=>{
  const api=async url=>({ok:true,json:async()=>{
    if(url.includes('/rulesets?'))return [{id:123,enforcement:'active',target:'branch'}];
    if(url.endsWith('/rulesets/123'))return enforcedRule;
    if(url.includes('/reviews?'))return [];
    if(url.includes('/timeline?'))return [];
    return pr();
  }});
  const env={GITHUB_REPOSITORY:'jussray/jussray',PR_NUMBER:'181',PR_HEAD_SHA:H,GITHUB_TOKEN:'fake',RULESET_READ_TOKEN:'admin-read'};
  const result=await runReviewGate(env,api);
  assert.equal(result.ok,true);
  assert.equal(result.founderReview,'founder-auto-merge');
  assert.equal(result.releaseAuthorized,false);
});

test('workflow passes the repository identity to the trusted checker',()=>{
  const workflow=readFileSync('.github/workflows/independent-review-evidence.yml','utf8');
  assert.match(workflow,/GITHUB_REPOSITORY:\s*\$\{\{\s*github\.repository\s*\}\}/);
  assert.match(workflow,/RULESET_READ_TOKEN:\s*\$\{\{\s*github\.token\s*\}\}/);
  assert.doesNotMatch(workflow,/RULESET_READ_TOKEN:\s*\$\{\{\s*secrets\.RULESET_READ_TOKEN\s*\}\}/);
});

const greenJobs=()=>STANDING_CONTEXTS.map((name,i)=>({name,status:'completed',conclusion:'success',headSha:H,startedAt:'2026-12-30T00:0'+i+':00Z'}));
test('standing authorization passes only on full systematic proof, no press needed',()=>{
  const standing=standingDecision({jobs:greenJobs(),changedFiles:['services.html'],expectedHead:H});
  assert.equal(standing.ok,true);
  const r=reviewGateDecision({pull:{...pr(),auto_merge:null},reviews:[],expectedHead:H,standing});
  assert.equal(r.ok,true);
  assert.equal(r.reviewMode,'standing-authorization-systematic-proof');
  assert.equal(r.founderReview,null);
});
test('standing proof fails closed: missing, pending, failed, skipped, cancelled, stale head',()=>{
  for(const jobs of [greenJobs().slice(1),
    greenJobs().map((j,i)=>i?j:{...j,status:'in_progress',conclusion:null}),
    greenJobs().map((j,i)=>i?j:{...j,conclusion:'failure'}),
    greenJobs().map((j,i)=>i?j:{...j,conclusion:'skipped'}),
    greenJobs().map((j,i)=>i?j:{...j,conclusion:'cancelled'}),
    greenJobs().map(j=>({...j,headSha:OLD}))])
    assert.equal(standingDecision({jobs,changedFiles:['services.html'],expectedHead:H}).ok,false);
  // Latest run governs: an older failure superseded by a newer success passes.
  const rerun=[{...greenJobs()[0],conclusion:'failure',startedAt:'2026-12-29T23:00:00Z'},...greenJobs()];
  assert.equal(standingDecision({jobs:rerun,changedFiles:['services.html'],expectedHead:H}).ok,true);
});
test('standing authorization can never amend its own gate',()=>{
  for(const f of ['.github/workflows/independent-review-evidence.yml','scripts/verify-independent-review.mjs',
    'scripts/verify-independent-review.test.mjs','docs/rulesets/README.md'])
    assert.equal(standingDecision({jobs:greenJobs(),changedFiles:[f],expectedHead:H}).ok,false,f);
  assert.equal(standingDecision({jobs:greenJobs(),changedFiles:[],expectedHead:H}).ok,false);
});
test('standing proof does not override requested changes or structural blocks',()=>{
  const standing=standingDecision({jobs:greenJobs(),changedFiles:['services.html'],expectedHead:H});
  const veto=[{...approval('two'),state:'CHANGES_REQUESTED'}];
  assert.equal(reviewGateDecision({pull:{...pr(),auto_merge:null},reviews:veto,expectedHead:H,standing}).ok,false);
  assert.equal(reviewGateDecision({pull:{...pr(),auto_merge:null,draft:true},reviews:[],expectedHead:H,standing}).ok,false);
});
test('standing evidence polls until other required checks finish, then passes',async()=>{
  let polls=0;
  const api=async url=>({ok:true,json:async()=>{
    if(url.includes('/files?'))return [{filename:'services.html'}];
    if(url.includes('/actions/runs?'))return {workflow_runs:[{id:7,head_sha:H}]};
    if(url.includes('/jobs?')){ polls++;
      return {jobs:greenJobs().map(j=>({name:j.name,status:polls<2?'in_progress':'completed',
        conclusion:polls<2?null:'success',head_sha:H,started_at:j.startedAt}))}; }
    throw new Error(url);
  }});
  const r=await getStandingEvidence({repo:'jussray/jussray',number:208,expectedHead:H,token:'fake',request:api,sleep:async()=>{},attempts:3,intervalMs:0});
  assert.equal(r.ok,true); assert.equal(polls,2);
});
test('end-to-end gate passes on standing proof without founder press',async()=>{
  const api=async url=>({ok:true,json:async()=>{
    if(url.includes('/rulesets?'))return [{id:123,enforcement:'active',target:'branch'}];
    if(url.endsWith('/rulesets/123'))return enforcedRule;
    if(url.includes('/reviews?'))return [];
    if(url.includes('/files?'))return [{filename:'services.html'}];
    if(url.includes('/actions/runs?'))return {workflow_runs:[{id:7,head_sha:H}]};
    if(url.includes('/jobs?'))return {jobs:greenJobs().map(j=>({name:j.name,status:'completed',conclusion:'success',head_sha:H,started_at:j.startedAt}))};
    return {...pr(),auto_merge:null};
  }});
  const env={GITHUB_REPOSITORY:'jussray/jussray',PR_NUMBER:'208',PR_HEAD_SHA:H,GITHUB_TOKEN:'fake',STANDING_POLL_ATTEMPTS:'1'};
  const result=await runReviewGate(env,api);
  assert.equal(result.ok,true);
  assert.equal(result.reviewMode,'standing-authorization-systematic-proof');
  assert.equal(result.releaseAuthorized,false);
});
