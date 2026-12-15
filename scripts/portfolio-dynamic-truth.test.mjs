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
  assert.equal(world.label,'Storefront deployed · checkout unverified');
  assert.equal(project.publicLabel,world.label);
  assert.doesNotMatch(JSON.stringify({world,project}),/awaiting first order/i);
  const html=read('site/portfolio.html');
  const start=html.indexOf('data-slug="juss-beautiful-hair"');
  assert.ok(start>0);
  const card=html.slice(start,html.indexOf('</article>',start));
  assert.ok(card.includes('Storefront deployed · checkout unverified'));
  const universe=read('site/universe.html');
  assert.match(universe,/Juss Beautiful Hair[^\n]+Storefront deployed · checkout unverified/);
  assert.doesNotMatch(card,/checkout available|orders verified|payments live/i);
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
  assert.equal(truth.publicLabel,'Published build');
  const html=read('site/portfolio.html');
  assert.match(html,/data-slug="truth-weaver"[^]*?Published build[^]*?<span class="tag">active<\/span>/);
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
  assert.equal(world.label,'In progress');
  assert.equal(project.publicLabel,world.label);
  assert.equal(project.link,world.link.url);
  const html=read('site/portfolio.html');
  const start=html.indexOf('data-slug="chief-ai-machine"');
  assert.ok(start>0);
  const card=html.slice(start,html.indexOf('</article>',start));
  assert.ok(card.includes('href="https://chief.jussco.company/"'));
});


test('PromptOS public surfaces use the Cloudflare canonical hostname and bounded live status', () => {
  const worlds = JSON.parse(read('site/data/worlds.json')).worlds;
  const portfolio = JSON.parse(read('site/data/portfolio.json')).projects;
  const sites = read('site/sites.html');
  const games = read('site/games/index.html');
  const world = worlds.find(item => item.name === 'PromptOS');
  const project = portfolio.find(item => item.name === 'PromptOS');
  assert.ok(world && project, 'both public registries must include PromptOS');
  assert.equal(world.st, 'building');
  assert.equal(world.label, 'Public welcome live · guest-only');
  assert.equal(project.publicLabel, world.label);
  assert.equal(world.link?.url, 'https://promptos.jussco.company');
  assert.equal(project.link, 'https://promptos.jussco.company');
  assert.match(sites, /href="https:\/\/promptos\.jussco\.company"[^>]*><strong>PromptOS<\/strong><span>Public welcome live · guest-only<\/span>/);
  assert.match(games, /tile-promptos" href="https:\/\/promptos\.jussco\.company"/);
  assert.match(games, /<strong>PromptOS<\/strong><small>Public welcome live · guest-only<\/small>/);
  assert.doesNotMatch(JSON.stringify({world, project, sites, games}), /https:\/\/www\.promptos\.jussco\.company/);
});


test('observed public card labels match portfolio data and static fallback without upgrading readiness', () => {
  const worlds=JSON.parse(read('site/data/worlds.json')).worlds;
  const portfolio=JSON.parse(read('site/data/portfolio.json'));
  const html=read('site/portfolio.html');
  for (const [slug,name] of Object.entries({"sekret-bip":"Se'kret Bip","founder-control-room":"Founder Control Room","storyengine":"StoryEngine","solcontinuity":"SolContinuity","think-tank":"Think Tank","jusspay":"JussPay"})) {
    const world=worlds.find(w=>w.name===name);
    const project=[...portfolio.projects,...portfolio.featuredWorldOverlays].find(p=>p.slug===slug);
    assert.ok(world&&project,slug);
    assert.equal(project.publicLabel,world.label,slug);
    assert.notEqual(world.st,'live',slug);
    const start=html.indexOf('data-slug="'+slug+'"');
    assert.ok(start>=0,slug);
    assert.ok(html.slice(start,html.indexOf('</article>',start)).includes('<span class="state">'+world.label+'</span>'),slug);
  }
});

test('JussPay public source activity is observed without promoting payment readiness', async () => {
  const requested=[];
  const result=await observePublicSources(async (url, options)=>{
    requested.push(url);
    assert.equal(options.headers.Authorization,undefined);
    if(url!=='https://api.github.com/repos/jussray/JussPay/commits?per_page=1')return {ok:false};
    return {ok:true,async json(){return [{sha,commit:{committer:{date:'2026-12-14T12:00:00Z'}}}];}};
  },new Date('2026-12-14T13:00:00Z'));
  assert.deepEqual(result.sources,[{name:'JussPay',repo:'jussray/JussPay',sha,committedAt:'2026-12-14T12:00:00Z',kind:'public_source_commit_only'}]);
  assert.equal(requested.some(url=>url.includes('/jbh-private/')),false);
  assert.match(result.limitation,/Not deployment, availability, purchase, or launch verification/);
  const world=JSON.parse(read('site/data/worlds.json')).worlds.find(w=>w.name==='JussPay');
  assert.equal(world.repo,'jussray/JussPay');
  assert.notEqual(world.st,'live');
});

test('public evidence rejects coerced commit identities and noncanonical dates',async()=>{
  const date='2026-12-14T12:00:00Z';
  const observe=(id,committedAt)=>observePublicSources(async url=>({
    ok:url.includes('/jussray/JussPay/'),
    async json(){return [{sha:id,commit:{committer:{date:committedAt}}}];}
  }));
  for(const id of [[sha],{toString:()=>sha}])assert.deepEqual((await observe(id,date)).sources,[]);
  for(const invalid of ['1','2026-02-30T12:00:00Z','2026-12-14'])assert.deepEqual((await observe(sha,invalid)).sources,[]);
  for(const valid of [date,'2026-12-14T12:00:00.123Z']){
    assert.deepEqual((await observe(sha,valid)).sources,[{name:'JussPay',repo:'jussray/JussPay',sha,committedAt:valid,kind:'public_source_commit_only'}]);
  }
});


test('Ayure deployment evidence does not imply verified customer access',()=>{
  const world=JSON.parse(read('site/data/worlds.json')).worlds.find(w=>w.name==='Ayure');
  const project=JSON.parse(read('site/data/portfolio.json')).projects.find(p=>p.slug==='ayure');
  const card=read('site/portfolio.html').match(/<article class="project" data-slug="ayure"[\s\S]*?<\/article>/)?.[0];
  assert.equal(world.label,'Infrastructure deployed · access unverified');
  assert.equal(project.publicLabel,world.label);
  assert.ok(card?.includes(world.label));
  assert.notEqual(world.st,'live');
  assert.equal(world.link,undefined);
  assert.equal(project.link,undefined);
  assert.doesNotMatch(card,/<a\s[^>]*href=/);
});
