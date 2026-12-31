import test from 'node:test';
import assert from 'node:assert/strict';
import {premerge,PROOFS,GAME_PROOF} from './phase-release-contract.mjs';
const head='9793495ac217125eaf52839e9dd1f392e505a7fc',main='e0e16a766a5222e5bf2e4ee5494b3dfd87c70de6';
const checks=PROOFS.map(([name,app,workflowId],i)=>({name,app:{id:app},workflowId,id:i+1,status:'completed',conclusion:'success',head_sha:head}));
const file=filename=>({filename,status:'modified'});
const paths=['docs/AGENT_LOG.md','scripts/verify-site.mjs','site/assets/company-hub-nav.css','site/assets/company-support-guide.css','site/assets/company-support-guide.mjs','site/index.html','site/llms.txt','site/sitemap.xml','site/support.html','tests/public-feedback.test.mjs'];
const base={repository:'jussray/jussray',pr:205,headSha:head,baseSha:main,mainSha:main,complete:true,files:paths.map(file),changedFiles:paths.length,checkRuns:checks,readback:{pr:205,headSha:head,baseSha:main,mainSha:main}};
const game={...base,files:[file('site/games/index.html')],changedFiles:1};
const gameCheck={name:GAME_PROOF[0],app:{id:GAME_PROOF[1]},id:100,status:'completed',conclusion:'success',head_sha:head};
test('company exact diff classifies not-applicable game without forging a green status or authority',()=>{
 const r=premerge(base);assert.equal(r.state,'CLASSIFICATION_PASSED');assert.equal(r.gameWorker,'NOT_APPLICABLE_TO_OBSERVED_DIFF');assert.equal(r.mergeAuthorized,false);assert.equal(r.releaseAuthorized,false);assert.equal(r.proof.length,10);
 for(const lane of ['github-pages','Think Tank / production','StoryEngine / production','jussco-production'])assert.match(r.release[lane],/^SEPARATE_/);
});
test('native game Worker must be successful on same head, wrong producer and skipped fail',()=>{
 assert.equal(premerge(game).reason,'CHECK_MISSING:'+GAME_PROOF[0]);
 assert.equal(premerge({...game,checkRuns:[...checks,{...gameCheck,app:{id:15368}}]}).state,'BLOCKED');
 assert.equal(premerge({...game,checkRuns:[...checks,{...gameCheck,conclusion:'skipped'}]}).reason,'CHECK_NON_GREEN:'+GAME_PROOF[0]);
 assert.equal(premerge({...game,checkRuns:[...checks,gameCheck]}).gameWorker,'EXACT_CHECK_SUCCESS');
});
test('rename and config paths carry game scope, even when destination is company',()=>{
 for(const f of [{filename:'site/index.html',status:'renamed',previous_filename:'site/games/index.html'},file('wrangler.games.jsonc')]){
  assert.equal(premerge({...base,files:[f],changedFiles:1}).reason,'CHECK_MISSING:'+GAME_PROOF[0]);
 }
 assert.equal(premerge({...base,files:[{filename:'site/index.html',status:'renamed'}],changedFiles:1}).reason,'RENAME_SOURCE_MISSING');
});
test('unknown paths, traversal, partial count and duplicate paths fail closed',()=>{
 for(const x of [{files:[file('workers/unknown.mjs')],changedFiles:1},{files:[file('../site/index.html')],changedFiles:1},{changedFiles:11},{files:[file('site/index.html'),file('site/index.html')],changedFiles:2},{files:[null],changedFiles:1},{complete:false}])assert.equal(premerge({...base,...x}).state,'BLOCKED');
});
test('old head/base/zero SHA and final observable drift fail closed',()=>{
 for(const x of [{baseSha:'1'.repeat(40)},{headSha:'0'.repeat(40)},{readback:{...base.readback,headSha:'1'.repeat(40)}},{repository:'other/repo'},{pr:0}])assert.equal(premerge({...base,...x}).state,'BLOCKED');
});
test('generic verify from different workflow is not equivalent; wrong producer or head blocks',()=>{
 for(const c of [{...checks.find(c=>c.name==='verify'),workflowId:385959332},{...checks[0],app:{id:85455}},{...checks[0],head_sha:'1'.repeat(40)}]){
  assert.equal(premerge({...base,checkRuns:checks.map(v=>v.name===c.name?c:v)}).state,'BLOCKED');
 }
});
test('latest failed,cancelled,skipped,neutral and pending attempts never inherit successful proof',()=>{
 for(const conclusion of ['failure','cancelled','skipped','neutral','timed_out'])assert.equal(premerge({...base,checkRuns:[...checks,{...checks[0],id:101,conclusion}]}).state,'BLOCKED');
 assert.equal(premerge({...base,checkRuns:[...checks,{...checks[0],id:101,status:'in_progress',conclusion:null}]}).reason,'CHECK_PENDING:'+checks[0].name);
 assert.equal(premerge({...base,checkRuns:[...checks,{...checks[0],conclusion:'failure'}]}).reason,'CONFLICTING_CHECK_EVIDENCE');
});
test('separate governance files never claim deployment completion',()=>{
 const files=['.github/workflows/independent-review-evidence.yml','.github/workflows/repo-reality.yml','.github/workflows/qr-proof.yml','scripts/phase-release-contract.mjs','scripts/phase-release-contract.node-test.mjs','scripts/phase-release-collector.mjs','scripts/phase-release-collector.node-test.mjs','docs/AGENT_LOG.md'].map(file);
 const r=premerge({...base,files,changedFiles:files.length});assert.equal(r.state,'CLASSIFICATION_PASSED');assert.equal(r.releaseAuthorized,false);assert.deepEqual(r.lanes,['governance','ledger']);
});

test('current company six-path candidate is mapped explicitly; nearby unknown paths remain blocked',()=>{
 const files=['docs/AGENT_LOG.md','scripts/verify-site.mjs','site/assets/home-world.css','tests/company-page-defects.test.mjs','tests/public-evidence-cache.test.mjs','workers/public-evidence.mjs'].map(file);
 const r=premerge({...base,files,changedFiles:files.length});
 assert.equal(r.state,'CLASSIFICATION_PASSED');
 assert.deepEqual(r.lanes,['company','governance','ledger','public-evidence']);
 assert.equal(r.gameWorker,'NOT_APPLICABLE_TO_OBSERVED_DIFF');
 assert.equal(r.nativePolicyClearance,'NOT_ESTABLISHED');
 assert.equal(r.mergeAuthorized,false);assert.equal(r.releaseAuthorized,false);
 for(const path of ['site/assets/unreviewed.css','tests/unreviewed.test.mjs','workers/unreviewed.mjs']){
  assert.equal(premerge({...base,files:[file(path)],changedFiles:1}).reason,'UNMAPPED_CHANGED_PATH:'+path);
 }
});
