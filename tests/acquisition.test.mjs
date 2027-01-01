import test from "node:test";
import assert from "node:assert/strict";
import worker, {
  AcquisitionControl,
  AcquisitionTarget,
  TARGETS,
  validateInterest,
  publicSnapshot,
  verifyAccess
} from "../workers/acquisition.mjs";

class FakeStorage {
  constructor() { this.data = new Map(); this.tail = Promise.resolve(); }
  clone(value) { return value == null ? value : structuredClone(value); }
  async get(key) { return this.clone(this.data.get(key)); }
  async put(key, value) { this.data.set(key, this.clone(value)); }
  async list(options = {}) {
    const out = new Map();
    for (const [key, value] of this.data.entries()) {
      if (key.startsWith(options.prefix || "")) out.set(key, this.clone(value));
    }
    return out;
  }
  async transaction(callback) {
    const previous = this.tail;
    let release;
    this.tail = new Promise(resolve => { release = resolve; });
    await previous;
    const txn = {
      get: async key => this.clone(this.data.get(key)),
      put: async (key, value) => { this.data.set(key, this.clone(value)); },
      delete: async key => { this.data.delete(key); }
    };
    try { return await callback(txn); }
    finally { release(); }
  }
}
const makeState = () => ({ storage: new FakeStorage() });
const id = () => crypto.randomUUID();
const record = (overrides = {}) => ({
  id: id(),
  targetId: "founder-control-room",
  company: "Example Holdings",
  email: "acquisitions@example.test",
  amountCents: 12500000,
  idempotencyKey: id(),
  payloadHash: "payload-hash",
  verificationHash: "code-hash",
  verificationExpiresAt: Date.now() + 600000,
  verificationAttempts: 0,
  verificationEmailState: "pending",
  notificationState: "not_sent",
  status: "pending_verification",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  verifiedAt: null,
  ...overrides
});
async function doRequest(stub, path, method = "GET", body = null) {
  const response = await stub.fetch(new Request("https://do.test" + path, {
    method,
    headers: body === null ? {} : { "Content-Type": "application/json" },
    body: body === null ? undefined : JSON.stringify(body)
  }));
  return { status: response.status, body: await response.json() };
}
function limiter() { return { limit: async () => ({ success: true }) }; }
function makeEnv() {
  const control = new AcquisitionControl(makeState());
  const targetInstances = new Map();
  const targetNamespace = {
    getByName(name) {
      if (!targetInstances.has(name)) targetInstances.set(name, new AcquisitionTarget(makeState()));
      const instance = targetInstances.get(name);
      return { fetch: request => instance.fetch(request) };
    }
  };
  const controlStub = { fetch: request => control.fetch(request) };
  const sent = [];
  const env = {
    ACQUISITION_CONTROL: { getByName: () => controlStub },
    ACQUISITION_TARGETS: targetNamespace,
    ACQUISITION_READ_LIMITER: limiter(),
    ACQUISITION_WRITE_LIMITER: limiter(),
    RESEND_API_KEY: "fixture-key-that-is-not-a-secret",
    ACQUISITION_FROM_EMAIL: "verify@example.test",
    ACQUISITION_FOUNDER_EMAIL: "founder@example.test",
    ACQUISITION_ADMIN_EMAIL: "founder@example.test",
    ACQUISITION_VERIFY_PEPPER: "x".repeat(48),
    FETCH: async (url, init) => {
      sent.push({ url, init, payload: JSON.parse(init.body) });
      return Response.json({ id: "fixture-email-id" }, { status: 200 });
    }
  };
  return { env, control, targetInstances, sent };
}
const originHeaders = {
  Origin: "https://www.jussco.company",
  "CF-Connecting-IP": "203.0.113.20",
  "Content-Type": "application/json"
};
function apiRequest(path, method = "GET", body = null) {
  return new Request("https://www.jussco.company" + path, {
    method,
    headers: originHeaders,
    body: body === null ? undefined : JSON.stringify(body)
  });
}
async function enable(control) {
  await control.fetch(new Request("https://do.test/status", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enabled: true, updatedBy: "fixture@example.test" })
  }));
}

