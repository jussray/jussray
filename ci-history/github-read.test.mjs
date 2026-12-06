import test from 'node:test';
import assert from 'node:assert/strict';
import { createGithubRead } from './github-read.mjs';
function fixture(statuses, retryBudget = 12) {
  const calls = [], delays = [];
  const get = createGithubRead({ token: 'test-only', retryBudget,
    sleep: async ms => { delays.push(ms); },
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      const status = statuses.shift();
      if (status instanceof Error) throw status;
      return new Response('{}', { status });
    } });
  return { get, calls, delays };
}
test('recovers from bounded transient read errors', async () => {
  const {get,calls,delays}=fixture([502,503,200]);
  assert.deepEqual(await get('/repos/example/repo'), {});
  assert.deepEqual(delays,[250,500]);
  assert.equal(calls.length,3);
  assert(calls.every(c=>c.options.method==='GET'&&c.options.redirect==='error'));
});
test('never retries auth, rate limit or ambiguous network failures', async () => {
  for (const status of [401,403,429,500,new Error('network')]) {
    const {get,calls}=fixture([status]);
    await assert.rejects(get('/repos/example/repo'));
    assert.equal(calls.length,1);
  }
});
test('bounds retries globally and per read', async () => {
  const x=fixture([502,200,503],1);
  await x.get('/repos/example/repo');
  await assert.rejects(x.get('/repos/example/repo'),/github_http_503/);
  assert.equal(x.calls.length,3);
  const y=fixture([504,504,504]);
  await assert.rejects(y.get('/repos/example/repo'),/github_http_504/);
  assert.equal(y.calls.length,3);
});
test('rejects unsafe request targets without contacting provider', async () => {
  const {get,calls}=fixture([]);
  for (const p of ['https://other.example/', '/repos/../user', '/repos/a/b#x','/repos/a/b\\x']) await assert.rejects(get(p),/invalid_github_path/);
  assert.equal(calls.length,0);
});
