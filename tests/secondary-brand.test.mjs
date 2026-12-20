import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (file) => readFileSync(new URL('../site/' + file, import.meta.url), 'utf8');
test('secondary brand is opted in by all company pages but not the homepage', () => {
  for (const page of ['products', 'services', 'work', 'ideas', 'contact', 'founder', 'portfolio']) {
    assert.match(read(page + '.html'), /<body[^>]*class="studio-world company-secondary"/, page);
    assert.match(read(page + '.html'), /href="\/assets\/secondary-brand\.css"/, page);
  }
  assert.doesNotMatch(read('index.html'), /company-secondary/);
});
test('the shared theme preserves keyboard and reduced motion affordances', () => {
  const css = read('assets/secondary-brand.css');
  assert.match(css, /\.company-secondary[^\n]+:focus-visible/);
  assert.match(css, /prefers-reduced-motion: reduce[\s\S]+\.company-secondary[^\n]+\{\s*animation: none;\s*transition: none;/);
});
test('standalone Games Hub styles only its own chrome and leaves coming-soon actions distinct', () => {
  const game = read('games/index.html');
  assert.match(game, /#home\.studio-world \.hero-actions \.action\[href="#games"\]/);
  assert.match(game, /\.hero-actions \.action\.outline:not\(\.soon\)/);
  assert.match(game, /<body id="home" class="studio-world">/);
});
