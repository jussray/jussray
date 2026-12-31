// Read-only policy classification. These observations do not authorize merges, settings changes or releases.
// Provider paths reflect reviewed native trigger scope; re-attest provider configuration before any ruleset transition.
const REPO='jussray/jussray';
const SHA=/^[0-9a-f]{40}$/;
const COMPANY=new Set([
'site/index.html','site/support.html','site/contact.html','site/founder.html','site/products.html','site/portfolio.html','site/services.html','site/llms.txt','site/sitemap.xml',
'site/assets/home-world.css','tests/company-page-defects.test.mjs','site/assets/company-hub-nav.css','site/assets/company-support-guide.css','site/assets/company-support-guide.mjs','tests/public-feedback.test.mjs'
]);
const GOVERNANCE=new Set(['.github/workflows/independent-review-evidence.yml','.github/workflows/repo-reality.yml','.github/workflows/qr-proof.yml','scripts/phase-release-contract.mjs','scripts/phase-release-contract.node-test.mjs','scripts/phase-release-collector.mjs','scripts/phase-release-collector.node-test.mjs','scripts/verify-site.mjs','.github/dependabot.yml']);
const GAME_TEST=new Set(['scripts/games-public-discovery.test.mjs','scripts/wrangler-games-preview.test.mjs']);
export const PROOFS=Object.freeze([
['Juss & Co Site Browser Proof',15368,371663681],['Repo Reality / exact-head',15368,396189841],['receipts',15368,406340963],['Review Gate Unit Tests',15368,386277709],['qr-assets',15368,390096529],['Historical workflow job observation',15368,396189841],['verify',15368,359888389],['Workers Builds: jussray',85455,null],['Workers Builds: jussco-public-aliases-v2',85455,null],['GitGuardian Security Checks',46505,null]
].map(Object.freeze));
export const GAME_PROOF=Object.freeze(['Workers Builds: jussco-games',85455,null]);
function sha(x){return typeof x==='string'&&SHA.test(x)&&x!=='0'.repeat(40)}
function pathValid(s){return typeof s==='string'&&s.length<=1024&&!s.startsWith('/')&&!s.includes('\\')&&!s.includes('\0')&&s.split('/').every(x=>x&&x!=='.'&&x!=='..');}
function classify(path){
 if(COMPANY.has(path))return 'company';
 if(path.startsWith('site/games/')||path==='wrangler.games.jsonc')return 'games-provider';
 if(GAME_TEST.has(path))return 'games-tests';
 if(path==='workers/public-evidence.mjs'||path==='wrangler.evidence.jsonc'||path==='tests/public-evidence-cache.test.mjs')return 'public-evidence';
 if(GOVERNANCE.has(path))return 'governance';
 if(path==='docs/AGENT_LOG.md')return 'ledger';
 return null;
}
export function premerge(input){
 const blocked=reason=>({state:'BLOCKED',reason,mergeAuthorized:false,releaseAuthorized:false});
 const {repository,pr,headSha,baseSha,mainSha,complete,files,checkRuns,readback}=input||{};
 if(repository!==REPO||!Number.isSafeInteger(pr)||pr<1||!sha(headSha)||!sha(baseSha)||!sha(mainSha)||baseSha!==mainSha)return blocked('IDENTITY_OR_FRESHNESS');
 if(!readback||readback.pr!==pr||readback.headSha!==headSha||readback.baseSha!==baseSha||readback.mainSha!==mainSha)return blocked('FINAL_READBACK_DRIFT');
 if(complete!==true||!Array.isArray(files)||files.length===0||!Array.isArray(checkRuns))return blocked('INCOMPLETE_PROVIDER_EVIDENCE');
 if(files.some(f=>!f||typeof f.filename!=='string')||!Number.isSafeInteger(input.changedFiles)||files.length!==input.changedFiles||new Set(files.map(f=>f.filename)).size!==files.length)return blocked('INCOMPLETE_OR_DUPLICATE_PATHS');
 let lanes=new Set,paths=new Set;
 for(const f of files){
  if(!f||!['added','modified','removed','renamed','copied','changed'].includes(f.status))return blocked('UNKNOWN_DIFF_STATUS');
  if(['renamed','copied'].includes(f.status)&&!pathValid(f.previous_filename))return blocked('RENAME_SOURCE_MISSING');
  for(const p of [f.filename,f.previous_filename].filter(x=>x!==undefined)){
   if(!pathValid(p))return blocked('UNSAFE_PATH');
   const lane=classify(p);if(!lane)return blocked('UNMAPPED_CHANGED_PATH:'+p);
   lanes.add(lane);paths.add(p);
  }
 }
 if(checkRuns.some(c=>!c||c.head_sha!==headSha||typeof c.name!=='string'||!Number.isSafeInteger(c.id)||!Number.isSafeInteger(c.app?.id)))return blocked('INVALID_CHECK_PROVENANCE');
 const byId=new Map;
 for(const c of checkRuns){
  const key=JSON.stringify([c.head_sha,c.name,c.app.id,c.workflowId??null,c.status,c.conclusion]);
  if(byId.has(c.id)&&byId.get(c.id)!==key)return blocked('CONFLICTING_CHECK_EVIDENCE');byId.set(c.id,key);
 }
 const required=[...PROOFS,...(lanes.has('games-provider')?[GAME_PROOF]:[])];
 const proof=[];
 for(const [name,app,workflowId] of required){
  const matches=checkRuns.filter(c=>c.name===name&&c.app.id===app&&(workflowId===null||c.workflowId===workflowId)).sort((a,b)=>b.id-a.id);
  const current=matches[0];
  if(!current)return blocked('CHECK_MISSING:'+name);
  if(current.status!=='completed')return blocked('CHECK_PENDING:'+name);
  if(current.conclusion!=='success')return blocked('CHECK_NON_GREEN:'+name);
  proof.push({name,app,workflowId,id:current.id});
 }
 return {state:'CLASSIFICATION_PASSED',repository,pr,headSha,baseSha,paths:[...paths].sort(),lanes:[...lanes].sort(),proof,gameWorker:lanes.has('games-provider')?'EXACT_CHECK_SUCCESS':'NOT_APPLICABLE_TO_OBSERVED_DIFF',nativePolicyClearance:'NOT_ESTABLISHED',release:{'github-pages':'SEPARATE_RELEASE_PROOF_REQUIRED','Think Tank / production':'SEPARATE_PRODUCT_RELEASE_REQUIRED','StoryEngine / production':'SEPARATE_PRODUCT_RELEASE_REQUIRED','jussco-production':'SEPARATE_RELEASE_PROOF_REQUIRED'},mergeAuthorized:false,releaseAuthorized:false};
}
