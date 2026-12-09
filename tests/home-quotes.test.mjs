import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {connectQuoteWindow} from '../site/assets/home-quotes.mjs';

function fixture({reduced = false} = {}) {
  class Element extends EventTarget {
    attrs = new Map();
    setAttribute(key, value) { this.attrs.set(key, value); }
  }
  const slides = [new Element(), new Element(), new Element()];
  const root = new Element();
  const control = new Element();
  const toggle = new Element();
  const next = new Element();
  const stage = new Element();
  const doc = new Element();
  const motion = new Element();
  motion.matches = reduced;
  root.querySelectorAll = () => slides;
  root.querySelector = key => ({
    '[data-quote-controls]': control, '[data-quote-toggle]': toggle,
    '[data-quote-next]': next, '[data-quote-stage]': stage,
  })[key];
  const timers = new Map();
  const win = { matchMedia: () => motion, setTimeout: () => {}, setInterval(fn) { const key = Symbol(); timers.set(key, fn); return key; }, clearInterval: key => timers.delete(key) };
  const active = () => slides.findIndex(s => s.attrs.get('aria-hidden') === 'false');
  const fire = (el, event) => el.dispatchEvent(new Event(event));
  const tick = () => [...timers.values()].forEach(fn => fn());
  connectQuoteWindow(root, win, doc);
  return {active, fire, tick, root, doc, motion, toggle, next, control, stage, timers};
}

test('starts on the founder quote, rotates, wraps and stays paused after manual advance', () => {
  const q = fixture();
  assert.equal(q.active(), 0);
  assert.equal(q.control.hidden, false);
  assert.equal(q.stage.attrs.get('aria-live'), 'off');
  assert.equal(q.timers.size, 1);
  q.tick(); q.tick(); q.tick();
  assert.equal(q.active(), 0);
  q.fire(q.next, 'click');
  assert.equal(q.active(), 1);
  assert.equal(q.timers.size, 0);
  assert.equal(q.stage.attrs.get('aria-live'), 'polite');
  q.fire(q.toggle, 'click');
  q.tick();
  assert.equal(q.active(), 2);
});

test('pauses when hidden, hovered, or entered by keyboard and only hover and tab restore automatically', () => {
  const q = fixture();
  q.doc.hidden = true;
  q.fire(q.doc, 'visibilitychange');
  q.tick();
  assert.equal(q.active(), 0);
  q.doc.hidden = false;
  q.fire(q.doc, 'visibilitychange');
  q.fire(q.root, 'mouseenter');
  q.tick();
  assert.equal(q.active(), 0);
  q.fire(q.root, 'mouseleave');
  q.tick();
  assert.equal(q.active(), 1);
  q.fire(q.root, 'focusin');
  q.fire(q.root, 'mouseleave');
  q.tick();
  assert.equal(q.active(), 1);
  assert.equal(q.timers.size, 0);
});

test('pointer focus does not turn a Pause click into a Play click', () => {
  const q = fixture();
  q.fire(q.root, 'pointerdown');
  q.fire(q.root, 'focusin');
  assert.equal(q.toggle.textContent, 'Pause');
  q.fire(q.toggle, 'click');
  assert.equal(q.toggle.textContent, 'Play');
  assert.equal(q.timers.size, 0);
});

test('reduced motion is manual by default; changing to reduced motion cancels playback', () => {
  const q = fixture({reduced:true});
  assert.equal(q.timers.size, 0);
  assert.equal(q.toggle.textContent, 'Play');
  q.fire(q.next, 'click');
  assert.equal(q.active(), 1);
  q.motion.matches = false;
  q.fire(q.motion, 'change');
  assert.equal(q.timers.size, 0);
  q.fire(q.toggle, 'click');
  assert.equal(q.timers.size, 1);
  q.motion.matches = true;
  q.fire(q.motion, 'change');
  assert.equal(q.timers.size, 0);
});

test('the facade shows one fixed company quote without rotation or rotation controls', () => {
  const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../site/assets/home-scene-scroll.css', import.meta.url), 'utf8');
  const windows = [...html.matchAll(/<aside[^>]*data-home-quote-window[^>]*>([\s\S]*?)<\/aside>/g)];
  assert.equal(windows.length, 1);
  assert.equal([...windows[0][1].matchAll(/<blockquote>/g)].length, 1);
  assert.match(windows[0][1], /<p>Build what you wish existed\. Then hold the door open\.<\/p>/);
  assert.match(windows[0][1], /<figcaption>Juss &amp; Co<\/figcaption>/);
  assert.doesNotMatch(html, /home-quotes\.mjs|data-quote-(?:controls|toggle|next)/);
  assert.match(css, /background-size:\s*contain/);
});
