// layout.js: HOW A CAR'S PAINT LIES ON IT: every shown triangle in one list, which of the car's pictures can take a design, and for each
// dot of such a picture whether it is on the car, on it twice, or beside it and whose edge it lies next to.
//
//   layoutOf(car, { shownPictures }) -> layout      car: kn5car.js readCar's; shownPictures: the same file's (the picture a material wears, the
//                                                   detail one where the paint is there)
//     { pos, nrm, uv, idx, pic, clear, tree, pictures: [{ name, slot, area, flat, tiles, both, takes, why }], takes }
//     pic: a triangle's picture, -1 for none; clear: 1 for glass; area m²; flat: the share with no layout; tiles: how often the picture
//     is laid over; both: the share that shows on the car's other side too; takes: it can take a design, why not in a word
//   sizeFor(own) -> dots a side the painted picture gets: the car's own, or FULL where the car holds one flat colour
//   mapOf(layout, picture, w, h) -> { w, h, reach, dot }   dot: a number a dot, NONE, ON, TWICE (it shows somewhere else as well), THIN (a strip
//                                                   too narrow to hold a dot's middle runs over it), or else
//                                                   (dx + 128) * 256 + dy + 128, the way to the nearest dot that is on the car
//
// No car is known by name: what tells the paint from a wheel or a seat is measured. The paint has the game's shader for paint; it is large; its
// layout is not one point, not laid over itself many times, and not the same for both sides.
'use strict';
const { PaintError } = require('./errors.js');
const { treeOf } = require('./tree.js');
const PAINT = /MultiMap/i, LEAST = 3, FLAT = 0.1, TILES = 1.05, BOTH = 0.5;   // m², and shares; TILES in whole pictures
const FULL = 4096, SMALL = 512, NONE = 0, ON = 1, TWICE = 2, THIN = 3, APART = 0.02, REACH = 16;   // REACH in dots at FULL; APART in metres

function layoutOf(car, { shownPictures } = {}) {
  if (!car || !Array.isArray(car.meshes) || !Array.isArray(car.materials)) throw new PaintError('NO_CAR', 'layoutOf: a car from readCar is needed');
  if (typeof shownPictures !== 'function') throw new PaintError('NO_CAR', 'layoutOf: shownPictures is needed');
  const shown = car.meshes.filter((m) => m.visible), points = shown.reduce((s, m) => s + m.positions.length / 3, 0), corners = shown.reduce((s, m) => s + m.indices.length, 0);
  const pos = new Float32Array(points * 3), nrm = new Float32Array(points * 3), uv = new Float32Array(points * 2), idx = new Uint32Array(corners), pic = new Int16Array(corners / 3), clear = new Uint8Array(corners / 3);
  const pictures = [], by = new Map(); let p = 0, c = 0;
  for (const m of shown) {
    const mat = car.materials[m.material]; if (!mat) throw new PaintError('NO_CAR', `the mesh ${m.name} has no material`);
    const worn = shownPictures(mat), one = worn.find((s) => s.slot === 'txDetail') || worn.find((s) => s.slot === 'txDiffuse'); let k = -1;
    if (one) { const key = one.texture.toLowerCase(); if (!by.has(key)) { by.set(key, pictures.length); pictures.push({ name: one.texture, slot: one.slot, area: 0, flat: 0, tiles: 0, both: 0, paint: true, takes: false, why: '' }); } k = by.get(key); if (!PAINT.test(mat.shader)) pictures[k].paint = false; }
    pos.set(m.positions, 3 * p); nrm.set(m.normals, 3 * p); uv.set(m.uvs, 2 * p);
    for (let i = 0; i < m.indices.length; i++) idx[c + i] = m.indices[i] + p;
    pic.fill(k, c / 3, (c + m.indices.length) / 3); clear.fill(mat.alphaBlend || m.transparent ? 1 : 0, c / 3, (c + m.indices.length) / 3);
    p += m.positions.length / 3; c += m.indices.length;
  }
  const L = { pos, nrm, uv, idx, pic, clear, tree: treeOf(pos, idx), pictures, takes: false };
  for (let t = 0; t < pic.length; t++) {
    if (pic[t] < 0) continue; const q = pictures[pic[t]], [a, b, d] = [idx[3 * t], idx[3 * t + 1], idx[3 * t + 2]], u = Math.abs((uv[2 * b] - uv[2 * a]) * (uv[2 * d + 1] - uv[2 * a + 1]) - (uv[2 * d] - uv[2 * a]) * (uv[2 * b + 1] - uv[2 * a + 1])) / 2, m2 = areaOf(L, t);
    q.area += m2; q.tiles += u; if (u < 1e-10) q.flat += m2;
  }
  pictures.forEach((q, k) => {
    q.flat = q.area ? q.flat / q.area : 1;
    if (!q.paint) q.why = 'not paint'; else if (q.area < LEAST) q.why = 'small'; else if (q.flat > FLAT) q.why = 'no layout'; else if (q.tiles > TILES) q.why = 'laid over itself';
    else { q.both = bothSides(L, k); if (q.both > BOTH) q.why = 'both sides are one'; else q.takes = L.takes = true; }
  });
  return L;
}

