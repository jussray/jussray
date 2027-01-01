# External-use adoption manifest (staged, unfinished until landed per repo)

Rule: external users → jussco.company + ask permission or signup best-fit app.
No unpaid piece. Money benefits Ray only. Sauce Guard. Fingerprints/continuity
cookies = provenance/entitlement only, NEVER third-party tracking.
Crisis never gated. Founder auth hers alone (identity, fail-closed, exact-confirm
for consequential actions). Gate to protect, not block: public journeys open,
protection at the edge, no login wall before a public product.

## Already live / in main (VERIFIED Dec 31 20:29 ET, this lane)
- jussco.company/licensing 200 — written-permission door, private data never
  included, routes to founder@jussco.company. robots.txt Content-Signal
  ai-train=no/ai-input=no + GPTBot/ClaudeBot/etc disallow; llms.txt states
  public visibility is not a license grant.
- docs/LICENSING_BOUNDARY_RECEIPT.json (jussray clone @0a63817, Dec 30):
  fingerprint + continuity cookie, authorityNotice = evidence continuity only,
  no merge/deploy/payment/data authority. Receipt dated Oct 30 — re-fingerprint
  on current main owed before citing as current.
- Manual-payment worker in jussray main (per cont-20261231a lane-b, re-verified
  tests 12/12 this lane on staged copy): server catalog exact cents, unpaid =
  entitlement:null, kill switch blocks new grants only, exact-confirm,
  $1 intro_1 expires 30d. Live routes still 404/404 — NOT activated.

## Missing (the gap this carrier closes, per repo accordingly)
No shared decide-and-route policy exists that an app calls before serving an
external user; entitlement is a record no app consumes yet (lane-b named limit).
`workers/external-use-policy.mjs` + guard tests are the implant unit.

## Adoption order (1 creation slot each, WIP/budget re-read at fire time)
1. jussray/jussray (front door; WIP was 11/10 Dec 31 11:55 ET — STAGE ONLY
   until Lane A recount says under limit). Wire policy into lead/licensing
   intake responses so a stranger gets permission/signup routing, not silence.
2. Each app repo accordingly (FCR, Sekret-Bip, Chief, PromptOS, StoryEngine,
   JBH x2, SYNC, Protect x2): call decideExternalUse at the entitlement gate
   before access; crisis surfaces bypass by construction (test proves it);
   founder identity check stays per-app, hers alone.
3. JussPay: entitlement minting stays there/manual lane; policy module never
   charges and never mints — separation is deliberate.

## Guard
tests/external-use-policy.test.mjs (7/7 local): crisis ungated under kill
switch, founder/publisher exempt, stranger routed + entitlement:null,
expired intro denied, sauce denied even paid, tracking fields refused.
Recurrence: any new external surface without a policy call fails review
against this manifest; sentinel = counts route (manual-payment) + licensing
door witness in hourly brief.
