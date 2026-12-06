import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../site/assets/home-scene-scroll.css',import.meta.url),'utf8');
test('home scenery uses bounded width and shares geometry across layers',()=>{
  assert.match(css,/--home-scene-width: min\(100vw, calc\(100lvh \* 1648 \/ 928\)\)/);
  assert.match(css,/background-size: var\(--home-scene-width\) auto/);
  assert.match(css,/top: var\(--home-scene-top\)/);
  for(const [w,h] of [[320,568],[390,844],[693,320],[768,1024],[1366,768],[1920,1080]]){
    const width=Math.min(w,h*1648/928),height=width*928/1648;
    assert.ok(width<=w+1e-9&&height<=h+1e-9);
    assert.ok(Math.abs(width/height-1648/928)<1e-9);
  }
});
