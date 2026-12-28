import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const home = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');

test('My Juss navigates to the existing FCR member entrance, not a coming-soon toast', () => {
  const account = home.match(/<a\b[^>]*class="hdr-btn account"[^>]*>/)?.[0];
  assert.ok(account, 'My Juss must be a navigation link');
  assert.match(account, /href="https:\/\/foundercontrolroom\.org\/welcome"/);
  assert.match(account, /aria-label="My Juss — sign in to Founder Control Room"/);
  assert.doesNotMatch(account, /data-soon|target=|coming soon/i);
  assert.doesNotMatch(home, /My Juss accounts are coming soon/);
});