test("target registry has unique stable IDs and separate target scopes", () => {
  const ids = TARGETS.map(target => target.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.includes("olympus"));
  assert.ok(ids.includes("medusa"));
  assert.ok(ids.includes("sarissa"));
  assert.ok(ids.includes("jussco-ecosystem"));
  assert.ok(!ids.includes("human-auth-engine"), "unverified separable capabilities are not offered as targets");
});

test("interest validation requires an adult authorized representative and non-binding acknowledgement", () => {
  const good = {
    targetId: "founder-control-room",
    company: "Example Holdings",
    email: "Buyer@Example.test",
    amount: "125000",
    idempotencyKey: id(),
    adultAttestation: true,
    authorizedRepresentative: true,
    nonBindingAcknowledged: true,
    privacyAcknowledged: true,
    website: ""
  };
  const valid = validateInterest(good);
  assert.equal(valid.email, "buyer@example.test");
  assert.equal(valid.amountCents, 12500000);
  for (const patch of [
    { adultAttestation: false },
    { authorizedRepresentative: false },
    { nonBindingAcknowledged: false },
    { privacyAcknowledged: false },
    { targetId: "unknown-target" },
    { amount: "125000.50" },
    { email: "not-an-email" },
    { website: "spam" },
    { idempotencyKey: "not-a-uuid" }
  ]) assert.equal(validateInterest({ ...good, ...patch }), null);
});

test("control object defaults OFF and persists explicit state", async () => {
  const control = new AcquisitionControl(makeState());
  const initial = await doRequest(control, "/status");
  assert.equal(initial.body.enabled, false);
  const changed = await doRequest(control, "/status", "POST", { enabled: true, updatedBy: "founder@example.test" });
  assert.equal(changed.body.enabled, true);
  assert.equal((await doRequest(control, "/status")).body.enabled, true);
});

test("target counters are isolated and public snapshots contain no bidder information", async () => {
  const one = new AcquisitionTarget(makeState());
  const two = new AcquisitionTarget(makeState());
  const entry = record();
  await doRequest(one, "/pending", "POST", entry);
  const verified = await doRequest(one, "/verify", "POST", {
    id: entry.id, verificationHash: entry.verificationHash, now: new Date().toISOString()
  });
  assert.equal(verified.body.verified, true);
  const snapshot = (await doRequest(one, "/snapshot")).body;
  assert.equal(snapshot.amountCents, entry.amountCents);
  assert.deepEqual(Object.keys(publicSnapshot(snapshot)).sort(), ["highestAmountCents", "updatedAt"]);
  assert.equal((await doRequest(two, "/snapshot")).body.amountCents, null);
  assert.equal(JSON.stringify(snapshot).includes(entry.email), false);
  assert.equal(JSON.stringify(snapshot).includes(entry.company), false);
});

test("same idempotency key cannot create a second record or replay different payload", async () => {
  const target = new AcquisitionTarget(makeState());
  const first = record();
  const created = await doRequest(target, "/pending", "POST", first);
  assert.equal(created.body.id, first.id);
  const duplicate = record({
    id: id(),
    idempotencyKey: first.idempotencyKey,
    payloadHash: first.payloadHash,
    verificationHash: "rotated-code-hash"
  });
  const replay = await doRequest(target, "/pending", "POST", duplicate);
  assert.equal(replay.body.duplicate, true);
  assert.equal(replay.body.id, first.id);
  const conflict = await doRequest(target, "/pending", "POST", {
    ...duplicate, payloadHash: "different-payload"
  });
  assert.equal(conflict.body.conflict, true);
  assert.equal((await doRequest(target, "/admin")).body.submissions.length, 1);
});

test("concurrent verification leaves only the highest verified indication on the target counter", async () => {
  const target = new AcquisitionTarget(makeState());
  const low = record({ amountCents: 100000, verificationHash: "low-code" });
  const high = record({ amountCents: 250000, verificationHash: "high-code" });
  await doRequest(target, "/pending", "POST", low);
  await doRequest(target, "/pending", "POST", high);
  const results = await Promise.all([
    doRequest(target, "/verify", "POST", { id: low.id, verificationHash: "low-code", now: new Date().toISOString() }),
    doRequest(target, "/verify", "POST", { id: high.id, verificationHash: "high-code", now: new Date().toISOString() })
  ]);
  assert.ok(results.some(result => result.body.verified));
  assert.ok(results.some(result => result.body.verified || result.body.outbid));
  assert.equal((await doRequest(target, "/snapshot")).body.amountCents, 250000);
});

