import { TARGETS, TARGET_BY_ID } from "./acquisition-targets.mjs";
export { TARGETS, TARGET_BY_ID };

const ORIGIN = "https://www.jussco.company";
const BASE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Content-Type": "application/json; charset=utf-8"
};
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": ORIGIN,
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Vary": "Origin"
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@<>]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/;
let accessJwksCache = null;
let accessJwksTeam = "";
let accessJwksExpires = 0;

function json(status, body, cors = true) {
  const headers = new Headers(BASE_HEADERS);
  if (cors) for (const [key, value] of Object.entries(CORS_HEADERS)) headers.set(key, value);
  return new Response(JSON.stringify(body), { status, headers });
}
function emailIsValid(value) {
  return typeof value === "string" && value.length <= 254 && EMAIL.test(value);
}
function amountToCents(value) {
  const text = String(value ?? "").trim();
  if (!/^[1-9][0-9]{0,11}$/.test(text)) return null;
  const dollars = Number(text);
  const cents = dollars * 100;
  return Number.isSafeInteger(cents) ? cents : null;
}
export function validateInterest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  if (String(body.website || "").trim()) return null;
  const targetId = String(body.targetId || "");
  const target = TARGET_BY_ID.get(targetId);
  const company = String(body.company || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const amountCents = amountToCents(body.amount);
  const idempotencyKey = String(body.idempotencyKey || "");
  if (!target || company.length < 2 || company.length > 120) return null;
  if (!emailIsValid(email) || amountCents === null || !UUID.test(idempotencyKey)) return null;
  if (body.adultAttestation !== true || body.authorizedRepresentative !== true ||
      body.nonBindingAcknowledged !== true || body.privacyAcknowledged !== true) return null;
  return { targetId, company, email, amountCents, idempotencyKey };
}
export function publicSnapshot(snapshot) {
  return {
    highestAmountCents: Number.isSafeInteger(snapshot?.amountCents) ? snapshot.amountCents : null,
    updatedAt: typeof snapshot?.updatedAt === "string" ? snapshot.updatedAt : null
  };
}
function bytesToHex(bytes) {
  return Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, "0")).join("");
}
async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return bytesToHex(digest);
}
async function verificationHash(code, pepper) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(pepper), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const signed = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(code));
  return bytesToHex(signed);
}
function randomCode() {
  const bytes = crypto.getRandomValues(new Uint32Array(1));
  return String(100000 + (bytes[0] % 900000));
}
async function requestJson(request, maxBytes = 4096) {
  try {
    const raw = await request.text();
    if (raw.length > maxBytes) return { error: "too_large" };
    return { value: JSON.parse(raw) };
  } catch {
    return { error: "bad_json" };
  }
}
function originAllowed(request, required = false) {
  const origin = request.headers.get("Origin");
  if (required) return origin === ORIGIN;
  return !origin || origin === ORIGIN;
}
async function rateLimit(request, env, kind) {
  const limiter = kind === "read" ? env?.ACQUISITION_READ_LIMITER : env?.ACQUISITION_WRITE_LIMITER;
  const ip = request.headers.get("CF-Connecting-IP");
  if (!limiter || typeof limiter.limit !== "function" || !ip) return 503;
  try {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
    const key = bytesToHex(digest);
    const result = await limiter.limit({ key: "jussco-acquisition:" + kind + ":" + key });
    return result?.success === true ? 0 : result?.success === false ? 429 : 503;
  } catch {
    return 503;
  }
}
function hasEmailConfiguration(env) {
  return typeof env?.RESEND_API_KEY === "string" && env.RESEND_API_KEY.length > 10 &&
    emailIsValid(env.ACQUISITION_FROM_EMAIL) && emailIsValid(env.ACQUISITION_FOUNDER_EMAIL);
}
async function sendResendEmail(env, message) {
  if (!hasEmailConfiguration(env)) return false;
  try {
    const send = env.FETCH || fetch;
    const response = await send("https://api.resend.com/emails", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      headers: {
        "Authorization": "Bearer " + env.RESEND_API_KEY,
        "Content-Type": "application/json",
        "Idempotency-Key": message.idempotencyKey
      },
      body: JSON.stringify({
        from: env.ACQUISITION_FROM_EMAIL,
        to: [message.to],
        subject: message.subject,
        text: message.text
      })
    });
    return response?.ok === true;
  } catch {
    return false;
  }
}
async function doJson(stub, path, method = "GET", body = null) {
  const request = new Request("https://acquisition-do.local" + path, {
    method,
    headers: body === null ? {} : { "Content-Type": "application/json" },
    body: body === null ? undefined : JSON.stringify(body)
  });
  const response = await stub.fetch(request);
  let data;
  try { data = await response.json(); } catch { throw new Error("durable_state_unavailable"); }
  if (!response.ok && response.status >= 500) throw new Error("durable_state_unavailable");
  return data;
}
async function controlStatus(env) {
  if (!env?.ACQUISITION_CONTROL || typeof env.ACQUISITION_CONTROL.getByName !== "function") {
    throw new Error("control_binding_unavailable");
  }
  return doJson(env.ACQUISITION_CONTROL.getByName("global"), "/status");
}
function targetStub(env, targetId) {
  if (!env?.ACQUISITION_TARGETS || typeof env.ACQUISITION_TARGETS.getByName !== "function") {
    throw new Error("target_binding_unavailable");
  }
  return env.ACQUISITION_TARGETS.getByName(targetId);
}
function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}
function decodeJwtPart(value) {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value)));
}
async function accessKeys(team, env) {
  if (accessJwksCache && accessJwksTeam === team && accessJwksExpires > Date.now()) return accessJwksCache;
  try {
    const send = env.FETCH || fetch;
    const response = await send("https://" + team + "/cdn-cgi/access/certs", {
      method: "GET", redirect: "error", signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (!Array.isArray(data?.keys)) return null;
    accessJwksCache = data.keys;
    accessJwksTeam = team;
    accessJwksExpires = Date.now() + 300000;
    return accessJwksCache;
  } catch {
    return null;
  }
}
export async function verifyAccess(request, env) {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  const team = String(env?.ACCESS_TEAM_DOMAIN || "").replace(/^https?:\/\//, "").replace(/\/+$/, "");
  const audience = String(env?.ACCESS_AUD || "");
  const adminEmail = String(env?.ACQUISITION_ADMIN_EMAIL || "").toLowerCase();
  if (!token || !/^[a-z0-9.-]+$/i.test(team) || !audience || !emailIsValid(adminEmail)) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const header = decodeJwtPart(parts[0]);
    const claims = decodeJwtPart(parts[1]);
    if (header.alg !== "RS256" || typeof header.kid !== "string") return null;
    const keys = await accessKeys(team, env);
    const jwk = keys?.find(key => key.kid === header.kid && key.kty === "RSA");
    if (!jwk) return null;
    const publicKey = await crypto.subtle.importKey(
      "jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]
    );
    const signed = new TextEncoder().encode(parts[0] + "." + parts[1]);
    const signature = decodeBase64Url(parts[2]);
    const valid = await crypto.subtle.verify({ name: "RSASSA-PKCS1-v1_5" }, publicKey, signature, signed);
    if (!valid) return null;
    const issuer = "https://" + team;
    const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    const now = Math.floor(Date.now() / 1000);
    if (claims.iss !== issuer && claims.iss !== issuer + "/") return null;
    if (!aud.includes(audience) || !Number.isFinite(Number(claims.exp)) || Number(claims.exp) <= now) return null;
    if (claims.nbf != null && Number(claims.nbf) > now) return null;
    if (String(claims.email || "").toLowerCase() !== adminEmail) return null;
    return claims;
  } catch {
    return null;
  }
}
function safeAdminRecord(record) {
  return {
    id: record.id,
    targetId: record.targetId,
    company: record.company,
    email: record.email,
    amountCents: record.amountCents,
    status: record.status,
    createdAt: record.createdAt,
    verifiedAt: record.verifiedAt || null,
    notificationState: record.notificationState || "not_sent",
    verificationEmailState: record.verificationEmailState || "unknown"
  };
}
async function sendFounderNotification(env, record) {
  const target = TARGET_BY_ID.get(record.targetId);
  if (!target) return false;
  const dollars = (record.amountCents / 100).toLocaleString("en-US", { maximumFractionDigits: 0 });
  const text = [
    "An email-verified, non-binding Juss & Co strategic-interest indication was received.",
    "",
    "Target: " + target.name + " (" + target.id + ")",
    "Company: " + record.company,
    "Email address (inbox verified): " + record.email,
    "Indication: USD $" + dollars,
    "Verified at: " + record.verifiedAt,
    "",
    "This is not an accepted offer, sale agreement, license, or transfer of rights.",
    "Review ownership, separable rights, authority, and terms separately before any transaction."
  ].join("\r\n");
  return sendResendEmail(env, {
    to: env.ACQUISITION_FOUNDER_EMAIL,
    subject: "New verified Juss & Co interest: " + target.name,
    text,
    idempotencyKey: "jussco-acquisition-founder-" + record.id
  });
}
async function adminRoute(request, env, url) {
  const claims = await verifyAccess(request, env);
  if (!claims) return json(401, { error: "admin_access_required" }, false);
  try {
    if (url.pathname === "/api/acquisition/admin" && request.method === "GET") {
      const control = await controlStatus(env);
      const targets = await Promise.all(TARGETS.map(async target => {
        const result = await doJson(targetStub(env, target.id), "/admin");
        return {
          id: target.id,
          name: target.name,
          kind: target.kind,
          submissions: (result.submissions || []).map(safeAdminRecord)
        };
      }));
      return json(200, { enabled: control.enabled === true, updatedAt: control.updatedAt || null, targets }, false);
    }
    if (url.pathname === "/api/acquisition/admin/control" && request.method === "POST") {
      if (!originAllowed(request, true)) return json(403, { error: "bad_origin" }, false);
      const parsed = await requestJson(request);
      if (parsed.error) return json(parsed.error === "too_large" ? 413 : 400, { error: parsed.error }, false);
      if (typeof parsed.value?.enabled !== "boolean") return json(400, { error: "invalid_control_value" }, false);
      if (parsed.value.enabled === true && (env.ACQUISITION_ALLOW_ENABLE !== "true" || env.ACQUISITION_RETENTION_APPROVED !== "true")) {
        return json(403, { error: "founder_enable_gate_closed" }, false);
      }
      const status = await doJson(env.ACQUISITION_CONTROL.getByName("global"), "/status", "POST", {
        enabled: parsed.value.enabled,
        updatedBy: String(claims.email || "")
      });
      return json(200, { success: true, enabled: status.enabled, updatedAt: status.updatedAt }, false);
    }
    if (url.pathname === "/api/acquisition/admin/notify" && request.method === "POST") {
      if (!originAllowed(request, true)) return json(403, { error: "bad_origin" }, false);
      const parsed = await requestJson(request);
      if (parsed.error) return json(parsed.error === "too_large" ? 413 : 400, { error: parsed.error }, false);
      const targetId = String(parsed.value?.targetId || "");
      const submissionId = String(parsed.value?.submissionId || "");
      if (!TARGET_BY_ID.has(targetId) || !UUID.test(submissionId)) return json(400, { error: "invalid_submission" }, false);
      const stub = targetStub(env, targetId);
      const result = await doJson(stub, "/submission?id=" + encodeURIComponent(submissionId));
      const record = result.record;
      if (!record || record.status !== "verified") return json(404, { error: "verified_submission_not_found" }, false);
      if (record.notificationState === "sent") return json(409, { error: "already_notified" }, false);
      const sent = await sendFounderNotification(env, record);
      await doJson(stub, "/notification", "POST", {
        id: submissionId,
        state: sent ? "sent" : "uncertain"
      });
      return json(sent ? 200 : 503, { success: sent, notificationState: sent ? "sent" : "uncertain" }, false);
    }
    return json(404, { error: "not_found" }, false);
  } catch {
    return json(503, { error: "acquisition_admin_unavailable" }, false);
  }
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/acquisition/")) return json(404, { error: "not_found" });
    if (request.method === "OPTIONS") {
      if (!originAllowed(request, true)) return json(403, { error: "bad_origin" });
      return new Response(null, { status: 204, headers: { ...BASE_HEADERS, ...CORS_HEADERS } });
    }
    if (url.pathname.startsWith("/api/acquisition/admin")) return adminRoute(request, env, url);
    if (!originAllowed(request, request.method !== "GET")) return json(403, { error: "bad_origin" });
    try {
      if (url.pathname === "/api/acquisition/targets" && request.method === "GET") {
        const limited = await rateLimit(request, env, "read");
        if (limited === 429) return json(429, { error: "rate_limited" });
        if (limited !== 0) return json(503, { error: "acquisition_unavailable" });
        const control = await controlStatus(env);
        if (control.enabled !== true) return json(503, { error: "acquisition_paused" });
        const targets = await Promise.all(TARGETS.map(async target => {
          const result = await doJson(targetStub(env, target.id), "/snapshot");
          return { ...target, ...publicSnapshot(result) };
        }));
        return json(200, { enabled: true, targets });
      }
      if (url.pathname === "/api/acquisition/interest" && request.method === "POST") {
        const limited = await rateLimit(request, env, "write");
        if (limited === 429) return json(429, { error: "rate_limited" });
        if (limited !== 0) return json(503, { error: "acquisition_unavailable" });
        const control = await controlStatus(env);
        if (control.enabled !== true) return json(503, { error: "acquisition_paused" });
        if (!hasEmailConfiguration(env) || typeof env.ACQUISITION_VERIFY_PEPPER !== "string" ||
            env.ACQUISITION_VERIFY_PEPPER.length < 32) {
          return json(503, { error: "acquisition_not_configured" });
        }
        const parsed = await requestJson(request);
        if (parsed.error) return json(parsed.error === "too_large" ? 413 : 400, { error: parsed.error });
        const interest = validateInterest(parsed.value);
        if (!interest) return json(400, { error: "invalid_interest" });
        const code = randomCode();
        const codeHash = await verificationHash(code, env.ACQUISITION_VERIFY_PEPPER);
        const payloadHash = await sha256Hex(JSON.stringify({
          targetId: interest.targetId,
          company: interest.company,
          email: interest.email,
          amountCents: interest.amountCents
        }));
        const id = crypto.randomUUID();
        const createdAt = new Date().toISOString();
        const record = {
          id,
          targetId: interest.targetId,
          company: interest.company,
          email: interest.email,
          amountCents: interest.amountCents,
          idempotencyKey: interest.idempotencyKey,
          payloadHash,
          verificationHash: codeHash,
          verificationExpiresAt: Date.now() + 600000,
          verificationAttempts: 0,
          verificationEmailState: "pending",
          notificationState: "not_sent",
          status: "pending_verification",
          createdAt,
          updatedAt: createdAt,
          verifiedAt: null
        };
        const stub = targetStub(env, interest.targetId);
        const pending = await doJson(stub, "/pending", "POST", record);
        if (pending.conflict) return json(409, { error: "conflicting_replay" });
        if (pending.verified) return json(200, { success: true, alreadyVerified: true });
        if (pending.outbid) return json(409, { error: "indication_no_longer_current" });
        const sent = await sendResendEmail(env, {
          to: interest.email,
          subject: "Verify your Juss & Co strategic interest",
          text: [
            "Your verification code is " + code + ".",
            "It expires in 10 minutes.",
            "",
            "This confirms access to this email inbox only. It does not verify company authority or create a binding offer.",
            "If you did not request this code, you can ignore this email."
          ].join("\r\n"),
          idempotencyKey: "jussco-acquisition-verify-" + pending.id + "-" + codeHash.slice(0, 12)
        });
        await doJson(stub, "/verification-email", "POST", {
          id: pending.id,
          state: sent ? "sent" : "uncertain"
        });
        if (!sent) return json(503, { error: "verification_email_unavailable", retryable: true });
        return json(202, {
          success: true,
          verificationRequired: true,
          submissionId: pending.id,
          message: "A verification code was sent. Email verification confirms inbox access only."
        });
      }
      if (url.pathname === "/api/acquisition/verify" && request.method === "POST") {
        const limited = await rateLimit(request, env, "write");
        if (limited === 429) return json(429, { error: "rate_limited" });
        if (limited !== 0) return json(503, { error: "acquisition_unavailable" });
        const control = await controlStatus(env);
        if (control.enabled !== true) return json(503, { error: "acquisition_paused" });
        if (typeof env.ACQUISITION_VERIFY_PEPPER !== "string" || env.ACQUISITION_VERIFY_PEPPER.length < 32) {
          return json(503, { error: "acquisition_not_configured" });
        }
        const parsed = await requestJson(request);
        if (parsed.error) return json(parsed.error === "too_large" ? 413 : 400, { error: parsed.error });
        const targetId = String(parsed.value?.targetId || "");
        const submissionId = String(parsed.value?.submissionId || "");
        const code = String(parsed.value?.code || "").trim();
        if (!TARGET_BY_ID.has(targetId) || !UUID.test(submissionId) || !/^[0-9]{6}$/.test(code)) {
          return json(400, { error: "invalid_verification" });
        }
        const stub = targetStub(env, targetId);
        const result = await doJson(stub, "/verify", "POST", {
          id: submissionId,
          verificationHash: await verificationHash(code, env.ACQUISITION_VERIFY_PEPPER),
          now: new Date().toISOString()
        });
        if (result.error === "invalid_code") return json(400, { error: "invalid_code" });
        if (result.error === "expired") return json(410, { error: "verification_expired" });
        if (result.error === "locked") return json(429, { error: "verification_locked" });
        if (result.error === "not_found") return json(404, { error: "submission_not_found" });
        if (result.error) return json(409, { error: "submission_not_pending" });
        if (result.outbid) {
          return json(409, {
            error: "indication_no_longer_current",
            highestAmountCents: result.current?.amountCents ?? null,
            updatedAt: result.current?.updatedAt ?? null
          });
        }
        if (result.verified && result.record) {
          const sent = await sendFounderNotification(env, result.record);
          await doJson(stub, "/notification", "POST", {
            id: submissionId,
            state: sent ? "sent" : "uncertain"
          });
        }
        const snapshot = publicSnapshot(result.current || {});
        return json(200, {
          success: true,
          targetId,
          highestAmountCents: snapshot.highestAmountCents,
          updatedAt: snapshot.updatedAt,
          message: "Your email-verified non-binding indication was recorded."
        });
      }
      return json(404, { error: "not_found" });
    } catch {
      return json(503, { error: "acquisition_unavailable" });
    }
  }
};

export class AcquisitionControl {
  constructor(state) { this.state = state; }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname !== "/status") return json(404, { error: "not_found" }, false);
    if (request.method === "GET") {
      return json(200, await this.state.storage.get("status") || {
        enabled: false, updatedAt: null, updatedBy: null
      }, false);
    }
    if (request.method !== "POST") return json(405, { error: "method_not_allowed" }, false);
    let body;
    try { body = await request.json(); } catch { return json(400, { error: "bad_json" }, false); }
    if (typeof body?.enabled !== "boolean") return json(400, { error: "invalid_control_value" }, false);
    const status = {
      enabled: body.enabled,
      updatedAt: new Date().toISOString(),
      updatedBy: String(body.updatedBy || "")
    };
    await this.state.storage.put("status", status);
    return json(200, status, false);
  }
}

