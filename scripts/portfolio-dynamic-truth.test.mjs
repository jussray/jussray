import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {observePublicSources, servePublicEvidence} from '../workers/public-evidence.mjs';

const read = p => readFileSync(new URL('../'+p, import.meta.url),'utf8');
const sha='a'.repeat(40);
const fixture=async url=>({
  ok:url.includes('/jussray/Sekret-Bip/'),
  status:200,
  async json(){return [{sha,commit:{committer:{date:'2026-11-26T17:00:00Z'}}}];}
});

test('the source feed is allowlisted, anonymous and never declares a product launch',async()=>{
  const payload=await observePublicSources(fixture,new Date('2026-11-26T18:00:00Z'));
  assert.equal(payload.schema,'jussco/public-evidence@v1');
  assert.deepEqual(payload.sources,[{name:"Se'kret Bip",repo:'jussray/Sekret-Bip',sha,committedAt:'2026-11-26T17:00:00Z',kind:'public_source_commit_only'}]);
  assert.equal('live' in payload.sources[0],false);
  assert.equal('customer' in payload.sources[0],false);
  assert.equal('checkout' in payload.sources[0],false);
  assert.equal('readiness' in payload.sources[0],false);
});

test('bad SHA, missing dates and unavailable providers fail closed',async()=>{
  const bad=await observePublicSources(async()=>({ok:true,async json(){return [{sha:'fake',commit:{committer:{date:'not-a-date'}}}];}}));
  assert.deepEqual(bad.sources,[]);
  const unavailable=await observePublicSources(async()=>{throw new Error('offline');});
  assert.deepEqual(unavailable.sources,[]);
});

test('public API is GET-only, scoped to the canonical company hosts and contains no CORS wildcard',async()=>{
  for (const [url,method] of [
    ['https://not-jussco.example/api/public-evidence','GET'],
    ['https://www.jussco.company/api/hidden','GET'],
    ['https://www.jussco.company/api/public-evidence','POST']]){
    const response=await servePublicEvidence(new Request(url,{method}),{fetcher:fixture,cache:null});
    assert.equal(response.status,404);
  }
  const response=await servePublicEvidence(new Request('https://www.jussco.company/api/public-evidence'),{fetcher:fixture,cache:null,now:new Date('2026-11-26T18:00:00Z')});
  assert.equal(response.status,200);
  assert.match(response.headers.get('content-type'),/application\/json/);
  assert.equal(response.headers.get('access-control-allow-origin'),null);
  assert.equal((await response.json()).sources.length,1);
});

test('newer portfolio identity map and founder declared homepage agree on storefront outcomes',()=>{
  const worlds=JSON.parse(read('site/data/worlds.json')).worlds;
  const portfolio=JSON.parse(read('site/data/portfolio.json')).projects;
  const world=worlds.find(w=>w.name==='Juss Beautiful Hair');
  const project=portfolio.find(p=>p.slug==='juss-beautiful-hair');
  assert.ok(world&&project);
  assert.equal(world.label,'Storefront deployed · JussPay gated');
  assert.equal(project.publicLabel,world.label);
  assert.doesNotMatch(JSON.stringify({world,project}),/awaiting first order/i);
  const html=read('site/portfolio.html');
  const start=html.indexOf('data-slug="juss-beautiful-hair"');
  assert.ok(start>0);
  const card=html.slice(start,html.indexOf('</article>',start));
  assert.ok(card.includes('Storefront deployed · JussPay gated'));
});