test("verification codes expire and lock after five failed attempts", async () => {
  const expiredTarget = new AcquisitionTarget(makeState());
  const expired = record({ verificationExpiresAt: Date.now() - 1 });
  await doRequest(expiredTarget, "/pending", "POST", expired);
  const expiredResult = await doRequest(expiredTarget, "/verify", "POST", {
    id: expired.id, verificationHash: expired.verificationHash, now: new Date().toISOString()
  });
  assert.equal(expiredResult.body.error, "expired");

  const lockedTarget = new AcquisitionTarget(makeState());
  const locked = record();
  await doRequest(lockedTarget, "/pending", "POST", locked);
  for (let i = 0; i < 5; i++) {
    const result = await doRequest(lockedTarget, "/verify", "POST", {
      id: locked.id, verificationHash: "wrong-code", now: new Date().toISOString()
    });
    if (i === 4) assert.equal(result.body.error, "locked");
  }
});

test("public API fails closed while the durable kill switch is OFF", async () => {
  const { env } = makeEnv();
  const response = await worker.fetch(apiRequest("/api/acquisition/targets"), env);
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "acquisition_paused" });
});

test("verified public flow updates one target and sends private founder notification without leaking PII", async () => {
  const { env, control, sent } = makeEnv();
  await enable(control);
  const publicBefore = await worker.fetch(apiRequest("/api/acquisition/targets"), env);
  assert.equal(publicBefore.status, 200);
  const beforeBody = await publicBefore.json();
  assert.ok(beforeBody.targets.some(target => target.id === "founder-control-room" && target.highestAmountCents === null));

  const interest = {
    targetId: "founder-control-room",
    company: "Example Holdings",
    email: "buyer@example.test",
    amount: "250000",
    idempotencyKey: id(),
    adultAttestation: true,
    authorizedRepresentative: true,
    nonBindingAcknowledged: true,
    privacyAcknowledged: true,
    website: ""
  };
  const createdResponse = await worker.fetch(apiRequest("/api/acquisition/interest", "POST", interest), env);
  assert.equal(createdResponse.status, 202);
  const created = await createdResponse.json();
  assert.equal(created.verificationRequired, true);
  const verificationCode = sent[0].payload.text.match(/[0-9]{6}/)?.[0];
  assert.ok(verificationCode);

  const verifiedResponse = await worker.fetch(apiRequest("/api/acquisition/verify", "POST", {
    targetId: interest.targetId,
    submissionId: created.submissionId,
    code: verificationCode
  }), env);
  assert.equal(verifiedResponse.status, 200);
  const verified = await verifiedResponse.json();
  assert.equal(verified.highestAmountCents, 25000000);
  assert.equal(JSON.stringify(verified).includes(interest.email), false);
  assert.equal(JSON.stringify(verified).includes(interest.company), false);
  assert.equal(sent.length, 2);
  assert.match(sent[1].payload.text, /Example Holdings/);
  assert.match(sent[1].payload.text, /buyer@example\.test/);
  assert.match(sent[1].payload.text, /founder-control-room/);

  const publicAfter = await worker.fetch(apiRequest("/api/acquisition/targets"), env);
  const publicBody = await publicAfter.json();
  assert.equal(JSON.stringify(publicBody).includes(interest.email), false);
  assert.equal(JSON.stringify(publicBody).includes(interest.company), false);
  assert.ok(publicBody.targets.some(target => target.id === "founder-control-room" && target.highestAmountCents === 25000000));
});

test("admin endpoints fail closed without a verified Cloudflare Access identity", async () => {
  const { env } = makeEnv();
  const response = await worker.fetch(apiRequest("/api/acquisition/admin"), env);
  assert.equal(response.status, 401);
  assert.equal(await verifyAccess(apiRequest("/api/acquisition/admin"), env), null);
});
