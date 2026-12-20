// Guard: jussco home motion wiring + canon (never-fail-twice, Lane A 2026-12-19)
import {readFileSync} from "node:fs";import assert from "node:assert";
const html=readFileSync(new URL("../site/index.html",import.meta.url),"utf8");
const css=readFileSync(new URL("../site/assets/motion-system.css",import.meta.url),"utf8");
assert.match(html,/href="\/assets\/motion-system\.css"/,"index must link motion-system.css");
assert.match(html,/class="cinematic world-stage juss-rise"/,"hero stage must carry juss-rise");
assert.match(html,/class="eco-band glass juss-reveal"/,"eco band must carry juss-reveal");
assert.match(css,/prefers-reduced-motion:reduce/,"kill switch missing");
assert.match(css,/animation:none!important/,"kill switch must stop animation");
assert.match(css,/cubic-bezier\(\.2,\.7,\.2,1\)/,"canon easing missing");
assert.match(css,/@supports \(animation-timeline:view\(\)\)/,"scroll reveal must be @supports-gated");
assert.doesNotMatch(css,/\.juss-reveal\{[^}]*opacity:0/,"reveal must not hide content by default");
console.log("jussray motion guard: PASS");
assert.doesNotMatch(css,/translateY|scale\(/,"geometry transforms break browser-proof alignment (PR #164)");
