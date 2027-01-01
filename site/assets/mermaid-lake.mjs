/* Mermaid lake flow for jussco.company company pages ONLY.
   Ported from the Sync game lake iterations: dusk violet-rose sky, golden
   moon + reflection shimmer path, layered drifting water, a mermaid tail
   surfacing, fireflies/stars, ripples and particles.
   Decoration layer only: pointer-events none, content is never hidden
   waiting on animation, functionality untouched. Reduced motion and
   save-data get one static frame; hidden tabs pause the loop. */
export const LAKE = Object.freeze({
  sky: ['rgba(38,20,66,.42)', 'rgba(94,38,92,.30)', 'rgba(196,84,104,.20)', 'rgba(20,14,44,.08)'],
  moon: '#ffd98a',
  water: ['rgba(46,28,92,.34)', 'rgba(64,36,110,.40)', 'rgba(34,22,74,.52)', 'rgba(22,16,54,.64)'],
  tail: 'rgba(24,16,52,.88)',
  tailRim: 'rgba(255,205,140,.85)',
});
export const tailLift = (t) => Math.max(0, Math.sin(t * 0.00022 + 1.15)) ** 3; // 0..1 surfacing cycle
export const shimmerWidth = (y, horizon, h) => 14 + ((y - horizon) / Math.max(1, h - horizon)) * 130;

