import { test } from "node:test";
import assert from "node:assert/strict";
import {
  decideExternalUse, provenanceRecord, assertNoTracking,
  EXTERNAL_FRONT_DOOR,
} from "../workers/external-use-policy.mjs";

const NOW = Date.parse("2026-12-31T20:27:00-05:00");

test("crisis never gated — even with kill switch on, no entitlement", () => {
  for (const surface of ["crisis", "safety", "988"]) {
    const d = decideExternalUse({ surface, externalKill: true, now: NOW });
    assert.equal(d.allowed, true);
    assert.equal(d.reason, "crisis_never_gated");
  }
});

test("founder and publisher pass; kill switch never locks her company out", () => {
  assert.equal(decideExternalUse({ surface: "app", isFounder: true, externalKill: true }).allowed, true);
  assert.equal(decideExternalUse({ surface: "app", isPublisher: true, externalKill: true }).allowed, true);
});

test("no unpaid piece: stranger routed to front door, entitlement null, no charge", () => {
  const d = decideExternalUse({ surface: "app", now: NOW });
  assert.equal(d.allowed, false);
  assert.equal(d.entitlement, null);
  assert.equal(d.charge, null);
  assert.match(d.route, /jussco\.company/);
  const d2 = decideExternalUse({ surface: "app", bestFitApp: "storyengine", now: NOW });
  assert.equal(d2.route, `${EXTERNAL_FRONT_DOOR}/products#storyengine`);
});

test("paid unexpired entitlement is the in-app yes; expired is a routed no", () => {
  assert.equal(decideExternalUse({ surface: "app", entitlement: { tier: "pro" }, now: NOW }).allowed, true);
  assert.equal(decideExternalUse({ surface: "app", entitlement: { tier: "intro_1", expiresAt: "2027-01-30T00:00:00Z" }, now: NOW }).allowed, true);
  const expired = decideExternalUse({ surface: "app", entitlement: { tier: "intro_1", expiresAt: "2026-12-01T00:00:00Z" }, now: NOW });
  assert.equal(expired.allowed, false);
  assert.match(expired.reason, /expired/);
});

test("sauce guard: prompts/methods/internals denied even with entitlement", () => {
  for (const surface of ["prompt", "methods", "internals", "founder-admin", "source-code"]) {
    const d = decideExternalUse({ surface, entitlement: { tier: "enterprise" }, now: NOW });
    assert.equal(d.allowed, false, surface);
    assert.match(d.route, /licensing/);
  }
});

test("kill switch blocks external, written permission is scoped yes", () => {
  assert.equal(decideExternalUse({ surface: "content", externalKill: true, now: NOW }).allowed, false);
  assert.equal(decideExternalUse({ surface: "licensing", writtenPermission: true, now: NOW }).allowed, true);
});

test("provenance: hash-only, no authority, tracking fields refused", () => {
  const r = provenanceRecord({ artifactHash: "a".repeat(64), entitlementTier: "pro", issuedAt: "2026-12-31T00:00:00Z" });
  assert.match(r.fingerprint, /^sha256:a{64}$/);
  assert.match(r.continuityCookie, /^jussco-continuity:a{24}$/);
  assert.match(r.authorityNotice, /Never third-party tracking/);
  assert.equal(assertNoTracking(r), true);
  assert.throws(() => assertNoTracking({ ...r, gclid: "x" }), /tracking_field_refused/);
  assert.throws(() => assertNoTracking({ ip: "1.2.3.4" }), /tracking_field_refused/);
  assert.throws(() => provenanceRecord({}), /provenance_requires_artifact_hash/);
});
