// Manual payment -> OS automation (Ray Dec 30: manual lanes done by her OSs
// automatically after payment, with next gate). Recording only: this never
// charges anyone. Stripe manual now, JussPay later (same record shape).
// Fail-closed everywhere: no verified paid record = no entitlement, no draft
// send, no delivery. Customer message is a hash-bound draft; sending needs
// the founder tap on that exact hash. Secrets are key-NAMES only here.
export const MANUAL_PAYMENT_ROUTE = '/api/manual-payments/record';
export const MANUAL_PAYMENT_COUNTS_ROUTE = '/api/manual-payments/counts';
export const SECRET_KEY_NAMES = Object.freeze([
  'MANUAL_PAYMENT_AUTOMATION_ENABLED',
  'MANUAL_PAYMENT_FOUNDER_KEY',
]);

// Server-side catalog only. A price a client sends is never a price:
// amountCents must equal the catalog or the record is denied.
export const CATALOG = Object.freeze({
  'quick-audit-49':      { name: 'Quick Audit',        amountCents: 4900,  tier: 'paid',    scopeFirst: true,  nextGate: 'delivery_kickoff:request_audit_inputs' },
  'fix-sprint-149':      { name: 'Fix Sprint',         amountCents: 14900, tier: 'paid',    scopeFirst: true,  nextGate: 'delivery_kickoff:confirm_fix_window' },
  'launch-diagnosis-149':{ name: 'Launch Diagnosis',   amountCents: 14900, tier: 'paid',    scopeFirst: true,  nextGate: 'delivery_kickoff:request_diagnosis_inputs' },
  'build-sprint-399':    { name: 'Build Sprint',       amountCents: 39900, tier: 'paid',    scopeFirst: true,  nextGate: 'delivery_kickoff:confirm_build_scope_window' },
  'workshop-a-399':      { name: 'Workshop (flat)',    amountCents: 39900, tier: 'paid',    scopeFirst: true,  nextGate: 'workshop:confirm_date_time_session_link' },
  'workshop-b-79':       { name: 'Workshop (per seat)',amountCents: 7900,  tier: 'paid',    scopeFirst: true,  nextGate: 'workshop:confirm_date_time_session_link' },
  // $1 intro ties free tiers (Dec 30 law): intro payment grants intro_1,
  // never silently upgraded to paid.
  'intro-1':             { name: '$1 first-month intro', amountCents: 100, tier: 'intro_1', scopeFirst: false, nextGate: 'entitlement:intro_1_active_free_tier_unlocked' },
});
export const PROVIDERS = Object.freeze(['stripe_manual', 'jusspay']);
// Delivery packet per product: what the customer gets and what we need
// from them, queued only after a verified paid+scoped record. Sending or
// starting delivery still needs the founder tap on the draft hash.
export const DELIVERY = Object.freeze({
  'quick-audit-49': { deliverable: 'evidence-backed audit report + prioritized repair plan', inputsNeeded: ['public_url_or_path', 'outcome_needed'] },
  'fix-sprint-149': { deliverable: 'bounded fix applied + verified on the real path', inputsNeeded: ['broken_path', 'authorized_access_route'] },
  'launch-diagnosis-149': { deliverable: 'evidence-backed diagnosis + separate repair estimate', inputsNeeded: ['affected_flow', 'public_evidence_links'] },
  'build-sprint-399': { deliverable: 'bounded build delivered end to end + rollback path', inputsNeeded: ['confirmed_scope', 'authorized_access_route'] },
  'workshop-a-399': { deliverable: '90-minute private workshop session', inputsNeeded: ['project', 'day_that_works'] },
  'workshop-b-79': { deliverable: 'workshop seat (runs when 4 seats confirmed)', inputsNeeded: ['project', 'seat_count'] },
  'intro-1': { deliverable: 'intro_1 entitlement, free tier unlocked', inputsNeeded: [] },
});

const HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Type': 'application/json' };
const ans = (c, o) => new Response(JSON.stringify(o), { status: c, headers: HEADERS });

export async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
const canonical = (o) => JSON.stringify(o, Object.keys(o).sort());

