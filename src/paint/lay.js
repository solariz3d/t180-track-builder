// lay.js: A DESIGN LAID INTO THE CAR'S OWN PICTURES. What is shown before the click, after it and what is saved all come from here, so they cannot differ.
//
//   designOf({ width, height, rgba }) -> design        the picture to lay (not multiplied by its alpha), made ready once
//   lay(layout, maps, design, placement, { mirror, reads }) -> { patches, area, twice, sides }
//     maps: layout.js mapOf's of each picture that takes a design, by the picture's number (one that is missing is not painted)
//     patches: [{ picture, x, y, w, h, data }]   squares of the car's picture, colour not multiplied by its alpha, clear where the design is not
//     area: m² painted; twice: the share of it that shows somewhere else on the car as well, for the maker laid two parts on one piece of the picture
//     mirror: on the other side as well; reads: the design is text, which is not turned over there
//   over(rgba, w, h, patches)     the patches laid over a whole picture, in place. The picture's own alpha stays: in a car's picture it is no
//                                 cover but the game's mask for its shine or its detail
//   ALSO                          what to say where `twice` is not 0
//
// A dot of the picture is painted when its place on the car is seen from where the design was held: inside the design, nothing before it, within
// the placement's reach and not turned away. Nothing else is asked, so it cannot come out on the far side. The dots beside an island take the
// colour of its edge (mapOf's way there), so no line shows where two islands or two pictures meet.
'use strict';
const { PaintError } = require('./errors.js');
const { within } = require('./tree.js');
const { areaOf, thinOf, TWICE, THIN } = require('./layout.js');
const { mirrored } = require('./place.js');
const SIDE = 256 /* and so >> 8 */, GRID = 1024, FINE = 640 /* dots a metre: as fine as the finest of these pictures lie on a car */, STEEP = 0.12, FULLY = 0.22, PLAIN = 0.35, NEAR = 0.01, CLOSE = 0.003, COARSE = 0.02, GLASS = 0.03, MIDDLE = 0.15;   // STEEP, FULLY: cosines, about 83 and 77 degrees
const ALSO = 'This part of the car shares its paint with another: what you put here shows there too.';

function designOf({ width, height, rgba } = {}) {
  if (![width, height].every((v) => Number.isInteger(v) && v > 0 && v <= 8192) || !rgba || rgba.length !== width * height * 4) throw new PaintError('BAD_DESIGN', 'a design is width, height and four numbers a dot');
  let w = width, h = height, d = new Float32Array(rgba.length); for (let i = 0; i < d.length; i += 4) { const a = rgba[i + 3] / 255; d[i] = rgba[i] * a; d[i + 1] = rgba[i + 1] * a; d[i + 2] = rgba[i + 2] * a; d[i + 3] = rgba[i + 3]; }
  const levels = [{ w, h, d }];
  while (w > 1 || h > 1) {   // half the size each time, so a large design laid small does not sparkle
    const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), e = new Float32Array(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const x0 = Math.min(w - 1, 2 * x), x1 = Math.min(w - 1, x0 + 1), y0 = Math.min(h - 1, 2 * y) * w, y1 = Math.min(h - 1, 2 * y + 1) * w; for (let k = 0; k < 4; k++) e[4 * (y * W + x) + k] = (d[4 * (y0 + x0) + k] + d[4 * (y0 + x1) + k] + d[4 * (y1 + x0) + k] + d[4 * (y1 + x1) + k]) / 4; }
    levels.push({ w: W, h: H, d: e }); w = W; h = H; d = e;
  }
  return { width, height, levels };
}
const taken = new Float32Array(4);
function take({ w, h, d }, u, v) {
  const x = Math.min(w - 1, Math.max(0, u * w - 0.5)), y = Math.min(h - 1, Math.max(0, v * h - 0.5)), x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, a = 4 * (y0 * w + x0), b = x0 < w - 1 ? a + 4 : a, down = y0 < h - 1 ? 4 * w : 0;
  const A = (1 - fx) * (1 - fy), B = fx * (1 - fy), C = (1 - fx) * fy, D = fx * fy, c = a + down, e = b + down;
  taken[0] = d[a] * A + d[b] * B + d[c] * C + d[e] * D; taken[1] = d[a + 1] * A + d[b + 1] * B + d[c + 1] * C + d[e + 1] * D; taken[2] = d[a + 2] * A + d[b + 2] * B + d[c + 2] * C + d[e + 2] * D; taken[3] = d[a + 3] * A + d[b + 3] * B + d[c + 3] * C + d[e + 3] * D;
}