function areaOf({ pos, idx }, t) {
  const [a, b, c] = [3 * idx[3 * t], 3 * idx[3 * t + 1], 3 * idx[3 * t + 2]], x = pos[b] - pos[a], y = pos[b + 1] - pos[a + 1], z = pos[b + 2] - pos[a + 2], u = pos[c] - pos[a], v = pos[c + 1] - pos[a + 1], w = pos[c + 2] - pos[a + 2];
  return Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u) / 2;
}

// Every dot of a w x h picture whose middle lies in triangle t: each(dot, share of corner 2, share of corner 3). A layout may lie whole
// pictures away from the first one (these cars' all lie one above it), so a dot is counted round the picture's edge.
function dotsOf({ uv, idx }, t, w, h, each) {
  const [a, b, c] = [2 * idx[3 * t], 2 * idx[3 * t + 1], 2 * idx[3 * t + 2]], fu = Math.floor(Math.min(uv[a], uv[b], uv[c])), fv = Math.floor(Math.min(uv[a + 1], uv[b + 1], uv[c + 1]));
  const ax = (uv[a] - fu) * w - 0.5, ay = (uv[a + 1] - fv) * h - 0.5, bx = (uv[b] - uv[a]) * w, by = (uv[b + 1] - uv[a + 1]) * h, cx = (uv[c] - uv[a]) * w, cy = (uv[c + 1] - uv[a + 1]) * h, det = bx * cy - cx * by;
  if (Math.abs(det) < 1e-9) return;
  const y0 = Math.ceil(ay + Math.min(0, by, cy)), y1 = Math.floor(ay + Math.max(0, by, cy)), x0 = Math.ceil(ax + Math.min(0, bx, cx)), x1 = Math.floor(ax + Math.max(0, bx, cx));
  for (let y = y0; y <= y1; y++) {
    const row = (y % h) * w, Y = y - ay;
    for (let x = x0; x <= x1; x++) { const X = x - ax, s = (X * cy - cx * Y) / det, r = (bx * Y - X * by) / det; if (s >= -1e-6 && r >= -1e-6 && s + r <= 1 + 1e-6) each(row + (x % w), s, r); }
  }
}
// The dots under a triangle too narrow to be sure of holding their middles: along its longest side, a sixth of the way in.
function thinOf({ uv, idx }, t, w, h, each) {
  const c = [idx[3 * t], idx[3 * t + 1], idx[3 * t + 2]], x = c.map((i) => uv[2 * i] * w), y = c.map((i) => uv[2 * i + 1] * h), twice = Math.abs((x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])); let k = 0, long = 0;
  for (let i = 0; i < 3; i++) { const l = Math.hypot(x[(i + 1) % 3] - x[i], y[(i + 1) % 3] - y[i]); if (l > long) { long = l; k = i; } }
  if (!(long > 0) || twice / long > 1.5) return; const n = Math.ceil(2 * long), share = [0, 0, 0];
  for (let i = 0; i <= n; i++) { share[k] = 5 / 6 * (1 - i / n); share[(k + 1) % 3] = 5 / 6 * i / n; share[(k + 2) % 3] = 1 / 6; const X = Math.floor(share[0] * x[0] + share[1] * x[1] + share[2] * x[2]), Y = Math.floor(share[0] * y[0] + share[1] * y[1] + share[2] * y[2]); each((((Y % h) + h) % h) * w + (((X % w) + w) % w), share[1], share[2]); }
}
const spot = ({ pos, idx }, t, s, r, k) => { const a = pos[3 * idx[3 * t] + k]; return a + s * (pos[3 * idx[3 * t + 1] + k] - a) + r * (pos[3 * idx[3 * t + 2] + k] - a); };

