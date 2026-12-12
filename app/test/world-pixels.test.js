// world-pixels.test.js: node --test app/test/world-pixels.test.js. The world's resolution (app/home/world/pixels.js, L325 A, his 03:41 on 12-10: "it
// should at least scale to the users display resolution first"): the renderer draws at the display's device pixel ratio, capped at RATIO_CAP, follows a
// change of it (another monitor, or Windows scaling changed), and SSR's half-resolution rule reads the real rows. The renderer and the window are the
// boundary (the GPU and the browser), so both are stand-ins here: a renderer that keeps its ratio and size as three's does, a window whose matchMedia
// fires as the browser's does when the resolution query stops matching.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { RATIO_CAP, SSR_HALF_ABOVE, ratioFor, fit, watchRatio } = require('../home/world/pixels.js');

// three's Renderer as far as sizing goes: setPixelRatio keeps the ratio and re-sizes the canvas, setSize sizes it at the ratio in use
function renderer(ratio = 1) {
  const calls = [];
  const r = { _r: ratio, _w: 0, _h: 0, calls,
    getPixelRatio: () => r._r,
    setPixelRatio: (v) => { calls.push(['ratio', v]); r._r = v; },
    setSize: (w, h, style) => { calls.push(['size', w, h, style]); r._w = w; r._h = h; },
    canvas: () => [Math.floor(r._w * r._r), Math.floor(r._h * r._r)] };
  return r;
}

test('a 150 % display (his laptop): the world draws at 1.5, so a 1707 x 1040 world is 2560 x 1560 pixels', () => {
  const r = renderer();
  const f = fit(r, { dpr: 1.5, w: 1707, h: 1040 });
  assert.equal(r.getPixelRatio(), 1.5);
  assert.deepEqual(r.canvas(), [2560, 1560]);
  assert.equal(f.ratio, 1.5);
});

test('a ratio above the cap draws at the cap', () => {
  const r = renderer();
  fit(r, { dpr: RATIO_CAP + 1, w: 1280, h: 720 });
  assert.equal(r.getPixelRatio(), RATIO_CAP);
});

test('a 100 % display draws at 1, as before', () => {
  const r = renderer();
  fit(r, { dpr: 1, w: 2560, h: 1400 });
  assert.deepEqual(r.canvas(), [2560, 1400]);
});

test('the cap is at least 1.5 (his laptop at its own resolution) and no more than 2', () => {
  assert.ok(RATIO_CAP >= 1.5 && RATIO_CAP <= 2, `RATIO_CAP is ${RATIO_CAP}`);
});

test('a missing or broken devicePixelRatio draws at 1', () => {
  for (const dpr of [undefined, null, 0, -2, NaN, Infinity, '1.5']) assert.equal(ratioFor(dpr), 1, `for ${String(dpr)}`);
});

test('a ratio under 1 (the page zoomed out) is followed: the display has fewer pixels than CSS ones', () => {
  assert.equal(ratioFor(0.8), 0.8);
});

test('the canvas keeps its CSS size: setSize is asked not to restyle it (the element is 100 % by its own style)', () => {
  const r = renderer();
  fit(r, { dpr: 1.5, w: 800, h: 600 });
  const size = r.calls.filter((c) => c[0] === 'size').pop();
  assert.equal(size[3], false);
});

test('SSR halves on real rows: 1040 CSS rows at 1.5 are 1560 rows, over the line', () => {
  assert.ok(1040 <= SSR_HALF_ABOVE, 'the CSS rows alone are under the line');
  assert.equal(fit(renderer(), { dpr: 1.5, w: 1707, h: 1040 }).ssr, 0.5);
});

test('SSR stays full at 1 under the line', () => {
  assert.equal(fit(renderer(), { dpr: 1, w: 1707, h: 1040 }).ssr, 1);
});

test('SSR reads the capped ratio, not the display\'s', () => {
  // 400 rows: at the cap (<= 2) 800 rows or fewer, full; at the display's 3, 1200 rows, which would be half
  assert.equal(fit(renderer(), { dpr: 3, w: 600, h: 400 }).ssr, 1);
});

test('an unchanged ratio is not set again (three re-sizes the canvas on every setPixelRatio)', () => {
  const r = renderer(1.5);
  fit(r, { dpr: 1.5, w: 800, h: 600 });
  assert.equal(r.calls.filter((c) => c[0] === 'ratio').length, 0);
});

// the browser: matchMedia('(resolution: Xdppx)') fires 'change' when the display's ratio stops being X
function win(dpr) {
  const lists = [];
  const w = { devicePixelRatio: dpr, lists,
    matchMedia: (q) => { const l = { q, fns: new Set(), addEventListener: (ev, f) => { assert.equal(ev, 'change'); l.fns.add(f); }, removeEventListener: (ev, f) => l.fns.delete(f) }; lists.push(l); return l; },
    // the window moves to a display at `to`: every live query on the old ratio fires
    move(to) { const live = lists.filter((l) => l.fns.size && l.q === `(resolution: ${w.devicePixelRatio}dppx)`); w.devicePixelRatio = to; for (const l of live) for (const f of [...l.fns]) f({ matches: false }); } };
  return w;
}

test('a move to another display is followed: the new ratio is handed on', () => {
  const w = win(1.5), seen = [];
  watchRatio(w, (d) => seen.push(d));
  w.move(1);
  assert.deepEqual(seen, [1]);
});

test('the watch follows every change, not only the first (it re-arms on the new ratio)', () => {
  const w = win(1.5), seen = [];
  watchRatio(w, (d) => seen.push(d));
  w.move(1); w.move(1.25); w.move(1.5);
  assert.deepEqual(seen, [1, 1.25, 1.5]);
});

test('stopped, the watch hands on nothing and holds no listener', () => {
  const w = win(1.5), seen = [];
  const stop = watchRatio(w, (d) => seen.push(d));
  stop(); w.move(1);
  assert.deepEqual(seen, []);
  assert.equal(w.lists.reduce((n, l) => n + l.fns.size, 0), 0);
});

test('a display change resizes the renderer: watch and fit together', () => {
  const w = win(1.5), r = renderer();
  const refit = () => fit(r, { dpr: w.devicePixelRatio, w: 1000, h: 600 });
  refit(); watchRatio(w, refit);
  w.move(1.25);
  assert.deepEqual(r.canvas(), [1250, 750]);
});