// a point as the design sees it: x to its right, y up, z in, from the eye (or from `at`, when it is flat)
function seenBy(L, p) {
  const o = p.eye || p.at, { right: r, up: u, toward: f } = p, { pos } = L, a = p.eye ? p.at.map((v, k) => v - o[k]) : [0, 0, 0], on = (v) => a[0] * v[0] + a[1] * v[1] + a[2] * v[2];
  return { eye: !!p.eye, hand: Math.sign(f[0] * (r[1] * u[2] - r[2] * u[1]) + f[1] * (r[2] * u[0] - r[0] * u[2]) + f[2] * (r[0] * u[1] - r[1] * u[0])), D: p.eye ? on(f) : 0, X: on(r), Y: on(u), of: (i, out, j) => { const x = pos[3 * i] - o[0], y = pos[3 * i + 1] - o[1], z = pos[3 * i + 2] - o[2]; out[j] = x * r[0] + y * r[1] + z * r[2]; out[j + 1] = x * u[0] + y * u[1] + z * u[2]; out[j + 2] = x * f[0] + y * f[1] + z * f[2]; },
    planes: () => { const out = [], put = (n, d) => out.push(...n, d - n[0] * o[0] - n[1] * o[1] - n[2] * o[2]), D = p.eye ? on(f) : 0;
      for (const [v, c, half] of [[r, on(r), p.w / 2], [u, on(u), p.h / 2]]) for (const s of [1, -1]) { if (p.eye) { const k = (s * c + half) / D; put(v.map((q, i) => f[i] * k - s * q), 0); } else put(v.map((q) => -s * q), half); }
      put(f, p.eye ? 0 : p.reach); put(f.map((q) => -q), D + p.reach); return out; } };
}

// how far off the first solid thing is, and the first glass, on a grid over the design
function depthOf(L, p, S, near) {
  const most = Math.max(p.w, p.h), a = Math.min(GRID, Math.max(128, Math.ceil(most * FINE))), G = [p.w, p.h].map((v) => Math.max(8, Math.ceil(a * v / most))), first = [new Float32Array(G[0] * G[1]).fill(Infinity), new Float32Array(G[0] * G[1]).fill(Infinity)], v = new Float64Array(9), g = new Float64Array(9);
  for (const t of near) {
    let bad = false; for (let k = 0; k < 3; k++) { S.of(L.idx[3 * t + k], v, 3 * k); const z = v[3 * k + 2]; if (S.eye && z < NEAR) { bad = true; break; } const q = S.eye ? S.D / z : 1; g[3 * k] = ((v[3 * k] * q - S.X) / p.w + 0.5) * G[0] - 0.5; g[3 * k + 1] = (0.5 - (v[3 * k + 1] * q - S.Y) / p.h) * G[1] - 0.5; g[3 * k + 2] = S.eye ? 1 / z : z; }
    if (bad) continue; const bx = g[3] - g[0], by = g[4] - g[1], cx = g[6] - g[0], cy = g[7] - g[1], det = bx * cy - cx * by; if (Math.abs(det) < 1e-9) continue;
    const y0 = Math.max(0, Math.ceil(g[1] + Math.min(0, by, cy))), y1 = Math.min(G[1] - 1, Math.floor(g[1] + Math.max(0, by, cy))), x0 = Math.max(0, Math.ceil(g[0] + Math.min(0, bx, cx))), x1 = Math.min(G[0] - 1, Math.floor(g[0] + Math.max(0, bx, cx))), to = first[L.clear[t]];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const X = x - g[0], Y = y - g[1], s = (X * cy - cx * Y) / det, r = (bx * Y - X * by) / det; if (s < -1e-6 || r < -1e-6 || s + r > 1 + 1e-6) continue; let z = g[2] + s * (g[5] - g[2]) + r * (g[8] - g[2]); if (S.eye) z = 1 / z; if (z < to[y * G[0] + x]) to[y * G[0] + x] = z; }
  }
  return { G, solid: first[0], glass: first[1], dot: p.w / G[0] };
}
// turned toward the eye, by the corners' own order, as the game draws it. hand: 1 or -1, how right, up and in lie to each other
function faces(v, eye, hand) { const x = v[3] - v[0], y = v[4] - v[1], z = v[5] - v[2], u = v[6] - v[0], w = v[7] - v[1], q = v[8] - v[2], nx = y * q - z * w, ny = z * u - x * q, nz = x * w - y * u; return (eye ? nx * v[0] + ny * v[1] + nz * v[2] : nz) * hand < 0; }

