// A real, silent, frame-locked cinemagraph. It never replaces the accessible
// page or its ambience controls, and never fetches on reduced-motion/save-data.
function mountFilm() {
  const root = document.documentElement;
  const sky = document.querySelector('body.fountain-home > .studio-sky');
  const control = document.querySelector('#fountain-motion');
  if (!sky || !control) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width: 700px)');
  const connection = navigator.connection;
  const video = document.createElement('video');
  video.className = 'fountain-film';
  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = 'none';
  video.disablePictureInPicture = true;
  video.setAttribute('aria-hidden','true');
  video.setAttribute('tabindex','-1');
  sky.append(video);
  let userPaused = false, failed = false, attempt = false;
  const ready = () => Boolean(root.dataset.renderedTod);
  const supported = () => !reduce.matches && !connection?.saveData &&
    Boolean(video.canPlayType('video/mp4; codecs="avc1.640028"'));
  function show(visible) { video.toggleAttribute('data-visible', visible); }
  function reflect() {
    control.disabled = !supported() || failed;
    control.textContent = control.disabled ? 'Scene motion unavailable' : userPaused ? 'Play scene motion' : 'Pause scene motion';
    control.setAttribute('aria-pressed', String(!control.disabled && !userPaused));
  }
  function sync() {
    reflect();
    if (!supported()) {
      show(false);
      video.pause();
      if (video.hasAttribute('src')) { video.removeAttribute('src'); video.load(); }
      return;
    }
    if (!ready() || failed || document.hidden || userPaused) {
      video.pause();
      return;
    }
    const src = phone.matches ? '/assets/juss-fountain-portrait.mp4' : '/assets/juss-fountain-landscape.mp4';
    if (video.getAttribute('src') !== src) {
      show(false);
      video.src = src;
    }
    if (attempt) return;
    attempt = true;
    video.play().catch(() => {
      // Autoplay restrictions are not a success. Keep the still, let the
      // visitor re-try with an intentional gesture using the same control.
      if (video.error) failed = true;
      else if (!document.hidden && !reduce.matches) userPaused = true;
      show(false);
      reflect();
    }).finally(() => { attempt = false; });
  }
  video.addEventListener('playing', () => { if (supported() && !userPaused) show(true); });
  video.addEventListener('error', () => {
    if (!video.hasAttribute('src')) return;
    failed = true; show(false); reflect();
  });
  control.hidden = false;
  control.addEventListener('click', () => { userPaused = !userPaused; sync(); });
  for (const m of [reduce,phone]) m.addEventListener('change',sync);
  connection?.addEventListener?.('change',sync);
  document.addEventListener('visibilitychange',sync);
  const observer = new MutationObserver(() => {
    if (ready()) { observer.disconnect(); sync(); }
  });
  if (!ready()) observer.observe(root,{attributes:true,attributeFilter:['data-rendered-tod']});
  sync();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',mountFilm,{once:true});
else mountFilm();
