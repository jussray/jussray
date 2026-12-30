import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { servePublicEvidence } from "../workers/public-evidence.mjs";

// Recurrence guard for the 2026-12-30 evidence 404: the guarded release only
// deploys when this Worker (or its wrangler config) changes in the exact
// main commit. This sentinel pins the route/schema contract so a re-arm
// commit always carries a real, tested contract, never a bare touch.
test("wrangler routes pin both public-evidence doors", () => {
  const cfg = readFileSync(new URL("../wrangler.evidence.jsonc", import.meta.url), "utf8");
  assert.match(cfg, /"name":\s*"jussco-public-evidence"/);
  assert.match(cfg, /www\.jussco\.company\/api\/public-evidence\*/);
  assert.match(cfg, /"jussco\.company\/api\/public-evidence\*"/);
});
test("handler serves schema on allowed host, 404 elsewhere", async () => {
  const fetcher = async () => ({ ok: false });
  const ok = await servePublicEvidence(new Request("https://www.jussco.company/api/public-evidence"), { fetcher });
  assert.equal(ok.status, 200);
  const data = await ok.json();
  assert.equal(data.schema, "jussco/public-evidence@v1");
  assert.deepEqual(data.sources, []);
  const denied = await servePublicEvidence(new Request("https://example.com/api/public-evidence"), { fetcher });
  assert.equal(denied.status, 404);
});