test('public source observations do not overwrite founder status or runtime claims',()=>{
  const home=read('site/assets/home-world.mjs');
  assert.match(home,/api\/public-evidence/);
  assert.match(home,/public_source_commit_only/);
  assert.match(home,/not a release/i);
  assert.doesNotMatch(home,/w\.st\s*=\s*['"]live/);
  const deployment=JSON.parse(read('wrangler.evidence.jsonc'));
  assert.equal(deployment.name,'jussco-public-evidence');
  assert.ok(deployment.routes.every(r=>r.pattern.includes('/api/public-evidence')));
  assert.ok(!deployment.routes.some(r=>r.custom_domain));
});

test('automatic release holds on stale or red exact-head checks and verifies the public API',()=>{
  const workflow=read('.github/workflows/public-evidence-release.yml');
  const jobAdmission = workflow.split('\n').find(line => line.startsWith('    if:'));
  assert.match(jobAdmission, /github\.event\.workflow_run\.head_sha == github\.sha/);
  assert.match(workflow, /test "\$main" = "\$TARGET_SHA" \|\|/);
  assert.match(workflow, /test "\$\(gh api [^\n]+\)" = "\$TARGET_SHA"/);
  assert.ok(workflow.includes('jussco-production'));
  assert.ok(workflow.includes('check-runs?per_page=100'));
  assert.ok(workflow.includes("status')!='completed'"));
  assert.ok(workflow.includes('CLOUDFLARE_API_TOKEN'));
  assert.ok(workflow.includes('api/public-evidence'));
  assert.doesNotMatch(workflow,/^  pull_request:/m);
});


test('unchanged evidence is a no-op; actual changes still require green exact-head checks',()=>{
  const workflow=read('.github/workflows/public-evidence-release.yml');
  const block=workflow.match(/        id: gates\n[\s\S]*?        run: \|\n((?: {10}[^\n]*\n|\n)+)/);
  assert.ok(block,'missing release gate script');
  const gate=block[1].replace(/^ {10}/gm,'');
  const shell=String.raw`
git() {
  if [ "$1" = diff ]; then
    if [ "$SCENARIO" = incomplete ]; then return 2; fi
    if [ "$SCENARIO" != unchanged ]; then echo workers/public-evidence.mjs; fi
    return 0
  fi
  printf '%s\n' "$TARGET_SHA"
}
gh() {
  case "$2" in
    */git/ref/heads/main)
      if [ "$SCENARIO" = stale ]; then echo stale; else echo "$TARGET_SHA"; fi ;;
    */check-runs*)
      if [ "$SCENARIO" = unchanged ]; then return 99; fi
      result=failure
      if [ "$SCENARIO" = green ]; then result=success; fi
      printf '{"total_count":1,"check_runs":[{"name":"Browser","status":"completed","conclusion":"%s"}]}\n' "$result" ;;
    */status) echo '{"total_count":0}' ;;
    *) return 98 ;;
  esac
}
`;
  for(const [scenario,status,changed] of [
    ['unchanged',0,'changed=false\n'], ['green',0,'changed=true\n'],
    ['red',1,null], ['stale',1,null], ['incomplete',2,null],
  ]){
    const dir=mkdtempSync(join(tmpdir(),'jussco-release-test-'));
    const output=join(dir,'output');
    try{
      const result=spawnSync('bash',['-c',shell+gate],{
        encoding:'utf8',
        env:{PATH:process.env.PATH,SCENARIO:scenario,TARGET_SHA:sha,GITHUB_REPOSITORY:'jussray/jussray',
          GITHUB_RUN_ID:'42',RUNNER_TEMP:dir,GITHUB_OUTPUT:output,GITHUB_STEP_SUMMARY:join(dir,'summary')},
      });
      assert.equal(result.status,status,scenario+': '+result.stderr);
      if(changed!==null) assert.equal(readFileSync(output,'utf8'),changed);
      else assert.throws(()=>readFileSync(output),{code:'ENOENT'});
      if(scenario==='red') assert.match(result.stderr,/BLOCKED: non-green exact-head check runs/);
    }finally{
      rmSync(dir,{recursive:true,force:true});
    }
  }
});

test('deep universe cannot display obsolete release, checkout or signup claims',()=>{
  const universe=read('site/universe.html');
  for(const outdated of ['Store open · awaiting first order','API deploy pending, so sign-in is offline','Waiting on redeploy to the latest main','Public signup still gated (#925)'])
    assert.equal(universe.includes(outdated),false,'obsolete claim: '+outdated);
  assert.match(universe,/Registry snapshot/);
  assert.match(universe,/api\/public-evidence/);
});

test('CI validates the canonical Wrangler file without breaking readFileSync arguments',()=>{
  const workflow=read('.github/workflows/site-proof.yml');
  assert.ok(workflow.includes("'wrangler.evidence.jsonc'"));
  assert.ok(workflow.includes("readFileSync('wrangler.jsonc','utf8')"));
  assert.equal(workflow.includes("readFileSync('wrangler.jsonc', 'wrangler.evidence.jsonc'"),false);
});

test('offline Chromium proof supplies deterministic public-evidence endpoint without reaching production',()=>{
  const proof=read('scripts/verify-site.mjs');
  assert.match(proof,/\.route\(['"]\*\*\/api\/public-evidence['"]/);
  assert.match(proof,/jussco\/public-evidence@v1/);
  assert.match(proof,/public_source_commit_only/);
});

test('FCR identity projection keeps SYNC editions nested and does not promote release status',()=>{
  const data=JSON.parse(read('site/data/portfolio.json'));
  assert.equal(data.source.mergeSha,'4a249af8e96da5838e2066bd8cedfa39377f7dd0');
  assert.match(data.authority,/non-authorizing/);
  assert.equal(data.projects.length,20);
  assert.equal(data.projects.find(p=>p.slug==='sync-party').link,'https://sync.jussco.company/');
  assert.equal(data.projects.some(p=>['chat-sync','sync-playtest','lovable-sync'].includes(p.slug)),false);
  const truth=data.projects.find(p=>p.slug==='truth-weaver');
  assert.equal(truth.portfolioStatus,'active');
  assert.equal(truth.publicLabel,'In development · not for sale');
  const html=read('site/portfolio.html');
  assert.match(html,/data-slug="truth-weaver"[^]*?In development · not for sale[^]*?<span class="tag">active<\/span>/);
});

test('Chief public welcome is linked consistently without promoting readiness',()=>{
  const worlds=JSON.parse(read('site/data/worlds.json')).worlds;
  const portfolio=JSON.parse(read('site/data/portfolio.json')).projects;
  const world=worlds.find(w=>w.name==='Chief AI');
  const project=portfolio.find(p=>p.slug==='chief-ai-machine');
  assert.ok(world&&project);
  assert.equal(world.link.url,'https://chief.jussco.company/');
  assert.equal(world.contact.site,world.link.url);
  assert.equal(world.contact.github,'https://github.com/jussray/chief-ai-machine');
  assert.equal(world.st,'progress');
  assert.equal(world.label,'Worker deployed · production ProofMode Playwright skipped');
  assert.equal(project.publicLabel,world.label);
  assert.equal(project.link,world.link.url);
  const html=read('site/portfolio.html');
  const start=html.indexOf('data-slug="chief-ai-machine"');
  assert.ok(start>0);
  const card=html.slice(start,html.indexOf('</article>',start));
  assert.ok(card.includes('href="https://chief.jussco.company/"'));
});

test('ecosystem cards preserve current FCR, guardian and JussPay release gates',()=>{
  const worlds=JSON.parse(read('site/data/worlds.json')).worlds;
  const byName=name=>worlds.find(w=>w.name===name);
  const fcr=byName('Founder Control Room');
  assert.equal(fcr.evidence.status,'release-blocked');
  assert.equal(fcr.evidence.mainSha,'772e674f41371bc803fc17c42a2cbe6e25128fb3');
  assert.match(fcr.evidence.basis,/Main Release Provenance failed on exact main/i);
  assert.match(fcr.evidence.basis,/production readiness is unverified/i);
  assert.match(fcr.evidence.basis,/candidate version 119 was uploaded but is not deployed/i);
  assert.match(fcr.evidence.basis,/Current-main production parity, signed-in flows and JussPay entitlement delivery remain unverified/i);
  const bip=byName("Se'kret Bip");
  assert.equal(bip.evidence.status,'guardian-policy-blocked');
  assert.match(bip.evidence.basis,/guardian-policy migration 20261219040600 is present in source but is not in the applied Supabase migration list/i);
  assert.match(bip.evidence.basis,/guardian policy verification remains blocked/i);
  assert.match(bip.evidence.basis,/no production migration was applied/i);
  const jpay=byName('JussPay');
  assert.equal(jpay.evidence.status,'checkout-gated-live-approval-missing');
  assert.match(jpay.evidence.basis,/PAYMENTS_ENABLED=true and STRIPE_LIVE=true, but APPROVED_PLANS is empty/i);
  assert.match(jpay.evidence.basis,/INTRODUCTORY_OFFERS_ENABLED=false and LIVE_INTRODUCTORY_OFFERS_ENABLED=false/i);
  assert.match(jpay.evidence.basis,/no-\$1-trial policy remains in force/i);
  assert.match(jpay.evidence.basis,/RELEASE_SHA .* exactly matching current main/i);
  assert.match(jpay.evidence.basis,/Worker version 173 serves 100% traffic/i);
  assert.match(jpay.evidence.basis,/Production JUSSPAY service bindings exist on the JBH storefront\/private payment controller and Think Tank public front door/i);
  assert.match(jpay.evidence.basis,/FCR, Se'kret Bip, Chief, SolContinuity and StoryEngine have no production JUSSPAY service binding/i);
  assert.match(jpay.evidence.basis,/Source-level live authorization fails closed under these gates/i);
  assert.match(jpay.evidence.basis,/PromptOS Apple sandbox front door binds only to the JussPay candidate Worker/i);
  assert.match(jpay.evidence.basis,/JBH_LIVE_CHARGES_APPROVED=false/i);
  assert.match(jpay.evidence.basis,/No live checkout, charge, payout, fulfillment or paid entitlement is proven/i);
  const jbh=byName('Juss Beautiful Hair');
  assert.equal(jbh.evidence.status,'checkout-gated-live-approval-missing');
  assert.match(jbh.evidence.basis,/JBH_JUSSPAY_LIVE_ENABLED=false/i);
  assert.match(jbh.evidence.basis,/JBH_STRIPE_LIVE=true and JBH_ORDERS_ENABLED=true, but JBH_LIVE_CHARGES_APPROVED=false/i);
  assert.match(jbh.evidence.basis,/Cloudflare 403 challenge/i);
  assert.match(jbh.evidence.basis,/No customer checkout, order, charge, payout, fulfillment or paid entitlement is proven/i);
  const prompt=byName('PromptOS');
  assert.equal(prompt.evidence.status,'checkout-gated');
  assert.match(prompt.evidence.basis,/public promptos-public-front-door Worker has no bindings/i);
  assert.match(prompt.evidence.basis,/PromptOS Apple sandbox front door binds to the JussPay Apple candidate Worker only/i);
  assert.match(prompt.evidence.basis,/\$1 first invoice/i);
  const sol=byName('SolContinuity');
  assert.match(sol.evidence.basis,/source-only classifier over synthetic fixtures/i);
  assert.match(sol.evidence.basis,/no JUSSPAY service binding/i);
  const think=byName('Think Tank');
  assert.equal(think.evidence.status,'sleeping-gated');
  assert.match(think.evidence.basis,/FIRECRAWL_RESEARCH_BUDGET Durable Object binding is missing/i);
  assert.match(think.evidence.basis,/JUSSPAY service binding to jusspay/i);
  assert.match(think.evidence.basis,/TT_FIRECRAWL_ENABLED=false and TT_EXA_ENABLED=false/i);
});

test('Sauce Guard rejects operational details in the Portfolio Universe projection', async()=>{
  const {portfolioPublicCopyError,publicPortfolioStateColor}=await import('../site/assets/portfolio-public-copy.mjs');
  const {applySnapshot}=await import('./portfolio-snapshot.mjs');
  const data=JSON.parse(read('site/data/portfolio.json'));
  const all=[...data.projects,...data.featuredWorldOverlays];
  assert.ok(all.every(p=>portfolioPublicCopyError(p)===null));
  for (const privateNote of [
    'Verify DEMO_CONNECTOR_API_KEY before launch.',
    'Worker version abc is active.',
    'CI checked '+ 'a'.repeat(40),
    'A sample receipt: 00000000-1111-2222-3333-444444444444.'
  ]) {
    const unsafe={...data,projects:[{...data.projects[0],description:privateNote},...data.projects.slice(1)]};
    assert.throws(()=>applySnapshot(read('site/portfolio.html'),unsafe),/rejected a listing field: description/);
    assert.equal(portfolioPublicCopyError({...data.projects[0],description:privateNote}),'description');
  }
  assert.ok(portfolioPublicCopyError({...all[0],providerPayload:{}}));
  assert.notEqual(publicPortfolioStateColor('Live checkout unverified'),publicPortfolioStateColor('Live'));
  const page=read('site/portfolio.html');
  assert.match(page,/some\(portfolioPublicCopyError\)/);
  assert.match(page,/id="map-title" tabindex="-1"/);
});


test('Portfolio shows the public JussPay preview, not a checkout, and rejects raw private copy', async()=>{
  const {applySnapshot}=await import('./portfolio-snapshot.mjs');
  const {publicPortfolioPreview,portfolioPublicCopyError}=await import('../site/assets/portfolio-public-copy.mjs');
  const data=JSON.parse(read('site/data/portfolio.json'));
  const row=data.featuredWorldOverlays.find(p=>p.slug==='jusspay');
  const page=read('site/portfolio.html');
  assert.equal(applySnapshot(page,data),page);
  assert.match(page,/href="https:\/\/jusspay\.jussco\.company\/" rel="noopener">Open JussPay preview/);
  assert.equal(publicPortfolioPreview({...row,previewUrl:'https://jusspay.jussco.company/account'}),'');
  assert.equal(publicPortfolioPreview({...row,repository:'another/JussPay'}),'');
  assert.equal(portfolioPublicCopyError({...row,description:'Private host 192.0.2.8'}),'description');
  assert.equal(portfolioPublicCopyError({...row,description:'Private host 2001:db8::8'}),'description');
  assert.equal(portfolioPublicCopyError({...row,previewUrl:'https://jusspay.jussco.company/account'}),'previewUrl');
  assert.equal(portfolioPublicCopyError({...row,conversation_history:'synthetic'}),'conversation_history');
});

 
// Offline regression only: replay the observed public FCR commit; no provider activation.
for (const firstMethod of ['GET', 'HEAD']) {
  test(`public evidence ${firstMethod}-first cache retains GET JSON and bodyless HEAD`, async () => {
    const endpoint = 'https://www.jussco.company/api/public-evidence';
    const observedSha = 'e898bd916c4337ec5c2477abfb3a13fbaf7afca6';
    const date = '2027-01-01T00:27:55Z';
    const replay = async url => {
      if (!url.includes('/jussray/founder-control-room/')) throw new Error('not in recorded observation');
      return Response.json([{sha: observedSha, commit: {committer: {date}}}]);
    };
    let stored;
    const pending = [];
    const cache = {
      async match() { return stored?.clone(); },
      async put(_key, response) { stored = response; }
    };
    const opts = {fetcher: replay, cache, ctx: {waitUntil(promise) { pending.push(promise); }}};
    const first = await servePublicEvidence(new Request(endpoint, {method: firstMethod}), opts);
    if (firstMethod === 'HEAD') assert.equal(await first.text(), '');
    else assert.equal((await first.json()).schema, 'jussco/public-evidence@v1');
    await Promise.all(pending);
    assert.ok(stored, 'nonempty observations populate the cache');
    const noUpstream = {...opts, fetcher: async () => { throw new Error('unexpected upstream read'); }};
    const head = await servePublicEvidence(new Request(endpoint, {method: 'HEAD'}), noUpstream);
    assert.equal(await head.text(), '');
    assert.equal(head.headers.get('X-JussCo-Evidence-Schema'), 'jussco/public-evidence@v1');
    const get = await servePublicEvidence(new Request(endpoint), noUpstream);
    assert.equal((await get.json()).sources[0].sha, observedSha);
  });
}