export function validateManualPayment(b, now = new Date()) {
  const deny = (reason) => ({ ok: false, reason, entitlement: null });
  if (!b || typeof b !== 'object' || Array.isArray(b)) return deny('bad_record');
  const product = CATALOG[b.productId];
  if (!product) return deny('unknown_product');
  if (!PROVIDERS.includes(b.provider)) return deny('unknown_provider');
  if (b.status !== 'paid') return deny('not_paid_no_entitlement');
  if (b.amountCents !== product.amountCents) return deny('amount_mismatch_catalog');
  if (product.scopeFirst && b.scopeConfirmedInWriting !== true) return deny('scope_not_confirmed_in_writing');
  if (typeof b.paymentRef !== 'string' || !/^[A-Za-z0-9_-]{6,80}$/.test(b.paymentRef)) return deny('bad_payment_ref');
  // Opaque customer/lead reference only; PII (emails etc.) never enters here.
  if (typeof b.customerRef !== 'string' || !/^[A-Za-z0-9_-]{3,80}$/.test(b.customerRef)) return deny('bad_customer_ref');
  // Intake binding: a scope-first payment must name its intake lead
  // (lead-<id> from the /api/leads queue) so form -> scope -> payment ->
  // delivery is one chain, never an orphan grant.
  if (product.scopeFirst && !/^lead-[0-9]+$/.test(b.customerRef)) return deny('intake_ref_required_lead_id');
  const paidAt = new Date(b.paidAt);
  if (Number.isNaN(paidAt.getTime()) || paidAt.getTime() > now.getTime() + 300_000) return deny('bad_paid_at');
  return { ok: true, product, paidAt: paidAt.toISOString() };
}

export async function buildRecord(b, { now = new Date(), prevAuditHash = 'genesis' } = {}) {
  const v = validateManualPayment(b, now);
  if (!v.ok) return v;
  const idempotencyKey = await sha256Hex(`${b.provider}:${b.paymentRef}`);
  const receiptId = 'rcpt_' + idempotencyKey.slice(0, 24);
  const grantedAt = now.toISOString();
  const receipt = { receiptId, productId: b.productId, productName: v.product.name,
    amountCents: v.product.amountCents, currency: 'USD', provider: b.provider,
    paymentRef: b.paymentRef, paidAt: v.paidAt, recordedAt: grantedAt };
  const entitlement = { customerRef: b.customerRef, productId: b.productId,
    tier: v.product.tier, status: 'active', grantedAt, receiptId,
    freeTierTied: b.productId === 'intro-1' };
  const nextGate = v.product.nextGate;
  const delivery = { productId: b.productId, intakeRef: b.customerRef,
    deliverable: DELIVERY[b.productId].deliverable,
    inputsNeeded: [...DELIVERY[b.productId].inputsNeeded], nextGate,
    status: 'queued_awaiting_founder_tap', sendAllowed: false };
  const draftText = `Payment received for ${v.product.name} ($${(v.product.amountCents / 100).toFixed(2)}). ` +
    `Receipt ${receiptId}. Next step: ${nextGate.split(':')[1].replaceAll('_', ' ')}. ` +
    `We will confirm in writing before delivery starts.`;
  const customerDraft = { text: draftText, hash: await sha256Hex(draftText),
    status: 'draft_only_awaiting_founder_tap', sendAllowed: false };
  const founderAlert = { event: 'manual_payment_recorded', receiptId,
    productId: b.productId, amountCents: v.product.amountCents, provider: b.provider,
    nextGate, draftHash: customerDraft.hash, secretKeyNames: [...SECRET_KEY_NAMES] };
  const auditCore = { event: 'manual_payment_grant', idempotencyKey, receiptId,
    productId: b.productId, tier: v.product.tier, nextGate, draftHash: customerDraft.hash, prevHash: prevAuditHash };
  const audit = { ...auditCore, entryHash: await sha256Hex(canonical(auditCore)) };
  return { ok: true, duplicate: false, idempotencyKey, receipt, entitlement, nextGate, delivery, customerDraft, founderAlert, audit };
}

// Idempotent: same provider+paymentRef returns the stored record, never a
// second grant/draft/alert. Store: { get(key), put(key, record), lastAuditHash() }
export async function processManualPayment(b, { store, now = new Date() } = {}) {
  if (!store) return { ok: false, reason: 'store_unavailable_fail_closed', entitlement: null };
  const v = validateManualPayment(b, now);
  if (!v.ok) return v;
  const key = await sha256Hex(`${b.provider}:${b.paymentRef}`);
  const existing = await store.get(key);
  if (existing) return { ...existing, ok: true, duplicate: true };
  const prevAuditHash = (await store.lastAuditHash?.()) || 'genesis';
  const record = await buildRecord(b, { now, prevAuditHash });
  if (!record.ok) return record;
  await store.put(key, record);
  return record;
}

export async function verifyAuditChain(records) {
  let prev = 'genesis';
  for (const r of records) {
    if (r.audit.prevHash !== prev) return false;
    const { entryHash, ...core } = r.audit;
    if (await sha256Hex(canonical(core)) !== entryHash) return false;
    prev = entryHash;
  }
  return true;
}

