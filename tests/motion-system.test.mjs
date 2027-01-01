// Guard: jussco home motion wiring + canon (never-fail-twice, Lane A 2026-12-19)
import {readFileSync} from "node:fs";import assert from "node:assert";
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
assert.match(water,/2\.4\+\.32/,"water timing is deliberately slower and less mechanical");
assert.match(foreground,/animation-name:fountain-ribbon/,"the continuous water ribbon has its own slow shimmer");
assert.match(foreground,/@keyframes fountain-ribbon/,"ribbon shimmer keyframes are present");
assert.match(water,/connection\?\.saveData/,"motion respects data saving");
assert.match(water,/paused\|\|document\.hidden/,"hidden documents stop motion");
assert.match(water,/button\.addEventListener\('click',\(\)=>\{paused=!paused;sync\(\)\}\)/,"the actual control changes motion state");
for(const layer of ['water-ribbon','water-stream','water-splash','water-reflection'])assert.ok(water.includes(layer),"real layered water: "+layer);
assert.doesNotMatch(fountain+foreground,/repeating-linear-gradient|animation: fountain-water|filter: blur\(/,"never fake moving water with stripes or blur");
assert.match(css,/prefers-reduced-motion:reduce/,"kill switch missing");
assert.match(css,/animation:none!important/,"kill switch must stop animation");
assert.match(css,/@keyframes juss-rise\\{from\\{opacity:\\.(?:8|9)\\d*\\}to\\{opacity:1\\}\\}/,"rise must keep content visibly readable during stagger delay");
assert.match(css,/@keyframes juss-reveal\\{from\\{opacity:\\.(?:8|9)\\d*\\}to\\{opacity:1\\}\\}/,"scroll reveal must remain readable throughout the reveal");
assert.match(css,/cubic-bezier\(\.2,\.7,\.2,1\)/,"canon easing missing");
assert.match(css,/@supports \(animation-timeline:view\(\)\)/,"scroll reveal must be @supports-gated");
assert.doesNotMatch(css,/\.juss-reveal\{[^}]*opacity:0/,"reveal must not hide content by default");
const services=readFileSync(new URL("../site/services.html",import.meta.url),"utf8");
assert.match(services,/href="\/assets\/motion-system\.css"/,"services must link motion-system.css (2026-12-22 audit: money door was static)");
assert.match(css,/body\.company-secondary \.hero>\*/,"services hero rise wiring missing");
assert.match(css,/body\.company-secondary main>section:not\(\.hero\)/,"services scroll reveal wiring missing");
console.log("jussray motion guard: PASS");
assert.doesNotMatch(css,/translateY|scale\(/,"geometry transforms break browser-proof alignment (PR #164)");
