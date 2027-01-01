import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const file = name => new URL('../site/games/lumora/' + name, import.meta.url);
const html = readFileSync(file('index.html'), 'utf8');

test('LUMORA public carrier does not regress the authored immersive welcome into the legacy shell', () => {
  assert.match(html, /<dialog[^>]+id="lumora-welcome"/);
  assert.match(html, /<button[^>]+id="lumora-enter"[^>]*>Enter the forest<\/button>/);
  assert.match(html, /welcome\.showModal\(\)/);
  assert.match(html, /welcome\.close\(\)/);
  assert.match(html, /body:has\(\.lumora-welcome\[open\]\) #world/);
  assert.match(html, /@media\(prefers-reduced-motion:no-preference\)/);
  assert.match(html, /<canvas id="world"/);
  assert.match(html, /id="game-hub-back" href="\/"/);
});

test('LUMORA public carrier ships the local game dependencies and guardian boundary', () => {
  for (const name of ['src/learning/validateTrace.mjs','src/world/explorer-outfit.mjs']) {
    assert.ok(html.includes('from "./'+name+'"'));
    assert.ok(readFileSync(file(name)).length);
  }
  assert.match(html, /id="explorer-outfit"/);
  assert.match(html, /id="remember-outfit" type="checkbox"/);
  assert.match(html, /id="multiplayer" type="checkbox" disabled/);
  assert.match(html, /No child data is sent/);
});
