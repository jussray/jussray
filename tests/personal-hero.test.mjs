import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../docs/profile/index.html',import.meta.url),'utf8');
test('hero has a real visual layer and separate accessible text in the right-hand copy section',()=>{
  assert.match(html,/<picture class="hero-visual">/);
  assert.match(html,/<img[^>]*src="\.\/assets\/founder-studio-hero\.webp"[^>]*alt="Illustrated founder at a desk beside a panoramic fountain view"/);
  assert.match(html,/<div class="hero-copy">[\s\S]*?<h1>/);
  assert.match(html,/\.hero-copy\{[^}]*grid-column:2/);
  assert.match(html,/\.hero-card\{[^}]*grid-column:2/);
  assert.match(html,/@media\(max-width:900px\)[\s\S]*?\.hero-visual\{[^}]*position:relative/);
  assert.match(html,/juss-fountain-foreground\.webp/,'existing fountain remains downstream');
  assert.match(html,/id="profile-preferences"/);
});
test('optimized hero asset exists as WebP (not baked text or UI)',()=>{
  for(const filename of ['founder-studio-hero.webp','founder-studio-hero-small.webp']){
    const img=readFileSync(new URL('../docs/profile/assets/'+filename,import.meta.url));
    assert.equal(img.subarray(0,4).toString(),'RIFF');
    assert.equal(img.subarray(8,12).toString(),'WEBP');
    assert.ok(img.byteLength < 650000,filename+' asset exceeds optimization budget');
  }
});

import {REGIONS,sceneFit} from '../docs/profile/profile-scene-motion.mjs';
test('personal hero animates only exterior scene and obeys motion preferences',()=>{
  assert.match(html,/src="\.\/profile-scene-motion\.mjs"/);
  assert.match(html,/\.profile-scene-motion\{[^}]*pointer-events:none/);
  assert.match(html,/html\[data-profile-motion=reduced\] \.profile-scene-motion\{display:none!important\}/);
  for(const [kind,cx,cy,rx,ry] of REGIONS){
    assert.ok(cx-rx>=660,'must not overlap the founder portrait');
    assert.ok(cy-ry>=200&&cy+ry<610,'must stay in exterior scene, not desk or UI');
    assert.ok(cx+rx<=1672);
  }
  assert.deepEqual(new Set(REGIONS.map(r=>r[0])),new Set(['fall','lotus','tail']));
  assert.equal(sceneFit(1672,941,false).left,0);
  assert.equal(sceneFit(836,470,true).height,470);
  const cover=sceneFit(700,550,false);assert.ok(cover.left<0&&cover.width>700);
});
const motionSource=readFileSync(new URL('../docs/profile/profile-scene-motion.mjs',import.meta.url),'utf8');
test('personal hero pauses scene animation when it leaves the viewport',()=>{
  assert.match(motionSource,/let inView=typeof IntersectionObserver!=='function'/);
  assert.match(motionSource,/box\.toggleAttribute\('data-paused',document\.hidden\|\|!inView\)/);
  assert.match(motionSource,/new IntersectionObserver\(entries=>\{[\s\S]*?inView=entries\.some\(entry=>entry\.isIntersecting\);[\s\S]*?sync\(\);[\s\S]*?\},\{rootMargin:'120px 0px'\}\)/);
  assert.match(motionSource,/visibility\.observe\(hero\)/);
});
