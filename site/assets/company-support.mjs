const routes = [
  [/\bbip\s*(?:&|and)\s*seek\b/i, 'Games', 'Open the Games Hub to find Bip & Seek and its game-specific help.', 'https://games.jussco.company/'],
  [/\b(bip|journal|guardian|parent|teen)\b/i, 'Se’kret Bip', 'Use the app’s own help flow. Keep journal, teen and guardian information private.', 'https://sekretbip.net/'],
  [/\b(payment|payments|billing|refund|checkout|jusspay|charge|charged)\b/i, 'JussPay support', 'For an existing payment or account question, use JussPay support. Never include card or banking details.', 'https://jusspay.jussco.company/support'],
  [/\b(hair|jbh|order|shipping|store)\b/i, 'Juss Beautiful Hair', 'For an existing order, use the support contact on your order confirmation.', 'https://jussbeautifulhair.com/'],
  [/\b(game|games|gaming|sync|lumora|jungle|play)\b/i, 'Games', 'Open the Games Hub to find your game. For further help, use general support and include the game name.', 'https://games.jussco.company/'],
  [/\b(founder|about|team)\b/i, 'Founder', 'Meet the founder on the company founder page.', '/founder.html'],
  [/\b(service|services|business|partnership|contact|quote)\b/i, 'Business and partnerships', 'Use the company contact page. Scope and price are agreed in writing before payment.', '/contact.html'],
  [/\b(product|products|ecosystem|chief|promptos|storyengine|sol|fcr)\b/i, 'Products', 'Find the original product destination in the company directory. Each product keeps its own help and account boundaries.', '/products.html'],
];
const fallback = ['General support', 'For other questions, open an email draft and include only the product name and a brief description. Nothing is sent automatically.', 'mailto:founder@jussco.company?subject=Juss%20%26%20Co%20feedback'];
export function resolveSupport(value) {
  const input = typeof value === 'string' ? value.slice(0, 160).trim() : '';
  const found = routes.find(([pattern]) => pattern.test(input));
  const [label, message, href] = found ? found.slice(1) : fallback;
  return { label, message, href };
}
export function speakSupport(message, voice = globalThis.speechSynthesis, Utterance = globalThis.SpeechSynthesisUtterance) {
  if (typeof message !== 'string' || !message || typeof voice?.speak !== 'function' || typeof Utterance !== 'function') return false;
  try {
    voice.cancel?.();
    voice.speak(new Utterance(message));
    return true;
  } catch { return false; }
}
export function mountSupport(root) {
  const input = root.querySelector('[data-support-input]');
  const answer = root.querySelector('[data-support-answer]');
  const link = root.querySelector('[data-support-link]');
  const status = root.querySelector('[data-support-voice-status]');
  let current = null;
  let reading = false;
  function respond(value) {
    if (reading) {
      try { globalThis.speechSynthesis?.cancel?.(); } catch { /* Keep text support usable. */ }
      reading = false;
    }
    current = resolveSupport(value);
    answer.textContent = current.message;
    link.textContent = current.label;
    link.href = current.href;
    link.hidden = false;
    status.textContent = '';
    input.value = '';
  }
  root.querySelector('[data-support-ask]').addEventListener('click', () => respond(input.value));
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); respond(input.value); }
  });
  for (const button of root.querySelectorAll('[data-support-topic]')) {
    button.addEventListener('click', () => respond(button.dataset.supportTopic));
  }
  root.querySelector('[data-support-speak]').addEventListener('click', () => {
    if (!current) { status.textContent = 'Choose a topic or ask a question first.'; return; }
    reading = speakSupport(current.message);
    status.textContent = reading ? 'Reading the reply aloud.' : 'Voice is unavailable in this browser. The reply is shown above.';
  });
}
if (typeof document !== 'undefined') {
  const root = document.querySelector('[data-company-support]');
  if (root) mountSupport(root);
}
