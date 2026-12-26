// app/home/world/areas/ears/shapes.js: WHAT THE EARS ARE CAST FROM. Our own design: no real one. Works is areas/stops/parts.js.
//   ear(w, { R, lip, ball, thick, bite, seed })   a round one, opening to +z, its rim's middle at 0: part of a ball's inside, as thick as `thick`, a piece gone from its rim where `bite` says
//                                                 returns { focus, mid(x, y) }: where the sound comes together on its axis, and the middle of its thickness, for what holds it up
//   wall(w, ground, { at, R, from, to, high, foot, whole })   a long one: an arc round `at`, hollow to the front and leaning over at its top. whole(s): how much of its height still stands, 0 to 1
//                                                 returns { L, on(s, out) }: a place s metres along it, `out` metres before its face
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { rnd } from '../../props/index.js';

const TAU = Math.PI * 2, PI = Math.PI;
// cast concrete, g a shape or () => one. wet(x, y, z), 0 to 1 in the frame one is in: how much water has run down here
export function cast(w, g, plain = null, wet = null) { return w.work(() => { if (typeof g === 'function') g = g(); const paint = (heap, shape, was) => { const got = heap.get('cast'); if (!wet || !got || got.length === was) return; const p = shape.attributes.position, ix = shape.index ? shape.index.array : null, c = got.at(-1).attributes.color; for (let i = 0; i < c.count; i++) { const k = ix ? ix[i] : i; c.setZ(i, wet(p.getX(k), p.getY(k), p.getZ(k))); } };
  const n = (heap) => (heap.get('cast') || []).length, a = n(w.of), b = n(w.away), full = g.clone(), small = plain ? plain() : null; w.put('cast', g, small ? () => small.clone() : null); paint(w.of, full, a); if (w.away !== w.of) paint(w.away, small || full, b); full.dispose(); if (small) small.dispose(); }); }
// how far down from an edge the water has come at a place along it: a few long runs, many short ones
export const runs = (seed) => { const r = rnd(seed), a = Array.from({ length: 128 }, () => r() ** 2.2); return (u, short, long) => { const i = Math.floor(u), f = u - i, k = (n) => a[((n % 128) + 128) % 128]; return short + (long - short) * (k(i) + (k(i + 1) - k(i)) * f); }; };
// a sheet of points at(i, j) -> [x, y, z], smooth over itself; turn: its face is the other side
export function net(n, m, at, turn = false) { const p = [], ix = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) p.push(...at(i / n, j / m));
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; if (turn) ix.push(a, a + 1, b, b, a + 1, b + 1); else ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }

export function ear(w, { R = 13, lip = 1.3, ball = 22, thick = 1.5, bite = null, seed = 1, joints = 12 } = {}) {
  const r = rnd(seed), D = ball - Math.sqrt(ball * ball - R * R), face = (q) => ball - Math.sqrt(ball * ball - Math.min(q, R) ** 2) - D, back = (q) => face(q) - thick * (1.15 - 0.35 * Math.min(1, q / R)) - (q > R ? 0 : 0), jag = Array.from({ length: 64 }, () => r());
  // how far out the rim still stands at an angle: whole, but for the bite, whose edge is ragged
  const out = (a) => { if (!bite) return R + lip; const d = Math.abs(((a - bite.at + PI) % TAU + TAU) % TAU - PI) / bite.wide; if (d >= 1) return R + lip; const k = Math.floor(((a / TAU) % 1 + 1) % 1 * 64), t = (1 - d * d); return R + lip - bite.deep * t * (0.72 + 0.5 * jag[k]); };
  const ring = (f) => (rings, n) => [(i, j) => { const a = j * TAU, q = out(a) * i; return [q * Math.cos(a), q * Math.sin(a), f(q)]; }, rings, n], far = runs(seed + 3), wet = (x, y) => { const q = Math.hypot(x, y), top = Math.sqrt(Math.max(0, (R + lip) ** 2 - x * x)), down = top - y; return Math.max(0, Math.min(1, 1.15 - down / (far(x * 13 / R / 0.8, 0.16, 1.5) * R))) * 0.95 + (q > R ? 0.35 : 0); }, put = (f, turn, rings, n) => { const make = (a, b) => net(a, b, ring(f)(a, b)[0], turn); cast(w, () => make(rings, n), () => make(Math.max(4, rings >> 1), Math.round(n * 0.75)), wet); };
  put(face, false, 22, 96); put(back, true, 8, 96);
  const edge = (n) => net(1, n, (i, j) => { const a = j * TAU, q = out(a); return [q * Math.cos(a), q * Math.sin(a), i ? back(q) : face(q)]; }, false); cast(w, () => edge(96), () => edge(72), () => 0.55);
  // the seams between one day's casting and the next: rings and spokes, a finger wide
  w.fine(() => { for (const q of [0.33, 0.62, 0.86]) { const pts = Array.from({ length: 49 }, (_, i) => { const a = i / 48 * TAU, s = q * R; return s > out(a) - 0.1 ? null : [s * Math.cos(a), s * Math.sin(a), face(s) + 0.006]; }); for (let i = 0; i < 48; i++) if (pts[i] && pts[i + 1]) w.tube('grey', [pts[i], pts[i + 1]], 0.022 * R / 13, 3); }
    for (let k = 0; k < joints; k++) { const a = (k + 0.5) / joints * TAU, end = Math.min(out(a) - 0.12, R), pts = []; for (let i = 0; i <= 6; i++) { const s = R * 0.33 + (end - R * 0.33) * i / 6; pts.push([s * Math.cos(a), s * Math.sin(a), face(s) + 0.006]); } if (end > R * 0.4) w.tube('grey', pts, 0.018 * R / 13, 3); }
    // its iron, where it broke
    if (bite) for (let i = 0; i < 26; i++) { const a = bite.at + (i / 25 * 2 - 1) * bite.wide * 0.86, q = out(a), l = 0.35 + 0.9 * r(), z = (face(q) + back(q)) / 2 + (r() - 0.5) * thick * 0.5, b = a + (r() - 0.5) * 0.12, c = Math.cos(a), s = Math.sin(a); w.tube('rusted', [[(q - 0.3) * c, (q - 0.3) * s, z], [(q + l * 0.5) * c, (q + l * 0.5) * s, z + 0.05], [(q + l) * Math.cos(b), (q + l) * Math.sin(b) - 0.2 * l, z + (r() - 0.5) * 0.5]], 0.022, 4); } });
  return { focus: ball / 2 - D, mid: (x, y) => { const q = Math.hypot(x, y); return (face(q) + back(q)) / 2; } }; }

