// Read-only native GitHub observations for a trusted-main classifier. Never writes a status.
import {pathToFileURL} from 'node:url';
import {premerge,PROOFS} from './phase-release-contract.mjs';
const REPO='jussray/jussray',API='https://api.github.com/repos/'+REPO;
const SHA=/^[a-f0-9]{40}$/;
const jobs=new Set(PROOFS.filter(p=>p[1]===15368).map(p=>p[0]));
const same=(a,b)=>a.pr===b.pr&&a.headSha===b.headSha&&a.baseSha===b.baseSha&&a.mainSha===b.mainSha&&a.changedFiles===b.changedFiles;
function validSha(v){return typeof v==='string'&&SHA.test(v)&&v!=='0'.repeat(40);}
export function createReadOnlyApi(token,fetchImpl=globalThis.fetch){
  if(typeof token!=='string'||!token)throw Error('API READ AUTHORIZATION UNAVAILABLE');
  return async path=>{
    if(typeof path!=='string'||!path.startsWith('/')||path.startsWith('//')||path.includes('..')||path.includes('\\'))throw Error('UNEXPECTED API PATH');
    let response;try{response=await fetchImpl(API+path,{method:'GET',redirect:'error',signal:AbortSignal.timeout(10000),headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'jussco-phase-readback'}});}catch{throw Error('PROVIDER READ UNAVAILABLE');}
    if(!response.ok)throw Error('PROVIDER READ FAILED HTTP '+response.status);
    try{return await response.json();}catch{throw Error('PROVIDER RESPONSE INVALID');}
  };
}
async function snapshot(api,pr,expectedHead,expectedBase){
  const [p,m]=await Promise.all([api('/pulls/'+pr),api('/git/ref/heads/main')]);
  if(p?.number!==pr||p.state!=='open'||p.base?.ref!=='main'||p.base?.repo?.full_name!==REPO||p.head?.repo?.full_name!==REPO||
     p.head?.sha!==expectedHead||p.base?.sha!==expectedBase||m?.ref!=='refs/heads/main'||m.object?.sha!==expectedBase||
     !Number.isSafeInteger(p.changed_files)||p.changed_files<1||p.changed_files>3000)throw Error('PR OR MAIN DRIFT / UNTRUSTED DIFF');
  return {pr,headSha:p.head.sha,baseSha:p.base.sha,mainSha:m.object.sha,changedFiles:p.changed_files};
}
async function filesFor(api,s){
  const all=[];
  for(let page=1;page<=30&&all.length<s.changedFiles;page++){
    const a=await api('/pulls/'+s.pr+'/files?per_page=100&page='+page);
    if(!Array.isArray(a)||a.length!==Math.min(100,s.changedFiles-all.length))throw Error('INCOMPLETE PR FILE LIST');
    all.push(...a.map(f=>f&&({filename:f.filename,status:f.status,...(f.previous_filename!==undefined?{previous_filename:f.previous_filename}:{})})));
  }
  if(all.length!==s.changedFiles)throw Error('INCOMPLETE PR FILE LIST');
  return all;
}
async function runsFor(api,s){
  const all=[];let total;
  for(let page=1;page<=20;page++){
    const a=await api('/commits/'+s.headSha+'/check-runs?filter=all&per_page=100&page='+page);
    if(!Number.isSafeInteger(a?.total_count)||a.total_count<0||a.total_count>2000||!Array.isArray(a.check_runs)||a.total_count!==(total??a.total_count))throw Error('INCOMPLETE CHECK LIST');
    total=a.total_count;
    if(a.check_runs.length!==Math.min(100,total-all.length))throw Error('INCOMPLETE CHECK LIST');
    all.push(...a.check_runs.map(c=>c&&({id:c.id,name:c.name,head_sha:c.head_sha,app:{id:c.app?.id},status:c.status,conclusion:c.conclusion,details_url:c.details_url})));
    if(all.length===total)break;
  }
  if(all.length!==total||new Set(all.filter(Boolean).map(c=>c.id)).size!==all.length||all.some(c=>!c||c.head_sha!==s.headSha))throw Error('INCOMPLETE OR UNBOUND CHECK LIST');
  return all;
}
function parseActionsLink(url){
  let u;try{u=new URL(url);}catch{throw Error('UNBOUND ACTIONS DETAILS LINK');}
  const m=u.pathname.match(/^\/jussray\/jussray\/actions\/runs\/([1-9][0-9]*)\/job\/([1-9][0-9]*)$/);
  if(u.origin!=='https://github.com'||u.username||u.password||u.search||u.hash||!m||!m.slice(1).every(v=>Number.isSafeInteger(Number(v))))throw Error('UNBOUND ACTIONS DETAILS LINK');
  return [Number(m[1]),Number(m[2])];
}
async function bindActions(api,s,checks){
  const runs=new Map;
  for(const c of checks){
    if(c.app.id!==15368||!jobs.has(c.name))continue;
    const [runId,jobId]=parseActionsLink(c.details_url);
    if(!runs.has(runId))runs.set(runId,await api('/actions/runs/'+runId));
    const r=runs.get(runId),j=await api('/actions/jobs/'+jobId);
    if(r?.id!==runId||(r.event!=='pull_request'&&!(c.name==='Review Gate Unit Tests'&&r.event==='pull_request_review'))||r.head_sha!==s.headSha||r.repository?.full_name!==REPO||r.head_repository?.full_name!==REPO||!Number.isSafeInteger(r.workflow_id)||
       j?.id!==jobId||j.run_id!==runId||j.head_sha!==s.headSha||j.name!==c.name||j.status!==c.status||j.conclusion!==c.conclusion||
       j.check_run_url!==API+'/check-runs/'+c.id)throw Error('UNBOUND ACTIONS CHECK PROVENANCE');
    c.workflowId=r.workflow_id;
  }
  return checks;
}
export async function collectPhase({api,pr,expectedHead,expectedBase}){
  if(typeof api!=='function'||!Number.isSafeInteger(pr)||pr<1||!validSha(expectedHead)||!validSha(expectedBase))throw Error('EXACT PR EXPECTATION REQUIRED');
  const before=await snapshot(api,pr,expectedHead,expectedBase);
  const [files,runs]=await Promise.all([filesFor(api,before),runsFor(api,before)]);
  const checks=await bindActions(api,before,runs);
  const after=await snapshot(api,pr,expectedHead,expectedBase);
  if(!same(before,after))throw Error('FINAL PR OR MAIN DRIFT');
  return premerge({repository:REPO,...before,complete:true,files,checkRuns:checks,readback:after});
}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export async function waitForPhase(input,{attempts=6,intervalMs=30000,pause=sleep}={}){
  if(!Number.isSafeInteger(attempts)||attempts<1||attempts>10||!Number.isSafeInteger(intervalMs)||intervalMs<0||intervalMs>60000)throw Error('INVALID POLL LIMIT');
  for(let i=1;i<=attempts;i++){
    const result=await collectPhase(input);
    if(result.state==='CLASSIFICATION_PASSED'||!/^CHECK_(MISSING|PENDING):/.test(result.reason)||i===attempts)return result;
    await pause(intervalMs);
  }
  throw Error('UNREACHABLE POLL STATE');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try {
    if(process.env.GITHUB_REPOSITORY!==REPO)throw Error('REPOSITORY SCOPE MISMATCH');
    const r=await waitForPhase({api:createReadOnlyApi(process.env.GITHUB_TOKEN),pr:Number(process.env.PR_NUMBER),expectedHead:process.env.PHASE_EXPECTED_HEAD,expectedBase:process.env.PHASE_EXPECTED_BASE});
    // The public summary contains a result, never raw provider responses or user data.
    console.log(JSON.stringify({state:r.state,headSha:process.env.PHASE_EXPECTED_HEAD,baseSha:process.env.PHASE_EXPECTED_BASE,reason:r.reason?.split(':')[0]??null,gameWorker:r.gameWorker??null,nativePolicyClearance:r.nativePolicyClearance??null,mergeAuthorized:false,releaseAuthorized:false}));
    if(r.state!=='CLASSIFICATION_PASSED')process.exitCode=1;
  } catch(error){console.error('PHASE PROOF BLOCKED: '+String(error?.message||'UNAVAILABLE').slice(0,160));process.exitCode=1;}
}
