# Manual payment -> OS automation

Ray Dec 30: manual payment lanes get done by her OSs automatically after
payment, with next gate. This records a payment already made manually
(Stripe manual now, JussPay later, same shape) and automatically produces:
receipt, entitlement grant, delivery/next-gate routing, founder alert
(ids/counts + secret key-NAMES only), a hash-bound customer next-step draft
(no send without the founder tap on that exact hash), and a hash-chained
audit entry. It never charges anyone and ships disabled.

## Catalog (server-side, exact cents; client price never trusted)
quick-audit-49 $49 · fix-sprint-149 $149 · launch-diagnosis-149 $149 ·
build-sprint-399 $399 · workshop-a-399 $399 flat · workshop-b-79 $79/seat ·
intro-1 $1 (tier intro_1, free tiers tied to it, never upgraded to paid).
Services/workshops/diagnosis are scope-first: `scopeConfirmedInWriting`
must be true or no entitlement. Unpaid, amount mismatch, unknown
product/provider, PII-shaped customerRef, or future paidAt all fail closed.

## Route
`POST /api/manual-payments/record` (worker: `workers/manual-payment-automation.mjs`)
- Disabled unless `MANUAL_PAYMENT_AUTOMATION_ENABLED="true"` and
  `MANUAL_PAYMENT_FOUNDER_KEY` is set (names only; values never in repo).
- Founder key header `x-founder-key`; D1 binding `DB` with
  `workers/manual-payment-schema.sql` applied. Missing any = 503/403.
- Idempotent on provider+paymentRef: a repeat returns the same receipt with
  `duplicate:true`, no second grant/draft/alert.

## Next gate (founder, in order)
1. Apply schema to the leads D1 (or a dedicated D1) and bind as `DB`.
2. Set `MANUAL_PAYMENT_FOUNDER_KEY` via secure flow; set enabled flag.
3. Route the worker on `/api/manual-payments/record`; witness GET 405,
   no-key POST 403, then record one real manual payment and tap the draft
   hash to send. Rollback: unset the enabled flag (fail-closed instantly).

## Intake -> delivery chain (Dec 30 lane C)
Intake forms (services workshop doors + contact select) carry distinct
intents: quick-audit-49, fix-sprint-149, launch-diagnosis-149,
build-sprint-399, workshop-a-399, workshop-b-79 -> POST /api/leads
(pending_review, draft_only, nothing booked/charged). Founder confirms
scope+price in writing, customer pays manually (Stripe now, JussPay
later), founder records it here with customerRef = lead-<id> (required
for scope-first products; orphan grants fail closed). Record returns
receipt + entitlement + delivery packet (deliverable, inputsNeeded,
nextGate, queued_awaiting_founder_tap) + hash-bound customer draft +
founder alert (ids/key-names only). Delivery/send starts only on the
founder tap on that exact draft hash.
Counts witness: GET /api/manual-payments/counts (same disabled flag +
founder key) returns counts by intent/status/product/tier only — no
name/contact/message ever. No fake/test leads are submitted to prove
capture; witness is form/intent presence + counts route + tests.
