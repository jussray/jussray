// Regression: Sync Party's founder-declared public link (Juss, 2026-10-14, 7e239ec)
// must stay in the registry and in the current public Games Hub. A bare "link coming"
// state for a world declared Live contradicts the truth rules in CLAUDE.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SITE = new URL('../site/', import.meta.url);
const SYNC_URL = 'https://sync.jussco.company/';

test('worlds.json declares the verified SYNC Party link', () => {
  const registry = JSON.parse(readFileSync(fileURLToPath(new URL('data/worlds.json', SITE)), 'utf8'));
  const sync = registry.worlds.find((w) => w.name === 'Sync Party');
  assert.ok(sync, 'Sync Party world exists');
  assert.equal(sync.st, 'live');
  assert.equal(sync.link?.url, SYNC_URL);
  assert.equal(sync.held, undefined, 'a held "link coming" state must not coexist with a declared link');
});

test('the public homepage reaches Games Hub, whose Live SYNC card links to the canonical game', () => {
  const home = readFileSync(fileURLToPath(new URL('index.html', SITE)), 'utf8');
  const hub = readFileSync(fileURLToPath(new URL('games/index.html', SITE)), 'utf8');
  assert.ok(home.includes('href="https://games.jussco.company/"'), 'homepage links the standalone Games Hub');
  const marker = '<h4>⚡ Live Site SYNC</h4>';
  const start = hub.indexOf(marker);
  assert.ok(start >= 0, 'live SYNC edition exists');
  const entry = hub.slice(start, hub.indexOf('</div>', start));
  assert.ok(entry.includes(`href="${SYNC_URL}"`), 'live card uses the verified SYNC destination');
  assert.doesNotMatch(entry, /link coming|Public link being added/i);
});
