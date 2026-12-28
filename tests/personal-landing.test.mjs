import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const profile = readFileSync(new URL('../docs/profile/index.html', import.meta.url), 'utf8');
test('personal profile remains its own canonical page and links to the company founder and services', () => {
  assert.match(profile, /<link rel="canonical" href="https:\/\/jussray\.github\.io\/jussray\/profile\/"\s*\/>/);
  assert.match(profile, /<a[^>]+href="https:\/\/www\.jussco\.company\/founder\.html"[^>]*>[^<]*Company founder page/);
  assert.match(profile, /<a[^>]+href="https:\/\/www\.jussco\.company\/services\.html"[^>]*>[^<]*Work with me/);
  assert.doesNotMatch(profile, /href="\.\.\/"[^>]*>\s*(Work with me|Focused services)/);
});
test('personal story has a dated public timeline, not private mail or unsupported endorsements', () => {
  assert.match(profile, /id="journey"/);
  assert.match(profile, /2024[\s\S]*Juss Beautiful Hair/);
  assert.match(profile, /June 29, 2026[\s\S]*9387fba20095052679d0088054427366cb5c9884/);
  assert.match(profile, /September 2026[\s\S]*Johnstown AI Center/);
  assert.match(profile, /https:\/\/www\.jussco\.company\/creative-history\.html/);
  assert.doesNotMatch(profile, /mail\.google\.com|Official OpenAI Partner|world.first/i);
});
test('existing company art is reused with an immersive layer and a mobile crop', () => {
  assert.match(profile, /https:\/\/www\.jussco\.company\/assets\/juss-fountain-foreground\.webp/);
  assert.match(profile, /https:\/\/www\.jussco\.company\/assets\/juss-fountain-foreground-portrait\.webp/);
  assert.match(profile, /\.profile-scene\{[^}]*pointer-events:none/);
  assert.match(profile, /<div class="profile-scene" aria-hidden="true"><\/div>/);
});
