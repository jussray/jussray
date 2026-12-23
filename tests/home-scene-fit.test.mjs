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
  assert.match(html, /<body class="home-world studio-world scenery-home fountain-home" data-foreground-fountain>/);
  assert.match(html, /home-scene-scroll\.css">\s*<link rel="stylesheet" href="\/assets\/home-fountain-art\.css">/);
  assert.match(html, /<h1 id="landing-title">Juss &amp; Co<\/h1>/);
  assert.match(html, /id="explore-ecosystem">Explore the Ecosystem/);
  assert.doesNotMatch(html, /class="(?:stage-center|subline|pillars|sig)"/);
  assert.match(html, /<a class="scene-home-mark" href="\/"/);
  assert.match(html, /<section class="scene-ecosystem" id="scene-ecosystem" data-fountain-rim aria-labelledby="eco-title">[^]*<h2 class="scene-visually-hidden" id="eco-title">Our Ecosystem<\/h2>/);
  assert.match(html, /<details class="scene-quote" id="scene-quote">[^]*data-home-quote-window/);
  assert.doesNotMatch(html, /quote\.open = desktop\.matches;/);
  assert.match(css, /\.scenery-home \.scene-ecosystem \{[^}]*bottom:[^}]*left: 50%/);
  assert.match(css, /--quote-window-center-x:\s*\.905;[^]*--quote-window-center-y:\s*\.415;/);
  for (const id of ['site-navigation', 'home-search', 'ecoTrack', 'ecoPrev', 'ecoNext', 'ecoDots', 'sound', 'vol', 'atmo', 'scene-link-content']) {
    assert.equal([...html.matchAll(new RegExp('id="' + id + '"', 'g'))].length, 1, id);
  }
  for (const route of ['founder', 'portfolio', 'services', 'contact', 'licensing', 'returns']) {
    assert.ok(html.includes('href="/' + route + '.html"'), route);
  }
});


test('fountain artwork is homepage-only, with native controls and reduced-motion support', () => {
  const art = readFileSync(new URL('../site/assets/juss-mermaid-fountain.webp', import.meta.url));
  const scene = readFileSync(new URL('../site/assets/home-fountain-art.css', import.meta.url), 'utf8');
  assert.equal(art.toString('ascii', 8, 12), 'WEBP');
  assert.match(scene, /--fountain-art: url\('\/assets\/juss-mermaid-fountain\.webp'\)/);
  assert.match(scene, /prefers-reduced-motion: reduce[^}]*\.fountain-film[^}]*display: none/s);
  for (const route of ['services.html', 'ideas.html', 'games/index.html']) {
    const html = readFileSync(new URL('../site/' + route, import.meta.url), 'utf8');
    assert.doesNotMatch(html, /home-fountain-art/);
  }
});

test('Links is safely left-anchored; its panel opens upwards from the same edge', () => {
  const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  const footer = css.match(/\.scenery-home\.home-world\.studio-world \.page-footer \{([^}]+)\}/)?.[1];
  const panel = css.match(/\.scenery-home \.scene-link-content \{([^}]+)\}/)?.[1];
  assert.ok(footer && panel);
  assert.match(footer, /left:\s*max\(var\(--scene-edge\), env\(safe-area-inset-left, 0px\)\)/);
  assert.match(footer, /right:\s*auto;/);
  assert.match(footer, /bottom:\s*var\(--scene-bottom\)/);
  assert.match(panel, /inset:\s*auto auto 54px 0;/);
  assert.match(panel, /env\(safe-area-inset-left, 0px\).*env\(safe-area-inset-right, 0px\)/);
  assert.match(html, /<div class="header-tools">[^]*?<details class="scene-tools">/);
  assert.match(html, /<footer class="page-footer"><details class="scene-links"><summary class="scene-trigger" aria-controls="scene-link-content">Links<\/summary>/);
});