function layOne(L, maps, design, p, sheet, second) {
  const S = seenBy(L, p); if (S.eye && !(S.D > NEAR)) throw new PaintError('BAD_VIEW', 'the design lies behind the eye');
  const near = [], v = new Float64Array(9), m = new Float64Array(9), { nrm, uv, idx, pos } = L; within(L.tree, S.planes(), (t) => { for (let k = 0; k < 3; k++) S.of(idx[3 * t + k], v, 3 * k); if (faces(v, S.eye, S.hand)) near.push(t); });
  const depth = depthOf(L, p, S, near), { G } = depth, { right: r, up: u, toward: f } = p, mine = p.side || Math.sign(p.at[0]) || 1, got = { area: 0, twice: 0 };
  const mid = (t) => (pos[3 * idx[3 * t]] + pos[3 * idx[3 * t + 1]] + pos[3 * idx[3 * t + 2]]) * mine < 0;
  for (const t of [...near.filter((q) => !mid(q)), ...near.filter(mid)]) {
    const map = maps[L.pic[t]]; if (!map || L.clear[t] || !L.pictures[L.pic[t]].takes) continue; const { w, h } = map, c = [idx[3 * t], idx[3 * t + 1], idx[3 * t + 2]];
    for (let k = 0; k < 3; k++) { S.of(c[k], v, 3 * k); const n = 3 * c[k]; m[3 * k] = nrm[n] * r[0] + nrm[n + 1] * r[1] + nrm[n + 2] * r[2]; m[3 * k + 1] = nrm[n] * u[0] + nrm[n + 1] * u[1] + nrm[n + 2] * u[2]; m[3 * k + 2] = nrm[n] * f[0] + nrm[n + 1] * f[1] + nrm[n + 2] * f[2]; }
    const fu = Math.floor(Math.min(uv[2 * c[0]], uv[2 * c[1]], uv[2 * c[2]])), fv = Math.floor(Math.min(uv[2 * c[0] + 1], uv[2 * c[1] + 1], uv[2 * c[2] + 1]));
    const ax = (uv[2 * c[0]] - fu) * w - 0.5, ay = (uv[2 * c[0] + 1] - fv) * h - 0.5, bx = (uv[2 * c[1]] - uv[2 * c[0]]) * w, by = (uv[2 * c[1] + 1] - uv[2 * c[0] + 1]) * h, cx = (uv[2 * c[2]] - uv[2 * c[0]]) * w, cy = (uv[2 * c[2] + 1] - uv[2 * c[0] + 1]) * h, det = bx * cy - cx * by;
    if (Math.abs(det) < 1e-9) continue;
    const y0 = Math.ceil(ay + Math.min(0, by, cy)), y1 = Math.floor(ay + Math.max(0, by, cy)), x0 = Math.ceil(ax + Math.min(0, bx, cx)), x1 = Math.floor(ax + Math.max(0, bx, cx));
    // one dot of the picture in metres on the car, and in dots of the design: how fine a copy of the design is asked for
    const perDot = Math.min(COARSE, Math.sqrt(2 * areaOf(L, t) / Math.abs(det))), want = Math.log2(Math.max(1, perDot * Math.max(design.width / p.w, design.height / p.h))), level = design.levels[Math.min(design.levels.length - 1, Math.floor(want + 0.25))], one = perDot * perDot;
    const px = pos[3 * c[0]], qx = pos[3 * c[1]] - px, rx = pos[3 * c[2]] - px;
    // a triangle that faces the eye squarely at its corners does so between them: its angle is asked once
    let least = 1; for (let k = 0; k < 9; k += 3) least = Math.min(least, -(S.eye ? (m[k] * v[k] + m[k + 1] * v[k + 1] + m[k + 2] * v[k + 2]) / Math.hypot(v[k], v[k + 1], v[k + 2]) : m[k + 2]) / (Math.hypot(m[k], m[k + 1], m[k + 2]) || 1));
    const plain = least > PLAIN, tan = 0.8 * depth.dot * (plain ? Math.sqrt(1 - least * least) / least : 0), pw = 1 / p.w, ph = 1 / p.h;
    const picture = L.pic[t], put = (X1, Y1, state, s, q) => {
      const o = 1 - s - q;
      const a = o * v[0] + s * v[3] + q * v[6], b = o * v[1] + s * v[4] + q * v[7], z = o * v[2] + s * v[5] + q * v[8], k = S.eye ? S.D / z : 1, dx = a * k - S.X, dy = b * k - S.Y;
      const ex = p.w / 2 - Math.abs(dx), ey = p.h / 2 - Math.abs(dy); if (ex < 0 || ey < 0 || Math.abs(z - S.D) > p.reach) return;
      const wx = px + s * qx + q * rx; if (p.side && wx * p.side < 0) return;
      let cos = least, slack = CLOSE + tan / k;
      if (!plain) { const na = o * m[0] + s * m[3] + q * m[6], nb = o * m[1] + s * m[4] + q * m[7], nz = o * m[2] + s * m[5] + q * m[8]; cos = -(S.eye ? (na * a + nb * b + nz * z) / Math.sqrt(a * a + b * b + z * z) : nz) / (Math.sqrt(na * na + nb * nb + nz * nz) || 1); if (!(cos > STEEP)) return; slack = CLOSE + 0.8 * depth.dot / k * Math.sqrt(Math.max(0, 1 - cos * cos)) / cos; }
      const gx = Math.min(G[0] - 1, ((dx * pw + 0.5) * G[0]) | 0), cell = Math.min(G[1] - 1, ((0.5 - dy * ph) * G[1]) | 0) * G[0] + gx; if (z > depth.solid[cell] + slack || z > depth.glass[cell] + GLASS + slack) return;
      const both = state === TWICE, other = second || (both && wx * mine < 0);   // worn twice: the side that is pointed at comes first
      const tile = sheet.at(picture, X1, Y1, w, h), i = (Y1 - tile.y) * SIDE + X1 - tile.x; if (other && tile.held[i]) return; if (!other && cos >= FULLY) tile.held[i] = 1;
      take(level, p.flip ? 0.5 - dx * pw : 0.5 + dx * pw, 0.5 - dy * ph);
      const edge = Math.min(1, 0.5 + ex / perDot) * Math.min(1, 0.5 + ey / perDot) * (cos < FULLY ? (cos - STEEP) / (FULLY - STEEP) : 1), al = taken[3] * edge; if (al < 0.5) return;
      if (state !== THIN) { got.area += one; if (both) got.twice += one; } if (al <= tile.data[4 * i + 3]) return; const e = 255 / taken[3];
      tile.data[4 * i] = taken[0] * e; tile.data[4 * i + 1] = taken[1] * e; tile.data[4 * i + 2] = taken[2] * e; tile.data[4 * i + 3] = al; tile.mark(i);
    };
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const X = x - ax, Y = y - ay, s = (X * cy - cx * Y) / det, q = (bx * Y - X * by) / det; if (s < -1e-6 || q < -1e-6 || s + q > 1 + 1e-6) continue;
      const X1 = x % w, Y1 = y % h; put(X1, Y1, map.dot[Y1 * w + X1], s, q);
    }
    thinOf(L, t, w, h, (d, s, q) => { if (map.dot[d] === THIN) put(d % w, (d / w) | 0, THIN, s, q); });
  }
  return got;
}

