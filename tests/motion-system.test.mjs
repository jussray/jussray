// Guard: jussco home motion wiring + canon (never-fail-twice, Lane A 2026-12-19)
import {readFileSync} from "node:fs";import assert from "node:assert";
const html=readFileSync(new URL("../site/index.html",import.meta.url),"utf8");
const css=readFileSync(new URL("../site/assets/motion-system.css",import.meta.url),"utf8");
const fountain=readFileSync(new URL("../site/assets/home-fountain-art.css",import.meta.url),"utf8");
assert.match(html,/href="\/assets\/motion-system\.css"/,"index must link motion-system.css");
assert.match(html,/class="cinematic world-stage"/,"the full illustrated scene must not animate");
assert.match(html,/class="eco-band"/,"the rim controls must not fade or carry a glass overlay");
assert.match(html,/home-fountain-film\.mjs/,"homepage includes the cinemagraph controller");
assert.match(fountain,/prefers-reduced-motion: reduce[^}]*\.fountain-film[^}]*display: none/s,"reduce motion hides the cinemagraph");
assert.doesNotMatch(fountain,/repeating-linear-gradient|animation: fountain-water|filter: blur\(/,"never fake moving water with stripes or blur");
assert.match(css,/prefers-reduced-motion:reduce/,"kill switch missing");
assert.match(css,/animation:none!important/,"kill switch must stop animation");
assert.match(css,/cubic-bezier\(\.2,\.7,\.2,1\)/,"canon easing missing");
assert.match(css,/@supports \(animation-timeline:view\(\)\)/,"scroll reveal must be @supports-gated");
assert.doesNotMatch(css,/\.juss-reveal\{[^}]*opacity:0/,"reveal must not hide content by default");
console.log("jussray motion guard: PASS");
assert.doesNotMatch(css,/translateY|scale\(/,"geometry transforms break browser-proof alignment (PR #164)");
