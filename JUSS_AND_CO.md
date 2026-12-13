# Juss & Co — repository/runtime binding

- **Canonical source:** `jussray/jussray@main` — public identity and portfolio.
- **Public canonical URL:** https://www.jussco.company/ (apex https://jussco.company/ also serves the homepage).
- **Deployment configuration:** `wrangler.jsonc`, Cloudflare Workers static assets, service `jussray`, source directory `site/`.
- **Operational authority:** `jussray/founder-control-room` — governance, evidence, approvals, and guarded execution, not identity source.
- **Product authority:** each individual product repository remains authoritative for its own product.
- **Machine-readable contract:** [juss-and-co.runtime.json](juss-and-co.runtime.json).

## Evidence boundary

On 2026-12-13, Cloudflare Browser Rendering returned Juss & Co homepage HTML at both public hosts, each declaring the www canonical URL. The former ChatGPT Site URL returned a Not Found page. It is retained as historical evidence only; do not redirect production to it. Source configuration identifies the intended Cloudflare service; provider deployment identity and exact deployed commit equivalence remain unverified. Status: **PARTIAL**.

A source commit, successful CI, provider deployment, and runtime readback are distinct evidence. Upgrade equivalence only after matching the exact main SHA to the serving deployment and checking the live site. Keep canonical and OG URLs consistent with the current working deployment.

## Publication boundary

Publish only public-safe portfolio content. Never expose credentials, private prompts, user/customer data, internal admin controls, or another product's private evidence. Preserve each product's independent branding, licenses, and authority.
