import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

// Exercise the actual trusted workflow payload, not a second receipt implementation.
const workflow = readFileSync(new URL('../.github/workflows/merge-observation.yml', import.meta.url), 'utf8');
const script = workflow.match(/node <<'NODE'\n([\s\S]*?)\n          NODE\n/)?.[1];
assert.ok(script, 'receipt workflow must contain an executable Node payload');
const repo = 'jussray/jussray';
const founder = { login: 'jussray', id: 286642846, type: 'User' };
const fixture = () => ({ action: 'closed', sender: founder, pull_request: {
  number: 1, merged: true, merged_at: '2026-12-08T00:00:00Z', merged_by: founder,
  base: { repo: { full_name: repo }, ref: 'main', sha: 'b'.repeat(40) },
  head: { sha: 'a'.repeat(40) }, merge_commit_sha: 'c'.repeat(40),
}});
function execute(event) {
  const cwd = mkdtempSync(join(tmpdir(), 'merge-observation-'));
  try {
    const eventPath = join(cwd, 'event.json');
    const summaryPath = join(cwd, 'summary');
    const receiptPath = join(cwd, 'artifacts', 'merge-observation.json');
    writeFileSync(eventPath, JSON.stringify(event));
    const run = spawnSync(process.execPath, ['-'], { cwd, input: script, encoding: 'utf8', env: {
      ...process.env, GITHUB_EVENT_PATH: eventPath, GITHUB_REPOSITORY: repo,
      GITHUB_RUN_ID: '42', GITHUB_STEP_SUMMARY: summaryPath,
    }});
    assert.ifError(run.error);
    return { status: run.status, stderr: run.stderr,
      receipt: existsSync(receiptPath) ? JSON.parse(readFileSync(receiptPath, 'utf8')) : null,
      summary: existsSync(summaryPath) ? readFileSync(summaryPath, 'utf8') : '',
    };
  } finally { rmSync(cwd, { recursive: true, force: true }); }
}
test('founder merge records exact identities but grants no release authority', () => {
  const result = execute(fixture());
  assert.equal(result.status, 0, result.stderr);
  const r = result.receipt;
  assert.equal(r.founderAccountMergeObserved, true);
  assert.equal(r.headSha, 'a'.repeat(40));
  assert.equal(r.baseSha, 'b'.repeat(40));
  assert.equal(r.mergeCommitSha, 'c'.repeat(40));
  assert.equal(r.releaseAuthorized, false);
  for (const field of ['administratorBypass','humanUiAction','requiredChecks','deployment','mergeMode']) assert.equal(r[field], 'UNKNOWN');
  assert.ok(result.summary.includes('Observed merge receipt'));
});
test('bot merge is not founder-account merge', () => {
  const event = fixture(); event.pull_request.merged_by = { ...founder, type: 'Bot' };
  const r = execute(event); assert.equal(r.status, 0); assert.equal(r.receipt.founderAccountMergeObserved, false);
});
test('auto-merge actor is recorded independently', () => {
  const event = fixture(); event.pull_request.auto_merge = { enabled_by: founder };
  const r = execute(event); assert.equal(r.status, 0); assert.equal(r.receipt.autoMergeEnabledBy.id, founder.id);
  assert.equal(r.receipt.humanUiAction, 'UNKNOWN');
});
for (const [name, change] of [
  ['unmerged PR', e => { e.pull_request.merged = false; }],
  ['wrong repository', e => { e.pull_request.base.repo.full_name = 'other/repo'; }],
  ['wrong branch', e => { e.pull_request.base.ref = 'dev'; }],
  ['wrong event action', e => { e.action = 'opened'; }],
]) test(`rejects ${name} without a receipt`, () => {
  const event = fixture(); change(event);
  const r = execute(event); assert.notEqual(r.status, 0); assert.equal(r.receipt, null);
});
test('missing or malformed SHA stays unknown', () => {
  const event = fixture(); event.pull_request.head.sha = 'invalid'; delete event.pull_request.merge_commit_sha;
  const r = execute(event); assert.equal(r.status, 0); assert.equal(r.receipt.headSha, null); assert.equal(r.receipt.mergeCommitSha, null);
});