export function memoryStore() {
  const map = new Map(); let last = null;
  return { async get(k) { return map.get(k) ?? null; },
    async put(k, r) { map.set(k, r); last = r.audit.entryHash; },
    async lastAuditHash() { return last; }, size: () => map.size };
}

function d1Store(db) {
  return {
    async get(key) {
      const row = await db.prepare('SELECT record_json FROM manual_payments WHERE idempotency_key=?').bind(key).first();
      return row ? JSON.parse(row.record_json) : null;
    },
    async lastAuditHash() {
      const row = await db.prepare('SELECT entry_hash FROM manual_payment_audit ORDER BY id DESC LIMIT 1').first();
      return row?.entry_hash ?? null;
    },
    async put(key, r) {
      const res = await db.prepare(`INSERT INTO manual_payments
        (idempotency_key, provider, payment_ref, product_id, amount_cents, customer_ref, receipt_id, record_json, created_at)
        VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(idempotency_key) DO NOTHING`)
        .bind(key, r.receipt.provider, r.receipt.paymentRef, r.receipt.productId,
          r.receipt.amountCents, r.entitlement.customerRef, r.receipt.receiptId,
          JSON.stringify(r), r.receipt.recordedAt).run();
      if (res?.meta?.changes !== 1) throw new Error('duplicate_or_unavailable');
      await db.prepare(`INSERT INTO manual_payment_entitlements
        (customer_ref, product_id, tier, status, receipt_id, granted_at) VALUES (?,?,?,?,?,?)`)
        .bind(r.entitlement.customerRef, r.entitlement.productId, r.entitlement.tier,
          r.entitlement.status, r.receipt.receiptId, r.entitlement.grantedAt).run();
      await db.prepare(`INSERT INTO manual_payment_audit
        (entry_hash, prev_hash, idempotency_key, event, created_at) VALUES (?,?,?,?,?)`)
        .bind(r.audit.entryHash, r.audit.prevHash, key, r.audit.event, r.receipt.recordedAt).run();
    },
  };
}

export default { async fetch(request, env) {
  const url = new URL(request.url);
  const isCounts = url.pathname === MANUAL_PAYMENT_COUNTS_ROUTE;
  if ((url.pathname !== MANUAL_PAYMENT_ROUTE && !isCounts) || url.search) return ans(404, { error: 'not_found' });
  if (request.method !== (isCounts ? 'GET' : 'POST')) return ans(405, { error: 'method_not_allowed' });
  // No activation invented: ships disabled; founder enables + sets the key.
  if (env?.MANUAL_PAYMENT_AUTOMATION_ENABLED !== 'true' || !env?.MANUAL_PAYMENT_FOUNDER_KEY)
    return ans(503, { error: 'manual_payment_automation_unavailable', secretKeyNames: [...SECRET_KEY_NAMES] });
  const presented = request.headers.get('x-founder-key') || '';
  if (await sha256Hex(presented) !== await sha256Hex(env.MANUAL_PAYMENT_FOUNDER_KEY))
    return ans(403, { error: 'founder_key_required' });
  if (!env?.DB || typeof env.DB.prepare !== 'function')
    return ans(503, { error: 'manual_payment_store_unavailable' });
  if (isCounts) {
    // Counts-only witness: numbers by intent/status, never name/contact/message.
    try {
      const count = async (sql) => (await env.DB.prepare(sql).all()).results;
      return ans(200, { countsOnly: true,
        leadsByIntentStatus: await count('SELECT intent, status, COUNT(*) AS n FROM leads GROUP BY intent, status').catch(() => null),
        payments: await count('SELECT product_id, COUNT(*) AS n FROM manual_payments GROUP BY product_id'),
        entitlements: await count('SELECT tier, status, COUNT(*) AS n FROM manual_payment_entitlements GROUP BY tier, status') });
    } catch { return ans(503, { error: 'manual_payment_store_unavailable' }); }
  }
  let body;
  try { const t = await request.text(); if (t.length > 4096) return ans(413, { error: 'too_large' }); body = JSON.parse(t); }
  catch { return ans(400, { error: 'bad_json' }); }
  try {
    const record = await processManualPayment(body, { store: d1Store(env.DB) });
    if (!record.ok) return ans(422, { error: record.reason, entitlement: null });
    // Response carries ids/next gate/draft hash only; draft send stays tapped.
    return ans(record.duplicate ? 200 : 201, { duplicate: record.duplicate,
      receipt: record.receipt, entitlement: record.entitlement, nextGate: record.nextGate, delivery: record.delivery,
      customerDraft: record.customerDraft, founderAlert: record.founderAlert, audit: record.audit });
  } catch { return ans(503, { error: 'manual_payment_store_unavailable' }); }
} };
