// place.js: WHERE A DESIGN IS ON THE CAR. A placement is a projector that stays with the car: plain numbers in the car's own metres, so it is
// kept as it is and gives the same paint tomorrow. All of a view (eye, right, up, forward) is given in the car's own space.
//
//   hitOf(layout, eye, dir) -> null | { at, normal, triangle, picture, paint, uv, far }    the first thing a ray meets; paint: a design can lie there
//   place(layout, view, hit, { w, h, turn, flat, reach }) -> placement                     w, h in metres where it is hit, turn in radians
//     placed from the view: it looks on the screen just as it was held before the car. flat: it lies on the panel instead, seen from straight above it
//   moved(layout, placement, view, hit), turned(placement, by), sized(placement, w, h)     a new one each time, none is changed
//   mirrored(placement, reads) -> placement     on the car's other side; reads: it is text and is not turned over there
//   spotIn(placement, point) -> [x, y] | null   where on the design (0..1 from its upper left) a point of the car is; outside it, null
//   edgeOn(layout, placement, n) -> [[x, y, z] | null, ...]   its edge as it lies on the car, for a frame and its handles
//
// placement: { eye | null, at, right, up, toward, w, h, reach, flat, flip, side }
//   eye: where it was looked from, null when it is flat; toward: the way it goes into the car; right and up: the design's own, as seen
//   reach: how many metres before and behind `at` it still takes; side: 1 or -1, only that half of the car (x), 0 for both
'use strict';
const { PaintError } = require('./errors.js');
const { along } = require('./tree.js');
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a); if (!(l > 1e-9)) throw new PaintError('BAD_VIEW', 'a direction of no length'); return a.map((v) => v / l); };
const NEAR = 0.01, GLASS = 0.03, LEAST = 0.005, MOST = 12;   // metres

function hitOf(L, eye, dir) {
  if (![eye, dir].every((v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite))) throw new PaintError('BAD_VIEW', 'hitOf: an eye and a direction of three numbers');
  const d = unit(dir), { pos, idx, nrm, uv } = L, best = [null, null];   // the nearest solid thing, the nearest glass
  along(L.tree, eye, d, (t) => {
    const [a, b, c] = [3 * idx[3 * t], 3 * idx[3 * t + 1], 3 * idx[3 * t + 2]], x = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]), y = [0, 1, 2].map((k) => pos[c + k] - pos[a + k]), n = cross(x, y), into = dot(n, d);
    const solid = L.clear[t] ? 1 : 0, now = best[0] ? best[0].far : Infinity; if (!(into < 0)) return now;   // a side that is turned away is not drawn
    const o = [0, 1, 2].map((k) => eye[k] - pos[a + k]), far = -dot(o, n) / into; if (!(far > NEAR) || (best[solid] && far >= best[solid].far)) return now;
    const q = cross(o, d), s = -dot(y, q) / into, r = dot(x, q) / into; if (s < -1e-7 || r < -1e-7 || s + r > 1 + 1e-7) return now;
    best[solid] = { far, t, s, r }; return best[0] ? best[0].far : Infinity;
  });
  let [h, g] = best; if (g && (!h || g.far < h.far - GLASS)) h = g; if (!h) return null;
  const v = [0, 1, 2].map((k) => idx[3 * h.t + k]), w = [1 - h.s - h.r, h.s, h.r], mix = (from, size) => Array.from({ length: size }, (_, k) => w[0] * from[size * v[0] + k] + w[1] * from[size * v[1] + k] + w[2] * from[size * v[2] + k]);
  const picture = L.pic[h.t]; return { at: add(eye, d, h.far), normal: unit(mix(nrm, 3)), triangle: h.t, picture, paint: h !== g && picture >= 0 && L.pictures[picture].takes, uv: mix(uv, 2), far: h.far };
}

