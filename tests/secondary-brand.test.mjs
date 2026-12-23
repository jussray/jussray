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

test('founder route preserves the approved public meaning and evidence-first copy', () => {
  const page = read('founder.html');
  assert.match(page, /<h1>I build what I wish existed\.<\/h1>/);
  assert.match(page, /Juss stands for Just Use Self Sufficiency\. It is a reminder I gave myself: keep going\./);
  assert.deepEqual([...page.matchAll(/<h2>([^<]+)<\/h2>/g)].map(x=>x[1]),
    ['Why Juss &amp; Co exists','What I actually do','What we are building','The work is still becoming']);
  assert.match(page, /<link rel="canonical" href="https:\/\/www\.jussco\.company\/founder\.html">/);
  const main=page.slice(page.indexOf('<main'),page.indexOf('</main>'));
  for (const href of ['/work.html','/portfolio.html','/services.html','https://github.com/jussray']) {
    assert.ok(main.includes('href="'+href+'"'),href);
  }
});
