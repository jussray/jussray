export function captureReady(value) {
  return value?.service === 'jussco-audience' && value.capture === 'ready' && value.confirmation === 'ready' && typeof value.turnstileSiteKey === 'string' && /^0x[A-Za-z0-9_-]{12,100}$/.test(value.turnstileSiteKey);
}

export function confirmationPending(status, value) {
  return status === 202 && value?.status === 'confirmation_pending';
}

async function loadTurnstile() {
  if (globalThis.turnstile) return globalThis.turnstile;
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timeout = setTimeout(() => { script.remove(); reject(Error('bot_verification_unavailable')); }, 10000);
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onload = () => { clearTimeout(timeout); globalThis.turnstile?.render ? resolve(globalThis.turnstile) : reject(Error('bot_verification_unavailable')); };
    script.onerror = () => { clearTimeout(timeout); reject(Error('bot_verification_unavailable')); };
    document.head.append(script);
  });
}

async function initializeSignup(root) {
  const form = root.querySelector('form');
  const message = root.querySelector('[role="status"]');
  const submit = form.querySelector('button[type="submit"]');
  let readiness;
  try {
    const response = await fetch('/api/audience/status', { cache: 'no-store', redirect: 'error', credentials: 'same-origin', signal: AbortSignal.timeout(5000) });
    if (!response.ok) return;
    readiness = await response.json();
    if (!captureReady(readiness)) return;
  } catch { return; }
  let turnstile, widget, botToken = '', busy = false;
  try {
    turnstile = await loadTurnstile();
    const container = document.createElement('div');
    form.insertBefore(container, submit);
    submit.disabled = true;
    form.hidden = false;
    const clear = () => { botToken = ''; submit.disabled = true; };
    widget = turnstile.render(container, { sitekey: readiness.turnstileSiteKey, action: 'editorial_signup',
      callback: token => { botToken = token; submit.disabled = busy || !token; },
      'expired-callback': clear, 'error-callback': clear });
  } catch { form.hidden = true; return; }
  message.textContent = 'Subscribe to Juss & Co editorial updates.';
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy || submit.disabled || !botToken || !form.reportValidity()) return;
    const data = new FormData(form);
    if (data.get('consent') !== 'yes') return;
    busy = true;
    submit.disabled = true;
    try {
      const response = await fetch('/api/audience/subscribe', {
        method: 'POST', redirect: 'error', credentials: 'same-origin', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(10000),
        body: JSON.stringify({ email: String(data.get('email')).trim(), consent: true, source: 'the-edit', botToken })
      });
      if (!confirmationPending(response.status, await response.json())) throw Error('signup_unavailable');
      form.reset();
      message.textContent = 'Request received. If eligible, check your inbox to confirm.';
    } catch {
      message.textContent = 'We could not confirm your request. Please try again later.';
    } finally { busy = false; botToken = ''; submit.disabled = true; turnstile.reset(widget); }
  });
}

if (typeof document !== 'undefined') {
  const root = document.querySelector('[data-editorial-signup]');
  if (root) void initializeSignup(root);
}
