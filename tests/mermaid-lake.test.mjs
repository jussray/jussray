import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LAKE,tailLift,shimmerWidth} from '../site/assets/mermaid-lake.mjs';
const get=(p)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const PAGES=['site/index.html','site/ecosystem.html','site/pricing.html','site/terms.html','site/services.html','site/founder.html','site/contact.html','site/support.html','site/products.html','site/games/index.html'];
test('every jussco.company company page carries the mermaid lake flow',()=>{
  for(const p of PAGES){
    const html=get(p);
    assert.match(html,/href="\/assets\/mermaid-lake\.css"/,p);
    assert.match(html,/src="\/assets\/mermaid-lake\.mjs"/,p);
  }
});
test('lake canon: dusk sky, golden moon shimmer, layered water, tail, fireflies, ripples',()=>{
  const js=get('site/assets/mermaid-lake.mjs');
  for(const k of ['createLinearGradient','moon','shimmer','water','tail','fireflies','ripples','stars'])
    assert.ok(js.toLowerCase().includes(k.toLowerCase()),k);
  assert.equal(LAKE.moon,'#ffd98a');
  assert.ok(tailLift(0)>=0&&tailLift(7000)<=1);
  assert.ok(shimmerWidth(900,580,1000)>shimmerWidth(600,580,1000));
});
test('motion law: reduced-motion + save-data static, hidden pause, words never blocked',()=>{
  const js=get('site/assets/mermaid-lake.mjs'),css=get('site/assets/mermaid-lake.css');
  assert.match(js,/prefers-reduced-motion: reduce/);
  assert.match(js,/saveData/);
  assert.match(js,/document\.hidden/);
  assert.match(js,/aria-hidden/);
  assert.doesNotMatch(js,/fetch|localStorage|location\.|innerHTML/);
  assert.match(css,/\.mermaid-lake-canvas\{[^}]*pointer-events:none/);
  assert.match(css,/prefers-reduced-motion:reduce/);
  assert.match(css,/prefers-reduced-transparency:reduce/);
});
test('lake motion follows live reduced-motion, data-saving and visibility changes',()=>{
  const js=get('site/assets/mermaid-lake.mjs');
  assert.match(js,/const motionQuery = matchMedia/);
  assert.match(js,/motionQuery\.addEventListener\('change', syncMotion\)/);
  assert.match(js,/motionQuery\.addListener\?\.\(syncMotion\)/);
  assert.match(js,/connection\?\.addEventListener\?\.\('change', syncMotion\)/);
  assert.match(js,/document\.addEventListener\('visibilitychange', syncMotion\)/);
  assert.match(js,/function syncMotion\(\)/);
  assert.match(js,/function stop\(\)/);
  assert.match(js,/ripples = \[\];\s*draw\(4200\)/);
});
test('founder page is no longer zero-image and prices are untouched',()=>{
  const founder=get('site/founder.html');
  assert.match(founder,/<img src="\/assets\/juss-mermaid-fountain\.webp"[^>]+alt="[^"]+"/);
  assert.match(get('site/pricing.html'),/\$1/);
  assert.match(get('site/services.html'),/\$25/);
});
test('shared scene control pauses and resumes the complete lake animation loop',()=>{
  const js=get('site/assets/mermaid-lake.mjs');
  assert.match(js,/const motionControl = document\.querySelector\('#fountain-motion'\)/);
  assert.match(js,/motionControl\?\.addEventListener\('click'/);
  assert.match(js,/userPaused = !userPaused/);
  assert.match(js,/document\.hidden \|\| userPaused/);
  assert.match(js,/canvas\.dataset\.motionState = 'paused'/);
  assert.match(js,/canvas\.dataset\.motionState = 'reduced'/);
  assert.match(js,/canvas\.dataset\.motionState = 'running'/);
  assert.match(js,/canvas\.dataset\.motionFrame = String\(\+\+motionFrame\)/);
  assert.match(js,/else if \(userPaused\) draw\(lastFrameTime\)/);
});
