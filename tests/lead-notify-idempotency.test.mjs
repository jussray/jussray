// Guard: lead notify + idempotency + $25/refund copy truth (2026-12-23).
import test from 'node:test'; import assert from 'node:assert/strict';
import worker from '../workers/lead-receiver.mjs';
import { readFileSync } from 'node:fs';

const KEY = '123e4567-e89b-42d3-a456-426614174000';
const good = { name:'Ada Lovelace', contact:'ada@example.com', intent:'quick-audit-49',
  message:'site down', adultAttestation:true, privacyAcknowledged:true, idempotencyKey:KEY };
const headers = { 'Content-Type':'application/json', Origin:'https://www.jussco.company',
  'CF-Connecting-IP':'203.0.113.9' };
const request = (body=good) => new Request('https://www.jussco.company/api/leads',
  { method:'POST', headers, body:JSON.stringify(body) });
const limiter = { limit: async () => ({ success:true }) };
const ctx = { waitUntil: (p) => p }; // tests await notify inline

// In-memory D1 stand-in honoring the unique idempotency_key contract.
function fakeDb() {
  const rows = new Map(); let nextId = 1;
  return { rows, prepare(sql) { return { bind(...a) { return {
    async run() {
      if (/^INSERT/i.test(sql.trim())) {
        const key = a.find(v => v === KEY);
        if (key && [...rows.values()].some(r => r.key === key))
          return { success:true, meta:{ changes:0 } }; // ON CONFLICT DO NOTHING
        const id = nextId++; rows.set(id, { id, key, notified_at:null, attempts:0 });
        return { success:true, meta:{ changes:1, last_row_id:id } };
      }
      if (/notified_at/i.test(sql)) { const r = rows.get(a.at(-1)); if (r) r.notified_at = a[0]; }
      if (/notify_attempts/i.test(sql)) { const r = rows.get(a.at(-1)); if (r) r.attempts++; }
      return { success:true, meta:{ changes:1 } };
    },
    async first() { return [...rows.values()].find(r => r.key === a[0]) ?? null; },
    async all() { return { results:[...rows.values()].filter(r => !r.notified_at) }; },
  }; } }; } };
}

test('double-post same key: one row, both 202, replay flagged, notify once', async () => {
  const db = fakeDb(); let notifies = 0;
  const env = { LEAD_RATE_LIMITER:limiter, DB:db,
    LEAD_NOTIFY_WEBHOOK:'https://notify.example/hook',
    fetch: async () => { notifies++; return new Response('ok', { status:200 }); } };
  const r1 = await worker.fetch(request(), env, ctx);
  const r2 = await worker.fetch(request(), env, ctx);
  assert.equal(r1.status, 202); assert.equal(r2.status, 202);
  assert.equal((await r2.json()).duplicate, true);
  assert.equal(db.rows.size, 1);
  assert.equal(notifies, 1);
});

test('notify payload carries no PII', async () => {
  const db = fakeDb(); let payload;
  const env = { LEAD_RATE_LIMITER:limiter, DB:db,
    LEAD_NOTIFY_WEBHOOK:'https://notify.example/hook',
    fetch: async (_u, init) => { payload = JSON.parse(init.body); return new Response('ok'); } };
  await worker.fetch(request(), env, ctx);
  assert.equal(payload.event, 'lead_pending_review');
  assert.equal(payload.intent, 'quick-audit-49');
  for (const v of ['Ada Lovelace','ada@example.com','site down'])
    assert.ok(!JSON.stringify(payload).includes(v), `PII leaked: ${v}`);
});

test('notify failure never fails the lead; sweep can retry', async () => {
  const db = fakeDb();
  const env = { LEAD_RATE_LIMITER:limiter, DB:db,
    LEAD_NOTIFY_WEBHOOK:'https://notify.example/hook',
    fetch: async () => new Response('down', { status:500 }) };
  const r = await worker.fetch(request(), env, ctx);
  assert.equal(r.status, 202);
  const [row] = [...db.rows.values()];
  assert.equal(row.notified_at, null); assert.equal(row.attempts, 1);
  assert.equal(typeof worker.scheduled, 'function', 'in-repo sweep export required');
});

test('static guard: client disables during POST and sends idempotency key', () => {
  const src = readFileSync(new URL('../site/assets/lead-capture.mjs', import.meta.url), 'utf8');
  assert.match(src, /fields\.disabled\s*=\s*true/);
  assert.match(src, /idempotencyKey/);
  assert.ok(src.indexOf('fields.disabled=true') < src.indexOf("fetch('/api/leads'"),
    'disable must precede the POST');
});

test('$25 live manual + deposit/refund policy copy truth', () => {
  const svc = readFileSync(new URL('../site/services.html', import.meta.url), 'utf8');
  const contact = readFileSync(new URL('../site/contact.html', import.meta.url), 'utf8');
  assert.match(svc, /Introductory option · \$25/);
  assert.doesNotMatch(svc, /Proposed service only/);
  assert.match(svc, /50% deposit/); assert.match(svc, /refundable in full until work starts/);
  assert.match(contact, /value="health-check-25"/);
});
