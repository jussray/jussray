// Guard: jussco home motion wiring + canon (never-fail-twice, Lane A 2026-12-19)
import {readFileSync} from "node:fs";import assert from "node:assert";
import test from "node:test";import {runInNewContext} from "node:vm";
const html=readFileSync(new URL("../site/index.html",import.meta.url),"utf8");
const css=readFileSync(new URL("../site/assets/motion-system.css",import.meta.url),"utf8");
const fountain=readFileSync(new URL("../site/assets/home-fountain-art.css",import.meta.url),"utf8");
assert.match(html,/href="\/assets\/motion-system\.css"/,"index must link motion-system.css");
assert.match(html,/class="cinematic world-stage"/,"the full illustrated scene must not animate");
assert.match(html,/class="eco-band"/,"the rim controls must not fade or carry a glass overlay");
// The original film plate was superseded by the exact founder-marked
// foreground artwork and its layered motion controller, shared with Scenery.
const scene=readFileSync(new URL("../site/scenery/index.html",import.meta.url),"utf8");
const foreground=readFileSync(new URL("../site/assets/fountain-foreground.css",import.meta.url),"utf8");
const water=readFileSync(new URL("../site/assets/fountain-foreground-water.mjs",import.meta.url),"utf8");
for(const page of [html,scene]){
 assert.match(page,/src="\/assets\/fountain-foreground-water\.mjs"/,"the actual foreground-water controller is wired");
 assert.match(page,/id="fountain-motion"/,"motion has a real pausable control");
 assert.doesNotMatch(page,/src="[^"]*home-fountain-film\.mjs"/,"do not restore the displaced cinema plate");
}
assert.match(foreground,/prefers-reduced-motion:reduce[^}]*\.fountain-water\{display:none!important/s,"reduced motion hides water");
assert.match(foreground,/\.fountain-water\[data-paused\] path\{animation-play-state:paused\}/,"pause stops all water path animations");
assert.match(foreground,/\.fountain-water[^}]*pointer-events:none/s,"water cannot intercept controls");
assert.match(water,/matchMedia\('\(prefers-reduced-motion: reduce\)'\)/,"motion respects preference");
assert.match(water,/connection\?\.saveData/,"motion respects data saving");
assert.match(water,/paused\|\|document\.hidden/,"hidden documents stop motion");
assert.match(water,/button\.addEventListener\('click',\(\)=>\{paused=!paused;sync\(\)\}\)/,"the actual control changes motion state");
for(const layer of ['water-ribbon','water-stream','water-splash','water-reflection'])assert.ok(water.includes(layer),"real layered water: "+layer);
assert.doesNotMatch(fountain+foreground,/repeating-linear-gradient|animation: fountain-water|filter: blur\(/,"never fake moving water with stripes or blur");
assert.match(css,/prefers-reduced-motion:reduce/,"kill switch missing");
assert.match(css,/animation:none!important/,"kill switch must stop animation");
assert.match(css,/cubic-bezier\(\.2,\.7,\.2,1\)/,"canon easing missing");
assert.match(css,/@supports \(animation-timeline:view\(\)\)/,"scroll reveal must be @supports-gated");
assert.doesNotMatch(css,/\.juss-reveal\{[^}]*opacity:0/,"reveal must not hide content by default");
const services=readFileSync(new URL("../site/services.html",import.meta.url),"utf8");
assert.match(services,/href="\/assets\/motion-system\.css"/,"services must link motion-system.css (2026-12-22 audit: money door was static)");
assert.match(css,/body\.company-secondary \.hero>\*/,"services hero rise wiring missing");
assert.match(css,/body\.company-secondary main>section:not\(\.hero\)/,"services scroll reveal wiring missing");
console.log("jussray motion guard: PASS");
assert.doesNotMatch(css,/translateY|scale\(/,"geometry transforms break browser-proof alignment (PR #164)");


const controller=readFileSync(new URL('../site/assets/fountain-foreground-water.mjs',import.meta.url),'utf8');
const artCss=readFileSync(new URL('../site/assets/fountain-foreground.css',import.meta.url),'utf8');
class Target {
  constructor(){this.listeners=new Map();}
  addEventListener(type,listener){this.listeners.set(type,listener);}
  emit(type){this.listeners.get(type)?.();}
}
class Element extends Target {
  constructor(tag){super();this.tag=tag;this.attributes=new Map();this.children=[];this.classes=new Set();this.classList={add:(...names)=>names.forEach(name=>this.classes.add(name))};this.style={setProperty(){}};}
  set className(value){this.classes=new Set(value.split(/\s+/));}
  setAttribute(name,value){this.attributes.set(name,String(value));}
  getAttribute(name){return this.attributes.get(name)??null;}
  removeAttribute(name){this.attributes.delete(name);}
  toggleAttribute(name,enabled){enabled?this.setAttribute(name,''):this.removeAttribute(name);}
  append(...children){this.children.push(...children);}
  select(predicate){return this.children.flatMap(el=>[...(predicate(el)?[el]:[]),...el.select(predicate)]);}
  querySelector(tag){return this.select(el=>el.tag===tag)[0]??null;}
}
function fixture({portrait=false,reduce=false,saveData=false}={}){
  const doc=new Target(),button=new Element('button'),sky=new Element('div'),reduced=new Target(),layout=new Target(),connection=new Target();
  let visibility;
  class VisibilityObserver {
    constructor(callback,options){this.callback=callback;this.options=options;}
    observe(target){this.target=target;visibility=this;}
    disconnect(){}
  }
  Object.assign(reduced,{matches:reduce});Object.assign(layout,{matches:portrait});Object.assign(connection,{saveData});
  Object.assign(doc,{hidden:false,querySelector:s=>s==='#fountain-motion'?button:sky,
    createElement:tag=>new Element(tag),createElementNS:(_ns,tag)=>new Element(tag)});
  runInNewContext(controller,{document:doc,navigator:{connection},matchMedia:q=>q.includes('reduced-motion')?reduced:layout,IntersectionObserver:VisibilityObserver});
  visibility?.callback([{isIntersecting:true}]);
  return {doc,button,sky,reduced,layout,connection,visibility,
    art:sky.children.find(x=>x.classes.has('fountain-art-motion')),water:sky.children.find(x=>x.classes.has('fountain-water'))};
}
const samples=(pane,name)=>pane.select(el=>el.classes.has(name));
const plate=pane=>pane.querySelector('image');
test('exact plate samples move existing mermaid hair/tail, waterfall and lotus pixels on both viewports',()=>{
  const f=fixture();assert.ok(f.art,'source artwork motion missing');
  assert.equal(f.art.getAttribute('aria-hidden'),'true');
  assert.equal(f.art.children.length,2);
  const [desktop,mobile]=f.art.children;
  for(const pane of f.art.children){
    for(const [name,count] of [['mermaid-tail',1],['mermaid-hair',1],['distant-waterfall',2],['floating-lotus',4]]){
      assert.equal(samples(pane,name).length,count,name);
      for(const el of samples(pane,name))assert.equal(el.getAttribute('href'),'#'+plate(pane).getAttribute('id'));
    }
    assert.equal(pane.select(el=>el.tag==='mask').length,8);
  }
  assert.equal(plate(desktop).getAttribute('href'),'/assets/juss-fountain-foreground.webp');
  assert.equal(plate(mobile).getAttribute('href'),null);
  f.layout.matches=true;f.layout.emit('change');
  assert.equal(plate(desktop).getAttribute('href'),null);
  assert.equal(plate(mobile).getAttribute('href'),'/assets/juss-fountain-foreground-portrait.webp');
  for(const name of ['fountain-tail-sway','fountain-hair-sway','fountain-lotus-drift','fountain-fall-pixels']) assert.match(artCss,new RegExp('@keyframes '+name+'[^}]*\\{[^}]*transform:translate'));
});
test('existing pause, visibility and reduced motion apply to art and fountain water',()=>{
  const f=fixture();assert.ok(f.art,'source artwork motion missing');
  f.button.emit('click');assert.equal(f.art.getAttribute('data-paused'),'');assert.equal(f.water.getAttribute('data-paused'),'');
  f.button.emit('click');assert.equal(f.art.getAttribute('data-paused'),null);assert.equal(f.water.getAttribute('data-paused'),null);
  f.doc.hidden=true;f.doc.emit('visibilitychange');assert.equal(f.art.getAttribute('data-paused'),'');assert.equal(f.water.getAttribute('data-paused'),'');
  f.doc.hidden=false;f.doc.emit('visibilitychange');assert.equal(f.art.getAttribute('data-paused'),null);
  f.reduced.matches=true;f.reduced.emit('change');assert.equal(f.art.hidden,true);assert.equal(f.water.hidden,true);
  assert.equal(f.button.disabled,true);assert.equal(plate(f.art.children[0]).getAttribute('href'),null);
  assert.match(artCss,/\.fountain-art-motion\[data-paused\] \.scene-art-sample\{animation-play-state:paused\}/);
});
test('viewport exit pauses the whole fountain scene and re-entry resumes it',()=>{
  const f=fixture();assert.ok(f.visibility,'visibility observer missing');
  assert.equal(f.visibility.options.rootMargin,'120px 0px');
  assert.equal(f.visibility.target,f.sky);
  f.visibility.callback([{isIntersecting:false}]);
  assert.equal(f.art.getAttribute('data-paused'),'');
  assert.equal(f.water.getAttribute('data-paused'),'');
  assert.equal(f.button.textContent,'Play scene motion');
  assert.equal(f.button.getAttribute('aria-pressed'),'false');
  f.visibility.callback([{isIntersecting:true}]);
  assert.equal(f.art.getAttribute('data-paused'),null);
  assert.equal(f.water.getAttribute('data-paused'),null);
  assert.equal(f.button.textContent,'Pause scene motion');
  assert.equal(f.button.getAttribute('aria-pressed'),'true');
});
test('reduced motion and data saving avoid loading extra motion art',()=>{
  for(const options of [{reduce:true},{saveData:true}]){
    const f=fixture(options);assert.ok(f.art,'source artwork motion missing');
    assert.equal(f.art.hidden,true);assert.equal(f.water.hidden,true);assert.equal(f.button.disabled,true);
    for(const pane of f.art.children)assert.equal(plate(pane).getAttribute('href'),null);
  }
});
