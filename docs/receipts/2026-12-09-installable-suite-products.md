# Installable Suite — Products Page Verification Receipt

Date: 2026-12-09
Repository: jussray/jussray (serves jussco.company via the `jussray` Worker)
Subject: the "Install the security suite" section on `site/products.html`, added by PR #131

## Why this receipt exists

PR #131 (head `3288b16f755cc1682e84ad57a14fd3ecb8f5bf5e`, squash-merged to main as
`5d42b0595a484fbe7893c9b5e14fd5ad0b2a6504`) was merged by jussray roughly 28 seconds
after creation, before its checks settled. Its content is byte-verified and live
(see below), but its head carries a **Repo Reality / exact-head failure**. The cause
is confirmed, not inferred: running this repo's own
`scripts/pr_evidence_preflight.py` — the same `missing_sections` check the Repo
Reality receipt uses — against #131's original PR body exits 1 with
"PR evidence sections missing or uninformative: Evidence". The body carried
Scope, Verification, Limits, and Rollback, but no Evidence section, and the gate
fails on that by design. Two of #131's other checks also never completed on the
final head (Independent Review Evidence's latest run stayed queued; an earlier
run was cancelled with no completed replacement governing it at merge time).

This receipt is filed by the follow-up gate-proof PR so the verification record
for the Products section lives in the repo, and so the current tree carries a PR
whose Repo Reality / exact-head check passes with a complete five-section body.

## The four tools, as presented on the page

Each tool was verified installable on its own repo's main by the cyber-installable
wave (2026-12-09): merged at the full bar, then proven by a clean clone of main —
the dependency setup and repository install-smoke script, executed, passing.
Each repo's main was re-read live on 2026-12-09 for this receipt and still sits
exactly at its installability merge commit.

| Tool | Repo | CLI | Version | Installability PR | Merge commit = current main |
|---|---|---|---|---|---|
| Protect Me | jussray/juss-protect-me | `juss-protect-me` | 0.2.0 | #16 | `78c0322bd214d0ab1b5369688ef064d6911cb8cd` |
| Protect Me 2 | jussray/juss-protect-me-2 | `protect-me` | 1.2.0 | #24 | `0f447c678311ee26390c1501b79737d52eea0acc` |
| Aegis | jussray/aegis | `aegis` | 0.1.0 | #13 | `cf49e5f90b8a6f7f8d91c10848c048af70628010` |
| Medusa | jussray/medusa | `medusa` | 0.1.0 | #10 | `96c4dcd4b4227448fdcd16658b33f83bdd0d0756` |

All four packages are `private: true`. They are installable from source only
(the historical source installation procedure); no public registry publication is claimed
for any of them, on the page or here.

## Live-fetch proof of the Products page

Fetched 2026-12-09 (this lane, before the gate-proof PR; re-fetched after its
merge with the same result):

- `GET https://jussco.company/products.html` → redirects → **200** at
  `https://www.jussco.company/products`
- Section heading "Install the security suite" present
- 4 install cards present, one per tool above
- Versions on the page: v0.2.0, v1.2.0, v0.1.0, v0.1.0 — matching the table
- Occurrences of "sarissa" on the page: **0**

The completion wave additionally verified on 2026-12-09 that both files #131
changed (`site/products.html`, `site/assets/landing-pages.css`) are byte-identical
between the prepared local tree and merged main (matching blob SHAs), and that the
live CSS is byte-identical to the merged CSS, including the
`prefers-reduced-motion` block.

## What is deliberately not claimed

- **Sarissa** (the fifth suite member) is not presented as installable and does
  not appear on the page: its installability PR (#6 on jussray/sarissa) is open
  with local proof standing, but its merge and post-merge proof were still
  pending when this receipt was filed, so it is not yet counted installable
  on main.
- No launch, checkout, registry, or authority claim is made for any tool. This
  receipt records verification; it authorizes nothing.
