// Batch-1 emitter: company site -> founder control room (Ray, 2026-12-30).
// Aggregate counts/themes only. Customer content/PII never leaves the store:
// this builder accepts only slugs and counts and rejects anything else.
// Contract: founder-control-room src/control-room/customerSignal.ts (v1).
const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;
const TYPES = ['help_needed', 'feedback_theme', 'stagnation_signal', 'error_spike', 'funnel_drop'];

export function buildSignal({ type, theme, count, at, basis = 'founder_observed' }) {
  if (!TYPES.includes(type)) return null;
  if (typeof theme !== 'string' || !SLUG.test(theme)) return null;
  if (!Number.isInteger(count) || count < 1 || count > 100000) return null;
  const when = at ?? new Date().toISOString();
  if (Number.isNaN(Date.parse(when))) return null;
  if (!['telemetry_opt_in', 'founder_observed', 'public_aggregate'].includes(basis)) return null;
  return { v: 1, type, product: 'jussco-site', theme, count, at: when, basis };
}

/** Lead queue -> help_needed count. Takes a count, never a lead record. */
export function leadQueueSignal(pendingCount, at) {
  if (!Number.isInteger(pendingCount) || pendingCount < 0) return null;
  if (pendingCount === 0) return null; // quiet when nobody waits
  return buildSignal({ type: 'help_needed', theme: 'lead-pending-review', count: pendingCount, at });
}

/** POST one aggregate event to the control-room ingestion endpoint.
 *  Fail-closed: no endpoint configured -> no send, returns 'unconfigured'.
 *  Uncertain sends are never auto-retried. */
export async function emitSignal(env, signal, fetchImpl = fetch) {
  if (!signal) return 'no-signal';
  const url = env?.CONTROL_ROOM_SIGNAL_URL;
  if (typeof url !== 'string' || !url.startsWith('https://')) return 'unconfigured';
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(signal),
    });
    return res.ok ? 'sent' : 'rejected';
  } catch {
    return 'uncertain';
  }
}