function start() {
  const canvas = document.createElement('canvas');
  canvas.className = 'mermaid-lake-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  let reduced = motionQuery.matches || connection?.saveData === true;
  const motionControl = document.querySelector('#fountain-motion');
  let userPaused = false, lastFrameTime = 4200, motionFrame = 0;
  let w = 0, h = 0, raf = 0, running = false, stars = [], flies = [], ripples = [];
  canvas.dataset.motionState = 'static';
  canvas.dataset.motionFrame = '0';
  const rand = (a, b) => a + Math.random() * (b - a);
  function resize() {
    const dpr = Math.min(1.5, devicePixelRatio || 1);
    w = innerWidth; h = innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars = Array.from({ length: Math.min(110, w / 12) }, () => ({ x: Math.random() * w, y: Math.random() * h * .5, r: rand(.6, 1.8), p: rand(0, 6.28) }));
    flies = Array.from({ length: 26 }, () => ({ x: Math.random() * w, y: rand(h * .45, h * .95), p: rand(0, 6.28), s: rand(.12, .4) }));
    if (reduced) draw(4200);
    else if (userPaused) draw(lastFrameTime);
  }
  function draw(t) {
    lastFrameTime = t;
    const horizon = h * .58, moonX = w * .78, moonY = h * .16, moonR = Math.min(38, w * .04 + 15);
    ctx.clearRect(0, 0, w, h);
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    LAKE.sky.forEach((c, i) => sky.addColorStop(i / (LAKE.sky.length - 1), c));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, horizon);
    for (const s of stars) { // stars
      ctx.globalAlpha = .35 + .55 * Math.abs(Math.sin(t * .0006 + s.p));
      ctx.fillStyle = '#ffe9c4'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const glow = ctx.createRadialGradient(moonX, moonY, moonR * .4, moonX, moonY, moonR * 4);
    glow.addColorStop(0, 'rgba(255,205,120,.5)'); glow.addColorStop(1, 'rgba(255,205,120,0)');
    ctx.fillStyle = glow; ctx.fillRect(moonX - moonR * 4, moonY - moonR * 4, moonR * 8, moonR * 8);
    ctx.fillStyle = LAKE.moon; ctx.beginPath(); ctx.arc(moonX, moonY, moonR, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(230,170,90,.35)'; ctx.beginPath(); ctx.arc(moonX - moonR * .3, moonY + moonR * .2, moonR * .16, 0, 6.29); ctx.fill();
    // layered drifting water
    LAKE.water.forEach((c, i) => {
      const base = horizon + i * (h - horizon) / LAKE.water.length;
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 14) {
        ctx.lineTo(x, base + Math.sin(x * .008 + t * .00035 * (i + 1) + i * 2.1) * (3 + i * 2.2)
          + Math.sin(x * .021 - t * .00022 * (i + 1)) * 1.6);
      }
      ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    });
    // moon reflection shimmer path
    for (let y = horizon + 6; y < h - 4; y += 7) {
      const sw = shimmerWidth(y, horizon, h) * (0.55 + 0.45 * Math.sin(t * .0016 + y * .11));
      ctx.globalAlpha = .16 + .3 * Math.abs(Math.sin(t * .0011 + y * .07));
      ctx.fillStyle = '#ffce7a';
      ctx.fillRect(moonX - sw / 2 + Math.sin(y * .05 + t * .0009) * 9, y, sw, 2.2);
    }
    ctx.globalAlpha = 1;
    // ripples
    if (!reduced && Math.random() < .05 && ripples.length < 9)
      ripples.push({ x: rand(w * .08, w * .92), y: rand(horizon + 24, h - 18), r: 2, a: .5 });
    ripples = ripples.filter((r) => r.a > .02);
    for (const r of ripples) {
      ctx.globalAlpha = r.a; ctx.strokeStyle = '#ffd9a0'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * .32, 0, 0, 6.29); ctx.stroke();
      if (!reduced) { r.r += 1.1; r.a *= .965; }
    }
    ctx.globalAlpha = 1;
    // mermaid tail surfacing (silhouette + golden rim, left of the shimmer)
    const lift = tailLift(t), tx = w * .3, ty = horizon + (h - horizon) * .34, th = (46 + h * .09) * lift;
    if (th > 4) {
      ctx.save(); ctx.translate(tx, ty); ctx.rotate(Math.sin(t * .00022 + 1.15) * .16);
      ctx.fillStyle = LAKE.tail; ctx.strokeStyle = LAKE.tailRim; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-13, 6);
      ctx.bezierCurveTo(-10, -th * .55, 2, -th * .8, 16, -th);       // rising curve
      ctx.bezierCurveTo(6, -th * .72, 20, -th * .86, 34, -th * .92); // upper fluke
      ctx.bezierCurveTo(24, -th * .62, 30, -th * .5, 40, -th * .42); // lower fluke
      ctx.bezierCurveTo(22, -th * .34, 14, -th * .2, 15, 6);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = .55 * lift; ctx.strokeStyle = '#ffd9a0';
      ctx.beginPath(); ctx.ellipse(tx + 4, ty + 7, 34 + 16 * Math.sin(t * .002), 9, 0, 0, 6.29); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // fireflies / drifting particles
    for (const f of flies) {
      const fx = f.x + Math.sin(t * .0004 * f.s * 4 + f.p) * 26;
      const fy = f.y + Math.cos(t * .0005 * f.s * 4 + f.p * 2) * 16;
      ctx.globalAlpha = .25 + .65 * Math.abs(Math.sin(t * .0012 + f.p));
      ctx.fillStyle = '#ffe3a1'; ctx.beginPath(); ctx.arc(fx, fy, 1.9, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }
  function loop(t) {
    raf = 0;
    if (!running || reduced || document.hidden || userPaused) { stop(); return; }
    draw(t);
    canvas.dataset.motionFrame = String(++motionFrame);
    raf = requestAnimationFrame(loop);
  }
  function syncMotion() {
    reduced = motionQuery.matches || connection?.saveData === true;
    if (reduced) {
      stop();
      canvas.dataset.motionState = 'reduced';
      ripples = [];
      draw(4200);
      return;
    }
    if (document.hidden) { stop(); canvas.dataset.motionState = 'hidden'; return; }
    if (userPaused) { stop(); canvas.dataset.motionState = 'paused'; return; }
    if (!running) {
      running = true;
      canvas.dataset.motionState = 'running';
      raf = requestAnimationFrame(loop);
    }
  }
  motionControl?.addEventListener('click', () => {
    userPaused = !userPaused;
    syncMotion();
  });
  let resizeTimer;
  addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 160); }, { passive: true });
  if (motionQuery.addEventListener) motionQuery.addEventListener('change', syncMotion);
  else motionQuery.addListener?.(syncMotion);
  connection?.addEventListener?.('change', syncMotion);
  document.addEventListener('visibilitychange', syncMotion);
  resize();
  syncMotion();
}
if (typeof document !== 'undefined' && document.body) start();
else if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', start);
