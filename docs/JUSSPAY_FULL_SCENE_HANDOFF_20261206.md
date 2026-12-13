# JussPay full-scene presentation — release handoff

Observed: 2026-12-06. This page records a candidate and does **not** certify production rollout.

## Public evidence

- The public JussPay page at https://jusspay.jussco.company/ returned HTTP 200 and displayed an immersive JussPay **DESIGN PREVIEW**; it does not prove login, payment processing or entitlement fulfillment.
- The Juss & Co public homepage at https://www.jussco.company/ returned HTTP 200 at the same observation.
- A local Chromium reproduction of the saved JussPay design found its 390px mobile scenery stage expanded to ~1500px. Reference composition is cropped.
- JussPay draft [PR #76](https://github.com/jussray/JussPay/pull/76), head initially `5fa70560255e37e3d560448909278c2a456c30b9`, adds a presentation-only aspect-preserving viewport fit. Tests on **saved design copies** passed at five viewport dimensions. That is not exact production browser verification.

## Release authority

Do not describe PR #76 as deployed. JussPay's production public Worker embeds the full scene inside a self-contained script; the repository has a different assets-based Worker packaging. The production HTML digest is deliberately pinned. A staging parity check and screenshot review are required before switching the public Worker.

- Do not route public preview traffic into the payment Worker.
- Preserve Stripe/checkout flags, secrets, signed webhooks and Cloudflare Access policy.
- JussMarket, Think Tank and StoryEngine integrations remain separate from the visual scene change.
- Release status must be promoted from **candidate** to **observed deployed** only after exact-commit CI and runtime verification.

## Control-room evidence reconciliation

- Founder Control Room [PR #1318](https://github.com/jussray/founder-control-room/pull/1318) is an existing remediation candidate for transient GitHub API 5xx and ambiguous update receipts. Reuse and verify its latest head; do not duplicate the fix.
- Juss & Co repository [PR #116](https://github.com/jussray/jussray/pull/116) is merged. An earlier failed review check on its former head is historical and does not establish failure of the merged current head.
- No bypass of independent founder/human review, no implied green when a check is pending or cancelled, and no publication of private operations evidence.

No payment settings, customer records or production deployment settings are modified by this documentation.
