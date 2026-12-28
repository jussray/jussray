# Agent log

## 2026-12-23 — Local homepage Links placement and Founder page copy

Repository: jussray/jussray. Exact base main `175847fb49a5c90b20ba1170d10ebe8791541aa8`; isolated detached checkout verified from GitHub. Both changes are local only.

### Links placement

- Move only the existing homepage Links footer from bottom-right to bottom-left, respecting left/right safe-area insets.
- Its existing disclosure panel opens upward from the left edge with viewport-bounded width. Existing header audio control, fountain artwork, scrollable native carousel, destinations and animation remain untouched.
- Add static source regression plus real-browser geometry assertions to the existing site proof, including desktop, mobile and short-phone layout.

### Founder page

- Use founder-approved first-person draft, with the public expansion “Just Use Self Sufficiency,” evidence-first description and four sections.
- Preserve the existing route, title, canonical metadata, stylesheet/classes, navigation and legitimate links; add the existing services destination to the closing CTA.
- Add exact copy, section, destination and responsive-layout assertions. No added private biography or unsupported accomplishments.

### Local proof and next gate

- `node --test tests/home-scene-fit.test.mjs tests/mermaid-immersive.test.mjs tests/home-ecosystem.test.mjs tests/cinematic-emblems.test.mjs tests/home-ambience.test.mjs tests/secondary-brand.test.mjs`: 36 passed, zero failed or skipped.
- `node --check scripts/verify-site.mjs` and `git diff --check`: pass.
- `python3 scripts/verify-codex-release.py`: static PASS, runtime unverified.
- Actual local Chromium unavailable; official Playwright browser download failed HTTP 403 / connection reset. New geometry assertions are authored, not executed here. Full hosted exact-head checks, native review and production readback remain required.
- Rollback: revert the relevant focused change through the protected PR lane. No publishing, domain changes, external calls from the app, or user-account changes were made. No claim that the ChatGPT Site is synchronized; signed-in route could not be verified.

- Founder-authored professional correspondence was consulted for public-safe themes: end-to-end product engineering, governed AI, runtime QA and evidence-led delivery. No private correspondence, contacts, partner claims or personal details included.

## 2026-12-28 - PR #160 backup preserved

Audited old 01c258bb vs current a147868b: 20 conflict files including add/add. Ported current PR metadata repair with exact-head binding, matching receipt, all original emblems and newer approved variants preserved. 29/29 Python checks after two prepatch errors; 30/30 visual source and 61/61 evidence fixture checks. Native linear history prevents non-force two-parent merge; founder approved new draft successor only. Hosted exact-head/review remain pending. Rollback: revert successor through protected review; original #160 and historic commits stay open and untouched.


## 2026-12-28 — services payment direction and launch truth
- Base: `a548aabc883c2b250980b9e8aff363f9d651f0e7`. Public services/contact/privacy copy asserted a direct Stripe invoice/link rail contrary to the founder's current intended JussPay-exclusive payment route. Existing lead receiver still only queues reviewed inquiries. Profile also advertised a forthcoming authorized $1 trial without live proof.
- Fix: distinguish inquiry, written scope and paid activation; name JussPay as intended exclusive route, explicitly retain unavailable checkout. Remove the unproved upcoming trial claim; preserve sandbox-only proposal. Existing prices, inquiry form, privacy protections, deposit/refund policy, account and payment switches remain unchanged.
- Proof: exact native source blobs matched; isolated local focused tests baseline 29/31 (two new regression failures), candidate 31/31, zero skipped. No hosted or runtime proof claimed; no provider calls or payments.
- Rollback: revert the future reviewed fix commit, without changing payment activation or dropping the lead queue.
- Next gate: independent review, exact-head hosted CI, separate authenticated merchant scope-to-order authorization and JussPay settlement proof. Founder feedback: all payments through JussPay, including apps; price/scope in writing first.