export function wall(w, ground, { at: [cx, cz], R = 62, from, to, high = 8.6, foot = 1.2, whole = () => 1, bay = 7.2 }) {
  const L = R * (to - from), turn = (s) => from + s / R, on = (s, o = 0) => { const a = turn(s), q = R - o; return [cx + q * Math.sin(a), cz - q * Math.cos(a)]; }, low = (s) => { const [x, z] = on(s, 0), [a, b] = on(s, -2.4); return Math.min(ground(x, z), ground(a, b)) - foot; };
  let most = -Infinity; for (let s = 0; s <= L; s += 2) { const [x, z] = on(s); most = Math.max(most, ground(x, z)); }
  const crown = most + high, top = (s) => { const [x, z] = on(s), g = ground(x, z); return g + (crown - g) * whole(s); }, lean = (y, s) => { const [x, z] = on(s), t = Math.max(0, Math.min(1, (y - ground(x, z)) / high)); return 1.9 * t * t; }, thick = (y, s) => { const [x, z] = on(s), t = Math.max(0, Math.min(1, (y - ground(x, z)) / high)); return 2.3 - 1.35 * t; };
  const p = (s, y, o) => { const [x, z] = on(s, o); return [x, y, z]; }, high1 = (s, v) => { const a = low(s); return a + (top(s) - a) * v; };
  const all = (n, m) => [net(n, m, (i, j) => { const s = i * L, y = high1(s, j); return p(s, y, lean(y, s)); }), net(n, 4, (i, j) => { const s = i * L, y = high1(s, j); return p(s, y, lean(y, s) - thick(y, s)); }, true), net(n, 1, (i, j) => { const s = i * L, y = top(s); return p(s, y, lean(y, s) - (1 - j) * thick(y, s)); }, true),
    net(1, m, (i, j) => { const y = high1(0, j); return p(0, y, lean(y, 0) - i * thick(y, 0)); }, true), net(1, m, (i, j) => { const y = high1(L, j); return p(L, y, lean(y, L) - i * thick(y, L)); }, false)], fine = all(Math.round(L / 0.8), 9), plain = all(Math.round(L / 1.6), 6);
  { const run = runs(17), wet = (x, y, z) => { const s = Math.max(0, Math.min(L, (Math.atan2(x - cx, cz - z) - from) * R)); return Math.max(0, Math.min(1, 1.1 - (top(s) - y) / run(s / 0.9, 1.2, 8))) * 0.95; }; fine.forEach((g, i) => cast(w, g, () => plain[i], wet)); }
  for (let s = bay / 2; s < L; s += bay) { const y = top(s), [x, z] = on(s), g = ground(x, z); if (y - g < 3) continue; const a = turn(s), b = low(s);
    // what holds it up behind
    w.at(cx, 0, cz, -a, () => w.side('cast', [[-R + lean(y, s) - 0.3 - thick(y, s) * 0.5, y - 0.5], [-R - 0.4, b], [-R - 5.4, b], [-R - 5.2, b + foot + 0.5]].map(([q, h]) => [-q, h]), 0.55, 0, 0, 0, { ry: PI / 2 }));
    w.fine(() => { const pts = []; for (let i = 0; i <= 8; i++) { const h = g - 0.1 + (y - g + 0.05) * i / 8; pts.push(p(s, h, lean(h, s) + 0.008)); } w.tube('grey', pts, 0.024, 3); }); }
  w.fine(() => { for (const f of [0.28, 0.56, 0.84]) for (let s = 0; s + 2.4 <= L; s += 2.4) { const h = most + high * f; if (h < top(s) - 0.1 && h < top(s + 2.4) - 0.1) w.tube('grey', [p(s, h, lean(h, s) + 0.008), p(s + 2.4, h, lean(h, s + 2.4) + 0.008)], 0.018, 3); } });
  return { L, on, turn, top, most }; }
