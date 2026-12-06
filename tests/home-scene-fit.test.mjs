import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../site/assets/home-scene-scroll.css', import.meta.url), 'utf8');

test('home scenery shares an uncropped frame with its motion layers', () => {
  assert.match(css, /--home-scene-ratio:\s*calc\(1672 \/ 941\)/);
  assert.match(css, /sky-layer:not\(\.sky-sunset\)\s*\{\s*--home-scene-ratio:\s*calc\(836 \/ 470\)/);
  assert.match(css, /width:\s*min\(100%,\s*calc\(100svh \* var\(--home-scene-ratio\)\)\)/);
  assert.match(css, /background-size:\s*contain/);
  assert.match(css, /\.scene-motion-plate\s*\{[^}]*inset:\s*0;[^}]*width:\s*100%;[^}]*height:\s*100%/s);
  for (const [artWidth, artHeight] of [[1672, 941], [836, 470]]) {
    for (const [w, h] of [[320, 568], [390, 844], [693, 320], [768, 1024], [1366, 768], [1920, 1080]]) {
      const width = Math.min(w, h * artWidth / artHeight);
      const height = width * artHeight / artWidth;
      assert.ok(width <= w + 1e-9 && height <= h + 1e-9);
      assert.ok(Math.abs(width / height - artWidth / artHeight) < 1e-9);
    }
  }
});
