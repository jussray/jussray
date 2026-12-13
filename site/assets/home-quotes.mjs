const ROTATION_MS = 8000;

export function connectQuoteWindow(root, win, doc) {
  const slides = Array.from(root.querySelectorAll('[data-home-quote]'));
  if (slides.length < 2) return;

  const stage = root.querySelector('[data-quote-stage]');
  const controls = root.querySelector('[data-quote-controls]');
  const toggle = root.querySelector('[data-quote-toggle]');
  const next = root.querySelector('[data-quote-next]');
  if (!stage || !controls || !toggle || !next) return;

  const motion = win.matchMedia('(prefers-reduced-motion: reduce)');
  let index = 0;
  let playing = !motion.matches;
  let hovered = false;
  let timer;
  const render = () => {
    slides.forEach((slide, n) => slide.setAttribute('aria-hidden', String(n !== index)));
    toggle.textContent = playing ? 'Pause' : 'Play';
    toggle.setAttribute('aria-label', playing ? 'Pause quote rotation' : 'Play quote rotation');
  };
  const advance = () => {
    index = (index + 1) % slides.length;
    render();
  };
  const reschedule = () => {
    if (timer !== undefined) win.clearInterval(timer);
    timer = undefined;
    stage.setAttribute('aria-live', playing ? 'off' : 'polite');
    if (playing && !doc.hidden && !hovered) timer = win.setInterval(advance, ROTATION_MS);
  };
  const setPlaying = value => {
    playing = value;
    render();
    reschedule();
  };

  // A pointer click on Pause must not become Play just because the button
  // receives focus first. Keyboard entry, however, stops the moving content.
  let pointerFocus = false;
  root.addEventListener('pointerdown', () => {
    pointerFocus = true;
    win.setTimeout(() => { pointerFocus = false; }, 0);
  });
  root.addEventListener('focusin', () => {
    if (!pointerFocus) setPlaying(false);
  });
  root.addEventListener('mouseenter', () => { hovered = true; reschedule(); });
  root.addEventListener('mouseleave', () => { hovered = false; reschedule(); });
  toggle.addEventListener('click', () => setPlaying(!playing));
  next.addEventListener('click', () => { setPlaying(false); advance(); });
  doc.addEventListener('visibilitychange', reschedule);
  motion.addEventListener('change', event => { if (event.matches ?? motion.matches) setPlaying(false); });

  render();
  reschedule();
  controls.hidden = false;
}

if (typeof document !== 'undefined') {
  const root = document.querySelector('[data-home-quote-window]');
  if (root) connectQuoteWindow(root, window, document);
}
