import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const get=(p)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('immersive fountain retains original art, native motion controls and company navigation',()=>{
 const home=get('site/index.html'),scene=get('site/scenery/index.html'),css=get('site/assets/mermaid-welcome.css');
 assert.match(home,/href="\/scenery\/"[^>]*aria-label="Full Immersive View"/);
 assert.match(scene,/id="fountain-motion"/);
 assert.match(scene,/src="\/assets\/fountain-foreground-water.mjs"/);
 assert.match(scene,/href="\/">Enter Juss &amp; Co/);
 assert.match(css,/juss-mermaid-fountain\.webp/);
 assert.match(css,/juss-mermaid-fountain-portrait\.webp/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 for(const asset of ['juss-fountain-landscape.mp4','juss-fountain-portrait.mp4'])assert.ok(existsSync(new URL('../site/assets/'+asset,import.meta.url)));
});
test('company guide has useful answers and opens only owner-controlled routes',()=>{
 const s=get('site/support.html');
 assert.match(s,/Juss &amp; Co Guide/);
 assert.match(s,/No transcript is collected/);
 assert.equal((s.match(/<details>/g)||[]).length,3);
 assert.match(s,/mailto:founder@jussco\.company/);
 assert.doesNotMatch(s,/<form/);
});
test('immersive ecosystem controls are attached to the foreground basin, not baked into the art',()=>{
 const scene=get('site/scenery/index.html'),css=get('site/assets/fountain-foreground.css');
 assert.match(scene,/class="fountain-rim"/);
 assert.match(scene,/src="\/assets\/home-world.mjs"/);
 assert.match(scene,/id="ecoTrack"/);
 assert.match(scene,/id="ecoPrev"[^>]+aria-controls="ecoTrack"/);
 assert.match(scene,/id="ecoNext"[^>]+aria-controls="ecoTrack"/);
 assert.match(scene,/Build what you wish existed. Then hold the door open\./);
 assert.match(css,/\.fountain-rim\[data-fountain-rim\]\{[^}]*top:var\(--front-rim\)/s);
 assert.match(css,/--scene-x:var\(--front-art-x\)/);
});
test('the main homepage and scenery viewer share the same sculpted carousel and controls',()=>{
 for(const route of ['site/index.html','site/scenery/index.html']){
  const html=get(route);
  assert.match(html,/data-fountain-rim/);
  assert.match(html,/src="\/assets\/fountain-carousel.mjs"/);
  assert.match(html,/id="ecoTrack"/);
 }
 const controller=get('site/assets/fountain-carousel.mjs');
 assert.match(controller,/--fountain-turn/);
 assert.doesNotMatch(controller,/fetch|storage|location/);
});
test('fountain destinations keep their declared emblems without separate visual cards',()=>{
 const css=get('site/assets/fountain-carousel.css'),world=get('site/assets/home-world.mjs');
 assert.match(css,/inscriptions and original product emblems, never individual glass cards/);
 assert.match(css,/background:none;border:0;box-shadow:none;border-radius:0;backdrop-filter:none/);
 assert.match(world,/emblemSvg\(w.name\)/);
 assert.match(world,/ecosystemDestination\(w\)/);
});
test('the foreground uses the same artwork while the bas-relief preserves each product mark',()=>{
 for(const page of ['site/index.html','site/scenery/index.html']){
  const html=get(page);
  assert.match(html,/id="fountain-carved-relief"/);
  assert.match(html,/feComposite in="SourceAlpha" in2="down" operator="out"/);
 }
 const css=get('site/assets/fountain-carousel.css');
 assert.match(css,/filter:url\(#fountain-carved-relief\)/);
 const foreground=get('site/assets/fountain-foreground.css');
 assert.match(foreground,/--front-art-width:max\(100vw,177\.69svh\)/);
 assert.match(foreground,/--front-art-width:100vw/);
 assert.match(foreground,/--basin-x:\.384/);
 assert.match(foreground,/--basin-x:\.328/);
 assert.match(foreground,/prefers-reduced-motion:reduce/);
 for(const asset of ['juss-fountain-foreground.webp','juss-fountain-foreground-portrait.webp'])
  assert.ok(existsSync(new URL('../site/assets/'+asset,import.meta.url)));
 const motion=get('site/assets/fountain-foreground-water.mjs');
 assert.match(motion,/prefers-reduced-motion: reduce/);
 assert.match(motion,/document\.hidden/);
 assert.match(motion,/connection\?\.saveData/);
});
test('the exact left reference pieces are separate scenery, not a redrawn plate or click target',()=>{
 const css=get('site/assets/fountain-foreground.css'),scene=get('site/assets/fountain-foreground-water.mjs');
 assert.match(css,/\.fountain-source-left\{[^}]*pointer-events:none/s);
 assert.match(scene,/originalLeft\.setAttribute\('aria-hidden','true'\)/);
 assert.match(scene,/sky\.append\(originalLeft\)/);
 for(const piece of ['bank','water'])
  assert.ok(existsSync(new URL('../site/assets/juss-original-left-'+piece+'.webp',import.meta.url)));
});
