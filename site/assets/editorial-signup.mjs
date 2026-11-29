export function captureReady(value) {
  return value?.service === 'jussco-audience' && value.capture === 'ready' && value.confirmation === 'ready';
}

export function confirmationPending(status, value) {
  return status === 202 && value?.status === 'confirmation_pending';
}

async function initializeSignup(root) {
  const form = root.querySelector('form');
  const message = root.querySelector('[role="status"]');
  const submit = form.querySelector('button[type="submit"]');
  try {
    const response = await fetch('/api/audience/status', { cache: 'no-store', redirect: 'error', credentials: 'same-origin', signal: AbortSignal.timeout(5000) });
    if (!response.ok || !captureReady(await response.json())) return;
  } catch { return; }
  form.hidden = false;
  message.textContent = 'Subscribe to Juss & Co editorial updates.';
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.disabled || !form.reportValidity()) return;
    const data = new FormData(form);
    if (data.get('consent') !== 'yes') return;
    submit.disabled = true;
    try {
      const response = await fetch('/api/audience/subscribe', {
        method: 'POST', redirect: 'error', credentials: 'same-origin', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(10000),
        body: JSON.stringify({ email: String(data.get('email')).trim(), consent: true, source: 'the-edit' })
      });
      if (!confirmationPending(response.status, await response.json())) throw Error('signup_unavailable');
      form.reset();
      message.textContent = 'Request received. If eligible, check your inbox to confirm.';
    } catch {
      message.textContent = 'We could not confirm your request. Please try again later.';
    } finally { submit.disabled = false; }
  });
}

if (typeof document !== 'undefined') {
  const root = document.querySelector('[data-editorial-signup]');
  if (root) void initializeSignup(root);
}
