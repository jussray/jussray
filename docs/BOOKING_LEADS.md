# Booking + leads + contact (Juss & Co)

REALITY: /services.html lists Quick Audit $49 / Fix Sprint $149 / Build Sprint $399. /contact.html carries the reviewed inquiry form and business contact doors. /privacy.html describes the data collected and how it is used.

FIX: form -> POST /api/leads -> D1 `leads` queue, status `pending_review`, `outreach_mode='draft_only'`. Nothing auto-sends, books, or charges. The server requires adult/guardian attestation and explicit privacy acknowledgement. It also requires a Cloudflare Rate Limiting binding; missing binding, missing edge address, rate-limiter error, or missing D1 all fail closed.

RATE LIMIT: `LEAD_RATE_LIMITER` is configured for 10 requests per 60 seconds per hashed edge address. The raw address is not written into the lead row. Cloudflare's Worker Rate Limiting API is approximate and scoped per Cloudflare location by default; it is an abuse-reduction layer, not a strict global quota. The example namespace ID was checked against the account's 78 existing Worker script settings, none of which exposed a rate-limit binding at the time of this change.

PROOF+GUARD: `node --test tests/lead-capture.test.mjs` covers adult/privacy acknowledgement, valid email and numeric phone contacts, rejection of short numeric strings, honeypot, exact-origin rejection, missing binding/IP/database fail-closed behavior, 429 rate limiting, draft-only queue, and no raw IP persistence. Live proof completed 2026-12-22: dedicated D1 `jussco-leads` (schema verified against workers/lead-schema.sql), Worker `jussco-lead-receiver` deployed on route www.jussco.company/api/leads with the LEAD_RATE_LIMITER binding, GET 405, bad-origin POST 403, labeled test lead POST 202 pending_review with private row readback, test row deleted after readback (queue count back to 0). Manual services live: Quick Audit $49 / Fix Sprint $149 / Build Sprint $399 by form, email, or DM; scope confirmed in writing before any payment through JussPay. No checkout is claimed.

## Release preflight (no activation)

The dedicated D1 and the leads table were observed by the founder-authorized read-only provider check on 2026-12-22. The named receiver Worker did not exist at that observation; source or table presence does not prove live routing, DDL parity or accepted inquiries.

The `Lead receiver release preflight` checks the exact candidate, lead flow and configuration tests, then executes the DDL in a disposable, in-memory SQLite database to verify idempotence and the draft-only queue constraints. It does not use provider credentials, apply D1 migrations, deploy or submit a lead. A passing preflight is not a live release. Prepare account-specific configuration privately after independent review; the checked-in example deliberately has a non-deployable D1 ID. Preserve the existing production and privacy approval gates.

## Founder taps to go live
1. Review and approve the privacy notice and retention wording.
2. Re-read the dedicated D1 `jussco-leads` schema against `workers/lead-schema.sql` (migrate only with separate approval), and copy `wrangler.leads.example.jsonc` with the real database ID.
3. Deploy the Worker with the configured `LEAD_RATE_LIMITER` binding, then prove a real 202 and private row readback before enabling public intake.
4. Confirm the business WhatsApp number before adding a WhatsApp door; the current placeholder stays null.

## Outreach queue (agent drafts, founder approves)
Review: `SELECT id,created_at,name,contact,intent,message,outreach_draft FROM leads WHERE status='pending_review' ORDER BY created_at;`
Review/edit the draft and approve the exact outreach before sending. Keep private one-to-one outreach away from anyone under 18; a parent/guardian should handle family-related inquiries.

## Founder lead-notify (2026-12-23, Ray authorized)
On insert, when `LEAD_NOTIFY_ENABLED="true"`, the receiver emails the founder triage inbox via the `LEAD_NOTIFY_EMAIL` send_email binding (verified destination) or authenticated HTTPS `LEAD_NOTIFY_WEBHOOK` only when no email binding exists. Payload is counts/ids only (lead id, intent, received time, pending count) — name/contact/message never leave the queue. Notify failure never fails the 202; `notified_at`/`notify_attempts` and the atomic `notify_state`/lease track the attempt. The */15 cron claims only never-attempted pending rows; expired or ambiguous attempts are held `uncertain` for manual reconciliation, never resent or switched to another transport. Apply the additive 20261224 migration after the 20261223 migration before any reviewed deployment. Historical unnotified rows remain held. Stable Message-ID / webhook idempotency key support correlation but do not prove exactly-once delivery. Rollback: set `LEAD_NOTIFY_ENABLED` to `false` (receiver returns to queue-only behavior) or revert the carrier commit. Guard: `node tests/lead-notify.test.mjs` + hourly services-leads-watch D1 counts-only read.
