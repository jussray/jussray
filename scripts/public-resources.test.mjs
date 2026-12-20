import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=(p)=>readFileSync(new URL('../'+p,import.meta.url));
const html=read('site/universe.html').toString('utf8');
const landing=read('site/index.html').toString('utf8');
const sitemap=read('site/sitemap.xml').toString('utf8');
const llms=read('site/llms.txt').toString('utf8');
test('public PDF links open safely in new tabs and ship real PDF bytes',()=>{
  for(const name of ['juss-co-company-overview.pdf','juss-co-selected-work-evidence.pdf']){
    assert.match(html,new RegExp('href="/downloads/'+name.replaceAll('.','\\.')+'"[^>]*target="_blank"[^>]*rel="noopener noreferrer"'));
    const bytes=read('site/downloads/'+name);
    assert.ok(bytes.subarray(0,8).toString()==='%PDF-1.4');
    assert.match(bytes.subarray(-40).toString('latin1'),/%%EOF/);
    assert.ok(bytes.length>1200,'PDF cannot be an empty placeholder');
    assert.ok(sitemap.includes('/downloads/'+name));
    assert.ok(llms.includes('/downloads/'+name));
  }
});
test('public resource questions are accessible and status dates are not falsely current',()=>{
  assert.match(html,/id="resources" aria-labelledby="h-resources"/);
  assert.equal((html.match(/<details>/g)||[]).length>=3,true);
  assert.doesNotMatch(html,/Status is shown as it is on 30 Sep 2026/);
  assert.doesNotMatch(html,/Status synced /);
  assert.doesNotMatch(html,/What is true today/);
  assert.doesNotMatch(html,/A beauty brand pays for the systems/);
  assert.match(html,/historical receipt does not establish current uptime/);
  assert.match(html,/product availability requires direct verification/);
  assert.match(html,/Standalone OS registry unavailable; current status is unverified/);
});
test('robots policy and contact routing have not been silently changed',()=>{
  const robots=read('site/robots.txt').toString('utf8');
  assert.match(robots,/User-agent: GPTBot\nDisallow: \/\n/);
  assert.match(html,/href="mailto:founder@jussco\.company"/);
});

test('structured public answers match visible FAQ and avoid unverified availability claims',()=>{
  const start=html.indexOf('<script type="application/ld+json">');
  const end=html.indexOf('</script>',start);
  assert.ok(start>=0&&end>start);
  const graph=JSON.parse(html.slice(start+'<script type="application/ld+json">'.length,end))['@graph'];
  const questions=graph.find((item)=>item['@type']==='FAQPage');
  assert.ok(questions);
  assert.deepEqual(questions.mainEntity.map((item)=>item.name),[
    'What is Juss & Co?',
    'Are all listed products available now?',
    'Where can I review the source and work?',
  ]);
  for(const label of questions.mainEntity.map((item)=>item.name)){
    const escaped=label.replaceAll('&','&amp;');
    assert.ok(html.includes('<summary>'+escaped+'</summary>'));
  }
  assert.ok(JSON.stringify(questions).includes('public repository does not by itself verify'));
});

test('new homepage routes content to dedicated pages without discarding source documentation',()=>{
  for(const route of ['/products.html','/portfolio.html','/sites.html','/founder.html','/contact.html']){
    assert.ok(landing.includes('href="'+route+'"'),'homepage missing '+route);
    const canonicalRoute=route==='/portfolio.html'?'/portfolio':route;
    assert.ok(sitemap.includes('<loc>https://www.jussco.company'+canonicalRoute+'</loc>'),'sitemap missing '+canonicalRoute);
  }
  assert.doesNotMatch(landing,/id="live-sites"|id="worlds"|id="systems"|id="proof"/);
  assert.match(html,/id="live-sites"/);
  assert.match(html,/id="worlds"/);
  assert.match(landing,/Scan to explore/);
});

test('public page canonical metadata uses the www origin and sitemap locations',()=>{
  for(const name of ['portfolio.html','opportunity-engine.html','creative-history.html']){
    const page=read('site/'+name).toString('utf8');
    const canonical='https://www.jussco.company/'+(name==='portfolio.html'?'portfolio':name);
    assert.equal((page.match(/rel="canonical"/g)||[]).length,1,name+' must have one canonical');
    assert.ok(page.includes('<link rel="canonical" href="'+canonical+'">'),name+' canonical must use www');
    assert.ok(sitemap.includes('<loc>'+canonical+'</loc>'),name+' canonical must appear in sitemap');
  }
  const opportunity=read('site/opportunity-engine.html').toString('utf8');
  assert.ok(opportunity.includes('<meta property="og:url" content="https://www.jussco.company/opportunity-engine.html">'));
  assert.ok(opportunity.includes('<meta property="og:image" content="https://www.jussco.company/assets/home-scene.webp">'));
});

test('public product guidance distinguishes identity from product subscription and does not claim live checkout',()=>{
  const products=read('site/products.html').toString('utf8');
  const section=products.match(/<section[^>]*id="product-account-policy"[^>]*>[\s\S]*?<\/section>/)?.[0];
  assert.ok(section,'public product account policy is missing');
  assert.match(section,/sign-in is required/i);
  assert.match(section,/JussPay/i);
  assert.match(section,/does not replace a Juss &amp; Co product subscription/i);
  assert.match(section,/not yet verified across every product/i);
  assert.match(section,/first invoice amount/i);
  assert.match(section,/recurring price and renewal interval/i);
  assert.match(section,/does not grant founder or administrator permissions/i);
  assert.match(section,/href="https:\/\/jusspay\.jussco\.company\/"[^>]*rel="noopener noreferrer"/);
  assert.doesNotMatch(section,/href="[^"]*\/checkout|data-payment-token|<form/i);
});

test('home landscape uses an uncropped viewport plate with registered effects',()=>{
 const css=read('site/assets/home-scene-scroll.css').toString('utf8');
 assert.match(css,/background:\s*var\(--studio-scene\) center top \/ contain no-repeat/);
 assert.match(css,/width:\s*min\(100%,\s*calc\(100svh \* var\(--home-scene-ratio\)\)\)/);
 assert.match(css,/\.scene-motion-plate\s*\{[^}]*inset:\s*0;[^}]*width:\s*100%;[^}]*height:\s*100%/s);
 assert.doesNotMatch(css,/--home-scene-width:\s*max\(/);
});
