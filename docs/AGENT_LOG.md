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

## 2026-12-28 — #201 introductory-offer source-contract repair
- Base: `96c5aa2a35e53e6d82cbd06a2df50731408d933e`. Public site browser proof 52394234838 / job 162066237911 and Juss & Co site browser proof 52394234464 / job 162066237345 failed on the old coming-soon $1 assertion after approved README truth correction.
- Fix: align the existing source guard with the exact approved sandbox-only proposal, reject the previous unsupported authorization and retain live charge, checkout and catalog gates. No offer, price, activation, payment, or runtime source change.
- Proof: the first native Node command reproduced 143/144 before repair and 144/144 afterward (no skips). The second native source-contract command also rerun in a network-isolated local snapshot; hosted exact-head CI and independent approval remain required.
- Rollback: revert the test-only correction through the protected review lane. Do not restore unsupported offer copy or disable the checkout guard.
