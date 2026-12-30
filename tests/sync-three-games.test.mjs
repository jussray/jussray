import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// Guard (Lane B 2026-12-29): Sync is three games (Party/Chat/Loveable-family),
// never "editions" in reader-facing copy or structured data on the company
// games hub. CSS class names are not reader copy and are out of scope here.
const html = readFileSync(new URL('../site/games/index.html', import.meta.url), 'utf8');
const visible = html.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ');
test('games hub never calls Sync games editions', () => {
  assert.doesNotMatch(visible, /\beditions?\b/i);
  assert.doesNotMatch(html, /SYNC game editions/i);
});
test('games hub names the three Sync games', () => {
  assert.match(visible, /Chat SYNC/);
  assert.match(visible, /Lovable SYNC/);
  assert.match(html, /three distinct SYNC games/i);
});