function sheetOf() {   // the squares that are painted, each made when its first dot is
  const by = new Map(); let last = -1, was = null;   // the next dot is nearly always in the same square
  return { by, at(picture, x, y, w, h) {
    const tx = x >> 8, ty = y >> 8, key = (picture * 1024 + ty) * 1024 + tx; if (key === last) return was; last = key; let t = was = by.get(key); if (t) return t;
    t = { picture, x: tx * SIDE, y: ty * SIDE, w: Math.min(SIDE, w - tx * SIDE), h: Math.min(SIDE, h - ty * SIDE), data: new Uint8ClampedArray(SIDE * SIDE * 4), held: new Uint8Array(SIDE * SIDE), x0: SIDE, y0: SIDE, x1: -1, y1: -1,
      mark(i) { const X = i % SIDE, Y = (i - X) / SIDE; if (X < t.x0) t.x0 = X; if (X > t.x1) t.x1 = X; if (Y < t.y0) t.y0 = Y; if (Y > t.y1) t.y1 = Y; } };
    by.set(key, was = t); return t; } };
}
function spread(sheet, maps) {
  const done = [...sheet.by.values()].filter((t) => t.x1 >= 0).map((t) => [t.picture, t.x + t.x0, t.y + t.y0, t.x + t.x1, t.y + t.y1]);
  for (const [k, x0, y0, x1, y1] of done) {
    const { w, h, reach, dot } = maps[k];
    for (let y = Math.max(0, y0 - reach); y <= Math.min(h - 1, y1 + reach); y++) for (let x = Math.max(0, x0 - reach); x <= Math.min(w - 1, x1 + reach); x++) {
      const d = dot[y * w + x]; if (d <= THIN) continue; const X = x + (d >> 8) - 128, Y = y + (d & 255) - 128; if (X < x0 || X > x1 || Y < y0 || Y > y1) continue;
      const from = sheet.at(k, X, Y, w, h), i = 4 * ((Y - from.y) * SIDE + X - from.x); if (!from.data[i + 3]) continue; const to = sheet.at(k, x, y, w, h), j = (y - to.y) * SIDE + x - to.x; for (let q = 0; q < 4; q++) to.data[4 * j + q] = from.data[i + q]; to.mark(j);
    }
  }
}

