# Booking + leads + contact (Juss & Co)

REALITY: /services.html lists Quick Audit $49 / Fix Sprint $149 / Build Sprint $399
(mailto inquiry). /contact.html now carries the lead form + business contact doors.
FIX: form -> POST /api/leads -> D1 `leads` queue, status `pending_review`,
`outreach_mode='draft_only'` with a stored draft. Nothing auto-sends, nothing is
booked or charged by the form; scope is confirmed in writing, then payment (where
applicable) goes through JussPay under its standing fail-closed rules.
PROOF+GUARD: `node --test tests/lead-capture.test.mjs` (validation, 18+ attestation,
honeypot, 503 fail-closed, draft-only queue, no personal handles, no invented
WhatsApp number). Live proof requires the D1 + Worker deploy below, then a real
202 + queue row readback; until then the form honestly falls back to email.

## Founder taps to go live
1. Confirm the business WhatsApp number -> set `WHATSAPP_NUMBER`
   (site/assets/lead-capture.mjs) + `CONTACT_CONFIG.whatsappNumber`
   (workers/lead-receiver.mjs) and add the wa.me door to contact.html.
2. Provision D1 `jussco-leads`, apply workers/lead-schema.sql, copy
   wrangler.leads.example.jsonc with the real database_id, deploy the Worker.

## Outreach queue (agent drafts, Ray taps)
Review: `SELECT id,created_at,name,contact,intent,message,outreach_draft FROM leads
WHERE status='pending_review' ORDER BY created_at;`
Approve/edit the draft, send it herself or approve the exact text, then set
`status='contacted'`. Anti-grooming absolute: no private 1:1 outreach to anyone
under 18 or appearing so; the form requires an adult/guardian attestation and
under-18 inquiries route to a parent/guardian or a public channel only.