const flatOn = (v, n) => { const f = add(v, n, -dot(v, n)); return Math.hypot(...f) > 0.05 ? unit(f) : null; };
function frame(p, view, up) {   // right and up square to the way it goes in, `up` as near as can be, right on the view's right
  const u = flatOn(up, p.toward) || flatOn(view.up, p.toward) || flatOn(view.right, p.toward); let r = unit(cross(p.toward, u)); if (dot(r, view.right) < 0) r = r.map((v) => -v); return { ...p, right: r, up: u };
}
function aimed(L, view, hit, p) {
  if (!hit) throw new PaintError('NO_HIT', 'there is no car at that spot');
  for (const k of ['eye', 'right', 'up', 'forward']) if (!view || !Array.isArray(view[k]) || !view[k].every(Number.isFinite)) throw new PaintError('BAD_VIEW', `the view has no ${k}`);
  if (!p.flat) return { ...p, eye: view.eye.slice(), at: hit.at.slice(), toward: unit(view.forward) };
  // the panel's way round the spot, not the one triangle's that is hit: a rib or a rivet does not tip the design
  let n = hit.normal.slice(); const ring = Math.min(p.w, p.h) / 3;
  for (let k = 0; k < 8; k++) { const to = add(add(hit.at, view.right, ring * Math.cos(k * Math.PI / 4)), view.up, ring * Math.sin(k * Math.PI / 4)), q = hitOf(L, view.eye, add(to, view.eye, -1)); if (q && q.paint && dot(q.normal, hit.normal) > 0.5) n = add(n, q.normal, 1); }
  return { ...p, eye: null, at: hit.at.slice(), toward: unit(n).map((v) => -v) };
}
const reachFor = (w, h) => Math.min(1.2, 0.25 + Math.max(w, h) / 2);

function place(L, view, hit, { w, h, turn = 0, flat = false, reach } = {}) {
  if (![w, h].every((v) => v >= LEAST && v <= MOST)) throw new PaintError('BAD_SIZE', `a design of ${w} x ${h} m`);
  if (reach !== undefined && !(reach > 0)) throw new PaintError('BAD_SIZE', `a reach of ${reach} m`);
  const p = aimed(L, view, hit, { w, h, flat: !!flat, reach: reach || reachFor(w, h), own: reach !== undefined, flip: false, side: 0 });
  return turned(frame(p, view, view.up), turn);
}
const moved = (L, p, view, hit) => frame(aimed(L, view, hit, p), view, p.up);
function turned(p, by) {
  if (!Number.isFinite(by)) throw new PaintError('BAD_SIZE', 'a turn that is no number');
  const c = Math.cos(by), s = Math.sin(by); return { ...p, right: add(p.right.map((v) => v * c), p.up, s), up: add(p.up.map((v) => v * c), p.right, -s) };
}
function sized(p, w, h) { if (![w, h].every((v) => v >= LEAST && v <= MOST)) throw new PaintError('BAD_SIZE', `a design of ${w} x ${h} m`); return { ...p, w, h, reach: p.own ? p.reach : reachFor(w, h) }; }

// The other side is the same with x turned round. The design's right turns round too, and once more: seen from there it runs the right way again.
// What is no text is turned over there, so an arrow that points at the nose points at the nose on both sides.
function mirrored(p, reads) {
  const m = (v) => [-v[0], v[1], v[2]]; return { ...p, eye: p.eye && m(p.eye), at: m(p.at), toward: m(p.toward), up: m(p.up), right: m(p.right).map((v) => -v), flip: reads ? p.flip : !p.flip, side: -p.side };
}

function spotIn(p, point) {
  const from = p.eye || p.at, d = add(point, from, -1); let x = dot(d, p.right), y = dot(d, p.up), z = dot(d, p.toward);
  if (p.eye) { const a = add(p.at, p.eye, -1), D = dot(a, p.toward); if (!(z > NEAR)) return null; x = x * D / z - dot(a, p.right); y = y * D / z - dot(a, p.up); z -= D; }
  const u = 0.5 + x / p.w, v = 0.5 - y / p.h; if (u < 0 || v < 0 || u > 1 || v > 1 || Math.abs(z) > p.reach || p.side * point[0] < 0) return null;
  return [p.flip ? 1 - u : u, v];
}

function edgeOn(L, p, n = 8) {
  const out = [], round = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) {
    const [a, b] = [round[k], round[(k + 1) % 4]], x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n, at = add(add(p.at, p.right, x * p.w / 2), p.up, y * p.h / 2);
    const eye = p.eye || add(at, p.toward, -p.reach), q = hitOf(L, eye, add(at, eye, -1)); out.push(q && Math.abs(dot(add(q.at, p.at, -1), p.toward)) <= p.reach ? q.at : null);
  }
  return out;
}

module.exports = { hitOf, place, moved, turned, sized, mirrored, spotIn, edgeOn };