function lay(L, maps, design, p, { mirror = false, reads = false } = {}) {
  if (!design || !design.levels) throw new PaintError('BAD_DESIGN', 'lay: a design from designOf is needed');
  L.pictures.forEach((q, k) => { if (maps[k] && !(maps[k].dot && maps[k].dot.length === maps[k].w * maps[k].h)) throw new PaintError('BAD_SIZE', `the map of ${q.name} is no map`); });
  const sheet = sheetOf(), one = mirror && reads && Math.abs(p.at[0]) < MIDDLE * p.w, sides = mirror && !one ? 2 : 1;   // a number on the nose is there once
  const side = Math.sign(p.at[0]) || 1, own = sides === 2 ? { ...p, side } : p, got = layOne(L, maps, design, own, sheet, false);
  if (sides === 2) { const g = layOne(L, maps, design, mirrored(own, reads), sheet, true); got.area += g.area; got.twice += g.twice; }
  spread(sheet, maps);
  return { patches: [...sheet.by.values()].filter((t) => t.x1 >= 0).map((t) => cut(t)), area: got.area, twice: got.area ? got.twice / got.area : 0, sides };
}
function cut(t) {   // only what is painted of a square
  const w = t.x1 - t.x0 + 1, h = t.y1 - t.y0 + 1, data = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) data.set(t.data.subarray(4 * ((y + t.y0) * SIDE + t.x0), 4 * ((y + t.y0) * SIDE + t.x0 + w)), 4 * y * w);
  return { picture: t.picture, x: t.x + t.x0, y: t.y + t.y0, w, h, data };
}

function over(rgba, w, h, patches) {
  if (rgba.length !== w * h * 4) throw new PaintError('BAD_SIZE', 'over: the picture is not of that size');
  for (const p of patches) for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const i = 4 * (y * p.w + x), a = p.data[i + 3] / 255, o = 4 * ((p.y + y) * w + p.x + x); if (a) for (let k = 0; k < 3; k++) rgba[o + k] = Math.round(p.data[i + k] * a + rgba[o + k] * (1 - a));
  }
  return rgba;
}

module.exports = { designOf, lay, over, ALSO };
