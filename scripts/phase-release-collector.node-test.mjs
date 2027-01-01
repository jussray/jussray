import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {collectPhase,createReadOnlyApi,waitForPhase} from './phase-release-collector.mjs';
import {PROOFS,GAME_PROOF} from './phase-release-contract.mjs';
const REPO='jussray/jussray',API='https://api.github.com/repos/'+REPO;
const head='9793495ac217125eaf52839e9dd1f392e505a7fc',main='e0e16a766a5222e5bf2e4ee5494b3dfd87c70de6',pr=205;
const params={pr,expectedHead:head,expectedBase:main};
function fixture({files=[{filename:'site/index.html',status:'modified'}],missingName=null,wrongWorkflow=false,wrongJob=false,headDrift=false,partial=false,wrongLink=false,game=false,completeOnRetry=false,wrongEvent=false,reviewEvent=false}={}){
 const calls=[];let snapshots=0,checkReads=0;
 const entries=[...PROOFS,...(game?[GAME_PROOF]:[])].map(([name,app,workflowId],i)=>{
  const runId=1000+i,jobId=2000+i,id=3000+i;
  const check={name,app:{id:app},id,head_sha:head,status:'completed',conclusion:'success',details_url:'https://github.com/'+REPO+'/actions/runs/'+runId+'/job/'+jobId};
  const run={id:runId,event:wrongEvent&&name==='verify'?'push':reviewEvent&&name==='Review Gate Unit Tests'?'pull_request_review':'pull_request',head_sha:head,repository:{full_name:REPO},head_repository:{full_name:REPO},workflow_id:wrongWorkflow&&name==='verify'?385959332:workflowId};
  const job={id:jobId,run_id:runId,head_sha:head,name,status:check.status,conclusion:check.conclusion,check_run_url:API+'/check-runs/'+id};
  if(wrongJob&&name==='verify')job.check_run_url=API+'/check-runs/999999';
  if(wrongLink&&name==='verify')check.details_url='https://example.invalid/'+REPO+'/actions/runs/'+runId+'/job/'+jobId;
  return {check,job,run};
 });
 const api=async path=>{
  calls.push(path);
  if(path==='/pulls/'+pr){snapshots++;return {number:pr,state:'open',head:{sha:headDrift&&snapshots>1?'1'.repeat(40):head,repo:{full_name:REPO}},base:{ref:'main',sha:main,repo:{full_name:REPO}},changed_files:files.length};}
  if(path==='/git/ref/heads/main')return {ref:'refs/heads/main',object:{sha:main}};
  if(path.startsWith('/pulls/'+pr+'/files?')){const page=Number(path.match(/&page=(\d+)$/)[1]);return files.slice((page-1)*100,page*100).slice(0,partial?0:100);}
  if(path.startsWith('/commits/'+head+'/check-runs?')){checkReads++;const selected=entries.filter(e=>e.check.name!==missingName||(completeOnRetry&&checkReads>1));return {total_count:selected.length,check_runs:selected.map(e=>e.check)};}
  if(path.startsWith('/actions/runs/'))return entries.find(e=>path.endsWith('/'+e.run.id))?.run;
  if(path.startsWith('/actions/jobs/'))return entries.find(e=>path.endsWith('/'+e.job.id))?.job;
  throw Error('UNEXPECTED FIXTURE GET');
 };
 return {api,calls};
}
test('native-shape collector verifies exact run/job/check binding and re-reads PR and main',async()=>{
 const f=fixture(),r=await collectPhase({...params,api:f.api});
 assert.equal(r.state,'CLASSIFICATION_PASSED');
 assert.equal(f.calls.filter(x=>x==='/pulls/'+pr).length,2);
 assert.equal(f.calls.filter(x=>x==='/git/ref/heads/main').length,2);
 assert.equal(r.mergeAuthorized,false);assert.equal(r.releaseAuthorized,false);
});
test('wrong workflow generic verify stays blocked; wrong job or offsite details URL cannot bind',async()=>{
 const f=fixture({wrongWorkflow:true});
 assert.equal((await collectPhase({...params,api:f.api})).reason,'CHECK_MISSING:verify');
 for(const opt of [{wrongJob:true},{wrongLink:true}])await assert.rejects(collectPhase({...params,api:fixture(opt).api}),/UNBOUND ACTIONS/);
});
test('complete pagination for 101 game paths and actual game proof; partial file response blocks',async()=>{
 const files=Array.from({length:101},(_,i)=>({filename:'site/games/fixture-'+i+'.js',status:'modified'}));
 const f=fixture({files,game:true});
 const r=await collectPhase({...params,api:f.api});
 assert.equal(r.state,'CLASSIFICATION_PASSED');assert.equal(r.gameWorker,'EXACT_CHECK_SUCCESS');assert.ok(f.calls.some(x=>x.includes('files?per_page=100&page=2')));
 await assert.rejects(collectPhase({...params,api:fixture({files,game:true,partial:true}).api}),/INCOMPLETE PR FILE/);
});
test('main or PR drift stops before claiming exact evidence',async()=>{
 await assert.rejects(collectPhase({...params,api:fixture({headDrift:true}).api}),/PR OR MAIN DRIFT/);
});
test('polls only bounded missing/pending work; native missing is never success',async()=>{
 const f=fixture({missingName:'Workers Builds: jussray',completeOnRetry:true});let sleeps=0;
 const r=await waitForPhase({...params,api:f.api},{attempts:2,intervalMs:0,pause:async()=>{sleeps++}});
 assert.equal(r.state,'CLASSIFICATION_PASSED');assert.equal(sleeps,1);
 const n=fixture({missingName:'Workers Builds: jussray'});const b=await waitForPhase({...params,api:n.api},{attempts:2,intervalMs:0,pause:async()=>{}});
 assert.equal(b.reason,'CHECK_MISSING:Workers Builds: jussray');
});
test('GET-only API rejects arbitrary host/redirect and sanitizes errors',async()=>{
 let seen;
 const api=createReadOnlyApi('fixture-not-a-real-credential',async(url,options)=>{seen={url,options};return {ok:true,json:async()=>({ok:true})};});
 assert.deepEqual(await api('/pulls/1'),{ok:true});assert.equal(seen.url,API+'/pulls/1');assert.equal(seen.options.method,'GET');assert.equal(seen.options.redirect,'error');
 await assert.rejects(api('//example.invalid'),/UNEXPECTED API PATH/);
 const bad=createReadOnlyApi('fixture',async()=>({ok:false,status:401}));await assert.rejects(bad('/pulls/1'),/PROVIDER READ FAILED HTTP 401/);
 const malformed=createReadOnlyApi('fixture',async()=>({ok:true,json:async()=>{throw Error('sample-sensitive-data');}}));
 await assert.rejects(malformed('/pulls/1'),e=>e.message==='PROVIDER RESPONSE INVALID');
});
test('stage one leaves phase collector unmounted until trusted main, preserves independent review and executes source tests',()=>{
 const w=readFileSync(new URL('../.github/workflows/independent-review-evidence.yml',import.meta.url),'utf8');
 assert.doesNotMatch(w,/name: Phase-aware premerge proof/);
 assert.match(w,/name: Independent Review Evidence/);assert.match(w,/ref: main/);
 assert.match(w,/Require current-head founder review or independent human approval/);
 assert.match(w,/node scripts\/verify-independent-review.mjs/);assert.doesNotMatch(w,/pull_request_target/);
 const r=readFileSync(new URL('../.github/workflows/repo-reality.yml',import.meta.url),'utf8');assert.match(r,/node --test scripts\/phase-release-contract.node-test.mjs scripts\/phase-release-collector.node-test.mjs/);
 const qr=readFileSync(new URL('../.github/workflows/qr-proof.yml',import.meta.url),'utf8');assert.match(qr,/push:\n    branches: \[main, feat\/scan-jussco-qr-assets-20261019\]\n    paths: \['site\/assets\/qr\/\*\*','site\/data\/qr-links.json','site\/index.html','scripts\/verify-qr.mjs','\.github\/workflows\/qr-proof.yml'\]\n  pull_request:\n    branches: \[main\]\npermissions:/);assert.match(qr,/run: node scripts\/verify-qr.mjs/);
});

test('an Actions check from a non-PR push is not equivalent to the premerge workflow event',async()=>{
 await assert.rejects(collectPhase({...params,api:fixture({wrongEvent:true}).api}),/UNBOUND ACTIONS/);
 assert.equal((await collectPhase({...params,api:fixture({reviewEvent:true}).api})).state,'CLASSIFICATION_PASSED');
});
