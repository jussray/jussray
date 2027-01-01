// External-use policy — Juss & Co (staged carrier, NOT live until merged+deployed+witnessed)
// Rule (Ray, Dec 30-31): external users go to jussco.company and ask permission
// or sign up for the best-fit app. No unpaid piece. No one benefits money-wise
// but Ray. Sauce Guard: prompts/methods/internals never leave.
// Fingerprints / continuity cookies = provenance + entitlement ONLY,
// never third-party tracking. Crisis is never gated. Founder auth is hers alone.
// This module DECIDES and ROUTES only. It never charges, never flips a switch,
// never grants founder authority, and mints no entitlement by itself
// (entitlement records come from the manual-payment / JussPay lane after payment).

export const EXTERNAL_FRONT_DOOR = "https://www.jussco.company";
export const PERMISSION_ROUTE = "https://www.jussco.company/contact";
export const LICENSING_ROUTE = "https://www.jussco.company/licensing";

// Surfaces that must never be paywalled or permission-walled.
export const NEVER_GATED = new Set(["crisis", "safety", "988"]);
// Sauce: never exposed to external users at any price tier in this policy.
export const SAUCE_SURFACES = new Set([
  "prompt", "prompts", "method", "methods", "internal", "internals",
  "founder", "founder-admin", "admin", "source", "source-code",
]);
// Tracking-shaped fields are refused in provenance records by construction.
const TRACKING_KEYS = new Set([
  "ip","useragent","deviceid","adid","gclid","fbclid","utm","thirdparty",
  "tracker","analyticsid","gaclientid","fingerprintid","fbp","fbc","ga",
]);
const SAUCE_ROOTS = new Set(["prompt","prompts","method","methods","internal","internals","founder","admin","source"]);
const ALLOWED_TIERS = new Set(["paid","intro_1","everyday","pro","business","enterprise"]);
const truthy = (v) => v === true || (typeof v === "string" && ["true","1","yes","on"].includes(v.trim().toLowerCase()));

function deny(reason, route = PERMISSION_ROUTE) {
  return { allowed: false, reason, route, entitlement: null, charge: null };
}

/**
 * Decide one external-use request.
 * @param {object} req
 * @param {string} req.surface  e.g. "crisis" | "app" | "content" | "licensing" | "prompt"
 * @param {boolean} [req.isFounder]  verified founder identity (hers alone) — caller proves it
 * @param {boolean} [req.isPublisher] verified publisher of hers
 * @param {object|null} [req.entitlement] paid entitlement record {tier, expiresAt} or null
 * @param {boolean} [req.writtenPermission] executed written permission/license on file
 * @param {string} [req.bestFitApp] app slug to route signup to, if known
 * @param {number} [req.now] epoch ms (injectable for tests)
 */
export function decideExternalUse(req = {}) {
  const surface = String(req.surface || "").trim().toLowerCase();
  const segments = surface.split(/[^a-z0-9]+/).filter(Boolean);
  const now = typeof req.now === "number" ? req.now : Date.now();

  // 1. Crisis/safety first, always, for everyone. No gate, no route-away.
  if (NEVER_GATED.has(surface) || segments.some((x) => NEVER_GATED.has(x))) {
    return { allowed: true, reason: "crisis_never_gated", route: null, entitlement: null, charge: null };
  }
  // 2. Founder (hers alone): full access, kill switch exempt. Publishers are
  //    exempt from the kill switch but never from the Sauce Guard.
  if (req.isFounder === true) {
    return { allowed: true, reason: "founder", route: null, entitlement: null, charge: null };
  }
  // 3. Sauce never leaves, paid or not (segment match: app/prompt, prompt-v2...).
  if (SAUCE_SURFACES.has(surface) || segments.some((x) => SAUCE_ROOTS.has(x))) {
    return deny("sauce_guard_no_external_access", LICENSING_ROUTE);
  }
  if (req.isPublisher === true) {
    return { allowed: true, reason: "publisher", route: null, entitlement: null, charge: null };
  }
  // 4. Kill switch: external use off, her company never off (founder handled above).
  if (truthy(req.externalKill)) {
    return deny("external_use_killed_route_to_front_door", EXTERNAL_FRONT_DOOR);
  }
  // 5. Paid entitlement, unexpired, is the only in-app yes. No unpaid piece:
  //    an expired/absent entitlement is a no, routed to signup/permission.
  const ent = req.entitlement;
  const entValid = ent && typeof ent === "object" && ALLOWED_TIERS.has(String(ent.tier).toLowerCase())
    && (ent.status === undefined || ent.status === "active")
    && (String(ent.tier).toLowerCase() !== "intro_1" || !!ent.expiresAt)
    && (!ent.expiresAt || (Number.isFinite(Date.parse(ent.expiresAt)) && Date.parse(ent.expiresAt) > now));
  if (entValid) {
    return { allowed: true, reason: "paid_entitlement", route: null, entitlement: { tier: ent.tier }, charge: null };
  }
  // 6. Written permission/license on file (licensing lane) — scoped, not blanket.
  //    Checked before expired-entitlement denial so permission is not masked.
  if (req.writtenPermission === true) {
    return { allowed: true, reason: "written_permission", route: null, entitlement: null, charge: null };
  }
  if (ent && typeof ent === "object" && ent.tier) {
    return deny("entitlement_expired_renew_via_front_door", EXTERNAL_FRONT_DOOR);
  }
  // 7. Everyone else: front door — ask permission, or sign up for the best-fit app.
  const route = req.bestFitApp
    ? `${EXTERNAL_FRONT_DOOR}/products#${encodeURIComponent(String(req.bestFitApp))}`
    : PERMISSION_ROUTE;
  return deny("no_unpaid_piece_ask_permission_or_signup", route);
}

/**
 * Provenance fingerprint / continuity-cookie record.
 * Hashes only; carries NO identity, device, or tracking fields, and grants
 * NO authority (merge/deploy/payment/data-access) — evidence continuity only,
 * matching docs/LICENSING_BOUNDARY_RECEIPT.json authorityNotice.
 */
export function provenanceRecord({ artifactHash, entitlementTier = null, issuedAt } = {}) {
  const hash = typeof artifactHash === "string" ? artifactHash.replace(/^sha256:/, "") : "";
  if (!/^[a-f0-9]{64}$/i.test(hash)) throw new Error("provenance_requires_artifact_hash");
  if (entitlementTier !== null && !ALLOWED_TIERS.has(String(entitlementTier).toLowerCase()))
    throw new Error("provenance_bad_tier");
  if (issuedAt && !Number.isFinite(Date.parse(issuedAt))) throw new Error("provenance_bad_issued_at");
  return {
    schema: "jussco/external-use-provenance@v1",
    fingerprint: `sha256:${hash.toLowerCase()}`,
    continuityCookie: `jussco-continuity:${hash.toLowerCase().slice(0, 24)}`,
    entitlementTier,
    issuedAt: issuedAt || new Date().toISOString(),
    authorityNotice:
      "Provenance and entitlement evidence only. No merge, deploy, publication, payment, data-access, or mutation authority. Never third-party tracking.",
  };
}

/** Guard: refuse any provenance/entitlement record carrying tracking fields. */
export function assertNoTracking(record = {}) {
  const walk = (v) => {
    if (!v || typeof v !== "object") return;
    for (const [key, val] of Object.entries(v)) {
      const norm = key.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (TRACKING_KEYS.has(norm) || norm.startsWith("utm")) throw new Error(`tracking_field_refused:${key}`);
      walk(val);
    }
  };
  walk(record);
  return true;
}