// the share of a picture's surface whose dots are worn on the car's other side too, on a small copy of the layout
function bothSides(L, k) {
  const sides = new Uint8Array(SMALL * SMALL), each = (use) => { for (let t = 0; t < L.pic.length; t++) if (L.pic[t] === k) use(t); }; let all = 0, both = 0;
  each((t) => dotsOf(L, t, SMALL, SMALL, (o, s, r) => { const x = spot(L, t, s, r, 0); if (x > 0.02) sides[o] |= 1; else if (x < -0.02) sides[o] |= 2; }));
  each((t) => { let n = 0, b = 0; dotsOf(L, t, SMALL, SMALL, (o) => { n++; if (sides[o] === 3) b++; }); if (n) { const m2 = areaOf(L, t); all += m2; both += m2 * b / n; } });
  return all ? both / all : 0;
}

const sizeFor = (own) => (own >= SMALL ? own : FULL);

function mapOf(L, k, w, h = w) {
  if (!L.pictures[k]) throw new PaintError('NO_PICTURE', `the car has no picture ${k}`);
  if (![w, h].every((s) => Number.isInteger(s) && s > 0 && s <= 8192)) throw new PaintError('BAD_SIZE', `a picture of ${w} x ${h}`);
  const dot = new Uint16Array(w * h), whose = new Uint32Array(w * h), reach = Math.max(2, Math.round(REACH * Math.max(w, h) / FULL));
  for (let t = 0; t < L.pic.length; t++) if (L.pic[t] === k) dotsOf(L, t, w, h, (o, s, r) => {
    if (!dot[o]) { dot[o] = ON; whose[o] = t + 1; return; }
    if (dot[o] === TWICE) return;
    // two triangles on one dot: neighbours meet there, or two places on the car wear it
    const q = whose[o] - 1; let a = null; const X = o % w, Y = (o - X) / w; a = sharesAt(L, q, X, Y, w, h); if (!a) return;
    if (Math.hypot(...[0, 1, 2].map((i) => spot(L, t, s, r, i) - spot(L, q, a[0], a[1], i))) > APART) dot[o] = TWICE;
  });
  for (let t = 0; t < L.pic.length; t++) if (L.pic[t] === k) thinOf(L, t, w, h, (o) => { if (!dot[o]) dot[o] = THIN; });
  // outward from every island a dot a round, so two islands close together share the ground between them and neither enters the other
  let rim = []; for (let o = 0; o < dot.length; o++) if (dot[o]) { const x = o % w; if ((x && !dot[o - 1]) || (x < w - 1 && !dot[o + 1]) || (o >= w && !dot[o - w]) || (o < w * (h - 1) && !dot[o + w])) rim.push(o); }
  for (let n = 0; n < reach && rim.length; n++) {
    const next = [];
    for (const o of rim) {
      const x = o % w, y = (o - x) / w, own = dot[o] <= THIN, sx = own ? x : x + (dot[o] >> 8) - 128, sy = own ? y : y + (dot[o] & 255) - 128;
      for (let j = 0; j < 8; j++) { const X = x + [1, -1, 0, 0, 1, 1, -1, -1][j], Y = y + [0, 0, 1, -1, 1, -1, 1, -1][j]; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const q = Y * w + X; if (dot[q]) continue; dot[q] = (sx - X + 128) * 256 + (sy - Y + 128); next.push(q); }
    }
    rim = next;
  }
  return { w, h, reach, dot };
}
function sharesAt({ uv, idx }, t, X, Y, w, h) {
  const [a, b, c] = [2 * idx[3 * t], 2 * idx[3 * t + 1], 2 * idx[3 * t + 2]], fu = Math.floor(Math.min(uv[a], uv[b], uv[c])), fv = Math.floor(Math.min(uv[a + 1], uv[b + 1], uv[c + 1]));
  const ax = (uv[a] - fu) * w - 0.5, ay = (uv[a + 1] - fv) * h - 0.5, bx = (uv[b] - uv[a]) * w, by = (uv[b + 1] - uv[a + 1]) * h, cx = (uv[c] - uv[a]) * w, cy = (uv[c + 1] - uv[a + 1]) * h, det = bx * cy - cx * by;
  for (const x of [X, X + w]) for (const y of [Y, Y + h]) { const s = ((x - ax) * cy - cx * (y - ay)) / det, r = (bx * (y - ay) - (x - ax) * by) / det; if (s >= -1e-4 && r >= -1e-4 && s + r <= 1.0002) return [s, r]; }
  return null;
}

module.exports = { layoutOf, sizeFor, mapOf, dotsOf, thinOf, areaOf, NONE, ON, TWICE, THIN, FULL };
