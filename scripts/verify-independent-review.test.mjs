import test from 'node:test';
import assert from 'node:assert/strict';
import {founderDecision,getFounderEvidence,reviewDecision,rulesetDecision,getReviewEvidence,getRulesEvidence,runReviewGate} from './verify-independent-review.mjs';

const H='a'.repeat(40),OLD='b'.repeat(40);
const pr=()=>({state:'open',draft:false,user:{login:'jussray'},head:{sha:H},base:{ref:'main'}});
const approval=(login,sha=H,date='2026-10-15T23:00:00Z')=>({
  user:{login,type:'User'},state:'APPROVED',commit_id:sha,submitted_at:date,
});
const decide=(reviews,pull=pr())=>reviewDecision({pull,reviews,expectedHead:H});

test('requires an independent human approval on the exact current head',()=>{
  const result=decide([]);
  assert.equal(result.ok,false);
  assert.equal(result.approvedCount,0);
  assert.match(result.errors.join(';'),/Missing independent human approval on exact head/);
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
  const env={GITHUB_REPOSITORY:'jussray/jussray',PR_NUMBER:'28',PR_HEAD_SHA:H,GITHUB_TOKEN:'fake'};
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
const founder=(signals)=>({signals,headPushedAt:PUSH});
test('founder /approve comment in the GitHub UI on the exact head passes the gate',()=>{
  const r=reviewDecision({pull:pr(),reviews:[],expectedHead:H,founder:founder([sig('comment','2026-11-09T12:05:00Z',{body:'/approve '+H.slice(0,7)})])});
  assert.equal(r.ok,true);
  assert.equal(r.founderReview,'founder-approve-comment');
  assert.equal(r.reviewMode,'founder-review-exact-head');
});
test('founder enabling auto-merge after the head push passes; disabling withdraws it',()=>{
  assert.equal(founderDecision({signals:[sig('auto_merge_enabled','2026-11-09T12:05:00Z')],expectedHead:H,headPushedAt:PUSH}).via,'founder-auto-merge');
  assert.equal(founderDecision({signals:[sig('auto_merge_enabled','2026-11-09T12:05:00Z'),sig('auto_merge_disabled','2026-11-09T12:06:00Z')],expectedHead:H,headPushedAt:PUSH}).ok,false);
});
test('auto-merge or approval given before the head was pushed does not carry to the new head',()=>{
  assert.equal(founderDecision({signals:[sig('auto_merge_enabled','2026-11-09T11:00:00Z')],expectedHead:H,headPushedAt:PUSH}).ok,false);
  assert.equal(founderDecision({signals:[sig('comment','2026-11-09T11:00:00Z',{body:'/approve '+H.slice(0,7)})],expectedHead:H,headPushedAt:PUSH}).ok,false);
});
test('agent or app actions never count as the founder review, even from the founder account',()=>{
  for (const viaApp of ['claude','chatgpt-codex-connector',undefined]) {
    assert.equal(founderDecision({signals:[sig('comment','2026-11-09T12:05:00Z',{viaApp,body:'/approve '+H.slice(0,7)})],expectedHead:H,headPushedAt:PUSH}).ok,false);
    assert.equal(founderDecision({signals:[sig('auto_merge_enabled','2026-11-09T12:05:00Z',{viaApp})],expectedHead:H,headPushedAt:PUSH}).ok,false);
  }
});
test('wrong sha, wrong person, short sha or missing push time fail closed',()=>{
  const at='2026-11-09T12:05:00Z';
  assert.equal(founderDecision({signals:[sig('comment',at,{body:'/approve '+OLD.slice(0,7)})],expectedHead:H,headPushedAt:PUSH}).ok,false);
  assert.equal(founderDecision({signals:[sig('comment',at,{login:'someone',body:'/approve '+H.slice(0,7)})],expectedHead:H,headPushedAt:PUSH}).ok,false);
  assert.equal(founderDecision({signals:[sig('comment',at,{body:'/approve '+H.slice(0,6)})],expectedHead:H,headPushedAt:PUSH}).ok,false);
  assert.equal(founderDecision({signals:[sig('comment',at,{body:'/approve '+H.slice(0,7)})],expectedHead:H,headPushedAt:null}).ok,false);
});
test('requested changes from another reviewer still block a founder review',()=>{
  const r=reviewDecision({pull:pr(),reviews:[{...approval('two'),state:'CHANGES_REQUESTED'}],expectedHead:H,founder:founder([sig('auto_merge_enabled','2026-11-09T12:05:00Z')])});
  assert.equal(r.ok,false);
});
test('timeline reader keeps app attribution and takes the head push time from its first PR run',async()=>{
  const api=async url=>({ok:true,json:async()=>url.includes('/timeline?')?[
    {event:'commented',user:{login:'jussray'},performed_via_github_app:null,created_at:'2026-11-09T12:05:00Z',body:'/approve aaaaaaa'},
    {event:'commented',user:{login:'jussray'},performed_via_github_app:{slug:'claude'},created_at:'2026-11-09T12:06:00Z',body:'/approve aaaaaaa'},
    {event:'auto_merge_enabled',actor:{login:'jussray'},created_at:'2026-11-09T12:07:00Z'},
    {event:'labeled',actor:{login:'jussray'},created_at:'2026-11-09T12:08:00Z'},
  ]:{workflow_runs:[{created_at:'2026-11-09T12:01:00Z'},{created_at:PUSH}]}});
  const e=await getFounderEvidence({repo:'jussray/jussray',number:9,sha:H,token:'t',request:api});
  assert.deepEqual(e.signals.map(x=>[x.kind,x.viaApp]),[['comment',null],['comment','claude'],['auto_merge_enabled',undefined]]);
  assert.equal(e.headPushedAt,'2026-11-09T12:00:00.000Z');
  assert.ok(e.unknownEvents.includes('labeled'));
});

test('squash and rebase auto-merge events count as enabling auto-merge (observed on PR #74)',async()=>{
  const api=async url=>({ok:true,json:async()=>url.includes('/timeline?')?[
    {event:'auto_squash_enabled',actor:{login:'jussray'},performed_via_github_app:null,created_at:'2026-11-09T12:05:00Z'},
    {event:'auto_rebase_enabled',actor:{login:'jussray'},performed_via_github_app:null,created_at:'2026-11-09T12:06:00Z'},
  ]:{workflow_runs:[{created_at:PUSH}]}});
  const e=await getFounderEvidence({repo:'jussray/jussray',number:74,sha:H,token:'t',request:api});
  assert.deepEqual(e.signals.map(x=>x.kind),['auto_merge_enabled','auto_merge_enabled']);
  assert.equal(founderDecision({...e,expectedHead:H}).via,'founder-auto-merge');
  const disabled=async url=>({ok:true,json:async()=>url.includes('/timeline?')?[
    {event:'AUTO_SQUASH_ENABLED',actor:{login:'jussray'},performed_via_github_app:null,created_at:'2026-11-09T12:05:00Z'},
    {event:'AUTO_REBASE_DISABLED',actor:{login:'jussray'},performed_via_github_app:null,created_at:'2026-11-09T12:06:00Z'},
  ]:{workflow_runs:[{created_at:PUSH}]}});
  const withdrawn=await getFounderEvidence({repo:'jussray/jussray',number:74,sha:H,token:'t',request:disabled});
  assert.deepEqual(withdrawn.signals.map(x=>x.kind),['auto_merge_enabled','auto_merge_disabled']);
  assert.equal(founderDecision({...withdrawn,expectedHead:H}).ok,false);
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
    const env={GITHUB_REPOSITORY:'jussray/jussray',PR_NUMBER:'88',PR_HEAD_SHA:H,GITHUB_TOKEN:'fake'};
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
  assert.equal(result.ok,false);
  assert.match(result.errors.join('; '),/UNKNOWN:.*bypass actor readback/);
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


// Exercise the actual workflow shell with a deterministic gh stub; no real API writes.
import {readFileSync as readFounderRerunWorkflow} from 'node:fs';
import {spawnSync as spawnFounderRerun} from 'node:child_process';
const founderRerunSource=readFounderRerunWorkflow(new URL('../.github/workflows/founder-review-rerun.yml',import.meta.url),'utf8');
const founderRerunShell=founderRerunSource.match(/^\s{8}run: \|\r?\n((?: {10}[^\n]*\n?)+)/m)?.[1]?.replace(/^ {10}/gm,'');
assert.ok(founderRerunShell,'Missing founder review rerun shell');
function executeFounderRerun({headValue='a'.repeat(40),runValue='123',rerunStatus='0',apiStatus='0',approvalComment='/approve '+'a'.repeat(40)}={}) {
  const stub='gh() { if [[ "$1" == api ]]; then if [[ "$2" == */pulls/7 ]]; then printf "%s\\n" "$HEAD_VALUE"; return "$API_STATUS"; fi; printf "%s\\n" "$RUN_VALUE"; return 0; fi; if [[ "$1" == run && "$2" == rerun && "$3" == 123 ]]; then return "$RERUN_STATUS"; fi; return 99; }\n';
  return spawnFounderRerun('bash',['-e','-c',stub+founderRerunShell],{encoding:'utf8',env:{...process.env,REPO:'fixture/repo',PR:'7',HEAD_VALUE:headValue,RUN_VALUE:runValue,RERUN_STATUS:rerunStatus,API_STATUS:apiStatus,APPROVAL_COMMENT:approvalComment}});
}
test('founder rerun: missing exact-head run fails',()=>assert.notEqual(executeFounderRerun({runValue:''}).status,0));
test('founder rerun: provider rerun rejection fails',()=>assert.notEqual(executeFounderRerun({rerunStatus:'1'}).status,0));
test('founder rerun: malformed current head fails',()=>assert.notEqual(executeFounderRerun({headValue:'invalid'}).status,0));
test('founder rerun: malformed run ID fails',()=>assert.notEqual(executeFounderRerun({runValue:'invalid'}).status,0));
test('founder rerun: failed PR read fails',()=>assert.notEqual(executeFounderRerun({apiStatus:'1'}).status,0));
test('founder rerun: accepted rerun succeeds without claiming review passed',()=>{const r=executeFounderRerun();assert.equal(r.status,0);assert.match(r.stdout,/outcome pending/);});

 
// Re-read the exact head immediately before dispatch. Only fixture files and stub
// responses are used; the approval event and native review policy are unchanged.
import {mkdtempSync as mkRerunTemp,existsSync as rerunExists,rmSync as rmRerunTemp} from 'node:fs';
import {tmpdir as rerunTmpdir} from 'node:os';
import {join as rerunJoin} from 'node:path';
function executeRerunRace({secondHead='a'.repeat(40),runId='123',secondStatus='0'}={}) {
  const dir=mkRerunTemp(rerunJoin(rerunTmpdir(),'founder-rerun-'));
  const state=rerunJoin(dir,'state'),dispatched=rerunJoin(dir,'dispatch');
  const stub=[
    'gh() {',
    '  if [[ "$1" == api ]]; then',
    '    if [[ "$2" == */pulls/7 ]]; then',
    '      if [[ -f "$STATE" ]]; then printf "%s\\n" "$SECOND_HEAD"; return "$SECOND_STATUS"; fi',
    '      touch "$STATE"; printf "%s\\n" "$FIRST_HEAD"; return 0',
    '    fi',
    '    printf "%s\\n" "$RUN_ID"; return 0',
    '  fi',
    '  if [[ "$1" == run && "$2" == rerun ]]; then touch "$DISPATCH"; return 0; fi',
    '  return 99',
    '}',
    ''
  ].join('\n');
  try {
    const r=spawnFounderRerun('bash',['-c',stub+founderRerunShell],{encoding:'utf8',env:{...process.env,REPO:'fixture/repo',PR:'7',STATE:state,DISPATCH:dispatched,FIRST_HEAD:'a'.repeat(40),SECOND_HEAD:secondHead,SECOND_STATUS:secondStatus,RUN_ID:runId,APPROVAL_COMMENT:'/approve '+'a'.repeat(40)}});
    return {status:r.status,dispatched:rerunExists(dispatched)};
  } finally {rmRerunTemp(dir,{recursive:true,force:true});}
}
for (const [name,fixture,allowed] of [
  ['stable head',{},true],
  ['moved head',{secondHead:'b'.repeat(40)},false],
  ['invalid second head',{secondHead:'invalid'},false],
  ['failed second read',{secondStatus:'1'},false],
  ['zero run ID',{runId:'0'},false],
  ['missing run ID',{runId:''},false],
]) {
  test('founder rerun race: '+name,()=>{
    const result=executeRerunRace(fixture);
    assert.equal(result.status===0,allowed);
    assert.equal(result.dispatched,allowed);
  });
}

test('founder rerun: only current-head approval commands can request a rerun',()=>{
  for (const [approvalComment,allowed] of [
    ['/approve '+'a'.repeat(40),true],
    ['/approve aaaaaaa',true],
    ['/APPROVE AAAAAAA',true],
    ['/approve bbbbbbb',false],
    ['/approvejunk aaaaaaa',false],
    ['/approve',false],
    ['/approve '+'a'.repeat(41),false],
    ['/approve aaaaaaaZ',false],
    ['/approve aaaaaaa\nreview note',true],
  ]) {
    const result=executeFounderRerun({approvalComment});
    assert.equal(result.status===0,allowed);
    assert.equal(result.stdout.includes('outcome pending'),allowed);
  }
});

 
// Run the actual jq selector against synthetic provider responses.
function executeRerunBinding(runs) {
  const stub = [
    'gh() {',
    '  if [[ "$1" == api ]]; then',
    '    if [[ "$2" == */pulls/7 ]]; then printf "%s\\n" "$HEAD_VALUE"; return 0; fi',
    '    printf "%s\\n" "$RUNS_JSON" | jq -r "$4"; return $?;',
    '  fi',
    '  if [[ "$1" == run && "$2" == rerun ]]; then printf "dispatched:%s\\n" "$3"; return 0; fi',
    '  return 99;',
    '}',
    ''
  ].join('\n');
  return spawnFounderRerun('bash',['-c',stub+founderRerunShell],{encoding:'utf8',env:{...process.env,REPO:'fixture/repo',PR:'7',HEAD_VALUE:'a'.repeat(40),APPROVAL_COMMENT:'/approve '+'a'.repeat(40),RUNS_JSON:JSON.stringify({workflow_runs:runs})}});
}
const boundRun=(id,number=7,head='a'.repeat(40),event='pull_request')=>({id,event,head_sha:head,pull_requests:[{number,head:{sha:head}}]});
test('founder rerun binding: skips another PR with identical SHA',()=>{const r=executeRerunBinding([boundRun(456,8),boundRun(123)]);assert.equal(r.status,0);assert.match(r.stdout,/dispatched:123\b/);assert.doesNotMatch(r.stdout,/dispatched:456\b/);});
test('founder rerun binding: rejects only foreign PRs or missing associations',()=>{for(const runs of [[boundRun(456,8)],[{...boundRun(456),pull_requests:[]}],[{...boundRun(456),pull_requests:undefined}]]){const r=executeRerunBinding(runs);assert.notEqual(r.status,0);assert.doesNotMatch(r.stdout,/dispatched:/);}});
test('founder rerun binding: rejects wrong event or mismatched head',()=>{for(const runs of [[boundRun(456,7,'b'.repeat(40))],[boundRun(456,7,'a'.repeat(40),'push')],[{...boundRun(456),pull_requests:[{number:7,head:{sha:'b'.repeat(40)}}]}]]){const r=executeRerunBinding(runs);assert.notEqual(r.status,0);assert.doesNotMatch(r.stdout,/dispatched:/);}});
test('founder rerun binding: accepts matching PR and head',()=>{const r=executeRerunBinding([boundRun(123)]);assert.equal(r.status,0);assert.match(r.stdout,/dispatched:123\b/);});
