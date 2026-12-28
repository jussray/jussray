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

## 2026-12-28 — My Juss account entrance

- Exact source base: `a147868bd8c9cb64168107a5b62c3bc3c5ad7f24`. Live public homepage click returned the “My Juss accounts are coming soon” toast, not an account action. FCR's existing public member sign-in/create-account entry was observed separately; no authenticated session was attempted.
- Fix: replace only the placeholder account control with a same-tab link to `https://foundercontrolroom.org/welcome`, explicitly identifying FCR sign-in. Preserve the existing icon, button style and independent product/account boundaries. No cross-origin cookie, credential transfer or claim of Jussco-local account persistence.
- Regression: `node --test tests/home-account.test.mjs` failed on unpatched base (My Juss must be a navigation link), then passed on the corrected source (1/1). `node --test tests/*.test.mjs` passed 144/144, zero failures/skips; `node --check scripts/verify-site.mjs` passed. Existing Playwright proof now checks navigation in a local FCR response fixture at both viewports; browser execution is blocked locally by missing `/usr/lib/chromium/chromium`, not asserted green.
- Rollback: revert the focused patch in its existing protected review lane. Hosted exact-head checks and approved production readback remain required. Account persistence must be verified separately using an authorized authenticated member session.

## 2026-12-28 — Manual service copy and reviewed inquiry consistency (local candidate)

- Exact baseline main: `a147868bd8c9cb64168107a5b62c3bc3c5ad7f24` (GitHub commit lookup and local Git source). JussPay source `c9bca6440464d1633ba2283eea495bab931d9145` has empty approved plans and checkout gated; no live commercial activation inferred.
- Founder scope: three approved manual starting prices ($49/$149/$399), existing live inquiry path, no unapproved introductory offer, no invented checkout, fees, inventory, or merchant-of-record representation. Remove conflicting public $1 future offer and $25 offer; scope and terms in writing before payment. Existing described manual invoice/link process is retained without asserting live collection; JussPay is intended for reconciliation, not claimed as live collection.
- Fix: profile links to the canonical /services.html; retained $149 launch diagnosis; unpriced pilot/product/licensing inquiries use existing reviewed contact form. Retired or unknown deep-link intents select unpriced "other"; old server intent remains compatible with historical pending-review/idempotency contracts, not a public offer or price guarantee. Adult/privacy consent, pending review, no automatic checkout, deposit/refund wording, and no payment before scope remain. Add tests to existing exact-head lead source preflight; no new CI or deployment lane.
- Regression evidence: copy-truth baseline 3/6 pass with the three missing/incorrect requirements; focused final tests 46/46; all repository JavaScript unit tests 146/146; exact local lead preflight 24/24 and SQLite schema checks pass; browser script syntax and Codex static gate pass. Live browser candidate proof remains unverified: Chromium wrapper exists but executable is missing. No real test lead, invoice or external transaction performed.
- Rollback: reverse the exact local patch or revert only the approved corresponding code commit after reviewing current scope. Existing work and stored lead data remain untouched.
- Next gate: reconcile disjoint hunks with existing portfolio/account candidates, review exact final head, run all protected hosted checks including actual Chromium, then founder-approved merge and Cloudflare runtime readback. No publication, route change, collection, spend or remote source mutation in this candidate.

## 2026-12-28 — Personal founder page

- Exact base a147868bd8c9cb64168107a5b62c3bc3c5ad7f24; separate personal profile retains established company fountain art and links to canonical founder/services routes. Added actual visual preferences (explicit opt-in, seven days, site-local only), responsive nav and reduced-motion support; no publication or tracking. Focused baseline 2/2 failed, after 5/5 passed, exact-base apply and syntax passed. Public account/visual runtime not yet proven. Rollback: revert focused code commit through protected review.

- Founder visual v3: corrected private artwork integration, subject left, real copy/right CTA, mobile image above copy; original fountain downstream. Optimized desktop/mobile assets. 2/2 new hero regression failed before, 7/7 focused after; browser fixture assertions pending actual execution. No publishing.

## 2026-12-28 — Foreground scene motion

- Exact main a147868b original artwork preserved. Existing live water controller excluded mermaid, falls and lotus motion. Reuse original source pixels with localized masks for both viewports. Existing pause/reduced-motion/data-saver behavior preserved. 3 failing regressions before; 39/39 adjacent scene tests after. Hosted browser pixel/geometry proof pending. Rollback: reverse the focused changes. No publishing.

- Personal hero motion: separate v3 asset coordinates for the exterior waterfall, lotus, fountain and mermaid; preserve original portrait/desk/text and source art. Actual source layers respect reduced motion and data saver. Focused tests 3/3. Visual browser run still required.

## 2026-12-28 - Exact-head browser regression repair (#199)

Native runs 52290491763 and 52290491785 failed on 7d69bc6f: directory EISDIR, asynchronous reduced-motion cleanup, and inaccessible exact atmosphere selector labels. Reproduced the server failure and failed source label guard; minimal repair retains assertions and approved artwork. Five focused regressions pass locally and independent exact-source review passed. Exact-head checkout binds the browser receipt to the tested candidate; current main was ancestor and the synthetic merge tree had no file delta. Fresh hosted browser CI, required contexts and founder review remain unresolved. Rollback via reviewed revert of this source-only candidate, preserve branch and data.