export class AcquisitionTarget {
  constructor(state) { this.state = state; }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/snapshot" && request.method === "GET") {
      const current = await this.state.storage.get("current");
      return json(200, { amountCents: current?.amountCents ?? null, updatedAt: current?.updatedAt ?? null }, false);
    }
    if (url.pathname === "/pending" && request.method === "POST") {
      let input;
      try { input = await request.json(); } catch { return json(400, { error: "bad_json" }, false); }
      const result = await this.state.storage.transaction(async txn => {
        const existingIndex = await txn.get("idem:" + input.idempotencyKey);
        if (existingIndex) {
          const existing = await txn.get("submission:" + existingIndex.id);
          if (!existing || existingIndex.payloadHash !== input.payloadHash) return { conflict: true };
          if (existing.status === "verified") return { verified: true, id: existing.id };
          if (existing.status === "outbid") return { outbid: true, id: existing.id };
          existing.verificationHash = input.verificationHash;
          existing.verificationExpiresAt = input.verificationExpiresAt;
          existing.verificationAttempts = 0;
          existing.verificationEmailState = "pending";
          existing.updatedAt = input.updatedAt;
          await txn.put("submission:" + existing.id, existing);
          return { id: existing.id, duplicate: true };
        }
        const record = {
          ...input,
          status: "pending_verification",
          verificationAttempts: 0,
          verificationEmailState: "pending",
          notificationState: "not_sent",
          verifiedAt: null
        };
        await txn.put("submission:" + record.id, record);
        await txn.put("idem:" + record.idempotencyKey, {
          id: record.id, payloadHash: record.payloadHash
        });
        return { id: record.id, duplicate: false };
      });
      return json(result.conflict ? 409 : 200, result, false);
    }
    if (url.pathname === "/verify" && request.method === "POST") {
      let input;
      try { input = await request.json(); } catch { return json(400, { error: "bad_json" }, false); }
      const result = await this.state.storage.transaction(async txn => {
        const record = await txn.get("submission:" + input.id);
        if (!record) return { error: "not_found" };
        const current = await txn.get("current");
        if (record.status === "verified") return { alreadyVerified: true, record, current };
        if (record.status !== "pending_verification") return { error: record.status || "not_pending" };
        if (Date.now() > Number(record.verificationExpiresAt)) {
          record.status = "expired";
          await txn.put("submission:" + record.id, record);
          return { error: "expired" };
        }
        if (record.verificationAttempts >= 5) {
          record.status = "locked";
          await txn.put("submission:" + record.id, record);
          return { error: "locked" };
        }
        if (record.verificationHash !== input.verificationHash) {
          record.verificationAttempts += 1;
          if (record.verificationAttempts >= 5) record.status = "locked";
          await txn.put("submission:" + record.id, record);
          return { error: record.status === "locked" ? "locked" : "invalid_code" };
        }
        if (current && record.amountCents <= current.amountCents) {
          record.status = "outbid";
          record.verifiedAt = input.now;
          await txn.put("submission:" + record.id, record);
          return { outbid: true, current };
        }
        record.status = "verified";
        record.verifiedAt = input.now;
        record.notificationState = "pending";
        const next = {
          amountCents: record.amountCents,
          submissionId: record.id,
          updatedAt: input.now
        };
        await txn.put("current", next);
        await txn.put("submission:" + record.id, record);
        return { verified: true, record, current: next };
      });
      return json(200, result, false);
    }
    if (url.pathname === "/admin" && request.method === "GET") {
      const records = await this.state.storage.list({ prefix: "submission:" });
      const submissions = Array.from(records.values()).sort((a, b) =>
        String(b.createdAt).localeCompare(String(a.createdAt))
      );
      return json(200, { submissions }, false);
    }
    if (url.pathname === "/submission" && request.method === "GET") {
      const id = url.searchParams.get("id") || "";
      const record = await this.state.storage.get("submission:" + id);
      return json(200, { record: record || null }, false);
    }
    if (url.pathname === "/notification" && request.method === "POST") {
      let input;
      try { input = await request.json(); } catch { return json(400, { error: "bad_json" }, false); }
      const result = await this.state.storage.transaction(async txn => {
        const record = await txn.get("submission:" + input.id);
        if (!record) return { success: false };
        if (!["sent", "uncertain", "pending"].includes(input.state)) return { success: false };
        record.notificationState = input.state;
        await txn.put("submission:" + record.id, record);
        return { success: true };
      });
      return json(result.success ? 200 : 404, result, false);
    }
    if (url.pathname === "/verification-email" && request.method === "POST") {
      let input;
      try { input = await request.json(); } catch { return json(400, { error: "bad_json" }, false); }
      const result = await this.state.storage.transaction(async txn => {
        const record = await txn.get("submission:" + input.id);
        if (!record) return { success: false };
        if (!["sent", "uncertain", "pending"].includes(input.state)) return { success: false };
        record.verificationEmailState = input.state;
        await txn.put("submission:" + record.id, record);
        return { success: true };
      });
      return json(result.success ? 200 : 404, result, false);
    }
    return json(404, { error: "not_found" }, false);
  }
};
