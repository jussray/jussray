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

test('the homepage makes scenery primary without removing working controls', () => {
  const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  assert.match(html, /<body class="home-world studio-world scenery-home">/);
  assert.match(html, /home-scene-scroll\.css">\s*<link rel="stylesheet" href="\/assets\/home-architecture-art\.css">/);
  assert.match(html, /<h1 class="scene-visually-hidden" id="landing-title">Creative Technology <span class="br">for a More Beautiful Life<\/span><\/h1>/);
  assert.doesNotMatch(html, /class="(?:stage-center|subline|pillars|sig)"/);
  assert.match(html, /<a class="scene-home-mark" href="\/"/);
  assert.match(html, /<details class="scene-ecosystem" id="scene-ecosystem" open>[^]*<h2 id="eco-title">Our Ecosystem<\/h2>/);
  assert.match(html, /<details class="scene-quote" id="scene-quote">[^]*data-home-quote-window/);
  assert.match(html, /quote\.open = desktop\.matches;/);
  assert.match(css, /\.scenery-home \.scene-ecosystem \{[^}]*bottom:[^}]*left: 50%/);
  assert.match(css, /--quote-window-center-x:\s*\.905;[^]*--quote-window-center-y:\s*\.415;/);
  assert.match(css, /\[data-wall="true"\]:is\(:hover,:focus-within\) \.quote-window-controls \{ opacity: 1; \}/);
  for (const id of ['site-navigation', 'home-search', 'ecoTrack', 'ecoPrev', 'ecoNext', 'ecoDots', 'sound', 'vol', 'atmo', 'scene-link-content']) {
    assert.equal([...html.matchAll(new RegExp('id="' + id + '"', 'g'))].length, 1, id);
  }
  for (const route of ['founder', 'portfolio', 'services', 'contact', 'licensing', 'returns']) {
    assert.ok(html.includes('href="/' + route + '.html"'), route);
  }
});
